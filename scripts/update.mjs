// GLOW-UP 556c — `npm run update`: everything after a merge in one command.
//   1. git pull (fast-forward only, so it never makes a merge commit)
//   2. npm run phone:deploy (builds dist, rebuilds the phone site, uploads it)
//      Skipped when the phone site was never set up (no web/wrangler.toml).
//   3. Writes update-stamp.json (gitignored). The open analyzer tab notices it
//      within a minute and shows ↻ UPDATE READY; one click reloads the
//      extension and reopens the analyzer.
// 556g: it also lists what the pull brought, from src/config/whats-new.ts.
// Flags: --no-phone skips step 2.
// 722: while it runs, update-busy.json tells the extension not to reload (a reload
// mid-build froze Chrome on "Error Loading Extension" on 11-07). The build goes
// through scripts/build-safe.mjs, and a dist/ copy changed here is kept across the
// pull instead of being put back to the old committed build. At the end it watches the
// phone site's snapshot for a few minutes (asking the laptop for a push, 722b) to confirm the extension came back on the
// new code. --no-check skips that wait.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRANCH = 'feature/sleek-theme-v1';
const noPhone = process.argv.includes('--no-phone');
const noCheck = process.argv.includes('--no-check');

// 722: the extension holds any reload while this file exists (and is under 15 minutes old).
const BUSY = path.join(ROOT, 'update-busy.json');
fs.writeFileSync(BUSY, JSON.stringify({ at: Date.now() }) + '\n');
const clearBusy = () => { try { fs.rmSync(BUSY, { force: true }); } catch { /* gone already */ } };
process.on('exit', clearBusy);

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32', ...opts });
const read = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' });
  return r.status === 0 ? String(r.stdout).trim() : '';
};
const stop = (msg) => { console.error(`\n✕ ${msg}`); process.exit(1); };

const branch = read('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
if (branch !== BRANCH) console.warn(`! This folder is on ${branch || 'an unknown branch'}, not ${BRANCH}. Updating ${branch} anyway.`);
const before = read('git', ['rev-parse', '--short', 'HEAD']);

console.log('\n[1/3] git pull');
// 722: a dist/ build that differs from the committed copy (the normal case: the build
// isn't committed after every pass) used to be put back to the committed copy before the
// pull, leaving an old, mismatched dist/ on disk until the rebuild finished. Keep this
// copy aside, pull, and put it straight back; the build below then brings it up to date.
const KEEP = path.join(ROOT, '.dist-keep');
const builtChanged = read('git', ['diff', '--name-only', 'HEAD', '--', 'dist']).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
if (builtChanged.length) {
  fs.rmSync(KEEP, { recursive: true, force: true });
  for (const f of builtChanged) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    fs.mkdirSync(path.dirname(path.join(KEEP, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(KEEP, f));
  }
  run('git', ['checkout', '--', ...builtChanged]);
}
const restoreKept = () => {
  for (const f of builtChanged) {
    const src = path.join(KEEP, f);
    if (!fs.existsSync(src)) continue;
    const tmp = `${path.join(ROOT, f)}.swap-${process.pid}`;
    fs.copyFileSync(src, tmp);
    fs.renameSync(tmp, path.join(ROOT, f));
  }
  fs.rmSync(KEEP, { recursive: true, force: true });
};
const pulled = run('git', ['pull', '--ff-only']).status === 0;
if (builtChanged.length) restoreKept();
if (!pulled) {
  stop('git pull stopped. If it says your local changes would be overwritten, run `git stash`, then `npm run update` again.');
}
const after = read('git', ['rev-parse', '--short', 'HEAD']);
console.log(before === after ? `Already up to date at ${after}.` : `Updated ${before} → ${after}.`);

const phoneReady = fs.existsSync(path.join(ROOT, 'web', 'wrangler.toml'));
if (noPhone || !phoneReady) {
  console.log('\n[2/3] npm run build');
  if (run('npm', ['run', 'build']).status !== 0) stop('The build failed; the extension keeps running the last good build.');
  console.log(`Phone site skipped${noPhone ? ' (--no-phone)' : ' (not set up on this laptop)'}.`);
} else {
  console.log('\n[2/3] npm run phone:deploy');
  if (run('npm', ['run', 'phone:deploy']).status !== 0) {
    stop('The phone deploy failed (the laptop code is already updated). Run `npm run phone:deploy` to retry it.');
  }
}

// The entries in src/config/whats-new.ts that the old commit didn't have.
const WN = 'src/config/whats-new.ts';
const entries = (src) => [...String(src).matchAll(/id: '([^']+)', date: '[^']*', title: (?:'((?:[^'\\]|\\.)*)'|"([^"]*)")/g)]
  .map((m) => ({ id: m[1], title: (m[2] ?? m[3] ?? '').replace(/\\'/g, "'") }));
if (before && before !== after) {
  const now = entries(fs.existsSync(path.join(ROOT, WN)) ? fs.readFileSync(path.join(ROOT, WN), 'utf8') : '');
  const old = read('git', ['show', `${before}:${WN}`]);
  // Counted per id: when the pull adds a note whose id an older note already uses, the
  // id's extra copies are the new notes, and new notes go on top.
  const extra = new Map();
  for (const e of now) extra.set(e.id, (extra.get(e.id) || 0) + 1);
  for (const e of entries(old)) extra.set(e.id, (extra.get(e.id) || 0) - 1);
  const fresh = now.filter((e) => { const k = extra.get(e.id) || 0; if (k <= 0) return false; extra.set(e.id, k - 1); return true; });
  if (fresh.length) {
    console.log("\nWhat's new:");
    for (const e of fresh) console.log(`  ${e.id.padEnd(5)} ${e.title}`);
  }
}

const stampText = JSON.stringify({ commit: after, at: new Date().toISOString() });
fs.writeFileSync(path.join(ROOT, 'update-stamp.json'), stampText + '\n');
clearBusy();
console.log('\n[3/3] Done. In the analyzer tab, click ↻ UPDATE READY (top bar) to reload the extension.');
console.log('      No analyzer tab open? Reload the extension from the extensions page as usual.');
if (phoneReady && !noPhone) console.log('      Phone: close and reopen the home-screen site.');

// ── 722: did the extension come back? ───────────────────────────────────────
// The extension records the stamp it loaded (ext_loaded_update_stamp) and syncs it to
// the phone site, so the snapshot shows whether Chrome is running the new code. No
// sync at all for a while after the update means the extension isn't running.
const syncCfg = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'cloud-sync.local.json'), 'utf8')); } catch { return null; } })();
if (!noCheck && syncCfg && syncCfg.url && syncCfg.key) {
  const { gunzipSync } = await import('node:zlib');
  const base = String(syncCfg.url).replace(/\/+$/, '');
  const get = async (p) => {
    const r = await fetch(base + p, { headers: { 'X-Sync-Key': syncCfg.key }, cache: 'no-store' });
    if (!r.ok) throw new Error(`${p} answered ${r.status}`);
    return r;
  };
  // 722b: the laptop pushes a snapshot at most every 15 minutes, so just waiting
  // reported "hasn't synced" while all was well. Ask for a push instead, the way the
  // phone's 📱 Sync now does (a '__msg' PUSH_NOW the extension reads on its 2-minute
  // pull): once after the reload has had time to happen, again later if the first
  // answer still shows the old code (a reload waits while someone uses the analyzer).
  const askPush = async () => {
    const oid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    try {
      await fetch(base + '/api/outbox', {
        method: 'POST',
        headers: { 'X-Sync-Key': syncCfg.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ oid, key: '__msg', ops: [{ msg: { type: 'PUSH_NOW' } }] }),
      });
    } catch { /* offline: the wait below says so */ }
  };
  const WAIT_MS = 7 * 60_000;
  const ASK_AT = [75_000, 4 * 60_000];
  const t0 = Date.now();
  let seen = '';
  let result = 'timeout';
  let lastSync = 0;
  console.log('\nChecking that the extension reloads on the new code (up to 7 minutes; --no-check skips this)...');
  while (Date.now() - t0 < WAIT_MS) {
    await new Promise((res) => setTimeout(res, 20_000));
    while (ASK_AT.length && Date.now() - t0 >= ASK_AT[0]) { ASK_AT.shift(); await askPush(); }
    try {
      const m = await (await get('/api/manifest')).json();
      lastSync = Date.parse(m.exportedAt) || 0;
      if (!m.id || m.id === seen || lastSync < t0) continue;
      seen = m.id;
      const parts = [];
      for (let i = 0; i < m.parts; i++) parts.push(Buffer.from(await (await get(`/api/part?id=${m.id}&i=${i}`)).arrayBuffer()));
      const loaded = JSON.parse(gunzipSync(Buffer.concat(parts)).toString('utf8'))?.storage?.ext_loaded_update_stamp;
      if (String(loaded || '').trim() === stampText) { result = 'ok'; break; }
    } catch (e) {
      result = `error: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  if (result === 'ok') console.log('✓ The extension reloaded on the new code and synced.');
  else if (lastSync >= t0) console.log('! The extension is running and syncing, but still on the old code. It waits while someone is using the analyzer: click ↻ UPDATE READY, or tap ⋯ More › ↻ Reload laptop on the phone.');
  else console.log(`✕ The extension hasn't synced since the update${result.startsWith('error') ? ` (${result})` : ''}. Chrome may be closed or showing "Error Loading Extension": click Retry there, or reload it at chrome://extensions.`);
}
