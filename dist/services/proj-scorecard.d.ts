import type { PropArchiveRecord } from '../types/index.js';
export type ProjStat = 'CTRL' | 'PP FP';
export interface ProjPredRow {
    fighter: string;
    ctrl?: number | null;
    ppFp?: number | null;
}
export interface ProjPredEvent {
    event: string;
    date?: string;
    predictions: ProjPredRow[];
}
export interface ProjScore {
    stat: ProjStat;
    n: number;
    cards: number;
    /** mean |projection - posted line| */
    vsLine: number;
    /** mean |projection - result| */
    vsResult: number;
    /** mean |posted line - result|: the bar the projection has to beat */
    lineVsResult: number;
    /** projection 10%+ below the line: went under / calls */
    under: {
        hit: number;
        n: number;
    };
    over: {
        hit: number;
        n: number;
    };
}
export declare const PROJ_GAP = 0.1;
/** One score per stat (null when nothing has settled yet). */
export declare function scoreProjections(events: ProjPredEvent[], archive: PropArchiveRecord[]): Record<ProjStat, ProjScore | null>;
/** The strip under Prediction Accuracy. */
export declare function projScorecardHtml(events: ProjPredEvent[], archive: PropArchiveRecord[]): string;
//# sourceMappingURL=proj-scorecard.d.ts.map