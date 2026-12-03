// GLOW-UP 556k — Fight-day lines: the card's real first bell.
// UFCStats dates a card to the day, so what keyed off that date either stopped
// at the card day's midnight (the line refresh, so Saturday's moves and late
// scratches never came in) or guessed 7 PM (the Slate Check countdown, wrong for
// any card outside US prime time). Underdog and PrizePicks send each fight's
// start time with the lines the extension already fetches: this keeps the times
// per fighter and book, and the card's first bell is the earliest one among the
// card's fighters. Pure, so it can be checked without Chrome.
import { fnNormName } from './fight-night.js';
import { cardDateMs } from './card-week.js';
import type { StoredCard } from './card-week.js';

export const FIGHT_STARTS_KEY = 'fight_starts_v1';
export const CARD_START_KEY = 'card_start_v1';
/** Set once the card's first fight has graded, which ends the fight-day line refresh. */
export const CARD_STARTED_KEY = 'card_started_v1';
export const FIRST_BELL_LEAD_MS = 10 * 60_000;
export const LAST_REFRESH_MARGIN_MS = 60_000;

export type StartSource = 'ud' | 'pp';
export interface StartSeen { name: string; at: number }
/** By normalized fighter name, then book: the start time last seen and when. */
export type FightStarts = Record<string, Partial<Record<StartSource, { at: number; seen: number }>>>;
export interface CardStart { event: string; date: string; at: number; src: StartSource; fighter: string }
export interface CardStarted { event: string; date: string; at: number }

const KEEP_MS = 10 * 86_400_000;
// A time this far from the card's day belongs to another card (a fighter's next booking).
const BEFORE_DAY_MS = 12 * 3_600_000;
const AFTER_DAY_MS = 36 * 3_600_000;

const list = (v: unknown): any[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
const isMma = (s: unknown): boolean => !s || /\bmma\b|\bufc\b/i.test(String(s));

/** Underdog's lines payload: each appearance's match (games or solo_games) has `scheduled_at`. */
export function startsFromUnderdog(data: any): StartSeen[] {
  const when = new Map<string, number>();
  for (const g of [...list(data?.games), ...list(data?.solo_games)]) {
    const at = Date.parse(String(g?.scheduled_at || ''));
    if (g?.id != null && Number.isFinite(at) && isMma(g?.sport_id)) when.set(String(g.id), at);
  }
  if (!when.size) return [];
  const players = new Map<string, any>(list(data?.players).filter((p) => p?.id != null).map((p) => [String(p.id), p]));
  const out: StartSeen[] = [];
  for (const a of list(data?.appearances)) {
    const at = when.get(String(a?.match_id ?? ''));
    if (at == null) continue;
    const p = players.get(String(a?.player_id ?? '')) || {};
    if (!isMma(p.sport_id)) continue;
    const name = String(p.full_name || p.name || `${p.first_name || ''} ${p.last_name || ''}`).trim();
    if (name) out.push({ name, at });
  }
  return out;
}

/** PrizePicks' projections payload: each MMA/UFC projection carries `start_time`. */
export function startsFromPrizePicks(data: any): StartSeen[] {
  const players = new Map<string, any>();
  const leagues = new Map<string, string>();
  for (const inc of list(data?.included)) {
    if (inc?.id == null) continue;
    if (inc.type === 'new_player' || inc.type === 'player') players.set(String(inc.id), inc);
    else if (inc.type === 'league') leagues.set(String(inc.id), String(inc.attributes?.name || inc.attributes?.display_name || inc.attributes?.abbreviation || ''));
  }
  const out: StartSeen[] = [];
  for (const p of list(data?.data)) {
    if (p?.type !== 'projection') continue;
    const league = leagues.get(String(p.relationships?.league?.data?.id ?? '')) || '';
    if (!/\bmma\b|\bufc\b/i.test(league)) continue;
    const at = Date.parse(String(p.attributes?.start_time || ''));
    if (!Number.isFinite(at)) continue;
    const pid = p.relationships?.new_player?.data?.id ?? p.relationships?.player?.data?.id;
    const pl = pid != null ? players.get(String(pid)) : null;
    const name = String(pl?.attributes?.name || pl?.attributes?.display_name || '').trim();
    if (name) out.push({ name, at });
  }
  return out;
}

/** Fold one fetch's times in: the earliest per fighter this fetch wins for that book;
 *  entries no book has re-sent in 10 days are dropped. */
export function mergeFightStarts(prev: unknown, seen: StartSeen[], src: StartSource, now = Date.now()): FightStarts {
  const out: FightStarts = {};
  if (prev && typeof prev === 'object') {
    for (const [name, bySrc] of Object.entries(prev as FightStarts)) {
      const kept: FightStarts[string] = {};
      for (const [s, v] of Object.entries(bySrc || {}) as Array<[StartSource, { at: number; seen: number }]>) {
        if (v && Number.isFinite(v.at) && now - Number(v.seen) < KEEP_MS) kept[s] = v;
      }
      if (Object.keys(kept).length) out[name] = kept;
    }
  }
  const fresh = new Map<string, number>();
  for (const { name, at } of seen) {
    const k = fnNormName(name);
    if (k && Number.isFinite(at)) fresh.set(k, Math.min(at, fresh.get(k) ?? Infinity));
  }
  for (const [k, at] of fresh) out[k] = { ...(out[k] || {}), [src]: { at, seen: now } };
  return out;
}

/** The card's first bell: the earliest start time any book gives one of its fighters. */
export function cardFirstBell(card: StoredCard, starts: FightStarts | null | undefined): CardStart | null {
  const day = card?.date ? cardDateMs(card.date) : NaN;
  if (!Number.isFinite(day) || !starts) return null;
  let best: CardStart | null = null;
  for (const { f1, f2 } of card?.fighters || []) {
    for (const fighter of [f1, f2]) {
      const bySrc = starts[fnNormName(fighter)];
      for (const [src, v] of Object.entries(bySrc || {}) as Array<[StartSource, { at: number }]>) {
        if (!v || v.at < day - BEFORE_DAY_MS || v.at > day + AFTER_DAY_MS) continue;
        if (!best || v.at < best.at) best = { event: card?.event || '', date: card?.date || '', at: v.at, src, fighter };
      }
    }
  }
  return best;
}

/** A stored first bell or started mark, if it is this card's. */
export function forCard<T extends { event: string; date: string }>(v: unknown, card: StoredCard): T | null {
  const x = v as T | null;
  return x && card && x.event === card.event && x.date === card.date ? x : null;
}
