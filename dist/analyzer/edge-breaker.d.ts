import { type LenDist, type Rate } from './prob-engine.js';
type Side = 'over' | 'under';
type Read = {
    chance: number;
    push: number;
    favors: Side | 'even';
};
type Probe = Read & {
    change: number;
};
export declare const EDGE_LINE_LIMIT = 10;
export declare const EDGE_TIME_LIMIT = 60;
/** Raw SS model only. Change the line or length, never both or the pick itself. */
export declare function strikeEdgeBreaker(d: LenDist, pace: Rate, late: Rate | undefined, line: number, side: Side): {
    base: Read;
    movedLine: Probe | null;
    movedTime: Probe | null;
    label: 'Sensitive' | 'Holds in test' | 'Model disagrees' | 'Model even';
} | null;
export {};
//# sourceMappingURL=edge-breaker.d.ts.map