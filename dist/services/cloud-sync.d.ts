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
/** 729: a fight just graded on card night: push the full snapshot now (its ledgers
 *  and slips) instead of at the next 15-minute push, at most every LIVE_PUSH_GAP_MIN. */
export declare function requestPhonePush(why: string): Promise<void>;
/** 556h: the fight night tracker's summary for the phone (one small KV value). */
export declare function pushLive(state: {
    at: number;
}, force?: boolean): Promise<void>;
/** GLOW-UP 616: breakdown notes, transcript status and leans straight to the phone
 *  (the Worker keeps the latest), so they don't wait for the next full snapshot. */
export declare function pushBreakdowns(payload: {
    v: 1;
    at: number;
} & Record<string, unknown>): Promise<boolean>;
/**
 * GLOW-UP 612: hands notifications to the Worker, which sends them to every phone
 * that turned alerts on (web/push.js). True when the Worker took them (a phone
 * with alerts off is still a success: there was nobody to send to).
 */
export declare function sendPhoneAlerts(messages: Array<{
    title: string;
    body: string;
    tag: string;
    url: string;
}>): Promise<boolean>;
export interface LineArchiveCopyStatus {
    at?: number;
    result?: string;
    bytes?: number;
    cards?: number;
    points?: number;
    nextAt?: number;
    on: boolean;
}
export declare function lineArchiveCopyStatus(): Promise<LineArchiveCopyStatus>;
/** Uploads the line archive now when `force`, else only when the last good copy is a week old. */
export declare function copyLineArchive(force?: boolean): Promise<LineArchiveCopyStatus>;
export declare function initCloudSync(): void;
export {};
//# sourceMappingURL=cloud-sync.d.ts.map