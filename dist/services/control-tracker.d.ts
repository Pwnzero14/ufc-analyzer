import type { PredictionEvent } from '../types/index.js';
export declare const CTRL_TRACK = "ctrl_open_tracker_v1";
export interface CtrlTrial {
    card: string;
    fighter: string;
    opponent: string;
    est?: number;
    frozen?: number;
    regional?: boolean;
    open?: number;
    seen?: number;
}
export type Trials = Record<string, CtrlTrial>;
export declare function trackControl(rows: Trials, rawCard: unknown, payload: {
    fighters?: unknown[];
    capturedAt?: number;
} | undefined, board: PredictionEvent | undefined, watch: unknown, now: number, archived?: ReadonlySet<string>): boolean;
//# sourceMappingURL=control-tracker.d.ts.map