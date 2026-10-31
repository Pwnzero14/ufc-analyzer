export type VmSide = 'over' | 'under';
export type VmClass = 'with' | 'against' | 'none';
export interface VmCell {
    n: number;
    hit: number;
}
export interface VmLeg {
    stat: string;
    dir: VmSide;
    book: string;
    hit: boolean;
    model: VmSide | null;
}
export interface VmModelLeg {
    stat: string;
    dir: VmSide;
    hit: boolean;
}
export type VmVerdict = 'you' | 'model' | 'unclear' | 'few';
export interface VmRow {
    stat: string;
    dir: VmSide;
    you: VmCell;
    with: VmCell;
    against: VmCell;
    none: VmCell;
    model: VmCell;
    verdict: VmVerdict;
}
export interface VsModel {
    cards: number;
    total: {
        you: VmCell;
        with: VmCell;
        against: VmCell;
        none: VmCell;
        model: VmCell;
        verdict: VmVerdict;
    };
    rows: VmRow[];
    books: Array<{
        book: string;
        with: VmCell;
        against: VmCell;
    }>;
}
/** The fewest AGAINST legs a verdict is drawn from. */
export declare const VM_MIN_AGAINST = 8;
export declare const vmRate: (c: VmCell) => number | null;
export declare function vmClass(dir: VmSide, model: VmSide | null): VmClass;
/** Who the AGAINST record favours: his reads, the model's, or not clear yet. */
export declare function vmVerdict(against: VmCell): VmVerdict;
/** Every card's legs and model leans, rolled up by stat and side and by book. */
export declare function buildVsModel(cards: Array<{
    legs: VmLeg[];
    model: VmModelLeg[];
}>): VsModel;
/** The model's side on one fighter and stat in an ai-lean snapshot: the per-stat
 *  `leans` map when the snapshot has it (2026-09-25 on), else the headline lean
 *  when it is on that stat. */
export declare function vmSnapshotLean(pick: {
    lean?: unknown;
    source?: unknown;
    leans?: Record<string, {
        lean?: unknown;
    } | undefined>;
} | undefined, stat: string): VmSide | null;
//# sourceMappingURL=vs-model.d.ts.map