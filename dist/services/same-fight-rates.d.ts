export interface SfArchiveRow {
    event?: string;
    fighter?: string;
    opponent?: string | null;
    platform?: string;
    propType?: string;
    line?: number | null;
    result?: number | null;
}
/** Stats a pair can carry, as archive propTypes. */
export declare const SF_PROP_TYPES: readonly ["SS", "SS_R1", "TD", "FightTime", "Fantasy", "Fantasy_PP"];
export type SfPropType = typeof SF_PROP_TYPES[number];
/** The pair-type name for one leg: its propType, with fight time split by line. */
export declare function sfLegType(propType: string, line: number): string;
export interface SfRate {
    n: number;
    both: number;
    cards: number;
}
/** "SS:O" + "TD:U" in a fixed order, so A/B and B/A are one type. */
export declare function sfPairType(a: string, aDir: 'O' | 'U', b: string, bDir: 'O' | 'U'): string | null;
/** Book-specific pair-type counts. `norm` maps a raw name to its canonical form. */
export declare function buildSameFightRates(rows: SfArchiveRow[], norm?: (s: string) => string): Map<string, SfRate>;
/** Both-hit chance for a pair type on a book, shrunk toward the 3x break-even
 *  (1/3) by 20 pairs so a thin type can't look better than it is. Null under 30. */
export declare function sameFightRate(rates: Map<string, SfRate>, book: string, type: string): {
    p: number;
    n: number;
    both: number;
    cards: number;
} | null;
//# sourceMappingURL=same-fight-rates.d.ts.map