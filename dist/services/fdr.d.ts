export declare const FDR_Q = 0.1;
export interface FdrTest {
    id: string;
    hit: number;
    n: number;
}
/** Standard normal upper tail, 1 − Φ(z) (Abramowitz–Stegun 7.1.26 via erfc). */
export declare function upperTail(z: number): number;
/** The z the Challengers board already shows: (hits − n/2) / √(n/4). */
export declare function coinZ(hit: number, n: number): number;
/** Ids that keep WINNING once every qualified test is judged together. */
export declare function fdrPass(tests: FdrTest[], minN: number, q?: number): Set<string>;
export declare const PROMO_SWITCH_CARDS = 10;
export declare const PROMO_SWITCH_MIN_LEGS = 20;
export declare const PROMO_SWITCH_ON_AT = 55;
export interface PromoLeg {
    card: string;
    ts: number;
    hit: boolean;
}
export interface PromoWindow {
    h: number;
    n: number;
    cards: number;
}
export declare function promoWindow(legs: PromoLeg[]): PromoWindow;
/** 'off' when a promoted source should come out, 'on' when an auto-off one earns its
 *  way back, null when nothing changes. */
export declare function promoSwitch(state: {
    on: boolean;
    auto?: boolean;
} | undefined, w: PromoWindow): 'on' | 'off' | null;
//# sourceMappingURL=fdr.d.ts.map