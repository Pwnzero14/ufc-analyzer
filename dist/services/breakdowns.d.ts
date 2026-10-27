export declare const BD_LINKS_KEY = "breakdown_links_v1";
export declare const BD_STATUS_KEY = "breakdown_status_v1";
export declare const BD_NOTES_KEY = "breakdown_notes_v1";
/** Where Claude writes the notes, inside the project (= extension) folder. */
export declare const BD_NOTES_FILE = "breakdowns/notes.json";
/** chrome.downloads paths, relative to Downloads (the project lives in Downloads/ufc_project_v2). */
export declare const BD_DOWNLOAD_DIR = "ufc_project_v2/breakdowns";
/** A failed capture is tried again after this long, at most BD_MAX_TRIES times in all. */
export declare const BD_RETRY_MS: number;
export declare const BD_MAX_TRIES = 3;
/** Cards of notes kept (newest first). */
export declare const BD_KEEP_CARDS = 12;
export interface BdCard {
    event: string;
    date: string;
    key: string;
    bouts: Array<{
        f1: string;
        f2: string;
        rounds: number;
    }>;
}
/** The upcoming card as the breakdowns file it: the same key the fight night tracker uses. */
export declare function bdCardOf(raw: unknown): BdCard | null;
export type BdStat = 'fp' | 'ss' | 'ss_r1' | 'td' | 'ft' | 'ctrl' | 'kd';
export declare const BD_STATS: BdStat[];
export declare const BD_STAT_LABEL: Record<BdStat, string>;
export interface BdLink {
    id: string;
    url: string;
    at: number;
    by: 'laptop' | 'phone' | 'notes';
    event?: string;
}
/** cardKey → videoId → link */
export type BdLinks = Record<string, Record<string, BdLink>>;
export interface BdStatus {
    state: 'saved' | 'failed' | 'working';
    at: number;
    tries: number;
    title?: string;
    channel?: string;
    published?: string;
    secs?: number;
    chars?: number;
    captions?: string;
    file?: string;
    err?: string;
}
export type BdStatuses = Record<string, BdStatus>;
export interface BdSource {
    id: string;
    name: string;
    title?: string;
    video?: string;
    published?: string;
    mins?: number;
}
export interface BdPick {
    src: string;
    pick: string | null;
    method?: string;
    conf?: 'low' | 'lean' | 'solid';
    note?: string;
}
export interface BdSignal {
    /** null: the fight's own stat (fight time). */
    fighter: string | null;
    stat: BdStat;
    dir: 'over' | 'under' | 'split';
    /** Sources behind this direction, of the sources that covered the fight. */
    n: number;
    of: number;
    why?: string;
}
export interface BdFight {
    f1: string;
    f2: string;
    status?: 'on' | 'off';
    /** The winner every covering source picked, or null when they split. */
    consensus?: string | null;
    agree?: number;
    of?: number;
    picks: BdPick[];
    read?: string;
    signals: BdSignal[];
    line?: string;
}
export interface BdNotes {
    v: 1;
    card: {
        event: string;
        date?: string;
        key: string;
    };
    /** When the notes were written (ISO). A new value replaces the card's notes. */
    at: string;
    by?: string;
    sources: BdSource[];
    fights: BdFight[];
}
export type BdNotesStore = Record<string, BdNotes & {
    importedAt?: number;
}>;
/** The 11-character video id in any YouTube link (watch, youtu.be, live, shorts, embed), or a bare id. */
export declare function youtubeId(input: string): string | null;
export declare const bdWatchUrl: (id: string) => string;
/** The card's links, newest first. */
export declare function bdLinksFor(raw: unknown, cardKey: string): BdLink[];
/** Adds a link to the card (a no-op when it's already there). */
export declare function bdAddLink(raw: unknown, cardKey: string, link: BdLink): BdLinks;
export declare function bdRemoveLink(raw: unknown, cardKey: string, id: string): BdLinks;
/** Links still waiting for a transcript: never tried, or failed a while ago with tries left. */
export declare function bdPending(links: unknown, status: unknown, now: number, cards?: string[]): Array<{
    card: string;
    link: BdLink;
}>;
/** True for a notes file in the shape the skill writes. */
export declare function isBdNotes(v: unknown): v is BdNotes;
/** Problems in a notes file, in plain words (empty when it's fine). For the skill's check script. */
export declare function bdNotesProblems(v: unknown): string[];
/** Keeps the new notes for their card (newest BD_KEEP_CARDS cards). `changed` false when they're already in. */
export declare function bdMergeNotes(stored: unknown, doc: BdNotes, now?: number): {
    notes: BdNotesStore;
    changed: boolean;
};
/** The notes' sources joined to the card's links (by 'notes'), so the window lists them. Null when nothing's new. */
export declare function bdSourceLinks(raw: unknown, doc: BdNotes, now: number): BdLinks | null;
/** The notes' fight for a fighter on the card. */
export declare function bdFightFor(doc: BdNotes | null | undefined, name: string): BdFight | null;
/** A fighter's signals in his fight, then the fight's own (fight time). */
export declare function bdSignalsFor(doc: BdNotes | null | undefined, name: string): BdSignal[];
export interface BdVerdict {
    tone: 'agree' | 'against' | 'split';
    n: number;
    of: number;
    why?: string;
    signal: BdSignal;
}
/**
 * What the breakdowns say about one pick: the fighter's signal on that stat (the
 * fight's for fight time), against the pick's side. Null when they say nothing.
 */
export declare function bdPickVerdict(doc: BdNotes | null | undefined, name: string, stat: string, dir: 'over' | 'under'): BdVerdict | null;
export declare function bdClock(secs: number): string;
/** YouTube's json3 caption events → timestamped paragraphs of about `size` characters. */
export declare function bdParagraphs(events: Array<{
    tStartMs?: number;
    segs?: Array<{
        utf8?: string;
    }>;
}>, size?: number): string;
export interface BdMeta {
    title?: string;
    channel?: string;
    published?: string;
    secs?: number;
    captions?: string;
}
/** The saved transcript file: a short header Claude reads first, then the text. */
export declare function bdTranscriptFile(id: string, meta: BdMeta, card: {
    event: string;
    date?: string;
    key: string;
} | null, body: string, savedAt: number): string;
//# sourceMappingURL=breakdowns.d.ts.map