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

const ALARM = 'cloud_sync_push';
const STATE_KEY = 'cloud_sync_state_v1';
const PUSH_DELAY_MIN = 3;
const MIN_GAP_MIN = 15;
// KV values cap at 25 MiB; stay well under.
const PART_BYTES = 20 * 1024 * 1024;
// Never leaves the laptop: API keys, login tokens, and this module's own state.
const EXCLUDE = /api_key|token|secret|auth|cookie|jwt|password|^cloud_sync_/i;
// Laptop-only data the phone never reads (GLOW-UP 544 line archive grows every card).
const SKIP = /^line_history_archive_v1$/;

interface SyncConfig { url: string; key: string }
interface SyncState { lastPushTs?: number; lastResult?: string; lastBytes?: number }

let _configPromise: Promise<SyncConfig | null> | null = null;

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

function setState(s: SyncState): Promise<void> {
  return new Promise((res) => chrome.storage.local.set({ [STATE_KEY]: s }, () => res()));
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

async function push(): Promise<void> {
  const cfg = await loadConfig();
  if (!cfg) return;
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
      body: JSON.stringify({ id, parts, bytes: body.byteLength, exportedAt, keyCount: Object.keys(storage).length }),
    });
    if (!r.ok) throw new Error(`commit: http ${r.status}`);
    await setState({ lastPushTs: Date.now(), lastResult: 'ok', lastBytes: body.byteLength });
    console.log(`[Phone sync] pushed ${Object.keys(storage).length} keys, ${(body.byteLength / 1048576).toFixed(1)} MB gzipped`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Count a failure as a push so a dead Worker is retried on the normal gap, not in a loop.
    await setState({ lastPushTs: Date.now(), lastResult: `error: ${msg}` });
    console.warn('[Phone sync] push failed:', msg);
  }
}

export function initCloudSync(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (Object.keys(changes).some((k) => !EXCLUDE.test(k))) void armAlarm();
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) void push();
  });
  // First run after setup: push what is already there.
  void getState().then((s) => { if (!s.lastPushTs) void armAlarm(); });
}
