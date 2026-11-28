// Run after npm run build: node dev/test-round-count-receipt.mjs
import assert from 'node:assert/strict';
import { buildFightNight } from '../dist/services/fight-night.js';
import { firstOfficialR2At, officialR2Receipt } from '../dist/services/live-pace.js';

const date = '2026-11-29T02:10:00.000Z', cardAt = Date.parse(date);
const seen = Date.parse('2026-11-29T02:42:00.000Z'), later = seen + 60_000;
const event = 'UFC Fight Night: Reyes vs. Vale', names = ['Alex Reyes', 'Jordan Vale'];
const row = (ss, ssReported = true) => ({ ss, ssReported, kd: 0, tot: ss, td: 0, sub: 0, ctrl: 0 });
const read = (at, a, b, extra = {}) => ({ at, url: 'fixture', names, rounds: [a, b], final: false, ...extra });
const r1 = read(seen - 60_000, [row(14)], [row(10)]);
const partial = read(seen - 30_000, [row(14), row(18)], [row(10), row(0, false)]);
const r2 = read(seen, [row(14), row(18)], [row(10), row(0)]);
const confirmed = { ...r2, firstR2At: firstOfficialR2At(r2, partial) };
const corrected = read(later, [row(14), row(19)], [row(10), row(0)]);
const r3 = read(later, [row(14), row(18), row(5)], [row(10), row(0), row(4)]);
const final = { ...confirmed, at: later, final: true };

assert.equal(officialR2Receipt(r1, cardAt, later), null);
assert.equal(officialR2Receipt(partial, cardAt, later), null);
assert.equal(officialR2Receipt(read(seen, [], []), cardAt, later), undefined);
assert.equal(firstOfficialR2At(partial, r1), undefined);
assert.equal(confirmed.firstR2At, seen);
assert.equal(officialR2Receipt(confirmed, cardAt, later), seen);
assert.equal(firstOfficialR2At(corrected, confirmed), seen);
assert.equal(firstOfficialR2At(partial, confirmed), seen);
assert.equal(officialR2Receipt({ ...partial, at: later, firstR2At: seen }, cardAt, later), seen);
assert.equal(firstOfficialR2At(r3, r1), undefined);
assert.equal(officialR2Receipt(r3, cardAt, later), undefined);
assert.equal(firstOfficialR2At({ ...r2, final: true }, r1), undefined);
assert.equal(officialR2Receipt(final, cardAt, later), undefined);
assert.equal(officialR2Receipt(confirmed, seen + 1, later), undefined);
assert.equal(officialR2Receipt({ ...confirmed, firstR2At: later }, cardAt, later), undefined);
assert.equal(officialR2Receipt(confirmed, cardAt, seen - 1), undefined);

const legacy = { ...r2, rounds: r2.rounds.map(side => side.map(({ ssReported: _, ...fields }) => fields)) };
for (const old of [r2, legacy, r3]) {
  assert.equal(officialR2Receipt(old, cardAt, later), undefined);
  assert.equal(firstOfficialR2At(corrected, old), null);
}
const unknown = { ...partial, at: later, firstR2At: null };
assert.equal(officialR2Receipt(unknown, cardAt, later), undefined);
assert.equal(firstOfficialR2At(corrected, unknown), null);

function card(bout, options = {}) {
  const { rounds = 3, stat = 'ss', opponent = names[1], line = 44.5, archive = [] } = options;
  return buildFightNight({
    upcoming_ufc_card: { event, date, fighters: [{ f1: names[0], f2: names[1], scheduledRounds: rounds }] },
    parlay_placed_v1: { [event]: [{ id: 'fixture', legs: [{ fighter: names[0], opponent, stat, dir: 'OVER', line, book: 'fixture' }] }] },
    prop_archive_v1: archive,
    live_rounds_v1: { v: 1, key: 'reyes|vale', at: later, bouts: { fixture: bout } },
  }, later);
}
const live = card(confirmed), legacyCard = card(r2);
assert.equal(card(r1).bouts[0].r2Receipt, null);
assert.equal(live.bouts[0].r2Receipt, seen);
assert.equal(JSON.parse(JSON.stringify(live)).bouts[0].r2Receipt, seen);
for (const args of [{ rounds: 5 }, { stat: 'td', line: 1.5 }, { line: 44 }, { opponent: 'Former Opponent' },
  { archive: [{ event, date, fighter: names[0], propType: 'SS', result: 50 }] }]) {
  assert.equal(card(confirmed, args).bouts[0].r2Receipt, undefined);
}
assert.equal(card(final).bouts[0].r2Receipt, undefined);
assert.equal(legacyCard.bouts[0].r2Receipt, undefined);
assert.deepEqual(live.bouts[0].legs, legacyCard.bouts[0].legs);
assert.deepEqual(live.slips, legacyCard.slips);

console.log('R2 receipt: waiting, official zero and partial data, first timestamp, corrections, legacy and final states, phone serialization, unchanged estimates and slips.');
