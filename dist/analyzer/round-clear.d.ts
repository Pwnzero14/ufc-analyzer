export type RoundMarket = 'ss' | 'td' | 'ctrl';
type Split = Record<RoundMarket, number | null>;
export type RoundHistory = {
    splits?: (Split | null)[];
    round?: number | null;
    sigStrR1?: number | null;
};
export declare function readRoundSplits(table: string | null, side: number): (Split | null)[] | undefined;
export declare function clearedRound(h: RoundHistory, market: RoundMarket, total: number, line: number | null): string;
export {};
//# sourceMappingURL=round-clear.d.ts.map