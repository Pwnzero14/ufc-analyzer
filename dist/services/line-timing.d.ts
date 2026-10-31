export type LtSide = 'over' | 'under';
export interface LtRow {
    book: string;
    stat: string;
    dir: LtSide;
    open: number;
    close: number;
    result: number | null;
}
export type LtVerdict = 'early' | 'late' | 'none' | 'few';
export interface LtCell {
    n: number;
    moved: number;
    early: number;
    late: number;
    sum: number;
    savedEarly: number;
    savedLate: number;
    verdict: LtVerdict;
}
export interface LineTiming {
    total: LtCell;
    byStat: Map<string, LtCell>;
    byBook: Map<string, LtCell>;
    cells: Map<string, LtCell>;
    books: string[];
    stats: string[];
}
/** Moved lines a verdict needs. */
export declare const LT_MIN_MOVED = 8;
/** How far the line moved toward the model's side between open and close. */
export declare function ltEdge(dir: LtSide, open: number, close: number): number;
export declare function ltVerdict(c: Pick<LtCell, 'moved' | 'early'>): LtVerdict;
export declare function buildLineTiming(rows: LtRow[]): LineTiming;
/** Short book label for an archive platform key. */
export declare function ltBook(platform: string): string;
//# sourceMappingURL=line-timing.d.ts.map