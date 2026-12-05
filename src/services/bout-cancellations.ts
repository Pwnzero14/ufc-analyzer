import { NAME_ALIASES, foldLetters } from '../config/index.js';
import { cardEventName, cardWeekKey } from './card-week.js';
import { officialCardIdentity } from './card-title-history.js';

export const BOUT_HISTORY_KEY = 'official_bout_history_v1';
const DAY = 86_400_000;
type Bout = { f1: string; f2: string; scheduledRounds?: number };
type Card = { event: string; date: string; url: string; fighters: Bout[] };
type Observed = { day: string; aliases: string[]; booked: string[]; completed?: string[]; checkedAt?: number };
type History = Record<string, Observed>;
export type BoutCancellation = { reason: string; source?: string };

const plain = (s: string): string => foldLetters(String(s || '')).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim().replace(/\s+/g, ' ');
const aliases = new Map(Object.entries(NAME_ALIASES).map(([a, b]) => [plain(a), plain(b)]));
function boutKey(fighter: string, opponent: string): string {
  const a = plain(fighter), b = plain(opponent);
  if (!a || !b || a === b || !a.includes(' ') || !b.includes(' ')) return '';
  const left = aliases.get(a) ?? a, right = aliases.get(b) ?? b;
  return left === right ? '' : [left, right].sort().join('|');
}
const pairKeys = (bouts: Bout[]) => [...new Set(bouts.map(b => boutKey(b.f1, b.f2)).filter(Boolean))];
const historyOf = (raw: unknown): History => raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as History : {};

// The promoter explicitly confirmed these original bouts did not go ahead.
const RIYADH = {
  day: '2026-12-05',
  announced: '2026-12-03',
  aliases: ['UFC Fight Night: Adesanya vs. Magomedov', 'UFC Fight Night: Adesanya vs. Kopylov'],
  bouts: pairKeys([{ f1: 'Israel Adesanya', f2: 'Shara Magomedov' }, { f1: 'Mario Pinto', f2: 'Serghei Spivac' }]),
  source: 'https://www.ufc.com/news/updates-ufc-saudi-arabia',
};

/** Keep previously booked pairs even after an upcoming card drops them. */
export function observeBookedBouts(raw: unknown, card: Card): History | null {
  const id = officialCardIdentity(card.url, card.date);
  const pairs = pairKeys(card.fighters);
  if (!id || !card.event || !pairs.length) return null;
  const history = historyOf(raw), key = `${id.id}|${id.day}`, prev = history[key];
  if (prev?.completed) return null;
  const booked = [...new Set([...(prev?.booked ?? []), ...pairs])];
  const names = [...new Set([...(prev?.aliases ?? []), cardEventName(card.event, card.fighters)])];
  if (booked.length === prev?.booked.length && names.length === prev.aliases.length) return null;
  return { ...history, [key]: { day: id.day, booked, aliases: names } };
}

/** A partial results page, missing scores or a different card never confirms a cancellation. */
export function confirmCompletedBouts(raw: unknown, card: Card, scored: Bout[], now: number): History | null {
  const id = officialCardIdentity(card.url, card.date);
  if (!id || !card.event || Date.parse(id.day) > now) return null;
  const history = historyOf(raw), key = `${id.id}|${id.day}`, prev = history[key];
  if (!prev?.booked.length) return null;
  const listed = pairKeys(card.fighters), completed = pairKeys(scored);
  if (listed.length < 4 || listed.length !== card.fighters.length || completed.length !== listed.length ||
      !listed.every(k => completed.includes(k)) || completed.filter(k => prev.booked.includes(k)).length < 3) return null;
  const aliases = [...new Set([...prev.aliases, cardEventName(card.event, card.fighters)])];
  if (prev.completed?.length === completed.length && prev.completed.every(k => completed.includes(k)) &&
      prev.aliases.length === aliases.length) return null;
  return { ...history, [key]: { ...prev, completed, aliases, checkedAt: now } };
}

export function canceledBoutLookup(raw: unknown, now = Date.now()): (event: string, placedAt: number, fighter: string, opponent: string | null | undefined) => BoutCancellation | undefined {
  const published = new Set(RIYADH.aliases.map(cardWeekKey));
  const known = Object.values(historyOf(raw)).filter(e => Array.isArray(e.aliases) && Array.isArray(e.booked) &&
    Array.isArray(e.completed) && Number(e.checkedAt) <= now).map(e => ({
      day: Date.parse(e.day), names: new Set(e.aliases.map(cardWeekKey)),
      canceled: new Set(e.booked.filter(p => !e.completed!.includes(p))),
    }));
  const isWindow = (at: number, day: number) => at >= day - 14 * DAY && at < day + 3 * DAY;
  return (event, at, fighter, opponent) => {
    if (!event || !Number.isFinite(at) || !opponent) return undefined;
    const key = boutKey(fighter, opponent);
    if (!key) return undefined;
    const name = cardWeekKey(event);
    if (now >= Date.parse(RIYADH.announced) && published.has(name) && isWindow(at, Date.parse(RIYADH.day)) && RIYADH.bouts.includes(key)) {
      return { reason: 'UFC confirmed the original matchup was canceled.', source: RIYADH.source };
    }
    const matches = known.filter(e => isWindow(at, e.day) && e.names.has(name));
    if (matches.length === 1 && matches[0].canceled.has(key)) {
      return { reason: 'The original matchup was booked but did not take place on the completed UFCStats card.' };
    }
    return undefined;
  };
}

export function cancellationDisposition(legs: ReadonlyArray<BoutCancellation | undefined>): 'none' | 'partial' | 'void' {
  if (!legs.some(Boolean)) return 'none';
  return legs.every(Boolean) ? 'void' : 'partial';
}

/** Cancellation decisions are shared by the archive ledger and the live tracker.
 *  1107: on a pick'em app (Underdog, PrizePicks, Pick6, Betr) a canceled leg just
 *  drops and the slip settles on the rest at the smaller slip's price, so
 *  `pickem` slips with 2+ live picks settle like any voided leg instead of waiting on the book. */
export function cancellationSettlement(
  legs: ReadonlyArray<BoutCancellation | undefined>, allVoided: boolean,
  recordedReturn: unknown, pickem = false,
): { suppressPrice: boolean; awaitingBook: boolean; autoVoid: boolean } {
  const mode = cancellationDisposition(legs);
  const haveReturn = recordedReturn != null && recordedReturn !== '' && Number.isFinite(Number(recordedReturn));
  // A pick'em slip cut down to one live pick is refunded by the app, so that
  // case still waits on the book.
  const reprices = pickem && mode === 'partial' && !allVoided && legs.filter(l => !l).length >= 2;
  return {
    suppressPrice: mode !== 'none' && !reprices,
    autoVoid: mode !== 'none' && allVoided,
    awaitingBook: mode === 'partial' && !allVoided && !haveReturn && !reprices,
  };
}
