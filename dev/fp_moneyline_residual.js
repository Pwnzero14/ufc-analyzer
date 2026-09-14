// READ-ONLY. Reads the newest ~/Downloads/ufc-storage-backup-*.json, writes nothing.
//
// MODEL v47 measurement: the prop-line predictor's FP error against the POSTED line,
// split by the fighter's moneyline role. `predicted` comes from
// prop_predictor_learning_log_v1 (the stored, post-calibration line at the time);
// the posted line is the median archived openLine (fallback: line) for that
// event+fighter from prop_archive_v1 — the same join marketLineFor makes; the role
// comes from the `moneyline:*` memoryTag the board stamped in best_picks_snapshots_v1
// / ai_lean_snapshots_v1 (only v47+ log rows carry `moneyline` directly).
//
// Then replays `shade = K × (p − 0.5)` over the last 10 cycles for several K, using
// band-midpoint prices for the role tags, and reports MAE + the fav/dog residual gap.
// This is what fixed FP_ML_SHADE_K_HISTORY = 25.
//
//   node dev/fp_moneyline_residual.js
const fs = require('fs');
const path = require('path');
const dir = path.join(process.env.HOME || process.env.USERPROFILE, 'Downloads');
const file = fs.readdirSync(dir).filter(f => /^ufc-storage-backup-.*\.json$/.test(f)).sort().pop();
const b = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
const s = b.storage || b;
const norm = (n) => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const roleOf = (tags) => {
  if (!Array.isArray(tags)) return null;
  const t = tags.find(x => typeof x === 'string' && x.startsWith('moneyline:'));
  if (!t) return null;
  const r = t.slice('moneyline:'.length);
  if (r === 'heavy_favorite' || r === 'favorite') return 'fav';
  if (r === 'heavy_underdog' || r === 'underdog') return 'dog';
  return 'pickem';
};
const roleMap = new Map(); // event|fighter -> role
const stores = [s.best_picks_snapshots_v1, s.ai_lean_snapshots_v1];
for (const st of stores) {
  const list = Array.isArray(st) ? st : Object.values(st || {});
  for (const snap of list) for (const p of (snap.picks || [])) {
    const r = roleOf(p.memoryTags); if (!r) continue;
    roleMap.set(`${snap.event}|${norm(p.fighter)}`, r);
  }
}
// history count at event time from the ufcstats cache
const hist = new Map();
for (const [k, v] of Object.entries(s)) {
  if (!k.startsWith('ufcstats_v51_') || !v || !Array.isArray(v.fightHistory)) continue;
  hist.set(norm(v.name), v.fightHistory);
}
// posted FP line from the archive: median openLine (fallback line) per event+fighter
const posted = new Map();
for (const r of (s.prop_archive_v1 || [])) {
  if (r.propType !== 'Fantasy' && r.propType !== 'FP') continue;
  const k = `${r.event}|${norm(r.fighter)}`;
  const e = posted.get(k) || { opens: [], closes: [] };
  const o = Number(r.openLine), l = Number(r.line);
  if (Number.isFinite(o) && o > 0) e.opens.push(o);
  if (Number.isFinite(l) && l > 0) e.closes.push(l);
  posted.set(k, e);
}
const med = (xs) => { const a = [...xs].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
const postedFp = (event, fighter) => { const e = posted.get(`${event}|${norm(fighter)}`); if (!e) return null; if (e.opens.length) return med(e.opens); if (e.closes.length) return med(e.closes); return null; };
const log = s.prop_predictor_learning_log_v1 || [];
const rows = [];
for (const c of log) {
  for (const p of (c.predictions || [])) {
    const pl = postedFp(c.event, p.fighter);
    const fp = pl != null && typeof p.predicted?.fp === 'number' ? p.predicted.fp - pl : null;
    const ss = p.marketTarget && typeof p.marketTarget.ss === 'number' && typeof p.predicted?.ss === 'number' ? p.predicted.ss - p.marketTarget.ss : null;
    const lineKind = p.targetKind?.fp;
    const role = roleMap.get(`${c.event}|${norm(p.fighter)}`) || null;
    const fh = hist.get(norm(p.fighter));
    let n = null;
    if (fh) { const evT = Date.parse(c.date); n = fh.filter(f => { const d = Date.parse(f.date || f.eventDate || ''); return !Number.isFinite(d) || d < evT - 86400000; }).length; }
    rows.push({ event: c.event, fighter: p.fighter, fp, ss, role, n, lineKind: fp != null ? 'line-archive' : 'none' });
  }
}
const stat = (xs) => { xs = xs.filter(Number.isFinite); if (!xs.length) return 'n=0'; const m = xs.reduce((a, b) => a + b, 0) / xs.length; const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1)); return `bias ${m >= 0 ? '+' : ''}${m.toFixed(2)}  sd ${sd.toFixed(1)}  se ${(sd / Math.sqrt(xs.length)).toFixed(2)}  n=${xs.length}`; };
const lineOnly = rows.filter(r => r.lineKind && r.lineKind.startsWith('line'));
console.log(`backup: ${file}\nrows total ${rows.length}, FP line-targeted ${lineOnly.length}, with ML role ${lineOnly.filter(r => r.role).length}`);
for (const stt of ['fp', 'ss']) {
  console.log(`\n=== ${stt.toUpperCase()} residual (predicted - posted) by ML role ===`);
  for (const role of ['fav', 'dog', 'pickem', null]) console.log(`  ${String(role ?? 'no-role').padEnd(8)} ${stat(lineOnly.filter(r => r.role === role).map(r => r[stt]))}`);
}
console.log('\n=== FP residual by role × history bucket ===');
for (const role of ['fav', 'dog']) for (const [lo, hi, lbl] of [[0, 0, 'n=0'], [1, 2, 'n=1-2'], [3, 5, 'n=3-5'], [6, 99, 'n>=6']]) {
  console.log(`  ${role} ${lbl.padEnd(6)} ${stat(lineOnly.filter(r => r.role === role && r.n != null && r.n >= lo && r.n <= hi).map(r => r.fp))}`);
}
console.log('\n=== FP residual by role, last 5 cycles only ===');
const last5 = new Set(log.slice(-5).map(c => c.event));
for (const role of ['fav', 'dog']) console.log(`  ${role} ${stat(lineOnly.filter(r => last5.has(r.event) && r.role === role).map(r => r.fp))}`);

// ── fine role (heavy vs regular), last 5 cycles and all ──
const fineMap = new Map();
for (const st of stores) { const list = Array.isArray(st) ? st : Object.values(st || {}); for (const snap of list) for (const p of (snap.picks || [])) { const t = (p.memoryTags || []).find(x => typeof x === 'string' && x.startsWith('moneyline:')); if (t) fineMap.set(`${snap.event}|${norm(p.fighter)}`, t.slice(10)); } }
console.log('\n=== FP residual by FINE role (all cycles / last 5 / last 10) ===');
const last10 = new Set(log.slice(-10).map(c => c.event));
for (const fr of ['heavy_favorite', 'favorite', 'pickem', 'underdog', 'heavy_underdog']) {
  const pick = (set) => lineOnly.filter(r => fineMap.get(`${r.event}|${norm(r.fighter)}`) === fr && (!set || set.has(r.event))).map(r => r.fp);
  console.log(`  ${fr.padEnd(16)} all: ${stat(pick(null))}\n${''.padEnd(19)}last5: ${stat(pick(last5))}\n${''.padEnd(19)}last10: ${stat(pick(last10))}`);
}
console.log('\n=== FP overall bias per cycle (predicted - posted), with fav/dog split ===');
for (const c of log) { const rs = lineOnly.filter(r => r.event === c.event); const f = rs.filter(r => r.role === 'fav').map(r => r.fp), d = rs.filter(r => r.role === 'dog').map(r => r.fp); const m = (xs) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '—'; console.log(`  ${c.event.slice(0, 44).padEnd(44)} all ${m(rs.map(r => r.fp)).padStart(6)} (n=${rs.length})  fav ${m(f).padStart(6)} (n=${f.length})  dog ${m(d).padStart(6)} (n=${d.length})`); }

// ── offline replay: shade = K * (p_norm - 0.5) using band-midpoint moneylines ──
const bandMl = { heavy_favorite: -350, favorite: -170, pickem: -110, underdog: 160, heavy_underdog: 300 };
const imp = (ml) => ml < 0 ? Math.abs(ml) / (Math.abs(ml) + 100) : 100 / (ml + 100);
console.log('\n=== REPLAY (last 10 cycles, rows with a fine role): shade = K*(p-0.5), p = own implied prob ===');
const pool = lineOnly.filter(r => last10.has(r.event) && fineMap.has(`${r.event}|${norm(r.fighter)}`));
const mae = (xs) => xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;
for (const K of [0, 20, 30, 40, 50]) {
  const adj = pool.map(r => { const ml = bandMl[fineMap.get(`${r.event}|${norm(r.fighter)}`)]; const p = imp(ml); return { ...r, fp2: r.fp + Math.max(-15, Math.min(15, K * (p - 0.5))) }; });
  const byRole = (role) => adj.filter(r => r.role === role).map(r => r.fp2);
  const m = (xs) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length) : NaN;
  const hf = adj.filter(r => fineMap.get(`${r.event}|${norm(r.fighter)}`) === 'heavy_favorite').map(r => r.fp2);
  const hd = adj.filter(r => fineMap.get(`${r.event}|${norm(r.fighter)}`) === 'heavy_underdog').map(r => r.fp2);
  console.log(`  K=${String(K).padEnd(3)} MAE ${mae(adj.map(r => r.fp2)).toFixed(2)}  bias ${m(adj.map(r => r.fp2)).toFixed(2)}  fav ${m(byRole('fav')).toFixed(1)} dog ${m(byRole('dog')).toFixed(1)} gap ${(m(byRole('fav')) - m(byRole('dog'))).toFixed(1)}  | heavyFav ${m(hf).toFixed(1)} heavyDog ${m(hd).toFixed(1)} gap ${(m(hf) - m(hd)).toFixed(1)}  (n=${adj.length})`);
}
console.log('\n=== same replay, history n>=3 only vs n<3 (double-count check) ===');
for (const [lbl, f] of [['n>=3', (r) => r.n != null && r.n >= 3], ['n<3', (r) => r.n != null && r.n < 3]]) {
  for (const K of [0, 30, 43]) {
    const adj = pool.filter(f).map(r => { const p = imp(bandMl[fineMap.get(`${r.event}|${norm(r.fighter)}`)]); return { ...r, fp2: r.fp + Math.max(-15, Math.min(15, K * (p - 0.5))) }; });
    const m = (xs) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length) : NaN;
    console.log(`  ${lbl.padEnd(5)} K=${String(K).padEnd(3)} MAE ${mae(adj.map(r => r.fp2)).toFixed(2)}  fav ${m(adj.filter(r => r.role === 'fav').map(r => r.fp2)).toFixed(1)} dog ${m(adj.filter(r => r.role === 'dog').map(r => r.fp2)).toFixed(1)}  (n=${adj.length})`);
  }
}
