// Run after npm run build: node dev/test-live-pace-r2.mjs
import assert from 'node:assert/strict';
import { SS_R2_ERROR_TAIL, SS_R2_MIN_ERROR } from '../dist/data/live-ss-r2-fit.js';
import { liveRead, parseLiveRounds, ssOverChanceAfterR1 } from '../dist/services/live-pace.js';
import { buildFightNight } from '../dist/services/fight-night.js';

const total = SS_R2_ERROR_TAIL[0];
assert.equal(total, 3489);
assert.equal(SS_R2_MIN_ERROR, -98);
assert(SS_R2_ERROR_TAIL.every((n, i) => Number.isInteger(n) && n > 0 && (!i || n <= SS_R2_ERROR_TAIL[i - 1])));

const now = Date.parse('2026-11-29T00:00:00Z');
const over = { stat: 'ss', dir: 'OVER', line: 44.5 };
const under = { ...over, dir: 'UNDER' };
const stat = ss => ({ ss, kd: 0, td: 0, tot: 0, sub: 0, ctrl: 0, ssReported: true });
const table = rows => `<table><thead><tr><th>KD</th><th>Ctrl</th></tr></thead><tbody>${rows}</tbody></table>`;
const row = (a, b) => '<tr>' + Array.from({ length: 10 }, (_, i) =>
  `<td><p>${i === 2 ? a : '0'}</p><p>${i === 2 ? b : '0'}</p></td>`).join('') + '</tr>';
const first = row('14 of 22', '10 of 16');
const parse = (second, result = '') => parseLiveRounds(
  '<a href="/fighter-details/111">Alex Reyes</a><a href="/fighter-details/222">Jordan Vale</a>' +
  result + table('') + table(first + second), 'fixture', now);
const bout = parse(row('18 of 25', '8 of 15'));
const [me] = bout.rounds;
assert.deepEqual(me.map(r => r.ssReported), [true, true]);
const estimate = liveRead(over, me, 3);
assert.equal(estimate.k, 2);
assert.equal(estimate.sofar, 32);
assert.equal(estimate.need, 13);
assert.equal(estimate.pace, 48);
assert(estimate.on);
assert.equal(Math.round(estimate.pR2 * 100), 65);
assert.equal(estimate.pR2 + liveRead(under, me, 3).pR2, 1);
assert.equal(estimate.p, undefined);
assert(liveRead({ ...over, line: 45.5 }, me, 3).pR2 < estimate.pR2);
assert(liveRead({ ...over, line: 200.5 }, me, 3).pR2 > 0);
assert(liveRead({ ...over, line: 199.5 }, [stat(99), stat(100)], 3).pR2 < 1);
assert.equal(liveRead(over, [stat(14)], 3).p, ssOverChanceAfterR1(14, 44.5, 3));
assert.equal(liveRead(over, me, 5).pR2, undefined);
assert.equal(liveRead(over, [...me, stat(4)], 3).pR2, undefined);
assert.equal(liveRead({ ...over, stat: 'td', line: 1.5 }, me, 3).pR2, undefined);
assert.equal(liveRead({ ...over, line: 44 }, me, 3).pR2, undefined);
assert.equal(liveRead({ ...over, line: 31.5 }, me, 3).state, 'hit');
assert.equal(liveRead({ ...under, line: 31.5 }, me, 3).pR2, undefined);

for (const missing of ['', '--', '1 of --', '8 of 2']) {
  const rounds = parse(row(missing, '8 of 15')).rounds[0];
  assert.equal(rounds[1].ssReported, false);
  assert.equal(liveRead(over, rounds, 3).pR2, undefined);
}
const zero = parse(row('0 of 0', '8 of 15')).rounds[0];
assert.equal(zero[1].ssReported, true);
assert.equal(zero[1].ss, 0);
assert(Number.isFinite(liveRead(over, zero, 3).pR2));
const cached = me.map(({ ssReported, ...r }) => r);
assert.equal(liveRead(over, cached, 3).pR2, undefined);

const event = 'UFC Fight Night: Reyes vs. Vale';
function build(liveBout) {
  return buildFightNight({
    upcoming_ufc_card: {
      event, date: '2026-11-28T23:00:00Z',
      fighters: [{ f1: 'Alex Reyes', f2: 'Jordan Vale', scheduledRounds: 3 }],
    },
    parlay_placed_v1: { [event]: [{
      id: 'sample', legs: [{ ...over, fighter: 'Alex Reyes', opponent: 'Jordan Vale', book: 'underdog' }],
    }] },
    live_rounds_v1: { v: 1, key: 'reyes|vale', at: now, bouts: { sample: liveBout } },
  }, now);
}
const reported = build(bout);
const legacy = build({ ...bout, rounds: [cached, bout.rounds[1]] });
assert.equal(reported.bouts[0].legs[0].live.pR2, estimate.pR2);
assert.equal(legacy.bouts[0].legs[0].live.pR2, undefined);
assert.deepEqual(reported.slips, legacy.slips);
assert.equal(reported.bouts[0].legs[0].outcome, 'pending');
const final = parse(row('18 of 25', '8 of 15'), '<div class="person-status">W</div><div class="person-status">L</div>');
assert.equal(build(final).bouts[0].legs[0].live, undefined);
console.log('Round 2: 65% sample, over/under complement, official zero, missing counts, excluded rounds, and unchanged slip chances and grading.');
