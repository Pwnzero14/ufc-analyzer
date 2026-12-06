// ── Phone sync (GLOW-UP 532) ────────────────────────────────────────────────
// Pushes a gzipped copy of chrome.storage.local to Abdi's private Cloudflare
// Worker (web/worker.js) so the phone website can show the same board, leans,
// ledgers and archive. Line fetching stays here on the laptop: the books only
// answer this browser's logged-in sessions.
//
// Off until web/setup.mjs writes cloud-sync.local.json (URL + key) into the
// extension folder; that file is gitignored, so the public repo never holds it.
// manifest.json grants https://*.workers.dev/* so these uploads skip CORS.
//
// Any storage change arms one alarm; the alarm fires PUSH_DELAY_MIN later, or
// later still so pushes stay MIN_GAP_MIN apart. Cloudflare's free KV allows
// 1000 writes a day and a push costs about five, so this keeps far under it.
//
// GLOW-UP 554: bets placed on the phone. The phone site posts its changes to
// the placed ledgers to the Worker's outbox; every PULL_EVERY_MIN this reads
// the outbox (a KV read, not a write), applies entries it has not applied yet,
// and acks them on the next commit, the first snapshot that carries them.
//
// GLOW-UP 556d: other phone taps. SETTING_KEYS (a scratched fighter, a Ready
// check ACK, a name fix) arrive as one whole value each; the newest wins.
// '__msg' entries are background actions the phone can't run itself (GRADE /
// VOID / FIX ALL on stuck rows; 556f ▶ RUN ON LAPTOP for Card week); the
// background registers a handler for them. 556f adds the Card week autopilot switch.
//
// GLOW-UP 556h: pushLive sends the fight night tracker's small summary after
// each live settle, so the phone's tracker follows the card without a full
// download (a 5-minute full push all card day would pass the free KV writes).
// 556i: a '__msg' PUSH_NOW (the phone's 📱 pill, "Sync now") pushes on the pull
// that reads it.
//
// PASS 1114: sync sends only what changed. Every push used to upload the whole
// store (1.9 MB gzipped, 20 MB of JSON) at most every 15 minutes, and the phone
// reloaded to show it. Now a push uploads a change packet holding only the keys that
// changed since the last push (the list lives in chrome.storage.session), which the
// Worker chains onto the last full snapshot, the base (web/worker.js). A packet costs
// a few KB and two KV writes, and the phone lays it over its copy in place. A base
// still goes up when the chain gets long or heavy, once a day, and after a reload of
// the extension or Chrome (the list of changed keys doesn't survive those). Right
// before a base the pending changes go up as a last packet, so a phone holding the
// chain only has to note the new base. Keys too big for a quick packet
// (prop_archive_v1, 12 MB) go at most every 15 minutes.
// While the phone site is open (it says so at most every 10 minutes: POST
// /api/active, read here from the outbox's X-Phone-Active header) pushes go 30
// seconds after a change, a minute apart, for 15 minutes; otherwise 3 minutes after
// a change, 8 apart (about the old write rate). The outbox is read every 30 seconds.
// KV writes are counted per UTC day (Cloudflare's free 1000): from 600 the fast lane
// slows to 5 minutes, from 800 every push goes back to the old 15-minute pace, from
// 920 to an hour.

const ALARM = 'cloud_sync_push';
const STATE_KEY = 'cloud_sync_state_v1';
const PUSH_DELAY_MIN = 3;
const MIN_GAP_MIN = 15;
// 556h: the tracker summary goes up when it changes, or every LIVE_BEAT_MIN so the
// phone can say how recently the laptop checked.
const LIVE_BEAT_MIN = 10;
const PULL_ALARM = 'cloud_sync_pull';
// 729: every minute (was 2), so ⚡ GRADE NOW and the phone's other taps reach the
// laptop sooner. 1114: every 30 seconds (Chrome's shortest alarm). One small KV read
// each, far under the free reads.
const PULL_EVERY_MIN = 0.5;
// 729: a fight graded live pushes at once, but never closer than this.
const LIVE_PUSH_GAP_MIN = 2;
// 1114: change packets (see the header).
const DIRTY_KEY = 'cloud_sync_dirty_v1'; // chrome.storage.session: keys changed since the last push
const FAST_MIN = 15;                     // the fast lane lasts this long after the phone says it's open
const FAST_DELAY_MIN = 0.5;              // first push after a change in the fast lane (alarms floor: 30 s)
const FAST_GAP_MIN = 1;
const FAST_SLOW_GAP_MIN = 5;             // the fast lane once today's KV writes pass KV_DAY_SLOW
const NORMAL_GAP_MIN = 8;                // a packet costs half a full push's writes: about the old write rate
const BASE_GAP_MIN = 15;                 // a full snapshot at most this often (unless asked for)
const BIG_GAP_MIN = 15;                  // a key over BIG_KEY_CHARS at most this often
const BASE_MAX_AGE_MS = 24 * 3_600_000;  // a new base at least daily
const CHAIN_MAX = 40;                    // a base after this many packets...
const CHAIN_HARD = 55;                   // ...and none past this (the Worker takes 60)
const CHAIN_BYTES_SHARE = 0.4;           // or once the chain weighs this much next to its base
const BIG_KEY_CHARS = 4_000_000;
const KV_DAY_SLOW = 600;
const KV_DAY_STOP = 800;
const KV_DAY_LAST = 920;
const DELTA_OFF_MS = 30 * 60_000;        // a site older than 1114 (no packets): full snapshots, try again later
const ACKED_KEEP = 300;
// 615: breakdown_links_v1 (YouTube breakdown links per card) merges item by item like the ledgers.
const BET_KEYS = new Set(['parlay_placed_v1', 'best_picks_placed_v1', 'breakdown_links_v1']);
// 614: phone_alert_prefs_v1, the phone alerts sheet's Fight night live switch.
const SETTING_KEYS = new Set(['cancelled_fighters', 'qa_acked_v1', 'name_aliases_user_v1', 'card_week_autopilot_v1', 'phone_alert_prefs_v1']);
// 658: GRADE_LIVE, the Fight night window's ⚡ GRADE NOW.
// 721: RUN_PREDICTIONS, the phone's ⚡ GENERATE ON LAPTOP.
const MSG_TYPES = new Set(['RESOLVE_STUCK', 'RUN_CARD_WEEK', 'PUSH_NOW', 'RELOAD_EXTENSION', 'SET_ROUND_SPREAD', 'GRADE_LIVE', 'RUN_PREDICTIONS', 'REPAIR_CACHE']);
// KV values cap at 25 MiB; stay well under.
const PART_BYTES = 20 * 1024 * 1024;
// Never leaves the laptop: API keys, login tokens, and this module's own state.
const EXCLUDE = /api_key|token|secret|auth|cookie|jwt|password|^(cloud_sync_|prefight_snapshot_local_)/i;
// Laptop-only data the phone never reads (GLOW-UP 544 line archive grows every card).
// PASS 787: it goes up on its own once a week instead (copyLineArchive below).
const SKIP = /^line_history_archive_v1$/;

interface SyncConfig { url: string; key: string }
interface SyncState {
  lastPushTs?: number; lastResult?: string; lastBytes?: number; applied?: string[]; lastPull?: string; liveSig?: string; liveTs?: number;
  // 787: the weekly cloud copy of the line archive.
  archTs?: number; archTryTs?: number; archResult?: string; archBytes?: number; archCards?: number; archPoints?: number;
  // 1114: the base the Worker's chain hangs on and the chain so far (tipId: its last
  // packet), keys too big for every packet, the fast lane, KV writes today (UTC),
  // phone entries acked lately (so a stale outbox read can't apply one twice).
  baseId?: string; baseTs?: number; baseTryTs?: number; baseBytes?: number; chainLen?: number; chainBytes?: number; tipId?: string;
  lastKind?: 'base' | 'delta'; bigKeys?: string[]; bigTs?: number; keyCount?: number;
  fastUntil?: number; phoneSeen?: number; kvDay?: string; kvWrites?: number; ackedRecent?: string[]; deltaOffUntil?: number;
}
interface DirtySet { valid: boolean; keys: string[] }
interface PhoneOp { ev: string; id: string; arr?: boolean; del?: boolean; set?: Record<string, unknown>; unset?: string[]; whole?: boolean; value?: unknown; msg?: { type?: string } & Record<string, unknown> }
interface OutboxEntry { oid: string; ts: number; key: string; ops: PhoneOp[] }

let _configPromise: Promise<SyncConfig | null> | null = null;
let _phoneMsgHandler: ((msg: { type?: string } & Record<string, unknown>) => Promise<void>) | null = null;
/** 556d: background.ts runs the actions the phone queued ('__msg' entries). */
export function onPhoneMessage(fn: (msg: { type?: string } & Record<string, unknown>) => Promise<void>): void { _phoneMsgHandler = fn; }

function loadConfig(): Promise<SyncConfig | null> {
  if (!_configPromise) {
    _configPromise = fetch(chrome.runtime.getURL('cloud-sync.local.json'))
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => (c && typeof c.url === 'string' && typeof c.key === 'string'
        ? { url: c.url.replace(/\/+$/, ''), key: c.key }
        : null))
      .catch(() => null);
  }
  return _configPromise;
}

function getState(): Promise<SyncState> {
  return new Promise((res) => chrome.storage.local.get([STATE_KEY], (r) => res((r?.[STATE_KEY] as SyncState) || {})));
}

// Merges into the stored state, so a push's result never drops the pull's
// list of applied-but-unacked entries. 1114: one write at a time, so a pull and a
// push finishing together can't each drop the other's fields.
let _stateChain: Promise<unknown> = Promise.resolve();
function updateState(fn: (s: SyncState) => SyncState): Promise<void> {
  const run = _stateChain.then(async () => {
    const cur = await getState();
    const s = { ...cur, ...fn(cur) };
    await new Promise<void>((res) => chrome.storage.local.set({ [STATE_KEY]: s }, () => res()));
  });
  _stateChain = run.catch(() => undefined);
  return run;
}
function setState(patch: SyncState): Promise<void> { return updateState(() => patch); }

// 1114: KV writes made from this laptop today, by Cloudflare's day (UTC).
const utcDay = (): string => new Date().toISOString().slice(0, 10);
const writesToday = (s: SyncState): number => (s.kvDay === utcDay() ? s.kvWrites || 0 : 0);
function countWrites(n: number, patch: SyncState = {}): Promise<void> {
  return updateState((s) => ({ ...patch, kvDay: utcDay(), kvWrites: writesToday(s) + n }));
}

// 1114: the keys changed since the last push. chrome.storage.session outlives the
// service worker's naps but not a reload of the extension or Chrome, so a missing
// list reads as unknown (valid: false), and the next push is a full snapshot. Only
// this service worker edits it, so it keeps a copy in memory; edits run one at a time.
const sessionArea = (): chrome.storage.StorageArea | null => (chrome.storage as unknown as { session?: chrome.storage.StorageArea }).session || null;
let _dirty: DirtySet | null = null;
async function loadDirty(): Promise<DirtySet> {
  if (_dirty) return _dirty;
  const area = sessionArea();
  const d = area ? await new Promise<DirtySet | undefined>((res) => area.get([DIRTY_KEY], (r) => res(r?.[DIRTY_KEY] as DirtySet | undefined))) : undefined;
  _dirty = d && Array.isArray(d.keys) ? { valid: !!d.valid, keys: d.keys } : { valid: false, keys: [] };
  return _dirty;
}
let _dirtyChain: Promise<unknown> = Promise.resolve();
/** fn returns the new list, or null to leave it as it is. */
function editDirty(fn: (d: DirtySet) => DirtySet | null): Promise<DirtySet> {
  const run = _dirtyChain.then(async () => {
    const cur = await loadDirty();
    const next = fn(cur);
    if (!next) return cur;
    _dirty = next;
    const area = sessionArea();
    if (area) await new Promise<void>((res) => area.set({ [DIRTY_KEY]: next }, () => res()));
    return next;
  });
  _dirtyChain = run.catch(() => undefined);
  return run;
}
const readDirty = (): Promise<DirtySet> => editDirty(() => null);
const syncedKey = (k: string): boolean => !EXCLUDE.test(k) && !SKIP.test(k);
function markDirty(keys: string[]): Promise<DirtySet> {
  return editDirty((d) => {
    const have = new Set(d.keys);
    const add = keys.filter((k) => syncedKey(k) && !have.has(k));
    return add.length ? { valid: d.valid, keys: [...d.keys, ...add] } : null;
  });
}
const unmarkDirty = (keys: Set<string>): Promise<DirtySet> => editDirty((d) => ({ valid: d.valid, keys: d.keys.filter((k) => !keys.has(k)) }));
/** A full snapshot starts the list over; returns the list it replaced. */
async function restartDirty(): Promise<DirtySet> {
  let before: DirtySet = { valid: false, keys: [] };
  await editDirty((d) => { before = d; return { valid: true, keys: [] }; });
  return before;
}
const forgetDirty = (keys: string[] = []): Promise<DirtySet> => editDirty((d) => ({ valid: false, keys: [...new Set([...d.keys, ...keys])] }));

const storageGet = (keys: string[] | null): Promise<Record<string, unknown>> => new Promise((res) => chrome.storage.local.get(keys, (d) => res(d || {})));
const newId = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const getAlarm = (name: string): Promise<chrome.alarms.Alarm | undefined> => new Promise((res) => chrome.alarms.get(name, res));
const clearAlarm = (name: string): Promise<boolean> => new Promise((res) => chrome.alarms.clear(name, res));

// Field-level, so a grade or stake the laptop wrote since the phone's snapshot
// survives unless the phone changed that same field. web/phone-shim.js's
// applyBets is the same code.
export function applyPhoneOps(all: unknown, ops: PhoneOp[]): Record<string, unknown> {
  const out: Record<string, unknown> = all && typeof all === 'object' && !Array.isArray(all) ? { ...(all as Record<string, unknown>) } : {};
  for (const op of ops) {
    const c = out[op.ev];
    if (op.arr) {
      const list = Array.isArray(c) ? [...(c as Record<string, unknown>[])] : [];
      const i = list.findIndex((x) => x && String(x.id) === op.id);
      if (op.del) { if (i >= 0) list.splice(i, 1); }
      else if (i >= 0) { const n = { ...list[i], ...op.set }; for (const f of op.unset || []) delete n[f]; list[i] = n; }
      // 1110: a change to a slip the laptop no longer has (removed since the
      // phone's copy) carries `unset`; only a whole new slip (no `unset`) is added.
      // Adding the change alone left {id, sameFight} stubs that crashed My Bets.
      else if (!op.unset) list.unshift({ ...op.set, id: op.set && op.set.id != null ? op.set.id : op.id });
      if (list.length) out[op.ev] = list; else delete out[op.ev];
    } else {
      const obj: Record<string, Record<string, unknown>> = c && typeof c === 'object' && !Array.isArray(c) ? { ...(c as Record<string, Record<string, unknown>>) } : {};
      if (op.del) delete obj[op.id];
      else { const n = { ...(obj[op.id] || {}), ...op.set }; for (const f of op.unset || []) delete n[f]; obj[op.id] = n; }
      if (Object.keys(obj).length) out[op.ev] = obj; else delete out[op.ev];
    }
  }
  return out;
}

async function pull(): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg) return;
  try {
    const r = await fetch(`${cfg.url}/api/outbox`, { headers: { 'X-Sync-Key': cfg.key }, cache: 'no-store' });
    if (!r.ok) throw new Error(`http ${r.status}`);
    const box = (await r.json()) as OutboxEntry[];
    // The ping's age by the site's own clock (its Date header), so a laptop clock that
    // runs fast or slow can't keep the fast lane off.
    const at = Number(r.headers.get('X-Phone-Active')) || 0;
    const siteNow = Date.parse(r.headers.get('Date') || '');
    await notePhoneActive(at, Number.isFinite(siteNow) ? Date.now() - Math.max(0, siteNow - at) : at);
    const st = await getState();
    // 1114: entries acked lately count as applied too: a read of the outbox from just
    // before an ack still lists them, and a '__msg' must not run twice.
    const applied = new Set([...(st.applied || []), ...(st.ackedRecent || [])]);
    const known = (k: string): boolean => BET_KEYS.has(k) || SETTING_KEYS.has(k) || k === '__msg';
    const fresh = (Array.isArray(box) ? box : []).filter((e) => e && !applied.has(e.oid) && known(e.key) && Array.isArray(e.ops)).sort((a, b) => a.ts - b.ts);
    if (!fresh.length) return;
    const keys = [...new Set(fresh.map((e) => e.key).filter((k) => k !== '__msg'))];
    const cur = await storageGet(keys);
    const next: Record<string, unknown> = {};
    const gone: string[] = [];
    for (const k of keys) {
      const mine = fresh.filter((e) => e.key === k);
      if (BET_KEYS.has(k)) { next[k] = mine.reduce((acc, e) => applyPhoneOps(acc, e.ops), cur[k]); continue; }
      // A setting: the phone's newest value replaces the laptop's.
      const last = mine[mine.length - 1].ops[0];
      if (!last?.whole) continue;
      if (last.value == null) gone.push(k); else next[k] = last.value;
    }
    if (Object.keys(next).length) await new Promise<void>((res) => chrome.storage.local.set(next, () => res()));
    if (gone.length) await new Promise<void>((res) => chrome.storage.local.remove(gone, () => res()));
    // 1114: on the change list before the entries are recorded as applied below, so a
    // push that lists them as landed also carries their keys.
    await markDirty([...Object.keys(next), ...gone]);
    let pushNow = false;
    for (const e of fresh) {
      if (e.key !== '__msg') continue;
      for (const op of e.ops) {
        if (!op?.msg || !MSG_TYPES.has(String(op.msg.type))) continue;
        if (op.msg.type === 'PUSH_NOW') pushNow = true; // 584: the handler also gets it, before the push
        if (!_phoneMsgHandler) continue;
        try { await _phoneMsgHandler(op.msg); } catch (err) { console.warn('[Phone sync] phone action failed:', err); }
      }
    }
    const oids = fresh.map((e) => e.oid);
    await updateState((s) => ({ applied: [...new Set([...(s.applied || []), ...oids])], lastPull: `ok: ${fresh.length} from phone` }));
    console.log(`[Phone sync] saved ${fresh.length} change(s) made on the phone`);
    // 556i: after the state above, so this push lists them too. Always a push, even
    // right after another: the phone waits for data newer than what it has on screen.
    if (pushNow) {
      await clearAlarm(ALARM);
      await push({ baseNow: true, always: true });
    }
  } catch (e) {
    await setState({ lastPull: `error: ${errText(e)}` });
  }
}

// 1114: the phone site said it's open (`at`, the Worker's time; `localAt`, the same
// moment on this laptop's clock): fast lane for FAST_MIN.
async function notePhoneActive(at: number, localAt: number): Promise<void> {
  if (!at) return;
  const st = await getState();
  if (at <= (st.phoneSeen || 0)) return;
  const until = localAt + FAST_MIN * 60_000;
  await setState({ phoneSeen: at, fastUntil: Math.max(st.fastUntil || 0, until) });
  if (until > Date.now()) await armAlarm(true);
}

// 1114: minutes a push waits after a change (delay) and since the last push (gap).
function pace(st: SyncState, now = Date.now()): { delay: number; gap: number } {
  const w = writesToday(st);
  if (w >= KV_DAY_LAST) return { delay: PUSH_DELAY_MIN, gap: 60 };
  if (w >= KV_DAY_STOP) return { delay: PUSH_DELAY_MIN, gap: MIN_GAP_MIN };
  if ((st.fastUntil || 0) > now) return { delay: FAST_DELAY_MIN, gap: w >= KV_DAY_SLOW ? FAST_SLOW_GAP_MIN : FAST_GAP_MIN };
  return { delay: PUSH_DELAY_MIN, gap: NORMAL_GAP_MIN };
}
// 1114: the next push can be a packet (else only a full snapshot can go).
const chainOpen = (st: SyncState, dirty: DirtySet, now = Date.now()): boolean =>
  !!st.baseId && dirty.valid && (st.deltaOffUntil || 0) <= now && (st.chainLen || 0) < CHAIN_HARD;
// 1114: why the chain should end in a new base, or '' while it's fine.
function baseDue(st: SyncState, now = Date.now()): string {
  if ((st.chainLen || 0) >= CHAIN_MAX) return 'long chain';
  if ((st.chainBytes || 0) > (st.baseBytes || 0) * CHAIN_BYTES_SHARE) return 'heavy chain';
  if (now - (st.baseTs || 0) >= BASE_MAX_AGE_MS) return 'daily';
  return '';
}

/** Arms the push alarm for when the next push may go (`sooner`: move an armed one earlier). */
async function armAlarm(sooner = false): Promise<void> {
  if (!(await loadConfig())) return;
  const existing = await getAlarm(ALARM);
  if (existing && !sooner) return;
  const st = await getState();
  const dirty = await readDirty();
  if (st.baseId && dirty.valid && !dirty.keys.length) return; // nothing waiting
  const now = Date.now();
  const { delay, gap } = pace(st, now);
  let wait = Math.max(delay, gap - (now - (st.lastPushTs || 0)) / 60_000);
  if (st.baseId && !chainOpen(st, dirty, now)) wait = Math.max(wait, BASE_GAP_MIN - (now - (st.baseTryTs || 0)) / 60_000);
  else if (st.baseId) {
    // Only keys too big for every packet are waiting: they go BIG_GAP_MIN after the last.
    const big = new Set(st.bigKeys || []);
    if (dirty.keys.every((k) => big.has(k))) wait = Math.max(wait, BIG_GAP_MIN - (now - (st.bigTs || 0)) / 60_000);
  }
  const when = now + Math.max(wait, FAST_DELAY_MIN) * 60_000;
  if (existing && existing.scheduledTime <= when) return;
  chrome.alarms.create(ALARM, { when });
}

async function gzip(text: string): Promise<ArrayBuffer> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
// 1114: gzips a snapshot written piece by piece, so it never sits whole in memory as one string.
async function gzipPieces(pieces: Iterable<string>): Promise<ArrayBuffer> {
  const cs = new CompressionStream('gzip');
  const out = new Response(cs.readable).arrayBuffer();
  const w = cs.writable.getWriter();
  const enc = new TextEncoder();
  let buf = '';
  for (const p of pieces) {
    buf += p;
    if (buf.length >= 262_144) { await w.write(enc.encode(buf)); buf = ''; }
  }
  if (buf) await w.write(enc.encode(buf));
  await w.close();
  return out;
}

// 1114: KV keys this laptop syncs (chrome.storage.local.getKeys, Chrome 130+).
async function syncedKeyCount(st: SyncState): Promise<number> {
  const area = chrome.storage.local as unknown as { getKeys?: () => Promise<string[]> };
  if (typeof area.getKeys === 'function') { try { return (await area.getKeys()).filter(syncedKey).length; } catch { /* below */ } }
  return st.keyCount || 0;
}

// 589: one push at a time. Sync now, a reload and the timed push could run
// together, and two snapshots committing at once lost the newer one's parts. A
// push asked for while one runs runs once after it, with the newest storage.
// 1114: baseNow lets a full snapshot go before BASE_GAP_MIN (Sync now, a graded
// fight); always commits a packet even when nothing changed (Sync now waits for one).
interface PushAsk { baseNow?: boolean; always?: boolean }
let _pushing: Promise<void> | null = null;
let _pushAgain = false;
let _pushAsk: PushAsk = {};
async function push(ask: PushAsk = {}): Promise<void> {
  _pushAsk = { baseNow: _pushAsk.baseNow || ask.baseNow, always: _pushAsk.always || ask.always };
  if (_pushing) { _pushAgain = true; return _pushing; }
  _pushing = (async () => {
    try {
      do { _pushAgain = false; const a = _pushAsk; _pushAsk = {}; await pushOnce(a); } while (_pushAgain);
    } finally { _pushing = null; }
    // Something still waits (a big key, a packet that failed, a base waiting on its gap).
    await armAlarm();
  })();
  return _pushing;
}

async function pushOnce(ask: PushAsk): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg) return;
  // The state before the change list: pull() marks keys before it records entries as applied.
  const st = await getState();
  const dirty = await readDirty();
  const now = Date.now();
  const baseOk = !!ask.baseNow || !st.baseId || now - (st.baseTryTs || 0) >= BASE_GAP_MIN * 60_000;
  if (!chainOpen(st, dirty, now)) {
    if (baseOk) await pushBase(cfg, !st.baseId ? 'first' : !dirty.valid ? 'change list unknown (restart or site mismatch)' : (st.deltaOffUntil || 0) > now ? 'older site' : 'long chain');
    return;
  }
  // A base that's due goes right after a last packet with what's pending, so a phone
  // holding the chain only notes the new base (it reads `changed` empty).
  const due = baseOk ? baseDue(st, now) : '';
  const r = await pushDelta(cfg, st, dirty, { always: !!ask.always && !due, withBig: !!due });
  if (r === 'rebase') {
    await forgetDirty();
    if (baseOk) await pushBase(cfg, 'the site moved on');
    return;
  }
  if (due && r !== 'error') await pushBase(cfg, due);
}

// 1114: one change packet on the current base: the keys changed since the last push.
async function pushDelta(cfg: SyncConfig, st: SyncState, dirty: DirtySet, opt: { always: boolean; withBig: boolean }): Promise<'ok' | 'none' | 'rebase' | 'error'> {
  const now = Date.now();
  const bigKnown = new Set(st.bigKeys || []);
  const bigOk = opt.withBig || now - (st.bigTs || 0) >= BIG_GAP_MIN * 60_000;
  const want = dirty.keys.filter((k) => syncedKey(k) && (bigOk || !bigKnown.has(k)));
  if (!want.length && !opt.always) return 'none';
  // Phone entries this packet's data already holds (read before the storage).
  const landed = st.applied || [];
  // Off the list before the storage read: a change from here on is marked again and rides the next packet.
  await unmarkDirty(new Set(want));
  const vals = want.length ? await storageGet(want) : {};
  const pieces: string[] = [];
  const del: string[] = [];
  const held: string[] = [];
  let sentBig = false;
  for (const k of want) {
    if (!(k in vals)) { del.push(k); continue; }
    const t = JSON.stringify(vals[k]);
    if (t === undefined) continue;
    if (t.length > BIG_KEY_CHARS) {
      if (!bigOk) { held.push(k); continue; }
      sentBig = true;
    }
    pieces.push(`${JSON.stringify(k)}:${t}`);
  }
  if (held.length) {
    await markDirty(held);
    await updateState((s) => ({ bigKeys: [...new Set([...(s.bigKeys || []), ...held])] }));
  }
  const sent = want.filter((k) => !held.includes(k));
  if (!pieces.length && !del.length && !opt.always) return 'none';
  const exportedAt = new Date(now).toISOString();
  const keyCount = await syncedKeyCount(st);
  const body = await gzip(`{"__ufcDelta":true,"version":1,"base":${JSON.stringify(st.baseId)},"prev":${JSON.stringify(st.tipId || '')},"exportedAt":${JSON.stringify(exportedAt)},"keyCount":${keyCount},"landed":${JSON.stringify(landed)},"del":${JSON.stringify(del)},"set":{${pieces.join(',')}}}`);
  const id = newId();
  const headers = { 'X-Sync-Key': cfg.key };
  let writes = 0;
  try {
    const put = await fetch(`${cfg.url}/api/delta?id=${id}`, { method: 'PUT', headers, body });
    if (put.status === 404) {
      // A phone site from before 1114: full snapshots until it's updated.
      await markDirty(sent);
      await setState({ deltaOffUntil: now + DELTA_OFF_MS });
      console.warn('[Phone sync] the phone site is older than pass 1114 (run npm run update): sending full snapshots');
      return 'rebase';
    }
    if (!put.ok) throw new Error(`packet: http ${put.status}`);
    writes++;
    const r = await fetch(`${cfg.url}/api/commit`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'delta', base: st.baseId, prev: st.tipId || '', id, bytes: body.byteLength, keys: sent.length, keyCount, exportedAt }),
    });
    if (r.status === 409 || r.status === 400) {
      const why = ((await r.json().catch(() => ({}))) as { error?: string }).error || `http ${r.status}`;
      await updateState((s) => ({ kvDay: utcDay(), kvWrites: writesToday(s) + writes, ...(r.status === 400 ? { deltaOffUntil: now + DELTA_OFF_MS } : {}) }));
      console.log(`[Phone sync] the site's chain isn't the one this laptop built on (${why}): sending a full snapshot`);
      return 'rebase';
    }
    if (!r.ok) throw new Error(`commit: http ${r.status}`);
    writes++;
    await updateState((s) => ({
      lastPushTs: now, lastResult: 'ok', lastBytes: body.byteLength, lastKind: 'delta', keyCount,
      chainLen: (s.chainLen || 0) + 1, chainBytes: (s.chainBytes || 0) + body.byteLength, tipId: id,
      ...(sentBig ? { bigTs: now } : {}),
      kvDay: utcDay(), kvWrites: writesToday(s) + writes,
    }));
    console.log(`[Phone sync] sent ${sent.length} changed key(s), ${(body.byteLength / 1024).toFixed(1)} KB gzipped`);
    return 'ok';
  } catch (e) {
    const msg = errText(e);
    await markDirty(sent); // never landed: they ride the next packet
    // Counted as a push so a dead Worker is retried on the normal gap, not in a loop.
    await updateState((s) => ({ lastPushTs: now, lastResult: `error: ${msg}`, kvDay: utcDay(), kvWrites: writesToday(s) + writes }));
    console.warn('[Phone sync] push failed:', msg);
    return 'error';
  }
}

// The full snapshot (the base): every synced key, uploaded in parts and committed.
async function pushBase(cfg: SyncConfig, why: string): Promise<boolean> {
  const st = await getState();
  // Read before the storage, so every entry acked is already in this snapshot.
  const ack = st.applied || [];
  // 1114: the change list starts over here; what it held is what changed since the
  // chain's last packet (unknown after a restart), for the phone.
  const before = await restartDirty();
  const from = st.baseId ? { base: st.baseId, tip: st.tipId || '' } : null;
  const changed = from && before.valid ? before.keys : null;
  const all = await storageGet(null);
  const keys = Object.keys(all).filter(syncedKey);
  const exportedAt = new Date().toISOString();
  const big: string[] = [];
  const body = await gzipPieces((function* () {
    yield `{"__ufcBackup":true,"version":1,"exportedAt":${JSON.stringify(exportedAt)},"keyCount":${keys.length},"storage":{`;
    let first = true;
    for (const k of keys) {
      const t = JSON.stringify(all[k]);
      if (t === undefined) continue;
      if (t.length > BIG_KEY_CHARS) big.push(k);
      yield `${first ? '' : ','}${JSON.stringify(k)}:${t}`;
      first = false;
    }
    yield '}}';
  })());
  const id = newId();
  const parts = Math.max(1, Math.ceil(body.byteLength / PART_BYTES));
  const headers = { 'X-Sync-Key': cfg.key };
  const now = Date.now();
  let writes = 0;
  try {
    for (let i = 0; i < parts; i++) {
      const chunk = body.slice(i * PART_BYTES, (i + 1) * PART_BYTES);
      const r = await fetch(`${cfg.url}/api/part?id=${id}&i=${i}`, { method: 'PUT', headers, body: chunk });
      if (!r.ok) throw new Error(`part ${i}: http ${r.status}`);
      writes++;
    }
    const r = await fetch(`${cfg.url}/api/commit`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, parts, bytes: body.byteLength, exportedAt, keyCount: keys.length, ack, from, changed }),
    });
    if (!r.ok) throw new Error(`commit: http ${r.status}`);
    const res = (await r.json().catch(() => ({}))) as { stale?: boolean; dropped?: number };
    if (res.stale) throw new Error('the site holds a newer snapshot');
    const acked = new Set(ack);
    await updateState((s) => ({
      lastPushTs: now, lastResult: 'ok', lastBytes: body.byteLength, lastKind: 'base', keyCount: keys.length,
      baseId: id, baseTs: now, baseTryTs: now, baseBytes: body.byteLength, chainLen: 0, chainBytes: 0, tipId: '', bigKeys: big,
      applied: (s.applied || []).filter((oid) => !acked.has(oid)),
      ackedRecent: [...(s.ackedRecent || []), ...ack].slice(-ACKED_KEEP),
      // parts, the commit, the old snapshot's parts deleted, the outbox acked, the old
      // chain's big packets deleted
      kvDay: utcDay(), kvWrites: writesToday(s) + writes + 1 + parts + (ack.length ? 1 : 0) + (Number(res.dropped) || 0),
    }));
    console.log(`[Phone sync] full snapshot (${why}): ${keys.length} keys, ${(body.byteLength / 1048576).toFixed(1)} MB gzipped`);
    return true;
  } catch (e) {
    const msg = errText(e);
    await forgetDirty(before.keys); // the next push is a full snapshot again
    await updateState((s) => ({ lastPushTs: now, baseTryTs: now, lastResult: `error: ${msg}`, kvDay: utcDay(), kvWrites: writesToday(s) + writes }));
    console.warn('[Phone sync] push failed:', msg);
    return false;
  }
}

/** 729: a fight just graded on card night: push now (its ledgers and slips) instead of
 *  at the next timed push, at most every LIVE_PUSH_GAP_MIN. */
export async function requestPhonePush(why: string): Promise<void> {
  if (!(await loadConfig())) return;
  const { lastPushTs = 0 } = await getState();
  const sinceMin = (Date.now() - lastPushTs) / 60000;
  await clearAlarm(ALARM);
  if (sinceMin >= LIVE_PUSH_GAP_MIN) { console.log(`[Phone sync] pushing now (${why})`); await push({ baseNow: true }); }
  else chrome.alarms.create(ALARM, { delayInMinutes: Math.max(0.5, LIVE_PUSH_GAP_MIN - sinceMin) });
}

/** 556h: the fight night tracker's summary for the phone (one small KV value). */
export async function pushLive(state: { at: number }, force = false): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg) return;
  const text = JSON.stringify({ ...state, at: 0 });
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  const sig = `${text.length}:${h}`;
  const { liveSig, liveTs = 0 } = await getState();
  // 658: GRADE NOW sends even when nothing changed, so the phone sees the fresh check.
  if (!force && sig === liveSig && Date.now() - liveTs < LIVE_BEAT_MIN * 60000) return;
  try {
    const r = await fetch(`${cfg.url}/api/live`, {
      method: 'PUT',
      headers: { 'X-Sync-Key': cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    if (!r.ok) throw new Error(`http ${r.status}`);
    await countWrites(1, { liveSig: sig, liveTs: Date.now() });
  } catch (e) {
    console.warn('[Phone sync] fight night push failed:', e instanceof Error ? e.message : String(e));
  }
}

/** GLOW-UP 616: breakdown notes, transcript status and leans straight to the phone
 *  (the Worker keeps the latest), so they don't wait for the next full snapshot. */
export async function pushBreakdowns(payload: { v: 1; at: number } & Record<string, unknown>): Promise<boolean> {
  const cfg = await loadConfig();
  if (!cfg) return false;
  try {
    const r = await fetch(`${cfg.url}/api/bd`, { method: 'PUT', headers: { 'X-Sync-Key': cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (!r.ok) throw new Error(`http ${r.status}`);
    await countWrites(1);
    return true;
  } catch (e) {
    console.warn('[Phone sync] breakdowns push failed:', e instanceof Error ? e.message : String(e));
    return false;
  }
}

/**
 * GLOW-UP 612: hands notifications to the Worker, which sends them to every phone
 * that turned alerts on (web/push.js). True when the Worker took them (a phone
 * with alerts off is still a success: there was nobody to send to).
 */
export async function sendPhoneAlerts(messages: Array<{ title: string; body: string; tag: string; url: string }>): Promise<boolean> {
  if (!messages.length) return true;
  const cfg = await loadConfig();
  if (!cfg) return false;
  try {
    const r = await fetch(`${cfg.url}/api/push/send`, {
      method: 'POST',
      headers: { 'X-Sync-Key': cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    });
    if (!r.ok) throw new Error(`http ${r.status}`);
    const res = await r.json().catch(() => ({})) as { sent?: number; subs?: number; errors?: unknown[] };
    console.log(`[Phone alerts] ${messages.length} alert(s) → ${res.sent ?? 0} sent to ${res.subs ?? 0} phone(s)${res.errors?.length ? ` · errors ${JSON.stringify(res.errors)}` : ''}`);
    return true;
  } catch (e) {
    console.warn('[Phone alerts] send failed:', e instanceof Error ? e.message : String(e));
    return false;
  }
}

// ── PASS 787 · weekly cloud copy of the line archive ────────────────────────
// line_history_archive_v1 (GLOW-UP 544: every line each book posted, per card) is
// the one big store the phone snapshot skips, so it lived only on this laptop: a
// lost or wiped Chrome profile would take every past card's line movement with it,
// and the cloud couldn't test anything that needs openers and closes (Market Ripple).
// Once a week this uploads it gzipped to the Worker as its own copy (the Worker keeps
// the newest ARCH_KEEP), and scripts/snapshot-drop.mjs carries the newest copy into
// the private ufc-snapshots repo for cloud sessions. Restore: ⋯ Archive › ⇪ Import
// line history takes the file dev/fetch-line-archive.mjs writes.
const ARCH_ALARM = 'line_archive_cloud_copy';
const ARCH_KEY = 'line_history_archive_v1';
const ARCH_EVERY_MS = 7 * 86_400_000;
const ARCH_CHECK_MIN = 6 * 60;
// A failed try waits this long before the next, so a dead Worker isn't hit every check.
const ARCH_RETRY_MS = 12 * 3_600_000;

export interface LineArchiveCopyStatus { at?: number; result?: string; bytes?: number; cards?: number; points?: number; nextAt?: number; on: boolean }

export async function lineArchiveCopyStatus(): Promise<LineArchiveCopyStatus> {
  const cfg = await loadConfig();
  const s = await getState();
  return { on: !!cfg, at: s.archTs, result: s.archResult, bytes: s.archBytes, cards: s.archCards, points: s.archPoints, nextAt: s.archTs ? s.archTs + ARCH_EVERY_MS : undefined };
}

let _archBusy: Promise<LineArchiveCopyStatus> | null = null;
/** Uploads the line archive now when `force`, else only when the last good copy is a week old. */
export function copyLineArchive(force = false): Promise<LineArchiveCopyStatus> {
  if (!_archBusy) _archBusy = copyLineArchiveOnce(force).finally(() => { _archBusy = null; });
  return _archBusy;
}

async function copyLineArchiveOnce(force: boolean): Promise<LineArchiveCopyStatus> {
  const cfg = await loadConfig();
  if (!cfg) return lineArchiveCopyStatus();
  const s = await getState();
  const now = Date.now();
  if (!force && s.archTs && now - s.archTs < ARCH_EVERY_MS) return lineArchiveCopyStatus();
  if (!force && s.archTryTs && s.archResult && s.archResult !== 'ok' && now - s.archTryTs < ARCH_RETRY_MS) return lineArchiveCopyStatus();
  const raw = await new Promise<Record<string, unknown>>((res) => chrome.storage.local.get([ARCH_KEY], (d) => res(d || {})));
  const arch = raw[ARCH_KEY] as { cards?: Record<string, { series?: Record<string, Record<string, unknown[]>> }> } | undefined;
  const cardMap = arch && arch.cards && typeof arch.cards === 'object' ? arch.cards : null;
  if (!cardMap || !Object.keys(cardMap).length) {
    await setState({ archTryTs: now, archResult: 'empty: no line archive yet' });
    return lineArchiveCopyStatus();
  }
  let points = 0;
  for (const c of Object.values(cardMap)) for (const books of Object.values(c?.series || {})) for (const pts of Object.values(books || {})) points += Array.isArray(pts) ? pts.length : 0;
  const cards = Object.keys(cardMap).length;
  const exportedAt = new Date(now).toISOString();
  // The same shape as ⋯ More > Backup, so ⇪ Import line history reads it as is.
  const body = await gzip(JSON.stringify({ __ufcBackup: true, version: 1, exportedAt, keyCount: 1, storage: { [ARCH_KEY]: arch } }));
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const parts = Math.max(1, Math.ceil(body.byteLength / PART_BYTES));
  const headers = { 'X-Sync-Key': cfg.key };
  try {
    for (let i = 0; i < parts; i++) {
      const r = await fetch(`${cfg.url}/api/archive/part?id=${id}&i=${i}`, { method: 'PUT', headers, body: body.slice(i * PART_BYTES, (i + 1) * PART_BYTES) });
      if (!r.ok) throw new Error(r.status === 404 ? 'the phone site is older than pass 787 (run npm run update)' : `part ${i}: http ${r.status}`);
    }
    const r = await fetch(`${cfg.url}/api/archive/commit`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, parts, bytes: body.byteLength, exportedAt, cards, points }),
    });
    if (!r.ok) throw new Error(`commit: http ${r.status}`);
    // 1114: parts, the list, and the parts of the copy that drops out
    await countWrites(parts * 2 + 1, { archTs: now, archTryTs: now, archResult: 'ok', archBytes: body.byteLength, archCards: cards, archPoints: points });
    console.log(`[Line archive copy] ${cards} cards, ${points} points, ${(body.byteLength / 1048576).toFixed(1)} MB gzipped`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await setState({ archTryTs: now, archResult: `error: ${msg}` });
    console.warn('[Line archive copy] failed:', msg);
  }
  return lineArchiveCopyStatus();
}

export function initCloudSync(): void {
  // 1114: every synced key that changes goes on the change list for the next packet.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const keys = Object.keys(changes).filter(syncedKey);
    // `sooner`: a small change mustn't wait on an alarm armed for a held big key or a
    // slow lane; armAlarm still keeps the lane's gap since the last push.
    if (keys.length) void markDirty(keys).then(() => armAlarm(true));
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) void push();
    else if (alarm.name === PULL_ALARM) void pull();
    else if (alarm.name === ARCH_ALARM) void copyLineArchive();
  });
  void loadConfig().then((cfg) => {
    if (!cfg) return;
    chrome.alarms.get(PULL_ALARM, (a) => { if (!a || a.periodInMinutes !== PULL_EVERY_MIN) chrome.alarms.create(PULL_ALARM, { periodInMinutes: PULL_EVERY_MIN }); });
    void pull();
    // 787: checks every 6 hours; uploads when the last good copy is a week old.
    chrome.alarms.get(ARCH_ALARM, (a) => { if (!a || a.periodInMinutes !== ARCH_CHECK_MIN) chrome.alarms.create(ARCH_ALARM, { delayInMinutes: 10, periodInMinutes: ARCH_CHECK_MIN }); });
  });
  // First run after setup: push what is already there.
  void getState().then((s) => { if (!s.lastPushTs) void armAlarm(); });
}
