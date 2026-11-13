export declare const ROUNDS_OVERRIDE_KEY = "rounds_override_v1";
/** Why a fight's rounds are known rather than guessed. */
export type RoundsBy = 'title' | 'override';
export interface RoundsOverrides {
    /** The card these belong to; a new card starts empty. */
    event: string;
    /** pairKey(f1, f2) → rounds */
    pairs: Record<string, 3 | 5>;
}
interface CardFight {
    f1: string;
    f2: string;
    scheduledRounds?: number;
    roundsBy?: RoundsBy;
}
interface CardLike {
    event?: string;
    fighters?: CardFight[];
}
/** The same key whichever corner is listed first. */
export declare function pairKey(f1: string, f2: string): string;
export declare function sameCardEvent(a: unknown, b: unknown): boolean;
/** A UFCStats event-page row for a title fight: the belt icon beside the weight class,
 *  or the words "title bout" in it. */
export declare function isTitleRow(rowHtml: string): boolean;
/** The card with his rounds choices put back on (a copy; the input is left alone).
 *  Choices saved for a different card are ignored. */
export declare function applyRoundsOverrides<T extends CardLike>(card: T, ov: RoundsOverrides | null | undefined): T;
/** His overrides with one fight set (or the set restarted for a new card). */
export declare function setRoundsOverride(ov: RoundsOverrides | null | undefined, event: string, f1: string, f2: string, rounds: 3 | 5): RoundsOverrides;
export {};
//# sourceMappingURL=rounds-override.d.ts.map