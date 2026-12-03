// GLOW-UP 566 — live pace projector (roadmap #8).
// UFCStats posts a fight's per-round stats while it runs: round 1 by about the
// middle of round 2, round 2 during round 3, the last round when it ends. Those
// are the official counts (live TV counts get recounted), so on each 5-minute
// live tick the laptop reads the page of the fight in progress and every leg you
// hold on it gets a read:
//  - decided by the official count: SS / TD / KD already past an over's line,
//    an R1 SS leg once round 1 posts, a fight time line the fight has already run past;
//  - SS after round 1: the chance the over lands, from round 1's count against
//    the line (fit below). In scheduled three-round bouts, also show a separate
//    end-of-Round-2 estimate once both strike counts are reported;
//  - otherwise the count so far.
// Display only: grading still waits for the settle.
//
// The round-1 fit (dev/fit_live_pace.js): 957 settled SS lines (278 fighters'
// fights on 25 cards that went past round 1) joined to their UFCStats round-1
// counts, logistic, held out one card at a time. Brier 0.240 (base rate) ->
// 0.142, better on 20 of 25 cards; calls at 80%+ or 20% and under were 57% of
// legs and right 89%. Its weak spot: a 3-round fighter at 20-30% of the line
// after round 1 reads about 37% and went over 25%.

import { SS_R2_ERROR_TAIL, SS_R2_MIN_ERROR } from '../data/live-ss-r2-fit.js';

export const LIVE_ROUNDS_KEY = 'live_rounds_v1';

export interface LiveRoundStat { kd: number; ss: number; tot: number; td: number; sub: number; ctrl: number; ssReported?: boolean }
export interface LiveBout {
  at: number; url: string; names: [string, string]; rounds: [LiveRoundStat[], LiveRoundStat[]]; final: boolean;
  /** The laptop's first complete R2 read. Null means R2 was already in an older cache. */
  firstR2At?: number | null;
}
export interface LiveRoundsState { v: 1; key: string; at: number; bouts: Record<string, LiveBout> }

const hasOfficialSs = (r?: LiveRoundStat): boolean => !!r?.ssReported && Number.isSafeInteger(r.ss) && r.ss >= 0;
const hasCompleteR2 = (bout: LiveBout): boolean => bout.rounds.every(side => hasOfficialSs(side[0]) && hasOfficialSs(side[1]));
const hadR2WithoutReceipt = (bout: LiveBout): boolean => bout.rounds.some(side => side.length > 2) ||
  bout.rounds.every(side => side.length >= 2 && side.slice(0, 2).every(r =>
    Number.isSafeInteger(r?.ss) && r.ss >= 0 && r.ssReported !== false));
function knownReceiptTime(at: unknown): at is number {
  return typeof at === 'number' && Number.isSafeInteger(at) && at > 0 && at <= 8.64e15;
}

/** Only a fresh, non-final response with exactly two rounds can open a receipt. */
export function firstOfficialR2At(read: LiveBout, previous?: LiveBout): number | null | undefined {
  if (previous) {
    if (knownReceiptTime(previous.firstR2At)) return previous.firstR2At;
    if (previous.firstR2At === null || hadR2WithoutReceipt(previous)) return null;
  }
  if (read.final || !read.rounds.every(side => side.length === 2) || !hasCompleteR2(read) || !knownReceiptTime(read.at)) return undefined;
  return read.at;
}

/** A number is a receipt, null means waiting, and undefined means show nothing. */
export function officialR2Receipt(bout: LiveBout, cardAt: number, now: number): number | null | undefined {
  if (bout.final || !knownReceiptTime(bout.at) || bout.at < cardAt || bout.at > now) return undefined;
  if (knownReceiptTime(bout.firstR2At)) {
    return bout.firstR2At >= cardAt && bout.firstR2At <= bout.at ? bout.firstR2At : undefined;
  }
  if (bout.firstR2At === null || hadR2WithoutReceipt(bout)) return undefined;
  return bout.rounds.some(side => hasOfficialSs(side[0])) ? null : undefined;
}

/** What a held leg looks like with the rounds posted so far. */
export interface FnLive {
  k: number; sofar: number | null; state: 'hit' | 'miss' | 'live'; p?: number;
  /** Display only. Keep separate from p, which is also used for slip chances. */
  pR2?: number;
  /** 580c: an SS / TD / KD leg still live with rounds to go, if the fight goes the
   *  distance. need = what an over still needs to land (an under: what it can
   *  still give up), per = that per round left, pace = the count so far carried
   *  over every scheduled round, on = that pace ends on the leg's side. */
  need?: number; per?: number; pace?: number; on?: boolean;
}

/** 580c: what a live count leg still needs, per scheduled round left. */
function paceRead(sofar: number, k: number, rounds: number, line: number, over: boolean): Pick<FnLive, 'need' | 'per' | 'pace' | 'on'> {
  const left = rounds - k;
  if (left <= 0) return {};
  // Lines are halves: an over needs the next whole number, an under stays a whole number below.
  const need = over ? Math.floor(line) + 1 - sofar : Math.ceil(line) - 1 - sofar;
  const pace = Math.round((sofar / k) * rounds * 10) / 10;
  return { need, per: Math.round((need / left) * 10) / 10, pace, on: over ? pace > line : pace < line };
}

/** Over chance after round 1 = logistic(w · [1, lr, r5, lr·r5]), lr = ln((r1 + 1) / (line + 1)).
 *  Refit with dev/fit_live_pace.js and paste its weights here. */
export const SS_AFTER_R1_FIT = { w: [3.183, 2.828, 0.832, -0.816], n: 957, cards: 25 } as const;

export function ssOverChanceAfterR1(r1: number, line: number, rounds: number): number {
  const lr = Math.log((r1 + 1) / (line + 1));
  const r5 = rounds === 5 ? 1 : 0;
  const w = SS_AFTER_R1_FIT.w;
  return 1 / (1 + Math.exp(-(w[0] + w[1] * lr + w[2] * r5 + w[3] * lr * r5)));
}

/** Round 3 pace = so-far / 2 plus a historical pace error. Use doubled strike
 *  counts for an exact lookup, including half-strike pace and half-point lines. */
function ssOverChanceAfterR2(sofar: number, line: number): number {
  const needed = Math.floor(line) + 1 - sofar;
  const index = 2 * needed - sofar - SS_R2_MIN_ERROR;
  const n = SS_R2_ERROR_TAIL[0];
  const count = SS_R2_ERROR_TAIL[Math.max(0, index)] ?? 0;
  return (count + 0.5) / (n + 1);
}

function ssR2ErrorQuantile(p: number): number {
  const n = SS_R2_ERROR_TAIL[0];
  const rank = Math.ceil(p * n);
  const i = SS_R2_ERROR_TAIL.findIndex((_, j) => n - (SS_R2_ERROR_TAIL[j + 1] ?? 0) >= rank);
  return SS_R2_MIN_ERROR + i;
}
const SS_R2_RANGE_ERRORS = [ssR2ErrorQuantile(0.1), ssR2ErrorQuantile(0.9)] as const;

/** Central historical 80% band. Flooring matches the over check at half-point lines. */
export function ssFinalRangeAfterR2(sofar: number): [number, number] | null {
  if (!Number.isSafeInteger(sofar) || sofar < 0) return null;
  const total = (error: number) => sofar + Math.max(0, Math.floor((sofar + error) / 2));
  const [lo, hi] = SS_R2_RANGE_ERRORS;
  const upper = total(hi);
  return Number.isSafeInteger(upper) ? [total(lo), upper] : null;
}

const clean = (s: string): string => (s || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const firstNum = (s: string): number => { const m = String(s || '').match(/\d+/); return m ? parseInt(m[0], 10) : 0; };
const ctrlSecs = (s: string): number => { const m = String(s || '').match(/(\d+):(\d{2})/); return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 0; };

/** The event page's bouts in page order (main event first): the fight page and
 *  whether UFCStats has a result for it (the W/L flag links to the fight page). */
export function eventBoutLinks(html: string): Array<{ url: string; names: [string, string]; done: boolean }> {
  const out: Array<{ url: string; names: [string, string]; done: boolean }> = [];
  for (const m of html.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)) {
    const attrs = m[1], row = m[2];
    if (row.includes('<th')) continue;
    const url = attrs.match(/data-link="(http[^"]*fight-details\/[a-f0-9]+)"/i)?.[1] || row.match(/href="(http[^"]*fight-details\/[a-f0-9]+)"/i)?.[1];
    const names = [...row.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+?)\s*<\/a>/gi)].map(x => x[1].trim());
    if (!url || names.length < 2) continue;
    out.push({ url, names: [names[0], names[1]], done: /href="http[^"]*fight-details\//i.test(row) });
  }
  return out;
}

/** A fight page's per-round totals for both fighters, as far as they are posted.
 *  Tables as the history parser reads them (analyzer/parsers.ts): the two tables
 *  headed KD … Ctrl are Totals and Per-round Totals, and the per-round table's
 *  data rows are the rounds in order, each cell one <p> per fighter. */
export function parseLiveRounds(html: string, url: string, at: number): LiveBout | null {
  const names = [...html.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+?)\s*<\/a>/gi)].slice(0, 2).map(m => m[1].trim());
  if (names.length < 2) return null;
  const final = [...html.matchAll(/person-status[^>]*>\s*([WLDN])\b/gi)].length >= 2;
  const tables: string[] = [];
  for (const t of html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)) {
    const thead = t[1].match(/<thead[^>]*>([\s\S]*?)<\/thead>/i)?.[1] || '';
    const heads = [...thead.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map(h => clean(h[1]).toLowerCase());
    if (heads.includes('kd') && heads.some(h => h.includes('ctrl'))) tables.push(t[1]);
  }
  const rounds: [LiveRoundStat[], LiveRoundStat[]] = [[], []];
  const per = tables[1];
  if (per) {
    const rows = [...per.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].filter(r => !r[1].includes('<th') && r[1].includes('<td'));
    for (const r of rows) {
      const tds = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => [...c[1].matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(p => clean(p[1])));
      if (tds.length < 10) continue;
      for (const i of [0, 1] as const) {
        const v = (col: number): string => tds[col]?.[i] ?? '';
        const strikes = v(2);
        const pair = /^(\d+) of (\d+)$/i.exec(strikes);
        // "0 of 0" is real data; a missing or placeholder cell is not.
        const ssReported = !!pair && Number(pair[1]) <= Number(pair[2]);
        rounds[i].push({ kd: firstNum(v(1)), ss: firstNum(strikes), tot: firstNum(v(4)), td: firstNum(v(5)), sub: firstNum(v(7)), ctrl: ctrlSecs(v(9)), ssReported });
      }
    }
  }
  return { at, url, names: [names[0], names[1]], rounds, final };
}

/** A held leg against the rounds posted so far; null when there is nothing to say. */
export function liveRead(leg: { stat: string; dir: 'OVER' | 'UNDER'; line: number | null }, me: LiveRoundStat[], rounds: number): FnLive | null {
  const k = me.length;
  if (!k || leg.line == null) return null;
  const line = leg.line, over = leg.dir === 'OVER';
  const decided = (past: boolean): FnLive['state'] => (past ? (over ? 'hit' : 'miss') : 'live');
  const sum = (f: (r: LiveRoundStat) => number): number => me.reduce((a, r) => a + f(r), 0);
  switch (leg.stat) {
    case 'ss_r1': {
      const r1 = me[0].ss;
      return { k, sofar: r1, state: (over ? r1 > line : r1 < line) ? 'hit' : 'miss' };
    }
    case 'ss': {
      const s = sum(r => r.ss);
      if (s > line) return { k, sofar: s, state: decided(true) };
      if (k === 1) {
        const pOver = ssOverChanceAfterR1(me[0].ss, line, rounds);
        return { k, sofar: s, state: 'live', p: over ? pOver : 1 - pOver, ...paceRead(s, k, rounds, line, over) };
      }
      if (k === 2 && rounds === 3 && line > 0 && line % 1 === 0.5 &&
          me.every(r => r.ssReported && Number.isSafeInteger(r.ss) && r.ss >= 0)) {
        const pOver = ssOverChanceAfterR2(s, line);
        return { k, sofar: s, state: 'live', pR2: over ? pOver : 1 - pOver, ...paceRead(s, k, rounds, line, over) };
      }
      return { k, sofar: s, state: 'live', ...paceRead(s, k, rounds, line, over) };
    }
    case 'td': { const s = sum(r => r.td); return s > line ? { k, sofar: s, state: decided(true) } : { k, sofar: s, state: 'live', ...paceRead(s, k, rounds, line, over) }; }
    case 'kd': { const s = sum(r => r.kd); return s > line ? { k, sofar: s, state: decided(true) } : { k, sofar: s, state: 'live', ...paceRead(s, k, rounds, line, over) }; }
    // The newest posted round may be the one the fight ended in (the result can
    // post a little later), but every round before it went the full 5 minutes.
    case 'ft': { const mins = (k - 1) * 5; return k > 1 ? { k, sofar: mins, state: decided(mins > line) } : null; }
    default: return null;
  }
}
