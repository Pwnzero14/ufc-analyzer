// ── GLOW-UP 648 · RULE TESTER ───────────────────────────────────────────────
// The brain's rule is "a new rule only once the numbers back it". A Challenger
// earns its numbers one card at a time; this gets them now, from every settled
// card in the archive. A rule is a stat and a side plus up to a few conditions on
// what was known before the fight:
//   line        this prop's line          move     its close minus its open
//   own:<stat>  his line on another stat  opp:<stat>  his opponent's line on it
//   ftline      the fight's FT line       model    the model's lean on this prop
//   conf        the model's confidence on this prop
//   me: op: mx: 659: facts about him, his opponent and the matchup as of the card
//               (layoff, UFC fights, streak, last result, pace…; services/fighter-facts.ts)
// Every settled prop on the rule's stat that meets all the conditions is graded
// on the rule's side at its line (over: result above the line). The verdict uses
// the ledger's 1.5-standard-error bar against 50%, and the side with no
// conditions is shown beside it, so a rule has to beat simply betting the side.
//
// Pure: the analyzer hands in the archive, the snapshots and its keys.

import { FACT_FIELDS, FACT_BOOL } from './fighter-facts.js';

/** 781: what happened in the fight itself, for same-fight what-ifs ("if he lands 2+
 *  takedowns and goes over on control, how does the opponent's SS do?"). Known only
 *  after the fight, so the Rule Miner never uses them and a rule holding one reads as
 *  a what-if, not a pre-fight rule. Filled from both fighters' UFCStats rows for it. */
export const IN_FIELDS: Array<{ field: string; label: string; yes?: string; no?: string }> = [
  { field: 'in:optd', label: 'the opponent’s takedowns in the fight' },
  { field: 'in:opctrl', label: 'the opponent’s control in the fight (min)' },
  { field: 'in:opss', label: 'the opponent’s sig strikes in the fight' },
  { field: 'in:td', label: 'his takedowns in the fight' },
  { field: 'in:ctrl', label: 'his control in the fight (min)' },
  { field: 'in:ss', label: 'his sig strikes in the fight' },
  { field: 'in:mins', label: 'how long the fight lasted (min)' },
  { field: 'in:won', label: 'he won the fight', yes: 'he won the fight', no: 'he lost the fight' },
  { field: 'in:fin', label: 'the fight ended early', yes: 'the fight ended early', no: 'the fight went the distance' },
];
export const isInField = (field: string): boolean => field.startsWith('in:');
/** 781: a rule that conditions on the fight's own results. */
export const isWhatIf = (r: RtRule): boolean => r.conds.some(c => isInField(c.field));

export const RT_STATS = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl'] as const;
export const RT_PROP_TYPES: Record<string, string[]> = {
  fp: ['Fantasy', 'Fantasy_PP'], ss: ['SS'], ss_r1: ['SS_R1'], td: ['TD'], ft: ['FightTime'], ctrl: ['ctrl', 'Control'],
};
export const RT_LABEL: Record<string, string> = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ft: 'FT', ctrl: 'CTRL' };
const BOOK_PREF = ['underdog', 'prizepicks', 'pick6', 'betr', 'draftkings'];

export type RtSide = 'over' | 'under';

export interface RtObs {
  card: string; event: string; date: string; fighter: string; opp: string; stat: string; line: number; open: number | null; result: number;
  own: Record<string, number>; oppLines: Record<string, number>; ft: number | null; model: RtSide | null; conf: number | null;
  /** 784: this prop at each book that posted it (its own line, open and result: PrizePicks FP is on its own scale). */
  books?: Record<string, { line: number; open: number | null; result: number | null }>;
  /** 659: the fighter fields (me:*, op:*, mx:*) as of the card (services/fighter-facts.ts). */
  fx?: Record<string, number>;
}
export type RtOp = '>=' | '<=';
export interface RtCond { field: string; op: RtOp; value: number }
export interface RtRule { stat: string; side: RtSide; conds: RtCond[]; model: 'any' | 'same' | 'against' | 'none'; minConf: number | null;
  /** 784: only props this book posted, graded at its line (null = every book, the archive's preferred line). */
  book?: string | null;
  /** 784: only the newest cards ('last10'), or all of them. */
  since?: 'all' | 'last10' | null }
export type RtVerdict = 'beats' | 'loses' | 'unclear' | 'few';
export interface RtPlay { o: RtObs; res: 'hit' | 'miss' | 'push' }
/** 654: the rule against simply betting the side (the number a rule has to beat). */
export type RtSideVerdict = 'beats' | 'trails' | 'same' | 'few';
export interface RtResult { hit: number; miss: number; push: number; cards: number; verdict: RtVerdict; side: RtSideVerdict; gap: number; base: { hit: number; miss: number; push: number }; plays: RtPlay[]; byCard: Array<{ event: string; date: string; hit: number; miss: number }> }

/** Settled plays a verdict needs. */
export const RT_MIN = 15;

/** 783: the card's day (YYYY-MM-DD) from an archive date: ISO as written, else parsed. */
export function cardDay(d: unknown): string {
  const s = String(d || '');
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return '';
  const x = new Date(t);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
type Row = { event?: unknown; date?: unknown; fighter?: unknown; opponent?: unknown; propType?: unknown; platform?: unknown; line?: unknown; openLine?: unknown; result?: unknown };
type Snap = { event?: unknown; capturedAt?: unknown; picks?: unknown };

/** One observation per card, fighter and stat with a line and a settled result. */
export function buildRuleObs(archive: unknown, snaps: unknown, keyOf: (e: string) => string, norm: (n: string) => string,
  facts?: (fighter: string, opp: string, card: string, date: string) => Record<string, number> | null,
  resolveOpp?: (fighter: string, card: string, date: string) => string | null): RtObs[] {
  const typeToStat = new Map<string, string>();
  for (const [st, ts] of Object.entries(RT_PROP_TYPES)) for (const t of ts) if (!typeToStat.has(t)) typeToStat.set(t, st);
  type P = { line: number; open: number | null; result: number | null; rank: number; books: Record<string, { line: number; open: number | null; result: number | null }> };
  const oppScore = (s: string): number => (!s || /unknown/i.test(s) ? 0 : s.trim().includes(' ') ? 2 : 1);
  const cards = new Map<string, { event: string; date: string; f: Map<string, { name: string; opp: string; p: Map<string, P> }> }>();
  const rows = ((Array.isArray(archive) ? archive : []) as Row[]).filter(r => {
    const line = Number(r?.line);
    return typeToStat.has(String(r?.propType || '')) && r?.line != null && Number.isFinite(line);
  });
  // 783: one card can reach the archive under more than one event name (the feeds name
  // it after different bouts: "UFC Fight Night: Bilal Hasan vs Nilson Rojas" and "UFC
  // Fight Night: Nurmagomedov vs. Song", both 08-29), which split it into two cards and
  // counted its props twice (about a tenth of the observations on 11-13: 34 cards read as 28). UFC runs one card a
  // day, so every name on one day is one card, under the name UFCStats would use ("vs."
  // with surnames) when there is one, else the name with the most rows.
  const names = new Map<string, Map<string, { ck: string; n: number }>>();
  for (const r of rows) {
    const day = cardDay(r.date), ev = String(r.event || ''), ck = keyOf(ev);
    if (!day || !ck) continue;
    const m = names.get(day) || new Map<string, { ck: string; n: number }>();
    const e = m.get(ev) || { ck, n: 0 };
    e.n++;
    m.set(ev, e);
    names.set(day, m);
  }
  const canonOf = new Map<string, string>(), eventOf = new Map<string, string>(), aliasCk = new Map<string, string>();
  const official = (e: string): number => (/\bvs\.\s/i.test(e) ? 1 : 0);
  for (const [day, m] of names) {
    const list = [...m.entries()].sort((a, b) => official(b[0]) - official(a[0]) || b[1].n - a[1].n);
    const [bestEv, best] = list[0];
    for (const [, v] of list) { canonOf.set(`${v.ck}|${day}`, best.ck); aliasCk.set(v.ck, best.ck); }
    eventOf.set(`${best.ck}|${day}`, bestEv);
  }
  for (const r of rows) {
    const stat = typeToStat.get(String(r?.propType || ''))!;
    const line = Number(r.line);
    const day = cardDay(r.date);
    const raw = keyOf(String(r.event || ''));
    const ck = canonOf.get(`${raw}|${day}`) ?? raw;
    const fk = norm(String(r.fighter || ''));
    if (!ck || !fk) continue;
    let c = cards.get(ck);
    if (!c) { c = { event: eventOf.get(`${ck}|${day}`) ?? String(r.event || ''), date: day || String(r.date || '').slice(0, 10), f: new Map() }; cards.set(ck, c); }
    let f = c.f.get(fk);
    if (!f) { f = { name: String(r.fighter || ''), opp: String(r.opponent || ''), p: new Map() }; c.f.set(fk, f); }
    // 781: keep the best opponent any row names (a full name over a surname over "Unknown Opponent").
    if (r.opponent && oppScore(String(r.opponent)) > oppScore(f.opp)) f.opp = String(r.opponent);
    const bi = BOOK_PREF.indexOf(String(r.platform || '').toLowerCase());
    const rank = (bi < 0 ? 99 : bi) + (stat === 'fp' && String(r.propType) === 'Fantasy_PP' ? 50 : 0);
    const res = Number(r.result);
    const prev = f.p.get(stat);
    const open = r.openLine != null && Number.isFinite(Number(r.openLine)) ? Number(r.openLine) : null;
    const bk = String(r.platform || '').toLowerCase();
    const books = prev?.books || {};
    if (bk && !(bk in books)) books[bk] = { line, open, result: r.result != null && Number.isFinite(res) ? res : null };
    if (!prev || rank < prev.rank) f.p.set(stat, { line, open, result: r.result != null && Number.isFinite(res) ? res : null, rank, books });
  }
  // The model's lean per card, fighter and stat (newest snapshot of each card).
  const snapBy = new Map<string, Snap>();
  for (const s of (Array.isArray(snaps) ? snaps : []) as Snap[]) {
    const raw = keyOf(String(s?.event || ''));
    const ck = aliasCk.get(raw) ?? raw;
    if (!ck || !Array.isArray(s?.picks)) continue;
    const prev = snapBy.get(ck);
    if (!prev || String(s.capturedAt || '') > String(prev.capturedAt || '')) snapBy.set(ck, s);
  }
  // 781: Pick6 rows name the opponent by surname and some rows by "Unknown Opponent".
  // Resolve them on the card (a unique surname, or the fighter who names this one as his
  // opponent), else from his fight history, so the opponent's lines reach the rule.
  const last = (n: string): string => norm(n).split(' ').pop() || '';
  for (const [ck, c] of cards) {
    for (const [fk, f] of c.f) {
      if (oppScore(f.opp) === 2 && c.f.has(norm(f.opp))) continue;
      let hit: string | null = null;
      if (oppScore(f.opp) >= 1) {
        const m = [...c.f.entries()].filter(([gk]) => gk !== fk && last(gk) === last(f.opp));
        if (m.length === 1) hit = m[0][1].name;
      }
      if (!hit) {
        const m = [...c.f.entries()].filter(([gk, g]) => gk !== fk && oppScore(g.opp) >= 1 && (norm(g.opp) === fk || (oppScore(g.opp) === 1 && last(g.opp) === last(f.name))));
        if (m.length === 1) hit = m[0][1].name;
      }
      if (!hit && resolveOpp) hit = resolveOpp(f.name, ck, c.date);
      if (hit) f.opp = hit;
    }
  }
  const out: RtObs[] = [];
  for (const [ck, c] of cards) {
    const model = new Map<string, { lean: RtSide; conf: number | null }>();
    for (const p of (snapBy.get(ck)?.picks || []) as Array<{ fighter?: unknown; lean?: unknown; source?: unknown; confidence?: unknown; leans?: Record<string, { lean?: unknown; conf?: unknown } | undefined> }>) {
      const fk = norm(String(p?.fighter || ''));
      if (!fk) continue;
      const per: Array<[string, unknown, unknown]> = p.leans && typeof p.leans === 'object'
        ? Object.entries(p.leans).map(([st, l]) => [st, l?.lean, l?.conf])
        : [[String(p.source || 'fp'), p.lean, p.confidence]];
      for (const [st, lean, conf] of per) if (lean === 'over' || lean === 'under') model.set(`${fk}|${st}`, { lean, conf: Number.isFinite(Number(conf)) ? Number(conf) : null });
    }
    for (const [fk, f] of c.f) {
      const of = c.f.get(norm(f.opp));
      const own: Record<string, number> = {};
      for (const [st, p] of f.p) own[st] = p.line;
      const oppLines: Record<string, number> = {};
      if (of) for (const [st, p] of of.p) oppLines[st] = p.line;
      const ft = f.p.get('ft')?.line ?? of?.p.get('ft')?.line ?? null;
      const fx = facts ? facts(f.name, f.opp, ck, c.date) || undefined : undefined;
      for (const [st, p] of f.p) {
        if (p.result == null) continue;
        // FT is one prop per fight: keep it once, from the corner whose name sorts first.
        if (st === 'ft' && of && norm(f.opp) < fk) continue;
        const m = model.get(`${fk}|${st}`);
        out.push({ card: ck, event: c.event, date: c.date, fighter: f.name, opp: f.opp, stat: st, line: p.line, open: p.open, result: p.result, own, oppLines, ft, model: m?.lean ?? null, conf: m?.conf ?? null, books: p.books, ...(fx ? { fx } : {}) });
      }
    }
  }
  return out;
}

/** A field's value on one observation (780: exported for the THIS CARD picker's medians). */
export function rtFieldValue(o: RtObs, field: string): number | null {
  if (field === 'line') return o.line;
  if (field === 'move') return o.open == null ? null : Math.round((o.line - o.open) * 100) / 100;
  if (field === 'ftline') return o.ft;
  if (field.startsWith('own:')) return o.own[field.slice(4)] ?? null;
  if (field.startsWith('opp:')) return o.oppLines[field.slice(4)] ?? null;
  if (field.startsWith('me:') || field.startsWith('op:') || field.startsWith('mx:') || isInField(field)) return o.fx?.[field] ?? null;
  return null;
}

export function ruleMatches(o: RtObs, r: RtRule): boolean {
  if (o.stat !== r.stat) return false;
  for (const c of r.conds) {
    const v = rtFieldValue(o, c.field);
    if (v == null || !Number.isFinite(c.value)) return false;
    if (c.op === '>=' ? v < c.value : v > c.value) return false;
  }
  if (r.model === 'none' && o.model != null) return false;
  if (r.model === 'same' && o.model !== r.side) return false;
  if (r.model === 'against' && (o.model == null || o.model === r.side)) return false;
  if (r.minConf != null && (o.conf == null || o.conf < r.minConf)) return false;
  return true;
}

const grade = (o: RtObs, side: RtSide): 'hit' | 'miss' | 'push' => (o.result === o.line ? 'push' : (side === 'over' ? o.result > o.line : o.result < o.line) ? 'hit' : 'miss');

export function rtVerdict(hit: number, miss: number): RtVerdict {
  const n = hit + miss;
  if (n < RT_MIN) return 'few';
  const p = hit / n, se = Math.sqrt(0.25 / n);
  if (Math.abs(p - 0.5) < 1.5 * se) return 'unclear';
  return p > 0.5 ? 'beats' : 'loses';
}

/** 654: does the rule beat the side alone? Its plays are a subset of the side's, so
 *  the gap is read against the side's rate with the rule's sample: 1.5 standard
 *  errors either way, else "no extra edge". `gap` is in points. */
export function rtSideVerdict(hit: number, miss: number, base: { hit: number; miss: number }): { side: RtSideVerdict; gap: number } {
  const n = hit + miss, bn = base.hit + base.miss;
  if (!n || !bn) return { side: 'few', gap: 0 };
  const p = hit / n, q = base.hit / bn;
  const gap = Math.round((p - q) * 1000) / 10;
  if (n < RT_MIN) return { side: 'few', gap };
  const se = Math.sqrt(Math.max(q * (1 - q), 0.01) / n);
  return { side: p - q >= 1.5 * se ? 'beats' : q - p >= 1.5 * se ? 'trails' : 'same', gap };
}

export function runRule(obs: RtObs[], r: RtRule): RtResult {
  const base = { hit: 0, miss: 0, push: 0 };
  const plays: RtPlay[] = [];
  const cards = new Map<string, { event: string; date: string; hit: number; miss: number }>();
  for (const o of obs) {
    if (o.stat !== r.stat) continue;
    const g = grade(o, r.side);
    base[g]++;
    if (!ruleMatches(o, r)) continue;
    plays.push({ o, res: g });
    const c = cards.get(o.card) || { event: o.event, date: o.date, hit: 0, miss: 0 };
    if (g === 'hit') c.hit++; else if (g === 'miss') c.miss++;
    cards.set(o.card, c);
  }
  const hit = plays.filter(p => p.res === 'hit').length, miss = plays.filter(p => p.res === 'miss').length;
  plays.sort((a, b) => b.o.date.localeCompare(a.o.date));
  return { hit, miss, push: plays.length - hit - miss, cards: cards.size, verdict: rtVerdict(hit, miss), ...rtSideVerdict(hit, miss, base), base, plays, byCard: [...cards.values()].sort((a, b) => b.date.localeCompare(a.date)) };
}

/** 784: the observations a rule's book and card filters leave: the newest 10 cards,
 *  and/or only props one book posted, regraded at that book's own line (and result:
 *  PrizePicks FP is scored on its own scale). The side alone is read on the same view,
 *  so the comparison stays fair. */
export const RT_BOOKS: Array<[string, string]> = [['pick6', 'P6'], ['underdog', 'UD'], ['prizepicks', 'PP'], ['draftkings_sportsbook', 'DK'], ['betr', 'BTR']];
export function rtView(obs: RtObs[], r: { book?: string | null; since?: string | null }): RtObs[] {
  let out = obs;
  if (r.since === 'last10') {
    const days = new Set([...new Set(obs.map(o => o.date))].sort().slice(-10));
    out = out.filter(o => days.has(o.date));
  }
  if (r.book) {
    const b = r.book;
    out = out.flatMap(o => { const x = o.books?.[b]; return x && x.result != null ? [{ ...o, line: x.line, open: x.open, result: x.result }] : []; });
  }
  return out;
}
export function rtFilterText(r: { book?: string | null; since?: string | null }): string {
  const parts: string[] = [];
  if (r.book) parts.push(`on ${RT_BOOKS.find(([k]) => k === r.book)?.[1] || r.book} lines`);
  if (r.since === 'last10') parts.push('the last 10 cards');
  return parts.join(', ');
}

/** 654b: the funnel — how many plays survive each step of the rule (the side alone,
 *  then each condition in turn, then the model and its confidence) and how often
 *  the survivors hit, so you see which condition is doing the work. */
export interface RtStep { key: string; hit: number; miss: number }
export function ruleFunnel(obs: RtObs[], r: RtRule): RtStep[] {
  const mine = obs.filter(o => o.stat === r.stat);
  const tally = (rule: RtRule): { hit: number; miss: number } => {
    let hit = 0, miss = 0;
    for (const o of mine) { if (!ruleMatches(o, rule)) continue; const g = grade(o, rule.side); if (g === 'hit') hit++; else if (g === 'miss') miss++; }
    return { hit, miss };
  };
  const base: RtRule = { stat: r.stat, side: r.side, conds: [], model: 'any', minConf: null };
  const steps: RtStep[] = [{ key: 'side', ...tally(base) }];
  r.conds.forEach((_, i) => steps.push({ key: `cond${i}`, ...tally({ ...base, conds: r.conds.slice(0, i + 1) }) }));
  if (r.model !== 'any') steps.push({ key: 'model', ...tally({ ...base, conds: r.conds, model: r.model }) });
  if (r.minConf != null) steps.push({ key: 'conf', ...tally({ ...base, conds: r.conds, model: r.model, minConf: r.minConf }) });
  return steps;
}

export const RT_FIELDS: Array<[string, string]> = [
  ['line', 'this prop’s line'], ['move', 'its line move (close − open)'], ['ftline', 'the fight’s FT line'],
  ...(['fp', 'ss', 'ss_r1', 'td', 'ctrl'] as const).map((s): [string, string] => [`own:${s}`, `his ${RT_LABEL[s]} line`]),
  ...(['fp', 'ss', 'ss_r1', 'td', 'ctrl'] as const).map((s): [string, string] => [`opp:${s}`, `opponent’s ${RT_LABEL[s]} line`]),
  // 659: the fighter fields.
  ...FACT_FIELDS.map((f): [string, string] => [f.field, f.label]),
  // 781: what happened in the fight (what-ifs).
  ...IN_FIELDS.map((f): [string, string] => [f.field, f.label]),
];
/** 659: yes/no fields: "≥ 1" is yes, "≤ 0" is no. */
export const RT_BOOL = new Set([...FACT_BOOL, ...IN_FIELDS.filter(f => f.yes).map(f => f.field)]);
/** 659: which group a field is listed under in the tester. */
export function rtFieldGroup(field: string): 'lines' | 'him' | 'opp' | 'matchup' | 'fight' {
  if (isInField(field)) return 'fight';
  return FACT_FIELDS.find(f => f.field === field)?.group || 'lines';
}

/** The rule in words, for the result line and the brain. */
/** One condition in words (659: a yes/no field reads as its yes or no wording). */
export function condText(c: RtCond): string {
  const b = RT_BOOL.has(c.field) ? [...FACT_FIELDS, ...IN_FIELDS].find(x => x.field === c.field) : undefined;
  if (b) return c.op === '>=' ? b.yes! : b.no!;
  // 780: words, not symbols: "this prop's line 33.5 or under" (the number itself counts).
  return `${RT_FIELDS.find(([k]) => k === c.field)?.[1] || c.field} ${c.value} or ${c.op === '>=' ? 'over' : 'under'}`;
}
export function ruleText(r: RtRule): string {
  const parts = r.conds.map(condText);
  if (r.model === 'same') parts.push('the model leans the same way');
  if (r.model === 'against') parts.push('the model leans the other way');
  if (r.model === 'none') parts.push('the model has no lean');
  if (r.minConf != null) parts.push(`model confidence ${r.minConf} or over`);
  const filt = rtFilterText(r);
  const text = `${RT_LABEL[r.stat] || r.stat.toUpperCase()} ${r.side.toUpperCase()}${parts.length ? ` when ${parts.join(' and ')}` : ''}${filt ? ` (${filt})` : ''}`;
  return isWhatIf(r) ? `What if: ${text} (uses what happened in the fight)` : text;
}

// ── Idea 5 (11-27) · WALK-FORWARD CUTS ──────────────────────────────────────
// A cut typed after seeing the whole season can look better than it is. Walk-forward
// grades each card with the cut refit on the cards before it only: after a warm-up of
// RT_WF_WARMUP cards, every number in the rule (up to RT_WF_MAX_FIELDS of them; a
// yes/no field stays as typed) is searched over the deciles of what came before, and
// the cut whose plays hit best, pulled toward the side's own rate by RT_WF_PRIOR plays,
// with RT_MIN plays or more, grades the next card. The typed cut and the side alone are
// graded on the same cards, so the three records compare like for like: a card with too
// few plays before it to refit is listed but left out of all three totals, so a weak
// early card it skipped can't make the refit look ahead of the side.

/** Cards held back before the first card walk-forward grades. */
export const RT_WF_WARMUP = 6;
/** Numbers refit at most (the first ones in the rule). */
export const RT_WF_MAX_FIELDS = 2;
/** Phantom plays at the side's rate that a candidate cut's record is pulled toward, so a
 *  tiny slice that happened to hit doesn't win the search. */
export const RT_WF_PRIOR = 10;
const RT_WF_GRID = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

export interface RtTally { hit: number; miss: number; push: number }
export interface RtWalkCard { event: string; date: string; cuts: number[] | null; wf: RtTally; fixed: RtTally; side: RtTally }
export interface RtWalk {
  /** Indexes into the rule's conds of the numbers refit. */
  fields: number[];
  warmup: number;
  /** Cards graded after the warm-up with a refit cut (the cards the three totals cover). */
  cards: number;
  /** Cards after the warm-up where no cut had RT_MIN plays on the cards before it: listed
   *  in byCard (cuts null) but left out of every total. */
  skipped: number;
  /** The refit cuts, the typed cut and the side alone, on the same graded cards. */
  wf: RtTally; fixed: RtTally; side: RtTally;
  /** The cuts refit on every card so far: what the next card would use (null: none fits). */
  latest: number[] | null;
  /** The refit record against the side alone on the same cards (rtSideVerdict). */
  verdict: RtSideVerdict; gap: number;
  byCard: RtWalkCard[];
}

const tally = (): RtTally => ({ hit: 0, miss: 0, push: 0 });
/** The q-th quantile of sorted values, as a value that was seen (lines stay on .5s). */
const seenQuantile = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];

/** Walk-forward record of a rule with a number in it; null when it has none to refit.
 *  `obs` is the view the rule is run on (book and card filters already applied). */
export function rtWalkForward(obs: RtObs[], r: RtRule, opts: { warmup?: number; minPlays?: number; prior?: number } = {}): RtWalk | null {
  const warmup = opts.warmup ?? RT_WF_WARMUP, minPlays = opts.minPlays ?? RT_MIN, prior = opts.prior ?? RT_WF_PRIOR;
  const fields = r.conds.map((c, i) => (RT_BOOL.has(c.field) || !Number.isFinite(c.value) ? -1 : i)).filter(i => i >= 0).slice(0, RT_WF_MAX_FIELDS);
  if (!fields.length) return null;
  const rest: RtRule = { ...r, conds: r.conds.filter((_, i) => !fields.includes(i)) };
  type Row = { card: number; g: 'hit' | 'miss' | 'push'; rest: boolean; fixed: boolean; v: Array<number | null> };
  const mine = obs.filter(o => o.stat === r.stat);
  const order = [...new Map(mine.map(o => [o.card, o.date] as [string, string])).entries()].sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
  const idx = new Map(order.map(([k], i) => [k, i] as [string, number]));
  const meta = order.map(([k, date]) => ({ key: k, date, event: mine.find(o => o.card === k)?.event || k }));
  const rows: Row[] = mine.map(o => ({
    card: idx.get(o.card)!, g: grade(o, r.side), rest: ruleMatches(o, rest), fixed: ruleMatches(o, r),
    v: fields.map(i => { const x = rtFieldValue(o, r.conds[i].field); return x != null && Number.isFinite(x) ? x : null; }),
  }));
  const ops = fields.map(i => r.conds[i].op);
  const keeps = (row: Row, cuts: number[]): boolean => cuts.every((c, j) => { const x = row.v[j]; return x != null && (ops[j] === '>=' ? x >= c : x <= c); });
  /** The best cuts on the rows of cards before `upTo` (exclusive), or null. */
  const fit = (upTo: number): number[] | null => {
    const train = rows.filter(x => x.card < upTo);
    let sh = 0, sm = 0;
    for (const x of train) { if (x.g === 'hit') sh++; else if (x.g === 'miss') sm++; }
    const q = sh + sm ? sh / (sh + sm) : 0.5;
    const pool = train.filter(x => x.rest);
    const grids = fields.map((_, j) => {
      const vals = pool.map(x => x.v[j]).filter((x): x is number => x != null).sort((a, b) => a - b);
      return vals.length ? [...new Set(RT_WF_GRID.map(p => seenQuantile(vals, p)))] : [];
    });
    if (grids.some(g => !g.length)) return null;
    let best: number[] | null = null, bestScore = -1, bestN = -1;
    const walk = (j: number, cuts: number[]): void => {
      if (j === grids.length) {
        let h = 0, m = 0;
        for (const x of pool) { if (!keeps(x, cuts)) continue; if (x.g === 'hit') h++; else if (x.g === 'miss') m++; }
        const n = h + m;
        if (n < minPlays) return;
        const score = (h + prior * q) / (n + prior);
        if (score > bestScore + 1e-12 || (Math.abs(score - bestScore) <= 1e-12 && n > bestN)) { best = cuts.slice(); bestScore = score; bestN = n; }
        return;
      }
      for (const c of grids[j]) { cuts.push(c); walk(j + 1, cuts); cuts.pop(); }
    };
    walk(0, []);
    return best;
  };
  const wf = tally(), fixed = tally(), side = tally();
  const byCard: RtWalkCard[] = [];
  let skipped = 0;
  for (let i = warmup; i < order.length; i++) {
    const cuts = fit(i);
    if (!cuts) skipped++;
    const c: RtWalkCard = { event: meta[i].event, date: meta[i].date, cuts, wf: tally(), fixed: tally(), side: tally() };
    for (const x of rows) {
      if (x.card !== i) continue;
      c.side[x.g]++;
      if (x.fixed) c.fixed[x.g]++;
      if (cuts && x.rest && keeps(x, cuts)) c.wf[x.g]++;
    }
    if (cuts) for (const [to, from] of [[wf, c.wf], [fixed, c.fixed], [side, c.side]] as Array<[RtTally, RtTally]>) { to.hit += from.hit; to.miss += from.miss; to.push += from.push; }
    byCard.push(c);
  }
  const sv = rtSideVerdict(wf.hit, wf.miss, side);
  return { fields, warmup, cards: byCard.length - skipped, skipped, wf, fixed, side, latest: fit(order.length), verdict: sv.side, gap: sv.gap, byCard: byCard.reverse() };
}
