// MODEL v98 · checks the FP style call (services/fp-style.ts). Run after `npm run build`:
//   node dev/test-fp-style.mjs
import assert from 'node:assert/strict';
import { fpStyleCall, fpStyleProfile, fpStyleLegRead, FP_STYLE_HIGH_LINE, FP_STYLE_RECORD } from '../dist/services/fp-style.js';

const fight = (date, o) => ({ opp: 'X', date, timeSecs: 900, td: 0, ctrlSecs: 0, result: 'win', method: 'U-DEC', ...o });
// A wrestler-finisher: 3 TD and 5:00 control a fight, 3 of 4 wins by finish.
const wrestler = [
  fight('Oct 4, 2025', { td: 3, ctrlSecs: 300, method: 'SUB' }),
  fight('Jun 7, 2025', { td: 3, ctrlSecs: 300, method: 'KO/TKO' }),
  fight('Feb 1, 2025', { td: 3, ctrlSecs: 300, method: 'SUB' }),
  fight('Sep 9, 2024', { td: 3, ctrlSecs: 300, method: 'U-DEC' }),
];
// A striker: no takedowns, 3 of 4 wins by finish.
const striker = wrestler.map(f => ({ ...f, td: 0, ctrlSecs: 20 }));
// A wrestler who wins on the cards: 1 of 4 by finish.
const decWrestler = wrestler.map((f, i) => ({ ...f, method: i === 0 ? 'SUB' : 'U-DEC' }));

const p = fpStyleProfile(wrestler);
assert.equal(p.n, 4);
assert.equal(p.td15, 3);
assert.equal(p.ctrl15, 300);
assert.equal(p.finishWins, 3);
assert.ok(p.grappler && p.finisher);

const call = (o) => fpStyleCall({ book: 'pick6', line: 90.5, moneyline: -250, fights: wrestler, ...o });
assert.equal(call().side, 'over');
assert.equal(call().cut, 79.5);
assert.equal(call({ fights: striker }).side, 'under');
assert.equal(call({ fights: decWrestler }).side, 'under');
// Silent off the high lines, off the three books, for a non-favourite, or on a thin record.
assert.equal(call({ line: 79 }), null);
assert.equal(call({ line: 79.5 }).side, 'over');
assert.equal(call({ book: 'prizepicks' }), null);
assert.equal(call({ book: 'underdog', line: 89.5 }), null);
assert.equal(call({ book: 'underdog', line: 89.99 }).side, 'over');
assert.equal(call({ book: 'betr', line: 95 }), null);
assert.equal(call({ moneyline: -150 }), null);
assert.equal(call({ moneyline: 140 }), null);
assert.equal(call({ moneyline: null }), null);
assert.equal(call({ fights: wrestler.slice(0, 2) }), null);
assert.equal(call({ line: null }), null);
// Reads the last 8 fights, newest first, whatever order they come in.
const old = Array.from({ length: 8 }, (_, i) => fight(`Jan ${i + 1}, 2015`, { td: 0, ctrlSecs: 0, result: 'loss', method: 'U-DEC' }));
assert.equal(fpStyleProfile([...old, ...wrestler]).td15, 3 * 4 / 8);
assert.equal(fpStyleProfile([...wrestler].reverse()).n, 4);
// A fight with no recorded time is left out (no minutes to scale by).
assert.equal(fpStyleProfile([...wrestler, fight('Jan 1, 2026', { timeSecs: 0, td: 9 })]).td15, 3);
// The cuts the brain note quotes.
assert.deepEqual(FP_STYLE_HIGH_LINE, { pick6: 79.5, underdog: 89.99, betr: 95.5 });
// His own legs against the call (Parlay Lab slip, Bet Check): the record of his side.
assert.deepEqual(FP_STYLE_RECORD, { over: { over: 32, n: 41 }, under: { over: 54, n: 143 } });
assert.deepEqual(fpStyleLegRead(call(), 'over'), { agree: true, hit: 32, n: 41, pct: 78 });
assert.deepEqual(fpStyleLegRead(call(), 'under'), { agree: false, hit: 9, n: 41, pct: 22 });
assert.deepEqual(fpStyleLegRead(call({ fights: striker }), 'over'), { agree: false, hit: 54, n: 143, pct: 38 });
assert.deepEqual(fpStyleLegRead(call({ fights: striker }), 'under'), { agree: true, hit: 89, n: 143, pct: 62 });
console.log('FP style call (v98): over for wrestler-finisher favourites on high lines, under for the rest, silent elsewhere; his own legs read against it: passed.');
