/** The page's W/L/D/N letters for the two fighters, in page order. */
export declare function fightPageStatuses(html: string): string[];
export declare function fightPageFinal(html: string): boolean;
/** The rows the settle reads, each the inner HTML of one <tr> holding both fighters:
 *  `totals` (all rounds: KD, Sig.Str, Total str, TD, Sub, Rev, Ctrl), `r1` (round 1
 *  of the per-round Totals, same columns) and `sig` (Significant Strikes: Sig.Str,
 *  %, Head, Body, Leg, …). '' when the page has no such table. */
export declare function fightPageRows(html: string): {
    totals: string;
    r1: string;
    sig: string;
};
//# sourceMappingURL=fight-page.d.ts.map