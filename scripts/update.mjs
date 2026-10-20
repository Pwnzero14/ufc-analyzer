// GLOW-UP 556c — `npm run update`: everything after a merge in one command.
//   1. git pull (fast-forward only, so it never makes a merge commit)
//   2. npm run phone:deploy (builds dist, rebuilds the phone site, uploads it)
//      Skipped when the phone site was never set up (no web/wrangler.toml).
//   3. Writes update-stamp.json (gitignored). The open analyzer tab notices it
//      within a minute and shows ↻ UPDATE READY; one click reloads the
//      extension and reopens the analyzer.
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

fs.writeFileSync(path.join(ROOT, 'update-stamp.json'), JSON.stringify({ commit: after, at: new Date().toISOString() }) + '\n');
console.log('\n[3/3] Done. In the analyzer tab, click ↻ UPDATE READY (top bar) to reload the extension.');
console.log('      No analyzer tab open? Reload the extension from the extensions page as usual.');
if (phoneReady && !noPhone) console.log('      Phone: close and reopen the home-screen site.');
