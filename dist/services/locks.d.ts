export type LockSide = 'over' | 'under';
export declare const LOCK_COUNT = 5;
/** One lean that could be a lock: placeable at `book` on `line`. */
export interface LockCand {
    fighter: string;
    opp: string;
    stat: string;
    dir: LockSide;
    line: number;
    book: string;
    conf: number;
    /** 761: what the locks are ordered by, a chance to hit in percent: the learned
     *  confidence where the model speaks (R1 SS, TD, FP), else the stat-and-side WIN %.
     *  Absent on leans saved before 761, which keep the raw confidence order. */
    score?: number;
    /** 761: the learned confidence alone (percent), when the model spoke. */
    trust?: number | null;
}
/** 761: the number a lock is ranked by. */
export declare const lockRank: (c: LockCand) => number;
/** A lock on a past card, with its result (null = void or not graded). */
export interface LockLeg extends LockCand {
    hit: boolean | null;
}
export interface LockCard {
    key: string;
    event: string;
    date: string;
    locks: LockLeg[];
}
/** One graded lean of a past card (every placeable lean, not only locks). */
export interface LockGraded {
    stat: string;
    dir: LockSide;
    conf: number;
    hit: boolean;
}
export interface LockCell {
    n: number;
    hit: number;
}
export interface LockRecent {
    fighter: string;
    event: string;
    date: string;
    line: number;
    hit: boolean;
}
export interface LockReceipts {
    cards: LockCard[];
    rec: LockCell;
    slots: LockCell[];
    kinds: Map<string, LockCell>;
    /** stat|dir → past locks on it, newest first. */
    recent: Map<string, LockRecent[]>;
}
/** The top `n` by rank (761: learned confidence where there is one), one per fight (two locks never ride on one bout). */
export declare function pickLocks<T extends LockCand>(cands: T[], n?: number): T[];
export declare function lockConfBand(c: number): '72+' | '62-71' | '<62';
export declare const lockKindKey: (stat: string, dir: string, conf: number) => string;
/** The read the locks are frozen at for a card: 21:00 UTC on the card's Saturday
 *  (a card dated Sunday in UTC moves back a day), before the prelims. */
export declare function lockCutoffMs(eventDate: string): number | null;
/** Can `book` take this UNDER? The same rules Best Picks gates on, read from what a
 *  snapshot keeps (the moneyline tag stands in for the live moneyline). */
export declare function snapUnderBlocked(stat: string, book: string, dog: boolean): boolean;
export declare function buildLockReceipts(cards: LockCard[], graded: LockGraded[]): LockReceipts;
//# sourceMappingURL=locks.d.ts.map