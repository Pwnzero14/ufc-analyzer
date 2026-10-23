// READ-ONLY. GLOW-UP 566 — fits the live pace projector's after-round-1 SS model.
//
//   node dev/fit_live_pace.js <backup.json> [rows.json]
//
// Joins settled SS lines (prop_archive_v1) to each fighter's UFCStats round-1
// count (ufcstats_v51_* fightHistory sigStrR1), keeps fights that went past
// round 1, and fits P(over) = logistic(w · [1, lr, r5, lr·r5]),
// lr = ln((r1 + 1) / (line + 1)), r5 = scheduled for 5. Newton steps, ridge 1.
// Held out one card at a time, it prints the Brier score against the base rate,
// calibration buckets and the clear-call record, then the weights to paste into
// src/services/live-pace.ts (SS_AFTER_R1_FIT). rows.json (dev/replay_lines.js
// --dump) supplies scheduled rounds; without it a fight over 15 minutes is 5.
const fs = require('fs');
const [backupFile, rowsFile] = process.argv.slice(2);
if (!backupFile) { console.error('usage: node dev/fit_live_pace.js backup.json [rows.json]'); process.exit(1); }
const s = JSON.parse(fs.readFileSync(backupFile, 'utf8')).storage;
const rows = rowsFile ? JSON.parse(fs.readFileSync(rowsFile, 'utf8')) : [];
const nm = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const evk = (e) => String(e || '').split(':').pop().split(/\s+vs\.?\s+/i).map(x => nm(x).split(' ').pop()).sort().join('|');

const hist = new Map();
for (const [k, v] of Object.entries(s)) {
  if (!k.startsWith('ufcstats_v51_') || !v || !Array.isArray(v.fightHistory)) continue;
  for (const h of v.fightHistory) hist.set(`${evk(h.event)}#${nm(v.name)}`, h);
}
const roundsOf = new Map(rows.filter(r => r.rounds).map(r => [`${evk(r.ev)}#${nm(r.f)}`, r.rounds]));
const data = [], seen = new Set();
for (const x of s.prop_archive_v1 || []) {
  if (x.propType !== 'SS' || x.result == null || x.line == null) continue;
  const L = Number(x.openLine || x.line), y = Number(x.result);
  if (!(L > 0) || y === L) continue;
  const key = `${evk(x.event)}#${nm(x.fighter)}`;
  const h = hist.get(key);
  // The UFCStats total must match the archive result, or the join is wrong.
  if (!h || h.sigStrR1 == null || !(h.timeSecs > 300) || Math.abs(Number(h.sigStr) - y) > 1) continue;
  if (seen.has(`${key}|${x.platform}`)) continue;
  seen.add(`${key}|${x.platform}`);
  data.push({ ev: evk(x.event), f: nm(x.fighter), L, over: y > L, r1: h.sigStrR1, rounds: roundsOf.get(key) || (h.timeSecs > 900 ? 5 : 3) });
}
const feats = (d) => { const lr = Math.log((d.r1 + 1) / (d.L + 1)); const r5 = d.rounds === 5 ? 1 : 0; return [lr, r5, lr * r5]; };
function solve(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
const prob = (w, d) => 1 / (1 + Math.exp(-[1, ...feats(d)].reduce((a, v, j) => a + v * w[j], 0)));
function fit(train) {
  const k = feats(train[0]).length + 1;
  let w = new Array(k).fill(0);
  for (let it = 0; it < 25; it++) {
    const H = Array.from({ length: k }, () => new Array(k).fill(0)), g = new Array(k).fill(0);
    for (const d of train) {
      const x = [1, ...feats(d)], p = prob(w, d), y = d.over ? 1 : 0;
      for (let i = 0; i < k; i++) { g[i] += (y - p) * x[i]; for (let j = 0; j < k; j++) H[i][j] += p * (1 - p) * x[i] * x[j]; }
    }
    for (let i = 1; i < k; i++) { H[i][i] += 1; g[i] -= w[i]; }
    const step = solve(H, g);
    w = w.map((v, i) => v + step[i]);
  }
  return w;
}
const cards = [...new Set(data.map(d => d.ev))];
const held = [];
for (const c of cards) {
  const tr = data.filter(d => d.ev !== c), w = fit(tr), base = tr.filter(d => d.over).length / tr.length;
  for (const d of data.filter(d => d.ev === c)) held.push({ d, p: prob(w, d), base });
}
const brier = (k) => held.reduce((a, h) => a + (h[k] - (h.d.over ? 1 : 0)) ** 2, 0) / held.length;
console.log(`${data.length} SS lines past round 1 (${new Set(data.map(d => d.ev + d.f)).size} fighters' fights, ${cards.length} cards)`);
console.log(`held out by card: Brier base ${brier('base').toFixed(3)} -> after R1 ${brier('p').toFixed(3)}, side right ${(held.filter(h => (h.p >= 0.5) === h.d.over).length / held.length * 100).toFixed(1)}%`);
for (const [lo, hi] of [[0, .15], [.15, .3], [.3, .45], [.45, .55], [.55, .7], [.7, .85], [.85, 1.01]]) {
  const b = held.filter(h => h.p >= lo && h.p < hi);
  if (b.length) console.log(`  said ${lo.toFixed(2)}-${Math.min(hi, 1).toFixed(2)}: n ${String(b.length).padStart(4)}, said ${(b.reduce((a, h) => a + h.p, 0) / b.length * 100).toFixed(0)}%, went over ${(b.filter(h => h.d.over).length / b.length * 100).toFixed(0)}%`);
}
const clear = held.filter(h => h.p >= 0.8 || h.p <= 0.2);
console.log(`clear calls (80%+ or 20% and under): ${clear.length}/${held.length}, right ${(clear.filter(h => (h.p >= 0.5) === h.d.over).length / clear.length * 100).toFixed(0)}%`);
console.log('SS_AFTER_R1_FIT.w =', JSON.stringify(fit(data).map(v => +v.toFixed(3))));
