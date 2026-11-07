// 719 · Time Machine line model. A gradient-boosted model, trained offline on the lines
// books posted this year, that reads each fighter's and opponent's UFC record (last 5 /
// last 3 / career: output, damage taken, takedowns for and against, round 1, minutes,
// finishes, control, wins, FP) plus scheduled rounds, layoffs and the no-vig win chance,
// and predicts where the line opens. The predictor blends it 50/50 with its own number.
// Replayed forward on 9 settled cards (Sep-Oct 2026, each card scored by a model trained
// only on earlier lines, opening moneylines) the blend missed the posted line by less
// than the predictor alone on every stat and in both halves: SS 6.25 → 5.96 (DK 6.23 →
// 5.33), R1 SS 2.78 → 2.18, TD 0.44 → 0.40, FP 7.99 → 6.87.
//
// The SAME tmFeatures() builds the training rows offline (from the public UFCStats copy
// shaped as FightResult), so the model sees exactly what it is fed here. The trees live
// in src/data/tm-lines-model.ts (generated; lazy-loaded).
import type { FightResult } from '../types/index.js';
import { calcFPForPlatform, isFinish } from '../analyzer/fantasy-scoring.js';

export type TmStat = 'SS' | 'R1 SS' | 'TD' | 'FP' | 'FT' | 'CTRL' | 'PP FP';
const WINDOWS: Array<['all' | 'l5' | 'l3', number | null]> = [['all', null], ['l5', 5], ['l3', 3]];
const AGG = ['n', 'ss', 'sspm', 'abspm', 'tdp15', 'tdcp15', 'r1', 'mins', 'fin', 'ctrlpm', 'wins'] as const;
export const TM_BASE_FEATURES: string[] = ['sched', 'nH', 'nO', 'h_days', 'o_days',
  ...['h', 'o'].flatMap(t => WINDOWS.flatMap(([w]) => AGG.map(k => `${t}_${w}_${k}`))), 'pwin', 'pfav'];
export const TM_FP_FEATURES: string[] = [
  ...WINDOWS.flatMap(([w]) => [`fp_${w}_fps`, `fp_${w}_fpsn`]), ...WINDOWS.map(([w]) => `fp_${w}_finw`),
  'ofp_all_fps', 'ofp_l5_fps', 'ofp_all_finw'];
// 720: PrizePicks FP scoring (its own rulebook) for the PP FP model.
export const TM_PP_FEATURES: string[] = [
  ...WINDOWS.flatMap(([w]) => [`pp_${w}_fps`, `pp_${w}_fpsn`]), ...WINDOWS.map(([w]) => `fp_${w}_finw`),
  'opp_all_fps', 'opp_l5_fps', 'ofp_all_finw'];
export const tmFeatureNames = (stat: TmStat): string[] => stat === 'FP' ? [...TM_BASE_FEATURES, ...TM_FP_FEATURES]
  : stat === 'PP FP' ? [...TM_BASE_FEATURES, ...TM_PP_FEATURES] : TM_BASE_FEATURES;

const dayMs = (d: string | undefined): number => { const t = Date.parse(String(d || '')); return Number.isFinite(t) ? t : NaN; };
const num = (v: unknown): number => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
/** UFC fights before the card, oldest first (Contender Series left out, like the training data). */
export function tmHistory(h: FightResult[] | null | undefined, beforeMs: number): FightResult[] {
  return (h || [])
    .filter(x => Number.isFinite(dayMs(x.date)) && dayMs(x.date) < beforeMs - 12 * 3600e3 && !/dwcs|contender/i.test(String(x.event || '')) && num(x.timeSecs) > 0)
    .sort((a, b) => dayMs(a.date) - dayMs(b.date));
}
const won = (x: FightResult): boolean => String(x.result || '').toLowerCase() === 'win';
function agg(H: FightResult[], into: Record<string, number>, p: string): void {
  if (!H.length) return;
  const mins = H.reduce((a, x) => a + num(x.timeSecs) / 60, 0) || 1e-9;
  const r1 = H.filter(x => x.sigStrR1 != null && Number.isFinite(Number(x.sigStrR1)));
  into[`${p}_n`] = H.length;
  into[`${p}_ss`] = H.reduce((a, x) => a + num(x.sigStr), 0) / H.length;
  into[`${p}_sspm`] = H.reduce((a, x) => a + num(x.sigStr), 0) / mins;
  into[`${p}_abspm`] = H.reduce((a, x) => a + num(x.oppStats?.sigStr), 0) / mins;
  into[`${p}_tdp15`] = H.reduce((a, x) => a + num(x.td), 0) / mins * 15;
  into[`${p}_tdcp15`] = H.reduce((a, x) => a + num(x.oppStats?.td), 0) / mins * 15;
  if (r1.length) into[`${p}_r1`] = r1.reduce((a, x) => a + num(x.sigStrR1), 0) / r1.length;
  into[`${p}_mins`] = mins / H.length;
  into[`${p}_fin`] = H.filter(x => isFinish(x.method)).length / H.length;
  into[`${p}_ctrlpm`] = H.reduce((a, x) => a + num(x.ctrlSecs), 0) / mins;
  into[`${p}_wins`] = H.filter(won).length / H.length;
}
const fp = (x: FightResult, w: boolean, pp = false): number => calcFPForPlatform(pp ? 'prizepicks' : 'pick6', x.sigStr, x.totStr, x.ctrlSecs, x.timeSecs, x.kd, x.td, x.rev, x.sub, w, x.method, x.round);
function fpAgg(H: FightResult[], into: Record<string, number>, p: string, w: string, full: boolean, pp = false): void {
  if (!H.length) return;
  into[`${p}_${w}_fps`] = H.reduce((a, x) => a + fp(x, won(x), pp), 0) / H.length;
  if (full) into[`${p}_${w}_fpsn`] = H.reduce((a, x) => a + fp(x, false, pp), 0) / H.length;
  into[`${p}_${w}_finw`] = H.filter(x => won(x) && isFinish(x.method)).length / H.length;
}
/** Feature map for one fighter on a card. Missing values stay out (NaN in the vector). */
export function tmFeatures(me: FightResult[] | null | undefined, opp: FightResult[] | null | undefined, cardMs: number, rounds: number, pWin: number | null): Record<string, number> {
  const H = tmHistory(me, cardMs), O = tmHistory(opp, cardMs);
  const f: Record<string, number> = { sched: rounds === 5 ? 5 : 3, nH: H.length, nO: O.length };
  if (H.length) f.h_days = (cardMs - dayMs(H[H.length - 1].date)) / 864e5;
  if (O.length) f.o_days = (cardMs - dayMs(O[O.length - 1].date)) / 864e5;
  for (const [t, src] of [['h', H], ['o', O]] as Array<[string, FightResult[]]>) {
    for (const [w, n] of WINDOWS) agg(n ? src.slice(-n) : src, f, `${t}_${w}`);
  }
  if (pWin != null && Number.isFinite(pWin)) { f.pwin = pWin; f.pfav = Math.abs(pWin - 0.5); }
  for (const [w, n] of WINDOWS) fpAgg(n ? H.slice(-n) : H, f, 'fp', w, true);
  for (const [w, n] of WINDOWS) fpAgg(n ? H.slice(-n) : H, f, 'pp', w, true, true);
  if (O.length) {
    const oo: Record<string, number> = {};
    fpAgg(O, oo, 'x', 'all', false); fpAgg(O.slice(-5), oo, 'x', 'l5', false);
    if (oo.x_all_fps != null) f.ofp_all_fps = oo.x_all_fps;
    if (oo.x_l5_fps != null) f.ofp_l5_fps = oo.x_l5_fps;
    if (oo.x_all_finw != null) f.ofp_all_finw = oo.x_all_finw;
    const op: Record<string, number> = {};
    fpAgg(O, op, 'x', 'all', false, true); fpAgg(O.slice(-5), op, 'x', 'l5', false, true);
    if (op.x_all_fps != null) f.opp_all_fps = op.x_all_fps;
    if (op.x_l5_fps != null) f.opp_l5_fps = op.x_l5_fps;
  }
  return f;
}
export const tmVector = (stat: TmStat, f: Record<string, number>): number[] => tmFeatureNames(stat).map(k => (f[k] != null && Number.isFinite(f[k]) ? f[k] : NaN));

// ── Tree evaluator (sklearn HistGradientBoostingRegressor, numeric splits only) ──────────
// Each tree is flat arrays: feature index (-1 = leaf), threshold, left, right, NaN goes
// left (1/0), leaf value. Prediction = base + Σ leaf values.
export interface TmTree { f: number[]; t: number[]; l: number[]; r: number[]; m: number[]; v: number[] }
export interface TmModel { base: number; trees: TmTree[]; n: number; trainedTo: string }
export type TmModels = Partial<Record<TmStat, TmModel>> & { blend?: number };
export function tmEval(model: TmModel, x: number[]): number {
  let s = model.base;
  for (const T of model.trees) {
    let i = 0;
    while (T.f[i] >= 0) {
      const v = x[T.f[i]];
      i = Number.isNaN(v) ? (T.m[i] ? T.l[i] : T.r[i]) : (v <= T.t[i] ? T.l[i] : T.r[i]);
    }
    s += T.v[i];
  }
  return s;
}

let _models: TmModels | null = null;
let _loading: Promise<boolean> | null = null;
export function loadTmLines(): Promise<boolean> {
  if (_models) return Promise.resolve(true);
  if (!_loading) _loading = import('../data/tm-lines-model.js').then((m: { default: TmModels }) => { _models = m.default; return true; }).catch(() => false);
  return _loading;
}
export const TM_BLEND = 0.5;
/** The model's line for this fighter, or null when it isn't loaded or he has no UFC fights. */
export function tmLine(stat: TmStat, feats: Record<string, number>): number | null {
  const m = _models?.[stat];
  if (!m || !(feats.nH >= 1)) return null;
  const v = tmEval(m, tmVector(stat, feats));
  return Number.isFinite(v) ? Math.max(stat === 'TD' ? 0.1 : 0.5, v) : null;
}
