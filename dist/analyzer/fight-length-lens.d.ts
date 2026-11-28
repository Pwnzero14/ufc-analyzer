import type { SensesData } from '../services/senses.js';
export type FightLengthMode = 'all' | 'full' | 'finish';
export declare const FIGHT_LENGTH_OPTIONS: readonly [readonly ["all", "All"], readonly ["full", "Full distance"], readonly ["finish", "Finishes"]];
export type HistoricalRounds = 3 | 5;
export type FightLengthEvidence = {
    scheduledRounds?: HistoricalRounds | null;
    technicalDecision?: boolean;
};
type Row = FightLengthEvidence & {
    round?: number | null;
    timeSecs?: number | null;
    method?: string | null;
    date?: string | null;
    sigStr?: number | null;
    oppStats?: {
        sigStr?: number | null;
    } | null;
};
/** UFCStats' Time format is the schedule, not the round in which the fight ended. */
export declare function fightLengthEvidence(html: string, rawMethod: string): FightLengthEvidence;
type Schedules = Pick<SensesData, 'fighters'>;
export declare function loadFightLengthSchedules(): Promise<Schedules | null>;
/** Only borrow a schedule from the shipped UFCStats copy on an unambiguous dated stat match. */
export declare function matchedFightLengthRounds(name: string, row: Row, source?: Schedules | null): HistoricalRounds | null;
export declare function fightLengthGroup(row: Row, scheduled: HistoricalRounds | null): {
    mode: 'full' | 'finish';
    rounds: HistoricalRounds | null;
} | null;
export {};
//# sourceMappingURL=fight-length-lens.d.ts.map