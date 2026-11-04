// ── 685 · THE LUCK GATE (audit II, V1 / Q2) ─────────────────────────────────
// Every Challenger used to be called WINNING on its own: 12+ legs where it differs
// from the live lean and a one-sided z of 1.28, a lead a coin reaches about 1 time
// in 10. With 40-odd Challengers (and the Rule Miner adding more) graded side by
// side, a few will clear that bar by luck alone. This gate judges them together
// (Benjamini–Hochberg at FDR_Q): rank the qualified Challengers' one-sided p-values,
// smallest first, and keep the largest k with p(k) <= k/m · FDR_Q; only those keep
// WINNING. The rest that cleared z 1.28 show LUCKY? and can't be promoted yet.
// m counts every Challenger that has reached the minimum legs, winning or not.

export const FDR_Q = 0.10;

export interface FdrTest { id: string; hit: number; n: number }

/** Standard normal upper tail, 1 − Φ(z) (Abramowitz–Stegun 7.1.26 via erfc). */
export function upperTail(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erfc = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x);
  return z >= 0 ? erfc / 2 : 1 - erfc / 2;
}

/** The z the Challengers board already shows: (hits − n/2) / √(n/4). */
export function coinZ(hit: number, n: number): number {
  return n > 0 ? (hit - n / 2) / Math.sqrt(n / 4) : 0;
}

/** Ids that keep WINNING once every qualified test is judged together. */
export function fdrPass(tests: FdrTest[], minN: number, q: number = FDR_Q): Set<string> {
  const ranked = tests
    .filter(t => t.n >= minN)
    .map(t => ({ id: t.id, p: upperTail(coinZ(t.hit, t.n)) }))
    .sort((a, b) => a.p - b.p);
  const m = ranked.length;
  let k = 0;
  ranked.forEach((t, i) => { if (t.p <= ((i + 1) / m) * q) k = i + 1; });
  return new Set(ranked.slice(0, k).map(t => t.id));
}

// ── 685 · PROMOTIONS SWITCH THEMSELVES OFF (audit II, Q3) ───────────────────
// The rule switch (552f) only covered the flip rules. A promoted Challenger now gets
// the same treatment on its own calls where it differs from the live lean: on its
// last PROMO_SWITCH_CARDS graded cards, once they hold PROMO_SWITCH_MIN_LEGS legs, a
// hit rate of 50% or less takes it out of the model (marked auto, so it keeps its
// record), and PROMO_SWITCH_ON_AT% or better puts it back. A source he took out by
// hand stays out.
export const PROMO_SWITCH_CARDS = 10;
export const PROMO_SWITCH_MIN_LEGS = 20;
export const PROMO_SWITCH_ON_AT = 55;

export interface PromoLeg { card: string; ts: number; hit: boolean }
export interface PromoWindow { h: number; n: number; cards: number }

export function promoWindow(legs: PromoLeg[]): PromoWindow {
  const byCard = new Map<string, { ts: number; h: number; n: number }>();
  for (const l of legs) {
    const c = byCard.get(l.card) || byCard.set(l.card, { ts: l.ts, h: 0, n: 0 }).get(l.card)!;
    c.n++; if (l.hit) c.h++;
    c.ts = Math.max(c.ts, l.ts);
  }
  const last = [...byCard.values()].sort((a, b) => a.ts - b.ts).slice(-PROMO_SWITCH_CARDS);
  return { h: last.reduce((t, c) => t + c.h, 0), n: last.reduce((t, c) => t + c.n, 0), cards: last.length };
}

/** 'off' when a promoted source should come out, 'on' when an auto-off one earns its
 *  way back, null when nothing changes. */
export function promoSwitch(state: { on: boolean; auto?: boolean } | undefined, w: PromoWindow): 'on' | 'off' | null {
  if (!state || w.n < PROMO_SWITCH_MIN_LEGS) return null;
  const p = (w.h / w.n) * 100;
  if (state.on && p <= 50) return 'off';
  if (!state.on && state.auto && p >= PROMO_SWITCH_ON_AT) return 'on';
  return null;
}
