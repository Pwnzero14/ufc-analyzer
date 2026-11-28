import { type FightNightState } from './fight-night.js';
import { type LiveBout } from './live-pace.js';
export declare const FN_ESTIMATE_SCORE_KEY = "fight_night_estimate_score_v1";
export declare const FN_ESTIMATE_CARD_LIMIT = 40;
interface EstimateLine {
    fighter: string;
    line: number;
    first?: {
        at: number;
        ss: number;
        pOver: number;
        pace: number;
    };
}
type EstimateCounts = {
    throughR2: number;
    total: number;
};
type EstimateExclusion = 'not-three-rounds' | 'before-round-3' | 'no-round-3-time' | 'no-contest';
type EstimateFinal = {
    excluded: true;
    reason?: EstimateExclusion;
} | {
    excluded: false;
    lateFinish: boolean;
    counts: Record<string, EstimateCounts>;
};
interface EstimateBout {
    card: number;
    names: [string, string];
    lines: Record<string, EstimateLine>;
    final?: EstimateFinal;
}
export interface FnEstimateStore {
    v: 1;
    bouts: Record<string, EstimateBout>;
}
type EstimateState = {
    status: 'waiting';
} | {
    status: 'excluded';
    reason?: EstimateExclusion;
} | {
    status: 'cleared';
    counts: EstimateCounts;
} | {
    status: 'missed';
    counts: EstimateCounts;
    lateFinish: boolean;
} | {
    status: 'read';
    counts: EstimateCounts;
    lateFinish: boolean;
    first: NonNullable<EstimateLine['first']>;
};
export type FnEstimateDetail = Pick<EstimateLine, 'fighter' | 'line'> & {
    opponent: string;
} & EstimateState;
export interface FnEstimateCardDetail {
    card: number;
    rows: FnEstimateDetail[];
    eligible: number;
    reads: number;
}
export declare function fnEstimateStore(raw: unknown): FnEstimateStore;
export declare function estimateNeedsFinal(store: FnEstimateStore, card: number, url?: string): boolean;
/** Register only held, pending lines we saw on a still-open UFCStats bout.
 *  Sides and books share a single row; payout and slip data never enter the store. */
export declare function trackEstimateLines(store: FnEstimateStore, card: Pick<FightNightState, 'ts' | 'bouts'>, links: ReadonlyArray<{
    url: string;
    names: [string, string];
    done: boolean;
}>): boolean;
/** Freeze only a fresh non-final response from the live reader, never cached rounds. */
export declare function freezeEstimateReads(store: FnEstimateStore, card: Pick<FightNightState, 'ts' | 'bouts'>, live: LiveBout): boolean;
/** A verified final page establishes the denominator as well as the outcome. */
export declare function settleEstimateFight(store: FnEstimateStore, url: string, html: string, at: number): boolean;
export declare function fightNightEstimateCards(storage: unknown): FnEstimateCardDetail[];
export declare function summarizeFightNightEstimates(storage: unknown): {
    tracked: number;
    eligible: number;
    unavailable: number;
    unresolved: number;
    excluded: number;
    cards: number;
    graded: number;
    brier: number | null;
    comparable: number;
    estRight: number;
    paceRight: number;
    bands: {
        predicted: number | null;
        low: number;
        n: number;
        overs: number;
    }[];
    splits: {
        brier: number | null;
        label: string;
        eligible: number;
        graded: number;
    }[];
};
export {};
//# sourceMappingURL=fight-night-estimate-score.d.ts.map