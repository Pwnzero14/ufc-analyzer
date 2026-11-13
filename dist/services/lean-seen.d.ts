export declare const LEAN_SEEN_KEY = "ufc_lean_seen_v1";
export declare const SEEN_STATS: readonly ["fp", "ss", "ss_r1", "td", "ft", "ctrl"];
export declare const CONF_STEP = 5;
/** side 'o' / 'u', confidence 0-100. */
export type SeenLean = [side: 'o' | 'u', conf: number];
export type SeenFighter = Partial<Record<string, SeenLean>>;
export interface SeenStore {
    at: number;
    f: Record<string, SeenFighter>;
}
export interface LeanChange {
    stat: string;
    from: SeenLean;
    to: SeenLean | null;
    flipped: boolean;
}
export declare function readSeen(): SeenStore | null;
/** Saves the leans shown now, keeping fighters not on this read (another card's). */
export declare function writeSeen(cur: Record<string, SeenFighter>, now?: number): void;
/** What changed for one fighter since the baseline (nothing for a fighter it never saw). */
export declare function leanChanges(base: SeenFighter | undefined, cur: SeenFighter): LeanChange[];
//# sourceMappingURL=lean-seen.d.ts.map