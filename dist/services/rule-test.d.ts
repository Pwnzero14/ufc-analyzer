export declare const RT_STATS: readonly ["fp", "ss", "ss_r1", "td", "ft", "ctrl"];
export declare const RT_PROP_TYPES: Record<string, string[]>;
export declare const RT_LABEL: Record<string, string>;
export type RtSide = 'over' | 'under';
export interface RtObs {
    card: string;
    event: string;
    date: string;
    fighter: string;
    opp: string;
    stat: string;
    line: number;
    open: number | null;
    result: number;
    own: Record<string, number>;
    oppLines: Record<string, number>;
    ft: number | null;
    model: RtSide | null;
    conf: number | null;
}
export type RtOp = '>=' | '<=';
export interface RtCond {
    field: string;
    op: RtOp;
    value: number;
}
export interface RtRule {
    stat: string;
    side: RtSide;
    conds: RtCond[];
    model: 'any' | 'same' | 'against' | 'none';
    minConf: number | null;
}
export type RtVerdict = 'beats' | 'loses' | 'unclear' | 'few';
export interface RtPlay {
    o: RtObs;
    res: 'hit' | 'miss' | 'push';
}
export interface RtResult {
    hit: number;
    miss: number;
    push: number;
    cards: number;
    verdict: RtVerdict;
    base: {
        hit: number;
        miss: number;
        push: number;
    };
    plays: RtPlay[];
    byCard: Array<{
        event: string;
        date: string;
        hit: number;
        miss: number;
    }>;
}
/** Settled plays a verdict needs. */
export declare const RT_MIN = 15;
/** One observation per card, fighter and stat with a line and a settled result. */
export declare function buildRuleObs(archive: unknown, snaps: unknown, keyOf: (e: string) => string, norm: (n: string) => string): RtObs[];
export declare function ruleMatches(o: RtObs, r: RtRule): boolean;
export declare function rtVerdict(hit: number, miss: number): RtVerdict;
export declare function runRule(obs: RtObs[], r: RtRule): RtResult;
export declare const RT_FIELDS: Array<[string, string]>;
/** The rule in words, for the result line and the brain. */
export declare function ruleText(r: RtRule): string;
//# sourceMappingURL=rule-test.d.ts.map