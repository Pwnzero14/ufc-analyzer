// 678 — Pace Fade Index (audit A3 / N1).
//
// How much of a fighter's striking survives past the first round: his significant
// strikes per minute after round 1, over his rate in round 1, across his last 5 fights
// that reached round 3 (at least 2 minutes into it, so the late rate is not one
// flurry). Below PACE_FADE_CUT his volume dies late, and 3-round SS lines are built
// on a full 15 minutes of it.
//
// Tested on the archive's 3-round SS lines with results (44 cards, 04-18 to 10-31,
// 463 fighters, DK opener first, the index cut to fights before each card, from the
// UFCStats public copy): under 0.8 the SS under hit 47 of 67 (70%), against 271 of 463
// (59%) for every SS under; 25/35 in the older half and 22/32 in the newer one. Where
// the model leaned over on those fighters (4 times on the 14 cards of saved leans) it
// went under 3 times. Small, so it starts as a Challenger: graded live, never in the lean.
//
// The cached fight history keeps round 1 and the total, not round 3, so the late rate
// is rounds 2 on: (total − R1) over (minutes − 5). On the test above that read and the
// round-3-only read agreed (70% and 70% under the cut). Pure, so it can be checked
// without Chrome.

export interface PaceFight {
  sigStr?: number | null;
  sigStrR1?: number | null;
  round?: number | null;
  timeSecs?: number | null;
}

export const PACE_FADE_CUT = 0.8;
/** Fights that reached round 3 the index reads, newest first. */
export const PACE_FADE_FIGHTS = 5;
/** Fewer qualifying fights than this and there is no index. */
export const PACE_FADE_MIN = 3;

/** The index from a fight history ordered newest first, or null without enough fights. */
export function paceFadeIndex(history: PaceFight[] | null | undefined): { index: number; fights: number } | null {
  const rows: Array<[number, number]> = [];
  for (const h of history || []) {
    const ss = Number(h?.sigStr), r1 = Number(h?.sigStrR1), rd = Number(h?.round), secs = Number(h?.timeSecs);
    if (!Number.isFinite(ss) || !Number.isFinite(r1) || !Number.isFinite(rd) || !Number.isFinite(secs)) continue;
    // Reached round 3 and lasted 2+ minutes into it (12 minutes in all).
    if (rd < 3 || secs < 12 * 60 || r1 < 0 || ss < r1) continue;
    const lateMin = secs / 60 - 5;
    rows.push([r1 / 5, (ss - r1) / lateMin]);
    if (rows.length >= PACE_FADE_FIGHTS) break;
  }
  if (rows.length < PACE_FADE_MIN) return null;
  const early = rows.reduce((a, [x]) => a + x, 0);
  const late = rows.reduce((a, [, y]) => a + y, 0);
  if (!(early > 0)) return null;
  return { index: Math.round((late / early) * 100) / 100, fights: rows.length };
}
