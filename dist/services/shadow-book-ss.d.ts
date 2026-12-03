import type { LwBook } from './line-watch.js';
import type { RoundTotalsBout } from './round-totals-archive.js';
import type { PropArchiveRecord } from '../types/index.js';
export declare const SHADOW_SS_KEY = "shadow_book_ss_v1";
export declare const SHADOW_ENGINE_MAX_LAG_MS = 120000;
type Distribution = Array<[strikes: number, weight: number]>;
export type ShadowLine = {
    at: number;
    book: LwBook;
    line: number;
};
export type ShadowEngineTarget = {
    day: string;
    fighter: string;
    opponent: string;
    first: ShadowLine;
};
export type ShadowEngineRead = ShadowEngineTarget & {
    pOver: number;
    mean: number;
    modelVersion: number;
    calibrated: boolean;
};
type ShadowEngineSample = ShadowEngineRead & {
    savedAt: number;
};
export type ShadowQuote = {
    at: number;
    book: 'dk' | 'bol';
    rounds: number;
    pOver: number;
};
export type ShadowForecast = {
    history: Distribution;
    duration: Distribution;
};
export type ShadowLock = {
    at: number;
    quote: ShadowQuote;
    sides: Record<string, ShadowForecast>;
};
export type ShadowTrial = {
    day: string;
    f1: string;
    f2: string;
    blocked?: true;
    lock?: ShadowLock;
    lines?: Record<string, ShadowLine>;
    engine?: Record<string, ShadowEngineSample>;
};
export type ShadowStore = Record<string, ShadowTrial>;
export type ShadowHistory = {
    date?: string | null;
    sigStr?: number | null;
    timeSecs?: number | null;
    oppStats?: {
        sigStr?: number | null;
    } | null;
};
export declare function shadowDay(date: string | null | undefined): string | null;
export declare function shadowKey(day: string, f1: string, f2: string): string;
export declare function shadowDurationQuote(bout: RoundTotalsBout, now: number): ShadowQuote | null;
/** Keep historical strike/time paths intact; change only their duration weights. */
export declare function shadowForecast(own: readonly ShadowHistory[], opponent: readonly ShadowHistory[], day: string, quote: ShadowQuote): ShadowForecast | null;
/** Block unknown-time captures and invalidated trials permanently, even if lines are cleared. */
export declare function observeShadowSs(trial: ShadowTrial, fighter: string, line: ShadowLine | null): boolean;
export declare function shadowEngineTargets(trials: ShadowStore, day: string, now: number): ShadowEngineTarget[];
export declare function saveShadowEngine(trial: ShadowTrial, read: ShadowEngineRead, active: ShadowLine, now: number): boolean;
export declare function lockShadowSs(trial: ShadowTrial, quote: ShadowQuote, now: number, getHistory: (name: string) => readonly ShadowHistory[]): boolean;
export declare function gradeShadowSs(trials: ShadowStore, settled: readonly PropArchiveRecord[]): {
    locked: number;
    graded: number;
    cards: number;
    probabilityN: number;
    mae: {
        history: number | null;
        duration: number | null;
        firstLine: number | null;
    };
    brier: {
        history: number | null;
        duration: number | null;
    };
    engineBenchmark: {
        n: number;
        cards: number;
        calibrated: number;
        modelVersions: number[];
        brier: {
            history: number | null;
            duration: number | null;
            postedLineEngine: number | null;
        };
        mae: {
            historyMedian: number | null;
            durationMedian: number | null;
            postedLineEngineMean: number | null;
            firstLine: number | null;
        };
    };
};
export {};
//# sourceMappingURL=shadow-book-ss.d.ts.map