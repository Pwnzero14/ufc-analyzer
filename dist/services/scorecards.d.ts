import type { ScorecardRead } from './scorecard-reader.js';
export declare const SCORECARDS_KEY = "scorecards_v1";
export declare const SCORECARDS_LIST_URL = "https://www.ufc.com/scorecards";
/** Retry a card no sooner than this, and give up this long after it. */
export declare const SCORECARDS_RETRY_MS: number;
export declare const SCORECARDS_GIVE_UP_MS: number;
/** 583: within this long of the card's date (its whole night, in any time
 *  zone), each live settle tick reads again, at most this often. */
export declare const SCORECARDS_CARD_NIGHT_MS: number;
export declare const SCORECARDS_LIVE_RETRY_MS: number;
type Row = {
    fighter?: string;
    opponent?: string;
    event?: string;
    date?: string;
    propType?: string;
    result?: unknown;
};
/** A fight with a round spread leg waiting on the judges. */
export interface SpreadFight {
    fighter: string;
    opponent: string;
    event: string;
    date: string;
    /** 1 won, 0 lost, 0.5 draw or no contest; null when settle hasn't said. */
    won: number | null;
    decision: boolean;
    rounds: number[];
    /** 731: a POINT DEDUCTED leg on this fight waits for its PTD row. */
    ptded?: boolean;
}
export interface ScorecardTry {
    at: number;
    tries: number;
    article?: string;
    /** What the last try found, one line per fight or problem. */
    notes: string[];
}
export type ScorecardsState = Record<string, ScorecardTry>;
/** Fights with a pending RND SPREAD leg whose round went to the judges and has
 *  no RSD row yet, grouped by the archive's event name. Legs settle hasn't
 *  reached (no RND row) wait for it; a round that never started or ended in a
 *  finish grades without scorecards. */
export declare function spreadFights(placed: unknown, parlays: unknown, archive: Row[], now?: number): Map<string, SpreadFight[]>;
/** The card's Official Scorecards article on ufc.com's scorecards list: the
 *  link that names the main event's two fighters (or the card's number and
 *  one of them). */
export declare function findArticle(listHtml: string, event: string): string | null;
export interface ArticleImage {
    url: string;
    /** "<red>-vs-<blue>" from the file name, as name words; null when the name isn't that. */
    red: string[] | null;
    blue: string[] | null;
    /** The text line just above the image ("X defeated Y by ..."). */
    heading: string;
}
/** The scorecard images in an article, in order, each with the line above it. */
export declare function articleImages(html: string): ArticleImage[];
/** The image for a fight, and whether the fighter is the red corner (null when
 *  only the line above it named the fight, so the corners aren't known). */
export declare function imageFor(images: ArticleImage[], f: SpreadFight): {
    image: ArticleImage;
    fighterRed: boolean | null;
} | null;
/** 862: the card's ufc.com event page, as the scorecards article links it. */
export declare function eventLink(articleHtml: string): string | null;
/** 862: each bout's corners from the ufc.com event page (red listed first). From
 *  11-21 the scorecard images are named "<winner>-def-<loser>", not
 *  "<red>-vs-<blue>", so a finish's corners come from here. */
export declare function eventCorners(eventHtml: string): Array<{
    red: string[];
    blue: string[];
}>;
/** 862: whether the fighter is the red corner, from the event page's bouts. */
export declare function cornerFromEvent(corners: Array<{
    red: string[];
    blue: string[];
}>, f: SpreadFight): boolean | null;
export interface SpreadRow {
    fighter: string;
    opponent: string;
    event: string;
    date: string;
    propType: string;
    result: number;
}
/** RSD rows for one fight from its scorecard, both fighters, every round all
 *  three judges scored. Returns why not when it can't. */
/** 731: whether the referee took a point, from the cards' Point Deduct. columns
 *  (a judge crosses out the round score, writes the new one and marks the point
 *  there). 1 when any judge's card has one, 0 when all three cards read with
 *  every scored round's deduction cells empty, null when that can't be told. */
export declare function deductionFromCard(read: ScorecardRead): number | null;
export declare function rowsFromCard(f: SpreadFight, read: ScorecardRead, fighterRed: boolean | null): {
    rows: SpreadRow[];
    note: string;
};
/** The image's pixels at SCORECARD_WIDTH, on white (a transparent PNG would
 *  otherwise read as black). */
export declare function scorecardPixels(url: string): Promise<{
    px: Uint8ClampedArray;
    w: number;
    h: number;
}>;
export interface ScorecardDeps {
    text: (url: string) => Promise<string>;
    pixels: (url: string) => Promise<{
        px: ArrayLike<number>;
        w: number;
        h: number;
    }>;
}
/** 581: the article addresses ufc.com has used for a card's scorecards
 *  ("/news/official-judges-scorecards-ufc-323-dvalishvili-vs-yan-2"), tried in
 *  order when the scorecards list doesn't load or doesn't link the card. */
export declare function guessArticles(event: string): string[];
/** One card: find its article, read the waiting fights' images, return the rows. */
export declare function readCardScorecards(event: string, fights: SpreadFight[], deps: ScorecardDeps): Promise<{
    rows: SpreadRow[];
    notes: string[];
    article: string | null;
}>;
export {};
//# sourceMappingURL=scorecards.d.ts.map