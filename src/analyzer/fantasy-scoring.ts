import type { CareerStats } from '../types/index.js';
import { FANTASY_SCORING, PRIZEPICKS_SCORING } from '../config/index.js';

export type HistoricalScoringPlatform = 'pick6' | 'underdog' | 'prizepicks' | 'betr';

export function scoringFor(platform: HistoricalScoringPlatform) {
  return platform === 'prizepicks' ? PRIZEPICKS_SCORING : FANTASY_SCORING;
}

export function winBonusForPlatform(platform: HistoricalScoringPlatform, won: boolean, method: string|null|undefined, round: number|null|undefined): number {
  if (!won) return 0;
  const wb = scoringFor(platform).winBonus;
  if (/DEC/i.test(method || '')) return wb.decision;
  const r = round || 3;
  if (r === 1) return wb.round1;
  if (r === 2) return wb.round2;
  if (r === 3) return wb.round3;
  return wb.round4Plus;
}

/**
 * The precision at which an FP result is STORED in the archive.
 *
 * Settle and Repair from Cache both write Fantasy/Fantasy_PP results, and they
 * disagreed: settle rounded to 1dp inside computeFP while healArchiveFromCache
 * wrote calcFPForPlatform's raw value. That is a self-sustaining oscillation,
 * not a cosmetic difference — repair rewrites 104.9 -> 104.86 because 0.04
 * clears its 0.005 tolerance, then settle's shadow-row corrector rewrites it
 * back because it compared with an exact !==. Each pass then reports the churn
 * as real corrections.
 *
 * Rounding lives HERE so the two cannot drift again. Do NOT fold it into
 * calcFPForPlatform: that value is also used for display and projections, where
 * full precision is wanted. This is specifically the storage contract.
 */
export const archiveFP = (fp: number): number => Math.round(fp * 10) / 10;

export function calcFPForPlatform(
  platform: HistoricalScoringPlatform,
  sigStr: number|null|undefined,
  totStr: number|null|undefined,
  ctrlSecs: number|null|undefined,
  timeSecs: number|null|undefined,
  kd: number|null|undefined,
  td: number|null|undefined,
  rev: number|null|undefined,
  sub: number|null|undefined,
  won: boolean,
  method: string|null|undefined,
  round: number|null|undefined,
): number {
  const s = scoringFor(platform);
  const nonSig = Math.max(0, (totStr || 0) - (sigStr || 0));
  let fp = (sigStr  || 0) * s.sigStrike
       + nonSig          * s.nonSigStrike
       + (ctrlSecs || 0) * s.controlTimePerSec
       + (kd  || 0)      * s.knockdown
       + (td  || 0)      * s.takedown
       + (rev || 0)      * s.reversal
       + winBonusForPlatform(platform, won, method, round);

  // PrizePicks: submission attempts score 4pts each (other platforms: 0)
  if (platform === 'prizepicks') {
    fp += (sub || 0) * PRIZEPICKS_SCORING.submissionAttempt;
  }

  if (platform !== 'prizepicks' && won && isFinish(method) && (round || 0) === 1 && (timeSecs || 9999) <= 60) {
    fp += FANTASY_SCORING.quickWinBonus;
  }
  return fp;
}

export function calcFP(sigStr: number|null|undefined, totStr: number|null|undefined, ctrlSecs: number|null|undefined, kd: number|null|undefined, td: number|null|undefined, rev: number|null|undefined, won: boolean, method: string|null|undefined, round: number|null|undefined): number {
  return calcFPForPlatform('pick6', sigStr, totStr, ctrlSecs, null, kd, td, rev, null, won, method, round);
}

export function getFightFantasyValueForPlatform(
  h: {
    result?: string|null;
    fp?: number|null;
    fp_p6?: number|null;
    fp_ud?: number|null;
    sigStr?: number|null;
    totStr?: number|null;
    ctrlSecs?: number|null;
    timeSecs?: number|null;
    kd?: number|null;
    td?: number|null;
    rev?: number|null;
    sub?: number|null;
    method?: string|null;
    round?: number|null;
  },
  platform: 'pick6'|'underdog'|'prizepicks'|'betr'
): number|null {
  const won = h.result === 'win';
  const canReconstruct = h.sigStr != null || h.totStr != null || h.kd != null || h.td != null || h.ctrlSecs != null;
  if (platform === 'pick6') {
    if (canReconstruct) {
      return calcFPForPlatform('pick6', h.sigStr, h.totStr, h.ctrlSecs, h.timeSecs, h.kd, h.td, h.rev, h.sub, won, h.method, h.round);
    }
    if (h.fp_p6 != null) return h.fp_p6;
    if (h.fp != null) return h.fp;
    return null;
  }
  if (platform === 'underdog') {
    if (canReconstruct) {
      return calcFPForPlatform('underdog', h.sigStr, h.totStr, h.ctrlSecs, h.timeSecs, h.kd, h.td, h.rev, h.sub, won, h.method, h.round);
    }
    if (h.fp_ud != null) return h.fp_ud;
    return null;
  }
  if (platform === 'prizepicks') {
    if (canReconstruct) {
      return calcFPForPlatform('prizepicks', h.sigStr, h.totStr, h.ctrlSecs, h.timeSecs, h.kd, h.td, h.rev, h.sub, won, h.method, h.round);
    }
    return null;
  }
  if (canReconstruct) {
    return calcFPForPlatform('betr', h.sigStr, h.totStr, h.ctrlSecs, h.timeSecs, h.kd, h.td, h.rev, h.sub, won, h.method, h.round);
  }
  return h.fp ?? null;
}

export function isFinish(method: string|null|undefined): boolean {
  return /KO|TKO|SUB/i.test(method || '');
}

export function deriveStyle(careerStats: CareerStats|null|undefined): 'striker'|'grappler'|'balanced' {
  if (!careerStats) return 'balanced';
  const { tdAvg, subAvg, slpm, strAcc } = careerStats;
  // Grappler: meaningful takedown or submission output
  if ((tdAvg != null && tdAvg > 2.0) || (subAvg != null && subAvg > 0.5)) return 'grappler';
  // Striker: notable striking volume with limited wrestling (catches kickboxers like Izzy ~4.26 SLPM)
  if (slpm != null && slpm > 3.5 && (tdAvg == null || tdAvg < 1.5)) return 'striker';
  // High-accuracy striker even with moderate volume
  if (strAcc != null && strAcc > 50 && slpm != null && slpm > 3.0 && (tdAvg == null || tdAvg < 1.5)) return 'striker';
  return 'balanced';
}
