import { type PayoutTables, type PayoutTier, type PickemBook, type PickemProfile } from './pickem-ev.js';
/** A lean placeable on one pick'em book, with its learned confidence. */
export interface TsLeg {
    fighter: string;
    opp: string;
    stat: string;
    dir: 'over' | 'under';
    line: number;
    book: PickemBook;
    /** 761's chance the side hits, percent (raw). */
    trust: number;
    /** Underdog's own multiplier for the side (0.83x, 1.08x); 1 elsewhere. */
    mult: number;
    /** 765b: two or more books pulled lines in this fight (Line Watch's SHAKY). */
    shaky?: boolean;
}
export interface TsSize {
    n: number;
    /** Payout by hits, stake-inclusive (before UD's per-leg multipliers). */
    tier: PayoutTier;
    /** "3x", "6x", "5x / 1.25x". */
    label: string;
    flex: boolean;
    /** 'table': the published table · 'yours': what your own slips paid · 'assumed': stand-in. */
    source: 'table' | 'yours' | 'assumed';
    /** Chance every leg hits, 0-1. */
    pAll: number;
    /** Expected profit per unit staked, e.g. 0.18 = +18%. */
    ev: number;
}
export interface TsBook {
    book: PickemBook;
    /** Ranked legs, best first; a size-n entry is the first n. */
    legs: Array<TsLeg & {
        p: number;
    }>;
    sizes: TsSize[];
    /** The size you play most on this book (from the Parlay Ledger), else 2. */
    usual: number;
    /** The size with the best expected profit. */
    best: number | null;
    /** 765b: the best leg past the shown ones whose fight isn't shaky, to swap in for a shaky leg. */
    bench: (TsLeg & {
        p: number;
    }) | null;
}
/** Legs under this TRUST aren't offered. */
export declare const TS_MIN_TRUST = 60;
/** Entry sizes shown. */
export declare const TS_SIZES: readonly [2, 3, 4];
/** How far TRUST is pulled back toward 50%. */
export declare const TS_SHRINK = 0.85;
/** The leg's chance to hit, 0-1, from its TRUST percent. */
export declare const tsChance: (trustPct: number) => number;
/** Best leg per fight by chance x multiplier, then best first. For an all-or-nothing
 *  entry the top n of this list is the best n-pick (the product is largest). */
export declare function rankTsLegs(legs: TsLeg[]): Array<TsLeg & {
    p: number;
}>;
/** Chance of exactly k hits for legs with chances ps (any mix). */
export declare function hitDist(ps: number[]): number[];
/** Expected return (stake-inclusive) of an entry: each hit count's payout times its
 *  chance, with the legs' multipliers scaling the whole payout (how Underdog pays). */
export declare function entryReturn(tier: PayoutTier, ps: number[], multProduct?: number): number;
/** The payout table a book's n-pick pays, and where it came from. */
export declare function tsTier(book: PickemBook, n: number, profile: PickemProfile, payouts: PayoutTables): {
    tier: PayoutTier;
    flex: boolean;
    source: TsSize['source'];
} | null;
/** Every book with two or more trusted legs, best entry first. */
export declare function buildTrustSlips(legsByBook: Partial<Record<PickemBook, TsLeg[]>>, profile: PickemProfile, payouts: PayoutTables): TsBook[];
/** The per-leg break-even of an n-pick table, for the tooltip. */
export declare const tsBreakEven: (tier: PayoutTier, n: number) => number | null;
/** One saved leg: fighter, opponent, stat, side, line, TRUST, UD multiplier, and the result once graded. */
export interface TsLogLeg {
    f: string;
    o: string;
    s: string;
    d: 'over' | 'under';
    l: number;
    t: number;
    m: number;
    h?: boolean | null;
}
export interface TsLogCard {
    event: string;
    date: string;
    books: Partial<Record<PickemBook, TsLogLeg[]>>;
}
export type TsLog = Record<string, TsLogCard>;
export interface TsRecordCell {
    n: number;
    cashed: number;
}
export interface TsRecord {
    cards: number;
    legs: {
        n: number;
        hit: number;
    };
    /** Entries of each size (the first n legs of a book) that had every leg graded. */
    bySize: Record<number, TsRecordCell>;
}
/** Grades the saved entries. `grade` returns true / false for a settled leg, null otherwise. */
export declare function tsRecord(log: TsLog, curKey: string, grade: (ek: string, l: TsLogLeg, book: PickemBook) => boolean | null): TsRecord;
export interface TrustLeg {
    ek: string;
    date: string;
    stat: string;
    trust: number;
    hit: boolean;
}
export interface TrustBand {
    key: string;
    lo: number;
    hi: number;
    exp: number;
}
export declare const TRUST_BANDS: TrustBand[];
export declare const TRUST_DRIFT_PTS = 10;
export declare const TRUST_DRIFT_CARDS = 3;
export declare const TRUST_DRIFT_MIN_N = 12;
export interface TrustBandCheck extends TrustBand {
    all: {
        n: number;
        hit: number;
    };
    recent: {
        n: number;
        hit: number;
    };
    /** Per graded card, oldest first. */
    cards: Array<{
        ek: string;
        date: string;
        n: number;
        hit: number;
    }>;
    drift: boolean;
}
export declare function trustBandCheck(legs: TrustLeg[]): {
    cards: number;
    bands: TrustBandCheck[];
};
//# sourceMappingURL=trust-slips.d.ts.map