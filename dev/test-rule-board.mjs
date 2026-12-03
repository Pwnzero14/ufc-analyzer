// 11-28 · checks the flip rules in the card grading (services/rule-board.ts): each flip
// rule's record as the Rule Scoreboard grades it, the list the laptop saves, the line
// the morning-after card recap gives each one, and the ⚠ on a rule that needs a look.
// Made-up numbers throughout. Run after `npm run build`:
//   node dev/test-rule-board.mjs
import assert from 'node:assert/strict';
import { RULE_BOARD_KEY, RULE_MIN_LEGS, RULE_STATUS_LABEL, ruleStatus, ruleCardRecs, ruleBoardStore, ruleBoardSame, ruleFlags, ruleBoardLine } from '../dist/services/rule-board.js';
import { buildRecap, recapMarkdown, recapSig } from '../dist/services/card-recap.js';

assert.equal(RULE_BOARD_KEY, 'rule_board_v1');
assert.equal(RULE_MIN_LEGS, 10);

// The board's verdict, by the rounded hit rate: ON TRACK at keepAt, FAILING at the floor
// or less, BEHIND between; EARLY under 10 legs, WAITING with none, SWITCHED OFF first.
assert.equal(ruleStatus(0, 0, 58, 50, false), 'wait');
assert.equal(ruleStatus(5, 9, 58, 50, false), 'early', '9 legs is early');
assert.equal(ruleStatus(9, 10, 58, 50, true), 'off', 'a switched-off rule is off whatever its record');
assert.equal(ruleStatus(0, 0, 58, 50, true), 'off');
assert.equal(ruleStatus(7, 12, 58, 50, false), 'on', '58% is on track at 58');
assert.equal(ruleStatus(13, 23, 58, 50, false), 'behind', '57% is behind');
assert.equal(ruleStatus(13, 25, 58, 50, false), 'behind', '52% beats the old side');
assert.equal(ruleStatus(7, 14, 58, 50, false), 'fail', '50% is no better than the side it replaced');
assert.equal(ruleStatus(201, 400, 58, 50, false), 'fail', '50.25% rounds to 50');
assert.equal(ruleStatus(7, 14, 54, 50, false, true), 'behind', 'a price rule at its floor is behind');
assert.equal(ruleStatus(6, 14, 54, 50, false, true), 'fail');
assert.deepEqual(Object.keys(RULE_STATUS_LABEL), ['wait', 'early', 'on', 'behind', 'fail', 'off']);

// Card by card, oldest first, its last 6 cards with a leg.
const legs = [];
const dates = ['2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25', '2026-11-01', '2026-11-08', '2026-11-15'];
dates.forEach((date, i) => { for (let j = 0; j <= i % 3; j++) legs.push({ ek: `k${i}`, date, hit: j === 0 }); });
const recs = ruleCardRecs(legs.slice().reverse());
assert.deepEqual(recs.map(c => c.key), ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'], 'the last 6 cards, oldest first, whatever order the legs come in');
assert.deepEqual(recs[1], { key: 'k2', date: '2026-10-18', h: 1, n: 3 });
assert.equal(ruleCardRecs(legs, 2).length, 2);
assert.deepEqual(ruleCardRecs([]), []);

// One flip rule as the laptop saves it.
const KEY = 'card|demo';
const td = {
  id: 'demo-td', version: 77, title: 'Demo TD overs → under', stat: 'td', side: 'under', promise: 64, status: 'fail', h: 7, n: 15, cards: 5,
  recent: [
    { key: 'a|b', date: '2026-10-25', h: 2, n: 3 }, { key: 'c|d', date: '2026-11-01', h: 1, n: 3 },
    { key: 'e|f', date: '2026-11-08', h: 2, n: 4 }, { key: 'g|h', date: '2026-11-15', h: 1, n: 2 }, { key: KEY, date: '2026-11-22', h: 1, n: 3 },
  ],
  sw: { on: true, h: 7, n: 15, cards: 5, changedAt: null },
  base: { rate: 0.512, edge: -4, lines: 211, legs: 15 },
};
assert.deepEqual(ruleFlags(td), ['FAILING', 'worse than its same-side base']);
assert.equal(ruleBoardLine(td, KEY), '⚠ v77 Demo TD overs → under (`demo-td`): FAILING · the under hit 7 of 15 (47%) on 5 cards since it shipped, promised 64% · this card 1/3 · by card 10-25 2/3, 11-01 1/3, 11-08 2/4, 11-15 1/2, 11-22 1/3 · switch on: 7/15 (47%) on its last 5 cards, judged at 20 legs · same side: taking the under on every posted TD line on its cards hit 51% (211 lines), so it did 4 points worse · needs a look: FAILING, worse than its same-side base');
// On track and better than its base: no flag; the switch judges it at 20 legs.
const ss = { ...td, id: 'demo-ss', version: 78, title: 'Demo SS unders → over', stat: 'ss', side: 'over', promise: 60, status: 'on', h: 16, n: 25, cards: 2,
  recent: [{ key: 'x|y', date: '2026-11-15', h: 9, n: 14 }, { key: 'z|w', date: '2026-11-08', h: 7, n: 11 }].sort((a, b) => a.date.localeCompare(b.date)),
  sw: { on: true, h: 16, n: 25, cards: 2, changedAt: null }, base: { rate: 0.5, edge: 1, lines: 1, legs: 22 } };
assert.deepEqual(ruleFlags(ss), []);
assert.equal(ruleBoardLine(ss, KEY), 'v78 Demo SS unders → over (`demo-ss`): ON TRACK · the over hit 16 of 25 (64%) on 2 cards since it shipped, promised 60% · no legs on this card · by card 11-08 7/11, 11-15 9/14 · switch on: 16/25 (64%) on its last 2 cards, off at 50% or less · same side: taking the over on every posted SS line on its cards hit 50% (1 line), so on the 22 of its 25 legs with a posted line it did 1 point better');
// Switched off: flagged, with the date it went off and what brings it back.
const off = { ...td, id: 'demo-fp', version: 79, title: 'Demo FP unders → over', stat: 'fp', side: 'over', status: 'off', h: 9, n: 22, cards: 6,
  recent: [{ key: KEY, date: '2026-11-22', h: 2, n: 2 }], sw: { on: false, h: 9, n: 22, cards: 6, changedAt: '2026-11-09T05:00:00.000Z' }, base: { ...td.base, edge: 0, legs: 22 } };
assert.deepEqual(ruleFlags(off), ['switched off']);
assert.equal(ruleBoardLine(off, KEY), '⚠ v79 Demo FP unders → over (`demo-fp`): SWITCHED OFF · the over hit 9 of 22 (41%) on 6 cards since it shipped, promised 64% · this card 2/2 · switch off since 11-09: 9/22 (41%) on its last 6 cards, back on at 55%+ · same side: taking the over on every posted FP line on its cards hit 51% (211 lines), so it was level with it · needs a look: switched off');
// Early: no base yet, one card that isn't this one.
const early = { ...td, id: 'demo-r1', version: 80, title: 'Demo R1 unders → over', stat: 'ss_r1', side: 'over', status: 'early', h: 3, n: 4, cards: 1,
  recent: [{ key: 'a|b', date: '2026-11-15', h: 3, n: 4 }], sw: { on: true, h: 3, n: 4, cards: 1, changedAt: null } };
delete early.base;
assert.equal(ruleBoardLine(early, KEY), 'v80 Demo R1 unders → over (`demo-r1`): EARLY · the over hit 3 of 4 (75%) on 1 card since it shipped, promised 64% · no legs on this card · by card 11-15 3/4 · switch on: 3/4 (75%) on its last card, judged at 20 legs');
const wait = { ...early, id: 'demo-wait', version: 81, title: 'Demo waiting rule', status: 'wait', h: 0, n: 0, cards: 0, recent: [], sw: { on: true, h: 0, n: 0, cards: 0, changedAt: null } };
assert.equal(ruleBoardLine(wait, KEY), 'v81 Demo waiting rule (`demo-wait`): WAITING · no settled leg on its side yet, promised 64% · switch on: no legs yet, judged at 20 legs');

// The saved list: a bad store is no store, a bad entry drops out, and a base or switch
// that doesn't read drops out of its entry, which stays.
assert.equal(ruleBoardStore(null), null);
assert.equal(ruleBoardStore({ v: 2, list: [] }), null);
assert.equal(ruleBoardStore({ v: 1, list: {} }), null);
const store = ruleBoardStore({ v: 1, at: 5, settled: 6, list: [td,
  { ...td, id: 'bad-status', status: 'maybe' }, { ...td, id: 'bad-rec', h: 16 }, { ...td, id: 'bad-side', side: 'both' },
  { ...td, id: 'bad-card', recent: [{ key: 'a|b', date: '2026-11-01', h: 0, n: 0 }] }, { ...td, id: 'bad-frac', h: 1.5 }, null,
  { ...td, id: 'b-rate', base: { ...td.base, rate: 5.1 } }, { ...td, id: 'b-legs', base: { ...td.base, legs: 16 } }, { ...td, id: 'b-null', base: null },
  { ...td, id: 's-on', sw: { ...td.sw, on: 'yes' } }, { ...td, id: 's-rec', sw: { ...td.sw, h: 20 } }] });
assert.deepEqual(store.list.map(e => e.id), ['demo-td', 'b-rate', 'b-legs', 'b-null', 's-on', 's-rec']);
assert.deepEqual(store.list[0], td, 'a good entry is kept as saved');
assert.ok(store.list.slice(1, 4).every(e => !('base' in e) && e.sw), 'a bad base drops out; its switch stays');
assert.ok(store.list.slice(4).every(e => !('sw' in e) && e.base), 'a bad switch drops out; its base stays');
assert.equal(store.settled, 6);
assert.deepEqual(ruleFlags(store.list[1]), ['FAILING'], 'no base, no base flag');
// The laptop's storage hands objects back with their keys sorted: the same records in
// another key order are the same list, so a reload with nothing new writes nothing.
const sorted = (x) => Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x;
assert.notEqual(JSON.stringify(sorted([td])), JSON.stringify([td]), 'the key order really differs');
assert.equal(ruleBoardSame(sorted([td, early]), [td, early]), true);
assert.equal(ruleBoardSame([td, early], [early, td]), false, 'the rules in another order are another list');
assert.equal(ruleBoardSame([td], [{ ...td, h: 8 }]), false);
assert.equal(ruleBoardSame([td], [{ ...td, recent: td.recent.slice(1) }]), false);
assert.equal(ruleBoardSame([td], [{ ...td, sw: { ...td.sw, on: false } }]), false);
assert.equal(ruleBoardSame([early], [{ ...early, base: td.base }]), false, 'a new base is a change');

// The card recap lists them: the ones that need a look first, then the rest in the
// board's order, and the rules still waiting for a leg on one line.
const DAY = 86_400_000;
const cardTs = Date.UTC(2026, 10, 22);
const archive = [
  { event: 'UFC Fight Night: Demo vs. Card', fighter: 'A One', propType: 'SS', line: 30.5, result: 40, date: '2026-11-22' },
  { event: 'UFC Fight Night: Demo vs. Card', fighter: 'B Two', propType: 'SS', line: 25.5, result: 20, date: '2026-11-22' },
  { event: 'UFC Fight Night: Demo vs. Card', fighter: 'B Two', propType: 'TD', line: 1.5, result: null, date: '2026-11-22' },
];
const keyOf = (e) => { const m = String(e || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)/i); return m ? [m[1], m[2]].map(x => x.trim().split(/\s+/).pop().toLowerCase()).sort().join('|') : String(e || '').toLowerCase(); };
assert.equal(keyOf(archive[0].event), KEY);
const recapOf = (rules) => buildRecap({
  card: { event: archive[0].event, key: KEY, date: '2026-11-22', ts: cardTs, roster: ['A One', 'B Two'] },
  archive, keyOf, boardSnaps: [], leanSnaps: [], scout: {}, bd: {}, shadow: [], placed: {}, slips: {}, rules, now: cardTs + DAY,
});
const list = [ss, td, off, early, wait];
const fresh = recapOf({ v: 1, at: cardTs + DAY, settled: 2, list });
assert.equal(fresh.rules.current, true, 'a count that saw both settled results is current');
assert.deepEqual(fresh.rules.list, list);
const md = recapMarkdown(fresh);
const block = md.split('\n').filter(l => /Flip rules|^ {2}- (⚠ )?v\d|Waiting for a first/.test(l));
assert.match(block[0], /^- ⚑ Flip rules: each rule's side on every lean it flipped since it shipped \(and, while switched off, every lean it would have flipped\), all cards, with the Rule Scoreboard's status\. ⚠ marks the 2 that need a look: FAILING, switched off, or worse than taking its side on every posted line of its stat on its cards \(counted by the laptop 2026-11-23T00:00:00\.000Z\):$/);
assert.deepEqual(block.slice(1), [
  `  - ${ruleBoardLine(td, KEY)}`, `  - ${ruleBoardLine(off, KEY)}`, `  - ${ruleBoardLine(ss, KEY)}`, `  - ${ruleBoardLine(early, KEY)}`,
  '  - Waiting for a first settled leg: v81 Demo waiting rule (`demo-wait`)',
], 'flagged first, then the rest in order, waiting on one line');
assert.ok(!md.includes('before the newest results'), 'no stale note on a current count');
assert.match(recapMarkdown(recapOf({ v: 1, at: cardTs, settled: 2, list: [ss] })), /⚑ Flip rules: .*None needs a look: FAILING/);
assert.match(recapMarkdown(recapOf({ v: 1, at: cardTs, settled: 2, list: [td] })), /⚠ marks the one that needs a look/);
assert.match(recapMarkdown(recapOf({ v: 1, at: cardTs, settled: 2, list: [wait] })), /- ⚑ Flip rules: no settled leg on any rule's side yet \(counted by the laptop [^)]+\)\.\n {2}- Waiting for a first settled leg: v81/);
// Counted while the card was still settling.
const stale = recapOf({ v: 1, at: cardTs, settled: 1, list });
assert.equal(stale.rules.current, false);
assert.match(recapMarkdown(stale), /Flip rules: .*before the newest results came in: open the analyzer on the laptop and this recap rewrites itself/);
assert.equal(recapOf({ v: 1, at: cardTs, list }).rules.current, false, 'a store without the count is never current');
// A new record, status, card, switch or base rewrites the recap; the same list does not.
const sig = recapSig(fresh);
assert.equal(recapSig(recapOf({ v: 1, at: cardTs + 2 * DAY, settled: 2, list })), sig, 'a recount with nothing new keeps the file');
for (const [why, e] of [
  ['status', { ...td, status: 'behind' }], ['record', { ...td, h: 8, n: 16 }], ['card', { ...td, recent: [...td.recent.slice(0, -1), { key: KEY, date: '2026-11-22', h: 2, n: 3 }] }],
  ['switch', { ...td, sw: { ...td.sw, on: false } }], ['base', { ...td, base: { ...td.base, edge: -3 } }],
]) assert.notEqual(recapSig(recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [ss, e, off, early, wait] })), sig, `a new ${why} rewrites the recap`);
assert.notEqual(recapSig(stale), sig, 'a recount after the results rewrites the recap');
// A laptop on an older build saves no list: the recap is as it was.
const old = recapOf(undefined);
assert.equal(old.rules, null);
assert.ok(!recapMarkdown(old).includes('Flip rules'));
assert.equal(recapMarkdown(recapOf({ v: 1, at: 1, settled: 2, list: [] })).includes('Flip rules: no settled leg'), true, 'an empty list says so');

console.log('✓ rule-board: the status, card by card, the saved list, the recap line with its ⚠ and the card recap block');
