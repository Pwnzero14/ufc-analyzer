// ── GLOW-UP 611 · Line Watch ────────────────────────────────────────────────
// After each scheduled line fetch the background compares every book's lines for
// this card with the last fetch and records what changed in a way worth a look:
//
//   pulled   a book took a line down (Moicano's UD TD 1.5 on 10-26 left silently)
//   back     a pulled line is up again, at the same number or a new one
//   scratch  every book pulled every line for a fighter (a fight off before news)
//   flip     DraftKings odds on a side crossed + / − at the same line (hammered),
//            or Underdog's cheaper side swapped
//   steam    a big price move on a side at the same line, no flip
//   move     a line moved a long way from where it was last reported (from the
//            opener the first time)
//
// Pure: the background feeds it the stored lines and the card, and saves what it
// returns under LINE_WATCH_KEY. That key syncs to the phone like the rest of
// storage, and the analyzer reads it to draw the Line Watch panel, the card chips
// and the toast. It never writes lines or touches the model.
//
// Guards, because a false "pulled" is worse than a late one:
//   · Only fighters on the upcoming card, and rows priced against a fighter who is
//     not their card opponent are skipped (the analyzer's stale-line rule).
//   · A book+stat whose line count fell by half or more since the last fetch is
//     treated as a feed hiccup: nothing in it is marked pulled that round.
//   · Pick6 is read off its web page and is the patchiest feed, so a Pick6 line has
//     to be missing on two fetches in a row before it counts as pulled.
//   · The background stops calling this 10 minutes before the first fight, when the
//     books start taking lines down as fights begin.
import { fnNormName } from './fight-night.js';
import { cardWeekKey, cardEventName } from './card-week.js';
import type { StoredCard } from './card-week.js';

export const LINE_WATCH_KEY = 'line_watch_v1';
/** Storage keys the background reads for one Line Watch pass. */
export const LINE_WATCH_LINE_KEYS = ['lines_pick6', 'lines_underdog', 'lines_betr', 'lines_prizepicks', 'lines_draftkings_sportsbook'] as const;

export type LwBook = 'p6' | 'ud' | 'pp' | 'betr' | 'dk';
export type LwStat = 'fp' | 'ss' | 'ss_r1' | 'td' | 'ft' | 'ctrl' | 'kd';
export type LwKind = 'pulled' | 'back' | 'scratch' | 'flip' | 'steam' | 'move';
export type LwSide = 'over' | 'under';

export const LW_BOOK_LABEL: Record<LwBook, string> = { p6: 'P6', ud: 'UD', pp: 'PP', betr: 'BT', dk: 'DK' };
export const LW_STAT_LABEL: Record<LwStat, string> = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ft: 'FT', ctrl: 'CTRL', kd: 'KD' };
const BOOK_BY_KEY: Record<string, LwBook> = {
  lines_pick6: 'p6', lines_underdog: 'ud', lines_betr: 'betr', lines_prizepicks: 'pp', lines_draftkings_sportsbook: 'dk',
};

/** One posted line as this fetch saw it. Prices: DK American odds, UD multipliers (1 = standard). */
export interface LwObs {
  f: string;        // normalized card spelling (fnNormName), the join key everywhere
  name: string;     // card spelling as UFCStats writes it, for display
  opp: string;      // opponent, card spelling
  s: LwStat;
  b: LwBook;
  line: number;
  over: number | null;
  under: number | null;
}

/** Per fighter|stat|book memory between fetches. */
export interface LwKey {
  f: string; name: string; opp: string; s: LwStat; b: LwBook;
  line: number; over: number | null; under: number | null;
  open: number;          // first number this card's watch saw
  seen: number;          // last fetch that had it
  gone: number;          // 0 while posted; else when the watch called it pulled
  miss: number;          // fetches in a row it has been missing (Pick6 needs 2)
  ref: number;           // the line a 'move' is measured from (open, then each reported move)
  pxO: number | null;    // price reference at the current line (reset when the line changes)
  pxU: number | null;
}

export interface LwEvent {
  id: string;
  at: number;
  kind: LwKind;
  f: string; name: string; opp: string;
  s: LwStat | null;     // null on a scratch
  b: LwBook | null;     // null on a scratch
  from?: number | null; // line before (pulled: the number taken down)
  to?: number | null;   // line now
  open?: number | null;
  side?: LwSide;        // flip / steam: the side the money went to
  pxFrom?: number | null;
  pxTo?: number | null;
  opxFrom?: number | null; // the other side's price, before and after
  opxTo?: number | null;
  books?: LwBook[];     // scratch: books that had him; move: other books that moved the same way
  awayMin?: number;     // back: minutes it was down
}

export interface LwState {
  v: 1;
  card: string;          // cardWeekKey|date
  event: string;
  startedAt: number;
  at: number;            // last pass
  runs: number;
  keys: Record<string, LwKey>;
  counts: Record<string, number>;  // book|stat → lines posted last pass
  thin: string[];        // book|stat feeds skipped as hiccups on the last pass
  events: LwEvent[];     // oldest first, capped
}

/** Compare a posted control line only to the first capture at that same book and matchup. */
export function ctrlBookMove(watch: LwState | null, card: string, fighter: string, opponent: string,
  book: 'p6' | 'pp', posted: number): { from: number; seconds: number } | null {
  if (!watch || !card || watch.card !== card || !fighter || !opponent) return null;
  const k = watch.keys[`${fighter}|ctrl|${book}`];
  if (!k || k.gone || k.miss || !lwSameFighter(fnNormName(k.opp), fnNormName(opponent)) ||
      k.line !== posted || !Number.isFinite(k.open) || k.open <= 0) return null;
  const seconds = Math.round(posted * 60) - Math.round(k.open * 60);
  return seconds ? { from: k.open, seconds } : null;
}

const MAX_EVENTS = 200;
const PRICED: Partial<Record<LwBook, 'american' | 'mult'>> = { dk: 'american', ud: 'mult' };
const MISSES_TO_PULL: Partial<Record<LwBook, number>> = { p6: 2 };
const THIN_SHARE = 0.5;     // a feed below half its last count is a hiccup, not a mass pull
const THIN_MIN_PREV = 3;    // ...when it had at least this many lines to begin with
const FLIP_MIN_PP = 0.04;   // DK: a +/− flip needs the side's implied chance to move 4 points
const STEAM_MIN_PP = 0.08;  // DK: 8 points without a flip
const UD_STEAM = 0.10;      // UD: a side's multiplier moving 10%
const UD_FLIP_GAP = 0.05;   // UD: the cheaper side swaps, and the sides end 5% apart

const PLAUSIBLE: Record<LwStat, [number, number]> = {
  fp: [5, 260], ss: [3, 260], ss_r1: [0.5, 90], td: [0, 15], ft: [0.5, 25.5], ctrl: [0, 25.5], kd: [0, 3.5],
};
// [stat, line field, over price field, under price field]. FP falls back to `line`.
const FIELDS: Array<[LwStat, string, string, string]> = [
  ['fp', 'line_fp', '', ''],
  ['ss', 'line_ss', 'ss', 'ss'],
  ['ss_r1', 'line_ss_r1', 'ss_r1', 'ss_r1'],
  ['td', 'line_td', 'td', 'td'],
  ['ft', 'line_ft', 'ft', 'ft'],
  ['ctrl', 'line_ctrl', 'ctrl', 'ctrl'],
  ['kd', 'line_kd', '', ''],
];

/** How far a line has to travel from its last reported number to be a major move. */
export function majorMove(stat: LwStat, open: number): number {
  const a = Math.abs(open);
  switch (stat) {
    case 'fp': return Math.max(5, a * 0.08);
    case 'ss': return Math.max(5, a * 0.10);
    case 'ss_r1': return Math.max(3, a * 0.15);
    case 'td': return 1;
    case 'ft': return 2;
    case 'ctrl': return 1.5;
    case 'kd': return 1;
  }
}
/** The smallest move another book needs to count as moving the same way. */
const AGREE_MIN: Record<LwStat, number> = { fp: 1, ss: 1, ss_r1: 0.5, td: 0.5, ft: 0.5, ctrl: 0.5, kd: 0.5 };

const num = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
/** DK American odds → the implied chance of that side. */
export function impliedFromAmerican(o: number): number {
  return o < 0 ? -o / (-o + 100) : 100 / (o + 100);
}
export function fmtAmerican(o: number | null | undefined): string {
  if (o == null || !Number.isFinite(o)) return '—';
  return o > 0 ? `+${Math.round(o)}` : `−${Math.abs(Math.round(o))}`;
}
export function fmtMult(m: number | null | undefined): string {
  if (m == null || !Number.isFinite(m)) return '—';
  return `${(Math.round(m * 100) / 100).toString()}x`;
}
export function fmtPrice(b: LwBook | null | undefined, p: number | null | undefined): string {
  return b === 'dk' ? fmtAmerican(p) : fmtMult(p);
}

/** Same person: exact, a shared surname and first initial, a two-name swap, or one
 *  name's words inside the other's in order (Norma Dumont / Norma Dumont Viana). */
export function lwSameFighter(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const ap = a.split(' '), bp = b.split(' ');
  if (ap[ap.length - 1] === bp[bp.length - 1] && ap[0][0] === bp[0][0]) return true;
  if (ap.length === 2 && bp.length === 2 && ap[0] === bp[1] && ap[1] === bp[0]) return true;
  const [s, l] = ap.length <= bp.length ? [ap, bp] : [bp, ap];
  let li = 0, hit = 0;
  for (const w of s) {
    while (li < l.length && l[li] !== w) li++;
    if (li >= l.length) break;
    hit++; li++;
  }
  return hit === s.length && hit >= 2;
}

interface CardSide { f: string; name: string; opp: string; oppKey: string }
export interface LwCard { key: string; event: string; sides: CardSide[] }

/** The upcoming card as Line Watch needs it, or null without one. */
export function lwCardFrom(raw: unknown): LwCard | null {
  let card = raw as StoredCard;
  if (typeof raw === 'string') { try { card = JSON.parse(raw) as StoredCard; } catch { return null; } }
  if (!card || !card.event || !Array.isArray(card.fighters) || !card.fighters.length) return null;
  const sides: CardSide[] = [];
  for (const p of card.fighters) {
    if (!p?.f1 || !p?.f2) continue;
    const a = fnNormName(p.f1), b = fnNormName(p.f2);
    if (!a || !b) continue;
    sides.push({ f: a, name: p.f1, opp: p.f2, oppKey: b }, { f: b, name: p.f2, opp: p.f1, oppKey: a });
  }
  if (!sides.length) return null;
  const event = cardEventName(card.event, card.fighters);
  return { key: `${cardWeekKey(event)}|${String(card.date || '').trim()}`, event, sides };
}

/** The card fighter a book's row belongs to, or null when none or more than one fits. */
function cardSideFor(card: LwCard, rowName: string): CardSide | null {
  const n = fnNormName(rowName);
  if (!n) return null;
  const exact = card.sides.find(s => s.f === n);
  if (exact) return exact;
  const fits = card.sides.filter(s => lwSameFighter(s.f, n));
  return fits.length === 1 ? fits[0] : null;
}

/** A row priced against someone other than the fighter's card opponent. */
function pricedVsSomeoneElse(side: CardSide, rawOpp: unknown): boolean {
  if (typeof rawOpp !== 'string') return false;
  const cleaned = rawOpp.replace(/^\s*vs\.?\s*/i, '').replace(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b.*$/i, '').replace(/\b\d{1,2}:\d{2}.*$/i, '').trim();
  const o = fnNormName(cleaned);
  if (!o || o.split(' ').length < 2) return false;
  if (lwSameFighter(o, side.oppKey)) return false;
  // Words in common (a surname, a first name) are enough to give it the benefit
  // of the doubt; only a clearly different person is skipped.
  const ow = new Set(side.oppKey.split(' '));
  return !o.split(' ').some(w => w.length > 2 && ow.has(w));
}

/** Every posted line on the card, one per fighter|stat|book. */
export function buildObservations(stored: Record<string, unknown>, card: LwCard, options?: { includeLowSs?: boolean }): LwObs[] {
  const out = new Map<string, LwObs>();
  for (const key of LINE_WATCH_LINE_KEYS) {
    const b = BOOK_BY_KEY[key];
    const payload = stored[key] as { fighters?: Array<Record<string, unknown>> } | null | undefined;
    const rows = Array.isArray(payload?.fighters) ? payload!.fighters! : [];
    const priced = PRICED[b];
    for (const row of rows) {
      if (!row || typeof row.name !== 'string') continue;
      const side = cardSideFor(card, row.name);
      if (!side || pricedVsSomeoneElse(side, row.opponent)) continue;
      for (const [s, field, po, pu] of FIELDS) {
        if (b === 'dk' && s === 'fp') continue;
        const raw = s === 'fp' ? (num(row[field]) ?? num(row.line)) : num(row[field]);
        if (raw == null) continue;
        const [min, hi] = PLAUSIBLE[s];
        const lo = s === 'ss' && options?.includeLowSs ? Number.EPSILON : min;
        if (raw < lo || raw > hi) continue;
        let over: number | null = null, under: number | null = null;
        if (priced === 'american' && po) { over = num(row[`${po}_over_odds`]); under = num(row[`${pu}_under_odds`]); }
        else if (priced === 'mult' && po) { over = num(row[`ud_${po}_over_mult`]); under = num(row[`ud_${pu}_under_mult`]); }
        const k = `${side.f}|${s}|${b}`;
        if (!out.has(k)) out.set(k, { f: side.f, name: side.name, opp: side.opp, s, b, line: raw, over, under });
      }
    }
  }
  return [...out.values()];
}

/** The side the money went to, and the kind of price event, or null when the price hasn't moved enough. */
function priceEvent(b: LwBook, refO: number | null, refU: number | null, o: number | null, u: number | null):
  { kind: 'flip' | 'steam'; side: LwSide; from: number | null; to: number | null; ofrom: number | null; oto: number | null } | null {
  if (b === 'dk') {
    // Either side crossing + / − counts (an over hammered to −130, or an under
    // drifting to +125 because the money went to the over). The alert names the
    // side the money went TO: the one whose implied chance rose, or the other
    // side of the one whose chance fell.
    const dO = refO != null && o != null ? impliedFromAmerican(o) - impliedFromAmerican(refO) : null;
    const dU = refU != null && u != null ? impliedFromAmerican(u) - impliedFromAmerican(refU) : null;
    const flipO = dO != null && refO != null && o != null && (refO > 0) !== (o > 0) && Math.abs(dO) >= FLIP_MIN_PP;
    const flipU = dU != null && refU != null && u != null && (refU > 0) !== (u > 0) && Math.abs(dU) >= FLIP_MIN_PP;
    const big = Math.max(Math.abs(dO ?? 0), Math.abs(dU ?? 0));
    const kind = flipO || flipU ? 'flip' : big >= STEAM_MIN_PP ? 'steam' : null;
    if (!kind) return null;
    // Money side: the larger of "over got pricier" and "under got cheaper" (and vice versa).
    const toOver = Math.max(dO ?? -Infinity, dU != null ? -dU : -Infinity);
    const toUnder = Math.max(dU ?? -Infinity, dO != null ? -dO : -Infinity);
    const side: LwSide = toOver >= toUnder ? 'over' : 'under';
    return side === 'over'
      ? { kind, side, from: refO, to: o, ofrom: refU, oto: u }
      : { kind, side, from: refU, to: u, ofrom: refO, oto: o };
  }
  if (b === 'ud') {
    // Underdog pays less on the side it thinks is likelier: a lower multiplier is the favourite.
    if (refO != null && refU != null && o != null && u != null) {
      const before = refO < refU ? 'over' : refO > refU ? 'under' : null;
      const now = o < u ? 'over' : o > u ? 'under' : null;
      if (before && now && before !== now && Math.abs(o - u) / Math.max(o, u) >= UD_FLIP_GAP) {
        return now === 'over'
          ? { kind: 'flip', side: 'over', from: refO, to: o, ofrom: refU, oto: u }
          : { kind: 'flip', side: 'under', from: refU, to: u, ofrom: refO, oto: o };
      }
    }
    let best: { side: LwSide; d: number } | null = null;
    for (const [side, r, c] of [['over', refO, o], ['under', refU, u]] as Array<[LwSide, number | null, number | null]>) {
      if (r == null || c == null || r <= 0 || c >= r) continue; // the side that got cheaper
      const d = 1 - c / r;
      if (d >= UD_STEAM && (!best || d > best.d)) best = { side, d };
    }
    if (!best) return null;
    return best.side === 'over'
      ? { kind: 'steam', side: 'over', from: refO, to: o, ofrom: refU, oto: u }
      : { kind: 'steam', side: 'under', from: refU, to: u, ofrom: refO, oto: o };
  }
  return null;
}

function emptyState(card: LwCard, now: number): LwState {
  return { v: 1, card: card.key, event: card.event, startedAt: now, at: now, runs: 0, keys: {}, counts: {}, thin: [], events: [] };
}

/** True for a stored value this module wrote. */
export function isLineWatchState(v: unknown): v is LwState {
  const s = v as LwState | null;
  return !!s && s.v === 1 && typeof s.card === 'string' && !!s.keys && Array.isArray(s.events);
}

/**
 * One pass. Returns the next state and the events this pass added (also appended
 * to state.events). The first pass for a card only records where every line
 * stands: nothing is "pulled" or "moved" relative to a fetch the watch never saw.
 */
export function stepLineWatch(prevRaw: unknown, obs: LwObs[], card: LwCard, now: number): { state: LwState; fresh: LwEvent[] } {
  const prev = isLineWatchState(prevRaw) && prevRaw.card === card.key ? prevRaw : null;
  const state: LwState = prev
    ? { ...prev, keys: { ...prev.keys }, events: [...prev.events], event: card.event }
    : emptyState(card, now);
  const fresh: LwEvent[] = [];
  const seed = !prev || state.runs === 0;

  const counts: Record<string, number> = {};
  const present = new Map<string, LwObs>();
  for (const o of obs) {
    const k = `${o.f}|${o.s}|${o.b}`;
    present.set(k, o);
    counts[`${o.b}|${o.s}`] = (counts[`${o.b}|${o.s}`] || 0) + 1;
    counts[`${o.b}|*`] = (counts[`${o.b}|*`] || 0) + 1;
  }
  // A feed that came back with half its lines or fewer: per stat, or the whole book.
  const thin = new Set<string>();
  for (const [bs, before] of Object.entries(state.counts || {})) {
    if (before >= THIN_MIN_PREV && (counts[bs] || 0) < before * THIN_SHARE) thin.add(bs);
  }
  const isThin = (b: LwBook, s: LwStat): boolean => thin.has(`${b}|${s}`) || thin.has(`${b}|*`);
  const push = (e: Omit<LwEvent, 'id' | 'at'>): void => {
    const ev: LwEvent = { id: `${now.toString(36)}-${fresh.length}`, at: now, ...e };
    fresh.push(ev);
  };

  // Lines posted this fetch.
  for (const [k, o] of present) {
    const st = state.keys[k];
    // A replacement opponent opens a new control market, not a move from the old fight.
    if (!st || (o.s === 'ctrl' && (o.b === 'p6' || o.b === 'pp') && !lwSameFighter(fnNormName(st.opp), fnNormName(o.opp)))) {
      state.keys[k] = { f: o.f, name: o.name, opp: o.opp, s: o.s, b: o.b, line: o.line, over: o.over, under: o.under, open: o.line, seen: now, gone: 0, miss: 0, ref: o.line, pxO: o.over, pxU: o.under };
      continue;
    }
    const next: LwKey = { ...st, name: o.name, opp: o.opp, seen: now, miss: 0 };
    if (st.gone) {
      // One event for a return, whatever number and prices it came back at.
      if (!seed) push({ kind: 'back', f: o.f, name: o.name, opp: o.opp, s: o.s, b: o.b, from: st.line, to: o.line, open: st.open, awayMin: Math.max(0, Math.round((now - st.gone) / 60000)) });
      if (Math.abs(o.line - st.ref) >= majorMove(o.s, st.open)) next.ref = o.line;
      state.keys[k] = { ...next, gone: 0, line: o.line, over: o.over, under: o.under, pxO: o.over, pxU: o.under };
      continue;
    }
    if (o.line !== st.line) {
      next.pxO = o.over; next.pxU = o.under; // a new number re-prices both sides
      const d = o.line - st.ref;
      if (Math.abs(d) >= majorMove(o.s, st.open)) {
        const agree: LwBook[] = [];
        for (const other of present.values()) {
          if (other.f !== o.f || other.s !== o.s || other.b === o.b) continue;
          const os = state.keys[`${other.f}|${other.s}|${other.b}`];
          if (!os) continue;
          const od = other.line - os.open;
          if (Math.abs(od) >= AGREE_MIN[o.s] && Math.sign(od) === Math.sign(d)) agree.push(other.b);
        }
        if (!seed) push({ kind: 'move', f: o.f, name: o.name, opp: o.opp, s: o.s, b: o.b, from: st.ref, to: o.line, open: st.open, books: agree.length ? agree : undefined });
        next.ref = o.line;
      }
    } else if (PRICED[o.b]) {
      if (next.pxO == null) next.pxO = o.over;
      if (next.pxU == null) next.pxU = o.under;
      const pe = priceEvent(o.b, next.pxO, next.pxU, o.over, o.under);
      if (pe) {
        if (!seed) push({ kind: pe.kind, f: o.f, name: o.name, opp: o.opp, s: o.s, b: o.b, to: o.line, side: pe.side, pxFrom: pe.from, pxTo: pe.to, opxFrom: pe.ofrom, opxTo: pe.oto });
        next.pxO = o.over; next.pxU = o.under;
      }
    }
    next.line = o.line; next.over = o.over; next.under = o.under;
    state.keys[k] = next;
  }

  // Lines missing this fetch.
  const missingBy = new Map<string, string[]>();
  for (const [k, st] of Object.entries(state.keys)) {
    if (present.has(k) || st.gone) continue;
    if (isThin(st.b, st.s)) continue;
    state.keys[k] = { ...st, miss: st.miss + 1 };
    const list = missingBy.get(st.f) || [];
    list.push(k);
    missingBy.set(st.f, list);
  }
  for (const [f, missing] of missingBy) {
    const all = Object.entries(state.keys).filter(([, st]) => st.f === f && !st.gone);
    const books = [...new Set(all.map(([, st]) => st.b))];
    const whole = missing.length === all.length && all.length >= 3 && books.length >= 2;
    if (whole) {
      const st0 = state.keys[missing[0]];
      if (!seed) push({ kind: 'scratch', f, name: st0.name, opp: st0.opp, s: null, b: null, books });
      for (const k of missing) state.keys[k] = { ...state.keys[k], gone: now };
      continue;
    }
    for (const k of missing) {
      const st = state.keys[k];
      if (st.miss < (MISSES_TO_PULL[st.b] || 1)) continue;
      if (!seed) push({ kind: 'pulled', f: st.f, name: st.name, opp: st.opp, s: st.s, b: st.b, from: st.line, open: st.open });
      state.keys[k] = { ...st, gone: now };
    }
  }

  // A thin feed keeps its old count, so one bad fetch can't lower the bar for the next.
  for (const bs of Object.keys(state.counts || {})) {
    if (thin.has(bs) || thin.has(`${bs.split('|')[0]}|*`)) counts[bs] = state.counts[bs];
  }
  state.counts = counts;
  state.thin = [...thin];
  state.at = now;
  state.runs = (state.runs || 0) + 1;
  state.events = [...state.events, ...fresh].slice(-MAX_EVENTS);
  return { state, fresh };
}

/** One line of plain text for an event: the toast, the tooltip, the background log. */
export function describeLineWatchEvent(e: LwEvent): string {
  const who = e.name;
  const book = e.b ? LW_BOOK_LABEL[e.b] : '';
  const stat = e.s ? LW_STAT_LABEL[e.s] : '';
  switch (e.kind) {
    case 'pulled': return `${book} pulled ${who} ${stat} ${e.from ?? ''}`.trim();
    case 'back': return `${book} put ${who} ${stat} back up at ${e.to}${e.from != null && e.from !== e.to ? ` (was ${e.from})` : ''}`;
    case 'scratch': return `Every book pulled ${who}'s lines (vs ${e.opp}): check the fight is still on`;
    case 'flip':
    case 'steam': {
      const other = e.side === 'over' ? 'UNDER' : 'OVER';
      const otherPx = e.opxFrom != null && e.opxTo != null && e.opxFrom !== e.opxTo ? ` (${other} ${fmtPrice(e.b, e.opxFrom)} → ${fmtPrice(e.b, e.opxTo)})` : '';
      const mainPx = e.pxFrom != null && e.pxTo != null ? `: ${fmtPrice(e.b, e.pxFrom)} → ${fmtPrice(e.b, e.pxTo)}` : '';
      return `${book} ${who} ${stat} ${e.to}: money on the ${(e.side || '').toUpperCase()}${mainPx}${otherPx}`;
    }
    case 'move': return `${book} ${who} ${stat} ${e.from} → ${e.to}${e.open != null && e.open !== e.from ? ` (opened ${e.open})` : ''}`;
  }
}
