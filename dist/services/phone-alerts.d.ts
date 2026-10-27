import type { LwEvent } from './line-watch.js';
import type { FightNightState, FnLeg } from './fight-night.js';
export declare const PHONE_ALERTS_KEY = "phone_alerts_sent_v1";
export interface PushMsg {
    title: string;
    body: string;
    tag: string;
    url: string;
}
/** Line Watch alerts already handled for a card. The same stored record also keeps
 *  `slipCard` / `slips` for slipPushes; each writer keeps the other's half. */
export interface PhoneAlertsState {
    v: 1;
    card: string;
    lw: string[];
}
/** At most this many separate buzzes per pass; the rest fold into one. */
export declare const MAX_PUSHES = 4;
/** A Line Watch alert older than this isn't worth a buzz (the Worker's TTL matches). */
export declare const PUSH_MAX_AGE_MS: number;
export declare function phoneAlertsState(raw: unknown, card: string): PhoneAlertsState;
/** Every pending leg you hold on the tracker's card: straight bets and slip legs. */
export declare function pendingLegs(fn: FightNightState | null): FnLeg[];
/** Line Watch alerts worth a buzz, newest last. */
export declare function lineWatchPushes(events: LwEvent[], legs: FnLeg[], now?: number): Array<PushMsg & {
    id: string;
}>;
/**
 * Slips that cashed or busted since the last look. `prev` null = first look at this
 * card: everything already settled is recorded, nothing is sent.
 */
export declare function slipPushes(fn: FightNightState, prev: Record<string, string> | null): {
    msgs: PushMsg[];
    slips: Record<string, string>;
};
/** Caps a batch at MAX_PUSHES buzzes; the rest become one "+N more". */
export declare function capPushes(msgs: PushMsg[], moreUrl?: string): PushMsg[];
//# sourceMappingURL=phone-alerts.d.ts.map