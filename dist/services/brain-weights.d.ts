export declare const FPB_KEY = "fp_brain_weights_v1";
export declare const BRAIN_MIN_N = 30;
export declare const BRAIN_DISSENT_MIN_W = 0.85;
export declare const FP_BRAINS: readonly ["pace", "market", "historical", "style"];
export interface BrainRec {
    hit: number;
    miss: number;
}
export interface FpBrainWeights {
    v: 1;
    at: number;
    records: Record<string, BrainRec>;
    weights: Record<string, number>;
}
/** Each brain's record on past cards (newest snapshot of each card, at the FP lean's line). */
export declare function gradeBrains(snaps: unknown, archive: unknown, keyOf: (e: string) => string, norm: (n: string) => string): Record<string, BrainRec>;
export declare function brainWeight(r: BrainRec | undefined): number;
export declare function brainWeights(records: Record<string, BrainRec>): Record<string, number>;
//# sourceMappingURL=brain-weights.d.ts.map