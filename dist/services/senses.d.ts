import { type TmModel } from './tm-lines.js';
/** [yyyymmdd, rounds scheduled, seconds fought, won, SS, opp SS, TD, TD attempts, opp TD,
 *  opp TD attempts, control seconds, R1 SS, R2 SS, R3 SS, opp R1 SS, opp R2 SS, opp R3 SS,
 *  opp control seconds] */
export type SensesRow = number[];
export interface SensesFighter {
    n?: string | null;
    h: number | null;
    r: number | null;
    b: string | null;
    f: SensesRow[];
}
export interface SensesData {
    asOf: string;
    fighters: Record<string, SensesFighter>;
}
export declare function sensesKey(n: string): string;
export declare const SENSES_FEATURES: string[];
/** 819: the control model also reads control GIVEN UP per minute and the share of the fight
 *  spent out of anyone's control (appended, so the round 1 model's inputs keep their order). */
export declare const SENSES_CTRL_FEATURES: string[];
/** A fighter's fights before the card (half a day of slack, like the line model), oldest first. */
export declare const sensesHistory: (f: SensesFighter | null | undefined, cardMs: number) => SensesRow[];
/** Feature map for one fighter on a card. Missing values stay out (NaN in the vector). */
export declare function sensesFeatures(me: SensesFighter | null | undefined, opp: SensesFighter | null | undefined, cardMs: number, rounds: number): Record<string, number>;
/** The model's input row: the features, then the line, line / last-5 round 1 average,
 *  line / career round 1 average, line - last-5 round 1 average (same order as the fit). */
export declare function sensesVector(f: Record<string, number>, line: number): number[];
/** The control model's input row: the features, the line (minutes), line / last-5 control
 *  minutes per fight (same order as the fit). */
export declare function sensesCtrlVector(f: Record<string, number>, line: number): number[];
/** The takedown model's input row: the control model's features, the line, line - last-5
 *  takedowns per fight, line - career takedowns per fight (same order as the fit). */
export declare function sensesTdVector(f: Record<string, number>, line: number): number[];
/** 868: the full-fight SS model's input row: the control model's features, the line, line -
 *  last-5 SS per fight, line - career SS per fight (same order as the fit). */
export declare function sensesSsVector(f: Record<string, number>, line: number): number[];
export declare function loadSenses(): Promise<boolean>;
export declare const sensesReady: () => boolean;
/** Test hook: hand the data and model in (the replay scripts use it). */
export declare function setSenses(d: SensesData | null, m: TmModel[] | null, c?: TmModel[] | null, t?: TmModel[] | null, ss?: TmModel[] | null, ft?: TmModel[] | null): void;
export declare const sensesAsOf: () => string | null;
export interface SensesRead {
    /** Chance the round 1 SS line goes over. */
    p: number;
    /** His round 1 pace (landed per minute) and the opponent's round 1 pace allowed, last 5. */
    r1pm: number | null;
    oppR1Allowed: number | null;
    /** Takedown attempts per 15 minutes: the opponent's own, last 5. */
    oppTdAtt: number | null;
    n: number;
}
/** The model's read of this round 1 SS line, or null when it can't speak: not loaded, the
 *  fighter isn't in the data or has no UFC fight before the card, or the data is behind
 *  the fighter cache (`cacheFights` = his UFC fights before the card in the cache). */
export declare function sensesR1(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesRead | null;
export interface SensesCtrlRead {
    /** Chance the control line goes over. */
    p: number;
    /** Last 5: the opponent's control given up per 15 minutes, his takedown attempts per 15
     *  minutes, the opponent's takedown defence (0-1). */
    oppCtrlGiven: number | null;
    tdAtt: number | null;
    oppTdDef: number | null;
    n: number;
}
/** The model's read of a control line (minutes), or null when it can't speak: not loaded,
 *  fewer than 2 UFC fights before the card, not in the data, or the data is behind the cache. */
export declare function sensesCtrl(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesCtrlRead | null;
export interface SensesTdRead {
    /** Chance the takedown line goes over. */
    p: number;
    /** Last 5: his takedown attempts per 15 minutes and how many of them land (0-1), the
     *  opponent's takedown defence (0-1). */
    tdAtt: number | null;
    tdAcc: number | null;
    oppTdDef: number | null;
    n: number;
}
/** The model's read of a takedown line, or null when it can't speak: not loaded, no UFC
 *  fight before the card, not in the data, or the data is behind the cache. */
export declare function sensesTd(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesTdRead | null;
export interface SensesSsRead {
    /** Chance the full-fight SS line goes over. */
    p: number;
    /** Last 5: his SS per fight and landed per minute, what the opponent gives up per minute. */
    ssPerFight: number | null;
    sspm: number | null;
    oppAbsorbed: number | null;
    n: number;
}
/** 868 · The full-fight SS model's read of an SS line, or null when it can't speak: not
 *  loaded, fewer than 3 UFC fights before the card, not in the data, or the data is behind
 *  the cache. */
export declare function sensesSs(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesSsRead | null;
/** 871 · Goes-the-distance model: the chance the fight passes `line` minutes, from his view
 *  (the control model's features, the line, and the line as a share of the scheduled
 *  minutes). Null when it can't speak (not loaded, no UFC fight before the card, not in the
 *  data, or the data is behind the cache). Read only by a tracking Challenger. */
export declare function sensesFt(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): number | null;
export interface FightMap {
    /** Share of the fight: him in control, the opponent in control, neither. They sum to 1. */
    ctrl: number;
    oppCtrl: number;
    open: number;
    /** Takedown attempts per 15 minutes each way. */
    tda: number;
    oppTda: number;
    /** Chance he lands more significant strikes in round 1. */
    r1: number;
    n: number;
    oppN: number;
}
export declare function sensesFightMap(name: string, oppName: string | null | undefined, cardMs: number): FightMap | null;
/** 1019: a fighter's own takedown attempts per UFC fight across the data file, for telling
 *  opponents who really shoot from those who don't. Null when the data isn't loaded or the
 *  fighter isn't in it (the file holds fighters active since 2024). */
export declare function sensesTdShotsPerFight(name: string | null | undefined): {
    perFight: number;
    n: number;
} | null;
/** 1019: expected takedowns from attempts: his attempts a UFC fight times the share of
 *  attempts the opponent has let through, pulled toward the UFC's 38% by 8 attempts. Both
 *  need 3+ UFC fights in the data. The same read the TD attempts Challengers were tested on
 *  (engine-diag/td-attempts-1019/t1.py). */
export declare function sensesTdExpected(name: string, oppName: string | null | undefined): {
    shots: number;
    through: number;
    exp: number;
} | null;
//# sourceMappingURL=senses.d.ts.map