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
import type { FightNightState, FnLeg, FnBout } from './fight-night.js';
import { fnNormName } from './fight-night.js';
import { outcomeKind } from './outcome-bets.js';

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

/** Caps a batch at MAX_PUSHES buzzes; the newest stay, the older rest become one "+N more". */
export function capPushes(msgs: PushMsg[], moreUrl = '/#line-watch'): PushMsg[] {
  if (msgs.length <= MAX_PUSHES) return msgs;
  const keep = msgs.slice(-(MAX_PUSHES - 1));
  const rest = msgs.length - keep.length;
  const where = moreUrl === '/#fight-night' ? 'Fight night' : 'Line Watch';
  return [{ title: `${rest} more alert${rest === 1 ? '' : 's'} on your bets`, body: `Open ${where} to see them all.`, tag: 'more', url: moreUrl }, ...keep];
}

// ── GLOW-UP 614 · fight night, live ──────────────────────────────────────────
// Through the card the laptop rebuilds the tracker every 2 minutes (after each
// read of the rounds UFCStats has posted, and after each 5-minute settle). Each
// of these buzzes once:
//   · Up next / On now: the next fight, when you hold a leg on it, with the legs.
//   · In / Gone: a leg the official round count already decided (an over past
//     its line, an R1 strikes leg once round 1 posts, a fight time line the
//     fight ran past). The grade itself still waits for the settle.
//   · A fight's results, once every leg you hold on it is graded. Skipped when
//     every leg on it was already called In or Gone the way it graded.
//   · One leg left on a slip that is still alive.
//   · (612) a slip cashed or busted.
// The first look at a card sends only what is still true right then (the fight
// up next, a live read, one leg left); fights already over are kept quietly.
// He can turn the live ones off on the phone (PHONE_ALERT_PREFS_KEY, synced
// from the alerts sheet); slips cashed or busted keep coming either way.

/** The phone's alert choices, set in its alerts sheet and synced back. */
export const PHONE_ALERT_PREFS_KEY = 'phone_alert_prefs_v1';
export interface PhoneAlertPrefs { live?: boolean }
export const liveAlertsOn = (raw: unknown): boolean => (raw as PhoneAlertPrefs | null | undefined)?.live !== false;

/** The fight night half of PHONE_ALERTS_KEY (Line Watch's half is PhoneAlertsState). */
export interface FnAlertMark { slipCard?: string; slips?: Record<string, string> | null; fnCard?: string; fn?: string[] }

type LegLike = Pick<FnLeg, 'fighter' | 'label' | 'dir' | 'line' | 'stat'>;
const surname = (n: string): string => String(n || '').trim().split(/\s+/).slice(-1)[0] || n;
/** "Moicano TD OVER 1.5", "Moicano YES KO + RND R1 or R2". `full` keeps the whole name. */
export function legText(l: LegLike, full = false): string {
  const who = full ? l.fighter : surname(l.fighter);
  if (outcomeKind(l.stat)) return `${who} ${l.dir === 'UNDER' ? 'NO' : 'YES'} ${l.label}`;
  return `${who} ${l.label} ${l.dir}${l.line != null ? ` ${l.line}` : ''}`;
}
const fnLegId = (l: FnLeg): string => `${fnNormName(l.fighter)}|${l.stat}|${l.dir}|${l.line ?? ''}|${l.book ?? ''}${l.pick ? `|${l.pick}` : ''}`;
const boutId = (b: FnBout): string => `${fnNormName(b.f1)}|${fnNormName(b.f2)}`;
const COUNT_UNIT: Record<string, [string, string]> = { ss: ['sig strike', 'sig strikes'], ss_r1: ['sig strike', 'sig strikes'], td: ['takedown', 'takedowns'], kd: ['knockdown', 'knockdowns'] };

/** What the posted rounds say: "2 takedowns after R2 on the official count." */
function liveText(l: FnLeg): string {
  const lv = l.live!;
  if (l.stat === 'ft') return `The fight is past ${lv.sofar ?? (lv.k - 1) * 5} minutes.`;
  const n = lv.sofar ?? 0;
  const u = COUNT_UNIT[l.stat];
  return `${n}${u ? ` ${n === 1 ? u[0] : u[1]}` : ''} ${l.stat === 'ss_r1' ? 'in R1' : `after R${lv.k}`} on the official count.`;
}
/** Money still rides on it: a straight bet, or a slip that's still alive. A leg
 *  whose every slip already busted is left out of the live calls and Up next. */
const riding = (l: FnLeg): boolean => (l.stake != null && l.stake >= 0) || (l.openSlips ?? 0) > 0;
/** " Riding on 2 slips and a $20 straight bet." */
function ridingText(l: FnLeg): string {
  const parts: string[] = [];
  const n = l.openSlips ?? 0;
  if (n) parts.push(`${n} slip${n === 1 ? '' : 's'}`);
  if (l.stake != null && l.stake > 0) parts.push(`a ${money(l.stake)} straight bet`);
  return parts.length ? ` Riding on ${parts.join(' and ')}.` : '';
}
const actualText = (l: FnLeg): string => {
  if (l.actual == null || outcomeKind(l.stat)) return '';
  const v = Math.round(l.actual * 10) / 10;
  return ` (${l.stat === 'ft' || l.stat === 'ctrl' ? `${v} min` : l.stat === 'fp' ? `${v} pts` : v})`;
};
const signed = (v: number): string => `${v < 0 ? '−' : '+'}${money(Math.abs(Math.round(v * 100) / 100))}`;

/** Walkout estimate this close counts as up next for the night's first fight you hold. */
export const UP_NEXT_LEAD_MS = 20 * 60_000;

/**
 * Everything fight night has to say since the last look, oldest first: fights
 * that ended, slips that cashed or busted, slips down to one leg, legs called on
 * the count, the fight up next. `mark` is the stored PHONE_ALERTS_KEY record;
 * `changed` says whether its fight night half needs writing back.
 */
export function fightNightAlerts(fn: FightNightState, mark: FnAlertMark | null | undefined, opts: { live?: boolean; now?: number } = {}): { msgs: PushMsg[]; mark: Required<FnAlertMark>; changed: boolean } {
  const now = opts.now ?? Date.now();
  const liveOn = opts.live !== false;
  const prevSlips = mark && mark.slipCard === fn.key ? (mark.slips ?? null) : null;
  const slip = slipPushes(fn, prevSlips);
  const had = mark && mark.fnCard === fn.key && Array.isArray(mark.fn) ? mark.fn : null;
  const first = had == null;
  const seen = new Set(had || []);
  const ended: PushMsg[] = [], lastLeg: PushMsg[] = [], called: PushMsg[] = [], up: PushMsg[] = [];
  const add = (into: PushMsg[], id: string, msg: PushMsg, quiet = false): void => {
    if (seen.has(id)) return;
    seen.add(id);
    if (!quiet && fn.live && liveOn) into.push(msg);
  };
  const url = '/#fight-night';

  for (const b of fn.bouts) {
    const mine = b.legs.filter(l => !l.void);
    if (!b.done || !mine.length || mine.some(l => l.outcome === 'pending')) continue;
    const id = `end|${boutId(b)}`;
    if (seen.has(id)) continue;
    const allCalled = mine.every(l => seen.has(`live|${fnLegId(l)}|${l.outcome}`));
    const hits = mine.filter(l => l.outcome === 'hit').length, n = mine.length;
    const score = n === 1 ? (hits ? 'your bet hit' : 'your bet missed') : hits === n ? `all ${n} in` : `${hits} of ${n} in`;
    let net = 0, straight = false;
    for (const l of mine) {
      if (l.stake == null || l.stake < 0 || (l.stake === 0 && l.payout == null && l.returned == null)) continue;
      const back = l.returned ?? (l.outcome === 'hit' ? l.payout : 0);
      if (back == null) continue;
      net += back - l.stake; straight = true;
    }
    const body = mine.map(l => `${l.outcome === 'hit' ? '✓' : '✗'} ${legText(l)}${actualText(l)}`).join(' · ') + '.' + (straight ? ` Straight bets ${signed(net)}.` : '');
    add(ended, id, { title: `${b.f1} vs ${b.f2}: ${score}`, body, tag: `end-${boutId(b)}`, url }, first || allCalled);
  }

  for (const s of fn.slips) {
    if (s.state !== 'alive' || s.n < 2 || !s.last) continue;
    const what = `${s.bookLabel ? `${s.bookLabel} ` : ''}${s.n}-leg slip`;
    const pay = s.stake != null && s.payout != null ? ` ${money(s.stake)} → ${money(s.payout)} if it hits.` : '';
    add(lastLeg, `last|${s.id}`, { title: `One leg left: ${what}`, body: `${legText(s.last, true)} is all it needs.${pay}`, tag: `last-${s.id}`, url });
  }

  // Legs the count already decided. (A graded leg has no live read, so these
  // are on fights still going; the results check above reads earlier looks' calls.)
  for (const b of fn.bouts) for (const l of b.legs) {
    if (l.outcome !== 'pending' || l.void || !l.live || l.live.state === 'live' || !riding(l)) continue;
    const id = `live|${fnLegId(l)}|${l.live.state}`;
    add(called, id, { title: `${l.live.state === 'hit' ? 'In' : 'Gone'}: ${legText(l)}`, body: `${liveText(l)}${ridingText(l)}`, tag: `leg-${fnLegId(l)}`, url });
  }

  const nb = fn.bouts.find(b => !b.done);
  if (nb) {
    const mine = nb.legs.filter(l => l.outcome === 'pending' && !l.void && riding(l));
    const close = fn.done > 0 || nb.onNow || (nb.eta != null && now >= nb.eta - UP_NEXT_LEAD_MS);
    if (mine.length && close) {
      const shown = mine.slice(0, 4).map(l => `${legText(l)}${l.bookLabel ? ` (${l.bookLabel})` : ''}`).join(' · ');
      const more = mine.length > 4 ? ` · +${mine.length - 4} more` : '';
      add(up, `next|${boutId(nb)}`, {
        title: `${nb.onNow ? 'On now' : 'Up next'}: ${nb.f1} vs ${nb.f2}`,
        body: `You have ${mine.length} bet${mine.length === 1 ? '' : 's'} in it: ${shown}${more}.`,
        tag: `next-${boutId(nb)}`, url,
      });
    }
  }

  const fnSeen = [...seen].slice(-400);
  const next = { slipCard: fn.key, slips: slip.slips, fnCard: fn.key, fn: fnSeen };
  const changed = !mark || mark.slipCard !== fn.key || mark.fnCard !== fn.key
    || JSON.stringify(mark.slips ?? null) !== JSON.stringify(slip.slips) || JSON.stringify(had) !== JSON.stringify(fnSeen);
  return { msgs: [...ended, ...slip.msgs, ...lastLeg, ...called, ...up], mark: next, changed };
}
