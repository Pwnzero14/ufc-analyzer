// Run after npm run build: node dev/test-final-strike-range.mjs
import assert from 'node:assert/strict';
import { buildFightNight, fnFinalSsRanges } from '../dist/services/fight-night.js';
import { ssFinalRangeAfterR2 } from '../dist/services/live-pace.js';
import { SS_R2_MIN_ERROR, SS_R2_ERROR_TAIL } from '../dist/data/live-ss-r2-fit.js';

assert.deepEqual(ssFinalRangeAfterR2(32), [35, 63]);
for (const invalid of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER]) assert.equal(ssFinalRangeAfterR2(invalid), null);
const errors = SS_R2_ERROR_TAIL.flatMap((n, i) => Array(n - (SS_R2_ERROR_TAIL[i + 1] ?? 0)).fill(SS_R2_MIN_ERROR + i));
for (const current of [0, 10, 31, 32, 50, 100]) {
  const outcomes = errors.map(e => current + Math.max(0, Math.floor((current + e) / 2)));
  const range = ssFinalRangeAfterR2(current);
  assert(range[0] >= current);
  assert.deepEqual(range, [outcomes[Math.ceil(.1 * outcomes.length) - 1], outcomes[Math.ceil(.9 * outcomes.length) - 1]]);
}

const date = '2026-11-29T02:10:00.000Z';
const checkAt = Date.parse('2026-11-29T02:44:00.000Z');
const event = 'UFC Fight Night: Reyes vs. Vale';
const names = ['Alex Reyes', 'Jordan Vale'];
const stat = (ss, ssReported = true) => ({ ss, ssReported, td: 0, kd: 0, tot: ss, sub: 0, ctrl: 0 });
const leg = (fighter, opponent, line, book, dir = 'OVER') => ({ fighter, opponent, stat: 'ss', line, book, dir });
const lines = [leg(names[0], names[1], 44.5, 'demo'), leg(names[0], names[1], 43.5, 'sample'), leg(names[1], names[0], 29.5, 'demo', 'UNDER')];
const counts = [[stat(14), stat(18)], [stat(10), stat(8)]];
function state({ posted = counts, final = false, scheduledRounds = 3, held = lines, time = checkAt } = {}) {
  return buildFightNight({
    upcoming_ufc_card: { event, date, fighters: [{ f1: names[0], f2: names[1], scheduledRounds }] },
    parlay_placed_v1: { [event]: [{ id: 'sample', legs: held }] },
    live_rounds_v1: { v: 1, key: 'reyes|vale', at: checkAt, bouts: { sample: { at: checkAt, url: 'sample', names, rounds: posted, final } } },
  }, time);
}
const st = state(), bout = st.bouts[0], prior = JSON.stringify(st);
const expected = [{ fighter: names[0], lo: 35, hi: 63 }, { fighter: names[1], lo: ssFinalRangeAfterR2(18)[0], hi: ssFinalRangeAfterR2(18)[1] }];
assert.deepEqual(fnFinalSsRanges(bout), expected);
assert.deepEqual(fnFinalSsRanges(JSON.parse(prior).bouts[0]), expected);
assert.equal(JSON.stringify(st), prior);
assert.equal(Math.round(100 * bout.legs.find(l => l.line === 44.5).live.pR2), 65);
for (const opts of [
  { posted: [[stat(14)], [stat(10)]] },
  { posted: [[stat(14), stat(18), stat(2)], [stat(10), stat(8), stat(1)]] },
  { final: true },
  { scheduledRounds: 5 },
  { held: [leg(names[0], names[1], 30.5, 'sample')] },
  { held: [leg(names[0], names[1], 40, 'sample')] },
  { held: [leg(names[0], 'Former Opponent', 40.5, 'sample')] },
  { held: [{ ...leg(names[0], names[1], 1.5, 'sample'), stat: 'td' }] },
]) assert.deepEqual(fnFinalSsRanges(state(opts).bouts[0]), []);
assert.deepEqual(fnFinalSsRanges(state({ posted: [[stat(14), stat(0, false)], counts[1]] }).bouts[0]), [expected[1]]);
assert.deepEqual(fnFinalSsRanges({ ...bout, done: true }), []);
assert.deepEqual(fnFinalSsRanges({ ...bout, onNow: false }), []);
console.log('Final SS range: frozen quantiles, count boundaries, one per fighter, exclusions, phone summary, and no changes to lines or grading.');
