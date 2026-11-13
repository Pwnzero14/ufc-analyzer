export type FaSide = 'over' | 'under';
export interface FaSrc {
    name: string;
    side: FaSide;
    agree: boolean;
}
export interface FaPick {
    fighter: string;
    opp: string;
    stat: string;
    side: FaSide;
    line: number | null;
    book: string;
    srcs: FaSrc[];
    conf: number;
    trust: number | null;
}
export interface FaLogLeg {
    f: string;
    o: string;
    s: string;
    d: FaSide;
    l: number;
    b: string;
    n: number;
}
export interface FaLogCard {
    event: string;
    date: string;
    legs: FaLogLeg[];
}
export type FaLog = Record<string, FaLogCard>;
export interface FaCount {
    n: number;
    hit: number;
}
export interface FaRecord {
    cards: number;
    all: FaCount;
    byN: Record<'2' | '3' | '4+', FaCount>;
}
/** A stack needs this many reads, every one agreeing, to make the list. */
export declare const FA_MIN_SRCS = 2;
export declare const FA_LOG_MAX = 40;
/** A full stack: at least FA_MIN_SRCS reads and none against the board. */
export declare function isFullAgree(srcs: FaSrc[]): boolean;
/** Most reads first, then TRUST where it speaks, then the lean's confidence. */
export declare function rankFaPicks(picks: FaPick[]): FaPick[];
export declare function faBucket(n: number): '2' | '3' | '4+';
/** The saved lists of past cards graded on their lines (the live card left out). */
export declare function faRecord(log: FaLog, curEk: string, grade: (ek: string, leg: FaLogLeg) => boolean | null): FaRecord;
//# sourceMappingURL=full-agree.d.ts.map