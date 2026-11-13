import type { FightResult } from '../types/index.js';
export type TmStat = 'SS' | 'R1 SS' | 'TD' | 'FP' | 'FT' | 'CTRL' | 'PP FP';
export declare const TM_BASE_FEATURES: string[];
export declare const TM_FP_FEATURES: string[];
export declare const TM_PP_FEATURES: string[];
export declare const tmFeatureNames: (stat: TmStat) => string[];
/** UFC fights before the card, oldest first (Contender Series left out, like the training data). */
export declare function tmHistory(h: FightResult[] | null | undefined, beforeMs: number): FightResult[];
/** Feature map for one fighter on a card. Missing values stay out (NaN in the vector). */
export declare function tmFeatures(me: FightResult[] | null | undefined, opp: FightResult[] | null | undefined, cardMs: number, rounds: number, pWin: number | null): Record<string, number>;
export declare const tmVector: (stat: TmStat, f: Record<string, number>) => number[];
export interface TmTree {
    f: number[];
    t: number[];
    l: number[];
    r: number[];
    m: number[];
    v: number[];
}
export interface TmModel {
    base: number;
    trees: TmTree[];
    n: number;
    trainedTo: string;
}
export type TmModels = Partial<Record<TmStat, TmModel>> & {
    blend?: number;
};
export declare function tmEval(model: TmModel, x: number[]): number;
export declare function loadTmLines(): Promise<boolean>;
export declare const TM_BLEND = 0.5;
/** The model's line for this fighter, or null when it isn't loaded or he has no UFC fights. */
export declare function tmLine(stat: TmStat, feats: Record<string, number>): number | null;
//# sourceMappingURL=tm-lines.d.ts.map