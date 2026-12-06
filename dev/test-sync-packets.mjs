// PASS 1114 · checks the phone sync's change packets end to end in one process: the
// laptop's services/cloud-sync.ts (with a stand-in for chrome.*, a clock it can wind on,
// and its fetches answered by web/worker.js over an in-memory KV), then the data rebuilt
// the way the phone and scripts/snapshot-read.mjs rebuild it, compared with the laptop's.
// Run after `npm run build`:
//   node dev/test-sync-packets.mjs
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import worker from '../web/worker.js';

// ── an in-memory KV (Cloudflare's get/put/delete; values kept as text or bytes) ──
const kvData = new Map();
let kvWrites = 0;
const kv = {
  async get(key, type) {
    const v = kvData.get(key);
    if (v == null) return null;
    if (type === 'json') return JSON.parse(typeof v === 'string' ? v : Buffer.from(v).toString('utf8'));
    if (type === 'arrayBuffer') return typeof v === 'string' ? new TextEncoder().encode(v).buffer : v;
    return typeof v === 'string' ? v : Buffer.from(v).toString('utf8');
  },
  async put(key, value) { kvWrites++; kvData.set(key, value instanceof ArrayBuffer ? value.slice(0) : String(value)); },
  async delete(key) { kvWrites++; kvData.delete(key); },
};
const env = { UFC_DATA: kv, SYNC_KEY: 'k-test' };
const SITE = 'https://site.test';
const site = (path, init = {}) => worker.fetch(new Request(SITE + path, { ...init, headers: { 'X-Sync-Key': 'k-test', ...(init.headers || {}) } }), env);

// ── a clock the test winds on ──
const realNow = Date.now.bind(Date);
let offset = 0;
Date.now = () => realNow() + offset;
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...a) { super(...(a.length ? a : [RealDate.now()])); }
  static now() { return RealDate.now(); }
};

// ── chrome.* stand-in ──
let pending = 0; // callbacks and fetches in flight, for settle()
const track = (p) => { pending++; return p.finally(() => { pending--; }); };
function makeChrome() {
  const local = new Map();
  const session = new Map();
  const changeFns = new Set();
  const alarms = new Map();
  const alarmFns = new Set();
  const fire = (changes) => {
    if (!Object.keys(changes).length) return;
    pending++;
    setTimeout(() => { try { for (const fn of changeFns) fn(changes, 'local'); } finally { pending--; } }, 0);
  };
  const pick = (map, keys) => {
    const out = {};
    if (keys == null) { for (const [k, v] of map) out[k] = structuredClone(v); return out; }
    for (const k of [].concat(keys)) if (map.has(k)) out[k] = structuredClone(map.get(k));
    return out;
  };
  const area = (map, notify) => ({
    get(keys, cb) { track(Promise.resolve()).then(() => cb(pick(map, keys))); },
    set(items, cb) {
      const changes = {};
      for (const [k, v] of Object.entries(items)) { changes[k] = { newValue: v }; map.set(k, structuredClone(v)); }
      if (notify) fire(changes);
      track(Promise.resolve()).then(() => cb && cb());
    },
    remove(keys, cb) {
      const changes = {};
      for (const k of [].concat(keys)) if (map.has(k)) { map.delete(k); changes[k] = { oldValue: true }; }
      if (notify) fire(changes);
      track(Promise.resolve()).then(() => cb && cb());
    },
    getKeys: async () => [...map.keys()],
  });
  return {
    local, session, alarms,
    api: {
      storage: { local: area(local, true), session: area(session, false), onChanged: { addListener: (fn) => changeFns.add(fn) } },
      alarms: {
        create(name, o) { alarms.set(name, { name, scheduledTime: o.when ?? Date.now() + (o.delayInMinutes ?? o.periodInMinutes) * 60000, periodInMinutes: o.periodInMinutes }); },
        get(name, cb) { cb(alarms.get(name)); },
        clear(name, cb) { const had = alarms.delete(name); if (cb) cb(had); },
        onAlarm: { addListener: (fn) => alarmFns.add(fn) },
      },
      runtime: { getURL: (p) => `chrome-extension://test/${p}` },
    },
    fireAlarms() {
      for (const a of [...alarms.values()]) {
        if (a.scheduledTime > Date.now()) continue;
        if (a.periodInMinutes) a.scheduledTime = Date.now() + a.periodInMinutes * 60000; else alarms.delete(a.name);
        for (const fn of alarmFns) fn(a);
      }
    },
  };
}
let C = makeChrome();
globalThis.chrome = C.api;
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => track((async () => {
  if (String(url).endsWith('cloud-sync.local.json')) return new Response(JSON.stringify({ url: SITE, key: 'k-test' }));
  if (String(url).startsWith(SITE)) return worker.fetch(new Request(url, init), env);
  return realFetch(url, init);
})());
// gzip runs off the main thread: count it in flight too.
const readAll = Response.prototype.arrayBuffer;
Response.prototype.arrayBuffer = function () { return track(readAll.call(this)); };
const quiet = () => new Promise((r) => setTimeout(r, 1));
async function settle() { let still = 0; while (still < 30) { await quiet(); still = pending ? 0 : still + 1; } }
async function wind(min) { offset += min * 60000; C.fireAlarms(); await settle(); }
const log = console.log;
console.log = () => {}; // the module's own progress lines
console.warn = () => {};

// ── what the phone rebuilds from the site: the base, then each packet in order ──
async function siteData() {
  const m = await (await site('/api/manifest')).json();
  const parts = [];
  for (let i = 0; i < m.parts; i++) parts.push(Buffer.from(await (await site(`/api/part?id=${m.id}&i=${i}`)).arrayBuffer()));
  const store = JSON.parse(gunzipSync(Buffer.concat(parts)).toString('utf8')).storage;
  let prev = '';
  const landed = new Set();
  for (const d of m.deltas || []) {
    const p = JSON.parse(gunzipSync(Buffer.from(await (await site(`/api/delta?id=${d.id}`)).arrayBuffer())).toString('utf8'));
    assert.equal(p.base, m.id, 'a packet names its base');
    assert.equal(p.prev, prev, 'each packet follows the one before it');
    Object.assign(store, p.set);
    for (const k of p.del) delete store[k];
    for (const o of p.landed) landed.add(o);
    prev = d.id;
  }
  return { m, store, landed };
}
const SKIP = /api_key|token|secret|auth|cookie|jwt|password|^(cloud_sync_|prefight_snapshot_local_)|^line_history_archive_v1$/i;
function laptopData() { const o = {}; for (const [k, v] of C.local) if (!SKIP.test(k)) o[k] = v; return o; }
async function sameAsLaptop(why) { assert.deepEqual((await siteData()).store, laptopData(), why); }
const state = () => C.local.get('cloud_sync_state_v1') || {};
const set = (items) => C.api.storage.local.set(items);
const randomText = (n) => { let s = ''; while (s.length < n) s += Math.random().toString(36).slice(2); return s.slice(0, n); };

// ── the laptop's store: small keys, a ledger, a big archive, a secret that never leaves ──
for (let i = 0; i < 40; i++) C.local.set(`lines_k${i}`, { i, v: randomText(200) });
C.local.set('parlay_placed_v1', [{ id: 'a1', stake: 10, legs: [{ name: 'X' }] }]);
C.local.set('prop_archive_v1', Array.from({ length: 4 }, () => randomText(1_100_000))); // over BIG_KEY_CHARS
C.local.set('book_api_key', 'never-sent');
C.local.set('line_history_archive_v1', { cards: {} });

let mod = await import('../dist/services/cloud-sync.js');
mod.initCloudSync();
await settle();
await wind(3.1); // first run arms a push
let st = state();
assert.ok(st.baseId, 'the first push is a full snapshot');
assert.equal(st.chainLen, 0);
await sameAsLaptop('the base holds every synced key and nothing else');
let { m } = await siteData();
assert.equal(m.v, 2);
assert.deepEqual(m.deltas, []);
assert.ok(!('book_api_key' in (await siteData()).store), 'secrets stay on the laptop');
const baseBytes = st.baseBytes;

// ── small changes go as a packet: 3 minutes after the change, 8 after the last push (normal lane) ──
await wind(9);
set({ lines_k1: { i: 1, v: 'changed' }, lines_k2: { i: 2, v: 'changed' } });
C.api.storage.local.remove('lines_k3');
await settle();
await wind(2.5);
assert.equal(state().chainLen, 0, 'not before 3 minutes');
await wind(1);
st = state();
assert.equal(st.chainLen, 1, 'one packet');
assert.ok(st.chainBytes < 2000, `a few changed keys cost a few hundred bytes, not the ${baseBytes}-byte base (got ${st.chainBytes})`);
({ m } = await siteData());
assert.equal(m.deltas.length, 1);
assert.equal(m.deltas[0].keys, 3, 'two set, one deleted');
assert.equal(m.at, m.deltas[0].exportedAt, 'the manifest says when the newest change synced');
await sameAsLaptop('base + packet = the laptop');

// ── the next change waits for the 8-minute gap since the last push ──
set({ lines_k4: { i: 4, v: 'again' } });
await settle();
await wind(4);
assert.equal(state().chainLen, 1, 'inside the 8-minute gap');
await wind(4.5);
assert.equal(state().chainLen, 2);
await sameAsLaptop('second packet');

// ── the phone says it's open: the next change goes ~30 s later ──
assert.equal((await site('/api/active', { method: 'POST' })).status, 200);
const ob = await site('/api/outbox');
assert.ok(Number(ob.headers.get('X-Phone-Active')) > 0, 'the outbox read carries when the phone was last open');
await wind(0.6); // the 30-second pull reads it
assert.ok(state().fastUntil > Date.now(), 'fast lane on');
set({ lines_k5: { i: 5, v: 'fast' } });
await settle();
await wind(0.6);
// The gap since the last push still holds (a minute in the fast lane), then it goes.
await wind(0.6);
assert.equal(state().chainLen, 3, 'fast lane: about 30-60 seconds after the change');
await sameAsLaptop('fast lane packet');

// ── a bet made on the phone: applied on the laptop, listed as landed, acked at the next base ──
const bet = { oid: 'phonebet001', key: 'parlay_placed_v1', ops: [{ ev: 'parlay_placed_v1', id: 'p2', arr: true, set: { id: 'p2', stake: 5 } }] };
// (the phone's ledger ops use ev = the event key inside the store; this ledger is a flat list for the test)
C.local.set('parlay_placed_v1', { ev1: [{ id: 'a1', stake: 10 }] });
await site('/api/outbox', { method: 'POST', body: JSON.stringify({ ...bet, ops: [{ ev: 'ev1', id: 'p2', arr: true, set: { id: 'p2', stake: 5 } }] }), headers: { 'Content-Type': 'application/json' } });
await wind(0.6); // pull applies it
assert.deepEqual(C.local.get('parlay_placed_v1').ev1.map((x) => x.id), ['p2', 'a1'], 'the phone bet is in the laptop ledger');
await wind(1.1);
let sd = await siteData();
assert.ok(sd.landed.has('phonebet001'), 'the packet that carries the ledger lists the phone entry as landed');
assert.deepEqual(sd.store.parlay_placed_v1, C.local.get('parlay_placed_v1'));
assert.equal((await (await site('/api/outbox')).json()).length, 1, 'packets never rewrite the outbox');

// ── Sync now with nothing changed still commits a packet (the phone waits for one) ──
const before = state().chainLen;
await site('/api/outbox', { method: 'POST', body: JSON.stringify({ oid: 'pushnow0001', key: '__msg', ops: [{ msg: { type: 'PUSH_NOW' } }] }), headers: { 'Content-Type': 'application/json' } });
await wind(0.6);
assert.equal(state().chainLen, before + 1, 'an empty packet answers Sync now');

// ── the big archive: in the first packet that has it, then at most every 15 minutes ──
const writesBefore = kvWrites;
set({ prop_archive_v1: Array.from({ length: 4 }, () => randomText(1_100_000)), lines_k6: { v: 'with archive' } });
await settle();
await wind(1.1);
st = state();
assert.ok(st.bigTs, 'the archive went in a packet');
await sameAsLaptop('archive packet');
// That packet weighs more than 40% of the base: the next push ends the chain in a new base.
const oldBase = st.baseId;
const tipBefore = st.tipId;
set({ lines_k7: { v: 'flush' } });
await settle();
await wind(1.1);
st = state();
assert.notEqual(st.baseId, oldBase, 'a heavy chain ends in a new base');
assert.equal(st.chainLen, 0);
({ m } = await siteData());
assert.equal(m.from.base, oldBase, 'the new base records the chain it replaced');
assert.ok(m.from.chain.length >= 1 && m.from.tip === m.from.chain[m.from.chain.length - 1].id);
assert.notEqual(m.from.tip, tipBefore, 'pending changes went up as a last packet first');
assert.deepEqual(m.changed, [], 'nothing changed between that last packet and the base: the phone just notes it');
const bigGone = m.from.chain.filter((d) => d.bytes > 256 * 1024);
assert.ok(bigGone.length >= 1 && bigGone.every((d) => !kvData.has(`delta:${d.id}`)), 'the replaced chain\u2019s archive packet is deleted');
assert.ok(m.from.chain.filter((d) => d.bytes <= 256 * 1024).every((d) => kvData.has(`delta:${d.id}`)), 'small packets are left to expire');
await sameAsLaptop('new base');
assert.equal((await (await site('/api/outbox')).json()).filter((e) => e.oid === 'phonebet001').length, 0, 'the base acked the phone entry');
assert.ok(kvWrites - writesBefore < 14, `few KV writes for all that (${kvWrites - writesBefore})`);

// Archive changed again inside 15 minutes: held; small keys still go.
set({ prop_archive_v1: Array.from({ length: 4 }, () => randomText(1_100_000)), lines_k8: { v: 'small' } });
await settle();
await wind(1.1);
sd = await siteData();
assert.deepEqual(sd.store.lines_k8, { v: 'small' }, 'small keys go at once');
assert.notDeepEqual(sd.store.prop_archive_v1, C.local.get('prop_archive_v1'), 'the archive waits');
// A small change once the archive is held goes on the lane's own gap, not with the archive.
set({ lines_k9: { v: 'after the hold' } });
await settle();
await wind(9);
sd = await siteData();
assert.deepEqual(sd.store.lines_k9, { v: 'after the hold' }, 'a later small key doesn\u2019t wait for the held archive');
assert.notDeepEqual(sd.store.prop_archive_v1, C.local.get('prop_archive_v1'), 'the archive still waits');
await wind(16);
await sameAsLaptop('the archive followed after its gap');

// ── a packet the laptop doesn't know about (a commit whose answer was lost): it notices and sends a base ──
st = state();
const foreign = new TextEncoder().encode('x').buffer;
await site(`/api/delta?id=foreignpkt01`, { method: 'PUT', body: foreign });
const fc = await site('/api/commit', { method: 'POST', body: JSON.stringify({ kind: 'delta', base: st.baseId, prev: st.tipId || '', id: 'foreignpkt01', bytes: 1, keys: 0, exportedAt: new Date(Date.now() + 1000).toISOString() }), headers: { 'Content-Type': 'application/json' } });
assert.equal(fc.status, 200);
// The laptop's next packet names the old tip: 409, then a base it can't vouch for (changed: null).
set({ lines_k9: { v: 'after foreign' } });
await settle();
await wind(16);
st = state();
const man = await (await site('/api/manifest')).json();
assert.equal(man.id, st.baseId, 'a new base replaced the chain it could not extend');
assert.equal(man.changed ?? null, null, 'and says it can’t list what changed');
await sameAsLaptop('after the chain moved');

// ── Worker checks on packet commits ──
st = state();
const bad = async (body) => (await site('/api/commit', { method: 'POST', body: JSON.stringify({ kind: 'delta', bytes: 1, keys: 0, exportedAt: new Date(Date.now() + 5000).toISOString(), ...body }), headers: { 'Content-Type': 'application/json' } })).status;
await site(`/api/delta?id=checkpkt001`, { method: 'PUT', body: foreign });
assert.equal(await bad({ base: 'otherbase01', prev: '', id: 'checkpkt001' }), 409, 'another base');
assert.equal(await bad({ base: st.baseId, prev: 'notthetip01', id: 'checkpkt001' }), 409, 'not after the last packet');
assert.equal(await bad({ base: st.baseId, prev: st.tipId || '', id: 'missingpkt1' }), 409, 'a packet that never uploaded');
assert.equal(await bad({ base: st.baseId, prev: st.tipId || '', id: 'BAD ID' }), 400);

// ── a reload of the extension: the change list is gone, so the next push is a base ──
C.session.clear();
const keepLocal = C.local;
C = makeChrome();
for (const [k, v] of keepLocal) C.local.set(k, v);
globalThis.chrome = C.api;
mod = await import('../dist/services/cloud-sync.js?reload=1');
mod.initCloudSync();
await settle();
const baseBeforeReload = state().baseId;
set({ ext_loaded_update_stamp: 'new-code' });
await settle();
await wind(16);
assert.notEqual(state().baseId, baseBeforeReload, 'after a restart the next push is a full snapshot');
assert.equal((await (await site('/api/manifest')).json()).changed ?? null, null, 'one the phone loads in full');
await sameAsLaptop('after a restart');

// ── KV writes are counted per day, and the counter drives the pace ──
st = state();
assert.ok(st.kvWrites > 0 && st.kvDay === new Date().toISOString().slice(0, 10));

console.log = log;
console.log(`✓ sync packets: base, packets, fast lane, phone bets landed and acked, the archive's gap, chain recovery, restart (${kvWrites} KV writes in all)`);
process.exit(0);
