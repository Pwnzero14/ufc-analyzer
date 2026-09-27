// READ-ONLY. Do high-volume strikers get projected below the SS line books post?
// Reads the newest ~/Downloads/ufc-storage-backup-*.json (or the path given).
//   node dev/ss_volume_diag.js [backup.json]
// For every stored Prop Line Prediction whose card has archived SS lines, compares the
// predicted SS line with the posted line (median opener, else close) and the result,
// bucketed by the fighter's RAW SS/min (parsed from the prediction's own reasons).
// Also shows a what-if for a weaker rate shrink (K 36 -> 18 -> 0), scaled
// proportionally through the (fighter + opp) / 2 pace term.
const fs = require('fs');
const path = require('path');
function newestBackup() {
  const dir = path.join(process.env.HOME || process.env.USERPROFILE, 'Downloads');
  const f = fs.readdirSync(dir).filter(x => /^ufc-storage-backup-.*\.json$/i.test(x)).sort().pop();
  if (!f) throw new Error('no ufc-storage-backup-*.json in ' + dir);
  return path.join(dir, f);
}
const file = process.argv[2] || newestBackup();
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const s = raw.storage || raw;
console.log(`backup: ${path.basename(file)}`);

const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const dayOf = r => { const t = Date.parse(String(r.date || '')); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };
const archive = (s.prop_archive_v1 || []).filter(r => !r.dismissed);
const med = xs => { const a = [...xs].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
const LEAGUE = 4.55, K = 36;

function cardRows(event) {
  const key = norm(event).slice(0, 20);
  const counts = new Map();
  for (const r of archive) if (norm(r.event).includes(key)) { const d = dayOf(r); if (d) counts.set(d, (counts.get(d) || 0) + 1); }
  let best = 0, day = null;
  for (const [d, n] of counts) if (n > best) { best = n; day = d; }
  return day ? archive.filter(r => dayOf(r) === day) : [];
}

const rows = [];
for (const ev of s.prop_predictions_v1 || []) {
  const cr = cardRows(ev.event);
  if (!cr.length) continue;
  for (const p of ev.predictions || []) {
    const fk = norm(p.fighter);
    const ss = cr.filter(r => norm(r.fighter) === fk && r.propType === 'SS');
    if (!ss.length || !p.ss || !Number.isFinite(p.ss.line)) continue;
    const opens = ss.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
    const closes = ss.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
    const posted = opens.length ? med(opens) : closes.length ? med(closes) : NaN;
    if (!Number.isFinite(posted)) continue;
    const res = ss.map(r => Number(r.result)).find(Number.isFinite);
    const why = (p.ss.reasons || []).join(' | ');
    const out = why.match(/Output ([\d.]+) SS\/min(?: \(([\d.]+) raw, regressed on (\d+)min\))?/);
    const opp = why.match(/Opp absorbs ([\d.]+) SS\/min/);
    const mins = why.match(/Expected ([\d.]+)min/);
    const shrunk = out ? Number(out[1]) : NaN;
    const rawRate = out && out[2] ? Number(out[2]) : shrunk;
    const pm = out && out[3] ? Number(out[3]) : 0;
    const oppRate = opp ? Number(opp[1]) : 3.9;
    const whatIf = k => {
      if (!Number.isFinite(shrunk) || rawRate <= LEAGUE || !pm) return p.ss.line;
      const r2 = (rawRate * pm + k * LEAGUE) / (pm + k);
      return p.ss.line * ((r2 + oppRate) / 2) / ((shrunk + oppRate) / 2);
    };
    rows.push({ ev: ev.event, f: p.fighter, pred: p.ss.line, posted, res, rawRate, shrunk, oppRate,
      mins: mins ? Number(mins[1]) : NaN, k18: whatIf(18), k0: whatIf(0) });
  }
}
console.log(`graded predictions with a posted SS line: ${rows.length}`);

const avg = xs => { const v = xs.filter(Number.isFinite); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length) : NaN; };
const mae = xs => avg(xs.map(Math.abs));
const f1 = v => Number.isFinite(v) ? (v >= 0 ? '+' : '') + v.toFixed(1) : '  —';
const buckets = [['<4', 0, 4], ['4-5', 4, 5], ['5-6', 5, 6], ['6-7', 6, 7], ['7+', 7, 99]];
console.log('\nraw SS/min | n  | pred-posted | K18-posted | K0-posted | result-posted | MAE pred / K18 / K0 vs posted');
for (const [lbl, lo, hi] of buckets) {
  const b = rows.filter(r => r.rawRate >= lo && r.rawRate < hi);
  if (!b.length) continue;
  console.log(`${lbl.padEnd(10)} | ${String(b.length).padEnd(2)} | ${f1(avg(b.map(r => r.pred - r.posted))).padStart(11)} | ${f1(avg(b.map(r => r.k18 - r.posted))).padStart(10)} | ${f1(avg(b.map(r => r.k0 - r.posted))).padStart(9)} | ${f1(avg(b.map(r => r.res - r.posted))).padStart(13)} | ${mae(b.map(r => r.pred - r.posted)).toFixed(1)} / ${mae(b.map(r => r.k18 - r.posted)).toFixed(1)} / ${mae(b.map(r => r.k0 - r.posted)).toFixed(1)}`);
}
console.log(`all        | ${rows.length} | ${f1(avg(rows.map(r => r.pred - r.posted)))} | MAE ${mae(rows.map(r => r.pred - r.posted)).toFixed(1)} / ${mae(rows.map(r => r.k18 - r.posted)).toFixed(1)} / ${mae(rows.map(r => r.k0 - r.posted)).toFixed(1)}`);

console.log('\n6+ SS/min rows:');
for (const r of rows.filter(r => r.rawRate >= 6).sort((a, b) => b.rawRate - a.rawRate)) {
  console.log(`  ${r.f.padEnd(24)} raw ${r.rawRate.toFixed(2)} → ${r.shrunk.toFixed(2)}  opp ${r.oppRate.toFixed(2)}  ${r.mins.toFixed(1)}min  pred ${r.pred}  posted ${r.posted}  result ${r.res ?? '—'}  (${r.ev.slice(0, 40)})`);
}
