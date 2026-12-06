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
    /** board: the flip rule that made this pick (a lean it flipped to this side). */
    rule?: string;
}
/** A lean a flip rule flipped on this card or, while the rule was switched off or another
 *  rule had the last word (`by`), would have flipped (`shadow`), graded on the rule's side
 *  at the line it was read at. `board`: the Best Picks board showed that side for that
 *  fighter and stat. */
export interface RecapFlip extends RecapRow {
    rule: string;
    shadow: boolean;
    board: boolean;
    by?: string;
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
    /** The leans the flip rules flipped on this card (and would have, while switched off). */
    flipped?: RecapFlip[];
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
    /** 1113: card_title_history_v1, so bets filed under the card's earlier headline count. */
    titles?: unknown;
    /** 1113: official_bout_history_v1, so a slip whose every bout fell off the card counts as void, as on Fight night. */
    bouts?: unknown;
    now?: number;
}
/** The card's recap, or null when no fight on it has settled yet. */
export declare function buildRecap(inp: RecapInput): Recap | null;
/** A short signature: the recap is rewritten only when a result lands. */
export declare function recapSig(r: Recap): string;
/** The board split into the picks a flip rule made (a lean it flipped to the side the board
 *  showed) and the rest, with each rule's share, so a card's board record says how much of
 *  it the rules made. Null with no board, or on a recap from a build before the board
 *  marked a rule's picks (no `flipped`). */
export declare function boardSplitLine(r: Recap): string | null;
/** The recap as Markdown, for a Claude session (and Abdi) to read. Facts only; the lessons are written from it. */
export declare function recapMarkdown(r: Recap): string;
/** File name for a card: its key with the separator made safe, e.g. `moicano-nolan`. */
export declare const recapFileBase: (key: string) => string;
export {};
//# sourceMappingURL=card-recap.d.ts.map