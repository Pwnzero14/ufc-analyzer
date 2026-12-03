/** 781: what happened in the fight itself, for same-fight what-ifs ("if he lands 2+
 *  takedowns and goes over on control, how does the opponent's SS do?"). Known only
 *  after the fight, so the Rule Miner never uses them and a rule holding one reads as
 *  a what-if, not a pre-fight rule. Filled from both fighters' UFCStats rows for it. */
export declare const IN_FIELDS: Array<{
    field: string;
    label: string;
    yes?: string;
    no?: string;
}>;
export declare const isInField: (field: string) => boolean;
/** 781: a rule that conditions on the fight's own results. */
export declare const isWhatIf: (r: RtRule) => boolean;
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
    /** 784: this prop at each book that posted it (its own line, open and result: PrizePicks FP is on its own scale). */
    books?: Record<string, {
        line: number;
        open: number | null;
        result: number | null;
    }>;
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
    /** 784: only props this book posted, graded at its line (null = every book, the archive's preferred line). */
    book?: string | null;
    /** 784: only the newest cards ('last10'), or all of them. */
    since?: 'all' | 'last10' | null;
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
/** 783: the card's day (YYYY-MM-DD) from an archive date: ISO as written, else parsed. */
export declare function cardDay(d: unknown): string;
/** One observation per card, fighter and stat with a line and a settled result. */
export declare function buildRuleObs(archive: unknown, snaps: unknown, keyOf: (e: string) => string, norm: (n: string) => string, facts?: (fighter: string, opp: string, card: string, date: string) => Record<string, number> | null, resolveOpp?: (fighter: string, card: string, date: string) => string | null): RtObs[];
/** A field's value on one observation (780: exported for the THIS CARD picker's medians). */
export declare function rtFieldValue(o: RtObs, field: string): number | null;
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
/** 784: the observations a rule's book and card filters leave: the newest 10 cards,
 *  and/or only props one book posted, regraded at that book's own line (and result:
 *  PrizePicks FP is scored on its own scale). The side alone is read on the same view,
 *  so the comparison stays fair. */
export declare const RT_BOOKS: Array<[string, string]>;
export declare function rtView(obs: RtObs[], r: {
    book?: string | null;
    since?: string | null;
}): RtObs[];
export declare function rtFilterText(r: {
    book?: string | null;
    since?: string | null;
}): string;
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
export declare function rtFieldGroup(field: string): 'lines' | 'him' | 'opp' | 'matchup' | 'fight';
/** The rule in words, for the result line and the brain. */
/** One condition in words (659: a yes/no field reads as its yes or no wording). */
export declare function condText(c: RtCond): string;
export declare function ruleText(r: RtRule): string;
/** Cards held back before the first card walk-forward grades. */
export declare const RT_WF_WARMUP = 6;
/** Numbers refit at most (the first ones in the rule). */
export declare const RT_WF_MAX_FIELDS = 2;
/** Phantom plays at the side's rate that a candidate cut's record is pulled toward, so a
 *  tiny slice that happened to hit doesn't win the search. */
export declare const RT_WF_PRIOR = 10;
export interface RtTally {
    hit: number;
    miss: number;
    push: number;
}
export interface RtWalkCard {
    event: string;
    date: string;
    cuts: number[] | null;
    wf: RtTally;
    fixed: RtTally;
    side: RtTally;
}
export interface RtWalk {
    /** Indexes into the rule's conds of the numbers refit. */
    fields: number[];
    warmup: number;
    /** Cards graded after the warm-up with a refit cut (the cards the three totals cover). */
    cards: number;
    /** Cards after the warm-up where no cut had RT_MIN plays on the cards before it: listed
     *  in byCard (cuts null) but left out of every total. */
    skipped: number;
    /** The refit cuts, the typed cut and the side alone, on the same graded cards. */
    wf: RtTally;
    fixed: RtTally;
    side: RtTally;
    /** The cuts refit on every card so far: what the next card would use (null: none fits). */
    latest: number[] | null;
    /** The refit record against the side alone on the same cards (rtSideVerdict). */
    verdict: RtSideVerdict;
    gap: number;
    byCard: RtWalkCard[];
}
/** Walk-forward record of a rule with a number in it; null when it has none to refit.
 *  `obs` is the view the rule is run on (book and card filters already applied). */
export declare function rtWalkForward(obs: RtObs[], r: RtRule, opts?: {
    warmup?: number;
    minPlays?: number;
    prior?: number;
}): RtWalk | null;
//# sourceMappingURL=rule-test.d.ts.map