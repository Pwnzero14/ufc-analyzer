// PASS 683 — ⏱ CARD DAY on the phone (audit X5).
//
// One panel at the top of the phone's Board through card week: the top 3 locks (with
// their results as the fights finish), the lines on the leans that moved since
// yesterday, the leans whose timing tag says BET NOW, and whether the last card was
// graded. Each piece already existed (Best Picks, Line Movers, the top bar); the panel
// only puts them on one screen. Display only: nothing here moves a pick.
//
// Pure, so it can be checked without Chrome.

/** How far back "since yesterday" looks. */
export const CARD_DAY_LOOKBACK_MS = 24 * 3600e3;
/** The panel shows from this many days before the card. */
export const CARD_DAY_LEAD_DAYS = 6;
/** ...until this long after the card's midnight (the main event ends after midnight). */
export const CARD_DAY_TAIL_MS = 30 * 3600e3;

export interface HistPoint { t: number; v: Record<string, number> }

/** A book's line as it stood at `at`: the last history point at or before then that has
 *  the book, or, when the book posted the line after `at`, the first number it posted.
 *  Null when the series never has the book. */
export function lineThen(series: HistPoint[] | null | undefined, token: string, at: number): number | null {
  if (!Array.isArray(series)) return null;
  let v: number | null = null, vt = -Infinity, first: number | null = null, ft = Infinity;
  for (const p of series) {
    const x = p?.v?.[token];
    if (typeof x !== 'number' || !Number.isFinite(x) || !Number.isFinite(p.t)) continue;
    if (p.t <= at && p.t >= vt) { v = x; vt = p.t; }
    if (p.t < ft) { first = x; ft = p.t; }
  }
  return v ?? first;
}

/** A book's newest line in the series, or null. */
export function lineNow(series: HistPoint[] | null | undefined, token: string): number | null {
  if (!Array.isArray(series)) return null;
  let v: number | null = null, vt = -Infinity;
  for (const p of series) {
    const x = p?.v?.[token];
    if (typeof x === 'number' && Number.isFinite(x) && Number.isFinite(p.t) && p.t >= vt) { v = x; vt = p.t; }
  }
  return v;
}

/** Every book in the series, in the order they first appear. */
export function seriesBooks(series: HistPoint[] | null | undefined): string[] {
  const out: string[] = [];
  if (Array.isArray(series)) for (const p of series) for (const k of Object.keys(p?.v || {})) if (!out.includes(k)) out.push(k);
  return out;
}

export interface CardDayMove { then: number; now: number; delta: number; gain: number }

/** The move on one lean's book since `at` (or since it posted, if later), when it clears
 *  `minDelta`. `gain` is signed so positive means the line moved the lean's way (a lower
 *  line for an over, a higher one for an under), the sign the Best Picks vintage chip uses. */
export function moveSince(series: HistPoint[] | null | undefined, token: string, now: number, dir: 'over' | 'under', at: number, minDelta: number): CardDayMove | null {
  if (!Number.isFinite(now)) return null;
  const then = lineThen(series, token, at);
  if (then == null) return null;
  const delta = Math.round((now - then) * 100) / 100;
  if (Math.abs(delta) < minDelta) return null;
  return { then, now, delta, gain: dir === 'under' ? delta : -delta };
}

/** Midnight (local) of a timestamp. */
const dayStart = (ts: number): number => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** Whether the panel shows for a card dated `cardTs` (its local midnight, as
 *  cardDateMs gives it), and the header word: CARD DAY, TOMORROW, CARD IN n DAYS.
 *  Null outside card week. */
export function cardDayWindow(cardTs: number, now = Date.now()): { label: string; days: number } | null {
  if (!Number.isFinite(cardTs)) return null;
  const start = dayStart(cardTs);
  if (now >= start + CARD_DAY_TAIL_MS) return null;
  const days = Math.max(0, Math.round((start - dayStart(now)) / 86_400_000));
  if (days > CARD_DAY_LEAD_DAYS) return null;
  return { days, label: days === 0 ? 'CARD DAY' : days === 1 ? 'TOMORROW' : `CARD IN ${days} DAYS` };
}
