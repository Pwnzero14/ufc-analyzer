// PASS 765 · 🎟 TRUST SLIPS. For each pick'em book, the legs the learned confidence
// (761, services/lean-trust.ts) rates highest, one per fight, and what a 2-, 3- or
// 4-pick entry of them pays and how often it should cash.
//
// Why TRUST: on 28 real cards it sorted legs where the hand-set confidence barely did
// (legs it rated 80%+ hit 78%, 70-80 hit 72%, 65-70 hit 65%, under 60 about 54%). It
// slightly overstates the top, so a leg's chance here is TRUST pulled 15% of the way
// back toward a coin flip (85 -> 80, 75 -> 71, 65 -> 63), which lands on those hit rates.
//
// One leg per fight, so no two legs ride on the same bout and the legs can be treated
// as independent (same-fight legs are where pick'em entries pull against each other).
// It never changes a lean's side: a leg is the lean's own side on that book's line.
//
// 765b · Scratch swap: a fight where every book pulled a corner's lines (Line Watch's
// AT RISK) is left out, so the next leg moves up; a SHAKY fight (2+ books pulled some
// lines) keeps its leg, flagged, with the best safe leg past the shown ones offered as
// the swap.
//
// Pure: the analyzer hands in the legs and the payout profile.

import { legBreakEven, type PayoutTables, type PayoutTier, type PickemBook, type PickemProfile } from './pickem-ev.js';

/** A lean placeable on one pick'em book, with its learned confidence. */
export interface TsLeg {
  fighter: string; opp: string; stat: string; dir: 'over' | 'under'; line: number; book: PickemBook;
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
  legs: Array<TsLeg & { p: number }>;
  sizes: TsSize[];
  /** The size you play most on this book (from the Parlay Ledger), else 2. */
  usual: number;
  /** The size with the best expected profit. */
  best: number | null;
  /** 765b: the best leg past the shown ones whose fight isn't shaky, to swap in for a shaky leg. */
  bench: (TsLeg & { p: number }) | null;
}

/** Legs under this TRUST aren't offered. */
export const TS_MIN_TRUST = 60;
/** Entry sizes shown. */
export const TS_SIZES = [2, 3, 4] as const;
/** How far TRUST is pulled back toward 50%. */
export const TS_SHRINK = 0.85;

/** The leg's chance to hit, 0-1, from its TRUST percent. */
export const tsChance = (trustPct: number): number => 0.5 + TS_SHRINK * (trustPct / 100 - 0.5);

const fightKey = (a: string, b: string): string => [a, b].map(s => String(s || '').toLowerCase().trim()).sort().join('|');

/** Best leg per fight by chance x multiplier, then best first. For an all-or-nothing
 *  entry the top n of this list is the best n-pick (the product is largest). */
export function rankTsLegs(legs: TsLeg[]): Array<TsLeg & { p: number }> {
  const byFight = new Map<string, TsLeg & { p: number }>();
  const val = (l: TsLeg & { p: number }): number => l.p * (l.mult > 0 ? l.mult : 1);
  for (const l of legs) {
    if (!(l.trust >= TS_MIN_TRUST) || !Number.isFinite(l.line)) continue;
    const x = { ...l, p: tsChance(l.trust) };
    const k = fightKey(l.fighter, l.opp || l.fighter);
    const cur = byFight.get(k);
    if (!cur || val(x) > val(cur)) byFight.set(k, x);
  }
  return [...byFight.values()].sort((a, b) => val(b) - val(a) || b.trust - a.trust);
}

/** Chance of exactly k hits for legs with chances ps (any mix). */
export function hitDist(ps: number[]): number[] {
  let d = [1];
  for (const p of ps) {
    const nx = new Array(d.length + 1).fill(0);
    d.forEach((v, k) => { nx[k] += v * (1 - p); nx[k + 1] += v * p; });
    d = nx;
  }
  return d;
}

/** Expected return (stake-inclusive) of an entry: each hit count's payout times its
 *  chance, with the legs' multipliers scaling the whole payout (how Underdog pays). */
export function entryReturn(tier: PayoutTier, ps: number[], multProduct = 1): number {
  const d = hitDist(ps);
  let r = 0;
  for (const [k, m] of Object.entries(tier)) { const kk = Number(k); if (kk >= 0 && kk < d.length && m > 0) r += d[kk]! * m; }
  return r * multProduct;
}

const fmtX = (m: number): string => `${Math.round(m * 100) / 100}x`;
const tierLabel = (t: PayoutTier, n: number): string =>
  Object.keys(t).map(Number).filter(k => t[k]! > 0).sort((a, b) => b - a).map(k => (k === n ? fmtX(t[k]!) : `${k}/${n} ${fmtX(t[k]!)}`)).join(' · ');

/** The payout table a book's n-pick pays, and where it came from. */
export function tsTier(book: PickemBook, n: number, profile: PickemProfile, payouts: PayoutTables): { tier: PayoutTier; flex: boolean; source: TsSize['source'] } | null {
  const at = (key: string): PayoutTier | null => payouts[key]?.byLegs[n] ?? null;
  if (book === 'underdog') { const t = at('ud_standard'); return t ? { tier: t, flex: false, source: 'table' } : null; }
  if (book === 'prizepicks') {
    const flex = profile.prizepicks.flex && !!at('pp_flex');
    const t = flex ? at('pp_flex') : at('pp_power');
    return t ? { tier: t, flex, source: 'table' } : (at('pp_power') ? { tier: at('pp_power')!, flex: false, source: 'table' } : null);
  }
  const own = at(book);
  if (own) return { tier: own, flex: false, source: 'table' };
  const prof = profile[book];
  if (prof.source === 'yours' && prof.legs === n) return { tier: prof.tier, flex: false, source: 'yours' };
  const cands = [payouts.ud_standard?.byLegs[n]?.[n], payouts.pp_power?.byLegs[n]?.[n]].filter((m): m is number => typeof m === 'number' && m > 1);
  return cands.length ? { tier: { [n]: Math.min(...cands) }, flex: false, source: 'assumed' } : null;
}

/** Every book with two or more trusted legs, best entry first. */
export function buildTrustSlips(legsByBook: Partial<Record<PickemBook, TsLeg[]>>, profile: PickemProfile, payouts: PayoutTables): TsBook[] {
  const out: TsBook[] = [];
  for (const [bk, raw] of Object.entries(legsByBook) as Array<[PickemBook, TsLeg[]]>) {
    const legs = rankTsLegs(raw || []);
    if (legs.length < 2) continue;
    const sizes: TsSize[] = [];
    for (const n of TS_SIZES) {
      if (legs.length < n) break;
      const t = tsTier(bk, n, profile, payouts);
      if (!t) continue;
      const pick = legs.slice(0, n);
      const ps = pick.map(l => l.p);
      const mp = pick.reduce((a, l) => a * (l.mult > 0 ? l.mult : 1), 1);
      const pAll = ps.reduce((a, p) => a * p, 1);
      sizes.push({ n, tier: t.tier, label: tierLabel(t.tier, n), flex: t.flex, source: t.source, pAll, ev: entryReturn(t.tier, ps, mp) - 1 });
    }
    if (!sizes.length) continue;
    const best = sizes.reduce<TsSize | null>((a, s) => (!a || s.ev > a.ev ? s : a), null);
    const top = Math.max(...TS_SIZES);
    out.push({ book: bk, legs: legs.slice(0, top), sizes, usual: profile[bk]?.legs ?? 2, best: best && best.ev > 0 ? best.n : null, bench: legs.slice(top).find(l => !l.shaky) ?? null });
  }
  return out.sort((a, b) => Math.max(...b.sizes.map(s => s.ev)) - Math.max(...a.sizes.map(s => s.ev)));
}

/** The per-leg break-even of an n-pick table, for the tooltip. */
export const tsBreakEven = (tier: PayoutTier, n: number): number | null => legBreakEven(tier, n);

// ── Record: the entries as they stood before the prelims, graded after the card. ──
/** One saved leg: fighter, opponent, stat, side, line, TRUST, UD multiplier, and the result once graded. */
export interface TsLogLeg { f: string; o: string; s: string; d: 'over' | 'under'; l: number; t: number; m: number; h?: boolean | null }
export interface TsLogCard { event: string; date: string; books: Partial<Record<PickemBook, TsLogLeg[]>> }
export type TsLog = Record<string, TsLogCard>;
export interface TsRecordCell { n: number; cashed: number }
export interface TsRecord {
  cards: number;
  legs: { n: number; hit: number };
  /** Entries of each size (the first n legs of a book) that had every leg graded. */
  bySize: Record<number, TsRecordCell>;
}

/** Grades the saved entries. `grade` returns true / false for a settled leg, null otherwise. */
export function tsRecord(log: TsLog, curKey: string, grade: (ek: string, l: TsLogLeg, book: PickemBook) => boolean | null): TsRecord {
  const rec: TsRecord = { cards: 0, legs: { n: 0, hit: 0 }, bySize: {} };
  for (const n of TS_SIZES) rec.bySize[n] = { n: 0, cashed: 0 };
  for (const [ek, card] of Object.entries(log)) {
    if (ek === curKey || !card?.books) continue;
    let any = false;
    for (const [bk, legs] of Object.entries(card.books) as Array<[PickemBook, TsLogLeg[]]>) {
      const hits = (legs || []).map(l => grade(ek, l, bk));
      hits.forEach(h => { if (h != null) { any = true; rec.legs.n++; if (h) rec.legs.hit++; } });
      for (const n of TS_SIZES) {
        const g = hits.slice(0, n);
        if (g.length < n) continue;
        // A leg that lost settles the entry; otherwise every leg needs a result.
        if (g.some(h => h === false)) { rec.bySize[n]!.n++; continue; }
        if (g.every(h => h === true)) { rec.bySize[n]!.n++; rec.bySize[n]!.cashed++; }
      }
    }
    if (any) rec.cards++;
  }
  return rec;
}

// ── 765c · TRUST CHECK: does TRUST keep its promise card by card? ──────────────
// Every lean saved since 761 carries its TRUST. After each card the leans are graded
// on their own line and pooled by band, against the hit rates the 761 test promised
// on 28 unseen cards (80+ hit 78%, 70-79 hit 72%, under 70 about 57%). A band whose
// last three graded cards fell 10+ points short (12+ legs) is flagged: the sign that
// TRUST needs retraining.
export interface TrustLeg { ek: string; date: string; stat: string; trust: number; hit: boolean }
export interface TrustBand { key: string; lo: number; hi: number; exp: number }
export const TRUST_BANDS: TrustBand[] = [
  { key: '80+', lo: 80, hi: 101, exp: 78 },
  { key: '70-79', lo: 70, hi: 80, exp: 72 },
  { key: '<70', lo: 0, hi: 70, exp: 57 },
];
export const TRUST_DRIFT_PTS = 10;
export const TRUST_DRIFT_CARDS = 3;
export const TRUST_DRIFT_MIN_N = 12;
export interface TrustBandCheck extends TrustBand {
  all: { n: number; hit: number };
  recent: { n: number; hit: number };
  /** Per graded card, oldest first. */
  cards: Array<{ ek: string; date: string; n: number; hit: number }>;
  drift: boolean;
}
export function trustBandCheck(legs: TrustLeg[]): { cards: number; bands: TrustBandCheck[] } {
  const dates = new Map<string, string>();
  for (const l of legs) if (!dates.has(l.ek) || l.date > dates.get(l.ek)!) dates.set(l.ek, l.date);
  const order = [...dates.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([ek]) => ek);
  const recentSet = new Set(order.slice(-TRUST_DRIFT_CARDS));
  const bands = TRUST_BANDS.map((b): TrustBandCheck => {
    const mine = legs.filter(l => l.trust >= b.lo && l.trust < b.hi);
    const cell = (xs: TrustLeg[]): { n: number; hit: number } => ({ n: xs.length, hit: xs.filter(x => x.hit).length });
    const recent = cell(mine.filter(l => recentSet.has(l.ek)));
    const cards = order.map(ek => { const xs = mine.filter(l => l.ek === ek); return { ek, date: dates.get(ek)!, ...cell(xs) }; }).filter(c => c.n);
    const drift = recent.n >= TRUST_DRIFT_MIN_N && (recent.hit / recent.n) * 100 < b.exp - TRUST_DRIFT_PTS;
    return { ...b, all: cell(mine), recent, cards, drift };
  });
  return { cards: order.length, bands };
}
