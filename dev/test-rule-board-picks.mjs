// 11-29 · checks each flip rule's picks on the board (services/rule-board.ts), the
// Rule Scoreboard's ON THE BOARD row: on each card's last saved board, the picks whose
// lean a rule flipped to the side the board showed (the newest pre-card read of that
// fighter and stat carries the rule), graded at the board's line, and the board's other
// picks on the cards where it made one. The morning-after recap marks its board rows
// with the same test, so the counts match the brain's season table.
// Made-up numbers throughout. Run after `npm run build`:
//   node dev/test-rule-board-picks.mjs
import assert from 'node:assert/strict';
import { ruleMadeKeys, ruleBoardPicks, RULE_FLIP_STATS } from '../dist/services/rule-board.js';
import { buildRecap } from '../dist/services/card-recap.js';

const keyOf = (e) => { const m = String(e || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)/i); return m ? [m[1], m[2]].map(x => x.trim().split(/\s+/).pop().toLowerCase()).sort().join('|') : ''; };
const A = 'UFC Fight Night: Alpha vs. Card', B = 'UFC Fight Night: Beta vs. Night';
assert.deepEqual([...RULE_FLIP_STATS].sort(), ['fp', 'ss', 'ss_r1', 'td']);

// Card A's reads, newest first: the newer save decides a fighter and stat; an older one
// counts only for what the newer ones don't have.
const leanA = [
  { event: A, capturedAt: '2026-11-20T20:00:00.000Z', picks: [
    { fighter: 'One Fighter', leans: { td: { lean: 'under', line: 0.5, rule: 'demo-td' } } },        // newer read below wins
    { fighter: 'Five Fighter', leans: { ss: { lean: 'under', line: 40.5, rule: 'demo-ss' } } },     // only read: counts
  ] },
  { event: A, capturedAt: '2026-11-21T20:00:00.000Z', picks: [
    { fighter: 'One Fighter', leans: { td: { lean: 'under', line: 1.5, rule: 'demo-td' } } },       // the board shows it
    { fighter: 'Two Fighter', leans: { td: { lean: 'under', line: 0.5, rule: 'demo-td' } } },       // the board shows the over
    { fighter: 'Three Fighter', leans: { fp: { lean: 'none', line: 80.5 } } },                       // claims fp: no rule
    { fighter: 'Four Fighter', leans: { ft: { lean: 'under', line: 12.5, rule: 'demo-ft' } } },     // no rule flips FT
    { fighter: 'Six Fighter', leans: { fp: { lean: 'over', line: 90.5, rule: 'demo-fp', ruleShadow: 'demo-old' } } },
  ] },
];
leanA.push({ event: A, capturedAt: '2026-11-19T20:00:00.000Z', picks: [{ fighter: 'Three Fighter', leans: { fp: { lean: 'over', line: 80.5, rule: 'demo-fp' } } }] });
assert.deepEqual(Object.fromEntries(ruleMadeKeys(leanA)), {
  'one fighter|td|under': 'demo-td', 'two fighter|td|under': 'demo-td', 'five fighter|ss|under': 'demo-ss', 'six fighter|fp|over': 'demo-fp',
}, 'newest read per fighter and stat (names folded as the recap folds them), flip stats only, only while it carries the rule');

// The board: the newest save of each card; the older one is ignored.
const boardA = [
  { event: A, date: '2026-11-20', picks: [{ fighter: 'Two Fighter', source: 'td', lean: 'under', line: 0.5, platform: 'underdog' }] },
  { event: A, date: '2026-11-21', picks: [
    { fighter: 'One Fighter', source: 'td', lean: 'under', line: 1.5, platform: 'underdog' },   // demo-td, hit
    { fighter: 'Two Fighter', source: 'td', lean: 'over', line: 0.5, platform: 'underdog' },    // the other side: rest, miss
    { fighter: 'Three Fighter', source: 'fp', lean: 'over', line: 80.5, platform: 'pick6' },    // older read's rule doesn't count: rest, hit
    { fighter: 'Four Fighter', source: 'ft', lean: 'under', line: 12.5, platform: 'underdog' }, // rest, hit
    { fighter: 'Five Fighter', source: 'ss', lean: 'under', line: 40.5, platform: 'prizepicks' }, // demo-ss, miss
    { fighter: 'Six Fighter', source: 'fp', lean: 'over', line: 90.5, platform: 'underdog' },   // demo-fp, not settled
    { fighter: 'Seven Fighter', source: 'ss', lean: 'none', line: 30.5, platform: 'underdog' },  // no side
  ] },
];
// Card B: one rule pick and one other pick; card C has a board but no rule reads.
const leanB = [{ event: B, capturedAt: '2026-11-28T20:00:00.000Z', picks: [{ fighter: 'Eight Fighter', leans: { td: { lean: 'under', line: 0.5, rule: 'demo-td' } } }] }];
const boardB = [{ event: B, date: '2026-11-28', picks: [
  { fighter: 'Eight Fighter', source: 'td', lean: 'under', line: 0.5, platform: 'pick6' },  // demo-td, miss
  { fighter: 'Nine Fighter', source: 'ss', lean: 'over', line: 50.5, platform: 'pick6' },   // rest, hit
] }];
const boardC = [{ event: 'UFC: Gamma vs. Quiet', date: '2026-11-14', picks: [{ fighter: 'Ten Fighter', source: 'ss', lean: 'over', line: 20.5, platform: 'pick6' }] }];
const results = { 'One Fighter|td': 1, 'Two Fighter|td': 0, 'Three Fighter|fp': 85, 'Four Fighter|ft': 5, 'Five Fighter|ss': 52, 'Eight Fighter|td': 2, 'Nine Fighter|ss': 60, 'Ten Fighter|ss': 30 };
const seen = [];
const grade = (ek, fighter, stat, platform, side, line) => {
  seen.push(`${ek} ${fighter} ${stat} ${platform} ${side} ${line}`);
  const r = results[`${fighter}|${stat}`];
  if (r == null || r === line) return null;
  return side === 'over' ? r > line : r < line;
};
const got = ruleBoardPicks([...boardA, ...boardB, ...boardC], [...leanA, ...leanB], keyOf, grade);
assert.deepEqual(Object.fromEntries(got), {
  'demo-td': { h: 1, n: 2, cards: 2, rest: { h: 3, n: 4 } },   // A: One hit, rest 2 of 3; B: Eight miss, rest 1 of 1
  'demo-ss': { h: 0, n: 1, cards: 1, rest: { h: 2, n: 3 } },   // A only
});
assert.ok(!seen.some(s => s.includes('Ten Fighter')), 'a card with no rule read is skipped');
assert.ok(!seen.some(s => s.includes('Seven Fighter')), 'a pick with no side is skipped');
assert.ok(seen.includes('alpha|card One Fighter td underdog under 1.5'), 'graded at the board\'s line and book');
assert.equal(ruleBoardPicks([], leanA, keyOf, grade).size, 0, 'no board, nothing');
assert.equal(ruleBoardPicks(boardA, [], keyOf, grade).size, 0, 'no reads, nothing');
assert.equal(ruleBoardPicks('junk', null, keyOf, grade).size, 0);

// The recap marks the same picks on card A's board.
const recap = buildRecap({
  card: { event: A, key: 'alpha|card', date: '2026-11-22', ts: Date.UTC(2026, 10, 22), roster: ['One Fighter', 'Two Fighter', 'Three Fighter', 'Four Fighter', 'Five Fighter', 'Six Fighter'] },
  archive: [{ event: A, fighter: 'One Fighter', propType: 'TD', line: 1, result: 1, date: '2026-11-22' }], keyOf,
  boardSnaps: boardA, leanSnaps: leanA, scout: {}, bd: {}, shadow: [], placed: {}, slips: {}, now: Date.UTC(2026, 10, 23),
});
assert.deepEqual(recap.rows.board.filter(r => r.rule).map(r => `${r.fighter} ${r.stat} ${r.dir} ${r.rule}`), ['One Fighter td under demo-td', 'Five Fighter ss under demo-ss', 'Six Fighter fp over demo-fp']);

console.log('✓ rule-board-picks: each rule\'s board picks on each card\'s last board, graded at the board\'s line, beside the rest of the board on those cards, the same picks the recap marks');
