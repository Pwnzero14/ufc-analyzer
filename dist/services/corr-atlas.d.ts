export type AtlasStat = 'ss' | 'ss_r1' | 'td' | 'fp';
export interface AtlasLeg {
    stat: AtlasStat;
    dir: 'over' | 'under';
    who: 0 | 1;
}
export interface AtlasHit {
    n: number;
    both: number;
    ind: number;
    lift: number;
}
/** The history for two legs on one fight. `pA` is fighter 0's win chance (vig removed),
 *  `nameOrder` is true when fighter 0's name sorts first (for even fights). */
export declare function atlasPair(a: AtlasLeg, b: AtlasLeg, pA: number | null, nameOrder: boolean): AtlasHit | null;
export declare function atlasFightsReady(): boolean;
export declare function loadAtlasFights(): Promise<boolean>;
export declare const ATLAS_K = 150;
export interface AtlasMatch {
    n: number;
    both: number;
    k: number;
    band: number | null;
}
/** \`vec\` is the fight in favourite-first order (see the data file); legs name the
 *  favourite (fav: true) or the underdog. */
export declare function atlasMatch(vec: Array<number | null>, a: {
    stat: AtlasStat;
    dir: 'over' | 'under';
    fav: boolean;
}, b: {
    stat: AtlasStat;
    dir: 'over' | 'under';
    fav: boolean;
}, bandBoth: number | null): AtlasMatch | null;
//# sourceMappingURL=corr-atlas.d.ts.map