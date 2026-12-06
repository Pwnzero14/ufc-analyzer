export type StressScenario = 'round-one' | 'distance';
export type StressRounds = 3 | 5 | null;
export type StressLeg = {
    fight: string | null;
    stat: string;
    dir: string;
    line: number | null;
    pick?: string;
    label: string;
};
export type StressWager = {
    id: string;
    kind: 'straight' | 'slip';
    book: string;
    mustHitAll: boolean;
    legs: StressLeg[];
};
type LegRead = 'fails' | 'clears' | 'unknown';
export type StressRead = 'ruled-out' | 'leg-fails' | 'unknown' | 'clears-here';
type StressRow = {
    wager: StressWager;
    state: StressRead;
    here: Array<{
        label: string;
        read: LegRead;
    }>;
    elsewhere: number;
};
/** Only contradictions that follow from the scenario, never volume or winner guesses. */
export declare function stressLegRead(leg: StressLeg, scenario: StressScenario, rounds: StressRounds): LegRead;
export declare function runSlateStress(wagers: readonly StressWager[], fight: string, scenario: StressScenario, rounds: StressRounds): {
    rows: StressRow[];
    untouched: number;
};
export {};
//# sourceMappingURL=slate-stress.d.ts.map