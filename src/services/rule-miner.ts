// ── GLOW-UP 651 · RULE MINER ────────────────────────────────────────────────
// The Rule tester (648) tests the rules he thinks of. This searches for them:
// every FP, SS and TD side with one or two conditions from the tester's own
// fields (and the model's lean), found on the older cards and kept only when it
// also holds on the newest cards, which the search never saw.
//
//   split    the newest quarter of the cards (at least 3) is held out
//   search   each single condition at the 20/40/60/80th percentile of its field
//            on the older cards, both ways, plus "the model leans the other way";
//            then pairs of the best 12 singles per side
//   found    40+ plays on the older cards, 55%+, and 6+ points over the side alone
//   kept     12+ plays on the held-out cards at 55%+, and 3+ points over the side
//            alone there
// A rule that survives is only a candidate. The analyzer adopts the best few as
// Challengers, which log live calls from then on and have to earn a promotion.
//
// 659: the fighter fields (layoff, UFC fights, streak, last result, pace, the
// opponent's and the matchup's) are searched too; a yes/no one as yes and as no.
// More fields means more chance finds on the older cards, which is what the
// held-out cards are for.
//
// 11-27 (his pick after the v99 merges): a survivor also has to stay ahead of the side
// alone in the 🧪 Rule tester's walk-forward (rtWalkForward, #565): its numbers refit on
// the cards before each card and graded on that card, next to every play of the side on
// the same cards. The held-out split is one cut of the cards, and the same cut found the
// rule, so it can flatter a rule; on 11-27 one of the six adopted TD unders went 53-23
// (70%) walk-forward against 70% for the side on the same 22 cards.
//
// Pure: the analyzer hands in the observations (rule-test.ts).

import { ruleMatches, ruleText, RT_FIELDS, RT_BOOL, RT_MIN, rtWalkForward } from './rule-test.js';
import type { RtObs, RtRule, RtCond, RtSide } from './rule-test.js';

export const MINE_STATS = ['fp', 'ss', 'td'] as const;
export const MINE_MIN_TRAIN = 40;
export const MINE_MIN_TEST = 12;
export const MINE_MIN_RATE = 0.55;
export const MINE_TRAIN_LIFT = 0.06;
export const MINE_TEST_LIFT = 0.03;
const BEAM = 12;

export interface MineRec { hit: number; miss: number }
export interface MinedRule { id: string; rule: RtRule; text: string; train: MineRec; test: MineRec; baseTrain: MineRec; baseTest: MineRec }
export interface MineResult { cards: number; trainCards: number; testCards: number; tried: number; found: number; kept: MinedRule[] }

const rate = (r: MineRec): number => (r.hit + r.miss ? r.hit / (r.hit + r.miss) : 0);
/** Wilson lower bound at ~90%: ranks a 60% on 200 plays above a 70% on 12. */
function wilsonLow(r: MineRec): number {
  const n = r.hit + r.miss;
  if (!n) return 0;
  const p = r.hit / n, z = 1.645;
  return (p + z * z / (2 * n) - z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / (1 + z * z / n);
}
function tally(obs: RtObs[], rule: RtRule): MineRec {
  const r = { hit: 0, miss: 0 };
  for (const o of obs) {
    if (!ruleMatches(o, rule) || o.result === o.line) continue;
    if ((rule.side === 'over' ? o.result > o.line : o.result < o.line)) r.hit++; else r.miss++;
  }
  return r;
}
function fieldOf(o: RtObs, field: string): number | null {
  if (field === 'line') return o.line;
  if (field === 'move') return o.open == null ? null : Math.round((o.line - o.open) * 100) / 100;
  if (field === 'ftline') return o.ft;
  if (field.startsWith('own:')) return o.own[field.slice(4)] ?? null;
  if (field.startsWith('opp:')) return o.oppLines[field.slice(4)] ?? null;
  if (field.startsWith('me:') || field.startsWith('op:') || field.startsWith('mx:')) return o.fx?.[field] ?? null;
  return null;
}
function quantiles(vals: number[]): number[] {
  if (vals.length < 10) return [];
  const s = vals.slice().sort((a, b) => a - b);
  const q = [0.2, 0.4, 0.6, 0.8].map(p => s[Math.min(s.length - 1, Math.floor(p * s.length))]);
  return [...new Set(q.map(v => Math.round(v * 2) / 2))];
}
/** A short stable id for a rule (its words, hashed). */
export function minedId(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `mined-${(h >>> 0).toString(36)}`;
}

export function mineRules(obs: RtObs[], maxKeep = 8): MineResult {
  const cardDate = new Map<string, string>();
  for (const o of obs) if (!cardDate.has(o.card) || o.date > (cardDate.get(o.card) || '')) cardDate.set(o.card, o.date);
  const cards = [...cardDate.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([c]) => c);
  const nTest = Math.max(3, Math.round(cards.length * 0.25));
  const out: MineResult = { cards: cards.length, trainCards: Math.max(0, cards.length - nTest), testCards: Math.min(nTest, cards.length), tried: 0, found: 0, kept: [] };
  if (cards.length < nTest + 5) return out;
  const testSet = new Set(cards.slice(-nTest));
  const train = obs.filter(o => !testSet.has(o.card)), test = obs.filter(o => testSet.has(o.card));
  // 781: never the in-fight what-if fields: they are only known after the fight.
  const fields = RT_FIELDS.map(([f]) => f).filter(f => !f.startsWith('in:'));
  const found: MinedRule[] = [];
  for (const stat of MINE_STATS) {
    const tr = train.filter(o => o.stat === stat), te = test.filter(o => o.stat === stat);
    if (tr.length < MINE_MIN_TRAIN) continue;
    for (const side of ['over', 'under'] as RtSide[]) {
      const base: RtRule = { stat, side, conds: [], model: 'any', minConf: null };
      const baseTrain = tally(tr, base), baseTest = tally(te, base);
      // Singles.
      const singles: Array<{ cond: RtCond | null; model: RtRule['model']; rec: MineRec }> = [];
      for (const field of fields) {
        if (field === `own:${stat}`) continue; // the prop's own line is `line`
        const vals = tr.map(o => fieldOf(o, field)).filter((v): v is number => v != null);
        // 659: a yes/no fighter field is tried as yes (≥ 1) and as no (≤ 0).
        const tries: Array<[RtCond['op'], number]> = RT_BOOL.has(field)
          ? (vals.length >= 10 ? [['>=', 1], ['<=', 0]] : [])
          : quantiles(vals).flatMap((v): Array<[RtCond['op'], number]> => [['>=', v], ['<=', v]]);
        for (const [op, v] of tries) {
          const cond: RtCond = { field, op, value: v };
          const rec = tally(tr, { ...base, conds: [cond] });
          out.tried++;
          if (rec.hit + rec.miss >= MINE_MIN_TRAIN) singles.push({ cond, model: 'any', rec });
        }
      }
      // "The model leans the other way" only: a Challenger is graded where it differs
      // from the live lean, so a rule that needs the model on its side could never earn it.
      for (const model of ['against'] as const) {
        const rec = tally(tr, { ...base, model });
        out.tried++;
        if (rec.hit + rec.miss >= MINE_MIN_TRAIN) singles.push({ cond: null, model, rec });
      }
      singles.sort((a, b) => wilsonLow(b.rec) - wilsonLow(a.rec));
      const cands: RtRule[] = singles.map(s => ({ ...base, conds: s.cond ? [s.cond] : [], model: s.model }));
      // Pairs among the best singles (different fields).
      const top = singles.slice(0, BEAM);
      for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) {
        const a = top[i], b = top[j];
        if (a.cond && b.cond && a.cond.field === b.cond.field) continue;
        if (!a.cond && !b.cond) continue;
        const conds = [a.cond, b.cond].filter((c): c is RtCond => !!c);
        const model = a.cond ? b.model : a.model;
        cands.push({ ...base, conds, model });
        out.tried++;
      }
      for (const rule of cands) {
        const trn = tally(tr, rule);
        const n = trn.hit + trn.miss;
        if (n < MINE_MIN_TRAIN || rate(trn) < MINE_MIN_RATE || rate(trn) < rate(baseTrain) + MINE_TRAIN_LIFT) continue;
        out.found++;
        const tst = tally(te, rule);
        if (tst.hit + tst.miss < MINE_MIN_TEST || rate(tst) < MINE_MIN_RATE || rate(tst) < rate(baseTest) + MINE_TEST_LIFT) continue;
        const text = ruleText(rule);
        found.push({ id: minedId(text), rule, text, train: trn, test: tst, baseTrain, baseTest });
      }
    }
  }
  // Best first. A rule that mostly picks the same plays as one already kept (70%+
  // overlap) is a near-copy and is left out, so the list isn't five versions of one idea.
  found.sort((a, b) => wilsonLow({ hit: a.train.hit + a.test.hit, miss: a.train.miss + a.test.miss }) - wilsonLow({ hit: b.train.hit + b.test.hit, miss: b.train.miss + b.test.miss })).reverse();
  const plays = (r: RtRule): Set<number> => { const out = new Set<number>(); obs.forEach((o, i) => { if (ruleMatches(o, r)) out.add(i); }); return out; };
  const keptPlays: Array<{ side: string; set: Set<number> }> = [];
  for (const m of found) {
    const set = plays(m.rule);
    const dup = keptPlays.some(k => {
      if (k.side !== `${m.rule.stat}|${m.rule.side}`) return false;
      let both = 0;
      for (const i of set) if (k.set.has(i)) both++;
      return both / Math.max(1, Math.min(set.size, k.set.size)) >= 0.7;
    });
    if (dup) continue;
    keptPlays.push({ side: `${m.rule.stat}|${m.rule.side}`, set });
    out.kept.push(m);
    if (out.kept.length >= maxKeep) break;
  }
  return out;
}

/** A mined rule's walk-forward record and the side alone's on the same graded cards. */
export interface MinedWalk { cards: number; wf: MineRec; side: MineRec }
/** 'ahead': the walk-forward is a point or more over the side alone. 'behind': it isn't.
 *  'few': under RT_MIN walk-forward plays, too few to judge. 'none': no number to refit. */
export type MinedWalkCall = 'ahead' | 'behind' | 'few' | 'none';

/** The rule's walk-forward record (the 🧪 Rule tester's, on every book's lines and every
 *  card), or null when it has no number to refit. */
export function minedWalk(obs: RtObs[], rule: RtRule): MinedWalk | null {
  const w = rtWalkForward(obs, rule);
  if (!w) return null;
  return { cards: w.cards, wf: { hit: w.wf.hit, miss: w.wf.miss }, side: { hit: w.side.hit, miss: w.side.miss } };
}
/** Whole points the walk-forward is over the side alone, rounded like the edge column. */
export function minedWalkEdge(w: MinedWalk): number {
  return Math.round(rate(w.wf) * 100) - Math.round(rate(w.side) * 100);
}
export function minedWalkCall(w: MinedWalk | null | undefined): MinedWalkCall {
  if (!w) return 'none';
  if (w.wf.hit + w.wf.miss < RT_MIN) return 'few';
  return minedWalkEdge(w) > 0 ? 'ahead' : 'behind';
}
/** Can a survivor be adopted? Not when the walk-forward judges it and it isn't ahead.
 *  With nothing to judge it on ('none', 'few') the held-out cards decide alone, as before. */
export const minedAdoptable = (w: MinedWalk | null | undefined): boolean => minedWalkCall(w) !== 'behind';
