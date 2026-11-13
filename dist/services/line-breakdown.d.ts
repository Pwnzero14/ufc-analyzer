import type { StatPrediction } from '../types/index.js';
export interface BreakdownStat {
    lab: string;
    sp: StatPrediction | undefined;
    book: number | null;
    bookTag: string;
    digits: number;
}
/** The panel under a Predictions row: one waterfall strip per stat that has steps. */
export declare function lineBreakdownHtml(fighter: string, stats: BreakdownStat[]): string;
//# sourceMappingURL=line-breakdown.d.ts.map