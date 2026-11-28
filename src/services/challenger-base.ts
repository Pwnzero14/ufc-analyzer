// ── SAME-SIDE BASE (Challengers) ─────────────────────────────────────────────
// A Challenger is judged against the live lean on the legs where they differ, so
// 50% is the bar. Where the live model has no lean that bar is a coin, not the
// market: on cards where unders lost, an under idea looks far behind when it did
// about as well as taking the under on everything. Each Challenger card with a
// record now also shows how simply taking its side did on the same stats and
// cards: every posted line of each stat it called, on each card it called it on,
// graded at that line on its side, with each of its legs counting its own card,
// stat and side. Display only: no verdict, lean or rank changes.
// Pure: no storage, no DOM. The analyzer grades the posted lines.

import type { ChalRec } from './challenger-ready.js';

export type BaseSide = 'over' | 'under';
export interface BaseLeg { card: string; stat: string; side: BaseSide; hit: boolean }
export interface SideBase {
  /** The base hit rate, 0 to 1: each covered leg counts its card's, stat's and side's rate. */
  rate: number;
  /** Its legs with posted lines to compare, and its hits among them. */
  legs: number; hit: number;
  /** Its rate on those legs minus the base, in whole points. */
  edge: number;
  /** Posted lines graded (each card and stat once), and cards. */
  lines: number; cards: number;
  /** Its legs by stat and side, most first. */
  parts: Array<{ stat: string; side: BaseSide; legs: number }>;
}

/** One side's record over posted lines: hits and lines, pushes and lines with no result left out. */
export function sideRecord(lines: Array<{ line: number; result: number | null }>, side: BaseSide): ChalRec {
  let h = 0, n = 0;
  for (const l of lines) {
    if (l.result == null || !Number.isFinite(l.result) || !Number.isFinite(l.line) || l.result === l.line) continue;
    n++;
    if (side === 'over' ? l.result > l.line : l.result < l.line) h++;
  }
  return { h, n };
}

/** The same-side base for a Challenger's legs, or null when none has a posted line to compare. */
export function chalSideBase(legs: BaseLeg[], rateOf: (card: string, stat: string, side: BaseSide) => ChalRec | null): SideBase | null {
  let sum = 0, legsN = 0, hit = 0, lines = 0;
  const counted = new Set<string>();
  const cards = new Set<string>();
  const parts = new Map<string, { stat: string; side: BaseSide; legs: number }>();
  for (const l of legs) {
    const r = rateOf(l.card, l.stat, l.side);
    if (!r || !(r.n > 0)) continue;
    sum += r.h / r.n;
    legsN++;
    if (l.hit) hit++;
    cards.add(l.card);
    const k = `${l.card}|${l.stat}`;
    if (!counted.has(k)) { counted.add(k); lines += r.n; }
    const pk = `${l.stat}|${l.side}`;
    (parts.get(pk) || parts.set(pk, { stat: l.stat, side: l.side, legs: 0 }).get(pk)!).legs++;
  }
  if (!legsN) return null;
  const rate = sum / legsN;
  return {
    rate, legs: legsN, hit,
    edge: Math.round((hit / legsN) * 100) - Math.round(rate * 100),
    lines, cards: cards.size,
    parts: [...parts.values()].sort((a, b) => b.legs - a.legs || a.stat.localeCompare(b.stat) || a.side.localeCompare(b.side)),
  };
}
