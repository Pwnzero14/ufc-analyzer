// 11-28 · checks the flipped picks in the card grading (services/card-recap.ts): the
// morning-after recap names the leans each flip rule flipped on the card under that rule,
// each graded on the rule's side at the line it was read at, marks the board picks a rule
// made, splits the board record into those and the rest, and says so on a board miss, so
// the lesson lands on the rule.
// Made-up numbers throughout. Run after `npm run build`:
//   node dev/test-recap-flips.mjs
import assert from 'node:assert/strict';
import { buildRecap, recapMarkdown, recapSig, boardSplitLine } from '../dist/services/card-recap.js';
import { ruleBoardLine } from '../dist/services/rule-board.js';

const DAY = 86_400_000;
const KEY = 'card|demo';
const EVENT = 'UFC Fight Night: Demo vs. Card';
const cardTs = Date.UTC(2026, 10, 22);
const keyOf = (e) => { const m = String(e || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)/i); return m ? [m[1], m[2]].map(x => x.trim().split(/\s+/).pop().toLowerCase()).sort().join('|') : String(e || '').toLowerCase(); };
assert.equal(keyOf(EVENT), KEY);

const row = (fighter, propType, result) => ({ event: EVENT, fighter, propType, line: 1, result, date: '2026-11-22' });
const archive = [
  row('A One', 'SS', 40), row('B Two', 'TD', 0), row('C Three', 'TD', 0), row('D Four', 'Fantasy', 92),
  row('E Five', 'SS_R1', 12), row('F Six', 'TD', 1), row('G Seven', 'FightTime', 5),
];
// The newest pre-card snapshot has the read for a fighter and stat; an older one counts
// only for a fighter and stat the newer ones don't have.
const leanSnaps = [
  { event: EVENT, capturedAt: '2026-11-20T20:00:00.000Z', picks: [
    { fighter: 'A One', leans: { ss: { lean: 'under', conf: 55, line: 29.5, platform: 'prizepicks', rule: 'demo-x' } } },
    { fighter: 'C Three', leans: { td: { lean: 'under', conf: 60, line: 0.5, platform: 'underdog', rule: 'demo-td' } } },
    { fighter: 'E Five', leans: { ss_r1: { lean: 'over', conf: 58, line: 8.5, platform: 'underdog', rule: 'demo-r1' } } },
    { fighter: 'F Six', leans: { td: { lean: 'under', conf: 60, line: 0.5, platform: 'underdog', rule: 'demo-td' } } },
  ] },
  { event: EVENT, capturedAt: '2026-11-21T20:00:00.000Z', picks: [
    { fighter: 'A One', opponent: 'B Two', leans: { ss: { lean: 'over', conf: 62, line: 30.5, platform: 'prizepicks', rule: 'demo-ss' } } },
    { fighter: 'B Two', opponent: 'A One', leans: { td: { lean: 'under', conf: 60, line: 1.5, platform: 'underdog', rule: 'demo-td' } } },
    { fighter: 'C Three', leans: { td: { lean: 'none', conf: 40, line: 0.5, platform: 'underdog' } } },
    { fighter: 'D Four', leans: { fp: { lean: 'under', conf: 57, line: 80.5, platform: 'prizepicks', ruleShadow: 'demo-fp' } } },
    { fighter: 'G Seven', leans: { ft: { lean: 'under', conf: 70, line: 12.5, platform: 'underdog', rule: 'demo-ft' } } },
  ] },
  { event: 'UFC Fight Night: Other vs. Night', capturedAt: '2026-11-21T21:00:00.000Z', picks: [
    { fighter: 'A One', leans: { ss: { lean: 'under', conf: 60, line: 30.5, platform: 'prizepicks', rule: 'demo-ss' } } },
  ] },
];
const boardSnaps = [{ event: EVENT, date: '2026-11-21', picks: [
  { fighter: 'A One', opponent: 'B Two', source: 'ss', lean: 'over', line: 30.5, platform: 'prizepicks', displayedConfidence: 64 },
  { fighter: 'B Two', opponent: 'A One', source: 'td', lean: 'over', line: 1.5, platform: 'underdog', displayedConfidence: 58 },
  { fighter: 'D Four', source: 'fp', lean: 'under', line: 80.5, platform: 'prizepicks', displayedConfidence: 61 },
  { fighter: 'F Six', source: 'td', lean: 'under', line: 0.5, platform: 'underdog', displayedConfidence: 70 },
] }];

const rec = (o) => ({ cards: 5, recent: [], sw: { on: true, h: o.h, n: o.n, cards: 5, changedAt: null }, ...o });
const td = rec({ id: 'demo-td', version: 77, title: 'Demo TD overs → under', stat: 'td', side: 'under', promise: 64, status: 'fail', h: 7, n: 15,
  recent: [{ key: 'a|b', date: '2026-11-15', h: 6, n: 13 }, { key: KEY, date: '2026-11-22', h: 1, n: 2 }], base: { rate: 0.55, edge: -8, lines: 120, legs: 15 } });
const ss = rec({ id: 'demo-ss', version: 78, title: 'Demo SS unders → over', stat: 'ss', side: 'over', promise: 60, status: 'early', h: 3, n: 4, recent: [{ key: KEY, date: '2026-11-22', h: 1, n: 1 }] });
const off = rec({ id: 'demo-fp', version: 79, title: 'Demo FP unders → over', stat: 'fp', side: 'over', promise: 64, status: 'off', h: 9, n: 22,
  recent: [{ key: KEY, date: '2026-11-22', h: 1, n: 1 }], sw: { on: false, h: 9, n: 22, cards: 6, changedAt: '2026-11-09T05:00:00.000Z' } });
const list = [ss, td, off];

const recapOf = (rules, arch = archive, snaps = leanSnaps) => buildRecap({
  card: { event: EVENT, key: KEY, date: '2026-11-22', ts: cardTs, roster: ['A One', 'B Two', 'C Three', 'D Four', 'E Five', 'F Six', 'G Seven'] },
  archive: arch, keyOf, boardSnaps, leanSnaps: snaps, scout: {}, bd: {}, shadow: [], placed: {}, slips: {}, rules, now: cardTs + DAY,
});
const r = recapOf({ v: 1, at: cardTs + DAY, settled: 7, list });

// One read per fighter and stat, newest first; a rule's side is the lean, a switched-off
// rule's the other side; only the stats the rules flip; only this card.
const brief = (f) => `${f.fighter} ${f.stat} ${f.dir} ${f.line} ${f.book} ${f.result} ${f.rule}${f.shadow ? ' shadow' : ''}${f.by ? ` by ${f.by}` : ''}${f.board ? ' board' : ''}`;
assert.deepEqual(r.flipped.map(brief), [
  'A One ss over 30.5 PP hit demo-ss board',
  'B Two td under 1.5 UD hit demo-td',
  'D Four fp over 80.5 PP hit demo-fp shadow',
  'E Five ss_r1 over 8.5 UD hit demo-r1',
  'F Six td under 0.5 UD miss demo-td board',
], 'the newer read wins (A One, and C Three whose newer read has no lean); FT is not a flip stat; the other card stays out');

// The board pick a rule made carries the rule; one on the other side, or a switched-off
// rule's, does not.
const boardRule = Object.fromEntries(r.rows.board.map(b => [b.fighter, b.rule ?? null]));
assert.deepEqual(boardRule, { 'A One': 'demo-ss', 'B Two': null, 'D Four': null, 'F Six': 'demo-td' });
assert.ok(!('rule' in r.rows.board.find(b => b.fighter === 'B Two')), 'no rule key on a pick no rule made');

// A board miss a rule made says so first, with the rule's status and ⚠.
assert.deepEqual(r.misses.map(m => m.fighter), ['F Six', 'D Four', 'B Two'], 'surest first');
assert.equal(r.misses[0].said[0], 'flipped to this side by v77 Demo TD overs → under (`demo-td`), FAILING ⚠');
assert.ok(r.misses.slice(1).every(m => !m.said.some(s => s.startsWith('flipped'))));

// The Flip rules block: each rule's leans on this card under its line, a rule the count
// doesn't list on its own line, and the card's totals.
const md = recapMarkdown(r);
const L = md.split('\n');
const at = L.indexOf(`  - ${ruleBoardLine(td, KEY)}`);
assert.ok(at > 0, 'the rule line is there');
assert.deepEqual(L.slice(at, at + 3), [
  `  - ${ruleBoardLine(td, KEY)}`,
  '    - B Two TD UNDER 1.5 (UD): HIT, actual 0',
  '    - F Six TD UNDER 0.5 (UD): MISS, actual 1 · on the board',
]);
assert.deepEqual(L.slice(at + 3, at + 5), [
  `  - ${ruleBoardLine(off, KEY)}`,
  '    - D Four FP OVER 80.5 (PP): HIT, actual 92 · would have flipped it: switched off, so the lean stayed UNDER',
]);
assert.deepEqual(L.slice(at + 5, at + 10), [
  `  - ${ruleBoardLine(ss, KEY)}`,
  '    - A One SS OVER 30.5 (PP): HIT, actual 40 · on the board',
  '  - `demo-r1`, on this card:',
  '    - E Five R1 SS OVER 8.5 (UD): HIT, actual 12',
  '  - On this card 4 flipped leans went 3–1 (75%); the 2 on the board went 1–1 (50%); switched-off rules would have flipped 1 more, and their side went 1–0 (100%). Each is listed under its rule, graded on the rule\'s side at the line it was read at.',
]);
assert.ok(L.includes('  - flipped to this side by v77 Demo TD overs → under (`demo-td`), FAILING ⚠'), 'under the biggest miss');
assert.ok(L.includes('- F Six TD UNDER 0.5 (UD): MISS, actual 1 · 70% · flipped by `demo-td`'), 'in the board list');
assert.ok(L.includes('- B Two TD OVER 1.5 (UD): MISS, actual 0 · 58%'));

// The board record split into the picks a rule made and the rest, under the board line:
// each rule's share by count, then by name; a pick not graded yet counts in the total only.
const bAt = L.findIndex(x => x.startsWith('- Best Picks board (last saved): '));
assert.equal(L[bAt], '- Best Picks board (last saved): 1–3 (25%) · SS 1–0 · TD 0–2 · FP 0–1');
assert.equal(L[bAt + 1], '  - Picks a flip rule made: 1–1 (50%) · `demo-ss` 1–0 · `demo-td` 0–1. The rest of the board: 0–2 (0%).');
const noSix = recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 6, list }, archive.filter(x => x.fighter !== 'F Six'))).split('\n');
assert.ok(noSix.includes('  - Picks a flip rule made: 1–0 (100%), 1 not graded · `demo-ss` 1–0. The rest of the board: 0–2 (0%).'));
assert.ok(recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 7, list }, archive, [])).split('\n').includes('  - No pick on the board was a flip rule\'s call.'));
assert.equal(boardSplitLine({ ...r, flipped: undefined }), null, 'a recap from before the board marked them: no line');
assert.equal(boardSplitLine({ ...r, rows: { ...r.rows, board: [] } }), null, 'no board: no line');

// A rule the laptop's count has no settled leg for yet still gets its leans.
const waiting = { ...ss, status: 'wait', h: 0, n: 0, cards: 0, recent: [], sw: { on: true, h: 0, n: 0, cards: 0, changedAt: null } };
const wl = recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 7, list: [waiting, td, off] })).split('\n');
const wi = wl.indexOf('  - v78 Demo SS unders → over (`demo-ss`), WAITING, on this card:');
assert.ok(wi > 0 && wl[wi + 1] === '    - A One SS OVER 30.5 (PP): HIT, actual 40 · on the board');
assert.ok(wl.indexOf('  - Waiting for a first settled leg: v78 Demo SS unders → over (`demo-ss`)') < wi);

// With no saved rule list, the leans still show, grouped by rule.
const bare = recapOf(undefined);
const bl = recapMarkdown(bare).split('\n');
const bi = bl.indexOf('- ⚑ Flip rules: the laptop saved no rule records with this recap, so here are only the leans each rule flipped on this card:');
assert.ok(bi > 0);
assert.deepEqual(bl.slice(bi + 1, bi + 4), ['  - `demo-ss`, on this card:', '    - A One SS OVER 30.5 (PP): HIT, actual 40 · on the board', '  - `demo-td`, on this card:']);
assert.equal(bare.misses[0].said[0], 'flipped to this side by `demo-td`');

// The totals line words one lean, and a card where no rule flipped a lean.
const one = recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 7, list }, archive, [leanSnaps[1]])).split('\n');
assert.ok(one.includes('  - On this card 2 flipped leans went 2–0 (100%); the one on the board went 1–0 (100%); switched-off rules would have flipped 1 more, and their side went 1–0 (100%). Each is listed under its rule, graded on the rule\'s side at the line it was read at.'));
const solo = { event: EVENT, capturedAt: '2026-11-21T22:00:00.000Z', picks: [{ fighter: 'F Six', leans: { td: { lean: 'under', conf: 60, line: 0.5, platform: 'underdog', rule: 'demo-td' } } }] };
assert.ok(recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 7, list }, archive, [solo])).includes('  - On this card 1 flipped lean went 0–1 (0%); it was on the board. Each is listed'));
const shade = { ...solo, picks: [{ fighter: 'D Four', leans: { fp: { lean: 'under', conf: 57, line: 80.5, platform: 'prizepicks', ruleShadow: 'demo-fp' } } }] };
assert.ok(recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 7, list }, archive, [shade])).includes('  - On this card no rule flipped a lean; switched-off rules would have flipped 1 more, and their side went 1–0 (100%).'));
// No rule-tagged lean: nothing new in the block, and an empty list in the JSON.
const plain = recapOf({ v: 1, at: cardTs + DAY, settled: 7, list }, archive, []);
assert.deepEqual(plain.flipped, []);
assert.ok(!recapMarkdown(plain).includes('On this card'));
assert.ok(!recapMarkdown(recapOf(undefined, archive, [])).includes('Flip rules'), 'no list and no flips: no block, as before');

// One lean with both tags: a later rule (the FP style call) took it back from an earlier
// rule's flip and kept that rule as the shadow. Each counts for its own rule, as on the
// Rule Scoreboard, and the shadow says which rule had the last word.
const both = { event: EVENT, capturedAt: '2026-11-21T23:00:00.000Z', picks: [
  { fighter: 'H Eight', leans: { fp: { lean: 'over', conf: 66, line: 90.5, platform: 'underdog', rule: 'demo-style', ruleShadow: 'demo-fpu' } } },
] };
const hArch = [...archive, row('H Eight', 'Fantasy', 80)];
const hBoard = [{ event: EVENT, date: '2026-11-21', picks: [{ fighter: 'H Eight', source: 'fp', lean: 'over', line: 90.5, platform: 'underdog', displayedConfidence: 66 }] }];
const hr = buildRecap({
  card: { event: EVENT, key: KEY, date: '2026-11-22', ts: cardTs, roster: ['H Eight'] },
  archive: hArch, keyOf, boardSnaps: hBoard, leanSnaps: [both], scout: {}, bd: {}, shadow: [], placed: {}, slips: {}, rules: { v: 1, at: cardTs + DAY, settled: 8, list }, now: cardTs + DAY,
});
assert.deepEqual(hr.flipped.map(brief), ['H Eight fp over 90.5 UD miss demo-style board', 'H Eight fp under 90.5 UD hit demo-fpu shadow by demo-style']);
assert.equal(hr.rows.board[0].rule, 'demo-style', 'the board pick is the rule with the last word');
const hl = recapMarkdown(hr).split('\n');
assert.ok(hl.includes('    - H Eight FP UNDER 90.5 (UD): HIT, actual 80 · `demo-style` had the last word, so the lean went OVER'));
assert.ok(hl.includes('    - H Eight FP OVER 90.5 (UD): MISS, actual 80 · on the board'));
assert.ok(hl.includes('  - On this card 1 flipped lean went 0–1 (0%); it was on the board; on 1 more, a rule\'s side was not taken (switched off, or another rule had the last word), and that side went 1–0 (100%). Each is listed under its rule, graded on the rule\'s side at the line it was read at.'));
// A shadow that repeats the lean's own rule is that rule once.
const same = { ...both, picks: [{ fighter: 'H Eight', leans: { fp: { lean: 'over', conf: 66, line: 90.5, platform: 'underdog', rule: 'demo-style', ruleShadow: 'demo-style' } } }] };
assert.deepEqual(buildRecap({ card: { event: EVENT, key: KEY, date: '2026-11-22', ts: cardTs, roster: ['H Eight'] }, archive: hArch, keyOf, boardSnaps: [], leanSnaps: [same], scout: {}, bd: {}, shadow: [], placed: {}, slips: {}, now: cardTs + DAY }).flipped.map(brief), ['H Eight fp over 90.5 UD miss demo-style']);

// A result landing on a flipped lean rewrites the recap.
const sig = recapSig(r);
assert.equal(recapSig(recapOf({ v: 1, at: cardTs + 2 * DAY, settled: 7, list })), sig, 'the same card twice keeps the file');
const later = archive.map(x => (x.fighter === 'E Five' ? { ...x, result: 2 } : x));
assert.notEqual(recapSig(recapOf({ v: 1, at: cardTs + DAY, settled: 7, list }, later)), sig, 'a flipped lean graded again rewrites it');

console.log('✓ recap-flips: each rule\'s flipped leans on the card under its line, the board picks a rule made, the board split into those and the rest, and the board miss it made');
