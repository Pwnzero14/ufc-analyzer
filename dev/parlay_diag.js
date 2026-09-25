// READ-ONLY. Reads the newest ~/Downloads/ufc-storage-backup-*.json (or argv[2]), writes nothing.
//
// Parlay Lab calibration. Every placed slip leg (parlay_placed_v1) is matched to the
// model's lean for that fighter/stat on that card (latest ai-lean snapshot) and priced
// two ways:
//   MAP   — what Parlay Lab does today: lean map (getRecalibratedConfidence), clamped
//           35–85%, complement when the leg is against the lean.
//   SHIFT — the same plus the board's measured shift (boardLeanShift, v51), fitted
//           leave-one-event-out so no card is scored by a shift that saw it.
// Then compares claimed vs actual per leg and P(cash) vs actual cash per slip.
//
//   node dev/parlay_diag.js [backup.json]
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

const CUTOFF = Date.parse('2026-03-01T00:00:00.000Z');
const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const eventKey = name => {
  const m = String(name || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
  if (!m) return String(name || '').toLowerCase().trim();
  const a = m[1].trim().split(/\s+/).pop().toLowerCase();
  const b = m[2].trim().split(/\s+/).pop().toLowerCase();
  return [a, b].sort().join('|');
};
const asList = v => Array.isArray(v) ? v : Object.values(v || {});

// ── archive / grader (same as stat_board_diag.js) ─────────────────────────
const rowsByEvent = new Map();
for (const r of asList(s.prop_archive_v1)) {
  const ts = Date.parse(r.date);
  if (!Number.isFinite(ts) || ts < CUTOFF || ts > Date.now()) continue;
  if (r.dismissed) continue;
  if (!Number.isFinite(Number(r.result))) continue;
  const k = eventKey(r.event);
  (rowsByEvent.get(k) || rowsByEvent.set(k, []).get(k)).push(r);
}
const propTypesFor = (source, platform) => {
  switch (source) {
    case 'fp': return platform === 'prizepicks' ? ['Fantasy_PP', 'Fantasy'] : ['Fantasy', 'Fantasy_PP'];
    case 'ss': return ['SS']; case 'ss_r1': return ['SS_R1']; case 'td': return ['TD'];
    case 'ft': return ['FightTime']; case 'ctrl': return ['ctrl', 'Control'];
    case 'kd': return ['KD']; case 'ko': return ['KO']; case 'sub': return ['SUB'];
    default: return [];
  }
};
const normResult = (pt, v) => ((pt === 'FightTime' || pt === 'Control') && v > 25 ? v / 60 : v);
function resultFor(ek, fighter, source, platform, line) {
  const f = norm(fighter);
  const mine = (rowsByEvent.get(ek) || []).filter(r => norm(r.fighter) === f);
  for (const want of propTypesFor(source, platform)) {
    const m = mine.filter(r => String(r.propType) === want).sort((a, b) => {
      const ap = String(a.platform || '').toLowerCase() === platform ? 0 : 1;
      const bp = String(b.platform || '').toLowerCase() === platform ? 0 : 1;
      if (ap !== bp) return ap - bp;
      return Math.abs(Number(a.line ?? line) - line) - Math.abs(Number(b.line ?? line) - line);
    })[0];
    if (m) return normResult(want, Number(m.result));
  }
  return null;
}
function grade(ek, fighter, source, platform, lean, line) {
  if (!Number.isFinite(line) || (lean !== 'over' && lean !== 'under')) return null;
  const res = resultFor(ek, fighter, source, platform, line);
  if (res == null || res === line) return null;
  return { hit: lean === 'over' ? res > line : res < line, res };
}
function collapse(snaps) {
  const ordered = [...snaps].sort((a, b) => String(b.capturedAt || b.date || '').localeCompare(String(a.capturedAt || a.date || '')));
  const byEv = new Map();
  for (const snap of ordered) {
    const k = eventKey(snap.event);
    if (!k) continue;
    let e = byEv.get(k);
    if (!e) { e = { snap, picks: new Map() }; byEv.set(k, e); }
    for (const p of snap.picks || []) {
      const pk = norm(p.fighter) + '|' + (p.source || 'fp');
      if (!e.picks.has(pk)) e.picks.set(pk, p);
    }
  }
  return Array.from(byEv.entries()).map(([k, e]) => ({ ek: k, snap: e.snap, picks: Array.from(e.picks.values()) }));
}

// ── lean map (initRecalibrationMap), fitted leave-one-event-out ────────────
const MIDS = [52, 57, 62, 67, 72, 77, 82, 87, 92];
const bIdx = c => c >= 90 ? 8 : c >= 85 ? 7 : c >= 80 ? 6 : c >= 75 ? 5 : c >= 70 ? 4 : c >= 65 ? 3 : c >= 60 ? 2 : c >= 55 ? 1 : 0;
const typeOf = src => src === 'ss' ? 'SS' : src === 'td' ? 'TD' : src === 'ft' ? 'FightTime' : src === 'fp' ? 'Fantasy' : '';
const ai = collapse(asList(s.ai_lean_snapshots_v1));
const aiGraded = [];
for (const { ek, picks } of ai) for (const p of picks) {
  const conf = Number(p.confidence);
  if (!Number.isFinite(conf) || conf < 50) continue;
  const src = p.source || 'fp';
  const g = grade(ek, p.fighter, src, String(p.activePlatform || '').toLowerCase(), p.lean, p.activeLine == null ? NaN : Number(p.activeLine));
  if (!g) continue;
  aiGraded.push({ ek, conf, type: typeOf(src), hit: g.hit });
}
function fitMap(rows) {
  const mk = () => MIDS.map(m => ({ m, h: 0, n: 0 }));
  const g = mk(), t = { Fantasy: mk(), SS: mk(), TD: mk(), FightTime: mk() };
  for (const r of rows) {
    const i = bIdx(r.conf);
    g[i].n++; if (r.hit) g[i].h++;
    if (t[r.type]) { t[r.type][i].n++; if (r.hit) t[r.type][i].h++; }
  }
  const toMap = bs => new Map(bs.filter(b => b.n >= 3).map(b => [b.m, Math.round((b.h + 6 * b.m / 100) / (b.n + 6) * 100)]));
  const out = { global: toMap(g), byType: {} };
  for (const k of Object.keys(t)) out.byType[k] = toMap(t[k]);
  return out;
}
function recal(map, conf, src) {
  if (map.global.size < 2) return null;
  const tm = map.byType[src === 'ss' ? 'SS' : src === 'td' ? 'TD' : src === 'ft' ? 'FightTime' : 'Fantasy'];
  const m = tm && tm.size >= 2 ? tm : map.global;
  const e = Array.from(m.entries()).sort((a, b) => a[0] - b[0]);
  if (conf <= e[0][0]) return e[0][1];
  if (conf >= e[e.length - 1][0]) return e[e.length - 1][1];
  for (let i = 0; i < e.length - 1; i++) {
    const [lo, lv] = e[i], [hi, hv] = e[i + 1];
    if (conf >= lo && conf <= hi) return Math.round(lv + (conf - lo) / (hi - lo) * (hv - lv));
  }
  return null;
}

// ── board shift (boardLeanShift), fitted leave-one-event-out ───────────────
const boardGraded = [];
for (const { ek, picks } of collapse(asList(s.best_picks_snapshots_v1))) for (const p of picks) {
  const conf = Number(p.confidence);
  if (!Number.isFinite(conf) || conf < 50) continue;
  const src = p.source || 'fp';
  const plat = String(p.platform || '').toLowerCase().split(/\s+/)[0];
  const g = grade(ek, p.fighter, src, plat, p.lean, p.line == null ? NaN : Number(p.line));
  if (!g) continue;
  boardGraded.push({ ek, conf, src, hit: g.hit });
}
const cache = new Map();
function modelFor(ek) {
  if (cache.has(ek)) return cache.get(ek);
  const map = fitMap(aiGraded.filter(r => r.ek !== ek));
  const tr = boardGraded.filter(r => r.ek !== ek);
  const shift = tr.length >= 40 ? tr.reduce((a, r) => a + (r.hit ? 100 : 0) - (recal(map, r.conf, r.src) ?? r.conf), 0) / tr.length : null;
  const m = { map, shift };
  cache.set(ek, m);
  return m;
}

// ── placed slips ──────────────────────────────────────────────────────────
const leanByEv = new Map(ai.map(({ ek, picks }) => [ek, picks]));
const clamp = p => Math.min(0.85, Math.max(0.35, p));
const acc = new Map();
const add = (table, key, y, pm, ps) => {
  const t = acc.get(table) || acc.set(table, new Map()).get(table);
  const a = t.get(key) || { n: 0, y: 0, pm: 0, ps: 0, bm: 0, bs: 0 };
  a.n++; a.y += y; a.pm += pm; a.ps += ps; a.bm += (pm - y) ** 2; a.bs += (ps - y) ** 2;
  t.set(key, a);
};
const legRows = [];
const stats = { slips: 0, voided: 0, legs: 0, noLean: 0, noResult: 0, push: 0 };
const bookKey = b => String(b || '').toLowerCase().split(/\s+/)[0].replace(/^dk$/, 'draftkings_sportsbook');
for (const [evName, list] of Object.entries(s.parlay_placed_v1 || {})) {
  const ek = eventKey(evName);
  const picks = leanByEv.get(ek) || [];
  const { map, shift } = modelFor(ek);
  for (const slip of Array.isArray(list) ? list : []) {
    stats.slips++;
    if (slip.voidedAt) { stats.voided++; continue; }
    const legs = [];
    let pending = false, unpriced = false;
    for (const l of slip.legs || []) {
      stats.legs++;
      const stat = String(l.stat || 'fp').toLowerCase();
      const dir = String(l.dir || '').toLowerCase() === 'over' ? 'over' : 'under';
      const line = l.line == null ? NaN : Number(l.line);
      const g = grade(ek, l.fighter, stat, bookKey(l.book), dir, line);
      if (!g) { stats.noResult++; pending = true; continue; }
      // Snapshots from 2026-09-25 on carry every stat's read in p.leans; older ones only
      // the fighter's headline lean (p.source / p.lean / p.confidence).
      const fp_ = picks.find(p => norm(p.fighter) === norm(l.fighter));
      const lp = fp_ && fp_.leans && fp_.leans[stat] ? { lean: fp_.leans[stat].lean, confidence: fp_.leans[stat].conf }
        : picks.find(p => norm(p.fighter) === norm(l.fighter) && (p.source || 'fp') === stat);
      let pm, ps, agree = null;
      if (!lp || (lp.lean !== 'over' && lp.lean !== 'under')) {
        if (lp && lp.lean === 'push') { stats.push++; pm = ps = 0.5; }
        else { stats.noLean++; unpriced = true; legs.push({ y: g.hit ? 1 : 0, pm: null }); continue; }
      } else {
        const conf = Number(lp.confidence);
        const r = recal(map, conf, stat) ?? conf;
        agree = dir === lp.lean;
        const sm = clamp(r / 100), ss = clamp((r + (shift ?? 0)) / 100);
        pm = agree ? sm : 1 - sm; ps = agree ? ss : 1 - ss;
      }
      const y = g.hit ? 1 : 0;
      legs.push({ y, pm, ps });
      legRows.push({ ek, y, pm, ps, stat, dir, agree, n: (slip.legs || []).length });
      add('LEG · all', 'all', y, pm, ps);
      add('LEG · by stat and side', `${stat} ${dir}`, y, pm, ps);
      add('LEG · with / against the lean', agree == null ? 'push (50%)' : agree ? 'with lean' : 'against lean', y, pm, ps);
      add('LEG · by MAP claim', pm >= 0.7 ? '70+' : pm >= 0.6 ? '60-69' : pm >= 0.5 ? '50-59' : '<50', y, pm, ps);
      add('LEG · by slip size', `${(slip.legs || []).length} legs`, y, pm, ps);
    }
    if (pending || unpriced || !legs.length) continue;
    const y = legs.every(x => x.y) ? 1 : 0;
    const pm = legs.reduce((a, x) => a * x.pm, 1), ps = legs.reduce((a, x) => a * x.ps, 1);
    add('SLIP · P(cash), legs independent', 'all', y, pm, ps);
    add('SLIP · by size', `${legs.length} legs`, y, pm, ps);
    const payout = Number(slip.payout), stake = Number(slip.stake);
    if (stake > 0 && payout > 0) {
      const mult = payout / stake;
      add('SLIP · book-priced slips (stake+payout known)', 'all', y, pm, ps);
      add('SLIP · model EV sign (MAP)', pm * mult > 1 ? 'MAP said +EV' : 'MAP said −EV', y, pm, ps);
      add('SLIP · model EV sign (SHIFT)', ps * mult > 1 ? 'SHIFT said +EV' : 'SHIFT said −EV', y, pm, ps);
      const ret = Number.isFinite(Number(slip.returned)) ? Number(slip.returned) : y * payout;
      stats.staked = (stats.staked || 0) + stake; stats.ret = (stats.ret || 0) + ret;
      stats.evMap = (stats.evMap || 0) + pm * payout - stake; stats.evShift = (stats.evShift || 0) + ps * payout - stake;
    }
  }
}
console.log(`lean-map rows: ${aiGraded.length} · board rows: ${boardGraded.length} · full-history board shift: ${modelFor('__none__').shift?.toFixed(1) ?? 'n/a'} pts`);
console.log(`slips ${stats.slips} (voided ${stats.voided}) · legs ${stats.legs} · unsettled/ungradeable ${stats.noResult} · no lean on file ${stats.noLean} · push-priced ${stats.push}`);
for (const [table, t] of acc) {
  console.log(`\n== ${table}`);
  console.log(`  ${''.padEnd(22)} ${'n'.padStart(4)}  actual   MAP claim (Brier)   SHIFT claim (Brier)`);
  for (const [k, a] of Array.from(t.entries()).sort()) {
    const pc = v => (v / a.n * 100).toFixed(1).padStart(5) + '%';
    console.log(`  ${k.padEnd(22)} ${String(a.n).padStart(4)}  ${pc(a.y)}   ${pc(a.pm)} (${(a.bm / a.n).toFixed(3)})     ${pc(a.ps)} (${(a.bs / a.n).toFixed(3)})`);
  }
}
if (stats.staked) console.log(`\nmoney on priced settled slips: staked $${stats.staked.toFixed(0)} · returned $${stats.ret.toFixed(0)} · MAP expected net $${stats.evMap.toFixed(0)} · SHIFT expected net $${stats.evShift.toFixed(0)}`);

// ── VARIANTS: alternative leg pricers, each fitted leave-one-EVENT-out on these legs.
// flat 50% and the flat base rate are the no-skill references; a pricer that
// cannot beat them carries no information about which legs hit.
{
  const evs = Array.from(new Set(legRows.map(r => r.ek)));
  const clampP = p => Math.min(0.85, Math.max(0.15, p));
  const variants = {
    'MAP (today)': () => r => r.pm,
    'SHIFT (board shift)': () => r => r.ps,
    'flat 50%': () => () => 0.5,
    'flat base rate': tr => { const b = tr.length ? tr.reduce((a, r) => a + r.y, 0) / tr.length : 0.5; return () => b; },
  };
  for (const k of [0.25, 0.5, 0.75]) variants[`MAP shrunk ${k} toward 50`] = () => r => clampP(0.5 + k * (r.pm - 0.5));
  for (const k of [0.25, 0.5]) variants[`MAP shrunk ${k} toward base rate`] = tr => { const b = tr.length ? tr.reduce((a, r) => a + r.y, 0) / tr.length : 0.5; return r => clampP(b + k * (r.pm - 0.5)); };
  variants['best shrink k fitted'] = tr => {
    let best = 0, bb = Infinity;
    for (let k = 0; k <= 1.001; k += 0.05) { const b = tr.reduce((a, r) => a + (clampP(0.5 + k * (r.pm - 0.5)) - r.y) ** 2, 0); if (b < bb) { bb = b; best = k; } }
    return r => clampP(0.5 + best * (r.pm - 0.5));
  };
  console.log(`\n== VARIANTS · ${legRows.length} priced legs over ${evs.length} events, each event scored by a fit that never saw it`);
  console.log(`  ${'variant'.padEnd(34)} claim  actual  Brier   with-lean c/a   against-lean c/a`);
  const out = [];
  for (const [name, fit] of Object.entries(variants)) {
    let b = 0, c = 0, y = 0; const w = { c: 0, y: 0, n: 0 }, x = { c: 0, y: 0, n: 0 };
    for (const ev of evs) {
      const f = fit(legRows.filter(r => r.ek !== ev));
      for (const r of legRows) if (r.ek === ev) {
        const p = f(r); b += (p - r.y) ** 2; c += p; y += r.y;
        const t = r.agree === false ? x : w; t.c += p; t.y += r.y; t.n++;
      }
    }
    const n = legRows.length, pc = v => (v * 100).toFixed(0).padStart(3) + '%';
    out.push([b / n, `  ${name.padEnd(34)} ${pc(c / n)}  ${pc(y / n)}  ${(b / n).toFixed(4)}   ${pc(w.c / Math.max(1, w.n))}/${pc(w.y / Math.max(1, w.n))}       ${pc(x.c / Math.max(1, x.n))}/${pc(x.y / Math.max(1, x.n))}`]);
  }
  out.sort((a, b) => a[0] - b[0]).forEach(o => console.log(o[1]));
  // Slip-level: P(cash) under each fixed pricer, legs independent, all-legs-priced slips only
  console.log(`\n== VARIANTS · by event half (does the ranking hold?)`);
  const when = new Map(ai.map(b => [b.ek, String(b.snap.date || b.snap.capturedAt || '')]));
  const order = evs.slice().sort((x, y) => String(when.get(x) || '').localeCompare(String(when.get(y) || '')));
  for (const half of [0, 1]) {
    const inHalf = r => (order.indexOf(r.ek) < order.length / 2 ? 0 : 1) === half;
    const rows = legRows.filter(inHalf);
    const br = f => rows.reduce((a, r) => a + (f(r) - r.y) ** 2, 0) / Math.max(1, rows.length);
    console.log(`  half ${half + 1} (n=${rows.length}): MAP ${br(r => r.pm).toFixed(4)} · SHIFT ${br(r => r.ps).toFixed(4)} · shrink0.5 ${br(r => clampP(0.5 + 0.5 * (r.pm - 0.5))).toFixed(4)} · flat50 ${br(() => 0.5).toFixed(4)}`);
  }
}
