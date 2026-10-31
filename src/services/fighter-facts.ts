// ── GLOW-UP 659 · FIGHTER FIELDS FOR THE RULE TESTER AND THE MINER ───────────
// The 🧪 Rule tester (648) and the Rule Miner (651) could only filter on lines: the
// prop's line, its move, the FT line, his and his opponent's other lines. These
// are facts about the fighters, each worked out from his UFCStats fight history
// AS OF THE CARD (only fights before it count), so a test on a past card never
// sees what happened next:
//   layoff    days since his last fight
//   ufc       UFC fights before this one
//   streak    wins in a row (+) or losses in a row (−) coming in
//   avgmin    average fight length, minutes
//   finish    share of his fights that ended inside the distance, either way (%)
//   slpm      significant strikes landed per minute
//   sapm      significant strikes absorbed per minute
//   td15      takedowns landed per 15 minutes
//   lastwin   1 when he won his last fight
//   kolost    1 when his last fight was a KO/TKO loss
//   lastfin   1 when his last fight ended inside the distance
// Each comes for him (me:) and his opponent (op:), plus two matchup fields (mx:):
// his UFC fights minus the opponent's, and 1 when one fights southpaw (or switch)
// and the other orthodox.
//
// Pure: the analyzer hands in each fighter's history and stance.

/** One past fight, as both the cached UFCStats history and the live FighterDB carry it. */
export interface FactFight {
  event?: string | null; date?: string | null; result?: string | null; method?: string | null;
  timeSecs?: number | null; sigStr?: number | null; td?: number | null;
  oppStats?: { sigStr?: number | null } | null;
}

export type FactKey = 'layoff' | 'ufc' | 'streak' | 'avgmin' | 'finish' | 'slpm' | 'sapm' | 'td15' | 'lastwin' | 'kolost' | 'lastfin';
export type Facts = Partial<Record<FactKey, number>>;

const DAY = 86_400_000;
const r1 = (v: number): number => Math.round(v * 10) / 10;

/** A UFCStats date ("Oct. 25, 2025") as ms. */
export function factDate(d: string | null | undefined): number {
  if (!d) return NaN;
  const t = Date.parse(String(d).replace(/\./g, ''));
  return Number.isFinite(t) ? t : NaN;
}

const finished = (m: string | null | undefined): boolean => /\b(KO|TKO|SUB)/i.test(String(m || ''));

/** His facts coming into a fight on `at`, from the fights before it. `skip` drops
 *  the fight itself when its date is unclear (same event). Null with no history at all. */
export function factsAsOf(history: FactFight[] | null | undefined, at: number, skip?: (h: FactFight) => boolean): Facts | null {
  if (!Array.isArray(history) || !Number.isFinite(at)) return null;
  const prior = history
    .map(h => ({ h, t: factDate(h?.date) }))
    .filter(x => Number.isFinite(x.t) && x.t < at - DAY / 2 && !(skip && skip(x.h)))
    .sort((a, b) => b.t - a.t);
  const f: Facts = { ufc: prior.length };
  if (!prior.length) return f;
  const last = prior[0].h;
  f.layoff = Math.round((at - prior[0].t) / DAY);
  const res = (h: FactFight): string => String(h.result || '').toLowerCase();
  f.lastwin = res(last) === 'win' ? 1 : 0;
  f.kolost = res(last) === 'loss' && /\b(KO|TKO)/i.test(String(last.method || '')) ? 1 : 0;
  f.lastfin = finished(last.method) ? 1 : 0;
  let streak = 0;
  for (const { h } of prior) {
    const r = res(h);
    if (r !== 'win' && r !== 'loss') break;
    const s = r === 'win' ? 1 : -1;
    if (streak && Math.sign(streak) !== s) break;
    streak += s;
  }
  f.streak = streak;
  f.finish = Math.round((prior.filter(x => finished(x.h.method)).length / prior.length) * 100);
  let mins = 0, n = 0, ss = 0, ssMins = 0, abs = 0, absMins = 0, td = 0, tdMins = 0;
  for (const { h } of prior) {
    const m = Number(h.timeSecs) / 60;
    if (!(m > 0)) continue;
    mins += m; n++;
    if (h.sigStr != null && Number.isFinite(Number(h.sigStr))) { ss += Number(h.sigStr); ssMins += m; }
    const a = h.oppStats?.sigStr;
    if (a != null && Number.isFinite(Number(a))) { abs += Number(a); absMins += m; }
    if (h.td != null && Number.isFinite(Number(h.td))) { td += Number(h.td); tdMins += m; }
  }
  if (n) f.avgmin = r1(mins / n);
  if (ssMins > 0) f.slpm = r1(ss / ssMins);
  if (absMins > 0) f.sapm = r1(abs / absMins);
  if (tdMins > 0) f.td15 = r1((td / tdMins) * 15);
  return f;
}

const southpaw = (s: string | null | undefined): boolean | null => {
  const v = String(s || '').toLowerCase();
  if (!v) return null;
  return v.includes('south') || v.includes('switch') ? true : v.includes('orth') ? false : null;
};

/** The field map a rule reads: me:*, op:* and mx:*. */
export function factFields(me: Facts | null, op: Facts | null, meStance?: string | null, opStance?: string | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(me || {})) if (v != null && Number.isFinite(v)) out[`me:${k}`] = v;
  for (const [k, v] of Object.entries(op || {})) if (v != null && Number.isFinite(v)) out[`op:${k}`] = v;
  if (me?.ufc != null && op?.ufc != null) out['mx:exp'] = me.ufc - op.ufc;
  const a = southpaw(meStance), b = southpaw(opStance);
  if (a != null && b != null) out['mx:stance'] = a !== b ? 1 : 0;
  return out;
}

/** The fields, in the order the tester lists them: [field, label, kind]. A yes/no
 *  field reads "≥ 1" as yes and "≤ 0" as no; its two labels are the yes and no wording. */
export type FactFieldDef = { field: string; label: string; group: 'him' | 'opp' | 'matchup'; yes?: string; no?: string };
const ME: Array<[FactKey, string, string?, string?]> = [
  ['layoff', 'days since his last fight'], ['ufc', 'his UFC fights before this one'], ['streak', 'his streak (wins +, losses −)'],
  ['avgmin', 'his average fight length (min)'], ['finish', 'his fights that ended early (%)'],
  ['slpm', 'his strikes landed per minute'], ['sapm', 'his strikes absorbed per minute'], ['td15', 'his takedowns per 15 min'],
  ['lastwin', 'he won his last fight', 'he won his last fight', 'he lost his last fight'],
  ['kolost', 'he was KO’d last time', 'he was KO’d last time', 'he wasn’t KO’d last time'],
  ['lastfin', 'his last fight ended early', 'his last fight ended early', 'his last fight went the distance'],
];
const OP: Array<[FactKey, string, string?, string?]> = [
  ['layoff', 'days since the opponent’s last fight'], ['ufc', 'the opponent’s UFC fights'], ['streak', 'the opponent’s streak (wins +, losses −)'],
  ['avgmin', 'the opponent’s average fight length (min)'], ['finish', 'the opponent’s fights that ended early (%)'],
  ['slpm', 'the opponent’s strikes landed per minute'], ['sapm', 'the opponent’s strikes absorbed per minute'], ['td15', 'the opponent’s takedowns per 15 min'],
  ['lastwin', 'the opponent won his last fight', 'the opponent won his last fight', 'the opponent lost his last fight'],
  ['kolost', 'the opponent was KO’d last time', 'the opponent was KO’d last time', 'the opponent wasn’t KO’d last time'],
  ['lastfin', 'the opponent’s last fight ended early', 'the opponent’s last fight ended early', 'the opponent’s last fight went the distance'],
];
export const FACT_FIELDS: FactFieldDef[] = [
  ...ME.map(([k, label, yes, no]): FactFieldDef => ({ field: `me:${k}`, label, group: 'him', ...(yes ? { yes, no } : {}) })),
  ...OP.map(([k, label, yes, no]): FactFieldDef => ({ field: `op:${k}`, label, group: 'opp', ...(yes ? { yes, no } : {}) })),
  { field: 'mx:exp', label: 'his UFC fights minus the opponent’s', group: 'matchup' },
  { field: 'mx:stance', label: 'opposite stances (southpaw vs orthodox)', group: 'matchup', yes: 'opposite stances (southpaw vs orthodox)', no: 'the same stance' },
];
export const FACT_BOOL = new Set(FACT_FIELDS.filter(f => f.yes).map(f => f.field));
