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
export interface BrainFeed {
    v: 1;
    sig: string;
    at?: number;
    fighters: Record<string, BrainFighter>;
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
//# sourceMappingURL=brain-feed.d.ts.map