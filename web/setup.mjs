// One-time phone site setup (GLOW-UP 532). From the project folder run:
//   npm run phone:setup
// It signs you in to Cloudflare (a browser tab opens the first time), creates
// the private storage, picks your phone key, uploads the site, and writes
// cloud-sync.local.json so the extension starts syncing after you reload it.
// Safe to run again: it reuses the storage and key it made before.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WEB = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(WEB, '..');
const CONFIG = path.join(WEB, 'wrangler.toml');
const LOCAL = path.join(ROOT, 'cloud-sync.local.json');
const KV_TITLE = 'ufc-analyzer-phone-data';
const WRANGLER = ['-y', 'wrangler@4'];

const step = (s) => console.log(`\n── ${s}`);
const run = (args, opts = {}) => spawnSync('npx', [...WRANGLER, ...args], { cwd: WEB, shell: true, encoding: 'utf8', ...opts });
const fail = (msg) => { console.error(`\n✗ ${msg}`); process.exit(1); };

// Shows wrangler's output live (it may ask a question) and also returns it.
const runLive = (args, input) => new Promise((resolve) => {
  const child = spawn('npx', [...WRANGLER, ...args], { cwd: WEB, shell: true, stdio: [input == null ? 'inherit' : 'pipe', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
  if (input != null) { child.stdin.write(input); child.stdin.end(); }
  child.on('close', (code) => resolve({ code, out }));
});

step('Cloudflare sign-in');
if (!/You are logged in/i.test(run(['whoami']).stdout || '')) {
  const r = run(['login'], { stdio: 'inherit' });
  if (r.status !== 0) fail('Cloudflare sign-in did not finish. Run npm run phone:setup again.');
}

step('Private storage');
let kvId = null;
// Run from the project root: inside web/ wrangler would prefix the title with the worker name.
const list = run(['kv', 'namespace', 'list'], { cwd: ROOT });
try { kvId = (JSON.parse(list.stdout.slice(list.stdout.indexOf('['))).find((n) => String(n.title).endsWith(KV_TITLE)) || {}).id || null; } catch { /* none yet */ }
if (!kvId) {
  const made = run(['kv', 'namespace', 'create', KV_TITLE], { cwd: ROOT });
  kvId = ((made.stdout || '').match(/id\s*=\s*"([0-9a-f]{32})"|"id":\s*"([0-9a-f]{32})"/) || []).slice(1).find(Boolean) || null;
  if (!kvId) fail(`Could not create the storage:\n${made.stdout}\n${made.stderr}`);
}
fs.writeFileSync(CONFIG, fs.readFileSync(path.join(WEB, 'wrangler.template.toml'), 'utf8').replace('__KV_ID__', kvId));
console.log(`storage ready (${kvId})`);

step('Phone key');
let prior = {};
try { prior = JSON.parse(fs.readFileSync(LOCAL, 'utf8')); } catch { /* first run */ }
const key = prior.key || Array.from({ length: 4 }, () => crypto.randomBytes(3).toString('hex')).join('-');

step('Building and uploading the site');
const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, shell: true, stdio: 'inherit' });
if (build.status !== 0) fail('npm run build failed.');
spawnSync('node', [path.join(WEB, 'build.mjs')], { stdio: 'inherit' });
const dep = await runLive(['deploy']);
if (dep.code !== 0) fail('Upload failed (see above).');
let url = (dep.out.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/i) || [])[0] || prior.url;
if (!url) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  url = (await rl.question('Paste the https://….workers.dev address shown above: ')).trim();
  rl.close();
}
const sec = await runLive(['secret', 'put', 'SYNC_KEY'], key);
if (sec.code !== 0) fail('Could not save the phone key on Cloudflare (see above).');

fs.writeFileSync(LOCAL, JSON.stringify({ url, key }, null, 2) + '\n');
console.log(`
✓ Phone site is live.

  1. In Chrome, open chrome://extensions and click ↻ on UFC Fantasy Lines Grabber.
     The first sync lands a few minutes later.
  2. On your iPhone, open ${url} in Safari and enter this key:

       ${key}

  3. Tap Share → Add to Home Screen.

The key is saved in cloud-sync.local.json (never committed). After future
analyzer updates, run  npm run phone:deploy  so the phone gets them too.
`);
