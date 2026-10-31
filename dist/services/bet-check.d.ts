export type BcDir = 'over' | 'under';
export type BcTone = 'for' | 'against' | 'warn' | 'info';
export interface BcSignal {
    /** Which source: model, scout, bd, check, line, news, weight. */
    src: string;
    tone: BcTone;
    label: string;
    tip: string;
}
/** The model's read on a leg's stat at one moment. */
export interface BcRead {
    lean: string;
    conf: number;
}
export interface BcLeg {
    key: string;
    name: string;
    opponent: string | null;
    stat: string;
    statLabel: string;
    dir: BcDir;
    line: number | null;
    book: string | null;
    bookLabel: string;
    placedAt: number;
    /** Straight bet (his own stake) and/or the number of open slips holding it. */
    straight: boolean;
    slips: number;
    /** 'placed': stamped when he placed it; 'board': the Best Picks board that day. */
    then: (BcRead & {
        from: 'placed' | 'board';
    }) | null;
}
export type BcLevel = 'red' | 'amber' | 'green' | 'grey';
export declare const bcLegKey: (name: string, stat: string, dir: string, line: number | null, book: string | null) => string;
/** How far a line has to move before it counts as the market moving (by stat). */
export declare function bcLineStep(stat: string, line: number): number;
/**
 * His book's line now against the line he took. An over is better off when the
 * line has gone up since (he holds the lower number) and worse off when it has
 * come down: the book now expects less. Under the other way round.
 */
export declare function bcLineMove(dir: BcDir, took: number | null, now: number | null, stat: string): {
    delta: number;
    tone: BcTone;
} | null;
/** Red: two or more sources against. Amber: one against, or a weight/news warning. Green: some for, none against. */
export declare function bcLevel(signals: BcSignal[]): BcLevel;
export declare function bcCounts(signals: BcSignal[]): {
    for: number;
    against: number;
};
/** Red first, then amber; within a level, more sources against first, then by name. */
export declare function bcSort<T extends {
    leg: BcLeg;
    level: BcLevel;
    signals: BcSignal[];
}>(rows: T[]): T[];
/**
 * The Best Picks board's read on a fighter's stat on the day he placed the leg:
 * the latest board snapshot of this card taken on or before that day. For legs
 * placed before 637 stamped the model's read at placement.
 */
export declare function bcBoardThen(snapshots: unknown, sameEvent: (event: string) => boolean, name: string, stat: string, placedAt: number, same: (a: string, b: string) => boolean): BcRead | null;
//# sourceMappingURL=bet-check.d.ts.map