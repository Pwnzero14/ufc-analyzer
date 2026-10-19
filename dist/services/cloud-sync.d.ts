interface PhoneOp {
    ev: string;
    id: string;
    arr?: boolean;
    del?: boolean;
    set?: Record<string, unknown>;
    unset?: string[];
}
export declare function applyPhoneOps(all: unknown, ops: PhoneOp[]): Record<string, unknown>;
export declare function initCloudSync(): void;
export {};
//# sourceMappingURL=cloud-sync.d.ts.map