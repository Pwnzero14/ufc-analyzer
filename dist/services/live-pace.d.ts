export declare const LIVE_ROUNDS_KEY = "live_rounds_v1";
export interface LiveRoundStat {
    kd: number;
    ss: number;
    tot: number;
    td: number;
    sub: number;
    ctrl: number;
    ssReported?: boolean;
}
export interface LiveBout {
    at: number;
    url: string;
    names: [string, string];
    rounds: [LiveRoundStat[], LiveRoundStat[]];
    final: boolean;
    /** The laptop's first complete R2 read. Null means R2 was already in an older cache. */
    firstR2At?: number | null;
}
export interface LiveRoundsState {
    v: 1;
    key: string;
    at: number;
    bouts: Record<string, LiveBout>;
}
/** Only a fresh, non-final response with exactly two rounds can open a receipt. */
export declare function firstOfficialR2At(read: LiveBout, previous?: LiveBout): number | null | undefined;
/** A number is a receipt, null means waiting, and undefined means show nothing. */
export declare function officialR2Receipt(bout: LiveBout, cardAt: number, now: number): number | null | undefined;
/** What a held leg looks like with the rounds posted so far. */
export interface FnLive {
    k: number;
    sofar: number | null;
    state: 'hit' | 'miss' | 'live';
    p?: number;
    /** Display only. Keep separate from p, which is also used for slip chances. */
    pR2?: number;
    /** 580c: an SS / TD / KD leg still live with rounds to go, if the fight goes the
     *  distance. need = what an over still needs to land (an under: what it can
     *  still give up), per = that per round left, pace = the count so far carried
     *  over every scheduled round, on = that pace ends on the leg's side. */
    need?: number;
    per?: number;
    pace?: number;
    on?: boolean;
}
/** Over chance after round 1 = logistic(w · [1, lr, r5, lr·r5]), lr = ln((r1 + 1) / (line + 1)).
 *  Refit with dev/fit_live_pace.js and paste its weights here. */
export declare const SS_AFTER_R1_FIT: {
    readonly w: readonly [3.183, 2.828, 0.832, -0.816];
    readonly n: 957;
    readonly cards: 25;
};
export declare function ssOverChanceAfterR1(r1: number, line: number, rounds: number): number;
/** Central historical 80% band. Flooring matches the over check at half-point lines. */
export declare function ssFinalRangeAfterR2(sofar: number): [number, number] | null;
/** The event page's bouts in page order (main event first): the fight page and
 *  whether UFCStats has a result for it (the W/L flag links to the fight page). */
export declare function eventBoutLinks(html: string): Array<{
    url: string;
    names: [string, string];
    done: boolean;
}>;
/** A fight page's per-round totals for both fighters, as far as they are posted.
 *  Tables as the history parser reads them (analyzer/parsers.ts): the two tables
 *  headed KD … Ctrl are Totals and Per-round Totals, and the per-round table's
 *  data rows are the rounds in order, each cell one <p> per fighter. */
export declare function parseLiveRounds(html: string, url: string, at: number): LiveBout | null;
/** A held leg against the rounds posted so far; null when there is nothing to say. */
export declare function liveRead(leg: {
    stat: string;
    dir: 'OVER' | 'UNDER';
    line: number | null;
}, me: LiveRoundStat[], rounds: number): FnLive | null;
//# sourceMappingURL=live-pace.d.ts.map