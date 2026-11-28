import { cardWeekKey } from './card-week.js';
import { fnNormName } from './fight-night.js';
import { LINE_WATCH_KEY, LINE_WATCH_LINE_KEYS, buildObservations, isLineWatchState, lwCardFrom } from './line-watch.js';
import { ROUND_TOTALS_ARCHIVE_KEY } from './round-totals-archive.js';
import { SHADOW_SS_KEY, shadowDay, shadowKey, shadowDurationQuote, observeShadowSs, lockShadowSs, saveShadowEngine } from './shadow-book-ss.js';
export function isShadowSsChange(changes) {
    return Object.keys(changes).some(k => k === ROUND_TOTALS_ARCHIVE_KEY || k === 'upcoming_ufc_card' ||
        k.startsWith('ufcstats_v51_') || LINE_WATCH_LINE_KEYS.some(key => key === k));
}
/** Consume only existing storage writes. The queue orders captures, clears, and forecast locks. */
export function createShadowSsWatcher(stopAt, clock = Date.now, storage = chrome.storage.local) {
    let queue = Promise.resolve();
    const run = async (changes) => {
        const raw = await storage.get([SHADOW_SS_KEY, 'upcoming_ufc_card', ROUND_TOTALS_ARCHIVE_KEY, LINE_WATCH_KEY, ...LINE_WATCH_LINE_KEYS]);
        const stored = raw.upcoming_ufc_card;
        const card = lwCardFrom(stored);
        const day = shadowDay(stored?.date);
        if (!card || !day || !stored)
            return;
        const dayStart = Date.parse(day);
        const now = clock();
        if (now < dayStart - 14 * 86400000 || now > dayStart + 36 * 3600000)
            return;
        const stop = await stopAt(stored);
        if (!Number.isFinite(stop))
            return;
        const rows = (raw[SHADOW_SS_KEY] ?? {});
        let dirty = false;
        const trialFor = (fighter, opponent) => {
            const key = shadowKey(day, fighter, opponent);
            return rows[key] ?? (rows[key] = { day, f1: fighter, f2: opponent });
        };
        for (const key of LINE_WATCH_LINE_KEYS) {
            // The old payload is evidence too, including when someone clears lines.
            for (const payload of [changes[key]?.oldValue, changes[key]?.newValue, raw[key]]) {
                if (!payload)
                    continue;
                for (const o of buildObservations({ [key]: payload }, card, { includeLowSs: true })) {
                    if (o.s !== 'ss')
                        continue;
                    const at = Number(payload.capturedAt);
                    if (Number.isFinite(at) && at >= stop)
                        continue;
                    const first = Number.isFinite(at) && at > 0 && at <= now && at < stop && at >= dayStart - 14 * 86400000
                        ? { at, book: o.b, line: o.line } : null;
                    dirty = observeShadowSs(trialFor(o.name, o.opp), o.name, first) || dirty;
                }
            }
        }
        const totals = raw[ROUND_TOTALS_ARCHIVE_KEY];
        const timed = Object.values(totals?.cards ?? {}).filter(c => shadowDay(c.date) === day).flatMap(c => Object.values(c.bouts));
        const candidates = stored.fighters.flatMap(f => {
            const key = shadowKey(day, f.f1, f.f2);
            const trial = rows[key];
            if (f.scheduledRounds !== 3) {
                if (trial?.lock)
                    dirty = observeShadowSs(trial, f.f1, null) || dirty;
                return [];
            }
            if (trial?.lock || trial?.blocked || now >= dayStart || now >= stop)
                return [];
            const matches = timed.filter(b => shadowKey(day, b.f1, b.f2) === key);
            const quote = matches.length === 1 && matches[0]?.scheduledRounds !== 5 ? shadowDurationQuote(matches[0], now) : null;
            return quote ? [{ f, quote }] : [];
        });
        if (candidates.length) {
            const cacheKey = (name) => `ufcstats_v51_${name.toLowerCase().replace(/\s+/g, '_')}`;
            const keys = new Set(candidates.flatMap(({ f }) => [cacheKey(f.f1), cacheKey(f.f2)]));
            const extra = await storage.get(['line_history_archive_v1', ...keys]);
            const archive = extra.line_history_archive_v1;
            const oldSs = new Set();
            for (const c of Object.values(archive?.cards ?? {})) {
                if (typeof c.label !== 'string' || cardWeekKey(c.label) !== cardWeekKey(card.event))
                    continue;
                for (const [k, books] of Object.entries(c.series ?? {})) {
                    if (k.endsWith('|ss') && Object.values(books).some(points => points.some(([at]) => at >= dayStart - 14 * 86400000 && at <= now))) {
                        oldSs.add(fnNormName(k.slice(0, -3)));
                    }
                }
            }
            const watch = raw[LINE_WATCH_KEY];
            const seen = isLineWatchState(watch) && watch.card === card.key
                ? Object.values(watch.keys).filter(v => v.s === 'ss') : [];
            const getHistory = (name) => {
                const item = extra[cacheKey(name)];
                return fnNormName(item?.name) === fnNormName(name) && Array.isArray(item?.fightHistory) ? item.fightHistory : [];
            };
            for (const { f, quote } of candidates) {
                const a = fnNormName(f.f1), b = fnNormName(f.f2);
                const trial = trialFor(f.f1, f.f2);
                const wasSeen = oldSs.has(a) || oldSs.has(b) || seen.some(s => (s.f === a && fnNormName(s.opp) === b) || (s.f === b && fnNormName(s.opp) === a));
                if (wasSeen)
                    dirty = observeShadowSs(trial, f.f1, null) || dirty;
                else
                    dirty = lockShadowSs(trial, quote, clock(), getHistory) || dirty;
            }
        }
        if (dirty) {
            for (const [key, t] of Object.entries(rows))
                if (!t.lock && Date.parse(t.day) < dayStart - 21 * 86400000)
                    delete rows[key];
            await storage.set({ [SHADOW_SS_KEY]: rows });
        }
    };
    const update = (changes = {}) => {
        queue = queue.then(() => run(changes)).catch(error => console.warn('[Shadow Book SS]', error));
        return queue;
    };
    const applyEngine = async (reads) => {
        const raw = await storage.get([SHADOW_SS_KEY, 'upcoming_ufc_card', ...LINE_WATCH_LINE_KEYS]);
        const stored = raw.upcoming_ufc_card;
        const day = shadowDay(stored?.date), card = lwCardFrom(stored);
        if (!stored || !card || !day)
            return 0;
        const stop = await stopAt(stored), now = clock();
        if (!Number.isFinite(stop) || now >= stop)
            return 0;
        const rows = (raw[SHADOW_SS_KEY] ?? {});
        let count = 0;
        for (const value of reads.slice(0, 64)) {
            if (!value || typeof value !== 'object')
                continue;
            const read = value;
            if (read.day !== day || typeof read.fighter !== 'string' || typeof read.opponent !== 'string' || !read.first)
                continue;
            const f = fnNormName(read.fighter), o = fnNormName(read.opponent);
            const key = shadowKey(day, f, o), trial = rows[key];
            if (!trial || !stored.fighters.some(p => p.scheduledRounds === 3 && shadowKey(day, p.f1, p.f2) === key))
                continue;
            for (const source of LINE_WATCH_LINE_KEYS) {
                const payload = raw[source];
                if (!payload || payload.capturedAt !== read.first.at)
                    continue;
                const line = buildObservations({ [source]: payload }, card, { includeLowSs: true })
                    .find(x => x.s === 'ss' && x.f === f && fnNormName(x.opp) === o && x.b === read.first.book && x.line === read.first.line);
                if (line && saveShadowEngine(trial, read, { at: payload.capturedAt, book: line.b, line: line.line }, now)) {
                    count++;
                    break;
                }
            }
        }
        if (count)
            await storage.set({ [SHADOW_SS_KEY]: rows });
        return count;
    };
    // Same writer as the tracker: a simultaneous Clear or earlier opener wins over a stale read.
    return Object.assign(update, {
        recordEngine(reads) {
            const task = queue.then(() => applyEngine(reads)).catch(error => { console.warn('[Shadow Book benchmark]', error); return 0; });
            queue = task.then(() => undefined);
            return task;
        },
    });
}
//# sourceMappingURL=shadow-book-tracker.js.map