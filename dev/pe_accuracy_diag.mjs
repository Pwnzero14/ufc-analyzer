// Probability Engine accuracy diagnostic (dev-only, read-only).
// Rebuilds the Engine Backtest's cases from a storage backup, then scores the
// stored correction and candidate inputs LEAVE-ONE-CARD-OUT: every card is
// predicted by a model fitted only on the other cards.
//   npm run build && node dev/pe_accuracy_diag.mjs <backup.json> [--stat SS]
import fs from 'fs';
import { ratesFor, probOverVolume, probAtLeastCount, lenFromHistory, simulateFP, seedOf, expectedMinutes, pDecisionOf, standingFactor, DEFAULT_TUNE } from '../dist/analyzer/prob-engine.js';

const file = process.argv[2];
const onlyStat = process.argv.includes('--stat') ? process.argv[process.argv.indexOf('--stat') + 1] : null;
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const S = raw.storage || raw;
const norm = n => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[.']/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const dayOf = d => { const t = Date.parse(String(d)); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };

// ── UFCStats cache ──────────────────────────────────────────────────────────
const cache = new Map();
for (const [k, v] of Object.entries(S)) {
  if (!k.startsWith('ufcstats_v51_') || !v || !Array.isArray(v.fightHistory)) continue;
  cache.set(norm(v.name || k.slice(13).replace(/_/g, ' ')), v.fightHistory.map(h => ({ ...h, at: h.date ? Date.parse(String(h.date).replace(/\./g, '')) : NaN })).filter(h => Number.isFinite(h.at)));
}
let lm = 0, lss = 0, lm1 = 0, lr1 = 0, ltd = 0, lkd = 0;
for (const hs of cache.values()) for (const h of hs) { const t = Number(h.timeSecs) / 60; if (!(t > 0)) continue; lm += t; lss += Number(h.sigStr) || 0; ltd += Number(h.td) || 0; lkd += Number(h.kd) || 0; if (h.sigStrR1 != null) { lm1 += Math.min(5, t); lr1 += Number(h.sigStrR1) || 0; } }
const league = { ss: lss / lm, ssR1: lr1 / lm1, td: ltd / lm, kd: lkd / lm };
const calib = S.prob_engine_calib_v1 || {};
const tuneOf = st => { const t = calib[st]?.tune; return t ? { ...t, halfLife: t.halfLife < 0 ? Infinity : t.halfLife } : DEFAULT_TUNE; };

// ── market context from the archive: every book's line per fighter/stat/card ─
const arch = (S.prop_archive_v1 || []).filter(r => !r.dismissed);
const bookLines = new Map(); // fk|day|stat -> [{plat,line,open}]
const ftLines = new Map();   // fk|day -> [line]
for (const r of arch) {
  const line = Number(r.line); if (!(line > 0)) continue;
  const day = dayOf(r.date); if (!day) continue;
  const fk = norm(r.fighter);
  if (r.propType === 'FightTime') { const k = `${fk}|${day}`; ftLines.set(k, [...(ftLines.get(k) || []), line]); continue; }
  const k = `${fk}|${day}|${r.propType}`;
  bookLines.set(k, [...(bookLines.get(k) || []), { plat: String(r.platform || ''), line, open: Number(r.openLine) || line }]);
}
const byDayType = new Map();
for (const r of arch) { if (!(Number(r.line) > 0)) continue; const k = `${dayOf(r.date)}|${r.propType}|${String(r.platform || '')}`; byDayType.set(k, [...(byDayType.get(k) || []), r]); }
// moneylines from Best Picks snapshots (recent cards only)
const mlMap = new Map(); // fk|day -> ml
for (const s of S.best_picks_snapshots_v1 || []) {
  const day = dayOf(s.date || s.eventDate); if (!day) continue;
  for (const c of [...(s.candidates || []), ...(s.picks || [])]) if (c && c.fighter && Number.isFinite(Number(c.moneyline)) && c.moneyline != null) mlMap.set(`${norm(c.fighter)}|${day}`, Number(c.moneyline));
}
const mlNear = (fk, day) => { const t = Date.parse(day); for (const dd of [0, -1, 1, -2, -3, -4, -5, -6, -7]) { const k = `${fk}|${new Date(t + dd * 86400000).toISOString().slice(0, 10)}`; if (mlMap.has(k)) return mlMap.get(k); } return null; };
const ftNear = (fk, day) => { const t = Date.parse(day); for (const dd of [0, -1, 1]) { const k = `${fk}|${new Date(t + dd * 86400000).toISOString().slice(0, 10)}`; if (ftLines.has(k)) return ftLines.get(k); } return null; };
const imp = a => (a < 0 ? -a / (-a + 100) : 100 / (a + 100));

// ── maths (copied from analyzer.ts so this script scores the shipped layers) ─
const logit = p => { const q = Math.min(0.99, Math.max(0.01, p)); return Math.log(q / (1 - q)); };
const sigmoid = z => 1 / (1 + Math.exp(-z));
function fitLogitN(X, y, lam = 3, prior0 = null) {
  const n = X[0]?.length ?? 0, k = n + 1;
  const prior = prior0 || Array.from({ length: k }, (_, i) => (i === 1 ? 1 : 0));
  const w = prior.slice();
  for (let it = 0; it < 40; it++) {
    const g = w.map((wi, i) => lam * (wi - prior[i]));
    const H = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? lam : 0)));
    for (let r = 0; r < X.length; r++) {
      const v = [1, ...X[r]], q = sigmoid(v.reduce((a, vi, i) => a + vi * w[i], 0)), wt = q * (1 - q);
      for (let i = 0; i < k; i++) { g[i] += (q - y[r]) * v[i]; for (let j = 0; j < k; j++) H[i][j] += wt * v[i] * v[j]; }
    }
    const M = H.map((row, i) => [...row, g[i]]);
    let ok = true;
    for (let col = 0; col < k && ok; col++) {
      let piv = col; for (let r = col + 1; r < k; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      [M[col], M[piv]] = [M[piv], M[col]];
      if (Math.abs(M[col][col]) < 1e-12) { ok = false; break; }
      for (let r = 0; r < k; r++) if (r !== col) { const f = M[r][col] / M[col][col]; for (let c2 = col; c2 <= k; c2++) M[r][c2] -= f * M[col][c2]; }
    }
    if (!ok) break;
    let step = 0;
    for (let i = 0; i < k; i++) { const di = M[i][k] / M[i][i]; w[i] -= di; step += Math.abs(di); }
    if (step < 1e-7) break;
  }
  return w;
}
const dot = (w, f) => w.reduce((a, wi, i) => a + wi * (i === 0 ? 1 : f[i - 1]), 0);
function histFeature(hist, stat, line, platform) {
  let n = 0, hits = 0;
  for (const h of hist) {
    if (!(Number(h.timeSecs) > 0)) continue;
    const v = statVal(h, stat, platform);
    if (v == null) continue;
    n++; if (v > line) hits++;
  }
  const hh = (hits + 3 * 0.45) / (n + 3);
  return n ? logit(hh) - logit(0.45) : 0;
}
function statVal(h, stat, platform) {
  const v = stat === 'SS' ? h.sigStr : stat === 'R1 SS' ? h.sigStrR1 : stat === 'TD' ? h.td : stat === 'KD' ? h.kd
    : stat === 'FP' ? (platform === 'pick6' ? (h.fp_p6 ?? h.fp) : platform === 'underdog' ? (h.fp_ud ?? h.fp) : h.fp) : null;
  return v == null || !Number.isFinite(Number(v)) ? null : Number(v);
}
function peFeatures(stat, rawP, d, hist, line, rates, standF, platform) {
  const vals = hist.filter(h => Number(h.timeSecs) > 0).slice().sort((a, b) => b.at - a.at).map(h => statVal(h, stat, platform)).filter(v => v != null);
  const avg = vals.length ? vals.reduce((a, v) => a + v, 0) / vals.length : 0;
  const rec = vals.slice(0, 3);
  const recent = rec.length ? rec.reduce((a, v) => a + v, 0) / rec.length : avg;
  const cl = v => Math.max(-2, Math.min(2, v));
  return [
    logit(Math.min(0.99, Math.max(0.01, rawP))),
    histFeature(hist, stat, line, platform),
    (expectedMinutes(d) - 10) / 5,
    pDecisionOf(d) - 0.5,
    cl(Math.log(Math.max(0.2, rates.ssR1.perMin) / Math.max(0.2, rates.ssLate.perMin))),
    cl(Math.log(Math.max(0.5, standF))),
    vals.length ? cl(Math.log((line + 1) / (avg + 1))) : 0,
    vals.length >= 4 ? cl(Math.log((recent + 1) / (avg + 1))) : 0,
  ];
}

// ── cases ───────────────────────────────────────────────────────────────────
const STAT = { SS: 'SS', SS_R1: 'R1 SS', TD: 'TD', KD: 'KD', Fantasy: 'FP', Fantasy_PP: 'FP' };
const seen = new Set();
const cases = [];
for (const r of arch) {
  const stat = STAT[r.propType];
  if (!stat || (onlyStat && stat !== onlyStat)) continue;
  const line = Number(r.line), res = Number(r.result);
  if (!(line > 0) || !Number.isFinite(res) || res === line) continue;
  const fk = norm(r.fighter);
  const dk = `${fk}|${String(r.event || '').toLowerCase().trim()}|${String(r.date || '').slice(0, 10)}|${r.propType}|${line}`;
  if (seen.has(dk)) continue; seen.add(dk);
  const at = Date.parse(String(r.date)), day = dayOf(r.date);
  const own = (cache.get(fk) || []).filter(h => h.at < at - 86400000);
  if (!Number.isFinite(at) || own.filter(h => Number(h.timeSecs) > 0).length < 3) continue;
  const okey = norm(r.opponent);
  const opp = (cache.get(okey) || []).filter(h => h.at < at - 86400000);
  const oppA = opp.filter(h => h.oppStats && Number(h.timeSecs) > 0).map(h => ({ sigStr: h.oppStats.sigStr ?? null, sigStrR1: h.oppStats.sigStrR1 ?? null, td: h.oppStats.td ?? null, kd: h.oppStats.kd ?? null, timeSecs: h.timeSecs }));
  const d = lenFromHistory([...own, ...opp].map(h => Number(h.timeSecs) / 60), 3);
  if (!d) continue;
  const plat = r.propType === 'Fantasy_PP' ? 'prizepicks' : (['pick6', 'underdog', 'betr'].includes(String(r.platform)) ? String(r.platform) : 'underdog');
  const t = (stat === 'TD' || stat === 'KD') ? DEFAULT_TUNE : tuneOf(stat);
  const rates = ratesFor(own, oppA.length ? oppA : null, league, t, opp.length ? opp : null);
  let p, mean;
  if (stat === 'SS') { const x = t.r1Split ? probOverVolume(d, rates.ssR1, line, false, 1, rates.ssLate) : probOverVolume(d, rates.ss, line); p = x.pOver; mean = x.mean; }
  else if (stat === 'R1 SS') { const x = probOverVolume(d, rates.ssR1, line, true); p = x.pOver; mean = x.mean; }
  else if (stat === 'TD' || stat === 'KD') { const x = probAtLeastCount(d, stat === 'TD' ? rates.td : rates.kd, Math.floor(line) + 1); p = x.p; mean = x.mean; }
  else {
    const wr = hs => (hs.filter(h => /win/i.test(h.result)).length + 1) / (hs.length + 2);
    const a = wr(own), b = opp.length ? wr(opp) : 0.5;
    const wins = own.filter(h => /win/i.test(h.result));
    const ko = wins.filter(h => /KO|TKO/i.test(h.method)).length, sb = wins.filter(h => /SUB/i.test(h.method)).length;
    const ml = mlNear(fk, day), oml = mlNear(okey, day);
    const pWinMl = ml != null && oml != null ? imp(ml) / (imp(ml) + imp(oml)) : ml != null ? imp(ml) / 1.045 : null;
    const pWin = (a * (1 - b)) / (a * (1 - b) + b * (1 - a));
    const sm = simulateFP({ d, r: rates, pWin, koShare: (ko + 1.4) / (ko + sb + 2), lines: [{ platform: plat, line }], seed: seedOf(dk), n: 500 })[0];
    p = sm.pOver; mean = sm.median;
    r._pWinMl = pWinMl; r._pWin = pWin; r._fpCtx = { d, rates, koShare: (ko + 1.4) / (ko + sb + 2), plat, seed: seedOf(dk), hw: a };
  }
  const feats = peFeatures(stat, p, d, own, line, rates, standingFactor(own, opp.length ? opp : null), stat === 'FP' ? plat : undefined);
  // market context
  const bl = (bookLines.get(`${fk}|${day}|${r.propType}`) || []);
  const others = bl.filter(x => Math.abs(x.line - line) > 1e-9 || x.plat !== String(r.platform || ''));
  const allL = [...new Set(bl.map(x => x.line))].sort((a, b) => a - b);
  const med = allL.length ? allL[Math.floor((allL.length - 1) / 2)] * 0.5 + allL[Math.ceil((allL.length - 1) / 2)] * 0.5 : line;
  const ft = ftNear(fk, day) || ftNear(okey, day);
  // the opponent's line on the same book, stat and card (archive opponents are often surnames)
  const last = x => x.split(' ').pop();
  const oppRow = (byDayType.get(`${day}|${r.propType}|${String(r.platform || '')}`) || []).find(o => o !== r && norm(o.fighter) !== fk && (last(norm(o.fighter)) === last(okey) || last(norm(o.opponent)) === last(fk)));
  const ftMed = ft ? ft.slice().sort((a, b) => a - b)[Math.floor(ft.length / 2)] : null;
  cases.push({
    stat, fk, day, line, y: res > line ? 1 : 0, res, p, mean, feats, plat: String(r.platform || (r.propType === 'Fantasy_PP' ? 'prizepicks' : '')),
    nBooks: allL.length, cons: allL.length >= 2 ? Math.log((line + 1) / (med + 1)) : 0,
    move: Math.log((line + 1) / ((Number(r.openLine) || line) + 1)),
    oppLine: oppRow ? Number(oppRow.line) : null, fpCtx: r._fpCtx ?? null,
    ctx: { d, rates, t, hw: (own.filter(h => /win/i.test(h.result)).length + 1) / (own.length + 2) },
    fpPair: (() => { for (const pt of ['Fantasy', 'Fantasy_PP']) for (const pl of ['underdog', 'pick6', 'prizepicks', 'betr', '']) { const mine = (bookLines.get(`${fk}|${day}|${pt}`) || []).find(x => x.plat === pl); if (!mine) continue; const o = (byDayType.get(`${day}|${pt}|${pl}`) || []).find(o => norm(o.fighter) !== fk && (last(norm(o.fighter)) === last(okey) || last(norm(o.opponent)) === last(fk))); if (o) return { line: mine.line, opp: Number(o.line) }; } return null; })(),
    ftMed, histMin: expectedMinutes(d), pWinMl: r._pWinMl ?? null, pWin: r._pWin ?? null, sched: null,
    histAvg: (() => { const v = own.map(h => statVal(h, stat, plat)).filter(x => x != null); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; })(),
  });
  void others;
}

// ── leave-one-card-out scoring ──────────────────────────────────────────────
function auc(pr) {
  const pos = pr.filter(x => x[1] === 1).length, neg = pr.length - pos; if (!pos || !neg) return null;
  const all = pr.map(x => x).sort((a, b) => a[0] - b[0]); let rs = 0, i = 0;
  while (i < all.length) { let j = i; while (j + 1 < all.length && all[j + 1][0] === all[i][0]) j++; const ar = (i + j) / 2 + 1; for (let t = i; t <= j; t++) if (all[t][1] === 1) rs += ar; i = j + 1; }
  return (rs - pos * (pos + 1) / 2) / (pos * neg);
}
const quant = (vals, q) => { const v = [...vals].sort((x, z) => x - z); return v[Math.min(v.length - 1, Math.max(0, Math.floor(q * (v.length - 1))))]; };
/** model: { name, x: case -> feature vector (first = engine logit), lam, prior } */
function loco(cs, model) {
  const cards = [...new Set(cs.map(c => c.day))];
  let ll = 0, br = 0, br0 = 0, hit = 0; const pr = [];
  const X = cs.map(model.x);
  for (const day of cards) {
    const tr = [], te = [];
    cs.forEach((c, i) => (c.day === day ? te : tr).push(i));
    if (!tr.length) continue;
    const w = fitLogitN(tr.map(i => X[i]), tr.map(i => cs[i].y), model.lam ?? 3, model.prior?.(X[0].length) ?? null);
    const r0 = tr.filter(i => cs[i].y).length / tr.length;
    const tau = quant(tr.map(i => dot(w, X[i])), 1 - r0);
    for (const i of te) {
      const q = Math.min(0.99, Math.max(0.01, sigmoid(dot(w, X[i])))), y = cs[i].y;
      ll -= y ? Math.log(q) : Math.log(1 - q); br += (q - y) ** 2; br0 += (r0 - y) ** 2;
      if ((dot(w, X[i]) > tau) === (y === 1)) hit++;
      pr.push([q, y]);
    }
  }
  const n = pr.length;
  return { name: model.name, n, ll: ll / n, edge: 1 - br / br0, auc: auc(pr), acc: hit / n };
}
const fmt = r => `${r.name.padEnd(34)} n=${String(r.n).padStart(4)}  logloss ${r.ll.toFixed(4)}  edge ${(r.edge * 100).toFixed(1).padStart(5)}%  AUC ${(r.auc * 100).toFixed(1)}%  side acc ${(r.acc * 100).toFixed(1)}%`;

export { cases, loco, fmt, league, calib, logit, sigmoid, fitLogitN, dot, auc };

if (process.argv[1] && process.argv[1].endsWith('pe_accuracy_diag.mjs')) {
  for (const stat of ['SS', 'R1 SS', 'TD', 'KD', 'FP']) {
    const cs = cases.filter(c => c.stat === stat);
    if (!cs.length) continue;
    const cards = new Set(cs.map(c => c.day)).size;
    console.log(`\n== ${stat}: ${cs.length} settled lines, ${cards} cards, ${(cs.filter(c => c.y).length / cs.length * 100).toFixed(0)}% went over · raw AUC ${(auc(cs.map(c => [c.p, c.y])) * 100).toFixed(1)}%`);
    const lg = c => logit(c.p);
    for (const m of [
      { name: 'base rate only', x: c => [0], prior: k => Array(k + 1).fill(0) },
      { name: 'engine chance (Platt)', x: c => [lg(c)] },
      { name: 'engine + his fights over line', x: c => [lg(c), c.feats[1]] },
      { name: 'learner (8 factors, shipped)', x: c => c.feats },
    ]) console.log(fmt(loco(cs, m)));
  }
}
