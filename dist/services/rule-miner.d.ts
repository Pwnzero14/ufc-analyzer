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
/** A mined rule's walk-forward record and the side alone's on the same graded cards. */
export interface MinedWalk {
    cards: number;
    wf: MineRec;
    side: MineRec;
}
/** 'ahead': the walk-forward is a point or more over the side alone. 'behind': it isn't.
 *  'few': under RT_MIN walk-forward plays, too few to judge. 'none': no number to refit. */
export type MinedWalkCall = 'ahead' | 'behind' | 'few' | 'none';
/** The rule's walk-forward record (the 🧪 Rule tester's, on every book's lines and every
 *  card), or null when it has no number to refit. */
export declare function minedWalk(obs: RtObs[], rule: RtRule): MinedWalk | null;
/** Whole points the walk-forward is over the side alone, rounded like the edge column. */
export declare function minedWalkEdge(w: MinedWalk): number;
export declare function minedWalkCall(w: MinedWalk | null | undefined): MinedWalkCall;
/** Can a survivor be adopted? Not when the walk-forward judges it and it isn't ahead.
 *  With nothing to judge it on ('none', 'few') the held-out cards decide alone, as before. */
export declare const minedAdoptable: (w: MinedWalk | null | undefined) => boolean;
//# sourceMappingURL=rule-miner.d.ts.map