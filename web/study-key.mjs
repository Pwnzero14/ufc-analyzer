// GLOW-UP 556e: a read-only key for the weekly study loop. From the project folder:
//   npm run phone:study-key
// It saves STUDY_KEY on the phone site's Worker. That key can download the
// synced snapshot (the same data as ⋯ More > Backup) and nothing else: it can't
// post to the outbox or replace the snapshot. Run it again to replace the key;
// the old one stops working.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WEB = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(WEB, '..');
const LOCAL = path.join(ROOT, 'cloud-sync.local.json');
let cfg;
try { cfg = JSON.parse(fs.readFileSync(LOCAL, 'utf8')); } catch { cfg = null; }
if (!cfg || !cfg.url) { console.error('\n✗ The phone site is not set up on this laptop. Run npm run phone:setup first.'); process.exit(1); }

const key = 'study-' + Array.from({ length: 4 }, () => crypto.randomBytes(4).toString('hex')).join('-');
const code = await new Promise((resolve) => {
  const child = spawn('npx', ['-y', 'wrangler@4', 'secret', 'put', 'STUDY_KEY'], { cwd: WEB, shell: true, stdio: ['pipe', 'inherit', 'inherit'] });
  child.stdin.write(key); child.stdin.end();
  child.on('close', resolve);
});
if (code !== 0) { console.error('\n✗ Could not save the key on Cloudflare (see above).'); process.exit(1); }

console.log(`
✓ Study key saved. It can only read the synced snapshot.

Add these two as secrets in the Claude cloud environment the study loop runs in:

  UFC_PHONE_URL   ${cfg.url}
  UFC_STUDY_KEY   ${key}

The key is not stored anywhere else; run this again if you lose it.
`);
