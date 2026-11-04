// 690 (G2) — MODEL GATE. READ-ONLY.
//
// Grades an old and a new set of leans on the same settled cards and says PASS, FAIL or
// THIN (services/model-gate.ts has the rules). Any MODEL_VERSION bump should run it and
// paste the --md block into its PR.
//
//   npm run build            (once: this reads the compiled services in dist/)
//   node dev/fetch-snapshot.mjs
//   npm run gate -- [backup.json] [--old 79] [--new 80] [--cards 8] [--md] [--flips]
//   npm run gate -- [backup.json] --old-file live.json --new-file candidate.json
//
// Two ways to feed it:
//   versions  Each version's last pre-card lean snapshot (ai_lean_snapshots_v1, every stat
//             lean the snapshot kept) on each card. Defaults: --new is the newest version
//             the snapshots carry, --old the one before it. Only cards where both versions
//             left a snapshot count, which is what happens when a bump lands mid card week.
//   files     Two JSON lists of leans, for a candidate tested off the app (a flip rule
//             applied to saved leans, a refit ...): [{ event, fighter, opponent?, stat,
//             dir: 'over'|'under', line, book? }]. Build the old file from the same leans
//             the candidate started from so the two differ only by the change.
// Grading is the recap's (recapGrade over prop_archive_v1), so a leg grades here exactly
// as it does in the card recap. Reads the newest /mnt/project-files/backups or
// ~/Downloads backup unless a path is given.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.TZ = process.env.RECAP_TZ || 'America/New_York';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const need = ['card-recap.js', 'snap-cutoff.js', 'card-week.js', 'model-gate.js'].map(f => path.join(root, 'dist', 'services', f));
const missing = need.filter(f => !fs.existsSync(f));
if (missing.length) { console.error(`✗ Run npm run build first (missing ${missing.map(f => path.relative(root, f)).join(', ')}).`); process.exit(1); }
const [{ recapGrade }, { preCardSnaps, archiveCardDays }, { cardWeekKey }, { modelGate, gateMarkdown }] = await Promise.all(need.map(f => import(pathToFileURL(f).href)));

const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const newest = () => {
  for (const dir of ['/mnt/project-files/backups', path.join(os.homedir(), 'Downloads')]) {
    try {
      const f = fs.readdirSync(dir).filter(x => /^ufc-storage-backup-.*\.json$/i.test(x)).sort().pop();
      if (f) return path.join(dir, f);
    } catch { /* not there */ }
  }
  return null;
};
const file = argv.find(a => a.endsWith('.json') && !['--old-file', '--new-file'].includes(argv[argv.indexOf(a) - 1])) || newest();
if (!file) { console.error('✗ No backup given and none found (run node dev/fetch-snapshot.mjs).'); process.exit(1); }
const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
const storage = payload?.storage ?? payload;
const get = k => { const v = storage[k]; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } };
const archive = get('prop_archive_v1') || [];
const days = archiveCardDays(archive, cardWeekKey);
const CARDS = Number(opt('--cards')) || 8;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[.'’-]/g, ' ').replace(/\s+/g, ' ').trim();
const cardTs = (key, fallback) => { const d = days.get(key); const t = d ? Date.parse(`${d}T20:00:00`) : NaN; return Number.isFinite(t) ? t : (fallback || 0); };

/** Grade plain leans of one card into gate rows. */
function gradeCard(key, event, leans) {
  const roster = [...new Set(leans.flatMap(l => [l.fighter, l.opponent]).filter(Boolean))];
  const ts = cardTs(key);
  const rows = leans.map(l => ({ fighter: l.fighter || null, opponent: l.opponent || null, stat: l.stat, dir: l.dir, line: Number(l.line), book: l.book || null, result: undefined, actual: null }));
  const graded = recapGrade({ event, key, date: days.get(key) || '', ts, roster }, rows, archive, cardWeekKey);
  return graded.filter(r => r.result === 'hit' || r.result === 'miss')
    .map(r => ({ card: key, ts, stat: r.stat, fighter: r.stat === 'ft' ? norm([r.fighter, r.opponent].sort().join('|')) : norm(r.fighter), line: r.line, dir: r.dir, hit: r.result === 'hit' }));
}
const BOOK = p => { const s = String(p || ''); return /prize/i.test(s) ? 'PP' : /underdog/i.test(s) ? 'UD' : /pick6/i.test(s) ? 'P6' : /betr/i.test(s) ? 'BT' : /draft/i.test(s) ? 'DK' : s || null; };
/** Every stat lean a lean snapshot kept (per-stat `leans` when saved, else the headline). */
function snapLeans(s) {
  const out = [];
  for (const p of s.picks || []) {
    const per = p.leans && typeof p.leans === 'object' ? Object.entries(p.leans) : [[p.source, { lean: p.lean, line: p.activeLine, platform: p.activePlatform }]];
    for (const [stat, l] of per) {
      if (!l || (l.lean !== 'over' && l.lean !== 'under') || !Number.isFinite(Number(l.line))) continue;
      out.push({ fighter: p.fighter, opponent: p.opponent, stat, dir: l.lean, line: Number(l.line), book: BOOK(l.platform) });
    }
  }
  return out;
}

let oldRows = [], newRows = [], oldLabel, newLabel;
const oldFile = opt('--old-file'), newFile = opt('--new-file');
if (oldFile || newFile) {
  if (!oldFile || !newFile) { console.error('✗ Give both --old-file and --new-file.'); process.exit(1); }
  const load = f => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(j) ? j : j.leans || []; };
  const byCard = list => { const m = new Map(); for (const l of list) { const k = cardWeekKey(String(l.event || '')); if (!k) continue; if (!m.has(k)) m.set(k, { event: l.event, leans: [] }); m.get(k).leans.push(l); } return m; };
  const O = byCard(load(oldFile)), N = byCard(load(newFile));
  const keys = [...O.keys()].filter(k => N.has(k)).sort((a, b) => cardTs(b) - cardTs(a)).slice(0, CARDS);
  for (const k of keys) { oldRows.push(...gradeCard(k, O.get(k).event, O.get(k).leans)); newRows.push(...gradeCard(k, N.get(k).event, N.get(k).leans)); }
  oldLabel = path.basename(oldFile, '.json'); newLabel = path.basename(newFile, '.json');
} else {
  const snaps = preCardSnaps(get('ai_lean_snapshots_v1'), cardWeekKey, days);
  const vOf = s => Number(s.modelVersion ?? s.picks?.[0]?.modelVersion);
  const versions = [...new Set(snaps.map(vOf).filter(Number.isFinite))].sort((a, b) => a - b);
  const vNew = Number(opt('--new')) || versions[versions.length - 1];
  const vOld = Number(opt('--old')) || versions.filter(v => v < vNew).pop();
  if (!Number.isFinite(vNew) || !Number.isFinite(vOld)) { console.error(`✗ Need two versions in the lean snapshots (found ${versions.join(', ') || 'none'}).`); process.exit(1); }
  const lastOf = v => { const m = new Map(); for (const s of snaps) { if (vOf(s) !== v) continue; const k = cardWeekKey(String(s.event || '')); const at = Date.parse(s.capturedAt || '') || 0; if (k && (!m.has(k) || at > m.get(k).at)) m.set(k, { at, s }); } return m; };
  const O = lastOf(vOld), N = lastOf(vNew);
  const keys = [...O.keys()].filter(k => N.has(k)).sort((a, b) => cardTs(b) - cardTs(a)).slice(0, CARDS);
  for (const k of keys) { oldRows.push(...gradeCard(k, O.get(k).s.event, snapLeans(O.get(k).s))); newRows.push(...gradeCard(k, N.get(k).s.event, snapLeans(N.get(k).s))); }
  oldLabel = `v${vOld}`; newLabel = `v${vNew}`;
  if (!keys.length) {
    const has = v => [...lastOf(v).keys()].join(', ') || 'none';
    console.log(`THIN: v${vOld} and v${vNew} never left a pre-card snapshot on the same card (v${vOld}: ${has(vOld)}; v${vNew}: ${has(vNew)}).`);
    console.log('Build the candidate\'s leans as files and rerun with --old-file / --new-file, or rerun after a card where both versions saved leans.');
    process.exit(0);
  }
}

const r = modelGate(oldRows, newRows);
if (argv.includes('--md')) { console.log(gateMarkdown(r, oldLabel, newLabel)); process.exit(r.verdict === 'FAIL' ? 2 : 0); }
const pct = t => (t[1] ? `${t[0]}/${t[1]} ${String(Math.round((t[0] / t[1]) * 100)).padStart(3)}%` : '—');
console.log(`MODEL GATE  ${newLabel} vs ${oldLabel}  ·  ${r.cards} card${r.cards === 1 ? '' : 's'}  ·  ${path.basename(file)}`);
console.log(`  ${r.verdict}: ${r.reasons.join('; ')}`);
console.log(`  every leg      ${oldLabel.padEnd(10)} ${pct(r.old).padEnd(14)} ${newLabel.padEnd(10)} ${pct(r.neu)}`);
for (const c of r.cells) console.log(`  ${(c.stat.toUpperCase() + ' ' + c.dir).padEnd(14)} ${''.padEnd(10)} ${pct(c.old).padEnd(14)} ${''.padEnd(10)} ${pct(c.neu)}${r.drops.includes(c) ? '   ✗ dropped' : ''}`);
const s = x => (x.n ? `${x.newWon}-${x.oldWon} of ${x.n}` : 'none');
console.log(`  legs both held ${r.shared} · opposite sides (new-old) ${s(r.split)} · older half ${s(r.halves[0])} · newer half ${s(r.halves[1])}`);
if (argv.includes('--flips')) for (const f of r.flips) console.log(`    ${f.newHit ? '✓' : '✗'} ${f.card} ${f.stat.toUpperCase()} ${f.fighter} ${f.line}: ${f.old} → ${f.neu}`);
process.exit(r.verdict === 'FAIL' ? 2 : 0);
