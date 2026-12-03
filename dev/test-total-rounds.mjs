import assert from 'node:assert/strict';
import { buildFightNight } from '../dist/services/fight-night.js';
import { gradeOutcome, MTH, outcomeKind, outcomeLabel, outcomeSideLabel, totalRoundsPicks } from '../dist/services/outcome-bets.js';

const totals = outcomeKind('trnd');
assert.equal(totals.fight, true);
assert.equal(totals.overUnder, true);
assert.deepEqual(totals.picks.map(([key]) => key), ['0.5', '1.5', '2.5', '3.5', '4.5']);
assert.deepEqual(totalRoundsPicks(3).map(([key]) => key), ['0.5', '1.5', '2.5']);
assert.deepEqual(totalRoundsPicks(5), totals.picks);
assert.deepEqual(totalRoundsPicks(), totals.picks);
assert.equal(outcomeLabel('trnd', '2.5'), 'Total Rounds 2.5');
assert.equal(outcomeSideLabel('trnd', 'UNDER'), 'UNDER');
assert.equal(outcomeSideLabel('wrnd', 'UNDER'), 'NO');

const grade = (pick, dir, time, method = MTH.KO, win = 0, manual = null) =>
  gradeOutcome('trnd', pick, dir, key => ({ FightTime: time, MTH: method, WIN: win })[key] ?? null, manual);

for (const [pick] of totals.picks) {
  const mark = Number(pick) * 300;
  const ft = seconds => Number((seconds / 60).toFixed(2));
  assert.equal(grade(pick, 'UNDER', ft(mark - 1)).outcome, 'hit');
  assert.equal(grade(pick, 'OVER', ft(mark - 1)).outcome, 'miss');
  assert.equal(grade(pick, 'OVER', ft(mark + 1), MTH.SUB, 0).outcome, 'hit');
  assert.equal(grade(pick, 'UNDER', ft(mark + 1), MTH.SUB, 1).outcome, 'miss');
  const edge = grade(pick, 'OVER', ft(mark));
  assert.equal(edge.outcome, 'pending');
  assert.match(edge.note, /exactly at 2:30/);
}
assert.equal(grade('2.5', 'OVER', 15, MTH.UDEC, 0.5).outcome, 'hit');
assert.equal(grade('4.5', 'OVER', 25, MTH.SDEC, 0.5).outcome, 'hit');
assert.equal(grade('4.5', 'OVER', 1351, MTH.KO).outcome, 'hit');
assert.equal(grade('1.5', 'OVER', 7.49, MTH.DEC).outcome, 'miss');
for (const time of [null, 0, NaN, Infinity, -1, 2000]) assert.equal(grade('0.5', 'OVER', time).outcome, 'pending');
assert.equal(grade('0.5', 'OVER', 4, MTH.NC).outcome, 'pending');
assert.equal(grade('0.5', 'OVER', 4, null).outcome, 'pending');
assert.equal(grade('5.5', 'UNDER', 15).outcome, 'pending');
assert.equal(grade('1.5', 'UNDER', 7.5, MTH.KO, 0, 'miss').outcome, 'miss');

// Both forms of the saved leg reach the same Fight Night grader.
const event = 'UFC Fight Night: Rivera vs Park';
const date = '2026-06-06';
const now = Date.parse(date + 'T23:00:00Z');
const fighter = 'Alex Rivera', opponent = 'Jamie Park';
const held = { opponent, book: 'draftkings_sportsbook', line: null };
const fightNight = buildFightNight({
  last_completed_ufc_card: { event, date, fighters: [{ f1: fighter, f2: opponent, scheduledRounds: 5 }] },
  prop_archive_v1: [
    { fighter, event, date, propType: 'FightTime', result: 7.51 },
    { fighter, event, date, propType: 'MTH', result: MTH.SUB },
  ],
  best_picks_placed_v1: { [event]: {
    total: { ...held, name: fighter, source: 'trnd', dir: 'OVER', pick: '1.5', statLabel: 'Total Rounds 1.5', stake: 1, payout: 2 },
  } },
  parlay_placed_v1: { [event]: [{
    id: 'fixture', stake: 1, payout: 3, legs: [
      { ...held, fighter, stat: 'trnd', dir: 'UNDER', pick: '2.5', statLabel: 'Total Rounds 2.5' },
      { ...held, fighter, stat: 'trnd', dir: 'OVER', pick: '0.5', statLabel: 'Total Rounds 0.5' },
    ],
  }] },
}, now);
assert.ok(fightNight);
assert.equal(fightNight.bouts[0].legs.find(leg => leg.pick === '1.5')?.outcome, 'hit');
assert.equal(fightNight.slips[0].state, 'cashed');
console.log('OK Total Rounds: choices, grade boundaries, manual overrides, and Fight Night straight/slip grades');
