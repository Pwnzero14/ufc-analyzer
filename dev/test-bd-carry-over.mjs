// GLOW-UP 1091 · breakdowns carry over when the main event changes mid-week.
//   npm run build && node dev/test-bd-carry-over.mjs
import assert from 'node:assert/strict';
import { bdEarlierKey, bdCarryOver, bdLinksFor } from '../dist/services/breakdowns.js';

const now = Date.parse('2026-12-04T19:00:00Z');
const day = 86_400_000;
const bouts = [
  { f1: 'Israel Adesanya', f2: 'Roman Kopylov', rounds: 5 },
  { f1: 'Ian Machado Garry', f2: 'Yaroslav Amosov', rounds: 3 },
  { f1: 'Modestino Rodrigues', f2: 'Matthieu Letho-Duclos', rounds: 3 },
];
const card = { event: 'UFC Fight Night: Adesanya vs. Kopylov', date: 'December 05, 2026', key: 'adesanya|kopylov', bouts };
const oldEvent = 'UFC Fight Night: Adesanya vs. Magomedov';
const link = (id, at, event = oldEvent) => ({ id, url: `https://www.youtube.com/watch?v=${id}`, at, by: 'laptop', event });
const links = {
  'adesanya|magomedov': { aaaaaaaaaaa: link('aaaaaaaaaaa', now - 5 * day), bbbbbbbbbbb: link('bbbbbbbbbbb', now - 2 * day) },
  'prochazka|stirling': { ccccccccccc: link('ccccccccccc', now - 9 * day, 'UFC 323: Prochazka vs. Stirling') },
};
const fight = (f1, f2, extra = {}) => ({ f1, f2, consensus: f1, agree: 1, of: 1, picks: [{ src: 'nc', pick: f1 }], signals: [{ fighter: null, stat: 'ft', dir: 'over', n: 1, of: 1 }], ...extra });
const oldDoc = {
  v: 1, card: { event: oldEvent, date: 'December 05, 2026', key: 'adesanya|magomedov' }, at: '2026-12-02T23:10:00Z',
  sources: [{ id: 'nc', name: 'NarcoCopMMA', video: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' }],
  scoutSource: { id: 'fs', name: 'FightingStats' },
  fights: [
    fight('Israel Adesanya', 'Shara Magomedov', { scout: [{ fighter: 'Israel Adesanya', stat: 'td', dir: 'under' }] }),
    fight('Ian Machado Garry', 'Yaroslav Amosov'),
    fight('Modestino Rodrigues', 'Matthieu Duclos'),
  ],
  importedAt: now - 2 * day,
};
const otherDoc = { ...oldDoc, card: { event: 'UFC 323: Prochazka vs. Stirling', date: 'November 29, 2026', key: 'prochazka|stirling' } };
const notes = { 'adesanya|magomedov': oldDoc, 'prochazka|stirling': otherDoc };

// Finds the same card under its old main event (one headliner stays, same day).
assert.equal(bdEarlierKey(card, links, notes, now), 'adesanya|magomedov');
// Not for a card with a different day, or with no headliner in common.
assert.equal(bdEarlierKey({ ...card, date: 'December 12, 2026' }, links, notes, now), null, 'a different day is a different card');
assert.equal(bdEarlierKey({ ...card, key: 'kopylov|whittaker', event: 'UFC Fight Night: Whittaker vs. Kopylov' }, links, notes, now), null);
// Links only (no notes yet): recent links under a key sharing a headliner.
assert.equal(bdEarlierKey(card, links, {}, now), 'adesanya|magomedov');
assert.equal(bdEarlierKey(card, links, {}, now + 30 * day), null, 'old links are another card');

const moved = bdCarryOver(card, links, notes, now);
assert.equal(moved.from, 'adesanya|magomedov');
assert.deepEqual(bdLinksFor(moved.links, card.key).map(l => l.id).sort(), ['aaaaaaaaaaa', 'bbbbbbbbbbb']);
assert.ok(bdLinksFor(moved.links, card.key).every(l => l.event === card.event));
assert.equal(bdLinksFor(moved.links, 'adesanya|magomedov').length, 0, 'links move, so none is read twice');
// A link he removes from the new card stays removed.
const cut = { ...moved.links, [card.key]: { bbbbbbbbbbb: moved.links[card.key].bbbbbbbbbbb } };
const again = bdCarryOver(card, cut, moved.notes, now + 60_000);
assert.ok(!again || !again.links, 'a removed link never comes back');
const doc = moved.notes[card.key];
assert.equal(doc.card.key, card.key);
assert.equal(doc.card.event, card.event);
assert.deepEqual(doc.fights.map(f => f.f1), ['Ian Machado Garry', 'Modestino Rodrigues'], 'the old main event is dropped, a respelled name still matches');
assert.ok(!doc.fights.some(f => (f.scout || []).some(r => r.fighter === 'Israel Adesanya')), 'the old matchup\'s scout reads never reach the new fight');
assert.deepEqual(doc.carried, { from: 'adesanya|magomedov', fromEvent: oldEvent, at: oldDoc.at, dropped: [{ f1: 'Israel Adesanya', f2: 'Shara Magomedov' }] });
assert.ok(moved.notes['adesanya|magomedov'], 'the old notes stay');

// Second pass: nothing new to carry.
assert.equal(bdCarryOver(card, moved.links, moved.notes, now + 60_000), null);
// The old notes get rewritten: the carried copy follows.
const newer = { ...moved.notes, 'adesanya|magomedov': { ...oldDoc, at: '2026-12-03T10:00:00Z' } };
assert.equal(bdCarryOver(card, moved.links, newer, now).notes[card.key].carried.at, '2026-12-03T10:00:00Z');
// Notes written for the new card itself are never replaced.
const own = { ...newer, [card.key]: { ...oldDoc, card: { ...card }, at: '2026-12-04T19:55:00Z' } };
const keep = bdCarryOver(card, moved.links, own, now);
assert.equal(keep, null);
// No card, or no earlier key: nothing.
assert.equal(bdCarryOver(null, links, notes, now), null);
assert.equal(bdCarryOver(card, {}, {}, now), null);
console.log('✓ bd carry-over (1091)');
