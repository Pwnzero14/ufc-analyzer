export type PickemBook = 'pick6' | 'underdog' | 'prizepicks' | 'betr';
export declare const PICKEM_BOOKS: readonly PickemBook[];
export declare const isPickemBook: (b: string | null | undefined) => b is PickemBook;
/** Hits → stake-inclusive multiplier, as in PICKEM_PAYOUTS[key].byLegs[n]. */
export type PayoutTier = Record<number, number>;
export type PayoutTables = Record<string, {
    label: string;
    byLegs: Record<number, PayoutTier>;
}>;
/** Only what this module reads from a placed slip (PlacedParlay in analyzer.ts). */
export interface SlipLike {
    placedAt?: number;
    legs: Array<{
        book?: string | null;
    }>;
    stake?: number;
    payout?: number;
    voidedAt?: number;
}
/** How each book's legs are priced. */
export interface PickemSlip {
    book: PickemBook;
    legs: number;
    /** The payouts used, at `legs`. */
    tier: PayoutTier;
    /** 'table': PICKEM_PAYOUTS · 'yours': what your own slips paid · 'assumed': stand-in. */
    source: 'table' | 'yours' | 'assumed';
    /** PP only: true when priced as Flex. */
    flex: boolean;
    /** Per-leg breakeven for a 1x leg, 0–1. */
    breakEven: number;
    /** Slips on this book the size came from (0 = the 2-pick default). */
    seen: number;
    /** "UD 3-pick" — the chip. */
    short: string;
    /** "Underdog 3-pick at 6x" — the sentence. */
    long: string;
}
export type PickemProfile = Record<PickemBook, PickemSlip>;
/** The slip size used when a book has no slips in the ledger. */
export declare const DEFAULT_SLIP_LEGS = 2;
/** How many of a book's newest slips decide its usual size. */
export declare const SLIP_WINDOW = 50;
/** Expected return (stake-inclusive) of an n-leg slip with every leg at p. */
export declare function slipReturn(tier: PayoutTier, n: number, p: number): number;
/**
 * The per-leg hit rate at which an n-leg slip returns exactly the stake. Closed form
 * for all-or-nothing (M^(-1/n)); bisection over the tiers otherwise. Null when the
 * table never pays back the stake.
 */
export declare function legBreakEven(tier: PayoutTier, n: number): number | null;
/** The book a slip was played on: the book most of its legs name. */
export declare function slipBook(s: SlipLike): PickemBook | null;
/** Every pick'em book's usual slip, from the Parlay Ledger's slips (any card). */
export declare function buildPickemProfile(slips: SlipLike[], payouts: PayoutTables): PickemProfile;
export interface PickemLegPrice {
    /** EV %, rounded, as computeDetailedEV reports it. */
    ev: number;
    /** Profit per unit at the leg's fair-equivalent price: m / be − 1. */
    profit: number;
    /** The hit rate this leg needs, 0–1 (be / m). */
    breakEven: number;
}
/** A leg at win probability `p` on `slip`, with its own payout multiplier `legMult`. */
export declare function pickemLegPrice(p: number, slip: PickemSlip, legMult?: number): PickemLegPrice;
/** The sentence a tooltip uses for a leg priced on `slip`. */
export declare function pickemPriceNote(slip: PickemSlip, legMult?: number): string;
/** The goalpost for hit-rate panels: the per-leg breakeven of the book you play most. */
export declare function pickemGoalpost(profile: PickemProfile): {
    pct: number;
    label: string;
};
//# sourceMappingURL=pickem-ev.d.ts.map