// ── GLOW-UP 612 · what buzzes the phone ─────────────────────────────────────
// The laptop decides; the Worker sends (web/push.js); the phone shows it
// (web/sw.js). He chose three kinds:
//   · Bets you hold: a Line Watch alert on a fighter+stat you hold a pending leg
//     on, when it's bad news: the line pulled, money moving to the other side, or
//     the line moving past your number the wrong way.
//   · Fight looks off: every book pulled a fighter's lines (any fighter on the
//     card), with your bets in that fight named.
//   · Fight night: a slip cashed or busted.
// Pure. The background feeds it the fight night tracker's state (which already
// gathers every leg and slip you hold on the card) and keeps PHONE_ALERTS_KEY,
// so nothing is sent twice and slips already settled when this first runs on a
// card are recorded quietly instead of buzzing.
import type { LwEvent, LwStat } from './line-watch.js';
import { lwSameFighter, fmtPrice, LW_BOOK_LABEL, LW_STAT_LABEL } from './line-watch.js';
import type { FightNightState, FnLeg } from './fight-night.js';
import { fnNormName } from './fight-night.js';

export const PHONE_ALERTS_KEY = 'phone_alerts_sent_v1';
export interface PushMsg { title: string; body: string; tag: string; url: string }
/** Line Watch alerts already handled for a card. The same stored record also keeps
 *  `slipCard` / `slips` for slipPushes; each writer keeps the other's half. */
export interface PhoneAlertsState { v: 1; card: string; lw: string[] }
/** At most this many separate buzzes per pass; the rest fold into one. */
export const MAX_PUSHES = 4;
/** A Line Watch alert older than this isn't worth a buzz (the Worker's TTL matches). */
export const PUSH_MAX_AGE_MS = 6 * 3600e3;

export function phoneAlertsState(raw: unknown, card: string): PhoneAlertsState {
  const s = raw as PhoneAlertsState | null;
  if (s && s.v === 1 && s.card === card && Array.isArray(s.lw)) return { v: 1, card, lw: [...s.lw] };
  return { v: 1, card, lw: [] };
}

/** Every pending leg you hold on the tracker's card: straight bets and slip legs. */
export function pendingLegs(fn: FightNightState | null): FnLeg[] {
  if (!fn) return [];
  return [...fn.bouts.flatMap(b => b.legs), ...fn.off].filter(l => l.outcome === 'pending' && !l.void);
}

const money = (v: number | null | undefined): string => (v == null || !Number.isFinite(v) ? '' : `$${Number.isInteger(v) ? v : v.toFixed(2)}`);
const heldText = (l: FnLeg): string => `${l.label} ${l.dir} ${l.line ?? ''}`.trim() + (l.bookLabel ? ` (${l.bookLabel})` : '');
const legsOn = (legs: FnLeg[], f: string, s: LwStat | null): FnLeg[] =>
  legs.filter(l => {
    const who = fnNormName(l.fighter);
    return (who === f || lwSameFighter(who, f)) && (s == null || l.stat === s);
  });

/** Line Watch alerts worth a buzz, newest last. */
export function lineWatchPushes(events: LwEvent[], legs: FnLeg[], now = Date.now()): Array<PushMsg & { id: string }> {
  const out: Array<PushMsg & { id: string }> = [];
  for (const e of events) {
    if (now - e.at > PUSH_MAX_AGE_MS) continue;
    const book = e.b ? LW_BOOK_LABEL[e.b] : '';
    const stat = e.s ? LW_STAT_LABEL[e.s] : '';
    const url = '/#line-watch';
    if (e.kind === 'scratch') {
      const opp = fnNormName(e.opp);
      const mine = [...legsOn(legs, e.f, null), ...legsOn(legs, opp, null)];
      const bets = mine.length ? ` Your bets in this fight: ${[...new Set(mine.map(l => `${l.fighter} ${heldText(l)}`))].join('; ')}.` : '';
      out.push({ id: e.id, title: `Fight may be off: ${e.name} vs ${e.opp}`, body: `Every book pulled ${e.name}'s lines. Check the fight is still on.${bets}`, tag: `scratch-${e.f}`, url });
      continue;
    }
    if (!e.s || e.kind === 'back') continue;
    const held = legsOn(legs, e.f, e.s);
    if (!held.length) continue;
    const tag = `lw-${e.f}-${e.s}`;
    if (e.kind === 'pulled') {
      out.push({ id: e.id, title: `Line pulled on your bet: ${e.name} ${stat}`, body: `${book} took down ${e.name} ${stat} ${e.from ?? ''}. You hold ${held.map(heldText).join(', ')}.`.replace(/\s+\./g, '.'), tag, url });
      continue;
    }
    if (e.kind === 'flip' || e.kind === 'steam') {
      const against = held.filter(l => l.dir.toLowerCase() !== e.side);
      if (!against.length) continue;
      const px = e.pxFrom != null && e.pxTo != null ? ` ${fmtPrice(e.b, e.pxFrom)} → ${fmtPrice(e.b, e.pxTo)}` : '';
      out.push({ id: e.id, title: `Money against your bet: ${e.name} ${stat}`, body: `${book} ${stat} ${e.to}: money on the ${(e.side || '').toUpperCase()}${px}. You hold ${against.map(heldText).join(', ')}.`, tag, url });
      continue;
    }
    if (e.kind === 'move' && e.to != null) {
      // OVER holds a number: the line dropping below it makes the bet harder than the market's. UNDER the reverse.
      const against = held.filter(l => l.line != null && (l.dir === 'OVER' ? e.to! < l.line : e.to! > l.line));
      if (!against.length) continue;
      out.push({ id: e.id, title: `Line moved past your bet: ${e.name} ${stat}`, body: `${book} ${stat} ${e.from} → ${e.to}. You hold ${against.map(heldText).join(', ')}.`, tag, url });
    }
  }
  return out;
}

/**
 * Slips that cashed or busted since the last look. `prev` null = first look at this
 * card: everything already settled is recorded, nothing is sent.
 */
export function slipPushes(fn: FightNightState, prev: Record<string, string> | null): { msgs: PushMsg[]; slips: Record<string, string> } {
  const slips: Record<string, string> = {};
  const msgs: PushMsg[] = [];
  for (const s of fn.slips) {
    slips[s.id] = s.state;
    if (!prev || prev[s.id] === s.state || !fn.live) continue;
    const what = `${s.bookLabel ? `${s.bookLabel} ` : ''}${s.n}-leg slip`;
    if (s.state === 'cashed') {
      const pay = s.returned ?? s.payout;
      msgs.push({ title: `Slip cashed: ${what}`, body: `${money(s.stake)}${s.stake != null && pay != null ? ' → ' : ''}${money(pay)}${s.stake != null || pay != null ? '. ' : ''}Every leg hit.`, tag: `slip-${s.id}`, url: '/#fight-night' });
    } else if (s.state === 'dead') {
      msgs.push({ title: `Slip busted: ${what}`, body: `${s.missed.length ? `Missed on ${s.missed.join(', ')}.` : 'A leg missed.'}${s.stake != null ? ` ${money(s.stake)} stake.` : ''}`, tag: `slip-${s.id}`, url: '/#fight-night' });
    }
  }
  return { msgs, slips };
}

/** Caps a batch at MAX_PUSHES buzzes; the rest become one "+N more". */
export function capPushes(msgs: PushMsg[], moreUrl = '/#line-watch'): PushMsg[] {
  if (msgs.length <= MAX_PUSHES) return msgs;
  const keep = msgs.slice(-(MAX_PUSHES - 1));
  const rest = msgs.length - keep.length;
  return [...keep, { title: `${rest} more alert${rest === 1 ? '' : 's'} on your bets`, body: 'Open Line Watch to see them all.', tag: 'more', url: moreUrl }];
}
