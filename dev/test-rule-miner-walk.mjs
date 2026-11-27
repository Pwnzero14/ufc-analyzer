// 11-27 · checks the Rule Miner's walk-forward check (services/rule-miner.ts): each rule's
// record is the 🧪 Rule tester's walk-forward (rtWalkForward), and a survivor the
// walk-forward judges and finds no better than the side alone is not adopted.
// Run after `npm run build`:
//   node dev/test-rule-miner-walk.mjs
import assert from 'node:assert/strict';
import { minedWalk, minedWalkCall, minedWalkEdge, minedAdoptable } from '../dist/services/rule-miner.js';
import { rtWalkForward, RT_MIN } from '../dist/services/rule-test.js';

// 20 cards of TD lines. On every card the under hits 3 of 10 at 0.5, 7 of 10 at 1.5 and
// 9 of 10 at 2.5: 19 of 30 (63%) for the side alone.
const obs = [];
for (let c = 0; c < 20; c++) {
  const date = `2026-${String(1 + Math.floor(c / 2)).padStart(2, '0')}-${c % 2 ? '20' : '06'}`;
  for (const [line, hits] of [[0.5, 3], [1.5, 7], [2.5, 9]]) {
    for (let i = 0; i < 10; i++) {
      obs.push({
        card: `card ${c}`, event: `Card ${c}`, date, fighter: `F${c}-${line}-${i}`, opp: 'X', stat: 'td', line, open: null,
        result: i < hits ? line - 0.5 : line + 0.5,
        // A number only one fighter a card has: too few plays for the walk-forward to judge.
        own: line === 2.5 && i === 0 ? { ss: 30 } : {}, oppLines: {}, ft: null, model: null, conf: null,
      });
    }
  }
}
const rule = (conds, model = 'any') => ({ stat: 'td', side: 'under', conds, model, minConf: null });

// Ahead: "line 1.5 or over" refits to 2.5 or over on the cards before each card (90%).
const up = rule([{ field: 'line', op: '>=', value: 1.5 }]);
const wUp = minedWalk(obs, up);
const raw = rtWalkForward(obs, up);
assert.deepEqual(wUp, { cards: raw.cards, wf: { hit: raw.wf.hit, miss: raw.wf.miss }, side: { hit: raw.side.hit, miss: raw.side.miss } }, 'minedWalk is the Rule tester’s walk-forward');
assert.equal(wUp.cards, 14);
assert.deepEqual(wUp.wf, { hit: 9 * 14, miss: 14 });
assert.deepEqual(wUp.side, { hit: 19 * 14, miss: 11 * 14 });
assert.equal(minedWalkEdge(wUp), 90 - 63);
assert.equal(minedWalkCall(wUp), 'ahead');
assert.equal(minedAdoptable(wUp), true);

// Not ahead: no "line X or under" cut beats the side, so the refit takes every line (63%).
const down = rule([{ field: 'line', op: '<=', value: 1.5 }]);
const wDown = minedWalk(obs, down);
assert.deepEqual(wDown.wf, wDown.side);
assert.equal(minedWalkEdge(wDown), 0);
assert.equal(minedWalkCall(wDown), 'behind');
assert.equal(minedAdoptable(wDown), false, 'a survivor no better than the side walk-forward is not adopted');

// A rounded point counts: 64% walk-forward against 63% is ahead, 63.4% against 63.1% isn't.
assert.equal(minedWalkCall({ cards: 10, wf: { hit: 64, miss: 36 }, side: { hit: 63, miss: 37 } }), 'ahead');
assert.equal(minedWalkCall({ cards: 10, wf: { hit: 634, miss: 366 }, side: { hit: 631, miss: 369 } }), 'behind');
assert.equal(minedWalkCall({ cards: 10, wf: { hit: 50, miss: 50 }, side: { hit: 63, miss: 37 } }), 'behind');

// Too few plays: the number is only on one fighter a card, so the refit waits until 15
// earlier cards have it and then grades 5 plays. The held-out cards decide alone.
const thin = rule([{ field: 'own:ss', op: '<=', value: 40 }]);
const wThin = minedWalk(obs, thin);
assert.equal(wThin.cards, 5);
assert.ok(wThin.wf.hit + wThin.wf.miss < RT_MIN);
assert.equal(minedWalkCall(wThin), 'few');
assert.equal(minedAdoptable(wThin), true);

// No number to refit (only "the model leans the other way"): no walk-forward, adoptable.
assert.equal(minedWalk(obs, rule([], 'against')), null);
assert.equal(minedWalkCall(null), 'none');
assert.equal(minedWalkCall(undefined), 'none');
assert.equal(minedAdoptable(null), true);

console.log('✓ rule miner walk-forward: the Rule tester’s record, ahead adopts, not ahead doesn’t, too few or no number leaves the held-out cards to decide');
