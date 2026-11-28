// ── READY FOR YOUR CALL (tracked Challengers) ───────────────────────────────
// A track-only Challenger (705) is graded like every other one but never promoted,
// so nothing said when one had enough legs to decide on. Once it has CHAL_READY_N
// settled legs where it differs from the live lean (the Promotion Board's 40),
// Archive › Challengers marks it READY FOR YOUR CALL with that record and its record
// by third of its cards. The laptop also saves the list (CHAL_READY_KEY) so the
// morning-after card recap can list it for the grading, each with its same-side base
// (services/challenger-base.ts): how taking its side on every posted line of its stats
// on its cards did, the bar its card's SAME SIDE row shows, and for one that calls
// more than one stat, each stat's record beside that stat's base (its BY STAT row).
// Display only: keeping, dropping or promoting one is his call.
// Pure: no storage, no DOM.

import { PROMO_MIN_N } from '../config/index.js';
import { coinZ } from './fdr.js';
import type { PromoLeg } from './fdr.js';
import { chalStatLabel } from './challenger-base.js';

export const CHAL_READY_N = PROMO_MIN_N;
export const CHAL_READY_KEY = 'challenger_ready_v1';

export interface ChalRec { h: number; n: number }
export type ChalThirds = [ChalRec, ChalRec, ChalRec];
export interface ChalReady {
  /** Hits and legs where it differs from the live lean. */
  h: number; n: number;
  cards: number;
  thirds: ChalThirds;
  /** Thirds where it hit more than it missed. */
  ahead: number;
  /** The newest card in its legs (card time). */
  through: number;
}
export type ChalStatus = 'on' | 'lucky' | 'behind' | 'fail';
export const CHAL_STATUS_LABEL: Record<ChalStatus, string> = { on: 'WINNING', lucky: 'LUCKY?', behind: 'TOO CLOSE', fail: 'LOSING' };

/** The Challengers board's verdict once a Challenger has enough legs: a one-sided z
 *  of 1.28 either way, and WINNING only when the luck gate keeps it. */
export function chalStatus(h: number, n: number, gated: boolean): ChalStatus {
  const z = coinZ(h, n);
  return z >= 1.28 ? (gated ? 'on' : 'lucky') : z <= -1.28 ? 'fail' : 'behind';
}

/** Its legs by third of its cards, oldest first. Card i of N goes to third
 *  min(2, floor(3i/N)), the split the brain's retest uses for a season: 3 cards are
 *  one each, 4 cards go 2, 1, 1. */
export function chalThirds(legs: PromoLeg[]): ChalThirds {
  const ts = new Map<string, number>();
  for (const l of legs) ts.set(l.card, Math.max(ts.get(l.card) ?? -Infinity, Number(l.ts) || 0));
  const order = [...ts.keys()].sort((a, b) => ts.get(a)! - ts.get(b)! || a.localeCompare(b));
  const third = new Map(order.map((c, i) => [c, Math.min(2, Math.floor((i * 3) / order.length))]));
  const out: ChalThirds = [{ h: 0, n: 0 }, { h: 0, n: 0 }, { h: 0, n: 0 }];
  for (const l of legs) {
    const t = out[third.get(l.card)!];
    t.n++;
    if (l.hit) t.h++;
  }
  return out;
}

/** Ahead of the live lean in a third: more hits than misses there. */
export const chalThirdAhead = (t: ChalRec): boolean => t.h * 2 > t.n;

/** Its record once it has `min` legs where it differs from the live lean, else null. */
export function chalReady(legs: PromoLeg[], min: number = CHAL_READY_N): ChalReady | null {
  if (!legs.length || legs.length < min) return null;
  const thirds = chalThirds(legs);
  let h = 0, through = 0;
  for (const l of legs) { if (l.hit) h++; through = Math.max(through, Number(l.ts) || 0); }
  return { h, n: legs.length, cards: new Set(legs.map(l => l.card)).size, thirds, ahead: thirds.filter(chalThirdAhead).length, through };
}

/** One stat and side of its legs as its card's BY STAT row shows it: its hits and legs
 *  with a posted line there, and that part's base rate, 0 to 1. */
export interface ChalBasePart { stat: string; side: 'over' | 'under'; hit: number; legs: number; rate: number }
/** Its same-side base as its card's SAME SIDE row shows it (services/challenger-base.ts). */
export interface ChalBaseSummary {
  /** The base hit rate, 0 to 1. */
  rate: number;
  /** Its rate on the legs with a posted line, minus the base, in whole points. */
  edge: number;
  /** Posted lines graded, and its legs with a posted line to compare. */
  lines: number; legs: number;
  /** Each stat and side, most legs first, when it calls more than one. */
  parts?: ChalBasePart[];
}
export interface ChalReadyEntry extends ChalReady { id: string; tag: string; title: string; status: ChalStatus; base?: ChalBaseSummary }
export interface ChalReadyStore {
  v: 1;
  /** When the laptop counted it. */
  at: number;
  /** Settled results in the archive when it was counted (chalSettledRows): a recap
   *  that sees more knows results came in after the count. */
  settled: number;
  list: ChalReadyEntry[];
}

/** Archive rows with a settled result, read the way the card recap counts them. */
export function chalSettledRows(archive: unknown): number {
  if (!Array.isArray(archive)) return 0;
  let n = 0;
  for (const r of archive as Array<{ result?: unknown } | null>) if (r && r.result != null && Number.isFinite(Number(r.result))) n++;
  return n;
}

/** The saved list, or null when there isn't one. */
export function chalReadyStore(raw: unknown): ChalReadyStore | null {
  const s = raw as Partial<ChalReadyStore> | null;
  if (!s || typeof s !== 'object' || s.v !== 1 || !Array.isArray(s.list)) return null;
  const rec = (x: unknown): x is ChalRec => !!x && typeof x === 'object' && Number.isFinite((x as ChalRec).h) && Number.isFinite((x as ChalRec).n);
  const list = s.list.filter((e): e is ChalReadyEntry => !!e && typeof e.id === 'string' && Number.isFinite(e.h) && Number(e.n) > 0
    && Array.isArray(e.thirds) && e.thirds.length === 3 && e.thirds.every(rec) && e.status in CHAL_STATUS_LABEL)
    // A base that doesn't read drops out on its own, and a split that doesn't add up
    // drops out of its base; the entry stays.
    .map(e => {
      if (e.base === undefined) return e;
      if (!chalBaseOk(e.base, e.n)) { const { base: _drop, ...rest } = e; return rest; }
      if (e.base.parts === undefined || chalPartsOk(e.base.parts, e.base.legs)) return e;
      const { parts: _parts, ...base } = e.base;
      return { ...e, base };
    });
  return { v: 1, at: Number(s.at) || 0, settled: Number(s.settled) || 0, list };
}

function chalBaseOk(b: unknown, n: number): b is ChalBaseSummary {
  const x = b as ChalBaseSummary | null;
  return !!x && typeof x === 'object' && Number.isFinite(x.rate) && x.rate >= 0 && x.rate <= 1 && Number.isFinite(x.edge)
    && Number(x.lines) > 0 && Number(x.legs) > 0 && x.legs <= n;
}

function chalPartsOk(parts: unknown, legs: number): parts is ChalBasePart[] {
  if (!Array.isArray(parts) || !parts.length) return false;
  let sum = 0;
  for (const p of parts as ChalBasePart[]) {
    if (!p || typeof p.stat !== 'string' || (p.side !== 'over' && p.side !== 'under') || !(Number(p.legs) > 0)
      || !Number.isFinite(p.hit) || p.hit < 0 || p.hit > p.legs || !Number.isFinite(p.rate) || p.rate < 0 || p.rate > 1) return false;
    sum += p.legs;
  }
  return sum === legs;
}

/** Its record by stat beside each stat's base, e.g. "SS under 26/57 (46%) against 49%,
 *  FT under 4/24 (17%) against 21%". */
export function chalPartsClause(parts: ChalBasePart[]): string {
  return parts.map(p => `${chalStatLabel(p.stat)} ${p.side} ${p.hit}/${p.legs} (${Math.round((p.hit / p.legs) * 100)}%) against ${Math.round(p.rate * 100)}%`).join(', ');
}

/** Its same-side base for the recap line, e.g. "taking its side on every posted line of
 *  its stats on its cards hit 41% (608 lines), so it did 6 points worse". */
export function chalBaseClause(b: ChalBaseSummary, n: number): string {
  const pts = (v: number) => `${v} point${v === 1 ? '' : 's'}`;
  const did = b.edge > 0 ? `it did ${pts(b.edge)} better` : b.edge < 0 ? `it did ${pts(-b.edge)} worse` : 'it was level with it';
  const on = b.legs < n ? ` on the ${b.legs} of its ${n} legs with a posted line` : '';
  return `taking its side on every posted line of its stats on its cards hit ${Math.round(b.rate * 100)}% (${b.lines} line${b.lines === 1 ? '' : 's'}), so${on} ${did}`;
}

/** One line per ready Challenger, for the card recap. */
export function chalReadyLine(e: ChalReadyEntry): string {
  const th = e.thirds.map(t => (t.n ? `${t.h}/${t.n}` : '—')).join(', ');
  return `${e.tag ? `${e.tag} ` : ''}${e.title || e.id} (\`${e.id}\`): ${e.h}–${e.n - e.h} (${Math.round((e.h / e.n) * 100)}%) where it differs from the live lean, on ${e.cards} card${e.cards === 1 ? '' : 's'} · by third ${th}, ahead in ${e.ahead} of 3 · ${CHAL_STATUS_LABEL[e.status]}${e.base ? ` · same side: ${chalBaseClause(e.base, e.n)}` : ''}${e.base?.parts && e.base.parts.length > 1 ? ` · by stat: ${chalPartsClause(e.base.parts)}` : ''}`;
}
