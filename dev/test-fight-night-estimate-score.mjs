// Run after npm run build: node dev/test-fight-night-estimate-score.mjs
import assert from 'node:assert/strict';
import { estimateNeedsFinal, fnEstimateStore, freezeEstimateReads, settleEstimateFight, summarizeFightNightEstimates, trackEstimateLines } from '../dist/services/fight-night-estimate-score.js';
import { fightNightEstimateHtml } from '../dist/analyzer/fight-night-estimate-view.js';
import { buildFightNight } from '../dist/services/fight-night.js';
import { parseLiveRounds } from '../dist/services/live-pace.js';

const names = ['Alex Demo', 'Jordan Sample'];
const url = id => 'https://ufcstats.com/fight-details/' + id;
const event = 'UFC Fight Night: Demo vs. Sample', key = 'demo|sample';
const date = '2026-11-28T23:00:00Z', ts = Date.parse(date);
const leg = (line, extra = {}) => ({ fighter: names[0], opponent: names[1], stat: 'ss', dir: 'OVER', line, book: 'demo', ...extra });
const parseCard = (extra = {}, slipped = [leg(44.5), leg(44.5, { dir: 'UNDER', book: 'sample' }), leg(60.5), leg(14.5)]) =>
  buildFightNight({
    upcoming_ufc_card: { event, date, fighters: [{ f1: names[0], f2: names[1], scheduledRounds: 3, ...extra }] },
    parlay_placed_v1: { [event]: [{ id: 'sample-1', legs: slipped }] },
  }, ts + 60_000);
const card = parseCard(), link = (id, extra = {}) => ({ url: url(id), names, done: false, ...extra });
const statRow = (a, b) => '<tr>' + Array.from({ length: 10 }, (_, i) => `<td><p>${i === 2 || i === 4 ? a : '0'}</p><p>${i === 2 || i === 4 ? b : '0'}</p></td>`).join('') + '</tr>';
const table = body => `<table><thead><tr><th>KD</th><th>Ctrl</th></tr></thead><tbody>${body}</tbody></table>`;
const fighters = (pair = names) => pair.map((n, i) => `<a href="/fighter-details/${i + 10}">${n}</a>`).join('');
const result = (r = 3, t = '2:37', ss = ['46 of 80', '36 of 72'], win = ['W', 'L'], scheduled = 3) =>
  fighters() + win.map(s => `<i class="person-status">${s}</i>`).join('') +
  `<i>Method:</i><i>KO/TKO</i><i>Round:</i> ${r}<i>Time:</i> ${t}<i>Time format:</i> ${scheduled} Rnd (5-5-5)` +
  table(statRow(...ss)) + table(statRow('14 of 23', '9 of 18') + statRow('18 of 27', '16 of 22') + statRow('14 of 30', '11 of 32'));
const live = (id, r2 = ['18 of 27', '16 of 22']) => parseLiveRounds(fighters() + table('') +
  table(statRow('14 of 23', '9 of 18') + statRow(...r2)), url(id), ts + 5000);

const store = fnEstimateStore(null);
assert.match(fightNightEstimateHtml(store).html, /Older cards are not backfilled/);
assert.equal(trackEstimateLines(store, parseCard({ scheduledRounds: 5 }), [link('abc')]), false);
assert.equal(trackEstimateLines(store, parseCard({}, [leg(44.5, { opponent: 'Old Opponent' })]), [link('abc')]), false);
assert.equal(trackEstimateLines(store, card, [link('abc', { done: true })]), false);
assert.equal(trackEstimateLines(store, card, [link('abc'), link('ddd')]), false);
assert.equal(trackEstimateLines(store, card, [link('abc')]), true);
assert.equal(trackEstimateLines(store, card, [link('abc')]), false);
assert.equal(estimateNeedsFinal(store, ts, url('abc')), true);
assert.equal(Object.keys(store.bouts.abc.lines).length, 3);
assert.equal(freezeEstimateReads(store, card, live('abc', ['--', '16 of 22'])), false);
assert.equal(freezeEstimateReads(store, parseCard({}, []), live('abc')), false);
assert.equal(freezeEstimateReads(store, card, live('abc')), true);
assert(!/stake|payout|slips|book/.test(JSON.stringify(store)));
const first = { ...store.bouts.abc.lines['alex demo|44.5'].first };
assert.equal(first.ss, 32);
assert.equal(first.pace, 48);
assert.equal(Math.round(first.pOver * 100), 65);
assert.equal(freezeEstimateReads(store, card, live('abc', ['19 of 27', '16 of 22'])), false);
assert.deepEqual(store.bouts.abc.lines['alex demo|44.5'].first, first);
assert.equal(summarizeFightNightEstimates(store).unresolved, 3);
assert.equal(settleEstimateFight(store, url('abc'), result(3, '2:37', ['45 of 80', '36 of 72']), ts + 8000), false);
assert.equal(settleEstimateFight(store, url('abc'), result(), ts + 8000), true);
assert.equal(settleEstimateFight(store, url('abc'), result(), ts + 9000), false);
assert.equal(estimateNeedsFinal(store, ts, url('abc')), false);
assert.equal(freezeEstimateReads(store, card, live('abc')), false);
const graded = summarizeFightNightEstimates(store);
assert.deepEqual([graded.tracked, graded.eligible, graded.graded, graded.excluded, graded.unavailable], [3, 2, 2, 1, 0]);
assert.deepEqual([graded.comparable, graded.estRight, graded.paceRight], [2, 2, 2]);
assert.equal(graded.splits[0].graded, 2);
assert.match(fightNightEstimateHtml(store).html, /Over chance vs. result/);

for (const [id, fixture] of [['def', result(3, '5:00')], ['aab', result(2)], ['abd', result(3, '0:00')],
  ['abe', result(3, '2:37', undefined, ['N','N'])], ['abf', result(3, '2:37', undefined, undefined, 5)]]) {
  const c = parseCard({}, [leg(44.5)]);
  const sample = fnEstimateStore(null);
  assert(trackEstimateLines(sample, c, [link(id)]));
  assert(settleEstimateFight(sample, url(id), fixture, ts + 8000));
  const s = summarizeFightNightEstimates(sample);
  assert.equal(s.graded, 0);
  assert.equal(s.unavailable, Number(id === 'def'));
  assert.equal(s.excluded, Number(id !== 'def'));
  assert.equal(s.unresolved, 0);
}

const ties = fnEstimateStore(null), tieCard = parseCard({}, [leg(49.5)]);
assert(trackEstimateLines(ties, tieCard, [link('abc')]));
assert(freezeEstimateReads(ties, tieCard, live('abc', ['19 of 27', '16 of 22'])));
assert(settleEstimateFight(ties, url('abc'), result(), ts + 8000));
assert.deepEqual([summarizeFightNightEstimates(ties).graded, summarizeFightNightEstimates(ties).comparable], [1, 0]);
console.log('Estimate Scorecard: frozen first read, duplicate sides/books, missing vs excluded, final checks, pace ties, and empty/populated report.');
