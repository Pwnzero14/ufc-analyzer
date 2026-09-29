// READ-ONLY. Where do Prop Line Predictor lines miss the posted line?
// Reads the newest ~/Downloads/ufc-storage-backup-*.json (or the path given).
//   node dev/line_error_breakdown.js [backup.json]
// Target = median posted OPENING line on that card (close if no opener), card rows
// selected by date like the v58 learner. FP uses shared-scoring books only
// (PrizePicks FP is its own scale). Prints MAE / bias (pred - posted) per stat,
// split by model version, rounds, price role, volume, book prior, trend size, and the worst misses.
const fs = require('fs');
const path = require('path');
function newestBackup() {
  const dir = path.join(process.env.HOME || process.env.USERPROFILE, 'Downloads');
  const f = fs.readdirSync(dir).filter(x => /^ufc-storage-backup-.*\.json$/i.test(x)).sort().pop();
  if (!f) throw new Error('no ufc-storage-backup-*.json in ' + dir);
  return path.join(dir, f);
}
const argFile = process.argv.slice(2).find(a => a.endsWith('.json'));
const file = argFile || newestBackup();
// --why <STAT> [n]: also print the stored reasons for that stat's n worst misses.
const whyIdx = process.argv.indexOf('--why');
const WHY = whyIdx >= 0 ? { stat: process.argv[whyIdx + 1], n: Number(process.argv[whyIdx + 2]) || 10 } : null;
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const s = raw.storage || raw;
console.log(`backup: ${path.basename(file)}`);

const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const dayOf = r => { const t = Date.parse(String(r.date || '')); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };
const archive = (s.prop_archive_v1 || []).filter(r => !r.dismissed);
const med = xs => { const a = [...xs].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
function cardRows(event) {
  const key = norm(event).slice(0, 20);
  const counts = new Map();
  for (const r of archive) if (norm(r.event).includes(key)) { const d = dayOf(r); if (d) counts.set(d, (counts.get(d) || 0) + 1); }
  let best = 0, day = null;
  for (const [d, n] of counts) if (n > best) { best = n; day = d; }
  return day ? archive.filter(r => dayOf(r) === day) : [];
}
const STATS = [
  { k: 'ss', label: 'SS', types: ['SS'], get: p => p.ss },
  { k: 'ss_r1', label: 'R1 SS', types: ['SS_R1'], get: p => p.ss_r1 },
  { k: 'td', label: 'TD', types: ['TD'], get: p => p.td },
  { k: 'fp', label: 'FP', types: ['Fantasy', 'FP'], get: p => p.fantasy, skipBook: b => /prize/i.test(b) },
];

const rows = [];
for (const ev of s.prop_predictions_v1 || []) {
  const cr = cardRows(ev.event);
  if (!cr.length) continue;
  for (const p of ev.predictions || []) {
    const mine = cr.filter(r => norm(r.fighter) === norm(p.fighter));
    for (const st of STATS) {
      const sp = st.get(p);
      if (!sp || !Number.isFinite(sp.line)) continue;
      const rr = mine.filter(r => st.types.includes(String(r.propType)) && !(st.skipBook && st.skipBook(String(r.platform || ''))));
      const opens = rr.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
      const closes = rr.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
      const posted = opens.length ? med(opens) : closes.length ? med(closes) : NaN;
      if (!Number.isFinite(posted)) continue;
      const why = (sp.reasons || []).join(' | ');
      const out = why.match(/Output ([\d.]+) SS\/min(?: \(([\d.]+) raw)?/);
      const trend = why.match(/Trend(?: adj)?:\s*([+-]?[\d.]+)/);
      rows.push({
        ev: ev.event, f: p.fighter, stat: st.label, ver: Number(p.modelVersion) || 0, pred: sp.line, posted, err: sp.line - posted,
        rounds: p.scheduledRounds || 3, ml: Number.isFinite(p.moneyline) ? p.moneyline : null,
        rate: out ? Number(out[2] || out[1]) : null, bookPrior: /Book prior/.test(why),
        trend: trend ? Math.abs(Number(trend[1])) : 0, noHistory: /No history/i.test(why),
        anchored: /Anchored to market/.test(why), why,
        hist: (s['ufcstats_v51_' + norm(p.fighter)] || {}).fightHistory?.length ?? null,
      });
    }
  }
}
const mae = xs => xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;
const bias = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const line = (lbl, xs) => xs.length ? `  ${lbl.padEnd(24)} n=${String(xs.length).padStart(3)}  MAE ${mae(xs.map(r => r.err)).toFixed(2).padStart(6)}  bias ${bias(xs.map(r => r.err)).toFixed(2).padStart(6)}` : null;
console.log(`cards: ${new Set(rows.map(r => r.ev)).size}`);
for (const st of STATS) {
  const R = rows.filter(r => r.stat === st.label);
  if (!R.length) continue;
  console.log(`\n== ${st.label} ==`);
  const splits = [
    ['all', R],
    ['generated before lines', R.filter(r => !r.anchored)], ['anchored to posted line', R.filter(r => r.anchored)],
    ['3 rounds', R.filter(r => r.rounds === 3)], ['5 rounds', R.filter(r => r.rounds === 5)],
    ['fav (ml <= -200)', R.filter(r => r.ml != null && r.ml <= -200)],
    ['slight fav/dog', R.filter(r => r.ml != null && r.ml > -200 && r.ml < 200)],
    ['dog (ml >= +200)', R.filter(r => r.ml != null && r.ml >= 200)],
    ['no stored moneyline', R.filter(r => r.ml == null)],
    ['book prior used', R.filter(r => r.bookPrior)], ['no book prior', R.filter(r => !r.bookPrior)],
    ['trend |x| >= 5', R.filter(r => r.trend >= 5)],
    ['no history', R.filter(r => r.noHistory)],
    ...[...new Set(R.map(r => r.ver))].sort((a, b) => a - b).map(v => [`model v${v || '?'}`, R.filter(r => r.ver === v)]),
    ['no history, v50+', R.filter(r => r.noHistory && r.ver >= 50)],
  ];
  if (st.label === 'SS') splits.push(
    ['rate < 4 SS/min', R.filter(r => r.rate != null && r.rate < 4)],
    ['rate 4-6', R.filter(r => r.rate != null && r.rate >= 4 && r.rate < 6)],
    ['rate 6+', R.filter(r => r.rate != null && r.rate >= 6)],
  );
  for (const [lbl, xs] of splits) { const l = line(lbl, xs); if (l) console.log(l); }
  console.log('  worst misses:');
  for (const r of [...R].sort((a, b) => Math.abs(b.err) - Math.abs(a.err)).slice(0, 8)) {
    console.log(`    ${r.f.padEnd(24)} pred ${String(r.pred).padStart(6)} posted ${String(r.posted).padStart(6)} (${r.err > 0 ? '+' : ''}${r.err.toFixed(1)})  ${r.rounds}R ml ${r.ml ?? '—'}  ${r.ev.slice(0, 34)}`);
  }
}
if (WHY) {
  console.log(`\n== reasons for the ${WHY.n} worst ${WHY.stat} misses ==`);
  for (const r of rows.filter(r => r.stat === WHY.stat).sort((a, b) => Math.abs(b.err) - Math.abs(a.err)).slice(0, WHY.n)) {
    console.log(`\n${r.f} (${r.ev.slice(0, 40)}): pred ${r.pred} posted ${r.posted}, ${r.rounds}R, ml ${r.ml ?? '—'}, model v${r.ver || '?'}`);
    console.log('  ' + r.why.split(' | ').join('\n  '));
  }
}
