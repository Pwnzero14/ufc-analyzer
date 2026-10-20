export interface WhatsNewEntry {
    id: string;
    date: string;
    title: string;
    text: string;
    where?: string;
    open?: string;
}
export declare const WHATS_NEW: WhatsNewEntry[];
/** On a device's first open with this list, everything up to here counts as seen,
 *  so it shows only what arrived with or after the list itself. */
export declare const WHATS_NEW_FIRST_BASE = "556e";
//# sourceMappingURL=whats-new.d.ts.map