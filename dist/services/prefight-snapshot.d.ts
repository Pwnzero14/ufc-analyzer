import type { CardStart } from './card-start.js';
export declare const PREFIGHT_RECEIPTS_KEY = "prefight_snapshot_local_receipts_v1";
export declare const PREFIGHT_KEYS: string[];
type Raw = Record<string, unknown>;
type Bout = {
    f1: string;
    f2: string;
    scheduledRounds?: number;
    roundsBy?: 'title' | 'override';
    weightClass?: string;
};
export type SnapshotCard = {
    event: string;
    date: string;
    fighters: Bout[];
};
type Stage = 'early' | 'final';
export type DkFinishRow = {
    ko: Array<number | null>;
    sub: Array<number | null>;
};
export type DkFinishCapture = {
    capturedAt: number;
    markets: Array<{
        fighters: Record<string, DkFinishRow>;
        dist: number | null;
    }>;
};
type Target = {
    card: SnapshotCard;
    day: string;
    firstBell: CardStart;
    stage: Stage;
    file: string;
};
type Receipt = {
    id: number;
    at: number;
};
export declare function prefightTarget(raw: Raw, fetchedCard: SnapshotCard, now: number, runStartedAt?: number): Target | null;
export declare function prefightHistoryKeys(card: SnapshotCard, keys: string[]): string[];
export declare function buildPrefightSnapshot(target: Target, raw: Raw, histories: Raw, dk: DkFinishCapture | null, runStartedAt: number, now: number): {
    schema: string;
    event: string;
    cardDate: string;
    stage: Stage;
    capturedAt: string;
    firstPrelim: {
        at: string;
        source: import("./card-start.js").StartSource;
    };
    sources: {
        books: Record<string, {
            capturedAt: string;
            refreshedThisPass: boolean;
        }>;
        draftKingsRoundAndMethod: {
            capturedAt: string;
        } | null;
    };
    benchmark: {
        historyBefore: string;
        inputOnly: boolean;
    };
    coverage: {
        bouts: number;
        sameBookSS: number;
        draftKings: number;
        benchmarkHistory: number;
    };
    bouts: {
        fighters: string[];
        scheduledRounds: number | null;
        roundsSource: string | null;
        weightClass: string | null;
        ssPairs: {
            book: string;
            lines: number[];
        }[];
        fightTimeLines: {
            book: string;
            lines: Array<number | null>;
        }[];
        fighterHistory: ({
            fetchedAt: string | null;
            partial: boolean;
            fights: {
                oppStats: Record<string, number | null> | null;
                date: string;
                event: string;
                opponent: string;
                result: string;
                method: string;
                round: number | null;
                scheduledRounds: number | null;
                timeSecs: number | null;
            }[];
        } | null)[];
        missing: string[];
        benchmarkSSBook: string | null;
        draftKings: {
            complete: boolean;
            goesTheDistance: number | null;
            fighters: {
                ko: (number | null)[];
                sub: (number | null)[];
            }[] | null;
        } | null;
    }[];
} | null;
type Snapshot = NonNullable<ReturnType<typeof buildPrefightSnapshot>>;
/** Serialize the two saves; re-read the card and clock after looking up cache keys. */
export declare function makePrefightSaver(options: {
    read: (keys: string[]) => Promise<Raw>;
    keys: () => Promise<string[]>;
    priorDownload: (id: number) => Promise<boolean>;
    download: (file: string, snapshot: Snapshot) => Promise<number>;
    remember: (receipts: Record<string, Receipt>) => Promise<void>;
    clock?: () => number;
}): (fetchedCard: SnapshotCard, dk: DkFinishCapture | null, runStartedAt: number) => Promise<{
    schema: string;
    event: string;
    cardDate: string;
    stage: Stage;
    capturedAt: string;
    firstPrelim: {
        at: string;
        source: import("./card-start.js").StartSource;
    };
    sources: {
        books: Record<string, {
            capturedAt: string;
            refreshedThisPass: boolean;
        }>;
        draftKingsRoundAndMethod: {
            capturedAt: string;
        } | null;
    };
    benchmark: {
        historyBefore: string;
        inputOnly: boolean;
    };
    coverage: {
        bouts: number;
        sameBookSS: number;
        draftKings: number;
        benchmarkHistory: number;
    };
    bouts: {
        fighters: string[];
        scheduledRounds: number | null;
        roundsSource: string | null;
        weightClass: string | null;
        ssPairs: {
            book: string;
            lines: number[];
        }[];
        fightTimeLines: {
            book: string;
            lines: Array<number | null>;
        }[];
        fighterHistory: ({
            fetchedAt: string | null;
            partial: boolean;
            fights: {
                oppStats: Record<string, number | null> | null;
                date: string;
                event: string;
                opponent: string;
                result: string;
                method: string;
                round: number | null;
                scheduledRounds: number | null;
                timeSecs: number | null;
            }[];
        } | null)[];
        missing: string[];
        benchmarkSSBook: string | null;
        draftKings: {
            complete: boolean;
            goesTheDistance: number | null;
            fighters: {
                ko: (number | null)[];
                sub: (number | null)[];
            }[] | null;
        } | null;
    }[];
} | null>;
export {};
//# sourceMappingURL=prefight-snapshot.d.ts.map