import assert from 'node:assert/strict';
import { fightLengthEvidence, fightLengthGroup, matchedFightLengthRounds } from '../dist/analyzer/fight-length-lens.js';
import { parseFightDetailStats } from '../dist/analyzer/parsers.js';

const full = (round, timeSecs = round * 300, method = 'U-DEC') => ({ round, timeSecs, method });
assert.deepEqual(fightLengthGroup(full(3), null), { mode: 'full', rounds: 3 });
assert.deepEqual(fightLengthGroup(full(5, 1500, 'Split Decision'), 5), { mode: 'full', rounds: 5 });
for (const sample of [full(2), full(3, 899), full(3, 900, 'Technical Decision'), { ...full(3), technicalDecision: true }]) {
  assert.equal(fightLengthGroup(sample, null), null);
}
assert.equal(fightLengthGroup(full(3), 5), null);
assert.equal(fightLengthGroup(full(5), 3), null);
const finish = (round, timeSecs, method = 'KO/TKO') => ({ round, timeSecs, method });
assert.deepEqual(fightLengthGroup(finish(1, 204), null), { mode: 'finish', rounds: null });
assert.deepEqual(fightLengthGroup(finish(2, 522, 'SUB'), 5), { mode: 'finish', rounds: 5 });
assert.deepEqual(fightLengthGroup(finish(4, 965), null), { mode: 'finish', rounds: null });
assert.deepEqual(fightLengthGroup(finish(3, 900), 3), { mode: 'finish', rounds: 3 });
for (const sample of [finish(2, 301, 'DQ'), finish(1, 0), finish(2, 301, 'NC'), finish(2, 200), finish(3, 2000), finish(2, null)]) {
  assert.equal(fightLengthGroup(sample, null), null);
}
const format = '<i>Time format:</i> 5 Rnd (5-5-5-5-5)';
assert.deepEqual(fightLengthEvidence(format, 'Decision - Technical'), { scheduledRounds: 5, technicalDecision: true });
assert.deepEqual(fightLengthEvidence('<i>Time format:</i> 3 Rnd (3-3-3)', 'KO/TKO'), {});
assert.deepEqual(fightLengthEvidence('<i>Time format:</i> 5 Rnd (5-5-5)', 'KO/TKO'), {});
const parsed = parseFightDetailStats(format + '<i>Method:</i><i>Decision - Technical</i><i>Round:</i> 3 <i>Time:</i> 5:00', 'Alex Morgan', null);
assert.deepEqual(parsed, { method: 'DEC', round: 3, timeSecs: 900, scheduledRounds: 5, technicalDecision: true });
assert.equal(fightLengthGroup(parsed, parsed.scheduledRounds), null);

const f = { f: [[20260509, 5, 204, 1, 12, 7], [20260613, 3, 204, 1, 12, 7]] };
const source = { fighters: { 'alex morgan': f } };
const row = { date: '2026-05-09', timeSecs: 204, sigStr: 12, oppStats: { sigStr: 7 } };
assert.equal(matchedFightLengthRounds('Alex Morgan', row, source), 5);
assert.equal(matchedFightLengthRounds('Alex Morgan', { ...row, scheduledRounds: 3 }, source), 3);
assert.equal(matchedFightLengthRounds('Alex Morgan', { ...row, sigStr: 13 }, source), null);
assert.equal(matchedFightLengthRounds('Alex Morgan', { ...row, oppStats: { sigStr: 3 } }, source), null);
assert.equal(matchedFightLengthRounds('Alex Morgan', { ...row, timeSecs: 999 }, source), null);
assert.equal(matchedFightLengthRounds('Alex Morgan', { ...row, date: 'not a date' }, source), null);
assert.equal(matchedFightLengthRounds('Alex Morgan', row, { fighters: { 'alex morgan': { f: [...f.f, ...f.f] } } }), null);
assert.equal(matchedFightLengthRounds('Alex Morgan', row, { fighters: { 'alex morgan': f, alexmorgan: f } }), null);
console.log('Fight length: complete decisions, finishes, technical decisions, unknowns, and schedule matching passed.');
