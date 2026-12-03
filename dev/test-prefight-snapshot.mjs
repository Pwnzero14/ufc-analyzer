import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const mod = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2], 'services/prefight-snapshot.js'))
  : new URL('../dist/services/prefight-snapshot.js', import.meta.url);
const {
  PREFIGHT_RECEIPTS_KEY, prefightTarget, prefightHistoryKeys, buildPrefightSnapshot, makePrefightSaver,
} = await import(mod);

const day = '2026-12-05';
const bell = Date.parse(day + 'T17:00:00Z');
const early = bell - 2 * 60 * 60_000;
const late = bell - 10 * 60_000;
const roster = [
  { f1: 'Alex North', f2: 'Jordan Lake', scheduledRounds: 5, roundsBy: 'override' },
  { f1: 'Amir West', f2: 'Riley Park', scheduledRounds: 3 },
  { f1: 'Casey Marsh', f2: 'Drew Grove' },
];
const card = { event: 'Example: North vs. Lake', date: day, fighters: roster };
const feed = (at, fighters) => ({ capturedAt: at, fighters });
const line = (name, opponent, line_ss) => ({ name, opponent, line_ss });
const stats = (date, sigStr = 24) => ({ date, sigStr, timeSecs: 850, oppStats: { sigStr: 17 }, ignored: 'fake-credential' });
const key = name => 'ufcstats_v51_' + name.toLowerCase().replace(/ /g, '_');
const histories = {
  [key('Alex North')]: { name: 'Alex North', fetchedAt: early, fightHistory: [
    stats('Nov. 1, 2026'), stats('2026-10-01T00:00:00.000Z'), stats('2026-12-04', 444), stats(day, 555),
  ] },
  [key('Jordan Lake')]: { name: 'Jordan Lake', fetchedAt: early, fightHistory: [stats('2026-11-01'), stats('2026-10-01')] },
  [key('Other Fighter')]: { name: 'Other Fighter', fetchedAt: early, fightHistory: [stats('2026-09-01')] },
};
const prices = { ko: [160, 260, 400, 500, 600], sub: [320, 520, 800, 900, 1000] };
const dk = at => ({ capturedAt: at, markets: [
  { fighters: { 'Jordan Lake': prices, 'Alex North': prices }, dist: 180, token: 'fake-credential' },
  { fighters: { 'Amir West': { ko: [200], sub: [] }, 'Riley Park': { ko: [200, 330, 500], sub: [] } }, dist: 110 },
] });
const input = at => ({
  upcoming_ufc_card: card,
  card_start_v1: { event: card.event, date: card.date, src: 'pp', at: bell, fighter: 'Casey Marsh' },
  fight_starts_v1: {
    'alex north': { pp: { at: bell + 180 * 60_000, seen: early } },
    'amir west': { ud: { at: bell + 20 * 60_000, seen: early } },
    'casey marsh': { pp: { at: bell, seen: early } },
  },
  lines_underdog: feed(at, [
    line('Alex North', 'Jordan Lake', 42.5), line('Jordan Lake', 'Alex North', 33.5),
    line('Amir West', 'Riley Park', 29.5), line('Riley Park', 'Other Fighter', 44.5),
    line('Casey Marsh', 'Drew Grove', 29.5), line('Casey Marsh', 'Drew Grove', 32.5),
    line('Drew Grove', 'Casey Marsh', 31.5),
  ]),
  lines_prizepicks: feed(at, [line('Riley Park', 'Amir West', 45.5), line('Alex North', 'Jordan Lake', 98.5)]),
  lines_pick6: feed(at - 2 * 60_000, [line('Alex North', 'Lake', 41.5), line('Jordan Lake', 'North', 34.5)]),
  private_archive: { token: 'fake-credential' },
});

const raw = input(early);
const target = prefightTarget(raw, card, early);
assert.equal(target.stage, 'early');
assert.equal(prefightTarget(raw, card, late).stage, 'final');
assert.equal(prefightTarget(raw, card, late, bell - 14 * 60_000).stage, 'early');
assert.equal(prefightTarget(raw, card, bell), null);
assert.equal(prefightTarget({ ...raw, card_start_v1: undefined }, card, early), null);
assert.equal(prefightTarget({ ...raw, card_start_v1: { ...raw.card_start_v1, at: NaN } }, card, early), null);
assert.equal(prefightTarget({ ...raw, fight_starts_v1: { 'alex north': raw.fight_starts_v1['alex north'] } }, card, early), null);
assert.equal(prefightTarget({ ...raw, card_started_v1: { ...raw.card_start_v1, at: early } }, card, late), null);
assert.equal(prefightTarget(raw, { ...card, event: 'Another card' }, early), null);
assert.deepEqual(prefightHistoryKeys(card, Object.keys(histories)), [key('Alex North'), key('Jordan Lake')]);

const snapshot = buildPrefightSnapshot(target, raw, histories, dk(early), early - 60_000, early);
assert.deepEqual(snapshot.coverage, { bouts: 3, sameBookSS: 1, draftKings: 1, benchmarkHistory: 1 });
assert.deepEqual(snapshot.bouts[0].ssPairs, [
  { book: 'pick6', lines: [41.5, 34.5] }, { book: 'underdog', lines: [42.5, 33.5] },
]);
assert.equal(snapshot.bouts[1].ssPairs.length, 0, 'no cross-book or changed-opponent pairing');
assert.equal(snapshot.bouts[2].ssPairs.length, 0, 'ambiguous threshold must not become a pair');
assert.equal(snapshot.bouts[0].scheduledRounds, 5);
assert.equal(snapshot.bouts[0].roundsSource, 'override');
assert.equal(snapshot.bouts[2].scheduledRounds, null);
assert.equal(snapshot.bouts[0].fighterHistory[0].fights.length, 2);
assert.equal(snapshot.bouts[0].fighterHistory[0].fights[0].oppStats.sigStr, 17);
assert.equal(snapshot.sources.books.pick6.refreshedThisPass, false);
assert.equal(snapshot.sources.books.underdog.refreshedThisPass, true);
assert.equal(snapshot.sources.draftKingsRoundAndMethod.capturedAt, new Date(early).toISOString());
assert.deepEqual(snapshot.bouts[0].draftKings.fighters[0].ko, prices.ko);
assert.equal(snapshot.bouts[1].draftKings.fighters[0].ko[1], null);
assert.equal(snapshot.bouts[1].draftKings.complete, false);
assert.equal(snapshot.bouts[2].draftKings, null);
assert.doesNotMatch(JSON.stringify(snapshot), /fake-credential|Other Fighter/);
assert.equal(buildPrefightSnapshot(target, input(early), histories, null, late - 60_000, late), null, 'do not write stale-only final');
assert.equal(buildPrefightSnapshot(target, raw, histories, dk(early), early - 60_000, bell), null);
const splitDk = { capturedAt: early, markets: [
  { fighters: { 'Alex North': prices, 'Riley Park': prices }, dist: 200 },
  { fighters: { 'Jordan Lake': prices }, dist: 200 },
] };
assert.equal(buildPrefightSnapshot(target, raw, histories, splitDk, early, early).bouts[0].draftKings, null);

let now = early;
let receipts = {};
let fail = false;
let delayToBell = false;
const downloads = [];
const liveIds = new Set();
const opts = {
  clock: () => now,
  keys: async () => {
    if (delayToBell) now = bell;
    return Object.keys(histories);
  },
  read: async keys => {
    assert.ok(keys.length && !keys.includes('private_archive'));
    const all = { ...input(now), ...histories, [PREFIGHT_RECEIPTS_KEY]: receipts };
    return Object.fromEntries(keys.map(k => [k, all[k]]));
  },
  download: async (file, data) => {
    if (fail) throw new Error('fake download error');
    assert.ok(now < bell);
    const id = downloads.length + 1;
    downloads.push({ file, stage: data.stage });
    liveIds.add(id);
    return id;
  },
  priorDownload: async id => liveIds.has(id),
  remember: async rows => { receipts = rows; },
};

let save = makePrefightSaver(opts);
await Promise.all([save(card, dk(now), now), save(card, dk(now), now)]);
assert.equal(downloads.length, 1);
assert.match(downloads[0].file, /\/2026-12-05-example-north-vs-lake-early\.json$/);
save = makePrefightSaver(opts); // A restarted worker still sees the early receipt.
assert.equal(await save(card, dk(now), now), null);
now = late;
fail = true;
await assert.rejects(save(card, dk(now), now), /fake download error/);
assert.equal(Object.keys(receipts).length, 1);
fail = false;
assert.equal((await save(card, dk(now), now)).stage, 'final');
assert.equal(downloads.length, 2);
assert.match(downloads[1].file, /-final\.json$/);
assert.equal(await save(card, dk(now), now), null);
liveIds.delete(2);
delayToBell = true;
assert.equal(await save(card, dk(now), now), null, 'no save if the first prelim starts while reading history');
assert.equal(downloads.length, 2);

console.log('Pre-fight snapshots: early/final saves, cutoff, retries, paired lines, DK markets, and history allowlist passed.');
