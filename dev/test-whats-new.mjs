// What's New · checks the seen marker (services/whats-new-seen.ts) and the notes themselves.
// Run after `npm run build`:
//   node dev/test-whats-new.mjs
import assert from 'node:assert/strict';
import { WHATS_NEW, WHATS_NEW_FIRST_BASE } from '../dist/config/whats-new.js';
import { whatsNewBadge, whatsNewKey, whatsNewSeenIndex, whatsNewUnseenFrom, whatsNewRepeats, WHATS_NEW_OLD_REPEATS } from '../dist/services/whats-new-seen.js';

const ids = (list) => list.map(e => e.id + (e.title ? `:${e.title}` : ''));
// Two passes picked 965: the older note sits lower, the newer one went on top later.
const L = [{ id: '967' }, { id: '965', title: 'newer' }, { id: '966' }, { id: '965', title: 'older' }, { id: '964' }];

// The device last showed the older 965, when it was the newest of 2 notes.
assert.equal(whatsNewKey(L.slice(3)), '965@2');
assert.deepEqual(ids(whatsNewUnseenFrom(L, '965@2', '965', '964')), ['967', '965:newer', '966']);
// The id alone (what older builds stored) reads the newer 965 and skips it and 966.
assert.deepEqual(ids(whatsNewUnseenFrom(L, null, '965', '964')), ['967']);
// It last showed the newer 965.
assert.equal(whatsNewKey(L.slice(1)), '965@4');
assert.deepEqual(ids(whatsNewUnseenFrom(L, '965@4', '965', '964')), ['967']);
// It has shown everything.
assert.deepEqual(whatsNewUnseenFrom(L, whatsNewKey(L), '967', '964'), []);
// Nothing stored: every note above the first-run base.
assert.deepEqual(ids(whatsNewUnseenFrom(L, null, null, '964')), ['967', '965:newer', '966', '965:older']);
// A marker that no longer lines up (a note added below it) falls back to its id.
assert.equal(whatsNewSeenIndex(L, '966@9', null), 2);
assert.equal(whatsNewSeenIndex(L, '966@2', null), 2);
// An id that isn't in the list: -1, so the first-run base applies.
assert.equal(whatsNewSeenIndex(L, 'zzz@3', null), -1);
assert.equal(whatsNewSeenIndex(L, null, 'zzz'), -1);
assert.equal(whatsNewSeenIndex(L, null, null), -1);
assert.deepEqual(whatsNewRepeats(L), ['965']);
assert.equal(whatsNewKey([]), null);
assert.equal(whatsNewBadge('986'), '986');
assert.equal(whatsNewBadge('985b'), '985b');
assert.equal(whatsNewBadge('#571'), '#571');
const named = [{ id: 'shadow-ss-engine-benchmark' }, { id: 'shadow-book-ss' }];
assert.equal(whatsNewBadge(named[0].id), 'NOTE');
assert.equal(whatsNewBadge(named[1].id), 'NOTE');
assert.equal(whatsNewKey(named), 'shadow-ss-engine-benchmark@2');
assert.deepEqual(whatsNewUnseenFrom(named, whatsNewKey(named, 1), null, '964'), named.slice(0, 1));

// The real notes: no id repeats except the four from before the marker could tell them apart.
const reps = whatsNewRepeats(WHATS_NEW).filter(id => !WHATS_NEW_OLD_REPEATS.includes(id));
assert.deepEqual(reps, [], `What's New ids used by more than one note: ${reps.join(', ')} (give the newer note its own id)`);
for (const e of WHATS_NEW) {
  assert.ok(typeof e.id === 'string' && e.id.trim(), 'each note has an internal id');
  assert.match(whatsNewBadge(e.id), /^.{1,4}$/, `${e.id}: the visible badge stays within the pass column`);
  assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/, `${e.id}: date`);
  assert.ok(e.title && e.text, `${e.id}: a title and a text`);
}
assert.ok(WHATS_NEW.some(e => e.id === WHATS_NEW_FIRST_BASE), 'the first-run base is in the list');
// The newest note reads back as the newest.
assert.equal(whatsNewSeenIndex(WHATS_NEW, whatsNewKey(WHATS_NEW), WHATS_NEW[0].id), 0);
console.log("What's New: compact badges, unchanged seen markers, and unique new IDs passed.");
