/** Share one read-only snapshot and discard it on the next storage change. */
export declare function createSharedArchiveRead<T>(read: () => Promise<T>): {
    get: () => Promise<T>;
    invalidate: () => void;
};
//# sourceMappingURL=shared-archive-read.d.ts.map