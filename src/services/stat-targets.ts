// GLOW-UP 628 · R1 SS and TD TARGETS.
// Like the FP TARGETS strip (619b), for round-one significant strikes and
// takedowns: the posted lines on this card that sit furthest from the line
// predictor's own number (Generate Predictions), the best three overs and the
// best three unders. The predictor's number is what the board's 627 Challengers
// already read: a TD number 0.75+ above a posted line is the "td-pred-over" check.
//
// Every past card with stored predictions and settled lines is replayed with the
// same rule, so each strip carries its own record from your data instead of a
// number frozen in the code. Display only: nothing here moves a lean or a pick.

import type { PredictionEvent, PropArchiveRecord } from '../types/index.js';

export type TargetStat = 'td' | 'ss_r1';
export type TargetSide = 'over' | 'under';

/** How far the predictor has to sit from a line before it is a target. */
export const TARGET_RULES: Record<TargetStat, { label: string; propType: string; minGap: number; minRel: number }> = {
  // Takedowns: at least 0.75 of a takedown, the 627 Challenger's band.
  td: { label: 'TD', propType: 'TD', minGap: 0.75, minRel: 0 },
  // Round-one strikes: at least 15% of the line and 1.5 strikes, so a 6.5 line
  // needs about 1.5 and a 20.5 line about 3.
  ss_r1: { label: 'R1 SS', propType: 'SS_R1', minGap: 1.5, minRel: 0.15 },
};

export interface TargetLine { book: string; line: number; overOk?: boolean; underOk?: boolean; rounds?: number }
/**
 * 708: R1 SS unders in 5-round fights rank first. Main events open slower: on
 * 8 cards with stored predictions the strip's unders went 16/23 → 18/23 with
 * this boost (halves 9/12 → 11/12, 7/11 → 7/11), and 5-round R1 lines went over
 * 17/46 (37%; the 11-06 audit had 19/58) against 44% for any R1 line.
 */
export const R1_5R_UNDER_BOOST = 0.3;
export interface StatTarget {
  name: string;
  stat: TargetStat;
  side: TargetSide;
  book: string;
  line: number;
  pred: number;
  /** In the side's favour: pred − line for an over, line − pred for an under. */
  gap: number;
  /** gap / line. */
  rel: number;
  /** 708: added to the ranking score (R1 SS unders in 5-round fights). */
  boost?: number;
}

const EPS = 1e-9;

/** The qualifying side at one book, or null. */
export function targetAt(name: string, stat: TargetStat, pred: number, l: TargetLine): StatTarget | null {
  if (!Number.isFinite(pred) || !Number.isFinite(l.line) || l.line <= 0) return null;
  const r = TARGET_RULES[stat];
  const d = pred - l.line;
  const side: TargetSide = d > 0 ? 'over' : 'under';
  if (side === 'over' ? l.overOk === false : l.underOk === false) return null;
  const gap = Math.abs(d);
  const rel = gap / l.line;
  if (gap < r.minGap - EPS || rel < r.minRel - EPS) return null;
  const boost = stat === 'ss_r1' && side === 'under' && l.rounds === 5 ? R1_5R_UNDER_BOOST : 0;
  return { name, stat, side, book: l.book, line: l.line, pred, gap, rel, ...(boost ? { boost } : {}) };
}

/** The ranking key: TD by takedowns, R1 SS by share of the line. */
export const targetScore = (t: StatTarget): number => (t.stat === 'td' ? t.gap : t.rel) + (t.boost ?? 0);

/**
 * One target per fighter (his widest gap at any book; ties go to the better
 * number for the side), then the best `perSide` overs and unders.
 */
export function pickTargets(cands: StatTarget[], perSide = 3): { over: StatTarget[]; under: StatTarget[] } {
  const best = new Map<string, StatTarget>();
  for (const t of cands) {
    const cur = best.get(t.name);
    const better = !cur || targetScore(t) > targetScore(cur) + EPS
      || (Math.abs(targetScore(t) - targetScore(cur)) <= EPS && (t.side === 'over' ? t.line < cur.line : t.line > cur.line));
    if (better) best.set(t.name, t);
  }
  const all = [...best.values()].sort((a, b) => targetScore(b) - targetScore(a) || a.name.localeCompare(b.name));
  return { over: all.filter(t => t.side === 'over').slice(0, perSide), under: all.filter(t => t.side === 'under').slice(0, perSide) };
}

export interface TargetRecord {
  cards: number;
  over: { hit: number; n: number };
  under: { hit: number; n: number };
  /** Every settled line of the stat on those cards: how often it went over. */
  base: { over: number; n: number };
}
export const emptyRecord = (): TargetRecord => ({ cards: 0, over: { hit: 0, n: 0 }, under: { hit: 0, n: 0 }, base: { over: 0, n: 0 } });

function normName(s: string): string {
  return String(s || '').replace(/[​-‍﻿­]/g, '').replace(/\./g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Replays the rule on every past card that has stored predictions and settled
 * lines: the archived line at each book (the latest one seen), the predictor's
 * number from that card, the top three each side, graded against the result.
 * A line the fighter landed exactly on is a push and is left out. Which sides a
 * book offered isn't archived, so every side counts here.
 */
export function replayTargets(events: PredictionEvent[], rows: PropArchiveRecord[], stat: TargetStat, now = Date.now()): TargetRecord {
  const rec = emptyRecord();
  const type = TARGET_RULES[stat].propType;
  const memo = new Map<string, string>();
  const norm = (s: string): string => { let v = memo.get(s); if (v === undefined) { v = normName(s); memo.set(s, v); } return v; };
  const mine = rows.filter(r => r && String(r.propType) === type && !(r as { dismissed?: boolean }).dismissed
    && Number.isFinite(Number(r.result)) && Number.isFinite(Number(r.line ?? r.openLine)) && Number(r.line ?? r.openLine) > 0);
  if (!mine.length) return rec;
  const evOf = mine.map(r => norm(String(r.event || '')));
  for (const ev of events) {
    const at = Date.parse(String(ev.date || ''));
    if (!ev.settled && !(Number.isFinite(at) && at < now - 36 * 3_600_000)) continue;
    const key = norm(ev.event).slice(0, 20);
    if (!key) continue;
    // fighter → book → row (one row per book; the archive can repeat one)
    const byFighter = new Map<string, Map<string, PropArchiveRecord>>();
    for (let i = 0; i < mine.length; i++) {
      if (!evOf[i].includes(key)) continue;
      const r = mine[i];
      const f = norm(String(r.fighter || ''));
      const m = byFighter.get(f) || new Map<string, PropArchiveRecord>();
      byFighter.set(f, m);
      const book = String(r.platform || '').toLowerCase() || 'book';
      if (!m.has(book)) m.set(book, r);
    }
    if (!byFighter.size) continue;
    const cands: StatTarget[] = [];
    const result = new Map<string, number>();
    for (const [f, books] of byFighter) {
      for (const r of books.values()) {
        const line = Number(r.line ?? r.openLine), res = Number(r.result);
        if (res !== line) { rec.base.n++; if (res > line) rec.base.over++; }
      }
      const p = ev.predictions.find(x => norm(x.fighter) === f);
      const pred = p ? (stat === 'td' ? p.td?.line : p.ss_r1?.line) : undefined;
      if (typeof pred !== 'number' || !Number.isFinite(pred)) continue;
      for (const [book, r] of books) {
        const rounds = (p as { scheduledRounds?: number } | undefined)?.scheduledRounds;
        const t = targetAt(f, stat, pred, { book, line: Number(r.line ?? r.openLine), ...(rounds ? { rounds } : {}) });
        if (t) { cands.push(t); result.set(`${f}|${book}`, Number(r.result)); }
      }
    }
    const picked = pickTargets(cands);
    let any = false;
    for (const t of [...picked.over, ...picked.under]) {
      const res = result.get(`${t.name}|${t.book}`);
      if (res === undefined || res === t.line) continue;
      any = true;
      const c = t.side === 'over' ? rec.over : rec.under;
      c.n++;
      if (t.side === 'over' ? res > t.line : res < t.line) c.hit++;
    }
    if (any) rec.cards++;
  }
  return rec;
}

/**
 * 708: a column has no edge yet when 15+ graded targets hit no more than 3
 * points above the plain rate for that side (R1 SS overs: 11/24, 46%, against
 * 44% of all R1 lines going over).
 */
export function sideHasNoEdge(rec: TargetRecord | null | undefined, side: TargetSide): boolean {
  if (!rec || !rec.base.n) return false;
  const c = side === 'over' ? rec.over : rec.under;
  if (c.n < 15) return false;
  const base = side === 'over' ? rec.base.over / rec.base.n : 1 - rec.base.over / rec.base.n;
  return c.hit / c.n <= base + 0.03;
}

/** "12/30 (40%)", or "none yet". */
export function fmtRec(c: { hit: number; n: number }): string {
  return c.n ? `${c.hit}/${c.n} (${Math.round((c.hit / c.n) * 100)}%)` : 'none yet';
}
