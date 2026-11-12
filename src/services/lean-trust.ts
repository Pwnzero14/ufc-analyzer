// 761 · Learned confidence. A gradient-boosted model per stat (R1 SS, TD, FP), trained
// offline on ~40-70 thousand rebuilt lines from past UFC fights (the Time Machine), that
// reads the same record features as the line model (services/tm-lines.ts tmFeatures) plus
// the posted line, and gives the chance the line goes over.
//
// Tested 2026-11-12, trained only on fights before the first real line (April 2026) and
// scored on every real line since (28 cards, 1,944 legs):
//   - As a side picker it only ties "always under" (60%), so it never moves a lean's side.
//   - As a confidence number it sorts: legs it rated 80%+ hit 78%, 70-80 72%, 65-70 65%,
//     under 60 about 54%. Inside a stat the top third by its confidence hit TD 81%, FP 70%,
//     R1 SS 64%, against 52-57% for the bottom third. SS did not sort (55 / 57 / 53%), so
//     SS keeps the lean's own number.
//   - On the board's own leans (7 cards, 227 legs) ordering by this number put 80% in the
//     top third and 49% in the bottom; the hand-set confidence put 68% and 65%.
// So the analyzer uses it to ORDER leans (the 🔒 Locks), never to pick a side.
//
// The trees live in src/data/lean-trust-model.ts (generated; lazy-loaded).
import { TM_BASE_FEATURES, tmFeatureNames, tmEval, type TmModel } from './tm-lines.js';

export type TrustStat = 'ss_r1' | 'td' | 'fp';
export type TrustModels = Partial<Record<TrustStat, TmModel>>;
const SPEC: Record<TrustStat, { names: string[]; l5: string; all: string }> = {
  ss_r1: { names: TM_BASE_FEATURES, l5: 'h_l5_r1', all: 'h_all_r1' },
  td: { names: TM_BASE_FEATURES, l5: 'h_l5_tdp15', all: 'h_all_tdp15' },
  fp: { names: tmFeatureNames('FP'), l5: 'fp_l5_fps', all: 'fp_all_fps' },
};
/** Books whose FP line is on the scoring the FP model was trained on. */
const FP_STD_BOOKS = new Set(['pick6', 'underdog', 'betr']);
/** TD lines the model was trained on. */
const TD_LINES = new Set([0.5, 1.5, 2.5]);
export const isTrustStat = (s: string): s is TrustStat => s === 'ss_r1' || s === 'td' || s === 'fp';

const fin = (v: number | undefined): number => (v != null && Number.isFinite(v) ? v : NaN);
/** The model's input row: the record features, then the line, line / last-5 average,
 *  line / career average, line - last-5 average (same order as trust_fit.py). */
export function trustVector(stat: TrustStat, f: Record<string, number>, line: number): number[] {
  const s = SPEC[stat];
  const a5 = fin(f[s.l5]), aa = fin(f[s.all]);
  return [...s.names.map(k => fin(f[k])), line, a5 ? line / a5 : NaN, aa ? line / aa : NaN, Number.isNaN(a5) ? NaN : line - a5];
}

let _models: TrustModels | null = null;
let _loading: Promise<boolean> | null = null;
export function loadLeanTrust(): Promise<boolean> {
  if (_models) return Promise.resolve(true);
  if (!_loading) _loading = import('../data/lean-trust-model.js').then((m: { default: TrustModels }) => { _models = m.default; return true; }).catch(() => false);
  return _loading;
}
export const leanTrustReady = (): boolean => _models != null;
/** Test hook: hand the models in (the replay script and the unit check use it). */
export function setLeanTrustModels(m: TrustModels | null): void { _models = m; }

/** The chance this line goes over, or null when the model can't speak: not loaded, a
 *  stat or line it wasn't trained on, a PrizePicks FP line, or no UFC fight on record. */
export function trustOver(stat: string, feats: Record<string, number> | null, line: number, book?: string | null): number | null {
  if (!isTrustStat(stat) || !feats || !(feats.nH >= 1) || !Number.isFinite(line) || line <= 0) return null;
  const m = _models?.[stat];
  if (!m) return null;
  if (stat === 'td' && !TD_LINES.has(line)) return null;
  if (stat === 'fp' && book && !FP_STD_BOOKS.has(book)) return null;
  const z = tmEval(m, trustVector(stat, feats, line));
  if (!Number.isFinite(z)) return null;
  return 1 / (1 + Math.exp(-z));
}
/** The chance the lean's side hits, as a whole percent, or null. */
export function trustSidePct(stat: string, dir: string, feats: Record<string, number> | null, line: number, book?: string | null): number | null {
  if (dir !== 'over' && dir !== 'under') return null;
  const p = trustOver(stat, feats, line, book);
  return p == null ? null : Math.round((dir === 'over' ? p : 1 - p) * 100);
}
