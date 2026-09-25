// READ-ONLY. Reads the newest ~/Downloads/ufc-storage-backup-*.json (or the path given
// as argv[2]), writes nothing.
//
// Stat-lean diagnosis (SS / R1 SS / TD / FT). Same grader and snapshot collapse as
// fp_board_diag.js: board picks and every fighter's ai-lean, sliced by confidence, line
// band, book, moneyline role and memory tags, plus the plain market over-rate per stat.
//
//   node dev/stat_board_diag.js [backup.json]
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

// ── STAT leans (SS / R1 SS / TD / FT): board + every fighter's lean + market ──
const STATS = ['ss', 'ss_r1', 'td', 'ft'];
const statBand = (src, l) => {
  if (src === 'ss') return l < 20 ? '<20' : l < 40 ? '20-39' : l < 60 ? '40-59' : '60+';
  if (src === 'ss_r1') return l < 8 ? '<8' : l < 15 ? '8-14' : '15+';
  if (src === 'td') return l < 1 ? '0.5' : l < 2 ? '1.5' : '2.5+';
  if (src === 'ft') return l < 7.5 ? '<7.5' : l < 12.5 ? '7.5-12.4' : '12.5+';
  return '?';
};
const board = collapse(asList(s.best_picks_snapshots_v1));
for (const { ek, picks } of board) {
  for (const p of picks) {
    const src = p.source || 'fp';
    if (!STATS.includes(src)) continue;
    const plat = String(p.platform || '').toLowerCase().split(/\s+/)[0].replace(/^dk$/, 'draftkings_sportsbook');
    const line = p.line == null ? NaN : Number(p.line);
    const g = grade(ek, p.fighter, src, plat, p.lean, line);
    if (!g) continue;
    const k = `${src} ${p.lean}`;
    add('BOARD stat · raw conf', `${k} ${confB(p.confidence)}`, g.hit);
    add('BOARD stat · line band', `${k} ${statBand(src, line)}`, g.hit);
    add('BOARD stat · book', `${k} ${plat}`, g.hit);
    add('BOARD stat · moneyline', `${k} ${tagOf(p.memoryTags, 'moneyline')}`, g.hit);
    add('BOARD stat · model version', `${k} ${Number(p.modelVersion) >= 37 ? 'v37+' : 'pre-v37'}`, g.hit);
    for (const t of p.memoryTags || []) add('BOARD stat · memory tag', `${k} ${t}`, g.hit);
    const m = p.lean === 'over' ? g.res - line : line - g.res;
    add('BOARD stat · margin vs line', `${k} ${m > 0 ? 'won' : m > -3 ? 'lost by <3' : 'lost by 3+'}`, g.hit);
  }
}
const ai = collapse(asList(s.ai_lean_snapshots_v1));
const statLines = [];
for (const { ek, picks } of ai) {
  for (const p of picks) {
    const src = p.source || 'fp';
    const role = tagOf(p.memoryTags, 'moneyline');
    if (STATS.includes(src)) {
      const plat = String(p.activePlatform || '').toLowerCase();
      const line = p.activeLine == null ? NaN : Number(p.activeLine);
      const g = grade(ek, p.fighter, src, plat, p.lean, line);
      if (g) {
        const k = `${src} ${p.lean}`;
        add('AI-LEAN stat · raw conf', `${k} ${confB(p.confidence)}`, g.hit);
        add('AI-LEAN stat · line band', `${k} ${statBand(src, line)}`, g.hit);
        add('AI-LEAN stat · moneyline', `${k} ${role}`, g.hit);
        const sc = Math.abs(Number(p.score));
        if (Number.isFinite(sc)) add('AI-LEAN stat · |score|', `${k} ${sc >= 3 ? '3+' : sc >= 1.5 ? '1.5-3' : '<1.5'}`, g.hit);
        for (const t of p.memoryTags || []) add('AI-LEAN stat · memory tag', `${k} ${t}`, g.hit);
      }
    }
    // every posted stat line, whatever the lean's source (market baseline)
    for (const book of ['pick6', 'underdog', 'prizepicks', 'betr', 'draftkings_sportsbook']) {
      for (const st of ['ss', 'td', 'ft']) {
        const l = Number(p.lines?.[book]?.[st]);
        if (!Number.isFinite(l) || l <= 0) continue;
        const res = resultFor(ek, p.fighter, st, book, l);
        if (res == null || res === l) continue;
        statLines.push({ ek, fighter: norm(p.fighter), st, book, line: l, res, role, lean: src === st ? p.lean : null });
      }
    }
  }
}
// one observation per fighter/stat/event for the market tables (books post near-identical lines)
const seen = new Set();
for (const r of statLines) {
  const over = r.res > r.line;
  add('MARKET stat · OVER rate by book', `${r.st} ${r.book}`, over);
  const key = `${r.ek}|${r.fighter}|${r.st}`;
  if (seen.has(key)) continue;
  seen.add(key);
  add('MARKET stat · OVER rate by line band', `${r.st} ${statBand(r.st, r.line)}`, over);
  add('MARKET stat · OVER rate by moneyline role', `${r.st} ${r.role}`, over);
}
// ── MODEL v53 check: SS OVER on a heavy underdog, by chronological event half ──
const evOrder = ai.map(b => ({ ek: b.ek, t: String(b.snap.date || b.snap.capturedAt || '') })).sort((a, b) => a.t.localeCompare(b.t)).map(x => x.ek);
const halfOf = ek => (evOrder.indexOf(ek) < Math.ceil(evOrder.length / 2) ? '1st half' : '2nd half');
for (const { ek, picks } of ai) for (const p of picks) {
  if ((p.source || 'fp') !== 'ss' || p.lean !== 'over') continue;
  const g = grade(ek, p.fighter, 'ss', String(p.activePlatform || '').toLowerCase(), 'over', p.activeLine == null ? NaN : Number(p.activeLine));
  if (!g) continue;
  const dog = tagOf(p.memoryTags, 'moneyline') === 'heavy_underdog';
  add('V53 · every fighter\'s SS OVER lean by event half', `${halfOf(ek)} ${dog ? 'heavy dog (demoted)' : 'other roles'}`, g.hit);
}
// ── MODEL v54 check: FT UNDER with / without a heavy favourite, by event half ──
const heavyFight = role => role === 'heavy_favorite' || role === 'heavy_underdog';
for (const { ek, picks } of ai) for (const p of picks) {
  if ((p.source || 'fp') !== 'ft') continue;
  const g = grade(ek, p.fighter, 'ft', String(p.activePlatform || '').toLowerCase(), p.lean, p.activeLine == null ? NaN : Number(p.activeLine));
  if (!g) continue;
  const role = tagOf(p.memoryTags, 'moneyline');
  if (role === '?') continue;
  add('V54 · every fighter\'s FT lean by event half', `${halfOf(ek)} ${p.lean} ${heavyFight(role) ? 'heavy-fav fight' : 'no heavy fav (under demoted)'}`, g.hit);
}
for (const { ek, picks } of board) for (const p of picks) {
  if ((p.source || 'fp') !== 'ft') continue;
  const plat = String(p.platform || '').toLowerCase().split(/\s+/)[0];
  const g = grade(ek, p.fighter, 'ft', plat, p.lean, p.line == null ? NaN : Number(p.line));
  if (!g) continue;
  const role = tagOf(p.memoryTags, 'moneyline');
  if (role === '?') continue;
  add('V54 · board FT picks by event half', `${halfOf(ek)} ${p.lean} ${heavyFight(role) ? 'heavy-fav fight' : 'no heavy fav'}`, g.hit);
}
const ftSeen = new Set();
for (const r of statLines) {
  if (r.st !== 'ft' || r.role === '?') continue;
  const k = r.ek + '|' + r.fighter; if (ftSeen.has(k)) continue; ftSeen.add(k);
  add('V54 · posted FT line went UNDER, by event half', `${halfOf(r.ek)} ${heavyFight(r.role) ? 'heavy-fav fight' : 'no heavy fav'}`, r.res < r.line);
}
// ── Candidate log (snapshots from the candidate-log change onward): every option the
// board weighed, graded. Compares winners with runners-up and shown with not-shown.
for (const { ek, snap } of board) {
  for (const c of snap.candidates || []) {
    const g = grade(ek, c.fighter, c.source, String(c.book || '').toLowerCase(), c.lean, c.line == null ? NaN : Number(c.line));
    if (!g) continue;
    add('CANDLOG · by source, winner vs runner-up', `${c.source} ${c.lean} ${c.rank === 0 ? 'winner' : 'runner-up'}`, g.hit);
    add('CANDLOG · shown on board vs not', `${c.source} ${c.lean} ${c.shown ? 'shown' : 'not shown'}`, g.hit);
    add('CANDLOG · raw conf', `${c.source} ${c.lean} ${confB(c.confidence)}`, g.hit);
  }
}

// ── Candidate tag cells (small n on the board), board + every fighter's lean, by half ──
const CANDS = [['fp', 'under', 'career:chaos_brawler'], ['fp', 'over', 'market:cluster'], ['ss', 'under', 'market:cluster'], ['ss', 'over', 'form:down']];
const candRows = (label, snaps, lineF, platF) => {
  for (const { ek, picks } of snaps) for (const p of picks) {
    const src = p.source || 'fp';
    const plat = String(p[platF] || '').toLowerCase().split(/\s+/)[0];
    for (const [cs, cl, ct] of CANDS) {
      if (src !== cs || p.lean !== cl) continue;
      const g = grade(ek, p.fighter, src, plat, p.lean, p[lineF] == null ? NaN : Number(p[lineF]));
      if (!g) continue;
      const has = (p.memoryTags || []).includes(ct);
      add(`CAND · ${label} ${cs} ${cl} ${ct}`, `${halfOf(ek)} ${has ? 'tagged' : 'rest'}`, g.hit);
    }
  }
};
candRows('board', board, 'line', 'platform');
candRows('every lean', ai, 'activeLine', 'activePlatform');
for (const r of statLines) if (r.st === 'ss' && r.role === 'heavy_underdog') add('V53 · heavy-dog SS line went OVER, by event half', halfOf(r.ek), r.res > r.line);
console.log(`\nboard events: ${board.length} · ai-lean events: ${ai.length} · stat lines graded: ${statLines.length}`);
for (const t of tallies.keys()) print(t, t.includes('memory tag') ? 6 : 1);
