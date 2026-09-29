// READ-ONLY. Would pricing SS at the 50/50 point of a two-branch fight (decision vs
// early finish) land closer to the posted line than today's rate x expected-minutes?
// Reads the newest ~/Downloads/ufc-storage-backup-*.json (or the path given).
//   node dev/ss_median_diag.js [backup.json]
//
// Each stored prediction's own reasons are unwound to its core projection (pace x
// expected minutes), the core is swapped for the median of a mixture:
//   decision (1 - pF): SS ~ Normal(r*T, s*r*T)
//   finish   (pF)    : SS ~ Uniform(0, r * min(T, 2*avgFinishMin))
// and the same post-steps (trend, book prior blend, book calibration) are re-applied.
// pF is scaled by k to test whether the career finish rate runs hot or cold.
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
function cardRows(event) {
  const key = norm(event).slice(0, 20);
  const counts = new Map();
  for (const r of archive) if (norm(r.event).includes(key)) { const d = dayOf(r); if (d) counts.set(d, (counts.get(d) || 0) + 1); }
  let best = 0, day = null;
  for (const [d, n] of counts) if (n > best) { best = n; day = d; }
  return day ? archive.filter(r => dayOf(r) === day) : [];
}
const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
function mixMedian(r, T, pF, aF, sd) {
  const decMean = r * T, decSd = Math.max(1, sd * decMean);
  const finMax = Math.max(0.5, r * Math.min(T, 2 * aF));
  const cdf = x => pF * Math.min(1, Math.max(0, x / finMax)) + (1 - pF) * Phi((x - decMean) / decSd);
  let lo = 0, hi = decMean + 6 * decSd;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (cdf(m) < 0.5) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

const rows = [];
for (const ev of s.prop_predictions_v1 || []) {
  const cr = cardRows(ev.event);
  if (!cr.length) continue;
  for (const p of ev.predictions || []) {
    if (!p.ss || !Number.isFinite(p.ss.line)) continue;
    const ss = cr.filter(r => norm(r.fighter) === norm(p.fighter) && r.propType === 'SS');
    const opens = ss.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
    const closes = ss.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
    const posted = opens.length ? med(opens) : closes.length ? med(closes) : NaN;
    if (!Number.isFinite(posted)) continue;
    const R = p.ss.reasons || [];
    const find = re => { for (const x of R) { const m = String(x).match(re); if (m) return m; } return null; };
    const mE = find(/^Expected ([\d.]+)min \((.*)\)$/);
    if (!mE) continue;
    const E = Number(mE[1]);
    const src = mE[2];
    const T = (p.scheduledRounds || 3) * 5;
    const pfM = src.match(/career P\(fin\) (\d+)%/);
    const ftM = src.match(/market FT ([\d.]+)/);
    let pF, aF;
    if (pfM) {
      pF = Number(pfM[1]) / 100;
      const Ecareer = ftM ? (E - 0.5 * Number(ftM[1])) / 0.5 / 0.87 : E / 0.87;
      aF = pF > 0 ? (Ecareer - (1 - pF) * T) / pF : 7.5;
    } else {
      aF = 5;
      pF = (T - E) / (T - aF);
    }
    pF = Math.min(0.9, Math.max(0.05, pF));
    aF = Math.min(T, Math.max(0.5, aF));
    const trendM = find(/^Trend adj: ([+-]?[\d.]+)/);
    const trend = trendM ? Number(trendM[1]) : 0;
    const bpM = find(/^Book prior: .* median ([\d.]+) over \d+ lines \(w=([\d.]+)\) → ([\d.]+)→([\d.]+)/);
    const calM = find(/^Book calibration: ([\d.]+) → ([\d.]+)/);
    const X = bpM ? Number(bpM[3]) : calM ? Number(calM[1]) : p.ss.line;
    const core = X - trend;
    if (!(core > 0)) continue;
    const r = core / E;
    const calShift = calM ? Number(calM[2]) - Number(calM[1]) : 0;
    const finish = coreNew => {
      let v = coreNew + trend;
      if (bpM) v = v + Number(bpM[2]) * (Number(bpM[1]) - v);
      return Math.round(v + calShift - 0.5) + 0.5;
    };
    rows.push({ ev: ev.event, f: p.fighter, line: p.ss.line, posted, r, T, pF, aF, finish, E });
  }
}
console.log(`predictions with a posted SS line and parseable reasons: ${rows.length} across ${new Set(rows.map(r => r.ev)).size} cards`);
const mae = xs => xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;
const bias = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const base = rows.map(r => r.line - r.posted);
console.log(`\ncurrent model        MAE ${mae(base).toFixed(2)}  bias ${bias(base).toFixed(2)}`);
const results = [];
for (const sd of [0.15, 0.2, 0.25, 0.3]) for (const k of [0.6, 0.8, 1.0, 1.2]) {
  const errs = rows.map(r => r.finish(mixMedian(r.r, r.T, Math.min(0.95, r.pF * k), r.aF, sd)) - r.posted);
  results.push({ sd, k, mae: mae(errs), bias: bias(errs), errs });
}
results.sort((a, b) => a.mae - b.mae);
for (const x of results.slice(0, 8)) console.log(`median sd=${x.sd} k=${x.k}`.padEnd(21) + ` MAE ${x.mae.toFixed(2)}  bias ${x.bias.toFixed(2)}`);

// Leave-one-card-out: pick (sd, k) on the other cards, score the held-out card.
const cards = [...new Set(rows.map(r => r.ev))];
let looErr = [], cardsBetter = 0;
for (const c of cards) {
  const idx = rows.map((r, i) => r.ev === c ? i : -1).filter(i => i >= 0);
  const trainBest = results.map(x => ({ x, m: mae(x.errs.filter((_, i) => rows[i].ev !== c)) })).sort((a, b) => a.m - b.m)[0].x;
  const held = idx.map(i => trainBest.errs[i]);
  const heldBase = idx.map(i => base[i]);
  looErr.push(...held);
  if (mae(held) < mae(heldBase)) cardsBetter++;
}
console.log(`\nleave-one-card-out: median MAE ${mae(looErr).toFixed(2)} vs current ${mae(base).toFixed(2)}; better on ${cardsBetter}/${cards.length} cards`);

const best = results[0];
console.log(`\nby finish chance (best sd=${best.sd} k=${best.k}): n | current MAE / bias | median MAE / bias`);
for (const [lbl, lo, hi] of [['pF <35%', 0, 0.35], ['35-50%', 0.35, 0.5], ['50-65%', 0.5, 0.65], ['65%+', 0.65, 1.01]]) {
  const ii = rows.map((r, i) => (r.pF >= lo && r.pF < hi) ? i : -1).filter(i => i >= 0);
  if (!ii.length) continue;
  const a = ii.map(i => base[i]), b = ii.map(i => best.errs[i]);
  console.log(`  ${lbl.padEnd(8)} ${String(ii.length).padStart(3)} | ${mae(a).toFixed(1)} / ${bias(a).toFixed(1)} | ${mae(b).toFixed(1)} / ${bias(b).toFixed(1)}`);
}
