import type { RtObs, RtRule } from './rule-test.js';
export declare const MINE_STATS: readonly ["fp", "ss", "td"];
export declare const MINE_MIN_TRAIN = 40;
export declare const MINE_MIN_TEST = 12;
export declare const MINE_MIN_RATE = 0.55;
export declare const MINE_TRAIN_LIFT = 0.06;
export declare const MINE_TEST_LIFT = 0.03;
export interface MineRec {
    hit: number;
    miss: number;
}
export interface MinedRule {
    id: string;
    rule: RtRule;
    text: string;
    train: MineRec;
    test: MineRec;
    baseTrain: MineRec;
    baseTest: MineRec;
}
export interface MineResult {
    cards: number;
    trainCards: number;
    testCards: number;
    tried: number;
    found: number;
    kept: MinedRule[];
}
/** A short stable id for a rule (its words, hashed). */
export declare function minedId(text: string): string;
export declare function mineRules(obs: RtObs[], maxKeep?: number): MineResult;
//# sourceMappingURL=rule-miner.d.ts.map