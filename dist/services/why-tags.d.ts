export declare const WHY_TAGS: ReadonlyArray<readonly [id: string, label: string, tip: string]>;
export declare const whyLabel: (id: string) => string;
export declare const whyShort: (id: string) => string;
/** Known tag ids only, once each, in WHY_TAGS order. */
export declare function cleanWhy(v: unknown): string[];
/** What a picker edit writes: on an open bet the on-time tags; on a settled one
 *  only the late tags (on-time tags stay as they were). Empty arrays are dropped. */
export declare function applyWhyEdit<T extends {
    why?: string[];
    whyLate?: string[];
    whyAt?: number;
}>(rec: T, picked: string[], settled: boolean, now: number): T;
/** One settled leg: its tags set in time, tags added after it settled, and whether it hit. */
export interface WhyLeg {
    key: string;
    why: string[];
    late: string[];
    hit: boolean;
}
/** One settled wager (a straight bet or a slip) with money: its on-time tags and P&L. */
export interface WhyBet {
    why: string[];
    stake: number;
    pl: number;
}
export type WhyVerdict = 'beats' | 'trails' | 'same' | 'few';
export interface WhyCell {
    n: number;
    hit: number;
}
export interface WhyRow {
    tag: string;
    legs: WhyCell;
    rate: number;
    gap: number;
    verdict: WhyVerdict;
    bets: {
        n: number;
        staked: number;
        pl: number;
    };
    late: WhyCell;
}
export interface WhyScore {
    total: WhyCell;
    tagged: WhyCell;
    untagged: WhyCell;
    lateOnly: number;
    base: number;
    rows: WhyRow[];
}
/** Legs a tag needs before it gets a verdict. */
export declare const WHY_MIN = 12;
/** Merge the same leg seen in both ledgers (a straight leg that also rides in a slip). */
export declare function mergeWhyLegs(legs: WhyLeg[]): WhyLeg[];
export declare function buildWhyScore(legsIn: WhyLeg[], bets: WhyBet[]): WhyScore;
//# sourceMappingURL=why-tags.d.ts.map