// PASS 722 — `npm run build` without a half-written extension.
// tsc used to write straight into dist/, file by file, for a minute or more. If Chrome
// reloaded the extension in that window (an idle auto-reload, ↻ Reload laptop from the
// phone, a browser restart) it read a half-written or mismatched set, failed with
// "Could not load background script", and sat on an "Error Loading Extension" box
// until someone clicked Retry (11-07: nothing fetched or synced for 7 hours).
// Now tsc builds into .dist-next/ and only a clean build is moved into dist/: each
// changed file is written next to its target and renamed over it (a rename is all
// or nothing), and background.js goes last, so the extension's entry point only
// changes once everything it imports is already in place. A failed build leaves
// dist/ exactly as it was.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEXT = path.join(ROOT, '.dist-next');
const DIST = path.join(ROOT, 'dist');
const LAST = ['background.js', 'background.js.map', 'background.d.ts', 'background.d.ts.map'];

fs.rmSync(NEXT, { recursive: true, force: true });
const tsc = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
const r = spawnSync(process.execPath, [tsc, '--outDir', NEXT], { cwd: ROOT, stdio: 'inherit' });
if (r.status !== 0) {
  fs.rmSync(NEXT, { recursive: true, force: true });
  console.error('\n✕ The build failed, so dist/ was left as it was (the extension keeps running the last good build).');
  process.exit(r.status || 1);
}

const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else files.push(path.relative(NEXT, p));
  }
};
walk(NEXT);
files.sort((a, b) => Number(LAST.includes(a)) - Number(LAST.includes(b)));

const same = (a, b) => {
  try { return fs.statSync(a).size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; }
};
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
let moved = 0;
for (const rel of files) {
  const src = path.join(NEXT, rel);
  const dst = path.join(DIST, rel);
  if (same(src, dst)) continue;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const tmp = `${dst}.swap-${process.pid}`;
  fs.copyFileSync(src, tmp);
  // Windows can refuse a rename for a moment while something is reading the file.
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, dst); break; } catch (e) {
      if (i >= 20) { fs.rmSync(tmp, { force: true }); throw e; }
      sleep(150);
    }
  }
  moved++;
}
fs.rmSync(NEXT, { recursive: true, force: true });
console.log(`Build ready: ${moved} file${moved === 1 ? '' : 's'} changed in dist/.`);

// What's New ids are picked by hand in parallel PRs. A repeat no longer hides a note
// (services/whats-new-seen.ts), but `npm run update` and the list read better with one id
// per note, so say so here. Only a warning: a note's id never fails the build.
try {
  const wn = fs.readFileSync(path.join(ROOT, 'src', 'config', 'whats-new.ts'), 'utf8');
  const seen = fs.readFileSync(path.join(ROOT, 'src', 'services', 'whats-new-seen.ts'), 'utf8');
  const old = seen.match(/WHATS_NEW_OLD_REPEATS[^=]*=\s*\[([^\]]*)\]/);
  const known = new Set(old ? [...old[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : []);
  const count = new Map();
  for (const m of wn.matchAll(/\bid: '([^']+)', date: '/g)) count.set(m[1], (count.get(m[1]) || 0) + 1);
  const rep = [...count].filter(([id, n]) => n > 1 && !known.has(id)).map(([id]) => `'${id}'`);
  if (rep.length) console.warn(`⚠ What's New: ${rep.join(', ')} ${rep.length === 1 ? 'is' : 'are'} used by more than one note. Give the newer note its own id in src/config/whats-new.ts.`);
} catch { /* the check is optional */ }
