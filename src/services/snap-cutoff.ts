// 676 — Which saved leans count as "before the card".
//
// The analyzer saves its leans (ai_lean_snapshots_v1) and the board (best_picks_snapshots_v1)
// once per day it renders, keyed on the SAVE day. Nothing stopped a save once the card had
// started: since the laptop began re-rendering on its own (hourly rechecks, auto-reloads),
// the last three cards each got a save during or after the fights, and every reader that
// takes "the latest save per card" (calibration, the WIN % cells, records, recaps, rule
// checks) graded that one instead of the read that stood at the first bell. On 11-03 it
// covered 16 of Moicano vs Nolan's picks and 20 of UFC 333's. A save made on fight day
// also replaced that day's earlier, pre-card one (same key), so the Saturday read was lost.
//
// From 676 a snapshot carries `cardDate` (the card's day, YYYY-MM-DD) and, when the books
// gave one, `cardStart` (the first bell); the analyzer stops saving once the card starts.
// Older snapshots only know the save day, so the card's day comes from prop_archive_v1.
// Pure, so it can be checked without Chrome.
import { lockCutoffMs } from './locks.js';
import { cardDateMs } from './card-week.js';

type Snap = Record<string, any>;
const H = 3_600_000;

/** A time as its local calendar day, YYYY-MM-DD (UFCStats card dates parse to local midnight). */
export function localDay(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A card date in any stored form ("November 07, 2026", "2026-11-07", an archive row's
 *  ISO time at local midnight) as the card's day, YYYY-MM-DD; '' when it does not parse. */
export function cardDayOf(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return localDay(cardDateMs(s));
}

/** When a snapshot was saved: lean snapshots stamp capturedAt, board snapshots `date`. */
export function snapTakenMs(s: Snap | null | undefined): number {
  return Date.parse(String(s?.capturedAt || s?.date || ''));
}

/** The moment a card counts as started: the books' first bell when it sits on the card's
 *  day, else 21:00 UTC on the card's Saturday (the Locks freeze, before any US prelims). */
export function cardStartMs(cardDay: string, firstBell?: unknown): number | null {
  const mark = lockCutoffMs(cardDay);
  if (mark == null) return null;
  const bell = typeof firstBell === 'number' ? firstBell : Date.parse(String(firstBell || ''));
  // A time this far from the card's day belongs to another card (card-start.ts keeps a similar window).
  return Number.isFinite(bell) && bell > mark - 30 * H && bell < mark + 44 * H ? bell : mark;
}

/** Each archived card's day, by the caller's event key. Built once per read and passed to
 *  preCardSnaps, so a panel that filters both stores scans the archive once. */
export function archiveCardDays(rows: unknown, keyOf: (event: string) => string): Map<string, string> {
  const out = new Map<string, string>();
  if (!Array.isArray(rows)) return out;
  const keyFor = new Map<string, string>();
  const dayFor = new Map<string, string>();
  for (const r of rows as Array<Record<string, unknown>>) {
    const ev = String(r?.event || '');
    if (!ev) continue;
    let k = keyFor.get(ev);
    if (k === undefined) { k = keyOf(ev) || ''; keyFor.set(ev, k); }
    if (!k || out.has(k)) continue;
    const raw = String(r?.date || '');
    let day = dayFor.get(raw);
    if (day === undefined) { day = cardDayOf(raw); dayFor.set(raw, day); }
    if (day) out.set(k, day);
  }
  return out;
}

/** Drop the saves made after their card started. The card's day is the newest snapshot's
 *  own `cardDate` (676+), else the archive's day for that card; a card with neither keeps
 *  every save, as before. Saves of a card that has not started are never touched. */
export function preCardSnaps<T extends Snap = Snap>(
  snaps: unknown,
  keyOf: (event: string) => string,
  cardDays: Map<string, string>,
): T[] {
  if (!Array.isArray(snaps)) return [];
  const keyFor = new Map<string, string>();
  const kOf = (s: Snap): string => {
    const ev = String(s?.event || '');
    let k = keyFor.get(ev);
    if (k === undefined) { k = ev ? keyOf(ev) || '' : ''; keyFor.set(ev, k); }
    return k;
  };
  const own = new Map<string, { at: number; day: string; bell: unknown }>();
  for (const s of snaps as Snap[]) {
    const day = cardDayOf(s?.cardDate);
    if (!day) continue;
    const k = kOf(s);
    const at = snapTakenMs(s) || 0;
    const prev = own.get(k);
    if (k && (!prev || at > prev.at)) own.set(k, { at, day, bell: s?.cardStart });
  }
  const cut = new Map<string, number | null>();
  const cutoffFor = (k: string): number | null => {
    if (cut.has(k)) return cut.get(k)!;
    const o = own.get(k);
    const c = o ? cardStartMs(o.day, o.bell) : cardStartMs(cardDays.get(k) || '');
    cut.set(k, c);
    return c;
  };
  return (snaps as T[]).filter((s) => {
    const k = kOf(s);
    if (!k) return true;
    const c = cutoffFor(k);
    const at = snapTakenMs(s);
    return c == null || !Number.isFinite(at) || at <= c;
  });
}

/** True once the upcoming card has started: the analyzer stops saving snapshots then,
 *  since a save made during the fights is not a read anyone could have bet, and on
 *  fight day it would replace that day's pre-card save. */
export function cardHasStarted(cardDay: string, firstBell: unknown, now = Date.now()): boolean {
  const c = cardStartMs(cardDay, firstBell);
  return c != null && now > c;
}
