import assert from 'node:assert/strict';
import { prepSsInfluence, prepSsReceiptForLine } from '../dist/services/prep-ss-influence.js';

const fight = (opp, date, sigStr, extras) => ({ opp, date, sigStr, fp: 40, timeSecs: 900, method: 'U-DEC', ...extras });
const db = (history, avgSigStr) => ({ history, avgSigStr, avgTimeMins: 15, finishRate: 0, sapm: 3.9, style: 'striker' });
const rematch = fight('Jordan Lane', '2026-06-01', 100, { timeSecs: 300, method: 'KO' });
const counterpart = fight('Alex Morgan', '2026-06-01', 100, { timeSecs: 300, method: 'KO' });
const own = db([rematch, fight('Pat West', '2025-02-01', 20), fight('Kim North', '2025-01-01', 0)], 40);
const opp = db([counterpart, fight('Jay Doe', '2025-02-01', 41), fight('Robin Hall', '2025-03-01', 39)], 60);
const cardMs = Date.parse('2026-12-01');
const nameKey = name => name.trim().toLowerCase();
const call = (a, b, line, project) => prepSsInfluence('Alex Morgan', 'Jordan Lane', a, b, line, cardMs, nameKey, project);
const sum = (a, b) => a.avgSigStr + b.avgSigStr;
const seen = [];
const result = call(own, opp, 100, (a, b) => {
  if (a.history.length === 2 && b.history.length === 2) {
    assert.equal(a.avgTimeMins, 15);
    assert.equal(b.avgTimeMins, 15);
    assert.equal(a.finishRate, 0);
    assert.equal(a.sapm, own.sapm);
    assert.equal(b.style, opp.style);
  }
  seen.push([a.history.length, b.history.length]);
  return sum(a, b);
});
assert.deepEqual(result, { estimate: 100, without: 50, side: 'both', date: '2026-06-01', pastOpponent: 'Jordan Lane', landed: 100 });
assert.deepEqual(seen, [[3, 3], [2, 2], [2, 3], [2, 3], [3, 2], [3, 2]]);
assert(own.history.includes(rematch) && opp.history.includes(counterpart));
assert.equal(call(own, opp, 100.01, sum), null); // exact parity, not just rounded display
assert.equal(call(own, opp, 70, () => 70), null);
assert.equal(call(db(own.history.slice(0, 2), 60), opp, 90, sum), null);
assert.equal(call(db([...own.history, { ...rematch }], 55), opp, 85, sum), null);
const future = fight('Future Row', '2026-12-03', 190);
const badDate = fight('No Date', 'not a date', 57);
let invalidWasOmitted = false;
call(db([...own.history, future, badDate], 70), opp, 130, (a, b) => {
  invalidWasOmitted ||= !a.history.includes(future) || !a.history.includes(badDate);
  return sum(a, b);
});
assert(!invalidWasOmitted);
const opponentOnly = db([fight('Casey Ford', '2026-05-01', 120), fight('Jay Doe', '2025-02-01', 1), fight('Robin Hall', '2025-03-01', 2)], 41);
assert.equal(call(own, opponentOnly, 81, sum)?.side, 'opponent');
assert.equal(prepSsReceiptForLine(result, 100), result);
assert.equal(prepSsReceiptForLine(result, 100.5), null);
assert.equal(prepSsReceiptForLine({ ...result, side: 'bogus' }, 100), null);
assert.equal(prepSsReceiptForLine({ ...result, without: 100 }, 100), null);
assert.equal(prepSsReceiptForLine(undefined, 100), null);
console.log('Prep SS influence: parity, no-op, short history, invalid dates, duplicate rows, rematches and saved badge fallback passed.');
