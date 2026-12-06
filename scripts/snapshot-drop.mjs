// PASS 777 · a fresh snapshot for Claude's cloud sessions.
// The cloud sessions can't reach the phone site (their network allowlist blocks it),
// and the laptop link drops, so audits and tests kept running on week-old backups.
// This copies the newest phone-site snapshot (the same one ⋯ More > Backup and
// dev/fetch-snapshot.mjs read) into a PRIVATE GitHub repo the cloud sessions can
// clone. Run by scripts/auto-update.mjs every 3 hours and after each update; by
// hand: node scripts/snapshot-drop.mjs
//
// PASS 787: also line-archive.json.gz, the newest weekly cloud copy of the line
// archive (line_history_archive_v1, every line each book posted per card), which
// the snapshot leaves out. Same backup shape, holding only that key. Kept from the
// last drop when the phone site has no copy or can't be read.
//
// What goes up: snapshot.json.gz (the backup, gzipped as the phone site serves it)
// and meta.json (when it was synced and written, how many keys). The phone sync
// already leaves out keys with api_key/token/secret in the name; this also refuses
// to push if the sync URL or key text appears anywhere in it. Never the public
// analyzer repo, never the brain.
//
// The repo keeps ONE commit: each drop replaces the last (an orphan commit,
// force-pushed to main), so it stays the size of one backup. Only this repo is
// ever force-pushed. Local clone: snapshots/ in this folder (gitignored).
//
// Exit codes: 0 pushed or unchanged · 2 no cloud-sync.local.json · 3 the private
// repo doesn't exist or this laptop can't push to it · 4 refused (secret found)
// · 1 anything else.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { readSnapshot, syncSig, syncedAt } from './snapshot-read.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.UFC_SNAP_DIR || path.join(ROOT, 'snapshots');
const REMOTE = process.env.UFC_SNAP_REMOTE || 'https://github.com/Pwnzero14/ufc-snapshots.git';
const CFG = process.env.UFC_SNAP_CFG || path.join(ROOT, 'cloud-sync.local.json');
const ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };

const out = (msg, code) => { console.log(msg); process.exit(code); };
const git = (args) => {
  const r = spawnSync('git', ['-C', DIR, ...args], { encoding: 'utf8', env: ENV, windowsHide: true, timeout: 120_000 });
  return { ok: r.status === 0, out: String(r.stdout || '').trim(), err: String(r.stderr || '').trim() };
};

let cfg;
try { cfg = JSON.parse(fs.readFileSync(CFG, 'utf8')); } catch { out('Snapshot skipped: no cloud-sync.local.json on this laptop.', 2); }
const base = String(cfg.url || '').replace(/\/+$/, '');
const key = String(cfg.key || '');
if (!base || !key) out('Snapshot skipped: cloud-sync.local.json has no url or key.', 2);

const get = async (p) => {
  const r = await fetch(base + p, { headers: { 'X-Sync-Key': key }, cache: 'no-store' });
  if (!r.ok) throw new Error(`the phone site answered ${r.status} for ${p.split('?')[0]}`);
  return r;
};

try {
  let m = await (await get('/api/manifest')).json();
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8')); } catch { /* first drop */ }
  // 787: the newest line archive copy, if the phone site has one (older Workers answer 404).
  let arch = null;
  try {
    const r = await fetch(base + '/api/archive/manifest', { headers: { 'X-Sync-Key': key }, cache: 'no-store' });
    if (r.ok) arch = ((await r.json()).copies || [])[0] || null;
  } catch { /* keep the last drop's copy */ }
  const archSame = !arch || (prev && prev.arch && prev.arch.id === arch.id);
  // 1114: a change packet on the same base is new data too.
  let sig = syncSig(m);
  const pushedBefore = prev && (prev.sig || prev.id) === sig && prev.pushed === true && archSame;
  if (pushedBefore && !process.argv.includes('--force')) out(`Snapshot unchanged (synced ${syncedAt(m)}).`, 0);

  // The base with the laptop's change packets laid over it (the same file as ⋯ More > Backup).
  // A new base can replace the chain between reading the manifest and its packets
  // (the old chain's big packets are deleted then): read the newer one, once.
  let snap;
  try { snap = await readSnapshot(get, m); } catch {
    m = await (await get('/api/manifest')).json();
    sig = syncSig(m);
    snap = await readSnapshot(get, m);
  }
  const { payload, baseGz, packets } = snap;
  const text = packets ? JSON.stringify(payload) : gunzipSync(baseGz).toString('utf8');
  const gz = packets ? gzipSync(text) : baseGz;
  // Never let the sync address or key leave this laptop in a backup.
  const host = (() => { try { return new URL(base).host; } catch { return base; } })();
  if (text.includes(key) || (host && text.includes(host))) out('Snapshot REFUSED: the sync key or phone-site address appears inside it. Nothing was pushed.', 4);
  const badKeys = Object.keys(payload.storage).filter((k) => /api_?key|token|secret|password/i.test(k));
  if (badKeys.length) out(`Snapshot REFUSED: ${badKeys.length} storage key(s) look like credentials. Nothing was pushed.`, 4);

  fs.mkdirSync(DIR, { recursive: true });
  if (!fs.existsSync(path.join(DIR, '.git'))) {
    if (!git(['init', '-q']).ok) throw new Error('git init failed in snapshots/');
    git(['remote', 'add', 'origin', REMOTE]);
  }
  git(['config', 'user.name', 'UFC Analyzer laptop']);
  git(['config', 'user.email', 'laptop@ufc-analyzer.invalid']);
  git(['remote', 'set-url', 'origin', REMOTE]);

  let archMeta = prev && prev.arch ? prev.arch : null;
  if (arch && !archSame) {
    const ap = [];
    for (let i = 0; i < arch.parts; i++) ap.push(Buffer.from(await (await get(`/api/archive/part?id=${encodeURIComponent(arch.id)}&i=${i}`)).arrayBuffer()));
    const agz = Buffer.concat(ap);
    const atext = gunzipSync(agz).toString('utf8');
    if (atext.includes(key) || (host && atext.includes(host))) out('Snapshot REFUSED: the sync key or phone-site address appears inside the line archive. Nothing was pushed.', 4);
    if (!JSON.parse(atext)?.storage?.line_history_archive_v1) throw new Error('the line archive copy has no line_history_archive_v1');
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(path.join(DIR, 'line-archive.json.gz'), agz);
    archMeta = { id: arch.id, exportedAt: arch.exportedAt, cards: arch.cards, points: arch.points, gzBytes: agz.length };
  }

  const meta = {
    v: 1,
    id: m.id,
    sig,
    exportedAt: syncedAt(m) || null,
    writtenAt: new Date().toISOString(),
    keys: Object.keys(payload.storage).length,
    bytes: Buffer.byteLength(text),
    gzBytes: gz.length,
    arch: archMeta,
    pushed: false,
  };
  fs.writeFileSync(path.join(DIR, 'snapshot.json.gz'), gz);
  fs.writeFileSync(path.join(DIR, 'README.md'), [
    '# ufc-snapshots (private)',
    '',
    'The newest UFC Analyzer backup, written by the laptop\'s auto-update (scripts/snapshot-drop.mjs in the analyzer repo) every 3 hours and after each update.',
    'For Claude cloud sessions: `gunzip -c snapshot.json.gz > backup.json` gives the same file as ⋯ More > Backup. `meta.json` says when it was synced.',
    '`line-archive.json.gz` (when present) is the weekly copy of the line archive (every line each book posted, per card), in the same backup shape holding only line_history_archive_v1; `meta.json` › arch says when it was copied. ⋯ Archive › ⇪ Import line history restores it.',
    'One commit only: each drop replaces the last. Keep this repo private: it holds his ledgers.',
    '',
  ].join('\n'));
  fs.writeFileSync(path.join(DIR, 'meta.json'), JSON.stringify({ ...meta, pushed: true }, null, 2) + '\n');

  // One commit: build it on an orphan branch, then make that branch main.
  git(['checkout', '-q', '--orphan', 'next']);
  git(['add', '-A']);
  const c = git(['commit', '-q', '-m', `snapshot synced ${meta.exportedAt || meta.writtenAt}`]);
  if (!c.ok) throw new Error(`git commit failed: ${c.err.split(/\r?\n/)[0] || 'unknown'}`);
  git(['branch', '-D', 'main']);
  git(['branch', '-m', 'main']);
  const p = git(['push', '-q', '-f', 'origin', 'main']);
  if (!p.ok) {
    fs.writeFileSync(path.join(DIR, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
    const why = p.err.split(/\r?\n/).find(Boolean) || 'git push failed';
    if (/not found|does not exist|does not appear|repository .* not|403|denied/i.test(why)) out(`Snapshot not pushed: the private repo Pwnzero14/ufc-snapshots is missing or this laptop can't push to it (${why.slice(0, 160)}).`, 3);
    throw new Error(why.slice(0, 200));
  }
  // Drop the replaced snapshot locally too, so snapshots/ stays one backup in size.
  git(['reflog', 'expire', '--expire=now', '--all']);
  git(['gc', '-q', '--prune=now']);
  const ageH = (Date.now() - Date.parse(meta.exportedAt || meta.writtenAt)) / 3.6e6;
  out(`Snapshot pushed: ${meta.keys} keys, ${(gz.length / 1e6).toFixed(1)} MB gzipped, synced ${ageH < 1 ? `${Math.round(ageH * 60)} min` : `${ageH.toFixed(1)} h`} ago.${archMeta ? ` Line archive copy ${String(archMeta.exportedAt).slice(0, 10)} (${archMeta.cards} cards).` : ''}`, 0);
} catch (e) {
  out(`Snapshot failed: ${e instanceof Error ? e.message : String(e)}`, 1);
}
