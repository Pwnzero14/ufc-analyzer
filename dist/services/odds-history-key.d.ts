export type OddsRows = Array<[number, number | null]>;
export interface OddsFile {
    fighters: Record<string, OddsRows>;
}
/** His rows in the closing-odds file: by sensesKey first, then by the name's letters alone
 *  (a letters key two fighters share matches neither). Undefined when he isn't in it. */
export declare function oddsHistoryRows(file: OddsFile, name: string): OddsRows | undefined;
//# sourceMappingURL=odds-history-key.d.ts.map