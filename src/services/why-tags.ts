// ── GLOW-UP 664 · WHY I TOOK IT ──────────────────────────────────────────────
// A tag on each bet saying why he took it (the model, a breakdown, a scout
// read, line value, a fade, his gut, a hedge), and a scorecard that grades
// each reason across cards: how often its legs hit against his overall hit
// rate, and what the bets carrying it made.
//
// Tags live on the bets themselves: a Placed Ledger leg (best_picks_placed_v1)
// and a Parlay Ledger slip (parlay_placed_v1, the slip's tags count for each of
// its legs). Both ledgers sync with the phone item by item, so a tag set on the
// phone reaches the laptop like any other edit.
//
// Honest by construction: a tag set while the bet is still open goes in `why`;
// a tag added after it settled goes in `whyLate` and never counts in the main
// record (it is shown apart), because a reason picked with the result in view
// is a story, not a reason. A late edit can't move an on-time tag either.
//
// Pure: the analyzer hands in the settled legs and bets.

export const WHY_TAGS: ReadonlyArray<readonly [id: string, label: string, tip: string]> = [
  ['model', 'MODEL', 'The model’s lean'],
  ['breakdown', 'BREAKDOWN', 'A 🎙 breakdown'],
  ['scout', 'SCOUT', 'A 🔎 scout read'],
  ['line', 'LINE VALUE', 'A soft line or the best number'],
  ['fade', 'FADE', 'Fading a fighter or the public'],
  ['gut', 'GUT', 'Your own read'],
  ['hedge', 'HEDGE', 'Covering another bet'],
];
const IDS = new Set(WHY_TAGS.map(t => t[0]));
export const whyLabel = (id: string): string => WHY_TAGS.find(t => t[0] === id)?.[1] || id.toUpperCase();
/** A short code for tight spots (the phone's ledger rows). */
const SHORT: Record<string, string> = { model: 'MDL', breakdown: 'BRK', scout: 'SCT', line: 'LINE', fade: 'FADE', gut: 'GUT', hedge: 'HDG' };
export const whyShort = (id: string): string => SHORT[id] || id.slice(0, 4).toUpperCase();

/** Known tag ids only, once each, in WHY_TAGS order. */
export function cleanWhy(v: unknown): string[] {
  const set = new Set(Array.isArray(v) ? v.map(x => String(x)) : []);
  return WHY_TAGS.map(t => t[0]).filter(id => set.has(id) && IDS.has(id));
}

/** What a picker edit writes: on an open bet the on-time tags; on a settled one
 *  only the late tags (on-time tags stay as they were). Empty arrays are dropped. */
export function applyWhyEdit<T extends { why?: string[]; whyLate?: string[]; whyAt?: number }>(rec: T, picked: string[], settled: boolean, now: number): T {
  const out = { ...rec };
  const tags = cleanWhy(picked);
  if (settled) {
    const onTime = new Set(cleanWhy(rec.why));
    const late = tags.filter(t => !onTime.has(t));
    if (late.length) out.whyLate = late; else delete out.whyLate;
  } else {
    if (tags.length) { out.why = tags; out.whyAt = now; } else { delete out.why; delete out.whyAt; }
  }
  return out;
}

/** One settled leg: its tags set in time, tags added after it settled, and whether it hit. */
export interface WhyLeg { key: string; why: string[]; late: string[]; hit: boolean }
/** One settled wager (a straight bet or a slip) with money: its on-time tags and P&L. */
export interface WhyBet { why: string[]; stake: number; pl: number }
export type WhyVerdict = 'beats' | 'trails' | 'same' | 'few';
export interface WhyCell { n: number; hit: number }
export interface WhyRow { tag: string; legs: WhyCell; rate: number; gap: number; verdict: WhyVerdict; bets: { n: number; staked: number; pl: number }; late: WhyCell }
export interface WhyScore { total: WhyCell; tagged: WhyCell; untagged: WhyCell; lateOnly: number; base: number; rows: WhyRow[] }

/** Legs a tag needs before it gets a verdict. */
export const WHY_MIN = 12;

/** Merge the same leg seen in both ledgers (a straight leg that also rides in a slip). */
export function mergeWhyLegs(legs: WhyLeg[]): WhyLeg[] {
  const by = new Map<string, WhyLeg>();
  for (const l of legs) {
    const cur = by.get(l.key);
    if (!cur) { by.set(l.key, { ...l, why: cleanWhy(l.why), late: cleanWhy(l.late) }); continue; }
    cur.why = cleanWhy([...cur.why, ...l.why]);
    cur.late = cleanWhy([...cur.late, ...l.late]).filter(t => !cur.why.includes(t));
  }
  return [...by.values()];
}

export function buildWhyScore(legsIn: WhyLeg[], bets: WhyBet[]): WhyScore {
  const legs = mergeWhyLegs(legsIn);
  const z = (): WhyCell => ({ n: 0, hit: 0 });
  const add = (c: WhyCell, hit: boolean): void => { c.n++; if (hit) c.hit++; };
  const total = z(), tagged = z(), untagged = z();
  let lateOnly = 0;
  const rows = new Map<string, WhyRow>(WHY_TAGS.map(([id]) => [id, { tag: id, legs: z(), rate: 0, gap: 0, verdict: 'few' as WhyVerdict, bets: { n: 0, staked: 0, pl: 0 }, late: z() }]));
  for (const l of legs) {
    add(total, l.hit);
    if (l.why.length) add(tagged, l.hit); else { add(untagged, l.hit); if (l.late.length) lateOnly++; }
    for (const t of l.why) { const r = rows.get(t); if (r) add(r.legs, l.hit); }
    for (const t of l.late) { const r = rows.get(t); if (r) add(r.late, l.hit); }
  }
  for (const b of bets) {
    if (!(b.stake > 0) || !Number.isFinite(b.pl)) continue;
    for (const t of cleanWhy(b.why)) { const r = rows.get(t); if (r) { r.bets.n++; r.bets.staked += b.stake; r.bets.pl += b.pl; } }
  }
  const base = total.n ? total.hit / total.n : 0;
  for (const r of rows.values()) {
    const n = r.legs.n;
    r.rate = n ? r.legs.hit / n : 0;
    r.gap = Math.round((r.rate - base) * 1000) / 10;
    const se = Math.sqrt(Math.max(base * (1 - base), 0.01) / Math.max(n, 1));
    r.verdict = n < WHY_MIN ? 'few' : r.rate - base >= 1.5 * se ? 'beats' : base - r.rate >= 1.5 * se ? 'trails' : 'same';
    r.bets.staked = Math.round(r.bets.staked * 100) / 100;
    r.bets.pl = Math.round(r.bets.pl * 100) / 100;
  }
  return { total, tagged, untagged, lateOnly, base, rows: [...rows.values()].filter(r => r.legs.n || r.late.n || r.bets.n) };
}
