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
    /** 659: the fighter fields (me:*, op:*, mx:*) as of the card (services/fighter-facts.ts). */
    fx?: Record<string, number>;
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
/** 654: the rule against simply betting the side (the number a rule has to beat). */
export type RtSideVerdict = 'beats' | 'trails' | 'same' | 'few';
export interface RtResult {
    hit: number;
    miss: number;
    push: number;
    cards: number;
    verdict: RtVerdict;
    side: RtSideVerdict;
    gap: number;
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
export declare function buildRuleObs(archive: unknown, snaps: unknown, keyOf: (e: string) => string, norm: (n: string) => string, facts?: (fighter: string, opp: string, card: string, date: string) => Record<string, number> | null): RtObs[];
export declare function ruleMatches(o: RtObs, r: RtRule): boolean;
export declare function rtVerdict(hit: number, miss: number): RtVerdict;
/** 654: does the rule beat the side alone? Its plays are a subset of the side's, so
 *  the gap is read against the side's rate with the rule's sample: 1.5 standard
 *  errors either way, else "no extra edge". `gap` is in points. */
export declare function rtSideVerdict(hit: number, miss: number, base: {
    hit: number;
    miss: number;
}): {
    side: RtSideVerdict;
    gap: number;
};
export declare function runRule(obs: RtObs[], r: RtRule): RtResult;
/** 654b: the funnel — how many plays survive each step of the rule (the side alone,
 *  then each condition in turn, then the model and its confidence) and how often
 *  the survivors hit, so you see which condition is doing the work. */
export interface RtStep {
    key: string;
    hit: number;
    miss: number;
}
export declare function ruleFunnel(obs: RtObs[], r: RtRule): RtStep[];
export declare const RT_FIELDS: Array<[string, string]>;
/** 659: yes/no fields: "≥ 1" is yes, "≤ 0" is no. */
export declare const RT_BOOL: Set<string>;
/** 659: which group a field is listed under in the tester. */
export declare function rtFieldGroup(field: string): 'lines' | 'him' | 'opp' | 'matchup';
/** The rule in words, for the result line and the brain. */
/** One condition in words (659: a yes/no field reads as its yes or no wording). */
export declare function condText(c: RtCond): string;
export declare function ruleText(r: RtRule): string;
//# sourceMappingURL=rule-test.d.ts.map