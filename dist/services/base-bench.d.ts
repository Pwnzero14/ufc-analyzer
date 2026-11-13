export type BenchStat = 'fp' | 'ss' | 'ss_r1' | 'td' | 'ctrl' | 'ft';
export declare const BENCH_STATS: readonly BenchStat[];
export declare const BENCH_LABEL: Record<BenchStat | 'all', string>;
/** A model read graded at its own line (lean 'none': the model had no side). */
export interface BenchLeg {
    ek: string;
    stat: BenchStat;
    lean: 'over' | 'under' | 'none';
    line: number;
    res: number; /** 732: normalised fighter name */
    f?: string;
}
/** A posted line on a graded card: the median across books, and the result. */
export interface BenchLine {
    ek: string;
    stat: BenchStat;
    line: number;
    res: number;
}
export interface Rec {
    h: number;
    n: number;
}
export type BenchRead = 'AHEAD' | 'BEHIND' | 'LEVEL' | 'THIN';
export interface BenchRow {
    stat: BenchStat | 'all';
    /** The model's leans, at their side. */ model: Rec;
    /** The same legs, always the under. */ under: Rec;
    overs: Rec;
    unders: Rec;
    /** Legs with no lean, taken under. */ none: Rec;
    /** Every posted line on the same cards, taken under. */ base: Rec;
    cards: number;
    /** Points, model minus always-under, on the legs it leans. */ side: number | null;
    /** Points, its under leans minus every line's under. */ pick: number | null;
    sideRead: BenchRead;
    pickRead: BenchRead;
}
export declare const BENCH_MIN = 10;
export declare const BENCH_Z = 1.64;
/** One row per stat and an ALL row, plus a per-card side record. */
export declare function benchScore(legs: BenchLeg[], lines: BenchLine[]): {
    rows: BenchRow[];
    byCard: Map<string, {
        model: Rec;
        under: Rec;
        unders: Rec;
        base: Rec;
    }>;
};
/** The median of the posted lines (finite only), or NaN. */
export declare function medianLine(values: number[]): number;
export declare const ALARM_RUN = 2;
export declare const ALARM_MIN_LEGS = 3;
export interface AlarmCard {
    ek: string;
    date: string;
    model: Rec;
    under: Rec;
    overs: Rec;
}
export interface BenchAlarm {
    stat: BenchStat;
    cards: AlarmCard[];
}
/** Stats whose leans trailed always-under on each of the newest ALARM_RUN graded cards
 *  (the newest graded cards overall, so a stat with no recent leans can't raise). */
export declare function benchAlarms(legs: BenchLeg[], dates: Map<string, string>, run?: number, minLegs?: number): BenchAlarm[];
//# sourceMappingURL=base-bench.d.ts.map