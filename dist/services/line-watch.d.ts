export declare const LINE_WATCH_KEY = "line_watch_v1";
/** Storage keys the background reads for one Line Watch pass. */
export declare const LINE_WATCH_LINE_KEYS: readonly ["lines_pick6", "lines_underdog", "lines_betr", "lines_prizepicks", "lines_draftkings_sportsbook"];
export type LwBook = 'p6' | 'ud' | 'pp' | 'betr' | 'dk';
export type LwStat = 'fp' | 'ss' | 'ss_r1' | 'td' | 'ft' | 'ctrl' | 'kd';
export type LwKind = 'pulled' | 'back' | 'scratch' | 'flip' | 'steam' | 'move';
export type LwSide = 'over' | 'under';
export declare const LW_BOOK_LABEL: Record<LwBook, string>;
export declare const LW_STAT_LABEL: Record<LwStat, string>;
/** One posted line as this fetch saw it. Prices: DK American odds, UD multipliers (1 = standard). */
export interface LwObs {
    f: string;
    name: string;
    opp: string;
    s: LwStat;
    b: LwBook;
    line: number;
    over: number | null;
    under: number | null;
}
/** Per fighter|stat|book memory between fetches. */
export interface LwKey {
    f: string;
    name: string;
    opp: string;
    s: LwStat;
    b: LwBook;
    line: number;
    over: number | null;
    under: number | null;
    open: number;
    seen: number;
    gone: number;
    miss: number;
    ref: number;
    pxO: number | null;
    pxU: number | null;
}
export interface LwEvent {
    id: string;
    at: number;
    kind: LwKind;
    f: string;
    name: string;
    opp: string;
    s: LwStat | null;
    b: LwBook | null;
    from?: number | null;
    to?: number | null;
    open?: number | null;
    side?: LwSide;
    pxFrom?: number | null;
    pxTo?: number | null;
    opxFrom?: number | null;
    opxTo?: number | null;
    books?: LwBook[];
    awayMin?: number;
}
export interface LwState {
    v: 1;
    card: string;
    event: string;
    startedAt: number;
    at: number;
    runs: number;
    keys: Record<string, LwKey>;
    counts: Record<string, number>;
    thin: string[];
    events: LwEvent[];
}
/** Compare a posted control line only to the first capture at that same book and matchup. */
export declare function ctrlBookMove(watch: LwState | null, card: string, fighter: string, opponent: string, book: 'p6' | 'pp', posted: number): {
    from: number;
    seconds: number;
} | null;
/** How far a line has to travel from its last reported number to be a major move. */
export declare function majorMove(stat: LwStat, open: number): number;
/** DK American odds → the implied chance of that side. */
export declare function impliedFromAmerican(o: number): number;
export declare function fmtAmerican(o: number | null | undefined): string;
export declare function fmtMult(m: number | null | undefined): string;
export declare function fmtPrice(b: LwBook | null | undefined, p: number | null | undefined): string;
/** Same person: exact, a shared surname and first initial, a two-name swap, or one
 *  name's words inside the other's in order (Norma Dumont / Norma Dumont Viana). */
export declare function lwSameFighter(a: string, b: string): boolean;
interface CardSide {
    f: string;
    name: string;
    opp: string;
    oppKey: string;
}
export interface LwCard {
    key: string;
    event: string;
    sides: CardSide[];
}
/** The upcoming card as Line Watch needs it, or null without one. */
export declare function lwCardFrom(raw: unknown): LwCard | null;
/** Every posted line on the card, one per fighter|stat|book. */
export declare function buildObservations(stored: Record<string, unknown>, card: LwCard, options?: {
    includeLowSs?: boolean;
}): LwObs[];
/** True for a stored value this module wrote. */
export declare function isLineWatchState(v: unknown): v is LwState;
/**
 * One pass. Returns the next state and the events this pass added (also appended
 * to state.events). The first pass for a card only records where every line
 * stands: nothing is "pulled" or "moved" relative to a fetch the watch never saw.
 */
export declare function stepLineWatch(prevRaw: unknown, obs: LwObs[], card: LwCard, now: number): {
    state: LwState;
    fresh: LwEvent[];
};
/** One line of plain text for an event: the toast, the tooltip, the background log. */
export declare function describeLineWatchEvent(e: LwEvent): string;
export {};
//# sourceMappingURL=line-watch.d.ts.map