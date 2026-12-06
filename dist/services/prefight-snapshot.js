// Read-only benchmark inputs from an existing Auto-Fetch, never from a full backup.
import { CARD_START_KEY, CARD_STARTED_KEY, FIGHT_STARTS_KEY, FIRST_BELL_LEAD_MS, LAST_REFRESH_MARGIN_MS, cardFirstBell, forCard } from './card-start.js';
import { fnNormName } from './fight-night.js';
import { LINE_WATCH_LINE_KEYS, lwSameFighter } from './line-watch.js';
import { cardDayOf, localDay } from './snap-cutoff.js';
export const PREFIGHT_RECEIPTS_KEY = 'prefight_snapshot_local_receipts_v1';
export const PREFIGHT_KEYS = ['upcoming_ufc_card', CARD_START_KEY, CARD_STARTED_KEY, FIGHT_STARTS_KEY, ...LINE_WATCH_LINE_KEYS];
const HISTORY_PREFIX = 'ufcstats_v51_';
const DAY = 86400000;
const MAX_FEED_AGE = 7 * DAY;
const obj = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const str = (x) => typeof x === 'string' ? x : '';
const num = (x) => typeof x === 'number' && Number.isFinite(x) ? x : null;
const positive = (x) => (num(x) ?? 0) > 0 ? num(x) : null;
const array = (x) => Array.isArray(x) ? x : [];
const iso = (x) => new Date(x).toISOString();
const sameDate = (a, b) => a.event === b.event && !!cardDayOf(a.date) && cardDayOf(a.date) === cardDayOf(b.date);
/** Compare full names within this roster. Never join a market on a bare surname. */
function rosterMatcher(fighters) {
    const entries = fighters.map(f => ({ f, norm: fnNormName(f) }));
    return label => {
        const norm = fnNormName(label);
        if (!norm)
            return null;
        const exact = entries.filter(e => e.norm === norm);
        if (exact.length)
            return exact.length === 1 ? exact[0].f : null;
        const fits = entries.filter(e => e.norm.replace(/ /g, '') === norm.replace(/ /g, '') || lwSameFighter(e.norm, norm));
        return fits.length === 1 ? fits[0].f : null;
    };
}
export function prefightTarget(raw, fetchedCard, now, runStartedAt = now) {
    const card = raw.upcoming_ufc_card;
    if (!card || !sameDate(card, fetchedCard) || !Array.isArray(card.fighters) || !card.fighters.length)
        return null;
    const day = cardDayOf(card.date);
    if (!Number.isFinite(now) || !Number.isFinite(runStartedAt) || runStartedAt > now
        || forCard(raw[CARD_STARTED_KEY], card))
        return null;
    const saved = forCard(raw[CARD_START_KEY], card);
    if (!saved || !Number.isFinite(saved.at) || now >= saved.at)
        return null;
    // The earliest offered prop is not enough: a book may have skipped the opener.
    // Require a recent schedule time for every scheduled bout across the two feeds.
    const starts = Object.create(null);
    const picks = card.fighters.flatMap(f => [f.f1, f.f2]);
    const match = rosterMatcher(picks);
    for (const [name, bySource] of Object.entries(obj(raw[FIGHT_STARTS_KEY]))) {
        const fighter = match(name);
        if (!fighter)
            continue;
        const key = fnNormName(fighter);
        for (const src of ['ud', 'pp']) {
            const entry = obj(obj(bySource)[src]);
            const at = num(entry.at), seen = num(entry.seen);
            if (at == null || seen == null || seen > now || now - seen > MAX_FEED_AGE)
                continue;
            const dayStart = Date.parse(day);
            if (at < dayStart - 12 * 3600000 || at > dayStart + 36 * 3600000)
                continue;
            const prev = starts[key]?.[src];
            if (!prev || at < prev.at)
                (starts[key] ?? (starts[key] = {}))[src] = { at, seen };
        }
    }
    if (!card.fighters.every(f => starts[fnNormName(f.f1)] || starts[fnNormName(f.f2)]))
        return null;
    const read = cardFirstBell(card, starts);
    if (!read)
        return null;
    const firstBell = read.at < saved.at ? read : saved;
    if (now >= firstBell.at || localDay(now) !== localDay(firstBell.at))
        return null;
    // A slow earlier run must not claim the final slot before the last pull starts.
    const stage = firstBell.at - runStartedAt <= FIRST_BELL_LEAD_MS + LAST_REFRESH_MARGIN_MS ? 'final' : 'early';
    const slug = card.event.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
    return { card, day, firstBell, stage, file: `UFC Snapshots/${day}-${slug}-${stage}.json` };
}
export function prefightHistoryKeys(card, keys) {
    const names = card.fighters.flatMap(f => [f.f1, f.f2]);
    const match = rosterMatcher(names);
    return keys.filter(k => k.startsWith(HISTORY_PREFIX) && match(k.slice(HISTORY_PREFIX.length).replace(/_/g, ' ')));
}
const STATS = ['sigStr', 'sigStrR1', 'totStr', 'sigStrBody', 'sigStrLeg', 'td', 'tdAtt', 'kd', 'sub', 'rev', 'ctrlSecs'];
function fightStats(x) {
    return Object.fromEntries(STATS.map(key => [key, num(x[key])]));
}
function datedHistory(raw, cutoff, now) {
    const fights = array(raw.fightHistory).flatMap(row => {
        const h = obj(row);
        const date = str(h.date);
        const exact = Date.parse(date);
        const at = Number.isFinite(exact) ? exact : Date.parse(date.replace(/\./g, ''));
        if (!Number.isFinite(at) || at >= cutoff)
            return [];
        return [{
                date, event: str(h.event), opponent: str(h.opponent), result: str(h.result), method: str(h.method),
                round: num(h.round), scheduledRounds: num(h.scheduledRounds), timeSecs: num(h.timeSecs),
                ...fightStats(h), oppStats: h.oppStats ? fightStats(obj(h.oppStats)) : null,
            }];
    });
    const at = positive(raw.fetchedAt);
    return { fetchedAt: at != null && at <= now ? iso(at) : null, partial: raw.partial === true, fights };
}
export function buildPrefightSnapshot(target, raw, histories, dk, runStartedAt, now) {
    const { card, firstBell, day, stage } = target;
    if (now >= firstBell.at || runStartedAt > now)
        return null;
    // Match the benchmark's conservative date-only cutoff (strictly before card day minus one UTC day).
    const historyBefore = Date.parse(day) - DAY;
    const roster = card.fighters.flatMap(f => [f.f1, f.f2]);
    const match = rosterMatcher(roster);
    const byFighter = new Map();
    for (const value of Object.values(histories)) {
        const history = obj(value);
        const name = match(str(history.name));
        if (!name || !Array.isArray(history.fightHistory))
            continue;
        const read = datedHistory(history, historyBefore, now);
        const previous = byFighter.get(name);
        if (!previous || (read.fetchedAt ?? '') > (previous.fetchedAt ?? ''))
            byFighter.set(name, read);
    }
    const feedTimes = {};
    const marketMatches = new Map();
    const validDk = dk && dk.capturedAt >= runStartedAt && dk.capturedAt <= now;
    for (const market of validDk ? dk.markets : []) {
        const names = Object.keys(market.fighters).map(match);
        if (names.length !== 2 || !names[0] || !names[1] || names[0] === names[1])
            continue;
        const key = names.sort().join('|');
        const markets = marketMatches.get(key) ?? [];
        markets.push(market);
        marketMatches.set(key, markets);
    }
    let fresh = false;
    const bouts = card.fighters.map(f => {
        const names = [f.f1, f.f2];
        const ssPairs = [];
        const fightTimeLines = [];
        for (const key of LINE_WATCH_LINE_KEYS) {
            const feed = obj(raw[key]);
            const at = positive(feed.capturedAt);
            if (at == null || at > now || now - at > MAX_FEED_AGE)
                continue;
            const book = key.slice('lines_'.length);
            const rows = array(feed.fighters).map(obj);
            const matched = names.map((name, i) => {
                const opp = names[1 - i];
                const fits = rows.filter(row => {
                    if (match(str(row.name)) !== name)
                        return false;
                    const opponent = str(row.opponent).replace(/^\s*vs\.?\s+/i, '').trim();
                    if (match(opponent) === opp)
                        return true;
                    // Pick6 abbreviates opposing names. Accept only an unambiguous suffix of the actual opponent.
                    const suffix = fnNormName(opponent);
                    if (book !== 'pick6' || !suffix || match(opponent))
                        return false;
                    const candidates = roster.filter(n => fnNormName(n).endsWith(' ' + suffix));
                    return candidates.length === 1 && candidates[0] === opp;
                });
                return fits.length === 1 ? fits[0] : {};
            });
            const a = positive(matched[0].line_ss), b = positive(matched[1].line_ss);
            const ft = matched.map(r => positive(r.line_ft));
            if (a != null && b != null)
                ssPairs.push({ book, lines: [a, b] });
            if (ft.some(v => v != null))
                fightTimeLines.push({ book, lines: ft });
            if ((a != null && b != null) || ft.some(v => v != null)) {
                feedTimes[book] = { capturedAt: iso(at), refreshedThisPass: at >= runStartedAt };
                fresh || (fresh = at >= runStartedAt);
            }
        }
        const rounds = f.scheduledRounds === 3 || f.scheduledRounds === 5 ? f.scheduledRounds : null;
        const markets = marketMatches.get([...names].sort().join('|')) ?? [];
        const market = markets.length === 1 ? markets[0] : null;
        if (market)
            fresh = true;
        const prices = market && names.map(name => {
            const row = Object.entries(market.fighters).find(([n]) => match(n) === name)?.[1];
            const length = rounds ?? Math.max(row?.ko?.length ?? 0, row?.sub?.length ?? 0);
            const ladder = (list) => Array.from({ length }, (_, i) => num(list?.[i]));
            return { ko: ladder(row?.ko), sub: ladder(row?.sub) };
        });
        const complete = rounds != null && !!prices && market?.dist != null && market.dist !== 0
            && prices.every(p => [...p.ko, ...p.sub].every(o => o != null && o !== 0));
        const fighterHistory = names.map(f => byFighter.get(f) ?? null);
        const missing = [
            ...(!rounds ? ['scheduledRounds'] : []),
            ...(!ssPairs.length ? ['sameBookSS'] : []),
            ...(!complete ? ['draftKingsRoundAndMethod'] : []),
            ...(!fighterHistory.every(h => h && h.fights.length >= 2) ? ['benchmarkHistory'] : []),
        ];
        return {
            fighters: names, scheduledRounds: rounds, roundsSource: rounds ? f.roundsBy ?? 'stored card' : null,
            weightClass: str(f.weightClass) || null, ssPairs, fightTimeLines, fighterHistory, missing,
            benchmarkSSBook: ['underdog', 'prizepicks'].find(book => ssPairs.some(p => p.book === book)) ?? null,
            draftKings: market && { complete, goesTheDistance: market.dist, fighters: prices },
        };
    });
    if (!fresh)
        return null;
    return {
        schema: 'ufc-prefight-snapshot-v1', event: card.event, cardDate: day, stage, capturedAt: iso(now),
        firstPrelim: { at: iso(firstBell.at), source: firstBell.src },
        sources: { books: feedTimes, draftKingsRoundAndMethod: validDk ? { capturedAt: iso(dk.capturedAt) } : null },
        benchmark: { historyBefore: iso(historyBefore), inputOnly: true },
        coverage: {
            bouts: bouts.length, sameBookSS: bouts.filter(b => b.ssPairs.length).length,
            draftKings: bouts.filter(b => b.draftKings?.complete).length,
            benchmarkHistory: bouts.filter(b => !b.missing.includes('benchmarkHistory')).length,
        },
        bouts,
    };
}
/** Serialize the two saves; re-read the card and clock after looking up cache keys. */
export function makePrefightSaver(options) {
    const clock = options.clock ?? Date.now;
    let queue = Promise.resolve();
    return (fetchedCard, dk, runStartedAt) => {
        const run = queue.then(async () => {
            const keys = [...PREFIGHT_KEYS, PREFIGHT_RECEIPTS_KEY];
            const raw = await options.read(keys);
            const target = prefightTarget(raw, fetchedCard, clock(), runStartedAt);
            if (!target)
                return null;
            const receipts = obj(raw[PREFIGHT_RECEIPTS_KEY]);
            const receipt = receipts[target.file];
            if (receipt && await options.priorDownload(receipt.id))
                return null;
            const historyKeys = prefightHistoryKeys(target.card, await options.keys());
            const latest = await options.read([...keys, ...historyKeys]);
            const now = clock();
            const checked = prefightTarget(latest, fetchedCard, now, runStartedAt);
            if (!checked || checked.file !== target.file)
                return null;
            const history = Object.fromEntries(historyKeys.map(key => [key, latest[key]]));
            const snapshot = buildPrefightSnapshot(checked, latest, history, dk, runStartedAt, now);
            if (!snapshot || clock() >= checked.firstBell.at)
                return null;
            const id = await options.download(checked.file, snapshot);
            const kept = Object.fromEntries(Object.entries(receipts).filter(([, row]) => row.at >= now - 35 * DAY));
            await options.remember({ ...kept, [checked.file]: { id, at: now } });
            return snapshot;
        });
        queue = run.then(() => { }, () => { });
        return run;
    };
}
//# sourceMappingURL=prefight-snapshot.js.map