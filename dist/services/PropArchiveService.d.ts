import type { PropArchiveRecord, PropType } from '../types/index.js';
/** Exported so bulk repairs key rows the same way updateResult matches them. */
export declare function normalizePropType(propType: unknown): PropType;
export interface ArchiveResultUpdate {
    fighter: string;
    event: string;
    propType: PropType;
    result: number;
    options?: {
        date?: string;
        opponent?: string | null;
    };
}
export declare class PropArchiveService {
    private static readonly RESULT_MATCH_WINDOW_MS;
    private static chromeGet;
    private static chromeSet;
    private static getAllRecords;
    private static setAllRecords;
    private static _writeChain;
    static runExclusive<T>(fn: () => Promise<T>): Promise<T>;
    /** Atomically read-modify-write the whole archive under the write lock. */
    static mutate(fn: (rows: PropArchiveRecord[]) => PropArchiveRecord[] | Promise<PropArchiveRecord[]>): Promise<void>;
    static addProp(record: PropArchiveRecord): Promise<void>;
    static addProps(records: PropArchiveRecord[]): Promise<void>;
    /** addProps' merge on rows already read: the rows to save, or null when nothing changed. */
    private static mergeProps;
    static updateResult(fighter: string, event: string, propType: PropType, result: number, options?: {
        date?: string;
        opponent?: string | null;
    }): Promise<boolean>;
    static updateResults(updates: ArchiveResultUpdate[]): Promise<number>;
    private static resultQueries;
    /** updateResults' matching on rows already read. Changes them in place; returns how many results changed. */
    private static applyResultQueries;
    private static readonly ARCHIVE_BATCH_MS;
    private static _fighterBatch;
    private static _fighterFlush;
    static archiveFighter(updates: ArchiveResultUpdate[], records: PropArchiveRecord[]): Promise<void>;
    private static resultQuery;
    /** Picks the rows one result belongs to among that fighter's rows of that stat, and writes it on them. */
    private static applyResult;
    static getFighterHistory(fighter: string): Promise<PropArchiveRecord[]>;
    static getPlatformHistory(fighter: string, platform: string, propType?: PropType): Promise<PropArchiveRecord[]>;
    static fighterHasFantasyLineHistory(fighter: string): Promise<boolean>;
    static fighterHasPerformanceHistory(fighter: string): Promise<boolean>;
    static backfillUnresolvedFromKnownOutcomes(options?: {
        eventIncludes?: string;
        maxScore?: number;
        minHoursBetweenRuns?: number;
    }): Promise<{
        changed: number;
        unresolvedBefore: number;
        unresolvedAfter: number;
    }>;
}
//# sourceMappingURL=PropArchiveService.d.ts.map