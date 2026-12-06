// 12-04 · checks the rule picks on today's board (services/rule-board.ts): every flip
// rule's board picks together against the rest of the board on the same cards
// (ruleBoardSplit's total, the way the brain's season table splits the board), the
// board records the laptop now saves in the rule list (each rule's `board`, the
// store's `boardAll`), and Best Picks' RULE PICKS strip (ruleBoardToday): how many of
// today's picks each rule made, with its board record so far.
// Made-up numbers throughout. Run after `npm run build`:
//   node dev/test-rule-picks-today.mjs
import assert from 'node:assert/strict';
import { ruleBoardSplit, ruleBoardPicks, ruleBoardStore, ruleBoardSame, ruleBoardToday } from '../dist/services/rule-board.js';

const keyOf = (e) => { const m = String(e || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)/i); return m ? [m[1], m[2]].map(x => x.trim().split(/\s+/).pop().toLowerCase()).sort().join('|') : ''; };
const A = 'UFC Fight Night: Alpha vs. Card', B = 'UFC Fight Night: Beta vs. Night', C = 'UFC: Gamma vs. Quiet';

// Card A: a rule pick that hits, one that misses, one not settled, and three others.
const leanA = [{ event: A, capturedAt: '2026-11-21T20:00:00.000Z', picks: [
  { fighter: 'One Fighter', leans: { td: { lean: 'under', line: 1.5, rule: 'demo-td' } } },
  { fighter: 'Five Fighter', leans: { ss: { lean: 'under', line: 40.5, rule: 'demo-ss' } } },
  { fighter: 'Six Fighter', leans: { fp: { lean: 'over', line: 90.5, rule: 'demo-fp' } } },
] }];
const boardA = [{ event: A, date: '2026-11-21', picks: [
  { fighter: 'One Fighter', source: 'td', lean: 'under', line: 1.5, platform: 'underdog' },    // demo-td, hit
  { fighter: 'Two Fighter', source: 'td', lean: 'over', line: 0.5, platform: 'underdog' },     // rest, miss
  { fighter: 'Three Fighter', source: 'fp', lean: 'over', line: 80.5, platform: 'pick6' },     // rest, hit
  { fighter: 'Four Fighter', source: 'ft', lean: 'under', line: 12.5, platform: 'underdog' },  // rest, hit
  { fighter: 'Five Fighter', source: 'ss', lean: 'under', line: 40.5, platform: 'prizepicks' }, // demo-ss, miss
  { fighter: 'Six Fighter', source: 'fp', lean: 'over', line: 90.5, platform: 'underdog' },    // demo-fp, not settled
] }];
// Card B: a rule pick that misses and one other pick that hits.
const leanB = [{ event: B, capturedAt: '2026-11-28T20:00:00.000Z', picks: [{ fighter: 'Eight Fighter', leans: { td: { lean: 'under', line: 0.5, rule: 'demo-td' } } }] }];
const boardB = [{ event: B, date: '2026-11-28', picks: [
  { fighter: 'Eight Fighter', source: 'td', lean: 'under', line: 0.5, platform: 'pick6' },
  { fighter: 'Nine Fighter', source: 'ss', lean: 'over', line: 50.5, platform: 'pick6' },
] }];
// Card C: a board, but no rule had a read there (before the rules), so it isn't counted.
const boardC = [{ event: C, date: '2026-11-14', picks: [{ fighter: 'Ten Fighter', source: 'ss', lean: 'over', line: 20.5, platform: 'pick6' }] }];
// Card D: rule reads but nothing settled yet (today's card): not counted either.
const D = 'UFC Fight Night: Delta vs. Today';
const leanD = [{ event: D, capturedAt: '2026-12-04T20:00:00.000Z', picks: [{ fighter: 'Eleven Fighter', leans: { td: { lean: 'under', line: 0.5, rule: 'demo-td' } } }] }];
const boardD = [{ event: D, date: '2026-12-04', picks: [{ fighter: 'Eleven Fighter', source: 'td', lean: 'under', line: 0.5, platform: 'pick6' }] }];
const results = { 'One Fighter|td': 1, 'Two Fighter|td': 0, 'Three Fighter|fp': 85, 'Four Fighter|ft': 5, 'Five Fighter|ss': 52, 'Eight Fighter|td': 2, 'Nine Fighter|ss': 60, 'Ten Fighter|ss': 30 };
const grade = (ek, fighter, stat, platform, side, line) => {
  const r = results[`${fighter}|${stat}`];
  if (r == null || r === line) return null;
  return side === 'over' ? r > line : r < line;
};
const boards = [...boardA, ...boardB, ...boardC, ...boardD], leans = [...leanA, ...leanB, ...leanD];
const split = ruleBoardSplit(boards, leans, keyOf, grade);
assert.deepEqual(split.total, { rule: { h: 1, n: 3 }, rest: { h: 3, n: 4 }, cards: 2 },
  'A: rules 1 of 2, rest 2 of 3; B: rules 0 of 1, rest 1 of 1; C has no rule read and D nothing settled');
assert.deepEqual(Object.fromEntries(split.rules), Object.fromEntries(ruleBoardPicks(boards, leans, keyOf, grade)), 'the per-rule part is the ON THE BOARD row');
assert.deepEqual(Object.fromEntries(split.rules), {
  'demo-td': { h: 1, n: 2, cards: 2, rest: { h: 3, n: 4 } },
  'demo-ss': { h: 0, n: 1, cards: 1, rest: { h: 2, n: 3 } },
});
assert.deepEqual(ruleBoardSplit('junk', null, keyOf, grade), { rules: new Map(), total: { rule: { h: 0, n: 0 }, rest: { h: 0, n: 0 }, cards: 0 } });

// The saved list keeps a rule's board record and the total; ones that don't read drop out.
const entry = (id, version, stat, status, extra = {}) => ({
  id, version, title: `Demo ${stat} rule`, stat, side: 'under', promise: 64, status, h: 6, n: 12, cards: 5,
  recent: [{ key: 'a|b', date: '2026-11-21', h: 1, n: 2 }], sw: { on: true, h: 6, n: 12, cards: 5, changedAt: null }, ...extra,
});
const td = entry('demo-td', 77, 'td', 'fail', { board: { h: 1, n: 2, cards: 2, rest: { h: 3, n: 4 } } });
const ss = entry('demo-ss', 78, 'ss', 'early', { h: 3, n: 6 });
const total = { rule: { h: 1, n: 3 }, rest: { h: 3, n: 4 }, cards: 2 };
const store = ruleBoardStore({ v: 1, at: 5, settled: 9, list: [td, ss,
  entry('bad-board', 79, 'fp', 'early', { board: { h: 3, n: 2, cards: 1, rest: { h: 0, n: 0 } } }),
  entry('bad-rest', 80, 'fp', 'early', { board: { h: 1, n: 2, cards: 1, rest: null } })], boardAll: total });
assert.deepEqual(store.list[0], td, 'a rule with a board record keeps it');
assert.ok(!('board' in store.list[1]), 'a rule with none has none');
assert.ok(store.list.slice(2).every(e => !('board' in e)), 'a board record that does not read drops out; the rule stays');
assert.deepEqual(store.boardAll, total);
assert.ok(!('boardAll' in ruleBoardStore({ v: 1, list: [], boardAll: { rule: { h: 2, n: 1 }, rest: { h: 0, n: 0 }, cards: 1 } })), 'a total that does not read drops out');
assert.ok(!('boardAll' in ruleBoardStore({ v: 1, list: [] })), 'an older save has none');
const sorted = (x) => Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x;
assert.equal(ruleBoardSame([sorted(total)], [total]), true, 'the same total in another key order is no change');
assert.equal(ruleBoardSame([total], [{ ...total, cards: 3 }]), false);
assert.equal(ruleBoardSame([null], [total]), false, 'a first count is a change');
assert.equal(ruleBoardSame([td], [{ ...td, board: { ...td.board, h: 2 } }]), false, 'a new board record is a change');

// Today's board: each pick's rule, or null for a pick no rule made.
assert.equal(ruleBoardToday([], store), null);
assert.equal(ruleBoardToday([null, undefined, null], store), null, 'no rule pick today, no strip');
const today = ruleBoardToday(['demo-ss', null, 'demo-td', 'demo-gone', null, 'demo-td'], store);
assert.deepEqual(today, {
  picks: 6, rulePicks: 4,
  cells: [
    { id: 'demo-td', label: 'v77 TD', picks: 2, status: 'fail', warn: true, board: { h: 1, n: 2, cards: 2, rest: { h: 3, n: 4 } } },
    { id: 'demo-gone', label: 'demo-gone', picks: 1, status: null, warn: false, board: null },
    { id: 'demo-ss', label: 'v78 SS', picks: 1, status: 'early', warn: false, board: null },
  ],
  total,
}, 'the most picks first, then by id; a rule the list lacks keeps its id; FAILING wears ⚠');
assert.equal(ruleBoardToday(['demo-td'], null).total, null, 'no saved list: the counts still show');
assert.equal(ruleBoardToday(['demo-td'], { list: [td] }).total, null, 'no total saved yet');

console.log('✓ rule-picks-today: every rule\'s board picks together against the rest of the board, the saved board records, and today\'s RULE PICKS strip');
