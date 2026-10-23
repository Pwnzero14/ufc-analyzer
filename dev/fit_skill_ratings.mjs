// READ-ONLY. GLOW-UP 567 — checks the skill ratings (src/services/skill-ratings.ts).
//
//   curl -O https://raw.githubusercontent.com/Greco1899/scrape_ufc_stats/main/ufc_{event_details,fight_results,fight_stats}.csv
//   node dev/fit_skill_ratings.mjs <csv dir>                               one step ahead on the whole dataset
//   node dev/fit_skill_ratings.mjs <csv dir> --opps <backup.json> opps.json   opponents for the replay
//   node dev/replay_lines.js <backup.json> --dist dist --all-cards --opps opps.json --dump rows.json
//   node dev/fit_skill_ratings.mjs <csv dir> --replay rows.json           against the current predictor
//
// One step ahead: before each card, every fighter's SS / TD / drops in each fight
// since 2016 are predicted from earlier fights only (given the minutes fought), by
// the ratings and by the plain career blend the predictor reads (own landed per
// minute and the opponent's absorbed per minute, both with 20+ UFC minutes).
// Replay: the ratings (rate x the predictor's expected minutes) added to the
// predictor's pre-line number, fitted on the other cards, one card held out at a
// time: MAE against DK's opener, then over/under calls against the posted line.
import fs from 'fs';
import path from 'path';
import { fightsFromCsv, SkillRater, SKILL_RATE_PARAMS } from '../dist/services/skill-ratings.js';

const argv = process.argv.slice(2);
const dir = argv[0];
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
const fights = fightsFromCsv(rd('ufc_event_details.csv'), rd('ufc_fight_results.csv'), rd('ufc_fight_stats.csv'));
const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const last = n => norm(n).split(' ').filter(w => !/^(jr|sr|ii|iii|iv)$/.test(w)).pop() || '';
const DAY = 86400e3;
const byT = new Map();
for (const f of fights) { if (!byT.has(f.t)) byT.set(f.t, []); byT.get(f.t).push(f); }
const count = (f, k, stat) => stat === 'drop'
  ? f.rounds[k].reduce((a, r) => a + r.kd, 0) + (f.ko && f.res[1 - k] === 'L' ? 1 : 0)
  : f.rounds[k].reduce((a, r) => a + r[stat], 0);

if (opt('--opps')) {
  // "<day>|<normalised archive name>" -> { opp, rounds } (UFCStats spelling), matched on surname + first initial
  const s = JSON.parse(fs.readFileSync(opt('--opps'), 'utf8'));
  const store = s.storage || s;
  const out = {}, seen = new Set(); let ok = 0, miss = 0;
  for (const r of store.prop_archive_v1 || []) {
    if (r.dismissed || !r.platform || !r.fighter) continue;
    const t = Date.parse(String(r.date || '')); if (!Number.isFinite(t)) continue;
    const day = new Date(t).toISOString().slice(0, 10), k = `${day}|${norm(r.fighter)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const t0 = Date.parse(day + 'T00:00:00Z');
    const hits = [];
    for (const d of [t0 - DAY, t0, t0 + DAY]) for (const f of byT.get(d) || []) for (const i of [0, 1])
      if (last(f.names[i]) === last(r.fighter) && norm(f.names[i])[0] === norm(r.fighter)[0]) hits.push({ f, i });
    if (hits.length === 1) { out[k] = { opp: hits[0].f.names[1 - hits[0].i], rounds: hits[0].f.sched }; ok++; } else miss++;
  }
  fs.writeFileSync(argv[argv.indexOf('--opps') + 2], JSON.stringify(out));
  console.log(`opponents: ${ok} matched, ${miss} not`);
  process.exit(0);
}

// Walk the cards in order: `before(t)` answers with ratings from earlier cards only.
function walk(before) {
  const R = { ss: new SkillRater(SKILL_RATE_PARAMS.ss), td: new SkillRater(SKILL_RATE_PARAMS.td), drop: new SkillRater(SKILL_RATE_PARAMS.drop) };
  const car = new Map(), cget = n => car.get(n) || { ss: [0, 0], td: [0, 0], drop: [0, 0], m: 0 };
  for (const [t, card] of [...byT].sort((a, b) => a[0] - b[0])) {
    before(t, card, R, cget);
    const obs = { ss: [], td: [], drop: [] };
    for (const f of card) for (const k of [0, 1]) {
      const i = f.names[k], j = f.names[1 - k], mins = f.secs / 60;
      for (const st of ['ss', 'td', 'drop']) obs[st].push({ i, j, x: count(f, k, st), mins });
    }
    for (const st of ['ss', 'td', 'drop']) R[st].card(obs[st], t);
    // career: what each fighter landed and absorbed, and minutes fought
    for (const f of card) for (const k of [0, 1]) {
      const i = f.names[k], j = f.names[1 - k];
      const a = cget(i); car.set(i, { ...a, m: a.m + f.secs / 60 });
      for (const st of ['ss', 'td', 'drop']) {
        const x = count(f, k, st), ai = cget(i), bj = cget(j);
        car.set(i, { ...ai, [st]: [ai[st][0] + x, ai[st][1]] });
        car.set(j, { ...cget(j), [st]: [bj[st][0], bj[st][1] + x] });
      }
    }
  }
}

if (!opt('--replay')) {
  const FROM = Date.parse('2016-01-01');
  const acc = { ss: [0, 0, 0], td: [0, 0, 0], drop: [0, 0, 0] };
  const dev = (y, m) => 2 * ((y > 0 ? y * Math.log(y / m) : 0) - (y - m));
  walk((t, card, R, cget) => {
    if (t < FROM) return;
    for (const f of card) for (const k of [0, 1]) {
      const i = f.names[k], j = f.names[1 - k], a = cget(i), b = cget(j), mins = f.secs / 60;
      if (a.m <= 20 || b.m <= 20) continue;
      for (const st of ['ss', 'td', 'drop']) {
        const x = count(f, k, st);
        const ra = R[st].get(i), rb = R[st].get(j);
        const e = Math.exp(R[st].mu + (ra ? ra.o : 0) + (rb ? rb.d : 0)) * mins;
        const eB = 0.5 * (a[st][0] / a.m + b[st][1] / b.m) * mins;
        acc[st][0] += dev(x, Math.max(e, 0.05)); acc[st][1] += dev(x, Math.max(eB, 0.05)); acc[st][2]++;
      }
    }
  });
  for (const st of ['ss', 'td', 'drop']) console.log(`${st.padEnd(4)} fights ${acc[st][2]}  deviance: ratings ${(acc[st][0] / acc[st][2]).toFixed(3)}  career rates ${(acc[st][1] / acc[st][2]).toFixed(3)}`);
  process.exit(0);
}

// --replay: join each replay row to the ratings as of its card.
const rows = JSON.parse(fs.readFileSync(opt('--replay'), 'utf8')).map(r => ({ ...r, t: Date.parse(r.day + 'T00:00:00Z') }));
const rowsByT = new Map();
for (const r of rows) { if (!rowsByT.has(r.t)) rowsByT.set(r.t, []); rowsByT.get(r.t).push(r); }
// R1 SS gets its own rater on round 1's strikes over round 1's minutes
const R1 = new SkillRater(SKILL_RATE_PARAMS.ss);
const ts = [...new Set([...byT.keys(), ...rowsByT.keys()])].sort((a, b) => a - b);
{
  const R = { ss: new SkillRater(SKILL_RATE_PARAMS.ss), td: new SkillRater(SKILL_RATE_PARAMS.td) };
  for (const t of ts) {
    for (const r of rowsByT.get(t) || []) {
      for (const f of [...(byT.get(t) || []), ...(byT.get(t - DAY) || []), ...(byT.get(t + DAY) || [])]) {
        const k = f.names.findIndex(n => last(n) === last(r.f));
        if (k < 0 || last(f.names[1 - k]) !== last(r.opp)) continue;
        const i = f.names[k], j = f.names[1 - k];
        const rate = (Q, a, b) => Math.exp(Q.mu + (Q.get(a)?.o || 0) + (Q.get(b)?.d || 0));
        r.rate = r.stat === 'SS' ? rate(R.ss, i, j) : r.stat === 'TD' ? rate(R.td, i, j) : r.stat === 'R1 SS' ? rate(R1, i, j) : null;
        break;
      }
    }
    const card = byT.get(t) || [];
    const obs = { ss: [], td: [], r1: [] };
    for (const f of card) for (const k of [0, 1]) {
      const i = f.names[k], j = f.names[1 - k], mins = f.secs / 60;
      obs.ss.push({ i, j, x: count(f, k, 'ss'), mins }); obs.td.push({ i, j, x: count(f, k, 'td'), mins });
      obs.r1.push({ i, j, x: f.rounds[k][0].ss, mins: Math.min(5, mins) });
    }
    R.ss.card(obs.ss, t); R.td.card(obs.td, t); R1.card(obs.r1, t);
  }
}
const em = new Map();
for (const r of rows) if (r.stat === 'SS') { const m = (r.why || []).join(' ').match(/Expected ([\d.]+)min/); if (m) em.set(r.day + '|' + norm(r.f), +m[1]); }
const solve = (A, b) => {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const q = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= q * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
};
const fitLin = (X, y) => { const k = X[0].length, A = Array.from({ length: k }, () => Array(k).fill(0)), b = Array(k).fill(0);
  X.forEach((x, n) => { for (let i = 0; i < k; i++) { b[i] += x[i] * y[n]; for (let j = 0; j < k; j++) A[i][j] += x[i] * x[j]; } });
  for (let i = 1; i < k; i++) A[i][i] += 0.1; return solve(A, b); };
const fitLog = (X, y) => { const k = X[0].length; let w = Array(k).fill(0);
  for (let it = 0; it < 30; it++) { const A = Array.from({ length: k }, () => Array(k).fill(0)), g = Array(k).fill(0);
    X.forEach((x, n) => { const p = 1 / (1 + Math.exp(-x.reduce((s, v, i) => s + v * w[i], 0))), W = p * (1 - p);
      for (let i = 0; i < k; i++) { g[i] += x[i] * (y[n] - p); for (let j = 0; j < k; j++) A[i][j] += W * x[i] * x[j]; } });
    for (let i = 1; i < k; i++) { A[i][i] += 1; g[i] -= w[i]; }
    const d = solve(A, g); w = w.map((v, i) => v + d[i]); } return w; };
const dot = (x, w) => x.reduce((s, v, i) => s + v * w[i], 0);
const DK = 'draftkings_sportsbook';
for (const [stat, off] of [['SS', 1], ['R1 SS', 1], ['TD', 0.5]]) {
  const R = rows.filter(x => x.stat === stat && x.rate != null && x.cached && x.hist > 0 && em.has(x.day + '|' + norm(x.f)));
  const L = v => Math.log(v + off), mins = x => (stat === 'R1 SS' ? Math.min(5, em.get(x.day + '|' + norm(x.f))) : em.get(x.day + '|' + norm(x.f)));
  const fr = x => L(x.rate * mins(x));
  const cards = [...new Set(R.map(x => x.day))];
  const A = R.filter(x => x.byBook[DK] > 0);
  const e = { cal: [], both: [] };
  const B = R.filter(x => x.actual != null).map(x => ({ ...x, line: x.byBook[DK] > 0 ? x.byBook[DK] : x.posted })).filter(x => x.line > 0 && x.actual !== x.line);
  const o = { base: [], both: [] };
  for (const c of cards) {
    const tr = A.filter(x => x.day !== c), te = A.filter(x => x.day === c);
    if (te.length && tr.length >= 20) {
      const y = tr.map(x => L(x.byBook[DK]));
      const w1 = fitLin(tr.map(x => [1, L(x.raw)]), y), w2 = fitLin(tr.map(x => [1, L(x.raw), fr(x)]), y);
      for (const x of te) { e.cal.push(Math.abs(Math.exp(dot([1, L(x.raw)], w1)) - off - x.byBook[DK])); e.both.push(Math.abs(Math.exp(dot([1, L(x.raw), fr(x)], w2)) - off - x.byBook[DK])); }
    }
    const tb = B.filter(x => x.day !== c), sb = B.filter(x => x.day === c);
    if (!sb.length) continue;
    const y = tb.map(x => (x.actual > x.line ? 1 : 0));
    const f0 = x => [1, L(x.raw) - L(x.line)], f2 = x => [1, L(x.raw) - L(x.line), fr(x) - L(x.line)];
    const w0 = fitLog(tb.map(f0), y), w2 = fitLog(tb.map(f2), y);
    for (const x of sb) { const yy = x.actual > x.line ? 1 : 0; o.base.push({ p: 1 / (1 + Math.exp(-dot(f0(x), w0))), y: yy }); o.both.push({ p: 1 / (1 + Math.exp(-dot(f2(x), w2))), y: yy }); }
  }
  const m = a => (a.reduce((s, v) => s + v, 0) / Math.max(1, a.length)).toFixed(2);
  const sc = a => `log loss ${(-a.reduce((s, q) => s + Math.log(q.y ? q.p : 1 - q.p), 0) / a.length).toFixed(4)}, sides right ${(100 * a.filter(q => (q.p > 0.5) === !!q.y).length / a.length).toFixed(1)}%`;
  console.log(`\n== ${stat} == ${cards.length} cards`);
  console.log(`  MAE vs DK opener (${A.length} rows): predictor ${m(e.cal)}  + ratings ${m(e.both)}`);
  console.log(`  over/under (${B.length} rows): predictor ${sc(o.base)} | + ratings ${sc(o.both)}`);
}
