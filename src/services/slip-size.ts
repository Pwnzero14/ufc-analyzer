// PASS 684 — slip-size note in Parlay Lab (audit S4).
//
// The Parlay Ledger knows what every settled slip did with its money. Grouped by size
// (2 legs, 3, 4 or more), it can say whether bigger slips have paid for their extra
// legs. Parlay Lab shows one quiet line under YOUR PARLAY once the slip has 4+ legs, and
// only while the ledger's own record says 4+ leg slips have lost money and have done
// worse than 2-leg slips on BOTH halves of the ledger (older and newer slips), so a
// streak in one stretch can't put it there. The numbers are read from the ledger each
// time it renders and change as it does; nothing here changes a slip.
//
// Pure, so it can be checked without Chrome.

export const SLIP_SIZE_KEY = 'slip_size_record_v1';
/** Settled money slips each size needs before the note can show. */
export const SLIP_SIZE_MIN_N = 15;
/** The slip size the note shows from. */
export const SLIP_SIZE_BIG = 4;

export type SlipSizeBucket = '2' | '3' | '4+';
export const SLIP_SIZE_BUCKETS: readonly SlipSizeBucket[] = ['2', '3', '4+'];

/** Only what this module reads from a Parlay Ledger row. */
export interface SlipSizeRow { n: number; outcome: string; stake: number | null; pl: number | null; placedAt: number }
export interface SlipSizeCell { slips: number; cashed: number; staked: number; net: number }
export type SlipSizeCells = Record<SlipSizeBucket, SlipSizeCell>;
export interface SlipSizeRecord { cells: SlipSizeCells; older: SlipSizeCells; newer: SlipSizeCells; from: number; to: number }

const bucketOf = (n: number): SlipSizeBucket | null => (n >= SLIP_SIZE_BIG ? '4+' : n === 3 ? '3' : n === 2 ? '2' : null);
const empty = (): SlipSizeCells => ({ '2': { slips: 0, cashed: 0, staked: 0, net: 0 }, '3': { slips: 0, cashed: 0, staked: 0, net: 0 }, '4+': { slips: 0, cashed: 0, staked: 0, net: 0 } });
const round2 = (x: number): number => Math.round(x * 100) / 100;

/** The ledger's settled slips with a stake and a known P&L, by size, overall and by
 *  half (oldest half of the slips by placement time, then the newest). Null when none. */
export function slipSizeRecord(rows: SlipSizeRow[] | null | undefined): SlipSizeRecord | null {
  if (!Array.isArray(rows)) return null;
  const money = rows
    .filter(r => r && (r.outcome === 'hit' || r.outcome === 'miss') && r.stake != null && r.stake > 0 && r.pl != null && Number.isFinite(r.pl) && bucketOf(r.n) != null)
    .sort((a, b) => (a.placedAt || 0) - (b.placedAt || 0));
  if (!money.length) return null;
  const cells = empty(), older = empty(), newer = empty();
  const half = Math.floor(money.length / 2);
  money.forEach((r, i) => {
    const b = bucketOf(r.n)!;
    for (const c of [cells, i < half ? older : newer]) {
      const x = c[b];
      x.slips++; if (r.outcome === 'hit') x.cashed++;
      x.staked = round2(x.staked + (r.stake as number)); x.net = round2(x.net + (r.pl as number));
    }
  });
  return { cells, older, newer, from: money[0].placedAt || 0, to: money[money.length - 1].placedAt || 0 };
}

const roi = (c: SlipSizeCell): number => (c.staked > 0 ? c.net / c.staked : 0);

/** True when the record backs the note: 4+ leg slips have lost money overall, did worse
 *  than 2-leg slips overall and on each half, and both sizes have the sample. */
export function slipSizeBacksNote(rec: SlipSizeRecord | null | undefined): boolean {
  if (!rec) return false;
  const big = rec.cells['4+'], two = rec.cells['2'];
  if (big.slips < SLIP_SIZE_MIN_N || two.slips < SLIP_SIZE_MIN_N) return false;
  if (!(big.net < 0) || !(roi(big) < roi(two))) return false;
  for (const h of [rec.older, rec.newer]) {
    if (!h['4+'].slips || !h['2'].slips || !(roi(h['4+']) < roi(h['2']))) return false;
  }
  return true;
}

/** What one size did, as the note says it: "5 of 62 cashed, −$329 on $1,598". */
export function slipSizeLine(c: SlipSizeCell, money: (x: number) => string): string {
  const sign = c.net >= 0 ? '+' : '−';
  return `${c.cashed} of ${c.slips} cashed, ${sign}$${money(Math.abs(c.net))} on $${money(c.staked)}`;
}
