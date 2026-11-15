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
/** `again` (GLOW-UP 618): when he last asked for another try (RETRY, or adding the link again). */
export interface BdLink {
    id: string;
    url: string;
    at: number;
    by: 'laptop' | 'phone' | 'notes';
    event?: string;
    again?: number;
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
/**
 * GLOW-UP 629 · a scouting read (FightingStats matchup reports, kept in the
 * private brain) on one prop. Unlike the analysts' signals these DO move the
 * model: services/scout.ts nudges the matching lean's confidence.
 */
export interface BdScout {
    /** null: the fight's own stat (fight time). */
    fighter: string | null;
    stat: BdStat;
    dir: 'over' | 'under';
    why?: string;
}
export interface BdScoutSource {
    id: string;
    name: string;
    asOf?: string;
}
export interface BdFight {
    f1: string;
    f2: string;
    /** 629: scouting reads on this fight's props (see BdScout). */
    scout?: BdScout[];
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
    /** 629: where the fights' scout reads come from. */
    scoutSource?: BdScoutSource;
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
/** When he last asked for this link to be read: added, or asked again (618). */
export declare const bdAskedAt: (link: BdLink) => number;
/** 618: a link he asked for again after its last try starts over with a full set of tries. */
export declare function bdAskedAgain(link: BdLink, st: BdStatus | undefined): boolean;
/** 618: asks for another try at a link that's already on the card (RETRY on the phone, or pasting it again). */
export declare function bdAskAgain(raw: unknown, cardKey: string, id: string, now: number): BdLinks | null;
/** Links still waiting for a transcript: never tried, asked for again since the last try (618), or failed a while ago with tries left. */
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
/**
 * 629: the scout read on a fighter's stat (FT: his fight's), or null. Malformed
 * entries are skipped rather than trusted, since this one moves a lean.
 */
export declare function bdScoutFor(doc: BdNotes | null | undefined, name: string, stat: string): BdScout | null;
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
/**
 * GLOW-UP 617: two or more breakdowns lean this pick's way and none the other
 * (a breakdown lean, as in 616). Null otherwise. Display and filtering only.
 */
export declare function bdBacks(doc: BdNotes | null | undefined, name: string, stat: string, dir: 'over' | 'under'): BdVerdict | null;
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
export declare const BD_LEANS_KEY = "breakdown_leans_v1";
export declare const BD_LEAN_MIN = 2;
export interface BdLean {
    /** fighter|stat (fight time: f1|f2|ft), stable across rebuilds of the notes. */
    id: string;
    f1: string;
    f2: string;
    /** The fighter the lean is on; null for fight time. */
    fighter: string | null;
    /** A stat, or 'ml' for the winner. */
    stat: BdStat | 'ml';
    dir: 'over' | 'under';
    n: number;
    of: number;
    why?: string;
    /** The line it's graded at (null for the winner) and where it came from. */
    line: number | null;
    book: string | null;
    /** The winner's moneyline when locked. */
    odds?: number | null;
    /** The model's read of the same prop when locked (the newest lean snapshot). */
    model?: {
        lean: 'over' | 'under';
        conf: number;
    } | null;
    result?: 'hit' | 'miss' | 'void';
    actual?: number | null;
    /** 674: what it read before the archive was corrected (set on a re-grade). */
    regradedFrom?: {
        result: 'hit' | 'miss' | 'void';
        actual: number | null;
    };
}
export interface BdLeanCard {
    v: 1;
    card: {
        event: string;
        date?: string;
        key: string;
    };
    /** Set when the line refresh stopped: from then on nothing changes but the results. */
    lockedAt: number | null;
    leans: BdLean[];
}
export type BdLeanStore = Record<string, BdLeanCard>;
/** The leans in a card's notes, without lines yet. */
export declare function bdConsensusLeans(doc: BdNotes | null | undefined): BdLean[];
/** The model's read of a fighter's stat in the card's newest lean snapshot. */
export declare function bdModelRead(aiSnapshots: unknown, cardKey: string, keyOf: (event: string) => string, fighter: string, stat: string): {
    lean: 'over' | 'under';
    conf: number;
} | null;
/** The card's leans with the line each would be graded at now (and, when locking, the model's read and the price). */
export declare function bdLeansWithLines(doc: BdNotes | null | undefined, raw: Record<string, unknown>, opts?: {
    keyOf?: (event: string) => string;
    withModel?: boolean;
}): BdLean[];
/** Attaches to each lean the line it would be graded at now (and, when locking, the model's read and the price). */
export declare function bdAttachLines(doc: BdNotes | null | undefined, leans: BdLean[], raw: Record<string, unknown>, opts?: {
    keyOf?: (event: string) => string;
    withModel?: boolean;
}): BdLean[];
/** Locks a card's leans (once). Returns the next store, or null when nothing changed. */
export declare function bdLockLeans(store: unknown, doc: BdNotes, leans: BdLean[], now: number): BdLeanStore | null;
export declare const BD_REGRADE_MS: number;
/** What a store needs: 'open' (leans still waiting on a result), 'regrade' (a card inside its re-grade window), or null. */
export declare function bdGradeNeed(store: unknown, now?: number): 'open' | 'regrade' | null;
/** Grades the locked leans from the archive (settled rows of the card), and re-grades a
 *  card's graded leans while it is inside BD_REGRADE_MS. Null when nothing changed. */
export declare function bdGradeLeans(store: unknown, archive: unknown, keyOf: (event: string) => string, now?: number): BdLeanStore | null;
export interface BdRecord {
    hits: number;
    misses: number;
    cards: number;
    byStat: Record<string, [number, number]>;
    modelAgree: [number, number];
    modelAgainst: [number, number];
    unanimous: [number, number];
}
/** The graded leans' record across cards. */
export declare function bdLeanRecord(store: unknown): BdRecord;
export declare const SC_LEANS_KEY = "scout_leans_v1";
/** Points a scout read moves the model (config SCOUT_AGREE_CONF / SCOUT_AGAINST_CONF). */
export declare const SC_DELTA: {
    readonly agree: 4;
    readonly against: 5;
};
/** The card's scout reads as leans (one source each), without lines yet. */
export declare function scoutLeansOf(doc: BdNotes | null | undefined): BdLean[];
export declare function scoutLeansWithLines(doc: BdNotes | null | undefined, raw: Record<string, unknown>, opts?: {
    keyOf?: (event: string) => string;
    withModel?: boolean;
}): BdLean[];
/** What a read did to the model's lean on that prop: backed it (+4), went against it (−5), or met no lean. */
export declare function scoutEffect(l: BdLean): 'agree' | 'against' | 'none';
/** The model's confidence on that prop with the read and (by taking the nudge back out) without it. */
export declare function scoutConfPair(l: BdLean): {
    with: number;
    without: number;
} | null;
export interface ScRecord {
    hits: number;
    misses: number;
    cards: number;
    byStat: Record<string, [number, number]>;
    /** The read backed the model's side (+4): the shared side's record. */
    agree: [number, number];
    /** The read went against the model (−5): the read's side's record (the model's side is the mirror). */
    against: [number, number];
    /** No model lean on that prop: the read's own record. */
    none: [number, number];
}
export declare function scoutRecord(store: unknown): ScRecord;
//# sourceMappingURL=breakdowns.d.ts.map