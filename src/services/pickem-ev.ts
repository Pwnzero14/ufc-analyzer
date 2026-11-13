// GLOW-UP 605 — pick'em legs priced at what a slip pays (MODEL v72).
//
// computeDetailedEV priced every leg with no posted odds as a -110 bet: 52.4% to
// break even. A pick'em leg isn't paid like that. It's paid through the slip, so it
// has to hit as often as the slip needs: a 2-pick at 3x needs 57.7% a leg, UD's
// 3-pick at 6x 55.0%, a 5-pick at 20x 54.9%. At -110 a 57% pick read about +9%;
// in a 2-pick at 3x it's about -1%. 603's PLAY grade (EV +5% and up) was lighting
// legs that a real slip wouldn't pay for.
//
// A leg's EV here is the EV of a slip holding it whose other legs sit exactly at
// breakeven: p × m / be − 1, where `be` is the slip's per-leg breakeven and `m` the
// leg's own payout multiplier (Underdog's 0.83x, 1.08x; 1 everywhere else). That is
// how Parlay Lab already prices a slip (UD's multipliers scale the payout), so the
// two can't disagree. Exact for all-or-nothing slips; for PP Flex `be` is solved over
// its tiers, which is a close approximation.
//
// Which slip: the size you play most on that book, from your Parlay Ledger (the last
// 50 slips on it; a tie goes to the smaller slip, the stricter breakeven). No slips on
// a book yet: 2 legs, the app's standard 2-pick.
// Which payouts: PICKEM_PAYOUTS for Underdog, PrizePicks (Power, or Flex when your
// PP slips' TO WIN says Flex) and, since 790, Pick6. Betr isn't in that table until its
// payouts are confirmed in-app, so it takes what your own slips there paid
// (median TO WIN ÷ stake at that size, 2+ slips); with none, the lower of UD's and PP
// Power's multiplier at that size, marked assumed.
//
// Pure: no DOM, no storage, so it can be checked without Chrome.

export type PickemBook = 'pick6' | 'underdog' | 'prizepicks' | 'betr';
export const PICKEM_BOOKS: readonly PickemBook[] = ['pick6', 'underdog', 'prizepicks', 'betr'];
export const isPickemBook = (b: string | null | undefined): b is PickemBook =>
  !!b && (PICKEM_BOOKS as readonly string[]).includes(b);

/** Hits → stake-inclusive multiplier, as in PICKEM_PAYOUTS[key].byLegs[n]. */
export type PayoutTier = Record<number, number>;
export type PayoutTables = Record<string, { label: string; byLegs: Record<number, PayoutTier> }>;

/** Only what this module reads from a placed slip (PlacedParlay in analyzer.ts). */
export interface SlipLike {
  placedAt?: number;
  legs: Array<{ book?: string | null }>;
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

const BOOK_NAME: Record<PickemBook, string> = { pick6: 'Pick6', underdog: 'Underdog', prizepicks: 'PrizePicks', betr: 'Betr' };
const BOOK_ABBR: Record<PickemBook, string> = { pick6: 'P6', underdog: 'UD', prizepicks: 'PP', betr: 'BTR' };
/** The slip size used when a book has no slips in the ledger. */
export const DEFAULT_SLIP_LEGS = 2;
/** How many of a book's newest slips decide its usual size. */
export const SLIP_WINDOW = 50;

const binom = (n: number, k: number): number => {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return c;
};

/** Expected return (stake-inclusive) of an n-leg slip with every leg at p. */
export function slipReturn(tier: PayoutTier, n: number, p: number): number {
  let r = 0;
  for (const [hitsStr, mult] of Object.entries(tier)) {
    const k = Number(hitsStr);
    if (!(k >= 0 && k <= n) || !(mult > 0)) continue;
    r += binom(n, k) * p ** k * (1 - p) ** (n - k) * mult;
  }
  return r;
}

/**
 * The per-leg hit rate at which an n-leg slip returns exactly the stake. Closed form
 * for all-or-nothing (M^(-1/n)); bisection over the tiers otherwise. Null when the
 * table never pays back the stake.
 */
export function legBreakEven(tier: PayoutTier, n: number): number | null {
  const keys = Object.keys(tier).map(Number).filter(k => tier[k]! > 0);
  if (!keys.length || !(n >= 1)) return null;
  if (keys.length === 1 && keys[0] === n) return tier[n]! > 1 ? tier[n]! ** (-1 / n) : null;
  if (slipReturn(tier, n, 1) < 1) return null;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (slipReturn(tier, n, mid) < 1) lo = mid; else hi = mid;
  }
  return hi;
}

/** The book a slip was played on: the book most of its legs name. */
export function slipBook(s: SlipLike): PickemBook | null {
  const count = new Map<PickemBook, number>();
  for (const l of s.legs || []) {
    const b = String(l?.book || '').toLowerCase();
    if (isPickemBook(b)) count.set(b, (count.get(b) || 0) + 1);
  }
  let best: PickemBook | null = null, n = 0;
  for (const [b, c] of count) if (c > n) { best = b; n = c; }
  return best;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** The size played most among a book's slips; a tie goes to the smaller size. */
function usualSize(slips: SlipLike[]): number | null {
  const c = new Map<number, number>();
  for (const s of slips) { const n = s.legs.length; if (n >= 2) c.set(n, (c.get(n) || 0) + 1); }
  let best: number | null = null, bc = 0;
  for (const [n, k] of c) if (k > bc || (k === bc && best != null && n < best)) { best = n; bc = k; }
  return best;
}

/** The nearest size a table has, preferring the smaller on a tie. */
function nearestSize(byLegs: Record<number, PayoutTier>, n: number): number | null {
  const sizes = Object.keys(byLegs).map(Number).sort((a, b) => a - b);
  if (!sizes.length) return null;
  return sizes.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
}

/** Stake-inclusive multiplier each slip paid (TO WIN ÷ stake), when it has both. */
const paidRatios = (slips: SlipLike[]): number[] =>
  slips.map(s => (s.stake && s.payout && s.stake > 0 ? s.payout / s.stake : NaN)).filter(r => Number.isFinite(r) && r > 1);

function slipFor(book: PickemBook, slips: SlipLike[], payouts: PayoutTables): PickemSlip {
  const mine = slips
    .filter(s => !s.voidedAt && slipBook(s) === book)
    .sort((a, b) => (b.placedAt || 0) - (a.placedAt || 0))
    .slice(0, SLIP_WINDOW);
  const played = usualSize(mine);
  const want = played ?? DEFAULT_SLIP_LEGS;
  const seen = played == null ? 0 : mine.length;
  const atSize = mine.filter(s => s.legs.length === want);

  // A table's payouts at the size you play, or its nearest size.
  const fromTable = (key: string): { tier: PayoutTier; legs: number } | null => {
    const t = payouts[key];
    if (!t) return null;
    const n = t.byLegs[want] ? want : nearestSize(t.byLegs, want);
    return n != null && t.byLegs[n] ? { tier: t.byLegs[n]!, legs: n } : null;
  };

  let got: { tier: PayoutTier; legs: number } | null = null;
  let source: PickemSlip['source'] = 'table';
  let flex = false;

  if (book === 'underdog') {
    got = fromTable('ud_standard');
  } else if (book === 'prizepicks') {
    // Power unless your PP slips at this size paid like Flex: each slip's TO WIN ÷ stake
    // is closer to Flex's all-hit multiplier than to Power's.
    const pw = payouts.pp_power?.byLegs[want]?.[want];
    const fx = payouts.pp_flex?.byLegs[want]?.[want];
    let flexVotes = 0, powerVotes = 0;
    if (pw && fx) for (const r of paidRatios(atSize)) { if (Math.abs(r - fx) < Math.abs(r - pw)) flexVotes++; else powerVotes++; }
    flex = flexVotes > powerVotes;
    got = flex ? fromTable('pp_flex') : fromTable('pp_power');
  } else {
    // Pick6 / Betr: a confirmed table once one is added to PICKEM_PAYOUTS under the
    // book's own key ('pick6' / 'betr'); until then, what your own slips at this size
    // paid; with too few of those, the stand-in below.
    got = fromTable(book);
    if (!got) {
      const ratios = paidRatios(atSize);
      if (ratios.length >= 2) { got = { tier: { [want]: Math.round(median(ratios) * 100) / 100 }, legs: want }; source = 'yours'; }
    }
  }

  if (!got) {
    // The lower of UD's and PP Power's all-hit multiplier at this size: the stricter one.
    const cands = [payouts.ud_standard?.byLegs[want]?.[want], payouts.pp_power?.byLegs[want]?.[want]]
      .filter((m): m is number => typeof m === 'number' && m > 1);
    got = cands.length ? { tier: { [want]: Math.min(...cands) }, legs: want } : { tier: { 2: 3 }, legs: 2 };
    source = 'assumed';
  }

  const { tier, legs } = got;
  const be = legBreakEven(tier, legs) ?? 0.5238;
  const top = tier[legs] ?? Math.max(...Object.values(tier));
  const short = `${BOOK_ABBR[book]} ${legs}-pick${flex ? ' flex' : ''}`;
  const long = `${BOOK_NAME[book]} ${legs}-pick ${flex ? 'Flex ' : ''}at ${fmtMult(top)}`;
  return { book, legs, tier, source, flex, breakEven: be, seen, short, long };
}

const fmtMult = (m: number): string => `${Math.round(m * 100) / 100}x`;

/** Every pick'em book's usual slip, from the Parlay Ledger's slips (any card). */
export function buildPickemProfile(slips: SlipLike[], payouts: PayoutTables): PickemProfile {
  const clean = (slips || []).filter(s => s && Array.isArray(s.legs) && s.legs.length);
  return {
    pick6: slipFor('pick6', clean, payouts),
    underdog: slipFor('underdog', clean, payouts),
    prizepicks: slipFor('prizepicks', clean, payouts),
    betr: slipFor('betr', clean, payouts),
  };
}

export interface PickemLegPrice {
  /** EV %, rounded, as computeDetailedEV reports it. */
  ev: number;
  /** Profit per unit at the leg's fair-equivalent price: m / be − 1. */
  profit: number;
  /** The hit rate this leg needs, 0–1 (be / m). */
  breakEven: number;
}

/** A leg at win probability `p` on `slip`, with its own payout multiplier `legMult`. */
export function pickemLegPrice(p: number, slip: PickemSlip, legMult = 1): PickemLegPrice {
  const m = Number.isFinite(legMult) && legMult > 0 ? legMult : 1;
  const profit = m / slip.breakEven - 1;
  return { ev: Math.round((p * (1 + profit) - 1) * 100), profit, breakEven: slip.breakEven / m };
}

/** The sentence a tooltip uses for a leg priced on `slip`. */
export function pickemPriceNote(slip: PickemSlip, legMult = 1): string {
  const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
  const m = Number.isFinite(legMult) && legMult > 0 ? legMult : 1;
  const from = slip.seen
    ? `your usual ${BOOK_NAME[slip.book]} slip (from your last ${slip.seen} there)`
    : `a ${slip.legs}-pick, since the ledger has no ${BOOK_NAME[slip.book]} slips yet`;
  const paid = slip.source === 'yours'
    ? ` ${fmtMult(slip.tier[slip.legs]!)} is what your own ${BOOK_NAME[slip.book]} ${slip.legs}-picks paid.`
    : slip.source === 'assumed'
      ? ` ${BOOK_NAME[slip.book]}'s payouts aren't confirmed yet, so this uses the lower of Underdog's and PrizePicks Power's (${fmtMult(slip.tier[slip.legs]!)}), an estimate.`
      : '';
  const mult = Math.abs(m - 1) > 0.005
    ? ` This leg's own ${fmtMult(m)} multiplier scales the slip's payout, so it needs ${pct(slip.breakEven / m)}.`
    : '';
  return `Priced as one leg of ${from}: ${slip.long}, where each leg needs ${pct(slip.breakEven)} to break even.${paid}${mult}`;
}

/** The goalpost for hit-rate panels: the per-leg breakeven of the book you play most. */
export function pickemGoalpost(profile: PickemProfile): { pct: number; label: string } {
  const books = PICKEM_BOOKS.map(b => profile[b]).filter(s => s.seen > 0).sort((a, b) => b.seen - a.seen);
  const s = books[0] ?? profile.underdog;
  return { pct: Math.round(s.breakEven * 1000) / 10, label: s.long };
}

// ── 785 · the same-fight tax ────────────────────────────────────────────────
// Underdog and PrizePicks cut the all-hit payout of a slip that holds both fighters'
// SS of one fight going the same way (config SAME_FIGHT_TAX has the measured cuts).
// Only SS: that is where it was seen; other props pay in full.

/** Only what the tax reads from a leg. */
export interface TaxLeg { fighter: string; opponent?: string | null; direction: string; stat?: string }

/** A pair the apps tax: both legs full-fight SS, going the same way. */
export const isTaxedPair = (statA: string, dirA: string, statB: string, dirB: string): boolean =>
  statA === 'ss' && statB === 'ss' && dirA === dirB;

/** Pairs of SS legs on the two fighters of one fight that go the same way. */
export function sameFightSameSidePairs(legs: TaxLeg[], norm: (s: string) => string): number {
  let n = 0;
  for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
    const a = legs[i]!, b = legs[j]!;
    const fa = norm(a.fighter), fb = norm(b.fighter);
    if (!fa || !fb || fa === fb) continue;
    const sameFight = norm(String(a.opponent || '')) === fb || norm(String(b.opponent || '')) === fa;
    if (sameFight && isTaxedPair(String(a.stat || ''), a.direction, String(b.stat || ''), b.direction)) n++;
  }
  return n;
}

/** Same-fight pairs going the same way that aren't both SS: whether the apps cut those hasn't been checked. */
export function sameFightUncheckedPairs(legs: TaxLeg[], norm: (s: string) => string): number {
  let n = 0;
  for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
    const a = legs[i]!, b = legs[j]!;
    const fa = norm(a.fighter), fb = norm(b.fighter);
    if (!fa || !fb || fa === fb || a.direction !== b.direction) continue;
    const sameFight = norm(String(a.opponent || '')) === fb || norm(String(b.opponent || '')) === fa;
    if (sameFight && !isTaxedPair(String(a.stat || ''), a.direction, String(b.stat || ''), b.direction) && !isFtSsPair(String(a.stat || ''), String(b.stat || ''))) n++;
  }
  return n;
}

/** 795: a fight's Fight Time leg with a full-fight SS leg. The apps in config FT_SS_BLOCKED_BOOKS
 *  won't take the two together at standard lines (alt SS lines only). */
export const isFtSsPair = (statA: string, statB: string): boolean =>
  (statA === 'ft' && statB === 'ss') || (statA === 'ss' && statB === 'ft');

/** 795: indexes of the legs that sit in a same-fight FT + SS pair. An FT leg belongs to the
 *  fight, so it pairs with either fighter's SS (it may be filed under either name). */
export function ftSsSameFightLegs(legs: TaxLeg[], norm: (s: string) => string): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < legs.length; i++) for (let j = i + 1; j < legs.length; j++) {
    const a = legs[i]!, b = legs[j]!;
    if (!isFtSsPair(String(a.stat || ''), String(b.stat || ''))) continue;
    const fa = norm(a.fighter), fb = norm(b.fighter);
    if (!fa || !fb) continue;
    const sameFight = fa === fb || norm(String(a.opponent || '')) === fb || norm(String(b.opponent || '')) === fa;
    if (sameFight) { out.add(i); out.add(j); }
  }
  return out;
}

/** 790: how a book's tax rule (config SAME_FIGHT_TAX) cuts an n-leg slip's all-hit payout
 *  holding `pairs` taxed pairs, and whether that cut was measured in-app. */
export interface TaxRule { perPair?: number; measuredSizes?: number[]; bySize?: Record<number, Record<number, number>> }
export function sameFightTaxFactor(rule: TaxRule | undefined, legs: number, pairs: number): { factor: number; measured: boolean } {
  if (!rule || !(pairs > 0)) return { factor: 1, measured: true };
  if (rule.perPair != null) {
    const measured = (rule.measuredSizes || []).includes(legs) && pairs <= Math.floor(legs / 2);
    return { factor: rule.perPair ** pairs, measured };
  }
  const by = rule.bySize || {};
  const exact = by[legs]?.[pairs];
  if (exact != null) return { factor: exact, measured: true };
  // The nearest measured size (the bigger on a tie); past its most pairs, each extra pair
  // takes the same step as its last one.
  const sizes = Object.keys(by).map(Number).sort((a, b) => Math.abs(a - legs) - Math.abs(b - legs) || b - a);
  for (const s of sizes) {
    const t = by[s]!;
    if (t[pairs] != null) return { factor: t[pairs]!, measured: false };
    const ps = Object.keys(t).map(Number).sort((a, b) => a - b);
    const top = ps[ps.length - 1];
    if (top == null) continue;
    const step = ps.length > 1 ? t[top]! / t[ps[ps.length - 2]!]! : t[top]!;
    return { factor: t[top]! * step ** Math.max(0, pairs - top), measured: false };
  }
  return { factor: 1, measured: false };
}

/** A payout table with the all-hit tier cut by a tax factor (sameFightTaxFactor). */
export function taxedTier(tier: PayoutTier, n: number, factor: number): PayoutTier {
  if (!(factor > 0) || factor >= 1 || tier[n] == null) return tier;
  return { ...tier, [n]: Math.round(tier[n]! * factor * 100) / 100 };
}

/** The median a book's 2-pick slips paid (TO WIN ÷ stake), 2+ slips; Pick6 and Betr have no table. */
export function twoPickPaid(slips: SlipLike[]): Partial<Record<PickemBook, number>> {
  const out: Partial<Record<PickemBook, number>> = {};
  for (const [b, by] of Object.entries(slipPaidBySize(slips)) as Array<[PickemBook, Record<number, number>]>) if (by[2] != null) out[b] = by[2];
  return out;
}

/** 788: the median each book's slips paid at each size (TO WIN ÷ stake), sizes with 2+ slips. */
export function slipPaidBySize(slips: SlipLike[]): Partial<Record<PickemBook, Record<number, number>>> {
  const out: Partial<Record<PickemBook, Record<number, number>>> = {};
  for (const b of PICKEM_BOOKS) {
    const mine = (slips || []).filter(s => s && !s.voidedAt && Array.isArray(s.legs) && s.legs.length >= 2 && slipBook(s) === b);
    for (const n of new Set(mine.map(s => s.legs.length))) {
      const r = paidRatios(mine.filter(s => s.legs.length === n));
      if (r.length >= 2) (out[b] = out[b] || {})[n] = Math.round(median(r) * 100) / 100;
    }
  }
  return out;
}

/** What one app pays a 2-pick of one leg on each fighter of a fight, or null when it won't take it.
 *  `taxed`: both legs SS going the same way (isTaxedPair). */
export function sameFightPairPayout(book: string, taxed: boolean, payouts: PayoutTables, tax: Record<string, TaxRule>, paid2: Partial<Record<PickemBook, number>>):
  { mult: number; taxed: boolean; source: 'table' | 'yours' | 'assumed' } | null {
  const top = (key: string): number | null => payouts[key]?.byLegs[2]?.[2] ?? null;
  if (book === 'underdog' || book === 'prizepicks') {
    const key = book === 'underdog' ? 'ud_standard' : 'pp_power';
    const m = top(key);
    if (m == null) return null;
    const f = taxed ? sameFightTaxFactor(tax[key], 2, 1).factor : 1;
    return { mult: Math.round(m * f * 100) / 100, taxed: taxed && f < 1, source: 'table' };
  }
  if (book === 'betr' && taxed) return null; // Betr's pick'em doesn't take both fighters' SS
  if (book === 'pick6' || book === 'betr') {
    // 790: Pick6 has a table now (no tax); Betr still goes by what its 2-picks paid.
    const t = top(book);
    if (t != null) return { mult: t, taxed: false, source: 'table' };
    const m = paid2[book];
    return m != null ? { mult: m, taxed: false, source: 'yours' } : { mult: 3, taxed: false, source: 'assumed' };
  }
  return null;
}
