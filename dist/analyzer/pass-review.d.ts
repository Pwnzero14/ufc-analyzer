export type PassGroup = 'review' | 'wait' | 'skip';
export type PassSide = 'over' | 'under';
type PassReason = 'side-blocked' | 'model-split' | 'no-line' | 'thin-history' | 'no-read' | 'no-edge';
type Read = {
    side: PassSide | null;
    line?: number;
    removedSide?: PassSide;
    blockedSide?: PassSide;
    noLeanRecorded: boolean;
};
type Evidence = {
    offer: {
        line: number;
        canTake: Record<PassSide, boolean>;
    } | null;
    read: Read | null;
    measured: number;
};
export type Pass = {
    group: PassGroup;
    reason: PassReason;
    side?: PassSide;
};
/** Display-only triage. A read never carries over to another book's number. */
export declare function classifyPass({ offer, read, measured }: Evidence): Pass | null;
export {};
//# sourceMappingURL=pass-review.d.ts.map