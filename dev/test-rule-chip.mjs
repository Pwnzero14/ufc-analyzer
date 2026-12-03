// 11-28 · checks the live record on a flipped pick (services/rule-board.ts ruleChip): the
// chip beside a flip rule's reason gives the rule's record since it shipped and its
// status from the saved list, with ⚠ when it needs a look. Also checks that every flip
// rule tags the reason it adds, so each pick it flips gets the chip.
// Made-up numbers throughout. Run after `npm run build`:
//   node dev/test-rule-chip.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parlayRuleChip, ruleChip } from '../dist/services/rule-board.js';

const NB = ' ';
const base = { id: 'v64-td', version: 64, title: 'Weak TD overs → under', stat: 'td', side: 'under', promise: 66, recent: [] };

// FAILING and worse than its same-side base: red, ⚠, both reasons named.
let c = ruleChip({ ...base, status: 'fail', h: 6, n: 12, cards: 5, sw: { on: true, h: 6, n: 12, cards: 5, changedAt: null }, base: { rate: 0.554, edge: -5, lines: 228, legs: 12 } });
assert.equal(c.text, `⚠${NB}v64 live 6/12 ·${NB}FAILING`);
assert.equal(c.tone, 'fail');
assert.equal(c.warn, true);
assert.equal(c.tip, 'v64 Weak TD overs → under: FAILING on the Rule Scoreboard. Since it shipped the under hit 6 of 12 (50%) on 5 cards; it promised 66%. Taking the under on every posted TD line on its cards hit 55%, so it did 5 points worse. The switch judges it at 20 legs. Needs a look: FAILING, worse than its same-side base. Display only: the pick keeps its side.');

// EARLY with no base yet: no ⚠.
c = ruleChip({ ...base, id: 'v64-ss', stat: 'ss', title: 'Weak SS overs → under', promise: 58, status: 'early', h: 4, n: 8, cards: 4, sw: { on: true, h: 4, n: 8, cards: 4, changedAt: null } });
assert.equal(c.text, `v64 live 4/8 ·${NB}EARLY`);
assert.equal(c.warn, false);
assert.equal(c.tone, 'early');
assert.ok(c.tip.includes('the under hit 4 of 8 (50%) on 4 cards; it promised 58%.'));
assert.ok(!c.tip.includes('Needs a look'));

// WAITING: no record to give.
c = ruleChip({ ...base, id: 'v89', version: 89, stat: 'fp', title: 'FP overs on the fantasy underdog → under', promise: 69, status: 'wait', h: 0, n: 0, cards: 0 });
assert.equal(c.text, `v89 ·${NB}WAITING`);
assert.equal(c.tip, 'v89 FP overs on the fantasy underdog → under: WAITING on the Rule Scoreboard. No settled leg on its side yet; it promised 69%. Display only: the pick keeps its side.');

// ON TRACK and ahead of its base; one card; the switch past 20 legs.
c = ruleChip({ ...base, id: 'v93-ss', version: 93, stat: 'ss', side: 'over', title: 'Role swing vs hittable opponent → SS over', promise: 67, status: 'on', h: 15, n: 22, cards: 1, sw: { on: true, h: 15, n: 22, cards: 1, changedAt: null }, base: { rate: 0.41, edge: 27, lines: 40, legs: 22 } });
assert.equal(c.text, `v93 live 15/22 ·${NB}ON TRACK`);
assert.equal(c.warn, false);
assert.ok(c.tip.includes('the over hit 15 of 22 (68%) on 1 card;'));
assert.ok(c.tip.includes('Taking the over on every posted SS line on its cards hit 41%, so it did 27 points better.'));
assert.ok(c.tip.includes('The switch turns it off at 50% or less.'));

// BEHIND but worse than its base: ⚠ for the base alone; a 1-point gap and a level base.
c = ruleChip({ ...base, status: 'behind', h: 11, n: 20, cards: 6, base: { rate: 0.56, edge: -1, lines: 90, legs: 20 } });
assert.equal(c.text, `⚠${NB}v64 live 11/20 ·${NB}BEHIND`);
assert.equal(c.tone, 'behind');
assert.ok(c.tip.includes('so it did 1 point worse.'));
assert.ok(c.tip.includes('Needs a look: worse than its same-side base.'));
c = ruleChip({ ...base, status: 'behind', h: 11, n: 20, cards: 6, base: { rate: 0.55, edge: 0, lines: 90, legs: 20 } });
assert.equal(c.warn, false);
assert.ok(c.tip.includes('so it was level with it.'));

// Switched off: ⚠, and when it comes back on.
c = ruleChip({ ...base, id: 'v62', version: 62, stat: 'fp', side: 'over', title: 'FP unders on favourites → over', promise: 79, status: 'off', h: 10, n: 24, cards: 6, sw: { on: false, h: 10, n: 24, cards: 6, changedAt: '2026-11-07T15:00:00Z' } });
assert.equal(c.text, `⚠${NB}v62 live 10/24 ·${NB}SWITCHED OFF`);
assert.equal(c.tone, 'off');
assert.ok(c.tip.includes('Switched off since 11-07; it comes back on at 55%+.'));

const ranked = Object.freeze({ stat: 'td', direction: 'under', line: 2.5, confidence: 61 });
const failing = Object.freeze({ ...base, status: 'fail', h: 5, n: 11, cards: 4 });
assert.deepEqual(parlayRuleChip(ranked, 'under', failing), ruleChip(failing));
assert.equal(parlayRuleChip(ranked, 'under', failing)?.warn, true);
assert.equal(parlayRuleChip(ranked, 'under', { ...failing, status: 'behind', base: { rate: .58, edge: -4, lines: 30, legs: 11 } })?.warn, true);
assert.equal(parlayRuleChip(ranked, 'under', { ...failing, status: 'early', h: 2, n: 3 })?.warn, false);
assert.equal(parlayRuleChip({ ...ranked, offBoard: true }, 'under', failing), null);
assert.equal(parlayRuleChip({ ...ranked, direction: 'over' }, 'under', failing), null);
assert.equal(parlayRuleChip(ranked, 'over', failing), null);
assert.equal(parlayRuleChip(ranked, 'under', { ...failing, side: 'over' }), null);
assert.equal(parlayRuleChip(ranked, 'under', { ...failing, stat: 'ss' }), null);
assert.equal(parlayRuleChip(ranked, 'under', undefined), null);
assert.equal(parlayRuleChip(ranked, undefined, failing), null);
assert.deepEqual(ranked, { stat: 'td', direction: 'under', line: 2.5, confidence: 61 });
assert.ok(c.tip.includes('Needs a look: switched off.'));

// Every flip rule tags the reason it adds when it flips a lean (LeanReason.rule), so the
// chip can sit beside it. A rule added without the tag fails here.
const src = readFileSync(new URL('../src/analyzer.ts', import.meta.url), 'utf8');
const sides = /const MODEL_RULE_SIDE: Record<ModelRuleId, 'over' \| 'under'> = \{([^}]*)\}/.exec(src);
assert.ok(sides, 'MODEL_RULE_SIDE not found');
const ids = [...sides[1].matchAll(/'?([\w-]+)'?:\s*'(?:over|under)'/g)].map(m => m[1]);
assert.ok(ids.length >= 11, `read ${ids.length} rule ids`);
for (const id of ids) {
  if (id.startsWith('v98-')) continue; // the style call tags its side with fpStyleRuleId
  assert.ok(src.includes(`rule: '${id}' }`), `${id} adds its reason without the rule tag`);
}
assert.equal(src.split('rule: fpStyleRuleId(call) }').length - 1, 2, 'the v98 style call tags both sides');

console.log('✓ rule-chip: the record and status beside a flipped pick, its ⚠, and every flip rule tagging its reason');
