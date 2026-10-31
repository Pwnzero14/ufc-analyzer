export declare const SCOUT_INBOX_KEY = "scouting_inbox_v1";
export declare const SCOUT_INBOX_FILE = "breakdowns/scouting-inbox.json";
export declare const SCOUT_DONE_FILE = "breakdowns/scouting-done.json";
export interface InboxFile {
    name: string;
    size: number;
    mtime: number;
}
export interface DoneFile {
    name: string;
    mtime?: number;
}
export interface ScoutInbox {
    dir: string;
    files: InboxFile[];
    fresh: InboxFile[];
    doneCard?: string | null;
    doneAt?: string | null;
    at: number;
}
/** Reports not yet read: not in the done list, or replaced since (a newer file of the same name). */
export declare function inboxFresh(files: InboxFile[], done: DoneFile[]): InboxFile[];
/** The two files, as the background reads them, into the stored inbox (null when there's no inbox file). */
export declare function buildInbox(inbox: unknown, done: unknown, now?: number): ScoutInbox | null;
/** A signature that ignores `at`, so storage is only written when something changed. */
export declare const inboxSig: (x: ScoutInbox | null) => string;
//# sourceMappingURL=scouting-inbox.d.ts.map