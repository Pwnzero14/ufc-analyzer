import type { ChalReadyEntry } from './challenger-ready.js';
import type { RuleBoardEntry } from './rule-board.js';
export declare const RECAP_KEY = "card_recap_v1";
export declare const RECAP_DIR = "ufc_project_v2/breakdowns/recap";
type Res = 'hit' | 'miss' | 'void' | undefined;
export interface RecapCard {
    event: string;
    key: string;
    date: string;
    ts: number;
    roster: string[];
}
export interface RecapRow {
    fighter: string | null;
    opponent: string | null;
    stat: string;
    dir: 'over' | 'under';
    line: number | null;
    book: string | null;
    conf?: number | null;
    result: Res;
    actual: number | null;
    note?: string;
    /** checks: which challenger; scout: what it did to the model. */
    tag?: string;
}
export interface Tally {
    hit: number;
    miss: number;
    open: number;
    byStat: Record<string, [number, number]>;
}
export interface Recap {
    v: 1;
    card: {
        event: string;
        key: string;
        date: string;
    };
    generatedAt: string;
    /** Fighters with a settled result row / on the card. */
    settled: number;
    fighters: number;
    board: Tally;
    model: Tally;
    scout: Tally & {
        byEffect: Record<'agree' | 'against' | 'none', [number, number]>;
    };
    bd: Tally;
    checks: Array<{
        id: string;
        hit: number;
        miss: number;
        vsLive: [number, number];
    }>;
    bets: Tally & {
        staked: number;
        returned: number;
        slips: number;
    };
    misses: Array<RecapRow & {
        said: string[];
    }>;
    rows: {
        board: RecapRow[];
        scout: RecapRow[];
        bd: RecapRow[];
        checks: RecapRow[];
        bets: RecapRow[];
    };
    /** Tracked Challengers ready for his call, as the laptop last counted them; null on a
     *  build that doesn't save them. `current`: no result has settled since the count. */
    ready?: {
        at: string;
        current: boolean;
        list: ChalReadyEntry[];
    } | null;
    /** Each flip rule's record as the laptop last counted it; null on a build that
     *  doesn't save them. `current` as for `ready`. */
    rules?: {
        at: string;
        current: boolean;
        list: RuleBoardEntry[];
    } | null;
}
/** Grades plain rows (fighter, stat, side, line) from the archive with bdGradeLeans. */
export declare function recapGrade(card: RecapCard, rows: RecapRow[], archive: unknown, keyOf: (e: string) => string, now?: number): RecapRow[];
export interface RecapInput {
    card: RecapCard;
    archive: unknown;
    keyOf: (e: string) => string;
    boardSnaps: unknown;
    leanSnaps: unknown;
    scout: unknown;
    bd: unknown;
    shadow: unknown;
    /** The laptop's saved ready-for-your-call list (challenger_ready_v1). */
    ready?: unknown;
    /** The laptop's saved flip rule records (rule_board_v1). */
    rules?: unknown;
    placed: unknown;
    slips: unknown;
    now?: number;
}
/** The card's recap, or null when no fight on it has settled yet. */
export declare function buildRecap(inp: RecapInput): Recap | null;
/** A short signature: the recap is rewritten only when a result lands. */
export declare function recapSig(r: Recap): string;
/** The recap as Markdown, for a Claude session (and Abdi) to read. Facts only; the lessons are written from it. */
export declare function recapMarkdown(r: Recap): string;
/** File name for a card: its key with the separator made safe, e.g. `moicano-nolan`. */
export declare const recapFileBase: (key: string) => string;
export {};
//# sourceMappingURL=card-recap.d.ts.map