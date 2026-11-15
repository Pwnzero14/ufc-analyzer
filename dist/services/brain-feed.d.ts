export declare const BRAIN_KEY = "brain_app_v1";
/** Inside the extension (= project) folder. */
export declare const BRAIN_FILE = "ufc-brain/app.json";
export interface BrainNote {
    src: string;
    text: string;
}
export interface BrainFighter {
    arc?: string;
    arcDate?: string;
    arcNote?: string;
    /** Markdown: a bold first line, then bullets. */
    scouting?: string;
    notes?: BrainNote[];
    tags?: string[];
}
/** 680: a card note in the brain's Cards/: its card's date and the day it was graded (null until then). */
export interface BrainCard {
    name: string;
    date: string;
    graded: string | null;
}
export interface BrainFeed {
    v: 1;
    sig: string;
    at?: number;
    fighters: Record<string, BrainFighter>;
    cards?: BrainCard[];
}
export declare function isBrainFeed(v: unknown): v is BrainFeed;
/** A fighter's entry, by the app's name matcher (the brain spells names the encyclopedia's way). */
export declare function brainFor(feed: BrainFeed | null | undefined, name: string, same: (a: string, b: string) => boolean): {
    name: string;
    e: BrainFighter;
} | null;
/** The scouting's bullets as [label, text] pairs (label empty when a bullet has none). */
export declare function brainBullets(md: string | undefined): {
    head: string;
    items: Array<[string, string]>;
};
/** The arc's tone for the chip colour. */
export declare function brainArcTone(arc: string | undefined): 'up' | 'down' | 'flat' | 'none';
/** The brain's note for the card fought on `day` (YYYY-MM-DD), a day either way. */
export declare function brainCardFor(feed: BrainFeed | null | undefined, day: string): BrainCard | null;
export interface GradeChip {
    state: 'graded' | 'todo' | 'waiting';
    text: string;
    tip: string;
}
/** What the chip says about the last finished card, or null to hide it: no brain
 *  feed with card notes on this device, no finished card in the last 8 days, or a
 *  card graded more than 3 days ago. `recap` is card_recap_v1 when it is this card's. */
export declare function gradeChipFor(feed: BrainFeed | null | undefined, card: {
    event: string;
    day: string;
    ts: number;
} | null, recap: {
    at?: number;
    settled?: number;
    fighters?: number;
    file?: string;
} | null, now?: number): GradeChip | null;
//# sourceMappingURL=brain-feed.d.ts.map