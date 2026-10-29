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
/** Caps a batch at MAX_PUSHES buzzes; the newest stay, the older rest become one "+N more". */
export declare function capPushes(msgs: PushMsg[], moreUrl?: string): PushMsg[];
/** The phone's alert choices, set in its alerts sheet and synced back. */
export declare const PHONE_ALERT_PREFS_KEY = "phone_alert_prefs_v1";
export interface PhoneAlertPrefs {
    live?: boolean;
}
export declare const liveAlertsOn: (raw: unknown) => boolean;
/** The fight night half of PHONE_ALERTS_KEY (Line Watch's half is PhoneAlertsState). */
export interface FnAlertMark {
    slipCard?: string;
    slips?: Record<string, string> | null;
    fnCard?: string;
    fn?: string[];
}
type LegLike = Pick<FnLeg, 'fighter' | 'label' | 'dir' | 'line' | 'stat'>;
/** "Moicano TD OVER 1.5", "Moicano YES KO + RND R1 or R2". `full` keeps the whole name. */
export declare function legText(l: LegLike, full?: boolean): string;
/** Walkout estimate this close counts as up next for the night's first fight you hold. */
export declare const UP_NEXT_LEAD_MS: number;
/**
 * Everything fight night has to say since the last look, oldest first: fights
 * that ended, slips that cashed or busted, slips down to one leg, legs called on
 * the count, the fight up next. `mark` is the stored PHONE_ALERTS_KEY record;
 * `changed` says whether its fight night half needs writing back.
 */
export declare function fightNightAlerts(fn: FightNightState, mark: FnAlertMark | null | undefined, opts?: {
    live?: boolean;
    now?: number;
}): {
    msgs: PushMsg[];
    mark: Required<FnAlertMark>;
    changed: boolean;
};
export {};
//# sourceMappingURL=phone-alerts.d.ts.map