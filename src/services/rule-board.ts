// ── FLIP RULES IN THE CARD GRADING ──────────────────────────────────────────
// The flip rules change leans every card (Archive › Rule Scoreboard), but the
// morning-after grading never named them, so a rule that was failing or only riding
// its side showed only on the board. Each time the laptop re-checks the rule switch on
// the settled record (analyzer.ts checkRuleSwitches), it also saves each flip rule's
// record the way the board grades it (RULE_BOARD_KEY): its side's record since it
// shipped and the status that gives, card by card on its last cards, the switch's own
// window and state, and its same-side base (services/challenger-base.ts). The card
// recap lists them, with ⚠ on a rule that needs a look: FAILING, switched off, or worse
// than taking its side on every posted line of its stat on its cards.
// Display only: keeping, changing or rolling back a rule is his call.
// Pure: no storage, no DOM.

import { chalStatLabel } from './challenger-base.js';
import { fnNormName } from './fight-night.js';
import { RULE_SWITCH_MIN_LEGS, RULE_SWITCH_ON_AT } from './rule-switch.js';

export const RULE_BOARD_KEY = 'rule_board_v1';
/** The legs a rule needs before the board judges it (fewer is EARLY). */
export const RULE_MIN_LEGS = 10;
/** The cards the saved list keeps card by card, the board's strip. */
export const RULE_BOARD_CARDS = 6;

export type RuleStatus = 'wait' | 'early' | 'on' | 'behind' | 'fail' | 'off';
export const RULE_STATUS_LABEL: Record<RuleStatus, string> = { wait: 'WAITING', early: 'EARLY', on: 'ON TRACK', behind: 'BEHIND', fail: 'FAILING', off: 'SWITCHED OFF' };

/** The Rule Scoreboard's verdict on a rule's live record, by its rounded hit rate: ON
 *  TRACK at `keepAt` or better, FAILING at `floor` or less (a price rule only below
 *  it), BEHIND between; EARLY under RULE_MIN_LEGS legs, WAITING with none. A rule the
 *  switch turned off is SWITCHED OFF whatever its record. */
export function ruleStatus(h: number, n: number, keepAt: number, floor: number, off: boolean, price = false): RuleStatus {
  if (off) return 'off';
  if (n <= 0) return 'wait';
  if (n < RULE_MIN_LEGS) return 'early';
  const p = Math.round((h / n) * 100);
  if (p >= keepAt) return 'on';
  return p > floor || (price && p >= floor) ? 'behind' : 'fail';
}

export interface RuleCardRec { key: string; date: string; h: number; n: number }

/** Its legs card by card, oldest first, its last `max` cards (the board's strip). */
export function ruleCardRecs(legs: ReadonlyArray<{ ek: string; date: string; hit: boolean }>, max = RULE_BOARD_CARDS): RuleCardRec[] {
  const m = new Map<string, RuleCardRec>();
  for (const l of legs) {
    let c = m.get(l.ek);
    if (!c) { c = { key: l.ek, date: l.date, h: 0, n: 0 }; m.set(l.ek, c); }
    c.n++; if (l.hit) c.h++;
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-max);
}

export interface RuleBoardEntry {
  id: string;
  version: number;
  title: string;
  stat: string;
  /** The side it calls. */
  side: 'over' | 'under';
  /** What its legs hit in the record it was built on, %. */
  promise: number;
  status: RuleStatus;
  /** Its side's legs since it shipped: the leans it flipped while on, and the ones it
   *  would have flipped while switched off. */
  h: number; n: number; cards: number;
  recent: RuleCardRec[];
  /** The switch's own window and state (rule_switch_v1). */
  sw?: { on: boolean; h: number; n: number; cards: number; changedAt: string | null };
  /** Its same-side base, as its SAME SIDE row shows it (RULE_MIN_LEGS legs or more). */
  base?: { rate: number; edge: number; lines: number; legs: number };
  /** Its picks on the Best Picks board (ON THE BOARD), when the laptop counted them. */
  board?: RuleBoardPicks;
}
export interface RuleBoardStore {
  v: 1;
  /** When the laptop counted it. */
  at: number;
  /** Settled results in the archive when it was counted (chalSettledRows): a recap
   *  that sees more knows results came in after the count. */
  settled: number;
  list: RuleBoardEntry[];
  /** Every rule's board picks together and the rest of the board on those cards. */
  boardAll?: RuleBoardTotal;
}

const recOk = (x: unknown): boolean => {
  const r = x as { h?: unknown; n?: unknown } | null;
  return !!r && typeof r === 'object' && Number.isInteger(r.h) && Number.isInteger(r.n) && (r.h as number) >= 0 && (r.h as number) <= (r.n as number);
};
function baseOk(b: unknown, n: number): boolean {
  const x = b as RuleBoardEntry['base'] | null;
  return !!x && typeof x === 'object' && Number.isFinite(x.rate) && x.rate >= 0 && x.rate <= 1 && Number.isFinite(x.edge)
    && Number(x.lines) > 0 && Number(x.legs) > 0 && x.legs <= n;
}
function swOk(s: unknown): boolean {
  const x = s as RuleBoardEntry['sw'] | null;
  return !!x && typeof x.on === 'boolean' && recOk(x) && Number.isInteger(x.cards) && (x.changedAt === null || typeof x.changedAt === 'string');
}
function boardOk(b: unknown): boolean {
  const x = b as RuleBoardPicks | null;
  return !!x && typeof x === 'object' && recOk(x) && Number.isInteger(x.cards) && x.cards >= 0 && recOk(x.rest);
}
function boardAllOk(b: unknown): boolean {
  const x = b as RuleBoardTotal | null;
  return !!x && typeof x === 'object' && recOk(x.rule) && recOk(x.rest) && Number.isInteger(x.cards) && x.cards >= 0;
}

/** The saved list, or null when there isn't one. An entry that doesn't read drops out;
 *  a base, switch or board record that doesn't read drops out of its entry, which stays,
 *  and so does a total that doesn't read. */
export function ruleBoardStore(raw: unknown): RuleBoardStore | null {
  const s = raw as Partial<RuleBoardStore> | null;
  if (!s || typeof s !== 'object' || s.v !== 1 || !Array.isArray(s.list)) return null;
  const list = s.list.filter((e): e is RuleBoardEntry => !!e && typeof e.id === 'string' && typeof e.title === 'string' && Number.isFinite(e.version)
    && typeof e.stat === 'string' && (e.side === 'over' || e.side === 'under') && e.status in RULE_STATUS_LABEL && Number.isFinite(e.promise)
    && recOk(e) && Number.isInteger(e.cards) && Array.isArray(e.recent) && e.recent.every(c => recOk(c) && c.n > 0 && typeof c.key === 'string' && typeof c.date === 'string'))
    .map(e => {
      let out = e;
      if (out.base !== undefined && !baseOk(out.base, out.n)) { const { base: _b, ...rest } = out; out = rest; }
      if (out.sw !== undefined && !swOk(out.sw)) { const { sw: _s, ...rest } = out; out = rest; }
      if (out.board !== undefined && !boardOk(out.board)) { const { board: _o, ...rest } = out; out = rest; }
      return out;
    });
  return { v: 1, at: Number(s.at) || 0, settled: Number(s.settled) || 0, list, ...(boardAllOk(s.boardAll) ? { boardAll: s.boardAll } : {}) };
}

/** True when two lists hold the same records, whatever order each object's keys come
 *  in: the laptop's storage hands objects back with their keys sorted, so comparing the
 *  saved list's JSON with a new one's would always differ. */
export function ruleBoardSame(a: readonly unknown[], b: readonly unknown[]): boolean {
  const canon = (x: unknown): unknown => Array.isArray(x) ? x.map(canon)
    : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x as object).sort().map(k => [k, canon((x as Record<string, unknown>)[k])])) : x;
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}

/** Why a rule needs a look in the grading: FAILING, switched off, or worse than its
 *  same-side base. Empty when it doesn't. */
export function ruleFlags(e: RuleBoardEntry): string[] {
  const out: string[] = [];
  if (e.status === 'fail') out.push('FAILING');
  if (e.status === 'off') out.push('switched off');
  if (e.base && e.base.edge < 0) out.push('worse than its same-side base');
  return out;
}

const pts = (v: number): string => `${v} point${v === 1 ? '' : 's'}`;
const pct = (h: number, n: number): number => Math.round((h / n) * 100);
const md = (d: string): string => (/^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(5, 10) : d || '—');

/** One line per flip rule for the card recap, `cardKey` the recap's card. */
export function ruleBoardLine(e: RuleBoardEntry, cardKey: string): string {
  const stat = chalStatLabel(e.stat);
  const parts: string[] = [];
  if (!e.n) parts.push(`no settled leg on its side yet, promised ${e.promise}%`);
  else {
    parts.push(`the ${e.side} hit ${e.h} of ${e.n} (${pct(e.h, e.n)}%) on ${e.cards} card${e.cards === 1 ? '' : 's'} since it shipped, promised ${e.promise}%`);
    const here = e.recent.find(c => c.key === cardKey);
    parts.push(here ? `this card ${here.h}/${here.n}` : 'no legs on this card');
    if (e.recent.length > 1 || (e.recent.length === 1 && !here)) parts.push(`by card ${e.recent.map(c => `${md(c.date)} ${c.h}/${c.n}`).join(', ')}`);
  }
  if (e.sw) {
    const w = e.sw.n ? `${e.sw.h}/${e.sw.n} (${pct(e.sw.h, e.sw.n)}%) on its last ${e.sw.cards === 1 ? 'card' : `${e.sw.cards} cards`}` : 'no legs yet';
    parts.push(e.sw.on
      ? `switch on: ${w}, ${e.sw.n < RULE_SWITCH_MIN_LEGS ? `judged at ${RULE_SWITCH_MIN_LEGS} legs` : 'off at 50% or less'}`
      : `switch off${e.sw.changedAt ? ` since ${md(e.sw.changedAt)}` : ''}: ${w}, back on at ${RULE_SWITCH_ON_AT}%+`);
  }
  if (e.base) {
    const did = e.base.edge > 0 ? `it did ${pts(e.base.edge)} better` : e.base.edge < 0 ? `it did ${pts(-e.base.edge)} worse` : 'it was level with it';
    const on = e.base.legs < e.n ? ` on the ${e.base.legs} of its ${e.n} legs with a posted line` : '';
    parts.push(`same side: taking the ${e.side} on every posted ${stat} line on its cards hit ${Math.round(e.base.rate * 100)}% (${e.base.lines} line${e.base.lines === 1 ? '' : 's'}), so${on} ${did}`);
  }
  const flags = ruleFlags(e);
  return `${flags.length ? '⚠ ' : ''}v${e.version} ${e.title} (\`${e.id}\`): ${RULE_STATUS_LABEL[e.status]} · ${parts.join(' · ')}${flags.length ? ` · needs a look: ${flags.join(', ')}` : ''}`;
}

// ── LIVE RECORD ON A FLIPPED PICK ───────────────────────────────────────────
// A pick a flip rule made carries the rule's reason, and the reason quotes the record
// the rule was built on ("so the under has hit 66%"). The switch waits for 20 legs, so a
// rule can sit at FAILING for cards while its picks still read like its backtest. The
// chip beside that reason gives the rule's record since it shipped and its status from
// the saved list, with ⚠ when it needs a look (ruleFlags). Display only: the pick keeps
// its side, and keeping or rolling back the rule is his call.

export interface RuleChip {
  /** "⚠ v64 live 6/12 · FAILING" */
  text: string;
  tip: string;
  /** The status, for its colour. */
  tone: RuleStatus;
  warn: boolean;
}

/** The chip a pick a rule flipped wears beside the rule's reason. */
export function ruleChip(e: RuleBoardEntry): RuleChip {
  const flags = ruleFlags(e);
  const warn = flags.length > 0;
  const label = RULE_STATUS_LABEL[e.status];
  // No-break spaces keep the status with its dot and the ⚠ with the rule when a narrow cell wraps it.
  const text = `${warn ? '⚠\u00a0' : ''}v${e.version} ${e.n ? `live ${e.h}/${e.n} ` : ''}·\u00a0${label}`;
  const tip: string[] = [`v${e.version} ${e.title}: ${label} on the Rule Scoreboard.`];
  tip.push(e.n
    ? `Since it shipped the ${e.side} hit ${e.h} of ${e.n} (${pct(e.h, e.n)}%) on ${e.cards} card${e.cards === 1 ? '' : 's'}; it promised ${e.promise}%.`
    : `No settled leg on its side yet; it promised ${e.promise}%.`);
  if (e.base) {
    const did = e.base.edge > 0 ? `did ${pts(e.base.edge)} better` : e.base.edge < 0 ? `did ${pts(-e.base.edge)} worse` : 'was level with it';
    tip.push(`Taking the ${e.side} on every posted ${chalStatLabel(e.stat)} line on its cards hit ${Math.round(e.base.rate * 100)}%, so it ${did}.`);
  }
  if (e.sw) {
    tip.push(e.sw.on
      ? e.sw.n < RULE_SWITCH_MIN_LEGS ? `The switch judges it at ${RULE_SWITCH_MIN_LEGS} legs.` : 'The switch turns it off at 50% or less.'
      : `Switched off${e.sw.changedAt ? ` since ${md(e.sw.changedAt)}` : ''}; it comes back on at ${RULE_SWITCH_ON_AT}%+.`);
  }
  if (warn) tip.push(`Needs a look: ${flags.join(', ')}.`);
  tip.push('Display only: the pick keeps its side.');
  return { text, tip: tip.join(' '), tone: e.status, warn };
}

/** Display-only: a ranked leg must still match the source lean and saved rule. */
export function parlayRuleChip(
  leg: { stat: string; direction: 'over' | 'under'; offBoard?: boolean },
  leanSide: string | null | undefined,
  entry: RuleBoardEntry | null | undefined,
): RuleChip | null {
  return !leg.offBoard && leanSide === leg.direction && entry?.side === leg.direction && entry.stat === leg.stat
    ? ruleChip(entry) : null;
}

// ── A RULE'S PICKS ON THE BOARD ─────────────────────────────────────────────
// The Rule Scoreboard grades every lean a rule flipped, but his bets come from the Best
// Picks board, so each rule's card also says how the board picks it made did, beside the
// rest of the board on the same cards (Archive › Rule Scoreboard › ON THE BOARD). A board
// pick is a rule's when that fighter and stat's newest pre-card read carries the rule and
// sits on the side the board showed, the same test the morning-after recap marks its
// board rows with, so the counts match the brain's season table. Display only.

/** The stats the flip rules flip, as the Rule Scoreboard reads them. */
export const RULE_FLIP_STATS: ReadonlySet<string> = new Set(['fp', 'ss', 'td', 'ss_r1']);

type SnapLean = { lean?: unknown; line?: unknown; rule?: unknown } | null | undefined;
type LeanSnap = { capturedAt?: unknown; picks?: Array<{ fighter?: unknown; leans?: Record<string, SnapLean> } | null> };

/** Which flip rule made each pick it could have made on one card, keyed
 *  `fighter|stat|side`: one read per fighter and stat, from the newest snapshot that has
 *  it (the card's pre-card lean snapshots), and only while that read carries the rule. */
export function ruleMadeKeys(cardSnaps: readonly unknown[]): Map<string, string> {
  const snaps = (cardSnaps.filter(s => s && typeof s === 'object') as LeanSnap[])
    .slice().sort((a, b) => String(b.capturedAt || '').localeCompare(String(a.capturedAt || '')));
  const out = new Map<string, string>();
  const read = new Set<string>();
  for (const s of snaps) for (const p of s.picks || []) {
    const who = fnNormName(String(p?.fighter ?? ''));
    if (!who) continue;
    for (const [stat, l] of Object.entries(p?.leans || {})) {
      if (!RULE_FLIP_STATS.has(stat) || read.has(`${who}|${stat}`)) continue;
      read.add(`${who}|${stat}`);
      if (!l || (l.lean !== 'over' && l.lean !== 'under') || !Number.isFinite(Number(l.line))) continue;
      if (typeof l.rule === 'string' && l.rule) out.set(`${who}|${stat}|${l.lean}`, l.rule);
    }
  }
  return out;
}

export interface RuleBoardPicks {
  /** The board picks it made, graded. */
  h: number; n: number;
  /** The cards they were on. */
  cards: number;
  /** Every other graded board pick on those cards, none of them a rule's. */
  rest: { h: number; n: number };
}
/** Grades one pick on its card: true hit, false miss, null not settled (or a push). */
export type RuleLegGrade = (ek: string, fighter: string, stat: string, platform: string, side: string, line: number) => boolean | null;

/** Every flip rule's board picks together, and the rest of the board on the same cards. */
export interface RuleBoardTotal {
  /** Every graded board pick a flip rule made. */
  rule: { h: number; n: number };
  /** Every other graded board pick on those cards. */
  rest: { h: number; n: number };
  /** The cards counted: each one's last board before it, on cards where a rule had a read. */
  cards: number;
}
export interface RuleBoardSplit { rules: Map<string, RuleBoardPicks>; total: RuleBoardTotal }

/** Each flip rule's picks on the Best Picks board over every card: on each card's last
 *  saved board (the newest `date`; pass the saves from before each card), the picks a rule
 *  made (ruleMadeKeys on that card's lean snapshots), graded at the board's line, and the
 *  board's other picks on the cards where it made one. `total` puts every rule's picks
 *  together against the rest of the board on every card a rule had a read, the way the
 *  brain's season table splits the board. */
export function ruleBoardSplit(boardSnaps: unknown, leanSnaps: unknown, keyOf: (event: string) => string, grade: RuleLegGrade): RuleBoardSplit {
  const list = (x: unknown): Array<Record<string, any>> => (Array.isArray(x) ? x.filter(s => s && typeof s === 'object') : []);
  const boards = new Map<string, Record<string, any>>();
  for (const s of list(boardSnaps)) {
    const ek = keyOf(String(s.event || ''));
    if (!ek || !Array.isArray(s.picks)) continue;
    const cur = boards.get(ek);
    if (!cur || String(s.date || '').localeCompare(String(cur.date || '')) > 0) boards.set(ek, s);
  }
  const leans = new Map<string, unknown[]>();
  for (const s of list(leanSnaps)) {
    const ek = keyOf(String(s.event || ''));
    if (ek) (leans.get(ek) ?? leans.set(ek, []).get(ek)!).push(s);
  }
  const out = new Map<string, RuleBoardPicks>();
  const total: RuleBoardTotal = { rule: { h: 0, n: 0 }, rest: { h: 0, n: 0 }, cards: 0 };
  for (const [ek, b] of boards) {
    const made = ruleMadeKeys(leans.get(ek) ?? []);
    if (!made.size) continue;
    const graded: Array<{ rule: string | null; hit: boolean }> = [];
    for (const p of b.picks as Array<Record<string, any> | null>) {
      if (!p || (p.lean !== 'over' && p.lean !== 'under')) continue;
      const stat = String(p.source || 'fp');
      const line = p.line == null || p.line === '' ? NaN : Number(p.line);
      const hit = grade(ek, String(p.fighter || ''), stat, String(p.platform || '').toLowerCase(), p.lean, line);
      if (hit == null) continue;
      graded.push({ rule: made.get(`${fnNormName(String(p.fighter || ''))}|${stat}|${p.lean}`) ?? null, hit });
    }
    const rest = graded.filter(g => !g.rule);
    const restH = rest.filter(g => g.hit).length;
    for (const id of new Set(graded.map(g => g.rule).filter((r): r is string => !!r))) {
      const mine = graded.filter(g => g.rule === id);
      const e = out.get(id) ?? { h: 0, n: 0, cards: 0, rest: { h: 0, n: 0 } };
      e.h += mine.filter(g => g.hit).length; e.n += mine.length; e.cards++;
      e.rest.h += restH; e.rest.n += rest.length;
      out.set(id, e);
    }
    if (!graded.length) continue;
    total.cards++;
    for (const g of graded) { const t = g.rule ? total.rule : total.rest; t.n++; if (g.hit) t.h++; }
  }
  return { rules: out, total };
}
/** Each flip rule's picks on the board (ruleBoardSplit without the total): the Rule
 *  Scoreboard's ON THE BOARD row. */
export function ruleBoardPicks(boardSnaps: unknown, leanSnaps: unknown, keyOf: (event: string) => string, grade: RuleLegGrade): Map<string, RuleBoardPicks> {
  return ruleBoardSplit(boardSnaps, leanSnaps, keyOf, grade).rules;
}

// ── RULE PICKS ON TODAY'S BOARD ─────────────────────────────────────────────
// Since the rules first flipped leans, the board picks they made have done worse than
// the rest of the board, and each one wears its rule's live record (ruleChip), but
// nothing said how much of today's board rests on the rules. Best Picks counts them in
// one strip, with each rule's board record so far and all rules' together against the
// rest of the board, from the list the laptop saves (RULE_BOARD_KEY), and its NO RULE
// PICKS chip shows the board without them. Display only: the picks keep their side.

export interface RuleTodayCell {
  id: string;
  /** "v64 TD" */
  label: string;
  /** Its picks on today's board. */
  picks: number;
  status: RuleStatus | null;
  /** It needs a look (ruleFlags): the same ⚠ its picks' chips wear. */
  warn: boolean;
  /** Its picks on the boards before, when the laptop has counted them. */
  board: RuleBoardPicks | null;
}
export interface RuleToday {
  /** Today's board picks, and how many of them a flip rule made. */
  picks: number;
  rulePicks: number;
  /** One per rule with a pick today, the most picks first. */
  cells: RuleTodayCell[];
  /** Every rule's board picks so far against the rest of the board, when counted. */
  total: RuleBoardTotal | null;
}

/** Today's board in one line: `rules` holds each board pick's flip rule (null for a pick
 *  no rule made), `store` the saved list. Null when no pick today is a rule's. */
export function ruleBoardToday(rules: ReadonlyArray<string | null | undefined>, store: Pick<RuleBoardStore, 'list' | 'boardAll'> | null): RuleToday | null {
  const count = new Map<string, number>();
  for (const r of rules) if (r) count.set(r, (count.get(r) || 0) + 1);
  if (!count.size) return null;
  const byId = new Map((store?.list ?? []).map(e => [e.id, e] as const));
  const cells = [...count].map(([id, picks]): RuleTodayCell => {
    const e = byId.get(id);
    return { id, label: e ? `v${e.version} ${chalStatLabel(e.stat)}` : id, picks, status: e?.status ?? null, warn: e ? ruleFlags(e).length > 0 : false, board: e?.board ?? null };
  }).sort((a, b) => b.picks - a.picks || a.id.localeCompare(b.id));
  let rulePicks = 0;
  for (const c of cells) rulePicks += c.picks;
  return { picks: rules.length, rulePicks, cells, total: store?.boardAll ?? null };
}
