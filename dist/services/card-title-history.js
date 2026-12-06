import { cardEventName, cardWeekKey } from './card-week.js';
export const CARD_TITLE_HISTORY_KEY = 'card_title_history_v1';
const DAY = 86400000;
const RIYADH = {
    day: '2026-12-05',
    title: 'UFC Fight Night: Adesanya vs. Kopylov',
    former: ['UFC Fight Night: Adesanya vs. Magomedov'],
};
const eventId = (url) => {
    const m = /^https?:\/\/(?:www\.)?ufcstats\.com\/event-details\/([a-f0-9]+)\/?(?:[?#].*)?$/i.exec(url.trim());
    return m?.[1].toLowerCase() ?? '';
};
const eventDay = (date) => {
    const text = date.trim().replace(/\b([A-Za-z]{3})\./g, '$1');
    const ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(text) ? text : `${text} UTC`);
    return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '';
};
export const matchesCardIdentity = (card, url, date) => eventDay(date) === card.day && (!card.eventId || card.eventId === eventId(url));
export const officialCardIdentity = (url, date) => {
    const id = eventId(url), day = eventDay(date);
    return id && day ? { id, day } : null;
};
/** Only the same UFCStats event ID on the same calendar day can establish an alias. */
export function rememberCardTitle(raw, card, previous) {
    const id = eventId(card.url ?? '');
    const day = eventDay(card.date ?? '');
    if (!id || !day || !card.event || !card.fighters?.length)
        return null;
    const title = cardEventName(card.event, card.fighters);
    const history = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const key = `${id}|${day}`;
    const remembered = history[key];
    const oldTitle = previous?.event && eventId(previous.url ?? '') === id && eventDay(previous.date ?? '') === day
        ? cardEventName(previous.event, previous.fighters) : '';
    const former = [...new Set([...(Array.isArray(remembered?.former) ? remembered.former : []), remembered?.title, oldTitle].filter((n) => typeof n === 'string' && !!n && cardWeekKey(n) !== cardWeekKey(title)))];
    if (remembered?.title === title && Array.isArray(remembered.former) && remembered.former.length === former.length && remembered.former.every((n, i) => n === former[i]))
        return null;
    return { ...history, [key]: { day, title, former, eventId: id } };
}
/** Result joins across renamed cards must match both sides of the original bout. */
export function revisedBoutResults(rows, findTitle, nameKey, now) {
    const keyOf = (card, fighter, opponent, stat) => `${card.day}|${cardWeekKey(card.title)}|${nameKey(fighter)}|${nameKey(opponent)}|${stat}`;
    const hits = new Map();
    for (const r of rows) {
        if (r.result == null || !Number.isFinite(Number(r.result)) || !r.fighter || !r.opponent)
            continue;
        const ts = Date.parse(r.date);
        if (!Number.isFinite(ts) || ts > now)
            continue;
        const card = findTitle(r.event || '', ts);
        if (!card)
            continue;
        const key = keyOf(card, r.fighter, r.opponent, r.propType);
        if (!hits.has(key))
            hits.set(key, r);
    }
    return (card, fighter, opponent, stat) => {
        if (!fighter || !opponent)
            return undefined;
        return hits.get(keyOf(card, fighter, opponent, stat));
    };
}
/** An archive capture or bet timestamp is necessary: a future rematch can reuse a headline. */
export function cardTitleLookup(raw) {
    const history = raw && typeof raw === 'object' ? Object.values(raw) : [];
    const byAlias = new Map();
    for (const entry of [...history, RIYADH]) {
        if (!entry?.title || !Array.isArray(entry.former) || !entry.former.length)
            continue;
        const at = Date.parse(entry.day);
        if (!Number.isFinite(at))
            continue;
        for (const name of new Set([entry.title, ...entry.former])) {
            if (typeof name !== 'string')
                continue;
            const key = cardWeekKey(name);
            const matches = byAlias.get(key) ?? [];
            matches.push({ at, entry });
            byAlias.set(key, matches);
        }
    }
    return (event, at) => {
        if (!event || !Number.isFinite(at))
            return undefined;
        const entries = byAlias.get(cardWeekKey(event));
        if (!entries)
            return undefined;
        const matches = entries.filter(e => at >= e.at - 14 * DAY && at < e.at + 3 * DAY);
        // The confirmed Riyadh correction takes priority over a delayed old headline.
        if (matches.some(m => m.entry === RIYADH))
            return RIYADH;
        const identities = new Set(matches.map(m => m.entry));
        return identities.size === 1 ? matches[0].entry : undefined;
    };
}
//# sourceMappingURL=card-title-history.js.map