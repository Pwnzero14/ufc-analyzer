// GLOW-UP 556h — Fight night tracker.
// One card's bets in the order the fights happen: every leg you hold (straight
// bets and every slip's legs, one row per bet), each graded from the archive the
// live settle fills every 5 minutes during a card, the slips as cashed / alive /
// busted, and the night's money. Pure: it reads raw storage values, so the
// analyzer's window and the background's live feed for the phone (pushed after
// each live settle) build the same thing.
//
// Grading copies the ledgers' resolver (renderArchivePanel's resolveVsArchive):
// the card's archive rows by the two-surname event key, the first row per
// fighter and prop type in archive order, a stored ledger grade when the archive
// has nothing, and over hits only above the line, under only below it.
import { NAME_ALIASES, foldLetters } from '../config/index.js';
import { cardWeekKey, cardEventName, cardDateMs } from './card-week.js';
import type { StoredCard } from './card-week.js';
import { outcomeKind, gradeOutcome, shownOutcomeLabel } from './outcome-bets.js';
import { LIVE_ROUNDS_KEY, liveRead } from './live-pace.js';
import type { FnLive, LiveRoundsState } from './live-pace.js';

/** Storage keys buildFightNight reads. */
export const FIGHT_NIGHT_KEYS = ['upcoming_ufc_card', 'last_completed_ufc_card', 'best_picks_placed_v1', 'parlay_placed_v1', 'prop_archive_v1', LIVE_ROUNDS_KEY];

export type FnOutcome = 'hit' | 'miss' | 'pending';
export interface FnLeg {
  fighter: string; opp: string | null; stat: string; label: string; dir: 'OVER' | 'UNDER';
  line: number | null; book: string | null; bookLabel: string;
  /** 557b: an outcome bet's round set or wording (services/outcome-bets.ts). */
  pick?: string;
  outcome: FnOutcome; actual: number | null;
  /** Slips holding this exact leg, and its own money when it is a straight bet. */
  slips: number; stake: number | null; payout: number | null; returned: number | null;
  /** The opponent on the bet isn't the one on the card: the original bout fell off. */
  oppChanged?: boolean;
  /** 566: the fight in progress, from the rounds UFCStats has posted (services/live-pace.ts). */
  live?: FnLive;
}
export interface FnBout { no: number; f1: string; f2: string; rounds: number; done: boolean; legs: FnLeg[] }
export interface FnSlip {
  id: string; book: string | null; bookLabel: string; n: number; hits: number; misses: number;
  stake: number | null; payout: number | null; returned: number | null;
  state: 'cashed' | 'dead' | 'alive' | 'open' | 'void';
  /** Fighters still to land, and the legs that missed. */
  left: string[]; missed: string[];
}
export interface FightNightState {
  v: 1; at: number; event: string; key: string; date: string; ts: number;
  /** The card's day through noon the next day. */
  live: boolean;
  /** Every bout, first fight of the night first; legs not on the card go to `off`. */
  bouts: FnBout[]; off: FnLeg[]; slips: FnSlip[];
  fights: number; done: number;
  /** The first fight without a result, once any fight has one. */
  next: number | null;
  money: { net: number; settled: number; riding: number; ridingWin: number; bets: number };
}

type PlacedRec = { name?: string; pretty?: string; dir?: string; source?: string; pick?: string; statLabel?: string; line?: number | null; book?: string | null; bookLabel?: string; opponent?: string | null; stake?: number; payout?: number; returned?: number; outcome?: 'hit' | 'miss'; actual?: number | null };
type SlipLeg = { fighter?: string; opponent?: string | null; dir?: string; stat?: string; pick?: string; result?: 'hit' | 'miss'; statLabel?: string; line?: number | null; book?: string | null; bookLabel?: string };
type Slip = { id?: string; legs?: SlipLeg[]; stake?: number; payout?: number; returned?: number; voidedAt?: number };
type ArchiveRow = { event?: string; fighter?: string; propType?: string; result?: number | null; date?: string };
type Card = { event: string; key: string; ts: number; date: string; bouts: Array<{ f1: string; f2: string; rounds: number }> };

const STAT_LABEL: Record<string, string> = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', td_most: 'MOST TD', ft: 'FT', ctrl: 'CTRL', kd: 'KD', ko: 'KO', sub: 'SUB', dec: 'DEC' };
const LIVE_AFTER_MS = 36 * 3_600_000;
const num = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** The analyzer's normalizeName (nameBaseForm, then NAME_ALIASES), lowercased. */
export function fnNormName(name: string | null | undefined): string {
  if (!name || name === 'null' || name === 'undefined') return '';
  let n = String(name).replace(/[​-‍﻿­]/g, '').trim();
  n = foldLetters(n).normalize('NFD').replace(/[̀-ͯ]/g, '');
  n = n.replace(/\([^)]*\)/g, ' ');
  n = n.replace(/\./g, '').replace(/-/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();
  n = n.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  return (NAME_ALIASES[n] || n).toLowerCase();
}

/** Same person: exact, same surname and first initial, or a two-name swap ("Yan Xiaonan"). */
function sameFighter(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const ap = a.split(' '), bp = b.split(' ');
  if (ap[ap.length - 1] === bp[bp.length - 1] && ap[0][0] === bp[0][0]) return true;
  return ap.length === 2 && bp.length === 2 && ap[0] === bp[1] && ap[1] === bp[0];
}

/** The ledgers' propTypesFor: archive prop types for a bet's stat, in priority order. */
function propTypesFor(stat: string, book: string | null): string[] {
  if (stat === 'fp') return book === 'prizepicks' ? ['Fantasy_PP', 'Fantasy'] : ['Fantasy', 'Fantasy_PP'];
  if (stat === 'ss') return ['SS'];
  if (stat === 'ss_r1') return ['SS_R1'];
  if (stat === 'td' || stat === 'td_most') return ['TD'];
  if (stat === 'ft') return ['FightTime'];
  if (stat === 'ctrl') return ['ctrl', 'Control'];
  if (stat === 'kd') return ['KD'];
  if (stat === 'ko') return ['KO'];
  if (stat === 'sub') return ['SUB'];
  if (stat === 'dec') return ['DEC'];
  return [];
}

/** The analyzer's normalizeArchiveResult: FT and CTRL rows once stored seconds. */
function archiveResult(propType: string, result: number): number {
  if ((propType === 'FightTime' || propType === 'Control') && result > 25) return result / 60;
  return result;
}

function toCard(c: StoredCard): Card | null {
  if (!c?.event || !c.date) return null;
  const ts = cardDateMs(c.date);
  if (!Number.isFinite(ts)) return null;
  const event = cardEventName(c.event, c.fighters);
  const bouts = (c.fighters || []).filter(f => f && f.f1 && f.f2).map(f => ({ f1: f.f1, f2: f.f2, rounds: f.scheduledRounds === 5 ? 5 : 3 }));
  return { event, key: cardWeekKey(event), ts, date: c.date, bouts };
}

/** Ledger entries (placed legs or slips) filed under any spelling of this card. */
function onCard<T>(all: unknown, key: string): T[] {
  if (!all || typeof all !== 'object' || Array.isArray(all)) return [];
  const out: T[] = [];
  for (const [evKey, v] of Object.entries(all as Record<string, unknown>)) {
    if (cardWeekKey(evKey) !== key || !v || typeof v !== 'object') continue;
    if (Array.isArray(v)) out.push(...(v as T[]).filter(Boolean));
    else out.push(...(Object.values(v as Record<string, T>).filter(Boolean)));
  }
  return out;
}

/** Which card the tracker follows: one on its day (or the morning after) that you
 *  bet on, else the upcoming card you bet on, else a card from the last 3 days you
 *  bet on, else the upcoming card with nothing on it yet. */
function pickCard(raw: Record<string, unknown>, now: number): Card | null {
  const cards = [toCard(raw['upcoming_ufc_card'] as StoredCard), toCard(raw['last_completed_ufc_card'] as StoredCard)]
    .filter((c): c is Card => c != null)
    .sort((a, b) => b.ts - a.ts);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const bet = (c: Card): boolean => onCard(raw['best_picks_placed_v1'], c.key).length > 0 || onCard(raw['parlay_placed_v1'], c.key).length > 0;
  return cards.find(c => c.ts <= now && now < c.ts + LIVE_AFTER_MS && bet(c))
    || cards.find(c => c.ts >= today.getTime() && bet(c))
    || cards.find(c => c.ts < today.getTime() && now - c.ts < 3 * 86_400_000 && bet(c))
    || cards.find(c => c.ts >= today.getTime())
    || null;
}

export function buildFightNight(raw: Record<string, unknown>, now = Date.now()): FightNightState | null {
  const card = pickCard(raw, now);
  if (!card) return null;

  // The card's graded archive rows, first row per fighter and prop type.
  const keyOf = new Map<string, string>();
  const idx = new Map<string, number>();
  const graded = new Set<string>();
  const rows = Array.isArray(raw['prop_archive_v1']) ? raw['prop_archive_v1'] as ArchiveRow[] : [];
  for (const r of rows) {
    const ev = String(r?.event || '');
    let k = keyOf.get(ev);
    if (k === undefined) { k = cardWeekKey(ev); keyOf.set(ev, k); }
    if (k !== card.key) continue;
    const res = num(r.result);
    if (res == null) continue;
    const at = Date.parse(String(r.date || ''));
    if (!Number.isFinite(at) || at > now) continue;
    const who = fnNormName(r.fighter);
    if (!who) continue;
    graded.add(who);
    const ik = `${who}|${String(r.propType)}`;
    if (!idx.has(ik)) idx.set(ik, archiveResult(String(r.propType), res));
  }
  const actualOf = (fighter: string, stat: string, book: string | null): number | null => {
    const who = fnNormName(fighter);
    for (const pt of propTypesFor(stat, book)) {
      const v = idx.get(`${who}|${pt}`);
      if (v != null) return v;
    }
    return null;
  };
  const grade = (l: { fighter: string; opp: string | null; stat: string; dir: 'OVER' | 'UNDER'; line: number | null; book: string | null; pick?: string }, manual?: 'hit' | 'miss'): { outcome: FnOutcome; actual: number | null } => {
    // 557b: moneyline, method and round bets, the same grader the ledgers use.
    if (outcomeKind(l.stat)) {
      const who = fnNormName(l.fighter);
      return gradeOutcome(l.stat, l.pick, l.dir, pt => idx.get(`${who}|${pt}`) ?? null, manual, l.line);
    }
    const mine = actualOf(l.fighter, l.stat, l.book);
    if (mine == null) return { outcome: 'pending', actual: null };
    // Most takedowns: whose count is higher; a tie loses.
    if (l.stat === 'td_most') {
      const theirs = l.opp ? actualOf(l.opp, 'td', l.book) : null;
      return theirs == null ? { outcome: 'pending', actual: null } : { outcome: mine > theirs ? 'hit' : 'miss', actual: mine };
    }
    if (l.line == null) return { outcome: 'pending', actual: null };
    return { outcome: (l.dir === 'OVER' ? mine > l.line : mine < l.line) ? 'hit' : 'miss', actual: mine };
  };

  // One row per bet: a straight bet and the same leg inside slips share it.
  const legs = new Map<string, FnLeg>();
  const legKey = (fighter: string, stat: string, dir: string, line: number | null, book: string | null, pick?: string): string =>
    `${fnNormName(fighter)}|${stat}|${dir}|${line ?? ''}|${book ?? ''}${pick ? `|${pick}` : ''}`;
  const addLeg = (l: { fighter: string; opp: string | null; stat: string; label: string; dir: 'OVER' | 'UNDER'; line: number | null; book: string | null; bookLabel: string; pick?: string }, manual?: 'hit' | 'miss'): FnLeg => {
    const k = legKey(l.fighter, l.stat, l.dir, l.line, l.book, l.pick);
    let leg = legs.get(k);
    if (!leg) {
      leg = { ...l, ...grade(l, manual), slips: 0, stake: null, payout: null, returned: null };
      legs.set(k, leg);
    } else if (leg.outcome === 'pending' && manual) leg.outcome = manual;
    return leg;
  };
  const dirOf = (d: unknown): 'OVER' | 'UNDER' => (String(d || '').toUpperCase() === 'UNDER' ? 'UNDER' : 'OVER');

  const slips: FnSlip[] = [];
  for (const s of onCard<Slip>(raw['parlay_placed_v1'], card.key)) {
    const ls = (s.legs || []).filter(l => l && l.fighter).map(l => {
      const stat = String(l.stat || '').toLowerCase();
      const leg = addLeg({ fighter: String(l.fighter), opp: l.opponent ?? null, stat, label: shownOutcomeLabel(stat, String(l.statLabel || STAT_LABEL[stat] || stat.toUpperCase())), dir: dirOf(l.dir), line: num(l.line), book: l.book ?? null, bookLabel: String(l.bookLabel || ''), ...(l.pick != null ? { pick: String(l.pick) } : {}) }, l.result === 'hit' || l.result === 'miss' ? l.result : undefined);
      if (!s.voidedAt) leg.slips++;
      return leg;
    });
    if (!ls.length) continue;
    const hits = ls.filter(l => l.outcome === 'hit').length;
    const missed = ls.filter(l => l.outcome === 'miss');
    const left = ls.filter(l => l.outcome === 'pending');
    const state: FnSlip['state'] = s.voidedAt ? 'void' : missed.length ? 'dead' : !left.length ? 'cashed' : hits ? 'alive' : 'open';
    slips.push({
      id: String(s.id || ''), book: ls[0].book, bookLabel: ls[0].bookLabel, n: ls.length, hits, misses: missed.length,
      stake: num(s.stake), payout: num(s.payout), returned: num(s.returned), state,
      left: [...new Set(left.map(l => l.fighter))], missed: missed.map(l => l.fighter),
    });
  }
  for (const r of onCard<PlacedRec>(raw['best_picks_placed_v1'], card.key)) {
    if (!r.name) continue;
    const stat = String(r.source || '').toLowerCase();
    const leg = addLeg({ fighter: String(r.name), opp: r.opponent ?? null, stat, label: shownOutcomeLabel(stat, String(r.statLabel || STAT_LABEL[stat] || stat.toUpperCase())), dir: dirOf(r.dir), line: num(r.line), book: r.book ?? null, bookLabel: String(r.bookLabel || ''), ...(r.pick != null ? { pick: String(r.pick) } : {}) });
    // The ledger's own grade counts when the archive has nothing (pruned rows).
    if (leg.outcome === 'pending' && (r.outcome === 'hit' || r.outcome === 'miss')) { leg.outcome = r.outcome; leg.actual = num(r.actual); }
    const stake = num(r.stake);
    // A straight bet carries a stake (0 for a bonus bet); a leg riding in a slip has none.
    if (stake != null && stake >= 0) { leg.stake = (leg.stake || 0) + stake; leg.payout = num(r.payout); leg.returned = num(r.returned); }
  }

  // Bouts in fight order: UFCStats lists the main event first.
  const bouts: FnBout[] = card.bouts.map((b, i) => ({ no: card.bouts.length - i, f1: b.f1, f2: b.f2, rounds: b.rounds, done: false, legs: [] })).reverse();
  const norm = bouts.map(b => [fnNormName(b.f1), fnNormName(b.f2)] as const);
  const off: FnLeg[] = [];
  for (const leg of legs.values()) {
    const who = fnNormName(leg.fighter);
    let i = norm.findIndex(([a, b]) => a === who || b === who);
    if (i < 0) i = norm.findIndex(([a, b]) => sameFighter(a, who) || sameFighter(b, who));
    if (i < 0) { off.push(leg); continue; }
    const [a, b] = norm[i];
    const other = sameFighter(a, who) ? b : a;
    // Older entries name the opponent by surname alone ("Anheliger"), so any shared name counts.
    const opp = fnNormName(leg.opp);
    if (opp && !sameFighter(opp, other) && !opp.split(' ').some(t => t.length >= 3 && other.split(' ').includes(t))) leg.oppChanged = true;
    bouts[i].legs.push(leg);
  }
  bouts.forEach((b, i) => { b.done = graded.has(norm[i][0]) || graded.has(norm[i][1]) || b.legs.some(l => l.outcome !== 'pending'); });
  // 579b: a bout with no line rows and no legs has nothing to grade, so it never
  // read as done and stayed NEXT all night (UFC 333's Santos vs Oki). Fights go
  // in order: one before a finished fight is over too.
  for (let i = bouts.length - 1, later = false; i >= 0; i--) { if (later) bouts[i].done = true; else if (bouts[i].done) later = true; }
  // 566: legs on a fight still running, against the rounds posted so far.
  const lr = raw[LIVE_ROUNDS_KEY] as LiveRoundsState | undefined;
  if (lr?.v === 1 && lr.key === card.key && lr.bouts) {
    const lbs = Object.values(lr.bouts).filter(x => x && !x.final && Array.isArray(x.rounds));
    bouts.forEach((b, i) => {
      if (b.done || !b.legs.length) return;
      const [a, c] = norm[i];
      const lb = lbs.find(x => { const [p, q] = x.names.map(fnNormName); return (sameFighter(p, a) && sameFighter(q, c)) || (sameFighter(p, c) && sameFighter(q, a)); });
      if (!lb) return;
      const p0 = fnNormName(lb.names[0]);
      for (const leg of b.legs) {
        if (leg.outcome !== 'pending') continue;
        const who = fnNormName(leg.fighter);
        const mine = sameFighter(p0, sameFighter(a, who) ? a : c) ? 0 : 1;
        const read = liveRead(leg, lb.rounds[mine], b.rounds);
        if (read) leg.live = read;
      }
    });
  }
  const done = bouts.filter(b => b.done).length;
  const nextBout = done ? bouts.find(b => !b.done) : undefined;

  // Money: settled = net on graded bets with a stake; riding = stakes still live.
  const money = { net: 0, settled: 0, riding: 0, ridingWin: 0, bets: 0 };
  // A bonus bet is a stake of 0: nothing riding, the whole return is profit.
  const count = (stake: number | null, payout: number | null, returned: number | null, st: 'won' | 'lost' | 'open'): void => {
    if (stake == null || stake < 0 || (stake === 0 && payout == null && returned == null)) return;
    money.bets++;
    if (st === 'open') { money.riding += stake; money.ridingWin += payout ?? 0; return; }
    const back = returned ?? (st === 'lost' ? 0 : payout);
    if (back == null) return;
    money.settled += stake; money.net += back - stake;
  };
  for (const s of slips) if (s.state !== 'void') count(s.stake, s.payout, s.returned, s.state === 'cashed' ? 'won' : s.state === 'dead' ? 'lost' : 'open');
  for (const l of legs.values()) count(l.stake, l.payout, l.returned, l.outcome === 'hit' ? 'won' : l.outcome === 'miss' ? 'lost' : 'open');
  for (const k of ['net', 'settled', 'riding', 'ridingWin'] as const) money[k] = Math.round(money[k] * 100) / 100;

  // Live slips first, then cashed, busted, void; bigger stakes first within each.
  const ORDER: Record<FnSlip['state'], number> = { alive: 0, open: 1, cashed: 2, dead: 3, void: 4 };
  slips.sort((a, b) => ORDER[a.state] - ORDER[b.state] || (b.stake ?? 0) - (a.stake ?? 0));

  return {
    v: 1, at: now, event: card.event, key: card.key, date: card.date, ts: card.ts,
    live: card.ts <= now && now < card.ts + LIVE_AFTER_MS,
    bouts, off, slips, fights: bouts.length, done, next: nextBout ? nextBout.no : null, money,
  };
}
