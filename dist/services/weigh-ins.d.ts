export declare const WEIGH_INS_KEY = "weigh_ins_v1";
/** Look this long before the card's date (its midnight). */
export declare const WEIGH_INS_FROM_MS: number;
/** And stop this long after it. */
export declare const WEIGH_INS_UNTIL_MS: number;
/** Between tries while the article or any weight is missing. */
export declare const WEIGH_INS_RETRY_MS: number;
/** Between tries once every weight is in (late changes, a bout called off). */
export declare const WEIGH_INS_DONE_RETRY_MS: number;
export declare const WEIGH_INS_NEWS_URL = "https://www.ufc.com/news";
export interface WeighSide {
    name: string;
    lbs: number | null;
    star: boolean;
}
export interface WeighBout {
    a: WeighSide;
    b: WeighSide;
    cls: string | null;
    title: boolean;
    catchLbs: number | null;
}
export interface WeighFighter {
    name: string;
    opp: string;
    /** His official weight, null until he's on the scale. */
    lbs: number | null;
    /** The most he could weigh for this bout, when it's known. */
    limit: number | null;
    missed: boolean;
    /** Pounds over the limit, when it can be worked out. */
    over: number | null;
    /** The division as UFC.com names it ("Women's Strawweight"), or null. */
    cls: string | null;
    /** The footnote that names him, in UFC.com's words, trimmed. */
    note: string | null;
    /** The footnote says the bout is off. */
    off: boolean;
}
export interface WeighIns {
    v: 1;
    event: string;
    url: string;
    at: number;
    /** Every fighter on the article has a weight. */
    done: boolean;
    fighters: WeighFighter[];
    misses: number;
    sig: string;
}
/** The article as lines of text: one per heading, paragraph or list item. */
export declare function articleLines(html: string): string[];
/** The division's limit for the bout: +1 lb on a non-title bout; a catchweight's agreed number. */
export declare function boutLimit(cls: string | null, title: boolean, catchLbs: number | null): number | null;
/** One line, as a bout, or null when it isn't one. */
export declare function parseBoutLine(line: string): WeighBout | null;
/** The whole article: its bouts and each fighter's result. */
export declare function parseWeighIns(html: string): {
    bouts: WeighBout[];
    fighters: WeighFighter[];
    notes: string[];
};
/** The card's headliners from its name ("UFC Fight Night: Moicano vs. Nolan"). */
export declare function eventHeads(event: string): {
    card: string;
    heads: string[];
};
/** The addresses UFC.com has used for a card's weigh-in article, most likely first. */
export declare function weighInUrls(event: string): string[];
/** The weigh-in article for the card among the links on UFC.com's news page. */
export declare function findWeighInLink(newsHtml: string, event: string): string | null;
/** The read the analyzer keeps. */
export declare function buildWeighIns(event: string, url: string, fighters: WeighFighter[], now?: number): WeighIns;
/** Same card: the same headliners in the event names. */
export declare function sameCard(a: string, b: string): boolean;
/** His official result: by full name (spaces, accents and apostrophes don't
 *  count), then surname and first initial, then as his opponent's opponent. */
export declare function weighInFor(state: WeighIns | null | undefined, name: string, opp?: string | null): WeighFighter | null;
/** "148 lb, 2 lb over the featherweight limit of 146" for a tooltip. */
export declare function weighInText(f: WeighFighter): string;
//# sourceMappingURL=weigh-ins.d.ts.map