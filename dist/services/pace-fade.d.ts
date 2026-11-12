export interface PaceFight {
    sigStr?: number | null;
    sigStrR1?: number | null;
    round?: number | null;
    timeSecs?: number | null;
}
export declare const PACE_FADE_CUT = 0.8;
/** Fights that reached round 3 the index reads, newest first. */
export declare const PACE_FADE_FIGHTS = 5;
/** Fewer qualifying fights than this and there is no index. */
export declare const PACE_FADE_MIN = 3;
/** The index from a fight history ordered newest first, or null without enough fights. */
export declare function paceFadeIndex(history: PaceFight[] | null | undefined): {
    index: number;
    fights: number;
} | null;
//# sourceMappingURL=pace-fade.d.ts.map