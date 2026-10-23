// READ-ONLY. GLOW-UP 564 — fits the opening-line forecaster's residual model.
//
//   node dev/replay_lines.js <backup.json> --dist dist --dump rows.json
//   node dev/fit_line_forecast.js rows.json <backup.json>
//
// The predictor's pre-line number (replay `raw`: shade, book prior, strike shape,
// debut split, no market anchor) misses DK's opener by a pattern that depends on
// the price, the rounds and how much UFC history the fighter has. Per stat, a
// ridge regression learns (DK opener - raw) from those, standardised, lambda 5.
// It prints the card-held-out MAE against DK (and UD / Pick6), the OFF FORECAST
// check (a book opening 15%+ above the held-out forecast, and how often the under
// landed), and the coefficients to paste into src/services/line-forecast.ts.
const fs = require('fs');
const [rowsFile, backupFile] = process.argv.slice(2);
if (!rowsFile) { console.error('usage: node dev/fit_line_forecast.js rows.json [backup.json]'); process.exit(1); }
const rows = JSON.parse(fs.readFileSync(rowsFile, 'utf8'));
const DK = 'draftkings_sportsbook';
const LAMBDA = 5;
const STATS = { SS: 'SS', 'R1 SS': 'SS_R1', TD: 'TD' };

// Keep in step with lineForecast() in src/services/line-forecast.ts.
const feats = (r) => {
  const p = r.pWin != null ? r.pWin : 0.5;
  return [p - 0.5, Math.abs(p - 0.5), r.rounds === 5 ? 1 : 0, Math.log1p(r.hist), r.hist === 0 ? 1 : 0, r.raw];
};
function solve(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
function fit(train, book) {
  const X = train.map(feats), y = train.map(r => r.byBook[book] - r.raw);
  const k = X[0].length;
  const mu = Array.from({ length: k }, (_, j) => X.reduce((a, x) => a + x[j], 0) / X.length);
  const sd = Array.from({ length: k }, (_, j) => Math.sqrt(X.reduce((a, x) => a + (x[j] - mu[j]) ** 2, 0) / X.length) + 1e-9);
  const Z = X.map(x => [1, ...x.map((v, j) => (v - mu[j]) / sd[j])]);
  const A = Array.from({ length: k + 1 }, (_, i) => Array.from({ length: k + 1 }, (_, j) => Z.reduce((a, z) => a + z[i] * z[j], 0) + (i === j && i > 0 ? LAMBDA : 0)));
  const b = Array.from({ length: k + 1 }, (_, i) => Z.reduce((a, z, n) => a + z[i] * y[n], 0));
  return { mu, sd, w: solve(A, b) };
}
const predict = (m, r) => r.raw + m.w[0] + feats(r).reduce((a, v, j) => a + m.w[j + 1] * (v - m.mu[j]) / m.sd[j], 0);
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

let res = null;
if (backupFile) {
  const s = JSON.parse(fs.readFileSync(backupFile, 'utf8')).storage;
  const nm = (x) => String(x || '').trim().toLowerCase();
  res = new Map();
  for (const x of s.prop_archive_v1 || []) {
    if (x.result == null || x.line == null || !x.platform) continue;
    res.set(`${nm(x.event)}|${nm(x.fighter)}|${x.propType}|${nm(x.platform)}`, { line: Number(x.openLine || x.line), result: Number(x.result) });
  }
}

const out = {};
for (const [stat, pt] of Object.entries(STATS)) {
  const R = rows.filter(r => r.stat === stat && r.byBook[DK] != null);
  const evs = [...new Set(R.map(r => r.ev))];
  if (evs.length < 4) { console.log(`${stat}: only ${evs.length} DK cards, skipped`); continue; }
  const held = [];
  for (const ev of evs) {
    const m = fit(R.filter(r => r.ev !== ev), DK);
    for (const r of R.filter(r => r.ev === ev)) held.push({ r, fc: predict(m, r) });
  }
  const line = [`${stat.padEnd(6)} DK n=${R.length} cards=${evs.length}  MAE raw ${mean(held.map(h => Math.abs(h.r.raw - h.r.byBook[DK]))).toFixed(2)} -> forecast ${mean(held.map(h => Math.abs(h.fc - h.r.byBook[DK]))).toFixed(2)}`];
  for (const bk of ['underdog', 'pick6']) {
    const hb = held.filter(h => h.r.byBook[bk] != null);
    if (hb.length) line.push(`${bk} ${mean(hb.map(h => Math.abs(h.r.raw - h.r.byBook[bk]))).toFixed(2)} -> ${mean(hb.map(h => Math.abs(h.fc - h.r.byBook[bk]))).toFixed(2)}`);
  }
  console.log(line.join('  |  '));
  if (res) {
    let u = 0, n = 0;
    const nm = (x) => String(x || '').trim().toLowerCase();
    for (const { r, fc } of held) for (const bk of Object.keys(r.byBook)) {
      const x = res.get(`${nm(r.ev)}|${nm(r.f)}|${pt}|${bk}`);
      if (!x || x.result === x.line || fc <= 0) continue;
      if ((x.line - fc) / fc >= 0.15) { n++; if (x.result < x.line) u++; }
    }
    console.log(`       OFF FORECAST (book 15%+ above, held out): under ${u}/${n}${n ? ` (${Math.round((u / n) * 100)}%)` : ''}`);
    out[stat] = { ...out[stat], offN: n, offUnder: u };
  }
  const m = fit(R, DK);
  out[stat] = { ...out[stat], mu: m.mu.map(v => +v.toFixed(4)), sd: m.sd.map(v => +v.toFixed(4)), w: m.w.map(v => +v.toFixed(4)), n: R.length, cards: evs.length };
}
console.log('\nPaste into src/services/line-forecast.ts (FORECAST_FIT):');
console.log(JSON.stringify(out, null, 1));
