export type ChipPol = 1 | -1 | 0;
export interface ChipDef {
    id: string;
    /** As the chip reads on the row. */
    label: string;
    /** Tested against the row's HTML. */
    re: RegExp;
    /** 1: should mark legs that hit more; -1: legs that hit less; 0: information. */
    pol: ChipPol;
    what: string;
}
export declare const BP_CHIP_DEFS: ChipDef[];
/** The chip ids a rendered Best Picks row carries. */
export declare function chipIdsFromRowHtml(html: string): string[];
export declare const CHIP_LOG_KEY = "bp_chip_log_v1";
export interface ChipLogRow {
    /** fighter */ f: string;
    /** side */ d: 'over' | 'under';
    /** stat (lean source) */ s: string;
    /** line the row showed */ l: number | null;
    /** book key the row showed */ b: string | null;
    /** chip ids */ c: string[];
}
export interface ChipLogEntry {
    key: string;
    event: string;
    cardDate?: string;
    date: string;
    v: number;
    rows: ChipLogRow[];
}
/** The log with this board in place of the same card-and-day's, newest first. */
export declare function mergeChipLog(current: unknown, entry: ChipLogEntry, max?: number): ChipLogEntry[];
/** A stable signature of a board's rows, to skip writing an unchanged board. */
export declare function chipRowsSig(rows: ChipLogRow[]): string;
export interface ChipGraded {
    ek: string;
    row: ChipLogRow;
    hit: boolean;
}
export type ChipRead = 'THIN' | 'KEEP' | 'WATCH' | 'NOISE' | 'BACKWARDS' | 'SIGNAL';
export interface ChipStat {
    def: ChipDef;
    with: {
        h: number;
        n: number;
    };
    /** Legs without the chip on the sides and stats it appeared on. */
    base: {
        h: number;
        n: number;
    };
    /** Hit-rate gap in points, with minus without. */
    gap: number | null;
    z: number;
    /** Two-sided p of the gap. */
    p: number;
    cards: number;
    read: ChipRead;
}
export declare const CHIP_MIN_LEGS = 12;
/** About 35 chips are tested side by side, so a lone z bar would pass a few by luck:
 *  they're judged together, Benjamini–Hochberg at FDR_Q (the Challengers' luck gate). */
export declare const CHIP_FDR_Q = 0.1;
/** Every chip seen on a graded leg, against legs on the same side and stats without it. */
export declare function scoreChips(graded: ChipGraded[], minLegs?: number): {
    stats: ChipStat[];
    all: {
        h: number;
        n: number;
    };
    cards: number;
    unseen: ChipDef[];
};
export declare function chipDef(id: string): ChipDef | undefined;
//# sourceMappingURL=chip-score.d.ts.map