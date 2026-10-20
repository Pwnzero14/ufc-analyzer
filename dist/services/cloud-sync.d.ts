interface PhoneOp {
    ev: string;
    id: string;
    arr?: boolean;
    del?: boolean;
    set?: Record<string, unknown>;
    unset?: string[];
    whole?: boolean;
    value?: unknown;
    msg?: {
        type?: string;
    } & Record<string, unknown>;
}
/** 556d: background.ts runs the actions the phone queued ('__msg' entries). */
export declare function onPhoneMessage(fn: (msg: {
    type?: string;
} & Record<string, unknown>) => Promise<void>): void;
export declare function applyPhoneOps(all: unknown, ops: PhoneOp[]): Record<string, unknown>;
/** 556h: the fight night tracker's summary for the phone (one small KV value). */
export declare function pushLive(state: {
    at: number;
}): Promise<void>;
export declare function initCloudSync(): void;
export {};
//# sourceMappingURL=cloud-sync.d.ts.map