import assert from 'node:assert/strict';
import { BOUT_HISTORY_KEY, canceledBoutLookup, cancellationDisposition, cancellationSettlement, observeBookedBouts, confirmCompletedBouts } from '../dist/services/bout-cancellations.js';
import { buildFightNight } from '../dist/services/fight-night.js';

const original = 'UFC Fight Night: Adesanya vs. Magomedov';
const replacement = 'UFC Fight Night: Adesanya vs. Kopylov';
const day = '2026-12-05';
const placedAt = Date.parse('2026-12-01T12:00:00Z');
const now = Date.parse(day + 'T22:00:00Z');
const pinto = 'Mario Pinto', spivac = 'Sergei Spivak';
const israel = 'Israel Adesanya', shara = 'Shara Magomedov', roman = 'Roman Kopylov';
const cancellation = canceledBoutLookup(null, now);
assert.match(cancellation(original, placedAt, israel, shara).source, /^https:\/\/www\.ufc\.com\//);
assert.ok(cancellation(replacement, placedAt, spivac, pinto), 'normalizes aliases and reversed pair order');
assert.equal(cancellation(original, placedAt, israel, roman), undefined);
assert.equal(cancellation(original, placedAt, israel, ''), undefined);
assert.equal(cancellation(original, NaN, israel, shara), undefined);
assert.equal(cancellation(original, Date.parse('2027-06-30'), israel, shara), undefined);
assert.equal(canceledBoutLookup(null, placedAt)(original, placedAt, israel, shara), undefined, 'not known before the official update');
assert.equal(cancellationDisposition([cancellation(original, placedAt, pinto, spivac), cancellation(original, placedAt, israel, shara)]), 'void');
assert.equal(cancellationDisposition([cancellation(original, placedAt, pinto, spivac), undefined]), 'partial');
assert.equal(cancellationDisposition([]), 'none');
const evidence = cancellation(original, placedAt, israel, shara);
assert.deepEqual(cancellationSettlement([evidence, evidence], true, undefined), {
  suppressPrice: true, awaitingBook: false, autoVoid: true,
});
assert.deepEqual(cancellationSettlement([evidence, undefined], false, null), {
  suppressPrice: true, awaitingBook: true, autoVoid: false,
});
assert.deepEqual(cancellationSettlement([evidence, undefined], false, 0), {
  suppressPrice: true, awaitingBook: false, autoVoid: false,
});

const same = [
  { f1:'Alex Rivera', f2:'Jamie Park' }, { f1:'Riley Gray', f2:'Cameron Chen' },
  { f1:'Casey Ross', f2:'Morgan Reed' },
];
const old = { event:'UFC Fight Night: Swift vs. Stone', date:'Jan. 9, 2027', url:'https://ufcstats.com/event-details/abcd123',
  fighters:[{f1:'Drew Swift',f2:'Pat Stone'}, ...same] };
const next = { ...old, event:'UFC Fight Night: Swift vs. Fox', fighters:[{f1:'Drew Swift',f2:'Robin Fox'}, ...same] };
const finalTime = Date.parse('2027-01-09T23:00:00Z');
const advance = Date.parse('2027-01-06T16:00:00Z');
const history = observeBookedBouts(observeBookedBouts(null, old), next);
assert.equal(canceledBoutLookup(history, finalTime)(old.event, advance, 'Drew Swift', 'Pat Stone'), undefined);
assert.equal(confirmCompletedBouts(history, next, next.fighters.slice(1), finalTime), null, 'partial fight results do not cancel anything');
assert.equal(confirmCompletedBouts(history, {...next, url:'https://ufcstats.com/event-details/abcd124'}, next.fighters, finalTime), null);
assert.equal(confirmCompletedBouts(history, next, next.fighters, advance), null);
const confirmed = confirmCompletedBouts(history, next, next.fighters, finalTime);
assert.ok(canceledBoutLookup(confirmed, finalTime)(old.event, advance, 'Drew Swift', 'Pat Stone'));
assert.equal(canceledBoutLookup(confirmed, finalTime)(next.event, advance, 'Drew Swift', 'Robin Fox'), undefined);
assert.equal(confirmCompletedBouts(confirmed, next, next.fighters, finalTime + 60_000), null, 'repeat settle is idempotent');
const returnedToCard = confirmCompletedBouts(confirmed, old, old.fighters, finalTime + 60_000);
assert.equal(canceledBoutLookup(returnedToCard, finalTime + 60_000)(old.event, advance, 'Drew Swift', 'Pat Stone'), undefined);

const leg = (fighter, opponent) => ({ fighter, opponent, stat:'ss', line:35.5, dir:'OVER', book:'other' });
const pastLeg = leg(israel, shara), pintoLeg = leg(pinto, spivac), romanLeg = leg(israel, roman);
const raw = {
  [BOUT_HISTORY_KEY]: confirmed,
  upcoming_ufc_card: { event:replacement, date:day, fighters:[{ f1:israel, f2:roman, scheduledRounds:5 }] },
  prop_archive_v1: [{ event:replacement, fighter:israel, opponent:roman, date:day, propType:'SS', result:50 }],
  best_picks_placed_v1: { [original]: { straight:{ ...pastLeg, name:israel, source:'ss', placedAt, stake:4, payout:9 } } },
  parlay_placed_v1: { [original]: [
    { id:'all-canceled', placedAt, legs:[pastLeg,pintoLeg], stake:10, payout:32 },
    { id:'one-left', placedAt, legs:[pastLeg,romanLeg], stake:3, payout:8 },
  ] },
};
const snapshot = JSON.stringify(raw);
const night = buildFightNight(raw, now);
assert.ok(night);
assert.deepEqual(night.slips.map(s => [s.id, s.state, s.payout, s.returned]).sort((a, b) => a[0].localeCompare(b[0])), [
  ['all-canceled','void',null,null], ['one-left','open',null,null],
]);
assert.equal(night.slips.find(s => s.id === 'one-left').awaitingBook, true, 'do not mark the adjusted slip won just because the remaining leg hit');
assert.equal(night.money.riding, 3);
assert.equal(night.money.settled, 0);
assert.equal(night.money.bets, 1);
assert.equal(night.off.find(l => l.stake === 4)?.void, true);
assert.equal(night.bouts[0].legs.find(l => l.opp === roman)?.outcome, 'hit');
assert.equal(JSON.stringify(raw), snapshot, 'grading cannot write an inferred refund or change saved wagers');
raw.parlay_placed_v1[original][0].returned = 10;
const recorded = buildFightNight(raw, now);
assert.equal(recorded.slips.find(s => s.id === 'all-canceled').state, 'void');
assert.equal(recorded.slips.find(s => s.id === 'all-canceled').returned, 10);
assert.equal(recorded.money.riding, 3);
assert.equal(recorded.money.settled, 0);
// 1107: a pick'em slip (Underdog) drops the canceled leg and settles on the rest.
assert.deepEqual(cancellationSettlement([evidence, undefined, undefined], false, null, true), {
  suppressPrice: false, awaitingBook: false, autoVoid: false,
});
assert.equal(cancellationSettlement([evidence, undefined], false, null, true).awaitingBook, true, 'one pick left is refunded by the app');
const ud = (l) => ({ ...l, book:'underdog', dir:'UNDER', line:60.5 });
raw.parlay_placed_v1[original].push({ id:'ud-repriced', placedAt, legs:[ud(pintoLeg), ud(romanLeg), { ...ud(romanLeg), line:59.5 }], stake:25, payout:162.5 });
const udNight = buildFightNight(raw, now);
const udSlip = udNight.slips.find(s => s.id === 'ud-repriced');
assert.equal(udSlip.state, 'cashed', 'Underdog pays the slip on the leg that is left');
assert.equal(udSlip.awaitingBook, undefined);
assert.ok(udSlip.payout > 25 && udSlip.payout < 162.5, 'priced as the smaller slip');
console.log('OK cancellations: verified source, full void, partial remains open, late replacement, straight history, and actual return');
