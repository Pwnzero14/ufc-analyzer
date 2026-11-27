// Challengers mid-line-fp-under and below-high-fp-over · checks fpMidLineUnder and
// fpBelowHighOver (services/fp-style.ts). Run after `npm run build`:
//   node dev/test-fp-mid-line.mjs
import assert from 'node:assert/strict';
import { fpMidLineUnder, fpBelowHighOver, FP_MID_LINE, FP_MID_FAV, FP_STYLE_HIGH_LINE } from '../dist/services/fp-style.js';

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

// The below-high over: every other 60%+ favourite, on any line below v98's high cut.
const wrestlerDec = wrestler.map((f, i) => ({ ...f, method: i === 0 ? 'KO/TKO' : 'U-DEC' }));
const oneWin = decStriker.map((f, i) => ({ ...f, result: i === 0 ? 'win' : 'loss' }));
const over = (o) => fpBelowHighOver({ book: 'pick6', line: 72.5, winChance: 0.66, fights: wrestler, ...o });
const w = over();
assert.ok(w && w.grappler && w.finisher);
assert.ok(over({ fights: decStriker }));
assert.ok(over({ fights: wrestlerDec }));
// One win in four isn't a finisher, so it's the over's half.
assert.ok(over({ fights: oneWin }));
// Finish-only is the under's half: never the over.
assert.equal(over({ fights: striker }), null);
// The two never call the same line.
for (const fights of [striker, wrestler, decStriker, wrestlerDec, oneWin]) {
  for (const [book, line] of [['pick6', 50.5], ['pick6', 64.5], ['pick6', 79], ['underdog', 82.99], ['underdog', 89.5], ['betr', 87.5], ['betr', 95]]) {
    const o = { book, line, winChance: 0.66, fights };
    assert.ok(!(fpMidLineUnder(o) && fpBelowHighOver(o)), `${book} ${line}`);
  }
}
assert.equal(over({ winChance: 0.59 }), null);
assert.ok(over({ winChance: 0.6 }));
assert.equal(over({ winChance: null }), null);
assert.equal(over({ fights: wrestler.slice(0, 2) }), null);
// Every line below the high cut, none at or above it.
assert.ok(over({ line: 40.5 }));
assert.ok(over({ line: 79 }));
assert.equal(over({ line: 79.5 }), null);
assert.ok(over({ book: 'underdog', line: 89.5 }));
assert.equal(over({ book: 'underdog', line: 89.99 }), null);
assert.ok(over({ book: 'betr', line: 95 }));
assert.equal(over({ book: 'betr', line: 95.5 }), null);
assert.equal(over({ line: 0 }), null);
assert.equal(over({ line: null }), null);
assert.equal(over({ line: NaN }), null);
assert.equal(over({ book: 'prizepicks' }), null);
assert.equal(over({ book: 'draftkings_sportsbook' }), null);
assert.equal(over({ book: null }), null);
console.log('FP Challengers below v98’s high lines: the mid-line under for favourites who finish but don’t wrestle, the over for the other favourites, Pick6 / Underdog / Betr only: passed.');
