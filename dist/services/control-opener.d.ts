import type { FightResult } from '../types/index.js';
import type { TapeRow } from './tape-index.js';
export interface ControlOpener {
    minutes: number;
    rawSeconds?: number;
    lowUseFights?: number;
    source: 'model' | 'history' | 'regional';
    own: number;
    allowed: number;
}
type Side = {
    history: FightResult[];
    style?: string | null;
};
export declare function regionalGrappling(rows: TapeRow[], tags?: readonly string[]): boolean;
export declare function controlOpener(own: Side, opp: Side, duration: number, tm: number | null | undefined, regional: boolean): ControlOpener | null;
export declare function openerClock(minutes: number): string;
export declare function controlFloorExplanation(e: ControlOpener): string;
export {};
//# sourceMappingURL=control-opener.d.ts.map