export declare const SKILL_RATINGS_KEY = "skill_ratings_v1";
export declare const SKILL_DATA_BASE = "https://raw.githubusercontent.com/Greco1899/scrape_ufc_stats/main/";
export declare const SKILL_DATA_FILES: {
    readonly events: "ufc_event_details.csv";
    readonly results: "ufc_fight_results.csv";
    readonly stats: "ufc_fight_stats.csv";
};
/** Days between reads of the data (it refreshes daily; a card adds its fights once). */
export declare const SKILL_REFRESH_DAYS = 3;
export declare const SKILL_ORDER: readonly ["str", "def", "wre", "tdd", "dur", "car"];
export type SkillId = typeof SKILL_ORDER[number];
/** One fighter. p: percentile 0-99 among active fighters per SKILL_ORDER (null when
 *  there is nothing to rate it from). v: the rating in its own units, also per
 *  SKILL_ORDER: SS landed / absorbed per minute and TDs landed / allowed per 15
 *  against an average opponent, drops taken per 15 against average power, and the
 *  change in sig-strike margin per minute from round 1 to the full rounds after it
 *  (above 0 = pulls further ahead late).
 *  n: UFC fights, last: ms, wc: the division of the last fight the percentiles rank in. */
export interface SkillEntry {
    p: Array<number | null>;
    v: Array<number | null>;
    n: number;
    last: number;
    wc: string;
}
/** med: each rating's median among active fighters (all divisions), for the tooltips. */
export interface SkillRatingsState {
    v: 1;
    at: number;
    through: string;
    pool: number;
    med: Array<number | null>;
    fighters: Record<string, SkillEntry>;
}
export interface SrRound {
    ss: number;
    td: number;
    kd: number;
}
export interface SrFight {
    t: number;
    names: [string, string];
    res: [string, string];
    ko: boolean;
    secs: number;
    sched: number;
    dec: boolean;
    wc: string;
    rounds: [SrRound[], SrRound[]];
}
/** "Women's Flyweight", "Light Heavyweight", ... or '' for catchweights and openweights. */
export declare function divisionOf(weightClass: string): string;
/** The key a fighter's name is stored under: folded, lowercase, punctuation out. */
export declare function skillKey(name: string): string;
export declare function parseCsv(text: string): Array<Record<string, string>>;
/** Fights with 5-minute rounds and per-round stats for both corners, oldest first. */
export declare function fightsFromCsv(eventsCsv: string, resultsCsv: string, statsCsv: string): SrFight[];
interface RateParams {
    mu0: number;
    v0: number;
    tau: number;
    phi: number;
}
export declare const SKILL_RATE_PARAMS: Record<'ss' | 'td' | 'drop', RateParams>;
interface RateState {
    o: number;
    vo: number;
    d: number;
    vd: number;
    t: number;
}
export declare class SkillRater {
    private p;
    private st;
    mu: number;
    constructor(p: RateParams);
    get(name: string): RateState | undefined;
    /** A whole card at once, so fights on the same night never see each other. */
    card(obs: Array<{
        i: string;
        j: string;
        x: number;
        mins: number;
    }>, t: number): void;
}
/** Ratings as of after the last fight in `fights`. Percentiles rank fighters with
 *  3+ fights whose last one is within 3 years of the newest fight. */
export declare function computeSkillRatings(fights: SrFight[], at?: number): SkillRatingsState;
export {};
//# sourceMappingURL=skill-ratings.d.ts.map