export interface GateRow {
    card: string;
    ts: number;
    stat: string;
    fighter: string;
    line: number;
    dir: 'over' | 'under';
    hit: boolean;
}
export interface GateCell {
    stat: string;
    dir: 'over' | 'under';
    old: [number, number];
    neu: [number, number];
}
export interface GateSplit {
    n: number;
    oldWon: number;
    newWon: number;
}
export interface GateReport {
    cards: number;
    old: [number, number];
    neu: [number, number];
    shared: number;
    split: GateSplit;
    halves: [GateSplit, GateSplit];
    cells: GateCell[];
    drops: GateCell[];
    verdict: 'PASS' | 'FAIL' | 'THIN';
    reasons: string[];
    flips: Array<{
        card: string;
        stat: string;
        fighter: string;
        line: number;
        old: 'over' | 'under';
        neu: 'over' | 'under';
        newHit: boolean;
    }>;
}
export declare const GATE_MIN_SPLIT = 5;
export declare const GATE_CELL_MIN = 15;
export declare const GATE_CELL_DROP = 0.08;
/** Compare two graded lean sets. Only cards both sides graded count. */
export declare function modelGate(oldRows: GateRow[], newRows: GateRow[]): GateReport;
/** The report as a markdown block for the PR body. */
export declare function gateMarkdown(r: GateReport, oldLabel: string, newLabel: string): string;
//# sourceMappingURL=model-gate.d.ts.map