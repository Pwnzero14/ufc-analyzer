// PASS 766 — ≡ 100% AGREED: the props where every one of the analyzer's other reads
// (the Challengers, the line predictor, the scout reads, the breakdowns: 695b's signal
// stack) sides with the board's lean, at least two of them. Pure helpers: the list's
// order, the per-card log it saves before the prelims, and that log's record.

export type FaSide = 'over' | 'under';
export interface FaSrc { name: string; side: FaSide; agree: boolean }
export interface FaPick {
  fighter: string; opp: string; stat: string; side: FaSide;
  line: number | null; book: string; srcs: FaSrc[];
  conf: number; trust: number | null;
}
export interface FaLogLeg { f: string; o: string; s: string; d: FaSide; l: number; b: string; n: number }
export interface FaLogCard { event: string; date: string; legs: FaLogLeg[] }
export type FaLog = Record<string, FaLogCard>;
export interface FaCount { n: number; hit: number }
export interface FaRecord { cards: number; all: FaCount; byN: Record<'2' | '3' | '4+', FaCount> }

/** A stack needs this many reads, every one agreeing, to make the list. */
export const FA_MIN_SRCS = 2;
export const FA_LOG_MAX = 40;

/** A full stack: at least FA_MIN_SRCS reads and none against the board. */
export function isFullAgree(srcs: FaSrc[]): boolean {
  return srcs.length >= FA_MIN_SRCS && srcs.every(s => s.agree);
}

/** Most reads first, then TRUST where it speaks, then the lean's confidence. */
export function rankFaPicks(picks: FaPick[]): FaPick[] {
  return [...picks].sort((a, b) =>
    b.srcs.length - a.srcs.length
    || (b.trust ?? -1) - (a.trust ?? -1)
    || b.conf - a.conf
    || a.fighter.localeCompare(b.fighter));
}

export function faBucket(n: number): '2' | '3' | '4+' {
  return n >= 4 ? '4+' : n === 3 ? '3' : '2';
}

/** The saved lists of past cards graded on their lines (the live card left out). */
export function faRecord(log: FaLog, curEk: string, grade: (ek: string, leg: FaLogLeg) => boolean | null): FaRecord {
  const out: FaRecord = { cards: 0, all: { n: 0, hit: 0 }, byN: { '2': { n: 0, hit: 0 }, '3': { n: 0, hit: 0 }, '4+': { n: 0, hit: 0 } } };
  for (const [ek, card] of Object.entries(log || {})) {
    if (ek === curEk || !card || !Array.isArray(card.legs)) continue;
    let graded = 0;
    for (const leg of card.legs) {
      const h = grade(ek, leg);
      if (h == null) continue;
      graded++;
      out.all.n++; if (h) out.all.hit++;
      const b = out.byN[faBucket(leg.n)];
      b.n++; if (h) b.hit++;
    }
    if (graded) out.cards++;
  }
  return out;
}
