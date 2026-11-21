export declare const CARD_WEEK_KEY = "card_week_v1";
export declare const CARD_WEEK_AUTOPILOT_KEY = "card_week_autopilot_v1";
export declare const CARD_WEEK_AUTO_KEY = "card_week_auto_v1";
export declare const CARD_WEEK_STEP_IDS: readonly ["backup", "settle", "learn", "clear", "predict"];
export type CardWeekStep = typeof CARD_WEEK_STEP_IDS[number];
export interface CardWeekCard {
    event: string;
    key: string;
    ts: number;
    roster: string[];
}
export interface CardWeekState {
    key: string;
    event: string;
    done: Partial<Record<CardWeekStep, {
        at: number;
        note: string;
    }>>;
}
/** run: handed to an analyzer tab; done: every step finished; wait: results or the
 *  next card not posted yet (tries again later); stop: needs him (stuck rows). */
export interface CardWeekAutoStatus {
    key?: string;
    event?: string;
    at?: number;
    outcome?: 'run' | 'done' | 'wait' | 'stop';
    /** The step it stopped on and that step's note, for the window's row. */
    step?: CardWeekStep;
    note?: string;
    msg?: string;
    tries?: number;
    by?: 'auto' | 'phone';
}
export type StoredCard = {
    event?: string;
    date?: string;
    fighters?: Array<{
        f1: string;
        f2: string;
        scheduledRounds?: number;
    }>;
} | null | undefined;
/** The archive's eventDedupeKey: the two headline surnames, sorted. */
export declare function cardWeekKey(name: string): string;
export declare function cardEventName(event: string, fighters: NonNullable<StoredCard>['fighters']): string;
export declare function cardDateMs(raw: string): number;
/** The card to wrap up: of the two UFCStats cards on hand (the upcoming one and the
 *  last completed one), the latest dated before today, since a card fought today is
 *  still going. The next card is the upcoming one, if it is a different card. */
export declare function pickCardWeekCards(upcoming: unknown, lastCompleted: unknown, now?: number, ended?: Record<string, unknown> | null): {
    finished: CardWeekCard | null;
    next: CardWeekCard | null;
};
/** Steps not yet done for this card. */
export declare function cardWeekStepsLeft(state: CardWeekState | null | undefined, card: CardWeekCard): CardWeekStep[];
//# sourceMappingURL=card-week.d.ts.map