// GLOW-UP 556e: downloads the latest phone-site snapshot as a backup file, so
// the weekly study loop in the cloud reads the newest data without an upload.
//   UFC_PHONE_URL=https://….workers.dev UFC_STUDY_KEY=study-… node dev/fetch-snapshot.mjs [out-dir]
// Writes ufc-storage-backup-<synced time>.json in the same shape as ⋯ More >
// Backup (default out-dir /mnt/project-files/backups). The snapshot leaves out
// keys with api_key/token/secret in the name and the 544 line archive
// (line_history_archive_v1); prop_archive_v1 still holds every settled line.
// PASS 787: the archive has its own weekly copy (GET /api/archive/manifest and
// /api/archive/part, study key OK), carried to ufc-snapshots as line-archive.json.gz.
// PASS 1114: the newest data is the base plus the change packets since (scripts/snapshot-read.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { readSnapshot, syncedAt } from '../scripts/snapshot-read.mjs';

const base = String(process.env.UFC_PHONE_URL || '').replace(/\/+$/, '');
const key = process.env.UFC_STUDY_KEY || process.env.UFC_SYNC_KEY || '';
const outDir = process.argv[2] || '/mnt/project-files/backups';
if (!base || !key) { console.error('✗ Set UFC_PHONE_URL and UFC_STUDY_KEY (npm run phone:study-key prints both).'); process.exit(1); }

const get = async (p) => {
  const r = await fetch(base + p, { headers: { 'X-Sync-Key': key }, cache: 'no-store' });
  if (r.status === 401) throw new Error('the key was refused (run npm run phone:study-key again and update the secret)');
  if (!r.ok) throw new Error(`${p} answered ${r.status}`);
  return r;
};
try {
  const m = await (await get('/api/manifest')).json();
  // 1114: the base with the laptop's change packets laid over it.
  const { payload, packets } = await readSnapshot(get, m);
  const stamp = String(syncedAt(m) || new Date().toISOString()).replace(/[:.]/g, '-');
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `ufc-storage-backup-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(payload));
  const ageH = (Date.now() - Date.parse(syncedAt(m))) / 3.6e6;
  console.log(`✓ ${file}\n  ${Object.keys(payload.storage).length} keys, synced ${ageH < 1 ? `${Math.round(ageH * 60)} min` : `${ageH.toFixed(1)} h`} ago${packets ? ` (${packets} change packet${packets === 1 ? '' : 's'} on the last full snapshot)` : ''}`);
} catch (e) {
  console.error(`✗ Could not fetch the snapshot: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
