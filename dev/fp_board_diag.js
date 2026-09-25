// READ-ONLY. Reads the newest ~/Downloads/ufc-storage-backup-*.json (or the path given
// as argv[2]), writes nothing.
//
// MODEL v52 diagnosis: why do the board's Fantasy picks hit ~42% on BOTH sides?
// Grades every settled Best Picks snapshot pick (latest snapshot per event, the same
// collapse + grader as gradeBoardHistory / gradeSnapshotPick) and every ai-lean
// snapshot lean, then slices FP by everything the snapshots recorded: direction,
// raw confidence, book, moneyline role, line band, memory tags, model version.
// Part 3 grades plain market rules on EVERY fighter's FP line (ai-lean `lines` +
// archive results), which is the counterfactual the board never saw.
//
//   node dev/fp_board_diag.js [backup.json]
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

// ── archive, settled only ──────────────────────────────────────────────────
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
/** result for fighter/stat at an event, preferring the pick's book. null = none. */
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

// latest snapshot per event, first pick per fighter|source (collapseSnapshotsByEvent)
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

// ── tally helpers ──────────────────────────────────────────────────────────
const tallies = new Map();
const add = (table, key, hit) => {
  const t = tallies.get(table) || tallies.set(table, new Map()).get(table);
  const a = t.get(key) || { n: 0, h: 0 };
  a.n++; if (hit) a.h++; t.set(key, a);
};
const print = (table, minN = 1) => {
  const t = tallies.get(table);
  if (!t) return;
  console.log(`\n== ${table}`);
  const rows = Array.from(t.entries()).filter(([, a]) => a.n >= minN).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
  for (const [k, a] of rows) console.log(`  ${String(k).padEnd(44)} ${String(a.h).padStart(4)}/${String(a.n).padEnd(4)} ${(a.h / a.n * 100).toFixed(0).padStart(3)}%`);
};
const confB = c => c >= 80 ? '80+' : c >= 72 ? '72-79' : c >= 65 ? '65-71' : c >= 58 ? '58-64' : '<58';
const lineB = l => l < 50 ? '<50' : l < 60 ? '50-59' : l < 70 ? '60-69' : l < 80 ? '70-79' : l < 90 ? '80-89' : '90+';
const tagOf = (tags, prefix) => (tags || []).find(t => typeof t === 'string' && t.startsWith(prefix + ':'))?.slice(prefix.length + 1) || '?';

// ── 1. BOARD picks ─────────────────────────────────────────────────────────
const board = collapse(asList(s.best_picks_snapshots_v1));
const boardFp = [];
for (const { ek, picks } of board) {
  for (const p of picks) {
    const src = p.source || 'fp';
    const plat = String(p.platform || '').toLowerCase().split(/\s+/)[0].replace(/[\d.]+$/, '').replace(/^dk$/, 'draftkings_sportsbook');
    const g = grade(ek, p.fighter, src, plat, p.lean, p.line == null ? NaN : Number(p.line));
    if (!g) continue;
    add('BOARD all · source lean', `${src} ${p.lean}`, g.hit);
    if (src !== 'fp') continue;
    boardFp.push({ ek, p, plat, ...g });
    const L = p.lean, tags = p.memoryTags || [];
    add('BOARD FP · lean × raw conf', `${L} ${confB(p.confidence)}`, g.hit);
    add('BOARD FP · lean × book', `${L} ${plat}`, g.hit);
    add('BOARD FP · lean × moneyline', `${L} ${tagOf(tags, 'moneyline')}`, g.hit);
    add('BOARD FP · lean × line band', `${L} ${lineB(Number(p.line))}`, g.hit);
    add('BOARD FP · lean × model version', `${L} v${p.modelVersion ?? '?'}`, g.hit);
    for (const t of tags) add('BOARD FP · lean × memory tag', `${L} ${t}`, g.hit);
  }
}

// ── 2. AI-LEAN snapshots: every fighter's effective lean ──────────────────
const ai = collapse(asList(s.ai_lean_snapshots_v1));
const fpLines = []; // every fighter's FP line per book + result, for part 3
const oppOf = new Map();
for (const { ek, picks } of ai) {
  for (const p of picks) {
    const src = p.source || 'fp';
    const plat = String(p.activePlatform || '').toLowerCase();
    const line = p.activeLine == null ? NaN : Number(p.activeLine);
    const g = grade(ek, p.fighter, src, plat, p.lean, line);
    if (g) {
      add('AI-LEAN all · source lean', `${src} ${p.lean}`, g.hit);
      if (src === 'fp') {
        add('AI-LEAN FP · lean × raw conf', `${p.lean} ${confB(p.confidence)}`, g.hit);
        add('AI-LEAN FP · lean × moneyline', `${p.lean} ${tagOf(p.memoryTags, 'moneyline')}`, g.hit);
        add('AI-LEAN FP · lean × line band', `${p.lean} ${lineB(line)}`, g.hit);
      }
    }
    oppOf.set(ek + '|' + norm(p.fighter), norm(p.opponent));
    // role is recorded only on leans whose memory tags were derived — keep what we have
    const role = tagOf(p.memoryTags, 'moneyline');
    for (const book of ['pick6', 'underdog', 'prizepicks', 'betr']) {
      const l = Number(p.lines?.[book]?.fp);
      if (!Number.isFinite(l) || l <= 0) continue;
      const res = resultFor(ek, p.fighter, 'fp', book, l);
      if (res == null || res === l) continue;
      fpLines.push({ ek, fighter: norm(p.fighter), book, line: l, res, role, lean: src === 'fp' ? p.lean : null, conf: p.confidence });
    }
  }
}

// ── 3. MARKET rules on every FP line (no model) ────────────────────────────
for (const r of fpLines) {
  const over = r.res > r.line;
  add('MARKET FP · OVER hit rate by book × role', `${r.book} ${r.role}`, over);
  add('MARKET FP · OVER hit rate by book × line band', `${r.book} ${lineB(r.line)}`, over);
  add('MARKET FP · OVER hit rate by role × line band', `${r.role} ${lineB(r.line)}`, over);
}
// cross-book: is the fighter's line on this book above or below his other books?
const byFighterEv = new Map();
for (const r of fpLines) {
  const k = r.ek + '|' + r.fighter;
  (byFighterEv.get(k) || byFighterEv.set(k, []).get(k)).push(r);
}
for (const list of byFighterEv.values()) {
  const shared = list.filter(r => r.book !== 'prizepicks');
  if (shared.length < 2) continue;
  const mean = shared.reduce((a, r) => a + r.line, 0) / shared.length;
  for (const r of shared) {
    const d = r.line - mean;
    const band = d <= -1.5 ? 'lowest (≤-1.5 vs mean)' : d >= 1.5 ? 'highest (≥+1.5 vs mean)' : 'near mean';
    add('MARKET FP · OVER hit rate by line vs the other books', band, r.res > r.line);
  }
}
// opponent's line: sum of both FP lines, and the fighter's share of it
for (const r of fpLines) {
  const opp = oppOf.get(r.ek + '|' + r.fighter);
  if (!opp) continue;
  const o = fpLines.find(x => x.ek === r.ek && x.fighter === opp && x.book === r.book);
  if (!o) continue;
  const share = r.line / (r.line + o.line);
  const band = share >= 0.6 ? 'share ≥60%' : share >= 0.55 ? 'share 55-59%' : share >= 0.45 ? 'share 45-54%' : share >= 0.4 ? 'share 40-44%' : 'share <40%';
  add('MARKET FP · OVER hit rate by fighter share of the fight\'s FP lines', band, r.res > r.line);
}

// ── 4. BOARD FP: picked book vs best-priced book ──────────────────────────
for (const b of boardFp) {
  const others = fpLines.filter(r => r.ek === b.ek && r.fighter === norm(b.p.fighter) && r.book !== 'prizepicks' && b.plat !== 'prizepicks');
  if (!others.length) continue;
  const best = b.p.lean === 'over' ? Math.min(...others.map(r => r.line)) : Math.max(...others.map(r => r.line));
  const give = b.p.lean === 'over' ? Number(b.p.line) - best : best - Number(b.p.line);
  add('BOARD FP · points given up vs best shared-scale book', give >= 1.5 ? `${b.p.lean} gave ≥1.5` : `${b.p.lean} best or within 1.5`, b.hit);
  // what if the same pick had been played at the best book?
  const atBest = b.p.lean === 'over' ? b.res > best : b.res < best;
  add('BOARD FP · same pick at the best shared-scale line', `${b.p.lean}`, atBest);
}

// ── 5. BOARD FP margin: how far off were misses? ───────────────────────────
for (const b of boardFp) {
  const m = b.p.lean === 'over' ? b.res - Number(b.p.line) : Number(b.p.line) - b.res;
  const band = m >= 20 ? 'won by 20+' : m > 0 ? 'won by <20' : m > -20 ? 'lost by <20' : 'lost by 20+';
  add('BOARD FP · margin', `${b.p.lean} ${band}`, b.hit);
}

// ── 6. MODEL v52 rule: FP against its own moneyline ────────────────────────
// Cells: OVER on -120..-249, UNDER on <= -120. Moneyline recovered from the role tag.
// Held-out view: v32 (which first measured these cells) shipped before the picks
// stamped modelVersion >= 32, so those picks never informed the rule's first read.
const v52Demoted = (lean, role) => (lean === 'over' && role === 'favorite')
  || (lean === 'under' && (role === 'favorite' || role === 'heavy_favorite'));
const evOrder = board.map(b => ({ ek: b.ek, t: String(b.snap.date || b.snap.capturedAt || '') })).sort((a, b) => a.t.localeCompare(b.t)).map(x => x.ek);
const half = Math.ceil(evOrder.length / 2);
for (const b of boardFp) {
  const role = tagOf(b.p.memoryTags, 'moneyline');
  const cell = v52Demoted(b.p.lean, role) ? 'demoted by v52' : 'kept';
  add('V52 · board FP kept vs demoted', cell, b.hit);
  add('V52 · by model version at pick time', `${Number(b.p.modelVersion) >= 32 ? 'v32+' : 'pre-v32'} ${cell}`, b.hit);
  add('V52 · by event half (chronological)', `${evOrder.indexOf(b.ek) < half ? '1st half' : '2nd half'} ${cell}`, b.hit);
}
for (const r of fpLines) {
  if (r.lean !== 'over' && r.lean !== 'under') continue;
  // every fighter's own FP lean graded at each book it was posted on
  const hit = r.lean === 'over' ? r.res > r.line : r.res < r.line;
  add('V52 · every fighter\'s FP lean, per posted line', v52Demoted(r.lean, r.role) ? 'demoted by v52' : 'kept', hit);
}

console.log(`\nboard events: ${board.length} · ai-lean events: ${ai.length} · FP lines graded: ${fpLines.length}`);
for (const t of tallies.keys()) print(t, t.includes('memory tag') ? 5 : 1);
