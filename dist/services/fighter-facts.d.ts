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
/** The field map a rule reads: me:*, op:* and mx:*. */
export declare function factFields(me: Facts | null, op: Facts | null, meStance?: string | null, opStance?: string | null): Record<string, number>;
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