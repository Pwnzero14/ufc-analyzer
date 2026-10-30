export interface FanIntel {
    name: string;
    tags: string[];
    /** % of UFC fights that went the distance. */
    dist: number | null;
    fights: number | null;
    arc?: 'improving' | 'peaking' | 'plateauing' | 'declining';
    note?: string;
    date?: string;
}
export declare function fanIntelKey(n: string | null | undefined): string;
/** Exact name first, then the one fighter sharing the last name and first initial
 *  (books spell first names differently: "Cam"/"Cameron", "Ramazan"/"Ramazonbek"). */
export declare function fanIntelFor(...names: Array<string | null | undefined>): FanIntel | null;
/** Chips for one fighter: arc first (when the study loop has read them), then tags. */
export declare function fanIntelBadgeHtml(...names: Array<string | null | undefined>): string;
//# sourceMappingURL=fan-intel.d.ts.map