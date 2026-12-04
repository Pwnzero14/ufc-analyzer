import { cardEventName, cardWeekKey } from './card-week.js';

export const CARD_TITLE_HISTORY_KEY = 'card_title_history_v1';

type Card = { event?: string; date?: string; url?: string; fighters?: Array<{ f1: string; f2: string; scheduledRounds?: number }> };
export type CardTitle = { day: string; title: string; former: string[]; eventId?: string };
type Title = CardTitle;
type History = Record<string, Title>;
const DAY = 86_400_000;
const RIYADH: Title = {
  day: '2026-12-05',
  title: 'UFC Fight Night: Adesanya vs. Kopylov',
  former: ['UFC Fight Night: Adesanya vs. Magomedov'],
};

const eventId = (url: string): string => {
  const m = /^https?:\/\/(?:www\.)?ufcstats\.com\/event-details\/([a-f0-9]+)\/?(?:[?#].*)?$/i.exec(url.trim());
  return m?.[1].toLowerCase() ?? '';
};
const eventDay = (date: string): string => {
  const text = date.trim().replace(/\b([A-Za-z]{3})\./g, '$1');
  const ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(text) ? text : `${text} UTC`);
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '';
};
export const matchesCardIdentity = (card: CardTitle, url: string, date: string): boolean =>
  eventDay(date) === card.day && (!card.eventId || card.eventId === eventId(url));
export const officialCardIdentity = (url: string, date: string): { id: string; day: string } | null => {
  const id = eventId(url), day = eventDay(date);
  return id && day ? { id, day } : null;
};

/** Only the same UFCStats event ID on the same calendar day can establish an alias. */
export function rememberCardTitle(raw: unknown, card: Card, previous?: Card): History | null {
  const id = eventId(card.url ?? '');
  const day = eventDay(card.date ?? '');
  if (!id || !day || !card.event || !card.fighters?.length) return null;
  const title = cardEventName(card.event, card.fighters);
  const history: History = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as History : {};
  const key = `${id}|${day}`;
  const remembered = history[key];
  const oldTitle = previous?.event && eventId(previous.url ?? '') === id && eventDay(previous.date ?? '') === day
    ? cardEventName(previous.event, previous.fighters) : '';
  const former = [...new Set([...(Array.isArray(remembered?.former) ? remembered.former : []), remembered?.title, oldTitle].filter((n): n is string =>
    typeof n === 'string' && !!n && cardWeekKey(n) !== cardWeekKey(title),
  ))];
  if (remembered?.title === title && Array.isArray(remembered.former) && remembered.former.length === former.length && remembered.former.every((n, i) => n === former[i])) return null;
  return { ...history, [key]: { day, title, former, eventId: id } };
}

type ResultRow = { event?: string; date: string; fighter: string; opponent?: string | null; propType: string; result?: unknown };
/** Result joins across renamed cards must match both sides of the original bout. */
export function revisedBoutResults<T extends ResultRow>(
  rows: T[], findTitle: ReturnType<typeof cardTitleLookup>, nameKey: (name: string) => string, now: number,
): (card: CardTitle, fighter: string, opponent: string, stat: string) => T | undefined {
  const keyOf = (card: CardTitle, fighter: string, opponent: string, stat: string) =>
    `${card.day}|${cardWeekKey(card.title)}|${nameKey(fighter)}|${nameKey(opponent)}|${stat}`;
  const hits = new Map<string, T>();
  for (const r of rows) {
    if (r.result == null || !Number.isFinite(Number(r.result)) || !r.fighter || !r.opponent) continue;
    const ts = Date.parse(r.date);
    if (!Number.isFinite(ts) || ts > now) continue;
    const card = findTitle(r.event || '', ts);
    if (!card) continue;
    const key = keyOf(card, r.fighter, r.opponent, r.propType);
    if (!hits.has(key)) hits.set(key, r);
  }
  return (card, fighter, opponent, stat) => {
    if (!fighter || !opponent) return undefined;
    return hits.get(keyOf(card, fighter, opponent, stat));
  };
}

/** An archive capture or bet timestamp is necessary: a future rematch can reuse a headline. */
export function cardTitleLookup(raw: unknown): (event: string, at: number) => Title | undefined {
  const history = raw && typeof raw === 'object' ? Object.values(raw as History) : [];
  const byAlias = new Map<string, Array<{ at: number; entry: Title }>>();
  for (const entry of [...history, RIYADH]) {
    if (!entry?.title || !Array.isArray(entry.former) || !entry.former.length) continue;
    const at = Date.parse(entry.day);
    if (!Number.isFinite(at)) continue;
    for (const name of new Set([entry.title, ...entry.former])) {
      if (typeof name !== 'string') continue;
      const key = cardWeekKey(name);
      const matches = byAlias.get(key) ?? [];
      matches.push({ at, entry });
      byAlias.set(key, matches);
    }
  }
  return (event, at) => {
    if (!event || !Number.isFinite(at)) return undefined;
    const entries = byAlias.get(cardWeekKey(event));
    if (!entries) return undefined;
    const matches = entries.filter(e => at >= e.at - 14 * DAY && at < e.at + 3 * DAY);
    // The confirmed Riyadh correction takes priority over a delayed old headline.
    if (matches.some(m => m.entry === RIYADH)) return RIYADH;
    const identities = new Set(matches.map(m => m.entry));
    return identities.size === 1 ? matches[0].entry : undefined;
  };
}
