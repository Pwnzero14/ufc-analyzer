// SS pace diagnostic (dev-only): replays the Engine Backtest's SS cases from a
// storage backup and scores pace variants held out. Read-only.
//   node dev/ss_pace_diag.mjs <backup.json>
import fs from 'fs';
import { ratesFor, probOverVolume, lenFromHistory } from '../dist/analyzer/prob-engine.js';
const file = process.argv[2];
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const S = raw.storage || raw;
const norm = n => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\([^)]*\)/g, ' ').replace(/[.']/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const cache = new Map();
for (const [k, v] of Object.entries(S)) {
  if (!k.startsWith('ufcstats_v51_') || !v || !Array.isArray(v.fightHistory)) continue;
  const key = norm(v.name || k.slice(13).replace(/_/g, ' '));
  cache.set(key, v.fightHistory.map(h => ({ ...h, at: h.date ? Date.parse(String(h.date).replace(/\./g, '')) : NaN })).filter(h => Number.isFinite(h.at)));
}
let lm = 0, lss = 0, lm1 = 0, lr1 = 0, ltd = 0, lkd = 0;
for (const hs of cache.values()) for (const h of hs) { const t = Number(h.timeSecs) / 60; if (!(t > 0)) continue; lm += t; lss += Number(h.sigStr) || 0; ltd += Number(h.td) || 0; lkd += Number(h.kd) || 0; if (h.sigStrR1 != null) { lm1 += Math.min(5, t); lr1 += Number(h.sigStrR1) || 0; } }
const league = { ss: lss / lm, ssR1: lr1 / lm1, td: ltd / lm, kd: lkd / lm };
const calib = S.prob_engine_calib_v1 || {};
const stored = calib.SS?.tune ? { ...calib.SS.tune, halfLife: calib.SS.tune.halfLife < 0 ? Infinity : calib.SS.tune.halfLife } : null;
console.log('league', JSON.stringify(league), 'stored SS tune', JSON.stringify(stored));
const STAT = { SS: 'SS', SS_R1: 'R1 SS' };
const seen = new Set();
const cases = [];
for (const r of S.prop_archive_v1 || []) {
  const stat = STAT[r.propType];
  if (!stat || r.dismissed) continue;
  const line = Number(r.line), res = Number(r.result);
  if (!(line > 0) || !Number.isFinite(res) || res === line) continue;
  const fk = norm(r.fighter);
  const dk = `${fk}|${String(r.event || '').toLowerCase().trim()}|${String(r.date || '').slice(0, 10)}|${r.propType}|${line}`;
  if (seen.has(dk)) continue; seen.add(dk);
  const at = Date.parse(String(r.date));
  const own = (cache.get(fk) || []).filter(h => h.at < at - 86400000);
  if (!Number.isFinite(at) || own.filter(h => Number(h.timeSecs) > 0).length < 3) continue;
  const opp = (cache.get(norm(r.opponent)) || []).filter(h => h.at < at - 86400000);
  const oppAllowedOf = (filt) => opp.filter(h => h.oppStats && Number(h.timeSecs) > 0 && filt(h)).map(h => ({ sigStr: h.oppStats.sigStr ?? null, sigStrR1: h.oppStats.sigStrR1 ?? null, td: h.oppStats.td ?? null, kd: h.oppStats.kd ?? null, timeSecs: h.timeSecs }));
  const d = lenFromHistory([...own, ...opp].map(h => Number(h.timeSecs) / 60), 3);
  if (!d) continue;
  cases.push({ stat, fk, line, y: res > line ? 1 : 0, at, own, opp, d, oppAllowedOf });
}
console.log('cases', cases.filter(c => c.stat === 'SS').length, 'SS ·', cases.filter(c => c.stat === 'R1 SS').length, 'R1 SS');
const sig = x => 1 / (1 + Math.exp(-x)), logit = p => Math.log(Math.max(1e-4, Math.min(1 - 1e-4, p)) / (1 - Math.max(1e-4, Math.min(1 - 1e-4, p))));
function fitPlatt(pr) { let a = 0, b = 1; for (let it = 0; it < 50; it++) { let ga = 2 * a, gb = 2 * (b - 1), haa = 2, hab = 0, hbb = 2; for (const [p, y] of pr) { const z = logit(p), q = sig(a + b * z), w = q * (1 - q); ga += q - y; gb += (q - y) * z; haa += w; hab += w * z; hbb += w * z * z; } const det = haa * hbb - hab * hab; if (Math.abs(det) < 1e-12) break; const da = (hbb * ga - hab * gb) / det, db = (haa * gb - hab * ga) / det; a -= da; b -= db; if (Math.abs(da) + Math.abs(db) < 1e-8) break; } return { a, b }; }
function auc(pr) { const s = pr.map((x, i) => [x[0], x[1], i]).sort((u, v) => u[0] - v[0]); let rank = 0, pos = 0, sum = 0; for (let i = 0; i < s.length; i++) { if (s[i][1]) { sum += i + 1; pos++; } } const neg = s.length - pos; return (sum - pos * (pos + 1) / 2) / (pos * neg); }
const quant = (vals, q) => { const v = [...vals].sort((x, z) => x - z); return v[Math.min(v.length - 1, Math.max(0, Math.floor(q * (v.length - 1))))]; };
function score(pr, ats) {
  const n = pr.length, base = pr.filter(x => x[1]).length / n;
  // 2-fold Platt edge over base rate (what the app calls edge)
  const f = [pr.filter((_, i) => i % 2 === 0), pr.filter((_, i) => i % 2 === 1)];
  let b = 0; for (let k = 0; k < 2; k++) { const ft = fitPlatt(f[1 - k]); for (const [p, y] of f[k]) b += (sig(ft.a + ft.b * logit(p)) - y) ** 2; }
  const edge = 1 - (b / n) / (base * (1 - base));
  // forward: older 60% → newest 40%
  const ord = pr.map((_, i) => i).sort((i, j) => ats[i] - ats[j]); const cut = Math.floor(n * 0.6);
  const old = ord.slice(0, cut).map(i => pr[i]), nw = ord.slice(cut).map(i => pr[i]);
  const ft = fitPlatt(old), r0 = old.filter(x => x[1]).length / old.length;
  let bf = 0, b0 = 0; for (const [p, y] of nw) { bf += (sig(ft.a + ft.b * logit(p)) - y) ** 2; b0 += (r0 - y) ** 2; }
  const tau = quant(old.map(x => x[0]), 1 - r0);
  const acc = nw.filter(([p, y]) => (p > tau) === (y === 1)).length / nw.length;
  const ov = nw.filter(([p]) => p > tau), un = nw.filter(([p]) => p <= tau);
  return { n, auc: auc(pr), aucNew: auc(nw), edge, fwd: 1 - bf / b0, fwdAcc: acc, overHit: ov.filter(x => x[1]).length / Math.max(1, ov.length), overN: ov.length, underHit: un.filter(x => !x[1]).length / Math.max(1, un.length), underN: un.length };
}
const fmt = s => `n ${s.n} · rank ${(s.auc * 100).toFixed(1)}% (newest ${(s.aucNew * 100).toFixed(1)}%) · edge ${(s.edge * 100).toFixed(2)}% · fwd ${(s.fwd * 100).toFixed(2)}% · newest side acc ${(s.fwdAcc * 100).toFixed(1)}% (▲${(s.overHit * 100).toFixed(0)}% of ${s.overN} ▼${(s.underHit * 100).toFixed(0)}% of ${s.underN})`;
const isQuickWin = h => /KO|TKO|SUB/i.test(String(h.method || '')) && /win/i.test(String(h.result || '')) && Number(h.timeSecs) < 900;
const VARIANTS = {
  'stored tune (live today)': { tune: stored, filt: () => true },
  'oppMin 5 (drop opp fights under 5 min)': { tune: { ...stored, oppMin: 5 }, filt: () => true },
  'drop fights the opponent finished early': { tune: stored, filt: h => !isQuickWin(h) },
  'opponent effect halved (sqrt)': { tune: { ...stored, oppExp: 0.5 }, filt: () => true },
  'halved + drop his early finishes': { tune: { ...stored, oppExp: 0.5 }, filt: h => !isQuickWin(h) },
  'no opponent adjustment': { tune: { ...stored, oppExp: 0 }, filt: () => true },
};
const kop = cases.find(c => c.fk === 'roman kopylov');
for (const [name, v] of Object.entries(VARIANTS)) {
  const ss = cases.filter(c => c.stat === 'SS');
  const pr = ss.map(c => { const oa = c.oppAllowedOf(v.filt); const r = ratesFor(c.own, oa.length ? oa : null, league, v.tune, c.opp.length ? c.opp : null); const p = v.tune.r1Split ? probOverVolume(c.d, r.ssR1, c.line, false, 1, r.ssLate).pOver : probOverVolume(c.d, r.ss, c.line).pOver; return [p, c.y]; });
  console.log(`SS · ${name}\n   ${fmt(score(pr, ss.map(c => c.at)))}`);
}
// Kopylov vs Gautier today, each variant.
const K = cache.get('roman kopylov'), G = cache.get('ateba gautier');
const raw1 = K.reduce((a, h) => a + (h.sigStr || 0), 0) / K.reduce((a, h) => a + h.timeSecs / 60, 0);
console.log(`\nKopylov raw record pace ${raw1.toFixed(2)}/min over ${K.length} fights`);
for (const [name, v] of Object.entries(VARIANTS)) {
  const oa = G.filter(h => h.oppStats && h.timeSecs > 0 && v.filt(h)).map(h => ({ sigStr: h.oppStats.sigStr, sigStrR1: h.oppStats.sigStrR1, td: h.oppStats.td, kd: h.oppStats.kd, timeSecs: h.timeSecs }));
  const r = ratesFor(K, oa.length ? oa : null, league, v.tune, G);
  console.log(`  ${name}: R1 ${r.ssR1.perMin.toFixed(2)}/min · later ${r.ssLate.perMin.toFixed(2)}/min · overall ${r.ss.perMin.toFixed(2)}/min`);
}

// Engine reads UNDER while the fighter cleared this line in most past fights.
{
  const v = VARIANTS['stored tune (live today)'];
  const ss = cases.filter(c => c.stat === 'SS');
  const rows = ss.map(c => { const oa = c.oppAllowedOf(v.filt); const r = ratesFor(c.own, oa.length ? oa : null, league, v.tune, c.opp.length ? c.opp : null); const p = probOverVolume(c.d, r.ssR1, c.line, false, 1, r.ssLate).pOver; const vals = c.own.filter(h => h.timeSecs > 0 && h.sigStr != null).map(h => h.sigStr); const hr = vals.filter(x => x > c.line).length / Math.max(1, vals.length); return { p, y: c.y, hr, n: vals.length }; });
  const r0 = rows.filter(x => x.y).length / rows.length, tau = quant(rows.map(x => x.p), 1 - r0);
  console.log(`\nSS lines: ${rows.length}, went over ${(r0 * 100).toFixed(0)}%, cutoff ${(tau * 100).toFixed(1)}%`);
  for (const [lo, hi] of [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 0.9], [0.9, 1.01]]) {
    const g = rows.filter(x => x.hr >= lo && x.hr < hi && x.n >= 5);
    const un = g.filter(x => x.p <= tau), ov = g.filter(x => x.p > tau);
    console.log(`  past fights over the line ${(lo * 100).toFixed(0)}-${Math.min(100, hi * 100).toFixed(0)}%: ${g.length} lines, went over ${(g.filter(x => x.y).length / Math.max(1, g.length) * 100).toFixed(0)}% · engine UNDER ${un.length} → over ${(un.filter(x => x.y).length / Math.max(1, un.length) * 100).toFixed(0)}% · engine OVER ${ov.length} → over ${(ov.filter(x => x.y).length / Math.max(1, ov.length) * 100).toFixed(0)}%`);
  }
}
