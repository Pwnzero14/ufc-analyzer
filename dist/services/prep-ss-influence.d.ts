import type { FighterDB } from '../types/index.js';
export interface PrepSsInfluence {
    estimate: number;
    without: number;
    side: 'fighter' | 'opponent' | 'both';
    pastOpponent: string;
    date: string;
    landed: number;
}
/** One physical fight at a time; a rematch's prior meeting is removed from both histories. */
export declare function prepSsInfluence(fighter: string, opponent: string, own: FighterDB, opp: FighterDB, saved: number, cardMs: number, nameKey: (name: string) => string | null, project: (own: FighterDB, opp: FighterDB) => number): PrepSsInfluence | null;
export declare function prepSsReceiptForLine(receipt: PrepSsInfluence | null | undefined, line: number | null): PrepSsInfluence | null;
//# sourceMappingURL=prep-ss-influence.d.ts.map