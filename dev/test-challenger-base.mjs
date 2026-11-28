// 11-27 · checks the Challengers' same-side base (services/challenger-base.ts): how simply
// taking a Challenger's side did on every posted line of the same stats and cards,
// weighted like its own legs.
// Run after `npm run build`:
//   node dev/test-challenger-base.mjs
import assert from 'node:assert/strict';
import { sideRecord, chalSideBase } from '../dist/services/challenger-base.js';

// A side's record over posted lines: pushes and lines with no result are left out.
const lines = [{ line: 30.5, result: 20 }, { line: 30.5, result: 41 }, { line: 12, result: 12 }, { line: 8.5, result: null }, { line: 4.5, result: 2 }];
assert.deepEqual(sideRecord(lines, 'under'), { h: 2, n: 3 });
assert.deepEqual(sideRecord(lines, 'over'), { h: 1, n: 3 });
assert.deepEqual(sideRecord([], 'under'), { h: 0, n: 0 });

// Two cards. Under rates: SS 50% and FT 25% on card A, SS 60% on card B. Over is the rest.
const rates = { 'A|ss|under': { h: 5, n: 10 }, 'A|ss|over': { h: 5, n: 10 }, 'A|ft|under': { h: 1, n: 4 }, 'A|ft|over': { h: 3, n: 4 }, 'B|ss|under': { h: 6, n: 10 }, 'B|ss|over': { h: 4, n: 10 } };
const rateOf = (card, stat, side) => rates[`${card}|${stat}|${side}`] || null;
const leg = (card, stat, side, hit) => ({ card, stat, side, hit });

// Weighted like its legs: 3 SS unders on A (50%), 1 FT under on A (25%), 4 SS unders on B (60%).
const legs = [leg('A', 'ss', 'under', true), leg('A', 'ss', 'under', false), leg('A', 'ss', 'under', false), leg('A', 'ft', 'under', false),
  leg('B', 'ss', 'under', true), leg('B', 'ss', 'under', true), leg('B', 'ss', 'under', false), leg('B', 'ss', 'under', false)];
const b = chalSideBase(legs, rateOf);
assert.equal(b.rate, (3 * 0.5 + 0.25 + 4 * 0.6) / 8, 'each leg counts its own card, stat and side');
assert.equal(Math.round(b.rate * 100), 52);
assert.equal(b.legs, 8);
assert.equal(b.hit, 3);
assert.equal(b.edge, 38 - 52, '3 of 8 (38%) against a 52% base');
assert.equal(b.lines, 24, 'each card and stat counted once: 10 + 4 + 10');
assert.equal(b.cards, 2);
assert.deepEqual(b.parts, [{ stat: 'ss', side: 'under', legs: 7 }, { stat: 'ft', side: 'under', legs: 1 }], 'most legs first');

// Both sides: an over and an under on the same card and stat read the same lines once.
const mixed = chalSideBase([leg('A', 'ss', 'over', true), leg('A', 'ss', 'under', true)], rateOf);
assert.equal(mixed.rate, 0.5);
assert.equal(mixed.lines, 10);
assert.equal(mixed.edge, 50);
assert.deepEqual(mixed.parts.map(x => x.side), ['over', 'under']);

// A leg with no posted line to compare is left out of both sides of the comparison.
const part = chalSideBase([leg('A', 'ss', 'under', true), leg('C', 'td', 'under', true), leg('A', 'ft', 'under', false)], rateOf);
assert.equal(part.legs, 2);
assert.equal(part.hit, 1);
assert.equal(part.edge, 50 - Math.round(((0.5 + 0.25) / 2) * 100));
assert.equal(chalSideBase([leg('C', 'td', 'under', true)], rateOf), null, 'nothing to compare');
assert.equal(chalSideBase([], rateOf), null);
assert.equal(chalSideBase([leg('A', 'ss', 'under', true)], () => ({ h: 0, n: 0 })), null, 'a card with no graded line');

console.log('✓ challenger-base: posted lines on one side, weighted like its legs, the edge and the parts');
