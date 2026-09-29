// READ-ONLY. Explains a fighter's learned SS trend (the TREND chip on Prop Line
// Predictions). Reads the newest ~/Downloads/ufc-storage-backup-*.json.
//   node dev/ss_trend_diag.js "esteban ribovics" [backup.json]
const fs = require('fs');
const path = require('path');
function newestBackup() {
  const dir = path.join(process.env.HOME || process.env.USERPROFILE, 'Downloads');
  const f = fs.readdirSync(dir).filter(x => /^ufc-storage-backup-.*\.json$/i.test(x)).sort().pop();
  if (!f) throw new Error('no ufc-storage-backup-*.json in ' + dir);
  return path.join(dir, f);
}
const who = (process.argv[2] || 'esteban ribovics').toLowerCase();
const file = process.argv[3] || newestBackup();
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const s = raw.storage || raw;
console.log(`backup: ${path.basename(file)}`);
const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const me = n => norm(n).includes(norm(who)) || norm(who).includes(norm(n)) && norm(n).length > 5;

const trends = s.prop_predictor_trends_v1 || [];
console.log('\n== trend ==');
for (const t of trends) if (me(t.fighter)) console.log(JSON.stringify(t));

console.log('\n== learning log ==');
for (const cyc of s.prop_predictor_learning_log_v1 || []) {
  for (const r of cyc.predictions || []) if (me(r.fighter)) {
    console.log(cyc.event, String(cyc.date).slice(0, 10), JSON.stringify({
      predicted: r.predicted, actual: r.actual, marketTarget: r.marketTarget,
      targetKind: r.targetKind, effectiveDelta: r.effectiveDelta,
    }));
  }
}

console.log('\n== stored predictions ==');
for (const ev of s.prop_predictions_v1 || []) {
  for (const p of ev.predictions || []) if (me(p.fighter)) {
    console.log(ev.event, 'settled=' + ev.settled, 'SS', p.ss && p.ss.line, JSON.stringify(p.ss && p.ss.reasons));
  }
}

console.log('\n== archived SS rows ==');
for (const r of s.prop_archive_v1 || []) {
  if (me(r.fighter) && r.propType === 'SS') {
    console.log(r.event, r.platform, 'open', r.openLine, 'close', r.line, 'result', r.result);
  }
}

// How many fighters carry a big SS trend, and how the targets were chosen.
console.log('\n== all trends |ss| >= 15 ==');
for (const t of trends) if (Math.abs(t.ss_trend) >= 15) console.log(t.fighter, t.ss_trend.toFixed(1), 'n=' + t.sampleCount);
const kinds = {};
for (const cyc of s.prop_predictor_learning_log_v1 || []) for (const r of cyc.predictions || []) {
  const k = (r.targetKind && r.targetKind.ss) || 'none'; kinds[k] = (kinds[k] || 0) + 1;
}
console.log('\nSS target kinds:', JSON.stringify(kinds));
