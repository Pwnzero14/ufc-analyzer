// MODEL v99 rule switch window · checks ruleWindow, decideRuleSwitch and ruleSwitchToGo
// (services/rule-switch.ts). Run after `npm run build`:
//   node dev/test-rule-switch.mjs
import assert from 'node:assert/strict';
import { ruleWindow, decideRuleSwitch, ruleSwitchToGo, RULE_SWITCH_CARDS, RULE_SWITCH_MIN_LEGS, RULE_SWITCH_ON_AT } from '../dist/services/rule-switch.js';

assert.equal(RULE_SWITCH_CARDS, 10);
assert.equal(RULE_SWITCH_MIN_LEGS, 20);
assert.equal(RULE_SWITCH_ON_AT, 55);

// `cards` cards, one a week from Jan 3, each with `perCard` legs; hit(i, j) says which hit.
const legsOn = (cards, perCard, hit = () => true) => {
  const out = [];
  for (let i = 0; i < cards; i++) {
    const date = new Date(Date.UTC(2026, 0, 3 + 7 * i)).toISOString().slice(0, 10);
    const n = typeof perCard === 'function' ? perCard(i) : perCard;
    for (let j = 0; j < n; j++) out.push({ ek: `card${i}`, date, hit: hit(i, j) });
  }
  return out;
};
// The v69 window, for comparison: the last 10 cards, whatever they hold.
const oldWindow = (legs) => {
  const by = new Map();
  for (const l of legs) { const c = by.get(l.ek) || { date: l.date, h: 0, n: 0 }; by.set(l.ek, c); c.n++; if (l.hit) c.h++; }
  const last = [...by.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-10);
  return { h: last.reduce((t, c) => t + c.h, 0), n: last.reduce((t, c) => t + c.n, 0), cards: last.length };
};

// No legs: an empty window.
assert.deepEqual(ruleWindow([]), { h: 0, n: 0, cards: 0 });

// Under 10 cards: every card, same as before.
for (const [cards, per] of [[1, 1], [4, 2], [6, 4], [10, 1]]) {
  const legs = legsOn(cards, per, (i, j) => (i + j) % 2 === 0);
  assert.deepEqual(ruleWindow(legs), oldWindow(legs), `${cards} cards of ${per}`);
}

// A rule that fires often: 10 cards hold 20+ legs, so the window stops at 10 cards.
{
  const legs = legsOn(14, 4);
  assert.deepEqual(ruleWindow(legs), { h: 40, n: 40, cards: 10 });
  assert.deepEqual(ruleWindow(legs), oldWindow(legs));
}
// Exactly 20 legs in the last 10 cards: still 10 cards.
assert.equal(ruleWindow(legsOn(15, 2)).cards, 10);

// A rule that fires once a card: the last 10 hold 10 legs, so it counts back to 20 cards.
{
  const legs = legsOn(25, 1);
  assert.deepEqual(oldWindow(legs), { h: 10, n: 10, cards: 10 });
  assert.deepEqual(ruleWindow(legs), { h: 20, n: 20, cards: 20 });
}
// Counting back stops at the card that brings it to 20 legs, and never past the first card.
{
  const legs = legsOn(18, (i) => (i < 3 ? 5 : 1)); // 15 + 15 = 30 legs
  // newest 15 cards hold 15 legs; the 16th back (index 2) holds 5 → 20.
  assert.deepEqual(ruleWindow(legs), { h: 20, n: 20, cards: 16 });
  const few = legsOn(14, 1);
  assert.deepEqual(ruleWindow(few), { h: 14, n: 14, cards: 14 });
}
// Order follows the card date, not the order legs come in.
{
  const legs = legsOn(25, 1, (i) => i >= 20).reverse();
  assert.deepEqual(ruleWindow(legs), { h: 5, n: 20, cards: 20 });
}

// The case v99 is for: a rule hitting about a third of its legs, one leg a card, could never
// switch off before, because its last 10 cards only ever held 10 legs.
{
  const legs = legsOn(25, 1, (i) => i % 3 === 0); // 9 of 25 hit, newest 20 hold 7
  const was = decideRuleSwitch({ on: true, changedAt: null, h: 0, n: 0, cards: 0 }, oldWindow(legs), '2026-11-27T00:00:00.000Z');
  assert.equal(was.on, true);
  const now = decideRuleSwitch({ on: true, changedAt: null, h: 0, n: 0, cards: 0 }, ruleWindow(legs), '2026-11-27T00:00:00.000Z');
  assert.deepEqual(now, { on: false, changedAt: '2026-11-27T00:00:00.000Z', h: 7, n: 20, cards: 20 });
}

// decideRuleSwitch keeps its v69 marks: off at 50% or less with 20+ legs, back on at 55%+.
{
  const t = '2026-11-27T00:00:00.000Z';
  const on = { on: true, changedAt: null, h: 0, n: 0, cards: 0 };
  const off = { on: false, changedAt: '2026-11-15T00:00:00.000Z', h: 0, n: 0, cards: 0 };
  assert.equal(decideRuleSwitch(on, { h: 10, n: 20, cards: 10 }, t).on, false);
  assert.equal(decideRuleSwitch(on, { h: 11, n: 20, cards: 10 }, t).on, true);
  assert.equal(decideRuleSwitch(on, { h: 0, n: 19, cards: 10 }, t).on, true); // too few legs
  assert.equal(decideRuleSwitch(undefined, { h: 0, n: 19, cards: 19 }, t).on, true);
  assert.equal(decideRuleSwitch(off, { h: 11, n: 20, cards: 10 }, t).on, true); // 55%
  const stay = decideRuleSwitch(off, { h: 10, n: 19, cards: 10 }, t);
  assert.deepEqual(stay, { on: false, changedAt: '2026-11-15T00:00:00.000Z', h: 10, n: 19, cards: 10 });
  assert.equal(decideRuleSwitch(off, { h: 21, n: 40, cards: 10 }, t).on, false); // 52.5%: stays off
  assert.equal(decideRuleSwitch(on, { h: 21, n: 40, cards: 10 }, t).on, true); // 52.5%: stays on
  assert.equal(decideRuleSwitch(on, { h: 10, n: 20, cards: 10 }, t).changedAt, t);
}

// ruleSwitchToGo: legs to go, and about how many cards at the rule's pace since it shipped.
assert.deepEqual(ruleSwitchToGo(8, 4), { legs: 12, cards: 6 });   // 2 a card
assert.deepEqual(ruleSwitchToGo(12, 5), { legs: 8, cards: 4 });   // 2.4 a card → 3.33, rounded up
assert.deepEqual(ruleSwitchToGo(1, 6), { legs: 19, cards: 114 });
assert.deepEqual(ruleSwitchToGo(0, 6), { legs: 20, cards: null }); // hasn't fired yet
assert.deepEqual(ruleSwitchToGo(3, 0), { legs: 17, cards: null });
assert.deepEqual(ruleSwitchToGo(20, 9), { legs: 0, cards: 0 });
assert.deepEqual(ruleSwitchToGo(31, 9), { legs: 0, cards: 0 });

console.log('✓ rule switch window: 10 cards, further back until 20 legs; marks unchanged');
