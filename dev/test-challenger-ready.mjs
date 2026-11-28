// 11-27 · checks the ready-for-your-call marker (services/challenger-ready.ts): a tracked
// Challenger is ready at 40 settled legs where it differs from the live lean, with its
// record by third of its cards, and the card recap lists the laptop's saved list.
// Run after `npm run build`:
//   node dev/test-challenger-ready.mjs
import assert from 'node:assert/strict';
import { CHAL_READY_N, chalThirds, chalThirdAhead, chalReady, chalStatus, chalReadyStore, chalReadyLine, chalSettledRows, chalBaseClause, chalPartsClause } from '../dist/services/challenger-ready.js';
import { buildRecap, recapMarkdown, recapSig } from '../dist/services/card-recap.js';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 8, 5);
/** `hits` of `n` legs on card c (one week apart). */
const card = (c, n, hits) => Array.from({ length: n }, (_, i) => ({ card: `card ${c}`, ts: T0 + c * 7 * DAY, hit: i < hits }));

// Thirds: card i of N goes to third min(2, floor(3i/N)), oldest first, whatever order the legs come in.
const three = [...card(2, 10, 7), ...card(0, 10, 2), ...card(1, 10, 5)];
assert.deepEqual(chalThirds(three), [{ h: 2, n: 10 }, { h: 5, n: 10 }, { h: 7, n: 10 }], 'three cards: one a third, oldest first');
assert.deepEqual(chalThirds([...card(0, 4, 1), ...card(1, 4, 2), ...card(2, 4, 3), ...card(3, 4, 4)]), [{ h: 3, n: 8 }, { h: 3, n: 4 }, { h: 4, n: 4 }], 'four cards go 2, 1, 1');
assert.deepEqual(chalThirds([...card(0, 5, 5), ...card(1, 5, 0)]), [{ h: 5, n: 5 }, { h: 0, n: 5 }, { h: 0, n: 0 }], 'two cards leave the last third empty');
const nine = Array.from({ length: 9 }, (_, c) => card(c, 2, 1)).flat();
assert.deepEqual(chalThirds(nine).map(t => t.n), [6, 6, 6], 'nine cards: three a third');
// Two cards on the same time sort by key, so the split never depends on the log's order.
const tie = [{ card: 'b', ts: T0, hit: true }, { card: 'a', ts: T0, hit: false }, { card: 'c', ts: T0 + DAY, hit: true }];
assert.deepEqual(chalThirds(tie), [{ h: 0, n: 1 }, { h: 1, n: 1 }, { h: 1, n: 1 }], 'same-time cards sort by key');

// Ahead in a third means more hits than misses there.
assert.equal(chalThirdAhead({ h: 6, n: 10 }), true);
assert.equal(chalThirdAhead({ h: 5, n: 10 }), false, 'a tie is not ahead');
assert.equal(chalThirdAhead({ h: 0, n: 0 }), false, 'an empty third is not ahead');

// Ready at 40 legs where it differs from the live lean, not 39.
assert.equal(CHAL_READY_N, 40);
assert.equal(chalReady([...card(0, 20, 10), ...card(1, 19, 10)]), null, '39 legs is not ready');
assert.equal(chalReady([]), null, 'no legs');
const r = chalReady([...card(0, 14, 4), ...card(1, 13, 4), ...card(2, 13, 6)]);
assert.deepEqual(r, { h: 14, n: 40, cards: 3, thirds: [{ h: 4, n: 14 }, { h: 4, n: 13 }, { h: 6, n: 13 }], ahead: 0, through: T0 + 14 * DAY });
assert.equal(chalReady(three, 30)?.ahead, 1, 'only the newest third (7 of 10) is ahead');

// The board's verdict at 40 legs: z = (h − 20) / √10, 1.28 either way.
assert.equal(chalStatus(25, 40, true), 'on');
assert.equal(chalStatus(25, 40, false), 'lucky', 'a lead the luck gate does not keep');
assert.equal(chalStatus(24, 40, true), 'behind');
assert.equal(chalStatus(16, 40, false), 'behind');
assert.equal(chalStatus(15, 40, false), 'fail');

// The saved list: a bad store is no store, and a bad entry drops out.
const entry = { id: 'demo-under', tag: 'BASE', title: 'Demo → under', status: 'fail', ...r };
assert.equal(chalReadyStore(null), null);
assert.equal(chalReadyStore({ v: 2, list: [] }), null);
assert.equal(chalReadyStore({ v: 1, at: 5, settled: 6, list: 'x' }), null);
const kept = chalReadyStore({ v: 1, at: 5, settled: 6, list: [entry, { id: 'bad', h: 1, n: 0, thirds: [], status: 'fail' }, { ...entry, id: 'odd', status: 'maybe' }] });
assert.deepEqual(kept?.list.map(e => e.id), ['demo-under']);
assert.equal(kept?.settled, 6);
// Settled results are counted the way the recap counts a settled fighter: a number, not null.
assert.equal(chalSettledRows([{ result: 4 }, { result: 0 }, { result: '12' }, { result: null }, { result: 'x' }, {}, null]), 3);
assert.equal(chalSettledRows('nope'), 0);
assert.equal(chalReadyLine(entry), 'BASE Demo → under (`demo-under`): 14–26 (35%) where it differs from the live lean, on 3 cards · by third 4/14, 4/13, 6/13, ahead in 0 of 3 · LOSING');
assert.match(chalReadyLine({ ...entry, thirds: [{ h: 30, n: 40 }, { h: 0, n: 0 }, { h: 0, n: 0 }], cards: 1 }), /on 1 card · by third 30\/40, —, —/);

// Its same-side base rides on the entry: the recap line gives it beside the record.
const base = { rate: 0.412, edge: -6, lines: 608, legs: 40 };
const based = { ...entry, base };
assert.equal(chalReadyLine(based), `${chalReadyLine(entry)} · same side: taking its side on every posted line of its stats on its cards hit 41% (608 lines), so it did 6 points worse`);
assert.equal(chalBaseClause({ ...base, edge: 1 }, 40), 'taking its side on every posted line of its stats on its cards hit 41% (608 lines), so it did 1 point better');
assert.equal(chalBaseClause({ ...base, edge: 0, lines: 1 }, 40), 'taking its side on every posted line of its stats on its cards hit 41% (1 line), so it was level with it');
assert.equal(chalBaseClause({ ...base, legs: 31 }, 40), 'taking its side on every posted line of its stats on its cards hit 41% (608 lines), so on the 31 of its 40 legs with a posted line it did 6 points worse', 'legs with no posted line are left out of the comparison');
// A base that doesn't read drops out; its entry stays.
const mixedStore = chalReadyStore({ v: 1, at: 5, settled: 6, list: [based, { ...entry, id: 'b-rate', base: { ...base, rate: 4.1 } }, { ...entry, id: 'b-legs', base: { ...base, legs: 41 } }, { ...entry, id: 'b-null', base: null }, { ...entry, id: 'b-none', base: { ...base, lines: 0 } }] });
assert.deepEqual(mixedStore.list.map(e => e.id), ['demo-under', 'b-rate', 'b-legs', 'b-null', 'b-none']);
assert.deepEqual(mixedStore.list[0].base, base, 'a good base is kept as saved');
assert.ok(mixedStore.list.slice(1).every(e => !('base' in e)), 'a rate over 1, more legs than it has, null or no lines: no base');
assert.equal(chalReadyLine(mixedStore.list[1]), chalReadyLine({ ...entry, id: 'b-rate' }), 'no base, no clause');

// Calling more than one stat: its split by stat rides on its base, most legs first.
const parts = [{ stat: 'ss', side: 'under', hit: 9, legs: 20, rate: 0.49 }, { stat: 'ft', side: 'under', hit: 2, legs: 12, rate: 0.214 }, { stat: 'ctrl', side: 'under', hit: 5, legs: 8, rate: 0.46 }];
const split = { ...entry, base: { ...base, parts } };
assert.equal(chalPartsClause(parts), 'SS under 9/20 (45%) against 49%, FT under 2/12 (17%) against 21%, CTRL under 5/8 (63%) against 46%');
assert.equal(chalReadyLine(split), `${chalReadyLine(based)} · by stat: ${chalPartsClause(parts)}`);
assert.equal(chalReadyLine({ ...entry, base: { ...base, parts: [{ stat: 'ss', side: 'under', hit: 14, legs: 40, rate: 0.41 }] } }), chalReadyLine(based), 'one stat: the split is its whole record, so no clause');
assert.equal(chalPartsClause([{ stat: 'ss_r1', side: 'over', hit: 3, legs: 4, rate: 0.5 }]), 'R1 SS over 3/4 (75%) against 50%');
// A split that doesn't add up to its legs, or has a bad part, drops out of its base; the base stays.
const splitStore = chalReadyStore({ v: 1, at: 5, settled: 6, list: [split,
  { ...split, id: 'p-sum', base: { ...base, parts: parts.slice(1) } },
  { ...split, id: 'p-hit', base: { ...base, parts: [{ ...parts[0], hit: 21 }, ...parts.slice(1)] } },
  { ...split, id: 'p-side', base: { ...base, parts: [{ ...parts[0], side: 'both' }, ...parts.slice(1)] } },
  { ...split, id: 'p-none', base: { ...base, parts: [] } }] });
assert.deepEqual(splitStore.list[0].base.parts, parts, 'a split that adds up is kept as saved');
assert.ok(splitStore.list.slice(1).every(e => e.base && !('parts' in e.base) && e.base.lines === 608), 'a bad split leaves the base without it');

// The card recap carries the list and says whether the count saw every settled result.
const cardTs = T0 + 21 * DAY;
const archive = [
  { event: 'Demo Card', fighter: 'A One', propType: 'SS', line: 30.5, result: 40, date: '2026-09-26' },
  { event: 'Demo Card', fighter: 'B Two', propType: 'SS', line: 25.5, result: 20, date: '2026-09-26' },
  { event: 'Demo Card', fighter: 'B Two', propType: 'TD', line: 1.5, result: null, date: '2026-09-26' },
];
const recapOf = (ready) => buildRecap({
  card: { event: 'Demo Card', key: 'demo card', date: '2026-09-26', ts: cardTs, roster: ['A One', 'B Two'] },
  archive, keyOf: (e) => String(e || '').toLowerCase(), boardSnaps: [], leanSnaps: [], scout: {}, bd: {}, shadow: [], placed: {}, slips: {},
  ready, now: cardTs + DAY,
});
const fresh = recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [entry] });
assert.equal(fresh.ready.current, true, 'a count that saw both settled results is current');
const md = recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [based] }));
assert.ok(md.includes(`  - ${chalReadyLine(based)}`), 'the recap line carries its same-side base');
assert.match(md, /LOSING · same side: taking its side on every posted line of its stats on its cards hit 41% \(608 lines\), so it did 6 points worse/);
assert.notEqual(recapSig(fresh), recapSig(recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [based] })), 'a new base rewrites the recap');
const mdSplit = recapMarkdown(recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [split] }));
assert.ok(mdSplit.includes(`  - ${chalReadyLine(split)}`), 'the recap line carries the split by stat');
assert.match(mdSplit, /so it did 6 points worse · by stat: SS under 9\/20 \(45%\) against 49%, FT under 2\/12/);
assert.notEqual(recapSig(recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [split] })), recapSig(recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [{ ...split, base: { ...base, parts: [{ ...parts[0], hit: 10 }, { ...parts[1], hit: 1 }, parts[2]] } }] })), 'a new split rewrites the recap');
const mdPlain = recapMarkdown(fresh);
assert.ok(mdPlain.includes(`  - ${chalReadyLine(entry)}`) && !mdPlain.includes('same side'), 'a store from before the base: the line as it was');
assert.match(md, /- ⚑ Ready for your call: tracked Challengers with 40\+ settled legs where they differ from the live lean, all cards \(counted by the laptop /);
assert.ok(mdPlain.includes(`  - ${chalReadyLine(entry)}`), 'one line per ready Challenger');
assert.ok(!md.includes('before the newest results'), 'no stale note on a current count');
// Counted with the analyzer open for the first fight, then closed before the second settled.
const stale = recapOf({ v: 1, at: cardTs, settled: 1, list: [entry] });
assert.equal(stale.ready.current, false, 'a count taken while the card was still settling');
assert.match(recapMarkdown(stale), /before the newest results came in: open the analyzer on the laptop and this recap rewrites itself/);
assert.equal(recapOf({ v: 1, at: cardTs, list: [entry] }).ready.current, false, 'a store without the count is never current');
assert.notEqual(recapSig(fresh), recapSig(stale), 'a recount rewrites the recap');
const none = recapOf({ v: 1, at: cardTs + DAY, settled: 2, list: [] });
assert.match(recapMarkdown(none), /- ⚑ Ready for your call: none yet\. A tracked Challenger needs 40 settled legs/);
const old = recapOf(undefined);
assert.equal(old.ready, null, 'a laptop on an older build saves no list');
assert.ok(!recapMarkdown(old).includes('Ready for your call'));

console.log('✓ challenger-ready: thirds, the 40-leg mark, the verdict, the saved list, its same-side base, its split by stat and the card recap');
