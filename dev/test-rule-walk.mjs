// Rule Tester walk-forward cuts (idea 5, 11-27) · checks rtWalkForward
// (services/rule-test.ts). Run after `npm run build`:
//   node dev/test-rule-walk.mjs
import assert from 'node:assert/strict';
import { rtWalkForward, runRule, RT_WF_WARMUP, RT_WF_MAX_FIELDS, RT_WF_PRIOR, RT_MIN } from '../dist/services/rule-test.js';

assert.equal(RT_WF_WARMUP, 6);
assert.equal(RT_WF_MAX_FIELDS, 2);
assert.equal(RT_WF_PRIOR, 10);

// A seeded random source, so every run builds the same cards.
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** `cards` weekly cards of `per` SS props each. `under(line, card, rand)` says whether the
 *  result lands under the line; opp lines and a won flag ride along for the extra fields. */
function build(cards, per, under, seed = 7) {
  const r = rng(seed), out = [];
  for (let c = 0; c < cards; c++) {
    const date = new Date(Date.UTC(2026, 3, 4 + 7 * c)).toISOString().slice(0, 10);
    for (let i = 0; i < per; i++) {
      const line = 20.5 + Math.floor(r() * 40); // 20.5 to 59.5
      const opp = 20.5 + Math.floor(r() * 40);
      const won = r() < 0.5 ? 1 : 0;
      const u = under(line, c, r, opp);
      out.push({ card: `c${c}`, event: `Card ${c}`, date, fighter: `F${c}-${i}`, opp: `O${c}-${i}`, stat: 'ss', line, open: line, result: u ? line - 5 : line + 5,
        own: { ss: line }, oppLines: { ss: opp }, ft: null, model: null, conf: null, fx: { 'in:won': won } });
    }
  }
  return out;
}
const rule = (conds, side = 'under') => ({ stat: 'ss', side, conds, model: 'any', minConf: null });
const sum = (cards, k) => cards.filter(c => c.cuts).reduce((t, c) => ({ hit: t.hit + c[k].hit, miss: t.miss + c[k].miss, push: t.push + c[k].push }), { hit: 0, miss: 0, push: 0 });

// No number to refit: no conditions, or only a yes/no field.
{
  const obs = build(10, 20, () => true);
  assert.equal(rtWalkForward(obs, rule([])), null);
  assert.equal(rtWalkForward(obs, rule([{ field: 'in:won', op: '>=', value: 1 }])), null);
}

// The warm-up: 6 cards or fewer leaves nothing to grade.
{
  const obs = build(6, 20, () => true);
  const w = rtWalkForward(obs, rule([{ field: 'line', op: '>=', value: 40.5 }]));
  assert.equal(w.cards, 0);
  assert.deepEqual(w.wf, { hit: 0, miss: 0, push: 0 });
}

// A real edge: high lines go under 85% of the time, low ones 40%, on every card. The refit
// finds a high cut from the warm-up on and keeps the edge out of sample.
{
  const obs = build(24, 30, (line, c, r) => r() < (line >= 40 ? 0.85 : 0.4));
  const r0 = rule([{ field: 'line', op: '>=', value: 40.5 }]);
  const w = rtWalkForward(obs, r0);
  assert.equal(w.warmup, 6);
  assert.equal(w.cards, 18);
  assert.equal(w.skipped, 0);
  assert.deepEqual(w.fields, [0]);
  assert.ok(w.latest && w.latest[0] >= 36 && w.latest[0] <= 56, `latest cut ${w.latest}`);
  for (const c of w.byCard) assert.ok(c.cuts && c.cuts[0] >= 30, `card ${c.date} cut ${c.cuts}`);
  const p = (t) => t.hit / (t.hit + t.miss);
  assert.ok(p(w.wf) > p(w.side) + 0.15, 'the refit beats the side');
  assert.equal(w.verdict, 'beats');
  // The totals are the cards' sums, and the side and the typed cut use the same cards.
  assert.deepEqual(w.wf, sum(w.byCard, 'wf'));
  assert.deepEqual(w.fixed, sum(w.byCard, 'fixed'));
  assert.deepEqual(w.side, sum(w.byCard, 'side'));
  const graded = new Set(w.byCard.map(c => c.date));
  const typed = runRule(obs.filter(o => graded.has(o.date)), r0);
  assert.deepEqual({ hit: typed.hit, miss: typed.miss }, { hit: w.fixed.hit, miss: w.fixed.miss });
  assert.deepEqual({ hit: typed.base.hit, miss: typed.base.miss }, { hit: w.side.hit, miss: w.side.miss });
  // Newest card first, like runRule's card list.
  assert.ok(w.byCard[0].date > w.byCard[w.byCard.length - 1].date);
}

// Hindsight: the edge flips halfway (high lines go under early, low lines late). A cut typed
// after seeing the whole season ("line 30.5 or under", the late pattern) looks fine on the
// late cards, but the refit only knows what came before each card, so it keeps chasing the
// early pattern and trails.
{
  const obs = build(24, 30, (line, c, r) => r() < (c < 14 ? (line >= 40 ? 0.85 : 0.35) : (line <= 30 ? 0.85 : 0.35)));
  const w = rtWalkForward(obs, rule([{ field: 'line', op: '<=', value: 30.5 }]));
  // Before card 14 the best "or under" cut is a loose one (high lines are what go under).
  const early = w.byCard.filter(c => c.date < obs.find(o => o.card === 'c14').date);
  assert.ok(early.every(c => c.cuts && c.cuts[0] >= 40), `early cuts ${early.map(c => c.cuts).join(' ')}`);
  const p = (t) => t.hit / (t.hit + t.miss);
  assert.ok(p(w.wf) < p(w.fixed), 'the refit trails the typed cut picked with hindsight');
}

// Blind to the card it grades: changing card 10's results changes no cut up to card 10.
{
  const base = build(14, 25, (line, c, r) => r() < (line >= 45 ? 0.8 : 0.45));
  const flipped = base.map(o => (o.card === 'c10' ? { ...o, result: o.result < o.line ? o.line + 5 : o.line - 5 } : o));
  const r0 = rule([{ field: 'line', op: '>=', value: 45.5 }]);
  const a = rtWalkForward(base, r0).byCard.slice().reverse(), b = rtWalkForward(flipped, r0).byCard.slice().reverse();
  for (let i = 0; i <= 10 - RT_WF_WARMUP; i++) assert.deepEqual(a[i].cuts, b[i].cuts, `card ${a[i].date}`);
  assert.notDeepEqual(a[10 - RT_WF_WARMUP].wf, b[10 - RT_WF_WARMUP].wf); // card 10 itself grades differently
}

// Too few plays before a card: that card is listed with no cut, and left out of all three
// totals, so the refit, the typed cut and the side cover the same cards.
{
  const obs = build(9, 2, () => true); // 2 props a card: 12 and 14 plays before cards 6 and 7
  const w = rtWalkForward(obs, rule([{ field: 'line', op: '>=', value: 20.5 }]));
  assert.equal(w.byCard.length, 3);
  assert.equal(w.cards, 1);
  assert.ok(RT_MIN > 14);
  assert.equal(w.skipped, 2);
  const skipped = w.byCard.filter(c => !c.cuts);
  assert.deepEqual(skipped.map(c => c.event), ['Card 7', 'Card 6']);
  for (const c of skipped) { assert.equal(c.wf.hit + c.wf.miss, 0); assert.equal(c.side.hit, 2); assert.equal(c.fixed.hit, 2); }
  assert.ok(w.byCard[0].cuts, 'card 8 has 16 plays before it');
  assert.deepEqual(w.side, { hit: 2, miss: 0, push: 0 }); // card 8 alone
  assert.deepEqual(w.fixed, w.side);
}

// A skipped early card that went badly can't make the refit look ahead: with one line on
// every prop, the refit takes every prop on each card it grades, so it ties the side.
{
  const obs = build(26, 2, (line, c) => c >= 8).map(o => ({ ...o, line: 30.5, own: { ss: 30.5 }, result: o.result < o.line ? 25.5 : 35.5 }));
  const w = rtWalkForward(obs, rule([{ field: 'line', op: '>=', value: 30.5 }]));
  assert.equal(w.skipped, 2); // cards 6 and 7 (both missed) have 12 and 14 plays before them
  assert.equal(w.cards, 18);
  assert.deepEqual(w.wf, { hit: 36, miss: 0, push: 0 });
  assert.deepEqual(w.side, w.wf);
  assert.notEqual(w.verdict, 'beats');
  assert.equal(w.gap, 0);
}

// A yes/no condition stays as typed; two numbers are both refit; a third stays as typed.
{
  const obs = build(16, 30, (line, c, r, opp) => r() < (line >= 40 && opp <= 40 ? 0.85 : 0.45));
  const w2 = rtWalkForward(obs, rule([{ field: 'in:won', op: '>=', value: 1 }, { field: 'line', op: '>=', value: 40.5 }, { field: 'opp:ss', op: '<=', value: 40.5 }]));
  assert.deepEqual(w2.fields, [1, 2]);
  assert.equal(w2.latest.length, 2);
  for (const c of w2.byCard) {
    // every refit play is a won fight: the yes/no condition still applies
    const plays = obs.filter(o => o.date === c.date && o.fx['in:won'] === 1 && c.cuts && o.line >= c.cuts[0] && o.oppLines.ss <= c.cuts[1]);
    assert.equal(plays.length, c.wf.hit + c.wf.miss + c.wf.push);
  }
  const w3 = rtWalkForward(obs, rule([{ field: 'line', op: '>=', value: 40.5 }, { field: 'opp:ss', op: '<=', value: 40.5 }, { field: 'own:ss', op: '>=', value: 25.5 }]));
  assert.deepEqual(w3.fields, [0, 1]);
}

console.log('✓ walk-forward cuts: blind to each card it grades, warm-up, skips left out of every total, same-card totals, fixed yes/no fields');
