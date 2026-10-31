/** One past fight, as both the cached UFCStats history and the live FighterDB carry it. */
export interface FactFight {
    event?: string | null;
    date?: string | null;
    result?: string | null;
    method?: string | null;
    timeSecs?: number | null;
    sigStr?: number | null;
    td?: number | null;
    oppStats?: {
        sigStr?: number | null;
    } | null;
}
export type FactKey = 'layoff' | 'ufc' | 'streak' | 'avgmin' | 'finish' | 'slpm' | 'sapm' | 'td15' | 'lastwin' | 'kolost' | 'lastfin';
export type Facts = Partial<Record<FactKey, number>>;
/** A UFCStats date ("Oct. 25, 2025") as ms. */
export declare function factDate(d: string | null | undefined): number;
/** His facts coming into a fight on `at`, from the fights before it. `skip` drops
 *  the fight itself when its date is unclear (same event). Null with no history at all. */
export declare function factsAsOf(history: FactFight[] | null | undefined, at: number, skip?: (h: FactFight) => boolean): Facts | null;
/** His physicals as UFCStats lists them. */
export interface Phys {
    dob?: string | null;
    heightIn?: number | null;
    reachIn?: number | null;
    weightLbs?: number | null;
}
/** The fighter page's info box: "Height: 5' 6"", "Weight: 145 lbs.", "Reach: 71"",
 *  "DOB: Sep 29, 1988". A field UFCStats shows as "--" comes back null. */
export declare function parsePhysicals(html: string): Phys;
/** Age in years (one decimal) on `at`, from an ISO birth date. */
export declare function ageAt(dob: string | null | undefined, at: number): number | null;
/** The physical fields for a fight on `at` (only those both sides can fill, for the gaps). */
export declare function physFields(me: Phys | null | undefined, op: Phys | null | undefined, at: number): Record<string, number>;
/** The field map a rule reads: me:*, op:* and mx:*. */
export declare function factFields(me: Facts | null, op: Facts | null, meStance?: string | null, opStance?: string | null, phys?: {
    me?: Phys | null;
    op?: Phys | null;
    at: number;
}): Record<string, number>;
/** The fields, in the order the tester lists them: [field, label, kind]. A yes/no
 *  field reads "≥ 1" as yes and "≤ 0" as no; its two labels are the yes and no wording. */
export type FactFieldDef = {
    field: string;
    label: string;
    group: 'him' | 'opp' | 'matchup';
    yes?: string;
    no?: string;
};
export declare const FACT_FIELDS: FactFieldDef[];
export declare const FACT_BOOL: Set<string>;
//# sourceMappingURL=fighter-facts.d.ts.map