// Challenger mid-line-fp-under · checks fpMidLineUnder (services/fp-style.ts). Run after `npm run build`:
//   node dev/test-fp-mid-line.mjs
import assert from 'node:assert/strict';
import { fpMidLineUnder, FP_MID_LINE, FP_MID_FAV, FP_STYLE_HIGH_LINE } from '../dist/services/fp-style.js';

const fight = (date, o) => ({ opp: 'X', date, timeSecs: 900, td: 0, ctrlSecs: 0, result: 'win', method: 'U-DEC', ...o });
// A striker who finishes: no takedowns, 3 of 4 wins by KO or submission.
const striker = [
  fight('Oct 4, 2025', { method: 'KO/TKO', ctrlSecs: 20 }),
  fight('Jun 7, 2025', { method: 'KO/TKO', ctrlSecs: 20 }),
  fight('Feb 1, 2025', { method: 'SUB', ctrlSecs: 20 }),
  fight('Sep 9, 2024', { method: 'U-DEC', ctrlSecs: 20 }),
];
// The same record with 3 takedowns and 5:00 control a fight: a wrestler-finisher (v98's over case).
const wrestler = striker.map(f => ({ ...f, td: 3, ctrlSecs: 300 }));
// A striker who wins on the cards: 1 of 4 by finish.
const decStriker = striker.map((f, i) => ({ ...f, method: i === 0 ? 'KO/TKO' : 'U-DEC' }));

const read = (o) => fpMidLineUnder({ book: 'pick6', line: 72.5, winChance: 0.66, fights: striker, ...o });
const p = read();
assert.ok(p && p.finisher && !p.grappler);
assert.equal(p.finishWins, 3);
// Silent for a wrestler-finisher, a decision striker, a non-favourite or a thin record.
assert.equal(read({ fights: wrestler }), null);
assert.equal(read({ fights: decStriker }), null);
assert.equal(read({ winChance: 0.59 }), null);
assert.ok(read({ winChance: 0.6 }));
assert.equal(read({ winChance: null }), null);
assert.equal(read({ fights: striker.slice(0, 2) }), null);
// The band: from the mid cut up to (not including) v98's high cut, per book.
assert.equal(read({ line: 64 }), null);
assert.ok(read({ line: 64.5 }));
assert.ok(read({ line: 79 }));
assert.equal(read({ line: 79.5 }), null);
assert.ok(read({ book: 'underdog', line: 82.99 }));
assert.equal(read({ book: 'underdog', line: 82.5 }), null);
assert.equal(read({ book: 'underdog', line: 89.99 }), null);
assert.ok(read({ book: 'betr', line: 87.5 }));
assert.equal(read({ book: 'betr', line: 95.5 }), null);
// PrizePicks and DK score FP their own way: never.
assert.equal(read({ book: 'prizepicks', line: 72.5 }), null);
assert.equal(read({ book: 'draftkings_sportsbook', line: 72.5 }), null);
assert.equal(read({ line: null }), null);
// The cuts the brain note quotes.
assert.deepEqual(FP_MID_LINE, { pick6: 64.5, underdog: 82.99, betr: 87.5 });
assert.equal(FP_MID_FAV, 0.6);
for (const b of Object.keys(FP_MID_LINE)) assert.ok(FP_MID_LINE[b] < FP_STYLE_HIGH_LINE[b]);
console.log('Mid-line FP under (Challenger): favourites who finish but don’t wrestle, mid Pick6 / Underdog / Betr lines only: passed.');
