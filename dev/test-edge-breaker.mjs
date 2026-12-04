import assert from 'node:assert/strict';
import { EDGE_LINE_LIMIT, EDGE_TIME_LIMIT, strikeEdgeBreaker } from '../dist/analyzer/edge-breaker.js';
import { probOverVolume } from '../dist/analyzer/prob-engine.js';

const pace = { perMin: 5, cv: 0.15, n: 5 };
const length = { maxMin: 15, source: 'history', pts: [{ t: 11.5, p: 1, dec: false }] };
const over = strikeEdgeBreaker(length, pace, undefined, 54.5, 'over');
assert.equal(over.base.chance, probOverVolume(length, pace, 54.5).pOver);
assert.equal(over.label, 'Sensitive');
assert.equal(over.movedLine.favors, 'under');
assert.equal(over.movedTime.favors, 'under');
assert(over.movedLine.change > 0 && over.movedLine.change <= EDGE_LINE_LIMIT);
assert(over.movedTime.change < 0 && over.movedTime.change >= -EDGE_TIME_LIMIT);
assert.equal(over.base.push, 0);
const priorLine = probOverVolume(length, pace, 54.5 + over.movedLine.change - 1).pOver;
assert(priorLine > 0.495, 'stops at the first reversal, not an arbitrary worse number');

const under = strikeEdgeBreaker(length, pace, undefined, 60.5, 'under');
assert.equal(under.label, 'Sensitive');
assert(under.movedLine.change < 0 && under.movedTime.change > 0);
assert(under.movedLine.chance < under.base.chance && under.movedTime.chance < under.base.chance);
assert.equal(strikeEdgeBreaker(length, pace, undefined, 37.5, 'over').label, 'Holds in test');
assert.equal(strikeEdgeBreaker(length, pace, undefined, 80.5, 'over').label, 'Model disagrees');

const integer = strikeEdgeBreaker(length, pace, undefined, 55, 'under');
assert.equal(integer.base.chance, 1 - probOverVolume(length, pace, 54).pOver);
assert(integer.base.push > 0);
const full = { ...length, maxMin: 25, pts: [{ t: 25, p: 1, dec: true }] };
assert.equal(strikeEdgeBreaker(full, pace, undefined, 130.5, 'under').movedTime, null);
assert.equal(strikeEdgeBreaker(length, pace, undefined, 0, 'under'), null);
assert.equal(strikeEdgeBreaker(length, { ...pace, n: 0 }, undefined, 54.5, 'over'), null);
assert.equal(strikeEdgeBreaker({ ...length, pts: [] }, pace, undefined, 54.5, 'over'), null);
const late = { perMin: 8, cv: 0.2, n: 4 };
assert.equal(strikeEdgeBreaker(length, pace, late, 54.5, 'over').base.chance, probOverVolume(length, pace, 54.5, false, 1, late).pOver);
assert.deepEqual(length.pts, [{ t: 11.5, p: 1, dec: false }]);

console.log('Edge Breaker: raw parity, earliest line reversal, duration direction and cap, push and missing data');
