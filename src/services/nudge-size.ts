// ── GLOW-UP 653 · EARNED NUDGE SIZES ───────────────────────────────────────
// The scout reads (v74: +4 / −5) and every promoted source (v76: +3 / −4) moved a
// lean's confidence by a fixed amount, whether the source was hitting 68% or just
// scraping 58%. From 653 the push scales with the source's record once it has
// NUDGE_MIN_N graded calls (before that, the fixed sizes stand):
//   p = (hits + 5) / (n + 10)          a light pull toward 50%
//   scale = (p − 0.5) / 0.08, kept between 0 and 1.5
// so a source at the 58% bar pushes about as before, 65%+ pushes half again as
// hard, and one sliding toward 50% fades to nothing on its own. A push that rounds
// to 0 is left off the lean.

export const NUDGE_MIN_N = 40;
const PULL = 5, SPAN = 0.08, MAX = 1.5;

export interface NudgeRec { hit: number; miss: number }

export function nudgeScale(r: NudgeRec | undefined): number {
  const n = r ? r.hit + r.miss : 0;
  if (!r || n < NUDGE_MIN_N) return 1;
  const p = (r.hit + PULL) / (n + PULL * 2);
  return Math.round(Math.max(0, Math.min(MAX, (p - 0.5) / SPAN)) * 100) / 100;
}

/** A fixed push resized by the source's scale (whole points). */
export const sizedNudge = (base: number, scale: number): number => Math.round(base * scale);
