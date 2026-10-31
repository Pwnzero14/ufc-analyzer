export declare const TAPE_KEY = "tape_index_v1";
export declare const TAPE_URL = "https://fightingstats.com/tape-index";
/** The page changes when a card's tape pack lands and as stats update. */
export declare const TAPE_REFRESH_MS: number;
/** [the fighter, the opponent against him] */
export type TapePair = [number, number];
export interface TapeStats {
    /** Fight time in seconds. */
    sec: number;
    kd: TapePair;
    sigL: TapePair;
    sigA: TapePair;
    totL: TapePair;
    totA: TapePair;
    tdL: TapePair;
    tdA: TapePair;
    sub: TapePair;
    rev: TapePair;
    /** Control seconds. */
    ctrl: TapePair;
    /** Ground significant strikes landed / attempted. */
    gndL: TapePair;
    gndA: TapePair;
    standSec: number | null;
    standRate: [number | null, number | null];
    /** Sig strikes landed minus the opponent's, R1..R5 (null: the round wasn't fought). */
    diff: Array<number | null>;
}
export interface TapeRow {
    opp: string;
    event: string;
    date: string;
    result: string;
    method: string;
    round: number | null;
    film: string | null;
    /** UFCStats numbers; null for bouts UFCStats doesn't track (regional, DWCS, RTU, TUF). */
    st: TapeStats | null;
}
export interface TapeFighter {
    name: string;
    slug: string;
    rows: TapeRow[];
}
export interface TapeBout {
    f1: string;
    f2: string;
    weightClass?: string;
}
export interface TapeCard {
    v: 1;
    source: string;
    fetchedAt: number;
    title?: string; /** The page's date · venue line under the title. */
    sub?: string;
    bouts: TapeBout[];
    fighters: TapeFighter[];
}
/** The page's RSC payload, its chunks joined back into one string. */
export declare function tapeRscText(html: string): string;
/** The JSON value (array or object) that starts at `start`, by bracket matching outside strings. */
export declare function tapeJsonAt(text: string, start: number): string | null;
/** The card's tape from the page's HTML, or null when the bouts object isn't there. */
export declare function parseTapeIndex(html: string, now?: number, source?: string): TapeCard | null;
export declare function isTapeCard(v: unknown): v is TapeCard;
/**
 * A fighter's tape. `same` is the app's name matcher. The page can spell a name
 * differently (Zachary / Zach, Joseph / Joe), so when the name doesn't match,
 * his opponent's does and the bout gives the other corner.
 */
export declare function tapeFighterFor(card: TapeCard | null | undefined, name: string, opponent: string | null | undefined, same: (a: string, b: string) => boolean): TapeFighter | null;
export interface TapeSummary {
    /** UFC bouts with full stats behind the numbers (the most recent `n`). */
    bouts: number;
    mins: number;
    /** Share of fight time standing (not controlled by either fighter). */
    standShare: number | null;
    /** Sig strikes per standing minute: his, and the opponents' against him. */
    standRate: [number | null, number | null];
    /** Per 15 minutes of fight time: takedowns landed, control minutes, sub attempts — his and against him. */
    td15: [number, number];
    ctrl15: [number, number];
    sub15: [number, number];
    tdAcc: number | null;
    kd: [number, number];
    /** Average R1 sig-strike margin. */
    r1Diff: number | null;
    /** Bouts in his whole list with film. */
    films: number;
    rows: number;
}
/** His last `n` UFC bouts with full stats, summed (rates are time-weighted, not averaged per fight). */
export declare function tapeSummary(f: TapeFighter | null | undefined, n?: number): TapeSummary | null;
export interface TapeMatchup {
    /** Expected share of the fight on the feet, from both men's control for and against. */
    standShare: number | null;
    /** Each man's expected sig strikes per 5-minute round while standing (his rate and the other's rate against). */
    perRound: [number | null, number | null];
}
/**
 * A rough read of the fight on tape: the standing share is one minus each man's
 * expected control share (the mean of his control rate and the other's control
 * conceded); each man's standing pace is the mean of his standing rate and the
 * rate the other concedes. Display only.
 */
export declare function tapeMatchup(a: TapeSummary | null, b: TapeSummary | null): TapeMatchup | null;
export interface TapeLeanRead {
    bouts: number;
    /** Sig strikes per fight minute, his and against him. */
    ss: [number, number];
    /** Sig strikes per standing minute (sig minus ground), his and against him. */
    stand: [number, number];
    /** Share of fight time each man was in control: his, against him. */
    ctrl: [number, number];
    /** His ground sig strikes per minute of his own control (0.5 with under 2 min of control, at most 4). */
    gndPerCtrl: number;
    /** Takedowns per fight minute, his and against him. */
    td: [number, number];
    /** Opponents in those bouts, newest first. */
    opps: string[];
}
export declare function tapeLeanRead(f: TapeFighter | null | undefined, n?: number): TapeLeanRead | null;
/**
 * His SS from the tape's standing model over his plain pace, the same fight length
 * on both sides so it cancels. Plain: 65% his SS per minute, 35% what the other man
 * takes. Standing: the expected standing share (one minus each man's expected
 * control, the mean of his control and the other's conceded) times the same blend
 * of standing rates, plus his ground strikes in the control he is expected to get.
 */
export declare function tapeStandRatio(a: TapeLeanRead | null, b: TapeLeanRead | null): number | null;
//# sourceMappingURL=tape-index.d.ts.map