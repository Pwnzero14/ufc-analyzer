export declare const CARD_TITLE_HISTORY_KEY = "card_title_history_v1";
type Card = {
    event?: string;
    date?: string;
    url?: string;
    fighters?: Array<{
        f1: string;
        f2: string;
        scheduledRounds?: number;
    }>;
};
export type CardTitle = {
    day: string;
    title: string;
    former: string[];
    eventId?: string;
};
type Title = CardTitle;
type History = Record<string, Title>;
export declare const matchesCardIdentity: (card: CardTitle, url: string, date: string) => boolean;
export declare const officialCardIdentity: (url: string, date: string) => {
    id: string;
    day: string;
} | null;
/** Only the same UFCStats event ID on the same calendar day can establish an alias. */
export declare function rememberCardTitle(raw: unknown, card: Card, previous?: Card): History | null;
type ResultRow = {
    event?: string;
    date: string;
    fighter: string;
    opponent?: string | null;
    propType: string;
    result?: unknown;
};
/** Result joins across renamed cards must match both sides of the original bout. */
export declare function revisedBoutResults<T extends ResultRow>(rows: T[], findTitle: ReturnType<typeof cardTitleLookup>, nameKey: (name: string) => string, now: number): (card: CardTitle, fighter: string, opponent: string, stat: string) => T | undefined;
/** An archive capture or bet timestamp is necessary: a future rematch can reuse a headline. */
export declare function cardTitleLookup(raw: unknown): (event: string, at: number) => Title | undefined;
export {};
//# sourceMappingURL=card-title-history.d.ts.map