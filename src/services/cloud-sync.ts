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

const ALARM = 'cloud_sync_push';
const STATE_KEY = 'cloud_sync_state_v1';
const PUSH_DELAY_MIN = 3;
const MIN_GAP_MIN = 15;
// 556h: the tracker summary goes up when it changes, or every LIVE_BEAT_MIN so the
// phone can say how recently the laptop checked.
const LIVE_BEAT_MIN = 10;
const PULL_ALARM = 'cloud_sync_pull';
// 729: every minute (was 2), so ⚡ GRADE NOW and the phone's other taps reach the
// laptop sooner. One small KV read a minute, far under the free reads.
const PULL_EVERY_MIN = 1;
// 729: a fight graded live pushes the full snapshot at once, but never closer than this.
const LIVE_PUSH_GAP_MIN = 2;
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
}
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
// list of applied-but-unacked entries.
async function setState(patch: SyncState): Promise<void> {
  const s = { ...(await getState()), ...patch };
  return new Promise((res) => chrome.storage.local.set({ [STATE_KEY]: s }, () => res()));
}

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
    const applied = new Set((await getState()).applied || []);
    const known = (k: string): boolean => BET_KEYS.has(k) || SETTING_KEYS.has(k) || k === '__msg';
    const fresh = (Array.isArray(box) ? box : []).filter((e) => e && !applied.has(e.oid) && known(e.key) && Array.isArray(e.ops)).sort((a, b) => a.ts - b.ts);
    if (!fresh.length) return;
    const keys = [...new Set(fresh.map((e) => e.key).filter((k) => k !== '__msg'))];
    const cur = await new Promise<Record<string, unknown>>((res) => chrome.storage.local.get(keys, (d) => res(d || {})));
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
    for (const e of fresh) applied.add(e.oid);
    await setState({ applied: [...applied], lastPull: `ok: ${fresh.length} from phone` });
    console.log(`[Phone sync] saved ${fresh.length} change(s) made on the phone`);
    // 556i: after the state above, so this push acks the request too. Always a
    // push, even right after another: the phone waits for a snapshot newer than
    // the one it has on screen.
    if (pushNow) {
      await new Promise<boolean>((res) => chrome.alarms.clear(ALARM, res));
      await push();
    }
  } catch (e) {
    await setState({ lastPull: `error: ${e instanceof Error ? e.message : String(e)}` });
  }
}

async function armAlarm(): Promise<void> {
  if (!(await loadConfig())) return;
  const existing = await new Promise<chrome.alarms.Alarm | undefined>((res) => chrome.alarms.get(ALARM, res));
  if (existing) return;
  const { lastPushTs = 0 } = await getState();
  const sinceMin = (Date.now() - lastPushTs) / 60000;
  const delay = Math.max(PUSH_DELAY_MIN, MIN_GAP_MIN - sinceMin);
  chrome.alarms.create(ALARM, { delayInMinutes: delay });
}

async function gzip(text: string): Promise<ArrayBuffer> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

// 589: one push at a time. Sync now, a reload and the timed push could run
// together, and two snapshots committing at once lost the newer one's parts. A
// push asked for while one runs runs once after it, with the newest storage.
let _pushing: Promise<void> | null = null;
let _pushAgain = false;
async function push(): Promise<void> {
  if (_pushing) { _pushAgain = true; return _pushing; }
  _pushing = (async () => {
    try {
      do { _pushAgain = false; await pushOnce(); } while (_pushAgain);
    } finally { _pushing = null; }
  })();
  return _pushing;
}

async function pushOnce(): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg) return;
  // Read before the storage, so every entry acked is already in this snapshot.
  const ack = (await getState()).applied || [];
  const all = await new Promise<Record<string, unknown>>((res) => chrome.storage.local.get(null, (d) => res(d || {})));
  const storage: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(all)) if (!EXCLUDE.test(k) && !SKIP.test(k)) storage[k] = v;
  const exportedAt = new Date().toISOString();
  const body = await gzip(JSON.stringify({ __ufcBackup: true, version: 1, exportedAt, keyCount: Object.keys(storage).length, storage }));
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const parts = Math.max(1, Math.ceil(body.byteLength / PART_BYTES));
  const headers = { 'X-Sync-Key': cfg.key };
  try {
    for (let i = 0; i < parts; i++) {
      const chunk = body.slice(i * PART_BYTES, (i + 1) * PART_BYTES);
      const r = await fetch(`${cfg.url}/api/part?id=${id}&i=${i}`, { method: 'PUT', headers, body: chunk });
      if (!r.ok) throw new Error(`part ${i}: http ${r.status}`);
    }
    const r = await fetch(`${cfg.url}/api/commit`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, parts, bytes: body.byteLength, exportedAt, keyCount: Object.keys(storage).length, ack }),
    });
    if (!r.ok) throw new Error(`commit: http ${r.status}`);
    const acked = new Set(ack);
    const applied = ((await getState()).applied || []).filter((oid) => !acked.has(oid));
    await setState({ lastPushTs: Date.now(), lastResult: 'ok', lastBytes: body.byteLength, applied });
    console.log(`[Phone sync] pushed ${Object.keys(storage).length} keys, ${(body.byteLength / 1048576).toFixed(1)} MB gzipped`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Count a failure as a push so a dead Worker is retried on the normal gap, not in a loop.
    await setState({ lastPushTs: Date.now(), lastResult: `error: ${msg}` });
    console.warn('[Phone sync] push failed:', msg);
  }
}

/** 729: a fight just graded on card night: push the full snapshot now (its ledgers
 *  and slips) instead of at the next 15-minute push, at most every LIVE_PUSH_GAP_MIN. */
export async function requestPhonePush(why: string): Promise<void> {
  if (!(await loadConfig())) return;
  const { lastPushTs = 0 } = await getState();
  const sinceMin = (Date.now() - lastPushTs) / 60000;
  await new Promise<boolean>((res) => chrome.alarms.clear(ALARM, res));
  if (sinceMin >= LIVE_PUSH_GAP_MIN) { console.log(`[Phone sync] pushing now (${why})`); await push(); }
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
    await setState({ liveSig: sig, liveTs: Date.now() });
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
    await setState({ archTs: now, archTryTs: now, archResult: 'ok', archBytes: body.byteLength, archCards: cards, archPoints: points });
    console.log(`[Line archive copy] ${cards} cards, ${points} points, ${(body.byteLength / 1048576).toFixed(1)} MB gzipped`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await setState({ archTryTs: now, archResult: `error: ${msg}` });
    console.warn('[Line archive copy] failed:', msg);
  }
  return lineArchiveCopyStatus();
}

export function initCloudSync(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (Object.keys(changes).some((k) => !EXCLUDE.test(k))) void armAlarm();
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
