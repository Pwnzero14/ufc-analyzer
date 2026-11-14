// PASS 798 · DK SGP Finder backtest (dev-only, read-only).
// The finder's who-wins / how / when comes straight from DK's Round and Method
// prices; what it adds is each fighter's strikes GIVEN the ending, both fighters
// drawn together. This replays every settled fight with an SS line on both
// fighters (same book): his history cut at the card, the line's pace over the
// fight-time line's length, then the ending that actually happened, and scores
// the predicted ladders (line -10 / -5 / line / +5), "most SS" and "both clear
// their lines" against what landed. Compared with: the line alone (50% at the
// line, no ending) and the same model with the two paces independent.
//   npm run build && node dev/sgp_backtest.mjs <backup.json> [--raw] [--bias] [--fit] [--adj DEC,KO,SUB]
// Uses the shipped per-ending scaling (SGP_SS_ADJ) unless --raw.
import fs from 'fs';
import { lenFromHistory, ratesFor } from '../dist/analyzer/prob-engine.js';
import { linePace, scenarioStats, decisionHistory, fpxLenFallback, FPX_CV_MUL } from '../dist/analyzer/fantasy-predictor.js';
import { SGP_PACE_RHO, SGP_SS_ADJ } from '../dist/analyzer/sgp-sim.js';

const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const S = raw.storage || raw;
const norm = n => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[.']/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const at = d => { const s = String(d || ''); let t = Date.parse(s); if (!Number.isFinite(t)) t = Date.parse(s.replace(/\./g, '')); return Number.isFinite(t) ? t : NaN; };
const dayOf = d => { const t = at(d); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };

const cache = new Map();
for (const [k, v0] of Object.entries(S)) {
  if (!k.startsWith('ufcstats_v51_')) continue;
  const v = typeof v0 === 'string' ? JSON.parse(v0) : v0;
  if (!v || !Array.isArray(v.fightHistory)) continue;
  cache.set(norm(v.name), v.fightHistory.map(h => ({ ...h, opp: h.opponent, at: at(h.date) })).filter(h => Number.isFinite(h.at)));
}
let lm = 0, lss = 0, ltd = 0, lkd = 0, lm1 = 0, lr1 = 0;
const allMin = [];
for (const hs of cache.values()) for (const h of hs) { const t = Number(h.timeSecs) / 60; if (!(t > 0)) continue; lm += t; lss += Number(h.sigStr) || 0; ltd += Number(h.td) || 0; lkd += Number(h.kd) || 0; if (h.sigStrR1 != null) { lm1 += Math.min(5, t); lr1 += Number(h.sigStrR1) || 0; } if ((h.round || 0) <= 3) allMin.push(t); }
const league = { ss: lss / lm, ssR1: lr1 / lm1, td: ltd / lm, kd: lkd / lm };
const baseD = lenFromHistory(allMin, 3);

// Lines per fighter per card day and book.
const arch = (S.prop_archive_v1 || []).filter(r => !r.dismissed && Number(r.line) > 0);
const ss = new Map(), ft = new Map();
for (const r of arch) {
  const day = dayOf(r.date); if (!day) continue;
  if (r.propType === 'SS' && (r.platform === 'underdog' || r.platform === 'prizepicks')) ss.set(`${norm(r.fighter)}|${day}|${r.platform}`, { line: Number(r.line), opp: norm(r.opponent) });
  if (r.propType === 'FightTime') { const k = `${norm(r.fighter)}|${day}`; ft.set(k, [...(ft.get(k) || []), Number(r.line)]); }
}

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function poisson(lam, rnd) { if (!(lam > 0)) return 0; if (lam > 30) { const u = Math.max(1e-12, rnd()), v = rnd(); return Math.max(0, Math.round(lam + Math.sqrt(lam) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v))); } const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; }
const gauss = rnd => Math.sqrt(-2 * Math.log(Math.max(1e-12, rnd()))) * Math.cos(2 * Math.PI * rnd());
const methodOf = m => { const s = String(m || '').toUpperCase(); return s.startsWith('KO') || s.includes('DQ') ? 'KO/TKO' : s.startsWith('SUB') ? 'SUB' : s.includes('DEC') ? 'DEC' : null; };

const adjArg = process.argv.includes('--adj') ? process.argv[process.argv.indexOf('--adj') + 1].split(',').map(Number) : null;
const ADJ = process.argv.includes('--raw') ? null : adjArg ? { DEC: adjArg[0], 'KO/TKO': adjArg[1], SUB: adjArg[2] } : SGP_SS_ADJ;
const rows = [];
const seen = new Set();
const C = { pairs: 0, hist: 0, fight: 0, stats: 0, prev: 0 };
for (const [key, a] of ss) {
  const [fa, day, book] = key.split('|');
  const fb = a.opp; if (!fb) continue;
  const b = ss.get(`${fb}|${day}|${book}`); if (!b) continue;
  const fk = [fa, fb].sort().join('|') + day; if (seen.has(fk)) continue; seen.add(fk);
  C.pairs++;
  const ha = cache.get(fa), hb = cache.get(fb); if (!ha || !hb) continue;
  C.hist++;
  const t0 = Date.parse(day);
  const fight = ha.find(h => Math.abs(h.at - t0) < 3 * 86400000 && norm(h.opp) === fb);
  if (fight) C.fight++;
  if (!fight || fight.sigStr == null || fight.oppStats?.sigStr == null || !(fight.timeSecs > 0)) continue;
  C.stats++;
  const meth = methodOf(fight.method); if (!meth || (fight.round || 0) > 3) continue;
  const prevA = ha.filter(h => h.at < t0 - 86400000), prevB = hb.filter(h => h.at < t0 - 86400000);
  if (prevA.length < 2 || prevB.length < 2) continue;
  C.prev++;
  const ftl = [...(ft.get(`${fa}|${day}`) || []), ...(ft.get(`${fb}|${day}`) || [])];
  const ftLine = ftl.length ? ftl.reduce((x, y) => x + y, 0) / ftl.length : null;
  const d = (ftLine ? fpxLenFallback(baseD, { ftLine })?.d : null) ?? baseD;
  const oppAllowed = h => h.filter(x => x.oppStats).map(x => ({ opp: x.opp, fp: null, sigStr: x.oppStats.sigStr, sigStrR1: x.oppStats.sigStrR1, totStr: x.oppStats.totStr, td: x.oppStats.td, timeSecs: x.timeSecs, date: x.date }));
  const side = (prev, oppPrev, line) => {
    const r = ratesFor(prev, oppAllowed(oppPrev), league);
    const pace = linePace(d, r, { ss: { line, book: 'x' }, td: null, ctrl: null });
    return { r, pace, dh: decisionHistory(prev, oppPrev, t0) };
  };
  const A = side(prevA, prevB, a.line), B = side(prevB, prevA, b.line);
  const t = fight.timeSecs / 60, aWon = fight.result === 'win';
  const sA = scenarioStats(A.pace, t, aWon, meth, 0.5, { decHist: A.dh }, fight.round).ss;
  const sB = scenarioStats(B.pace, t, !aWon, meth, 0.5, { decHist: B.dh }, fight.round).ss;
  const k = ADJ ? ADJ[meth] : 1;
  rows.push({ day, a: fa, b: fb, la: a.line, lb: b.line, sA: sA * k, sB: sB * k, rawA: sA, rawB: sB, cvA: Math.max(0.15, Math.min(1.2, (A.r.ss.cv || 0.45) * FPX_CV_MUL)), cvB: Math.max(0.15, Math.min(1.2, (B.r.ss.cv || 0.45) * FPX_CV_MUL)), ya: fight.sigStr, yb: fight.oppStats.sigStr, meth, t, aWon });
}

function predict(r, rho, n = 4000) {
  const rnd = mulberry(Math.round(r.la * 1000 + r.lb * 7 + r.t * 13));
  const sr = Math.sqrt(rho), si = Math.sqrt(1 - rho);
  const ks = [-10, -5, 0, 5];
  const cA = ks.map(() => 0), cB = ks.map(() => 0); let most = 0, both = 0;
  for (let i = 0; i < n; i++) {
    const zf = gauss(rnd), za = gauss(rnd), zb = gauss(rnd);
    const xa = poisson(r.sA * Math.exp(r.cvA * (sr * zf + si * za) - r.cvA * r.cvA / 2), rnd);
    const xb = poisson(r.sB * Math.exp(r.cvB * (sr * zf + si * zb) - r.cvB * r.cvB / 2), rnd);
    ks.forEach((k, j) => { if (xa >= r.la + k) cA[j]++; if (xb >= r.lb + k) cB[j]++; });
    if (xa > xb) most++;
    if (xa > r.la && xb > r.lb) both++;
  }
  return { ladA: cA.map(c => c / n), ladB: cB.map(c => c / n), most: most / n, both: both / n };
}

const ks = [-10, -5, 0, 5];
const brier = xs => xs.reduce((s, [p, y]) => s + (p - y) ** 2, 0) / Math.max(1, xs.length);
const rel = xs => { const bins = [0, .2, .4, .6, .8, 1.01]; return bins.slice(0, -1).map((lo, i) => { const sub = xs.filter(([p]) => p >= lo && p < bins[i + 1]); return sub.length ? `${Math.round(lo * 100)}-${Math.round(bins[i + 1] * 100) > 100 ? 100 : Math.round(bins[i + 1] * 100)}%: said ${Math.round(100 * sub.reduce((s, [p]) => s + p, 0) / sub.length)}% landed ${Math.round(100 * sub.reduce((s, [, y]) => s + y, 0) / sub.length)}% (n ${sub.length})` : null; }).filter(Boolean).join(' | '); };
const cards = new Set(rows.map(r => r.day));
console.log(`fights ${rows.length} on ${cards.size} cards`, C);
for (const rho of [SGP_PACE_RHO, 0]) {
  const lad = [], most = [], both = [], base = [], baseBoth = [];
  for (const r of rows) {
    const p = predict(r, rho);
    ks.forEach((k, j) => { lad.push([p.ladA[j], r.ya >= r.la + k ? 1 : 0]); lad.push([p.ladB[j], r.yb >= r.lb + k ? 1 : 0]); });
    most.push([p.most, r.ya > r.yb ? 1 : 0]);
    both.push([p.both, r.ya > r.la && r.yb > r.lb ? 1 : 0]);
    if (rho === SGP_PACE_RHO) { base.push([0.5, r.ya > r.la ? 1 : 0], [0.5, r.yb > r.lb ? 1 : 0]); baseBoth.push([0.25, r.ya > r.la && r.yb > r.lb ? 1 : 0]); }
  }
  console.log(`\nrho ${rho}`);
  console.log(`  ladders (4 rungs x 2 fighters) Brier ${brier(lad).toFixed(4)}\n    ${rel(lad)}`);
  console.log(`  most SS Brier ${brier(most).toFixed(4)}\n    ${rel(most)}`);
  console.log(`  both over their lines Brier ${brier(both).toFixed(4)}\n    ${rel(both)}`);
  if (base.length) {
    const atLine = []; for (const r of rows) { const p = predict(r, rho); atLine.push([p.ladA[2], r.ya >= r.la ? 1 : 0], [p.ladB[2], r.yb >= r.lb ? 1 : 0]); }
    console.log(`  at the line, given the ending: Brier ${brier(atLine).toFixed(4)} vs the line alone (50%) ${brier(base).toFixed(4)}; both over: ${brier(both).toFixed(4)} vs 25% ${brier(baseBoth).toFixed(4)}`);
  }
}
// Halves by date, for stability.
const days = [...cards].sort(), mid = days[Math.floor(days.length / 2)];
for (const [lab, sub] of [['first half', rows.filter(r => r.day < mid)], ['second half', rows.filter(r => r.day >= mid)]]) {
  const lad = []; for (const r of sub) { const p = predict(r, SGP_PACE_RHO); ks.forEach((k, j) => { lad.push([p.ladA[j], r.ya >= r.la + k ? 1 : 0]); lad.push([p.ladB[j], r.yb >= r.lb + k ? 1 : 0]); }); }
  console.log(`\n${lab} (${sub.length} fights) ladders Brier ${brier(lad).toFixed(4)}\n    ${rel(lad)}`);
}

// Where the strikes run high or low: actual over predicted mean, per ending.
if (process.argv.includes('--bias')) {
  const g = new Map();
  const add = (k, pred, y) => { const v = g.get(k) || { p: 0, y: 0, n: 0, lr: 0 }; v.p += pred; v.y += y; v.n++; v.lr += Math.log((y + 1) / (pred + 1)); g.set(k, v); };
  for (const r of rows) {
    const m = r.meth === 'DEC' ? 'DEC' : r.meth;
    add(`${m} winner`, r.aWon ? r.sA : r.sB, r.aWon ? r.ya : r.yb);
    add(`${m} loser`, r.aWon ? r.sB : r.sA, r.aWon ? r.yb : r.ya);
    const early = r.meth !== 'DEC' && r.t < 5 ? 'R1 finish' : r.meth !== 'DEC' ? 'later finish' : 'decision';
    add(`by length: ${early}`, r.sA, r.ya); add(`by length: ${early}`, r.sB, r.yb);
  }
  for (const [k, v] of [...g].sort()) console.log(`  ${k.padEnd(24)} n ${String(v.n).padStart(3)}  predicted ${(v.p / v.n).toFixed(1).padStart(5)}  landed ${(v.y / v.n).toFixed(1).padStart(5)}  ratio ${(v.y / v.p).toFixed(2)}  mean log ratio ${(v.lr / v.n).toFixed(2)}`);
}

// Fit per-method multipliers on one half (ratio of sums), score the other half.
if (process.argv.includes('--fit')) {
  const days2 = [...new Set(rows.map(r => r.day))].sort(), mid2 = days2[Math.floor(days2.length / 2)];
  const fitOn = sub => { const o = {}; for (const m of ['DEC', 'KO/TKO', 'SUB']) { const xs = sub.filter(r => r.meth === m); const p = xs.reduce((s, r) => s + r.rawA + r.rawB, 0), y = xs.reduce((s, r) => s + r.ya + r.yb, 0); o[m] = p > 0 ? y / p : 1; } return o; };
  const score = (sub, adj) => { const lad = []; for (const r0 of sub) { const k = adj ? adj[r0.meth] : 1; const r = { ...r0, sA: r0.rawA * k, sB: r0.rawB * k }; const p = predict(r, SGP_PACE_RHO); ks.forEach((kk, j) => { lad.push([p.ladA[j], r.ya >= r.la + kk ? 1 : 0]); lad.push([p.ladB[j], r.yb >= r.lb + kk ? 1 : 0]); }); } return lad; };
  for (const [trainLab, train, test] of [['first', rows.filter(r => r.day < mid2), rows.filter(r => r.day >= mid2)], ['second', rows.filter(r => r.day >= mid2), rows.filter(r => r.day < mid2)]]) {
    const adj = fitOn(train);
    const before = score(test, null), after = score(test, adj);
    console.log(`\nfit on ${trainLab} half: DEC ${adj.DEC.toFixed(2)} KO ${adj['KO/TKO'].toFixed(2)} SUB ${adj.SUB.toFixed(2)} -> other half ladders Brier ${brier(before).toFixed(4)} -> ${brier(after).toFixed(4)}\n    before: ${rel(before)}\n    after:  ${rel(after)}`);
  }
  const all = fitOn(rows); console.log(`\nfit on all: DEC ${all.DEC.toFixed(3)} KO ${all['KO/TKO'].toFixed(3)} SUB ${all.SUB.toFixed(3)}`);
}
