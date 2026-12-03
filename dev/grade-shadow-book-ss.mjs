import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { gradeShadowSs, SHADOW_SS_KEY } from '../dist/services/shadow-book-ss.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node dev/grade-shadow-book-ss.mjs <backup.json or snapshot.json.gz>');
  process.exitCode = 1;
} else {
  const buf = fs.readFileSync(file);
  const parsed = JSON.parse(buf[0] === 31 && buf[1] === 139 ? gunzipSync(buf).toString('utf8') : buf.toString('utf8'));
  const data = parsed.storage ?? parsed;
  const results = Array.isArray(data.prop_archive_v1) ? data.prop_archive_v1 : [];
  console.log(JSON.stringify(gradeShadowSs(data[SHADOW_SS_KEY] ?? {}, results), null, 2));
}
