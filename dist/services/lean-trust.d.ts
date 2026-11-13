import { type TmModel } from './tm-lines.js';
export type TrustStat = 'ss_r1' | 'td' | 'fp';
export type TrustModels = Partial<Record<TrustStat, TmModel>>;
export declare const isTrustStat: (s: string) => s is TrustStat;
/** The model's input row: the record features, then the line, line / last-5 average,
 *  line / career average, line - last-5 average (same order as trust_fit.py). */
export declare function trustVector(stat: TrustStat, f: Record<string, number>, line: number): number[];
export declare function loadLeanTrust(): Promise<boolean>;
export declare const leanTrustReady: () => boolean;
/** Test hook: hand the models in (the replay script and the unit check use it). */
export declare function setLeanTrustModels(m: TrustModels | null): void;
/** The chance this line goes over, or null when the model can't speak: not loaded, a
 *  stat or line it wasn't trained on, a PrizePicks FP line, or no UFC fight on record. */
export declare function trustOver(stat: string, feats: Record<string, number> | null, line: number, book?: string | null): number | null;
/** The chance the lean's side hits, as a whole percent, or null. */
export declare function trustSidePct(stat: string, dir: string, feats: Record<string, number> | null, line: number, book?: string | null): number | null;
//# sourceMappingURL=lean-trust.d.ts.map