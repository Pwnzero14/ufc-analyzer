// GLOW-UP 556c — `npm run update`: everything after a merge in one command.
//   1. git pull (fast-forward only, so it never makes a merge commit)
//   2. npm run phone:deploy (builds dist, rebuilds the phone site, uploads it)
//      Skipped when the phone site was never set up (no web/wrangler.toml).
//   3. Writes update-stamp.json (gitignored). The open analyzer tab notices it
//      within a minute and shows ↻ UPDATE READY; one click reloads the
//      extension and reopens the analyzer.
// 556g: it also lists what the pull brought, from src/config/whats-new.ts.
// Flags: --no-phone skips step 2.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRANCH = 'feature/sleek-theme-v1';
const noPhone = process.argv.includes('--no-phone');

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
if (run('git', ['pull', '--ff-only']).status !== 0) {
  stop('git pull stopped. If it says your local changes would be overwritten, run `git stash`, then `npm run update` again.');
}
const after = read('git', ['rev-parse', '--short', 'HEAD']);
console.log(before === after ? `Already up to date at ${after}.` : `Updated ${before} → ${after}.`);

const phoneReady = fs.existsSync(path.join(ROOT, 'web', 'wrangler.toml'));
if (noPhone || !phoneReady) {
  console.log(`\n[2/3] Phone site skipped${noPhone ? ' (--no-phone)' : ' (not set up on this laptop)'}.`);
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
  const had = new Set(entries(old).map((e) => e.id));
  const fresh = now.filter((e) => !had.has(e.id));
  if (fresh.length) {
    console.log("\nWhat's new:");
    for (const e of fresh) console.log(`  ${e.id.padEnd(5)} ${e.title}`);
  }
}

fs.writeFileSync(path.join(ROOT, 'update-stamp.json'), JSON.stringify({ commit: after, at: new Date().toISOString() }) + '\n');
console.log('\n[3/3] Done. In the analyzer tab, click ↻ UPDATE READY (top bar) to reload the extension.');
console.log('      No analyzer tab open? Reload the extension from the extensions page as usual.');
if (phoneReady && !noPhone) console.log('      Phone: close and reopen the home-screen site.');
