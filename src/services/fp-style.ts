// MODEL v98 · the FP style call on high Pick6 / Underdog / Betr lines.
//
// Fantasy points on those books (DraftKings-style scoring) are mostly the win, and a
// high line mostly needs a finish: on 1,048 settled Pick6, Underdog and Betr FP lines
// (30 cards, 04-18 to 11-21) finish wins on a top-third line went over 80%, decision
// wins 35%, losses 1%. A favourite who wrestles AND finishes gets there: on those high
// lines (Pick6 79.5+, Underdog 89.99+, Betr 95.5+) favourites with 1.95+ takedowns and
// 3:48+ control per 15 minutes over their last 8 fights, and 60%+ of their wins by
// finish, went over 32 of 41 (78%): both halves (8/11, 24/30), every third of the season
// (6/8, 11/14, 15/19), every book, 32 of 39 walk-forward with every cut fit on earlier
// cards only. Every other favourite on those lines went over 54 of 143 (38%), the weaker
// half (thirds 29%, 50%, 35%). Grappler alone went over 45%, finisher alone 34%, and a
// striking decision cleared a high line 1 time in 12. From Abdi's hint (11-26) that heavy
// grapplers are the ones who clear a decently high line on that scoring.
//
// "Last 8 fights" is every fight UFCStats lists, Contender Series included, as the study
// read them: UFC fights alone went 30 of 40 and dropped newer fighters the call got right.
//
// Pure: the analyzer passes the line, the board moneyline and the fighter's fights before
// the card, and gets back the side or null when the rule is silent.
import type { FightResult } from '../types/index.js';
import { isFinish } from '../analyzer/fantasy-scoring.js';

/** Top third of each book's FP lines since April. PrizePicks scores FP its own way: not here. */
export const FP_STYLE_HIGH_LINE: Readonly<Record<string, number>> = { pick6: 79.5, underdog: 89.99, betr: 95.5 };
/** The board's moneyline at or under this is a favourite (about a 60% win chance). */
export const FP_STYLE_FAV_ML = -160;
export const FP_STYLE_TD15 = 1.95;
export const FP_STYLE_CTRL15 = 228;
export const FP_STYLE_FINISH_SHARE = 0.6;
export const FP_STYLE_FIGHTS = 8;
export const FP_STYLE_MIN_FIGHTS = 3;

export interface FpStyleProfile {
  /** Fights read (the last 8 on record, fewer when he has fewer). */
  n: number;
  td15: number;
  /** Control seconds per 15 minutes. */
  ctrl15: number;
  wins: number;
  finishWins: number;
  grappler: boolean;
  finisher: boolean;
}
export interface FpStyleCall {
  side: 'over' | 'under';
  /** The high-line cut this book's line cleared. */
  cut: number;
  moneyline: number;
  profile: FpStyleProfile;
}

const num = (v: unknown): number => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const at = (d: string | undefined): number => { const t = Date.parse(String(d || '')); return Number.isFinite(t) ? t : NaN; };

/** His style over his last 8 fights. `fights` are his fights before the card, any order. */
export function fpStyleProfile(fights: FightResult[] | null | undefined): FpStyleProfile | null {
  const H = (fights || [])
    .filter(x => Number.isFinite(at(x.date)) && num(x.timeSecs) > 0)
    .sort((a, b) => at(b.date) - at(a.date))
    .slice(0, FP_STYLE_FIGHTS);
  if (H.length < FP_STYLE_MIN_FIGHTS) return null;
  const mins = H.reduce((s, x) => s + num(x.timeSecs) / 60, 0);
  if (!(mins > 0)) return null;
  const td15 = H.reduce((s, x) => s + num(x.td), 0) / mins * 15;
  const ctrl15 = H.reduce((s, x) => s + num(x.ctrlSecs), 0) / mins * 15;
  const W = H.filter(x => String(x.result || '').toLowerCase() === 'win');
  const finishWins = W.filter(x => isFinish(x.method)).length;
  return {
    n: H.length, td15, ctrl15, wins: W.length, finishWins,
    grappler: td15 >= FP_STYLE_TD15 && ctrl15 >= FP_STYLE_CTRL15,
    finisher: W.length >= 2 && finishWins / W.length >= FP_STYLE_FINISH_SHARE,
  };
}

/** How the study's high-line favourites went (30 cards, 04-18 to 11-21): those who wrestle
 *  and finish, and every other favourite. Pick6, Underdog and Betr FP lines don't push. */
export const FP_STYLE_RECORD: Readonly<Record<'over' | 'under', { over: number; n: number }>> = {
  over: { over: 32, n: 41 },
  under: { over: 54, n: 143 },
};

/** One of his own FP legs against the v98 call (Parlay Lab slip, Bet Check): whether his
 *  side goes with it, and how often his side won on the study's lines. */
export function fpStyleLegRead(call: FpStyleCall, dir: 'over' | 'under'): { agree: boolean; hit: number; n: number; pct: number } {
  const r = FP_STYLE_RECORD[call.side];
  const hit = dir === 'over' ? r.over : r.n - r.over;
  return { agree: dir === call.side, hit, n: r.n, pct: Math.round(hit / r.n * 100) };
}

/** The v98 side for one FP line: over for a favourite who wrestles and finishes, under for
 *  any other favourite, null off the high lines, off the three books, for a fighter who is
 *  not a -160 favourite, or with fewer than 3 UFC fights on record. */
export function fpStyleCall(o: { book: string | null | undefined; line: number | null | undefined; moneyline: number | null | undefined; fights: FightResult[] | null | undefined }): FpStyleCall | null {
  const cut = o.book ? FP_STYLE_HIGH_LINE[o.book] : undefined;
  if (cut == null || o.line == null || !Number.isFinite(o.line) || o.line < cut) return null;
  if (o.moneyline == null || !Number.isFinite(o.moneyline) || o.moneyline > FP_STYLE_FAV_ML) return null;
  const profile = fpStyleProfile(o.fights);
  if (!profile) return null;
  return { side: profile.grappler && profile.finisher ? 'over' : 'under', cut, moneyline: o.moneyline, profile };
}

// Challenger (his pick 11-26, tracked only, moves no lean): the mid-line FP under. On the
// middle third of the same books' FP lines (Pick6 64.5+, Underdog 82.99+, Betr 87.5+, up to
// where the high lines above start), 60%+ favourites who finish but don't wrestle went over
// 6 of 24 on the 30 cards from 04-18 (18 of 24 under), 5 of 20 walk-forward with the band
// and the wrestling cut fit on earlier cards only, 4 of 19 counted by fight. The thirds of
// the season don't all agree (0/4, 4/7, 2/13 over) and most of the unders were favourites
// who lost, so it is graded live before it can touch a lean. Wrestler-finishers on those
// lines went over 8 of 13, the rest about two in three.
/** The bottom of each book's middle third of FP lines since April. */
export const FP_MID_LINE: Readonly<Record<string, number>> = { pick6: 64.5, underdog: 82.99, betr: 87.5 };
/** Win chance (moneyline, vig removed) that counts as a favourite for the reads below the
 *  high lines (the mid-line under and the below-high over). */
export const FP_MID_FAV = 0.6;

/** His profile when a mid line on this book calls the under: a 60%+ favourite who finishes
 *  (60%+ of 2+ wins by KO, TKO or submission) and doesn't wrestle (short of 1.95 takedowns
 *  and 3:48 control per 15). Null when the read is silent. */
export function fpMidLineUnder(o: { book: string | null | undefined; line: number | null | undefined; winChance: number | null | undefined; fights: FightResult[] | null | undefined }): FpStyleProfile | null {
  const lo = o.book ? FP_MID_LINE[o.book] : undefined;
  const hi = o.book ? FP_STYLE_HIGH_LINE[o.book] : undefined;
  if (lo == null || hi == null || o.line == null || !Number.isFinite(o.line) || o.line < lo || o.line >= hi) return null;
  if (o.winChance == null || !Number.isFinite(o.winChance) || o.winChance < FP_MID_FAV) return null;
  const p = fpStyleProfile(o.fights);
  return p && p.finisher && !p.grappler ? p : null;
}

// Challenger (his pick 11-27, tracked only, moves no lean): the FP over below the high
// lines. On Pick6 / Underdog / Betr FP lines below v98's high lines, 60%+ favourites who
// aren't finish-only (they wrestle, or most of their wins aren't finishes) went over 39 of
// 65 on the 30 cards from 04-18 (29 of 48 counted by fight), where every 60%+ favourite on
// those lines went over 46 of 96. The overs were favourites who won: 29 of the 30 whose
// result is on record. By third of the season 13/16, 9/20 and 17/29 over, so the middle
// third ran under and it is graded live before it can touch a lean. The finish-only half
// is the mid-line under above.
/** His profile when a line below v98's high cut on this book calls the over: a 60%+
 *  favourite who wrestles (1.95+ takedowns and 3:48+ control per 15) or isn't a finisher
 *  (60%+ of 2+ wins by KO, TKO or submission). Null when the read is silent. */
export function fpBelowHighOver(o: { book: string | null | undefined; line: number | null | undefined; winChance: number | null | undefined; fights: FightResult[] | null | undefined }): FpStyleProfile | null {
  const hi = o.book ? FP_STYLE_HIGH_LINE[o.book] : undefined;
  if (hi == null || o.line == null || !Number.isFinite(o.line) || o.line <= 0 || o.line >= hi) return null;
  if (o.winChance == null || !Number.isFinite(o.winChance) || o.winChance < FP_MID_FAV) return null;
  const p = fpStyleProfile(o.fights);
  return p && !(p.finisher && !p.grappler) ? p : null;
}
