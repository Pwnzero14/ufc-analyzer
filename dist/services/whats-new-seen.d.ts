export interface WnEntryLike {
    id: string;
    title?: string;
}
/** The pass badge is compact; seen markers still use the full id. */
export declare function whatsNewBadge(id: string): string;
/** The marker for the note at index i (the newest by default): its id and its place from the oldest. */
export declare function whatsNewKey(list: readonly WnEntryLike[], i?: number): string | null;
/** Index of the newest note the device has shown, or -1 when nothing it stored is in the list.
 *  `key` is the id@place marker, `legacyId` the id alone that older builds stored. */
export declare function whatsNewSeenIndex(list: readonly WnEntryLike[], key: string | null | undefined, legacyId?: string | null): number;
/** The notes the device hasn't shown: every note above its marker, or above `firstBase`
 *  when it has no marker in the list (a first run). */
export declare function whatsNewUnseenFrom<T extends WnEntryLike>(list: readonly T[], key: string | null | undefined, legacyId: string | null | undefined, firstBase: string): T[];
/** The ids two or more notes share, newest first. */
export declare function whatsNewRepeats(list: readonly WnEntryLike[]): string[];
/** Ids already repeated before the marker could tell repeats apart. Their notes stay as
 *  they are (new ids would list four old notes as new in `npm run update`); any other
 *  repeat is flagged by `npm run build` and fails dev/test-whats-new.mjs. */
export declare const WHATS_NEW_OLD_REPEATS: readonly string[];
//# sourceMappingURL=whats-new-seen.d.ts.map