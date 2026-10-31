export declare const CORR_PROP_TYPES: Record<string, string[]>;
/** Fights a pair type needs before its measurement is used at all. */
export declare const CORR_MIN_N = 20;
/** How many fights' weight the hand-set rule keeps in the blend. */
export declare const CORR_PRIOR_N = 40;
export type CorrSide = 'over' | 'under';
export type CorrRel = 'self' | 'opp' | 'fight';
export interface CorrStat {
    n: number;
    rho: number;
    phi: number;
    a: number;
    b: number;
    c: number;
    d: number;
}
/** The canonical key of a pair type (order of the two legs doesn't matter). */
export declare function corrKey(rel: CorrRel, s1: string, d1: CorrSide, s2: string, d2: CorrSide): string;
/** Tetrachoric ρ (cos-π) and φ from a 2×2 table: a both hit, b first only, c second only, d neither. */
export declare function corrFromTable(a: number, b: number, c: number, d: number): {
    rho: number;
    phi: number;
};
/** Every pair type's measurement from the settled archive. */
export declare function measurePairCorrelations(archive: unknown, keyOf: (event: string) => string, norm: (name: string) => string): Map<string, CorrStat>;
/** The ρ a pair is priced at: the rule alone under CORR_MIN_N fights, else the blend. */
export declare function corrBlend(rule: number, m: CorrStat | undefined): {
    rho: number;
    measured: boolean;
};
//# sourceMappingURL=pair-corr.d.ts.map