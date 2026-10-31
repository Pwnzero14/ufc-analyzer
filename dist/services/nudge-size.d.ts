export declare const NUDGE_MIN_N = 40;
export interface NudgeRec {
    hit: number;
    miss: number;
}
export declare function nudgeScale(r: NudgeRec | undefined): number;
/** A fixed push resized by the source's scale (whole points). */
export declare const sizedNudge: (base: number, scale: number) => number;
//# sourceMappingURL=nudge-size.d.ts.map