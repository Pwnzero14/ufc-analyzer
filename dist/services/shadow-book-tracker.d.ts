type CardShape = {
    event: string;
    date: string;
    fighters: Array<{
        f1: string;
        f2: string;
        scheduledRounds?: number;
    }>;
};
type ShadowChange = Record<string, chrome.storage.StorageChange>;
export declare function isShadowSsChange(changes: ShadowChange): boolean;
/** Consume only existing storage writes. The queue orders captures, clears, and forecast locks. */
export declare function createShadowSsWatcher<Card extends CardShape>(stopAt: (card: Card) => Promise<number>, clock?: () => number, storage?: Pick<chrome.storage.StorageArea, 'get' | 'set'>): ((changes?: ShadowChange) => Promise<void>) & {
    recordEngine(reads: unknown[]): Promise<number>;
};
export {};
//# sourceMappingURL=shadow-book-tracker.d.ts.map