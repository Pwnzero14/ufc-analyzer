// ── GLOW-UP 639 · CARD RECAP ────────────────────────────────────────────────
// Once a card has settled, the laptop writes one recap beside the project
// (Downloads/ufc_project_v2/breakdowns/recap/<card>.md and .json): every lean
// graded by where it came from, and the biggest misses with what was said about
// them. A Claude session told to "grade the card" reads it and writes the brain's
// card note and lessons from it (the grade-card skill), instead of piecing the
// card together by hand.
//
// Sources, each graded from the settled archive the way breakdown leans are
// (bdGradeLeans, so a line and a stat are read the same way everywhere):
//   board     the Best Picks board as last saved for the card (what was shown)
//   model     every stat lean in the card's newest lean snapshot
//   scout     the 🔎 scout reads (scout_leans_v1, locked before the first fight)
//   bd        the 🎙 breakdown leans (breakdown_leans_v1)
//   checks    the ⚑ Challenger calls logged for the card (shadow_calls_v1)
//   bets      his own legs (straight bets and slip legs)
// It also carries the tracked Challengers ready for his call (40+ legs where they
// differ from the live lean, as the laptop last counted them: challenger-ready.ts),
// each with its same-side base, so the grading can put each one to him, and each flip
// rule's record as the Rule Scoreboard grades it (rule-board.ts), with ⚠ on one that
// needs a look. Under each rule it names the leans the rule flipped on this card, with
// each line and result, and a board pick a rule made says so, so a miss it made lands
// on the rule in the lessons. The board's record is split the same way (the picks a rule
// made against the rest), and the brain's season table keeps that split card by card.
// Pure: no storage, no DOM. background.ts gathers the storage and saves the files.

import { bdGradeLeans, BD_STAT_LABEL, scoutEffect } from './breakdowns.js';
import type { BdLean, BdLeanStore, BdStat } from './breakdowns.js';
import { fnNormName } from './fight-night.js';
import { cardTitleLookup } from './card-title-history.js';
import { canceledBoutLookup } from './bout-cancellations.js';
import { chalReadyStore, chalReadyLine, chalSettledRows } from './challenger-ready.js';
import type { ChalReadyEntry } from './challenger-ready.js';
import { ruleBoardStore, ruleBoardLine, ruleFlags, ruleMadeKeys, RULE_FLIP_STATS, RULE_STATUS_LABEL } from './rule-board.js';
import type { RuleBoardEntry } from './rule-board.js';

export const RECAP_KEY = 'card_recap_v1';
export const RECAP_DIR = 'ufc_project_v2/breakdowns/recap';

const GRADED_STATS = new Set<string>(['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl', 'kd']);
type Res = 'hit' | 'miss' | 'void' | undefined;

export interface RecapCard { event: string; key: string; date: string; ts: number; roster: string[] }
export interface RecapRow {
  fighter: string | null;
  opponent: string | null;
  stat: string;
  dir: 'over' | 'under';
  line: number | null;
  book: string | null;
  conf?: number | null;
  result: Res;
  actual: number | null;
  note?: string;
  /** checks: which challenger; scout: what it did to the model. */
  tag?: string;
  /** board: the flip rule that made this pick (a lean it flipped to this side). */
  rule?: string;
}
/** A lean a flip rule flipped on this card or, while the rule was switched off or another
 *  rule had the last word (`by`), would have flipped (`shadow`), graded on the rule's side
 *  at the line it was read at. `board`: the Best Picks board showed that side for that
 *  fighter and stat. */
export interface RecapFlip extends RecapRow { rule: string; shadow: boolean; board: boolean; by?: string }
export interface Tally { hit: number; miss: number; open: number; byStat: Record<string, [number, number]> }
export interface Recap {
  v: 1;
  card: { event: string; key: string; date: string };
  generatedAt: string;
  /** Fighters with a settled result row / on the card. */
  settled: number; fighters: number;
  board: Tally; model: Tally; scout: Tally & { byEffect: Record<'agree' | 'against' | 'none', [number, number]> }; bd: Tally;
  checks: Array<{ id: string; hit: number; miss: number; vsLive: [number, number] }>;
  bets: Tally & { staked: number; returned: number; slips: number };
  misses: Array<RecapRow & { said: string[] }>;
  rows: { board: RecapRow[]; scout: RecapRow[]; bd: RecapRow[]; checks: RecapRow[]; bets: RecapRow[] };
  /** Tracked Challengers ready for his call, as the laptop last counted them; null on a
   *  build that doesn't save them. `current`: no result has settled since the count. */
  ready?: { at: string; current: boolean; list: ChalReadyEntry[] } | null;
  /** Each flip rule's record as the laptop last counted it; null on a build that
   *  doesn't save them. `current` as for `ready`. */
  rules?: { at: string; current: boolean; list: RuleBoardEntry[] } | null;
  /** The leans the flip rules flipped on this card (and would have, while switched off). */
  flipped?: RecapFlip[];
}

const tally = (rows: RecapRow[]): Tally => {
  const t: Tally = { hit: 0, miss: 0, open: 0, byStat: {} };
  for (const r of rows) {
    if (r.result === 'hit' || r.result === 'miss') {
      const i = r.result === 'hit' ? 0 : 1;
      if (i === 0) t.hit++; else t.miss++;
      (t.byStat[BD_STAT_LABEL[r.stat as BdStat] || r.stat.toUpperCase()] ||= [0, 0])[i]++;
    } else if (!r.result) t.open++;
  }
  return t;
};
const bookLabel = (b: string | null | undefined): string | null => {
  const s = String(b || '');
  if (!s) return null;
  if (/prize|^pp$/i.test(s)) return 'PP';
  if (/underdog|^ud$/i.test(s)) return 'UD';
  if (/pick6|^p6$/i.test(s)) return 'P6';
  if (/betr|^bt$/i.test(s)) return 'BT';
  if (/draft|^dk$/i.test(s)) return 'DK';
  return s;
};
/** A flip rule by name and Rule Scoreboard status, from the saved list when it has it. */
const ruleName = (id: string, list: readonly RuleBoardEntry[] | null | undefined): string => {
  const e = list?.find(x => x.id === id);
  return e ? `v${e.version} ${e.title} (\`${id}\`), ${RULE_STATUS_LABEL[e.status]}${ruleFlags(e).length ? ' ⚠' : ''}` : `\`${id}\``;
};

/** Grades plain rows (fighter, stat, side, line) from the archive with bdGradeLeans. */
export function recapGrade(card: RecapCard, rows: RecapRow[], archive: unknown, keyOf: (e: string) => string, now = Date.now()): RecapRow[] {
  const idx: number[] = [];
  const leans: BdLean[] = [];
  rows.forEach((r, i) => {
    if (r.result || !GRADED_STATS.has(r.stat) || (!r.fighter && r.stat !== 'ft')) return;
    idx.push(i);
    const f1 = r.fighter || card.roster[0] || '', f2 = r.opponent || '';
    leans.push({ id: `${i}`, f1, f2, fighter: r.stat === 'ft' ? null : r.fighter, stat: r.stat as BdStat, dir: r.dir, n: 1, of: 1, line: r.line, book: r.book });
  });
  if (!leans.length) return rows;
  // FT needs both corners named: the fight time is read off either one.
  for (const l of leans) if (l.stat === 'ft' && !l.f2) { const opp = rows[Number(l.id)].opponent; if (opp) l.f2 = opp; }
  const store: BdLeanStore = { [card.key]: { v: 1, card: { event: card.event, key: card.key }, lockedAt: card.ts, leans } };
  const graded = bdGradeLeans(store, archive, keyOf, now)?.[card.key]?.leans ?? leans;
  const out = rows.slice();
  graded.forEach((l, j) => { out[idx[j]] = { ...out[idx[j]], result: l.result, actual: l.actual ?? null }; });
  return out;
}

const fromLean = (l: BdLean, tag?: string): RecapRow => ({
  fighter: l.fighter, opponent: l.fighter ? (fnNormName(l.fighter) === fnNormName(l.f1) ? l.f2 : l.f1) : null,
  stat: l.stat, dir: l.dir, line: l.line, book: l.book, conf: l.model?.conf ?? null, result: l.result, actual: l.actual ?? null, note: l.why, tag,
});

export interface RecapInput {
  card: RecapCard;
  archive: unknown;
  keyOf: (e: string) => string;
  boardSnaps: unknown;
  leanSnaps: unknown;
  scout: unknown;
  bd: unknown;
  shadow: unknown;
  /** The laptop's saved ready-for-your-call list (challenger_ready_v1). */
  ready?: unknown;
  /** The laptop's saved flip rule records (rule_board_v1). */
  rules?: unknown;
  placed: unknown;
  slips: unknown;
  /** 1113: card_title_history_v1, so bets filed under the card's earlier headline count. */
  titles?: unknown;
  /** 1113: official_bout_history_v1, so a slip whose every bout fell off the card counts as void, as on Fight night. */
  bouts?: unknown;
  now?: number;
}

/** The card's recap, or null when no fight on it has settled yet. */
export function buildRecap(inp: RecapInput): Recap | null {
  const { card, keyOf } = inp;
  const now = inp.now ?? Date.now();
  const same = (e: unknown): boolean => keyOf(String(e || '')) === card.key;
  // How much of the card has settled.
  const rows = (Array.isArray(inp.archive) ? inp.archive : []) as Array<{ event?: string; fighter?: string; result?: unknown }>;
  const settledNames = new Set(rows.filter(r => same(r.event) && r.result != null && Number.isFinite(Number(r.result))).map(r => fnNormName(r.fighter)));
  if (!settledNames.size) return null;
  const grade = (rs: RecapRow[]): RecapRow[] => recapGrade(card, rs, inp.archive, keyOf, now);

  // Board: the newest Best Picks snapshot of the card.
  const bsnap = ((Array.isArray(inp.boardSnaps) ? inp.boardSnaps : []) as Array<{ event?: string; date?: string; picks?: Array<Record<string, unknown>> }>)
    .filter(s => s && same(s.event) && Array.isArray(s.picks)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
  const boardRows = grade((bsnap?.picks || []).filter(p => p && (p['lean'] === 'over' || p['lean'] === 'under')).map(p => ({
    fighter: String(p['fighter'] || ''), opponent: (p['opponent'] as string) || null, stat: String(p['source'] || 'fp'), dir: p['lean'] as 'over' | 'under',
    line: Number.isFinite(Number(p['line'])) ? Number(p['line']) : null, book: bookLabel(p['platform'] as string),
    conf: Number.isFinite(Number(p['displayedConfidence'])) ? Number(p['displayedConfidence']) : Number(p['confidence']) || null,
    result: undefined, actual: null, note: String(p['verdict'] || '') || undefined,
  })));

  // Model: every stat lean in the newest lean snapshot.
  const cardSnaps = ((Array.isArray(inp.leanSnaps) ? inp.leanSnaps : []) as Array<{ event?: string; capturedAt?: string; picks?: Array<{ fighter?: string; opponent?: string | null; leans?: Record<string, { lean?: string; conf?: number; line?: number | null; platform?: string | null; rule?: unknown; ruleShadow?: unknown }> }> }>)
    .filter(s => s && same(s.event) && Array.isArray(s.picks)).sort((a, b) => String(b.capturedAt || '').localeCompare(String(a.capturedAt || '')));
  const lsnap = cardSnaps[0];
  const modelRows: RecapRow[] = [];
  for (const p of lsnap?.picks || []) {
    for (const [stat, l] of Object.entries(p.leans || {})) {
      if (!l || (l.lean !== 'over' && l.lean !== 'under') || !Number.isFinite(Number(l.line))) continue;
      modelRows.push({ fighter: String(p.fighter || ''), opponent: p.opponent || null, stat, dir: l.lean, line: Number(l.line), book: bookLabel(l.platform), conf: Number(l.conf) || null, result: undefined, actual: null });
    }
  }
  const model = grade(modelRows);

  // The leans each flip rule made on the card, counted the way the Rule Scoreboard counts
  // them (snapshotStatLeans and ruleLiveLegs in analyzer.ts): one read per fighter and
  // stat, from the newest pre-card snapshot that has it. A lean carries `rule` while it
  // sits on the side its rule flipped it to, and `ruleShadow` for a rule whose side it
  // didn't take, the other one: switched off, or another rule had the last word (the FP
  // style call overrides an earlier flip and keeps that rule as the shadow). One lean can
  // carry both, and each counts for its own rule. Each is graded on its rule's side at the
  // line it was read at, so the rows under a rule add up to its record on this card.
  const flipRows: RecapRow[] = [];
  const flipOf: Array<{ rule: string; shadow: boolean; by?: string }> = [];
  const read = new Set<string>();
  for (const s of cardSnaps) for (const p of s.picks || []) {
    const who = fnNormName(p?.fighter);
    if (!who) continue;
    for (const [stat, l] of Object.entries(p.leans || {})) {
      if (!RULE_FLIP_STATS.has(stat) || read.has(`${who}|${stat}`)) continue;
      read.add(`${who}|${stat}`);
      if (!l || (l.lean !== 'over' && l.lean !== 'under') || !Number.isFinite(Number(l.line))) continue;
      const rule = typeof l.rule === 'string' && l.rule ? l.rule : null;
      const shadow = typeof l.ruleShadow === 'string' && l.ruleShadow && l.ruleShadow !== rule ? l.ruleShadow : null;
      const read1 = { fighter: String(p.fighter || ''), opponent: p.opponent || null, stat, line: Number(l.line), book: bookLabel(l.platform), conf: Number(l.conf) || null, result: undefined, actual: null };
      if (rule) { flipRows.push({ ...read1, dir: l.lean }); flipOf.push({ rule, shadow: false }); }
      if (shadow) { flipRows.push({ ...read1, dir: l.lean === 'over' ? 'under' : 'over' }); flipOf.push({ rule: shadow, shadow: true, ...(rule ? { by: rule } : {}) }); }
    }
  }
  const pickKey = (r: RecapRow): string => `${fnNormName(r.fighter || '')}|${r.stat}|${r.dir}`;
  const shownOnBoard = new Set(boardRows.map(pickKey));
  const flipped: RecapFlip[] = grade(flipRows).map((r, i) => ({ ...r, ...flipOf[i], board: !flipOf[i].shadow && shownOnBoard.has(pickKey(r)) }));
  // A board pick a rule made: the board showed the side the rule flipped that lean to (the
  // same test the Rule Scoreboard's ON THE BOARD row counts with).
  const madeBy = ruleMadeKeys(cardSnaps);
  const board = boardRows.map(r => (madeBy.has(pickKey(r)) ? { ...r, rule: madeBy.get(pickKey(r)) } : r));

  // Scout reads and breakdown leans: already locked and graded by the background.
  const scoutCard = ((inp.scout && typeof inp.scout === 'object' ? inp.scout : {}) as BdLeanStore)[card.key];
  const scoutRows = (scoutCard?.leans || []).map(l => fromLean(l, scoutEffect(l)));
  const bdCard = ((inp.bd && typeof inp.bd === 'object' ? inp.bd : {}) as BdLeanStore)[card.key];
  const bdRows = (bdCard?.leans || []).filter(l => l.stat !== 'ml').map(l => fromLean(l, `${l.n}/${l.of}`));

  // ⚑ Challenger calls logged for the card.
  const calls = ((Array.isArray(inp.shadow) ? inp.shadow : []) as Array<{ id?: string; ek?: string; fighter?: string; stat?: string; book?: string; line?: number; side?: string; live?: string | null; conf?: number | null }>)
    .filter(c => c && c.ek === card.key && (c.side === 'over' || c.side === 'under'));
  const checkRows = grade(calls.map(c => ({ fighter: String(c.fighter || ''), opponent: null, stat: String(c.stat || ''), dir: c.side as 'over' | 'under', line: Number.isFinite(Number(c.line)) ? Number(c.line) : null, book: bookLabel(c.book), conf: c.conf ?? null, result: undefined, actual: null, tag: `${c.id}${c.live ? (c.live === c.side ? ' · live agreed' : ' · live disagreed') : ' · no live lean'}` })));
  const checksById = new Map<string, { id: string; hit: number; miss: number; vsLive: [number, number] }>();
  checkRows.forEach((r, i) => {
    if (r.result !== 'hit' && r.result !== 'miss') return;
    const c = calls[i];
    const id = String(c.id);
    const e = checksById.get(id) || { id, hit: 0, miss: 0, vsLive: [0, 0] as [number, number] };
    if (r.result === 'hit') e.hit++; else e.miss++;
    if (c.live && c.live !== c.side) e.vsLive[r.result === 'hit' ? 0 : 1]++;
    checksById.set(id, e);
  });

  // His bets on the card: straight legs and open-or-settled slip legs, one row each.
  // 1113: a headliner swapped in fight week leaves bets under BOTH names (Adesanya vs.
  // Magomedov became Adesanya vs. Kopylov; 11 straight bets and 8 slips stayed under the
  // old one and the recap missed them). Same rule as Fight night's onCard: a ledger key
  // counts when it is this card, or a former title the card history ties to it.
  const titleOf = cardTitleLookup(inp.titles);
  const renamed = Number.isFinite(card.ts) ? titleOf(card.event, card.ts) : undefined;
  const onThisCard = (k: string): boolean => same(k) || (!!renamed && titleOf(k, card.ts) === renamed);
  const evKeys = (o: unknown): string[] => (o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o as object).filter(onThisCard) : []);
  const betRows: RecapRow[] = [];
  const seen = new Set<string>();
  let staked = 0, returned = 0, slipsN = 0;
  const addBet = (name: string, opp: string | null, stat: string, dir: string, line: number | null, book: string | null): void => {
    const d = String(dir).toLowerCase() === 'under' ? 'under' : 'over';
    const k = `${fnNormName(name)}|${stat}|${d}|${line ?? ''}|${book ?? ''}`;
    if (seen.has(k)) return;
    seen.add(k);
    betRows.push({ fighter: name, opponent: opp, stat, dir: d, line, book: bookLabel(book), result: undefined, actual: null });
  };
  const placedAll = (inp.placed || {}) as Record<string, Record<string, { name: string; opponent?: string | null; source: string; dir: string; line: number | null; book: string | null; stake?: number; returned?: number; payout?: number; outcome?: string }>>;
  for (const ek of evKeys(inp.placed)) for (const r of Object.values(placedAll[ek] || {})) {
    if (!r) continue;
    addBet(r.name, r.opponent || null, r.source, r.dir, r.line, r.book);
    if (Number(r.stake) > 0) { staked += Number(r.stake); if (r.returned != null) returned += Number(r.returned); else if (r.outcome === 'hit' && Number(r.payout) > 0) returned += Number(r.payout); }
  }
  const slipAll = (inp.slips || {}) as Record<string, Array<{ voidedAt?: number; placedAt?: number; stake?: number; returned?: number; legs?: Array<{ fighter: string; opponent: string | null; stat: string; dir: string; line: number | null; book: string | null }> }>>;
  const canceled = canceledBoutLookup(inp.bouts, now);
  for (const ek of evKeys(inp.slips)) for (const p of Array.isArray(slipAll[ek]) ? slipAll[ek] : []) {
    if (!p || p.voidedAt) continue;
    // Every bout on it fell off the card: the book refunds it, and Fight night shows it void.
    const legs = (p.legs || []).filter(l => l && l.fighter);
    if (legs.length && legs.every(l => canceled(card.event, Number(p.placedAt), l.fighter, l.opponent))) continue;
    slipsN++;
    if (Number(p.stake) > 0) { staked += Number(p.stake); if (p.returned != null) returned += Number(p.returned); }
    for (const l of p.legs || []) addBet(l.fighter, l.opponent, l.stat, l.dir, l.line, l.book);
  }
  const bets = grade(betRows);

  // Tracked Challengers ready for his call. The count is current when it saw every
  // settled result the archive holds now, so one taken while the card was still
  // settling (the analyzer open for the early fights) reads as stale.
  const settledNow = chalSettledRows(inp.archive);
  const rs = chalReadyStore(inp.ready);
  const ready = rs ? { at: new Date(rs.at || now).toISOString(), current: rs.settled > 0 && rs.settled >= settledNow, list: rs.list } : null;
  // The flip rules, read the same way.
  const rb = ruleBoardStore(inp.rules);
  const rules = rb ? { at: new Date(rb.at || now).toISOString(), current: rb.settled > 0 && rb.settled >= settledNow, list: rb.list } : null;

  // Biggest misses: the board's misses, surest first, with what each source said.
  const key = (r: RecapRow): string => `${fnNormName(r.fighter || '')}|${r.stat}`;
  const saidOf = (r: RecapRow): string[] => {
    const out: string[] = [];
    if (r.rule) out.push(`flipped to this side by ${ruleName(r.rule, rules?.list)}`);
    for (const s of scoutRows) if (key(s) === key(r)) out.push(`scout ${s.dir.toUpperCase()}${s.dir === r.dir ? ' (agreed)' : ' (against)'}${s.note ? `: ${s.note}` : ''}`);
    for (const s of bdRows) if (key(s) === key(r)) out.push(`breakdowns ${s.tag} ${s.dir.toUpperCase()}${s.dir === r.dir ? ' (agreed)' : ' (against)'}${s.note ? `: ${s.note}` : ''}`);
    calls.forEach((c, i) => { if (fnNormName(String(c.fighter || '')) === fnNormName(r.fighter || '') && c.stat === r.stat) out.push(`check ${c.id} ${String(c.side).toUpperCase()}${c.side === r.dir ? ' (agreed)' : ' (against)'}${checkRows[i]?.result ? ` → ${checkRows[i].result}` : ''}`); });
    if (betRows.some(b => key(b) === key(r) && b.dir === r.dir)) out.push('you bet it');
    return out;
  };
  const misses = board.filter(r => r.result === 'miss').sort((a, b) => (Number(b.conf) || 0) - (Number(a.conf) || 0)).slice(0, 8).map(r => ({ ...r, said: saidOf(r) }));

  const st = tally(scoutRows);
  const byEffect: Record<'agree' | 'against' | 'none', [number, number]> = { agree: [0, 0], against: [0, 0], none: [0, 0] };
  for (const r of scoutRows) if (r.result === 'hit' || r.result === 'miss') byEffect[(r.tag as 'agree' | 'against' | 'none') || 'none'][r.result === 'hit' ? 0 : 1]++;
  return {
    v: 1,
    card: { event: card.event, key: card.key, date: card.date },
    generatedAt: new Date(now).toISOString(),
    settled: settledNames.size, fighters: card.roster.length,
    board: tally(board), model: tally(model), scout: { ...st, byEffect }, bd: tally(bdRows),
    checks: [...checksById.values()].sort((a, b) => (b.hit + b.miss) - (a.hit + a.miss)),
    bets: { ...tally(bets), staked: Math.round(staked * 100) / 100, returned: Math.round(returned * 100) / 100, slips: slipsN },
    misses,
    rows: { board, scout: scoutRows, bd: bdRows, checks: checkRows, bets },
    ready,
    rules,
    flipped,
  };
}

/** A short signature: the recap is rewritten only when a result lands. */
export function recapSig(r: Recap): string {
  const t = (x: Tally): string => `${x.hit}/${x.miss}/${x.open}`;
  const ready = r.ready ? `${r.ready.current ? 1 : 0}:${r.ready.list.map(e => `${e.id}:${e.h}/${e.n}${e.base ? `:${e.base.lines}/${e.base.edge}${e.base.parts ? `:${e.base.parts.map(p => `${p.hit}/${p.legs}`).join(';')}` : ''}` : ''}`).join(',')}` : '';
  const rules = r.rules ? `${r.rules.current ? 1 : 0}:${r.rules.list.map(e => `${e.id}:${e.status}:${e.h}/${e.n}:${e.recent.map(c => `${c.h}/${c.n}`).join(';')}${e.sw ? `:${e.sw.on ? 1 : 0}${e.sw.h}/${e.sw.n}` : ''}${e.base ? `:${e.base.lines}/${e.base.edge}` : ''}`).join(',')}` : '';
  const flips = (r.flipped ?? []).map(f => `${f.rule}${f.shadow ? '~' : ''}${f.board ? '*' : ''}:${f.result ?? ''}`).join(',');
  return [r.settled, t(r.board), t(r.model), t(r.scout), t(r.bd), t(r.bets), r.checks.map(c => `${c.id}:${c.hit}/${c.miss}`).join(','), ready, rules, flips].join('|');
}

const pct = (h: number, m: number): string => (h + m ? `${h}–${m} (${Math.round((h / (h + m)) * 100)}%)` : '—');
const tl = (x: Tally): string => `${pct(x.hit, x.miss)}${x.open ? `, ${x.open} not graded` : ''}`;
const byStat = (x: Tally): string => Object.entries(x.byStat).map(([k, v]) => `${k} ${v[0]}–${v[1]}`).join(' · ');
const rowLine = (r: RecapRow): string => `${r.fighter || 'fight'} ${BD_STAT_LABEL[r.stat as BdStat] || r.stat.toUpperCase()} ${r.dir.toUpperCase()}${r.line != null ? ` ${r.line}` : ''}${r.book ? ` (${r.book})` : ''}: ${r.result === 'hit' ? 'HIT' : r.result === 'miss' ? 'MISS' : r.result === 'void' ? 'no result' : 'not graded'}${r.actual != null ? `, actual ${Math.round(r.actual * 10) / 10}` : ''}`;

/** The board split into the picks a flip rule made (a lean it flipped to the side the board
 *  showed) and the rest, with each rule's share, so a card's board record says how much of
 *  it the rules made. Null with no board, or on a recap from a build before the board
 *  marked a rule's picks (no `flipped`). */
export function boardSplitLine(r: Recap): string | null {
  if (!r.flipped || !r.rows.board.length) return null;
  const made = r.rows.board.filter(b => b.rule);
  if (!made.length) return 'No pick on the board was a flip rule\'s call.';
  const per = new Map<string, [number, number]>();
  for (const b of made) {
    if (b.result !== 'hit' && b.result !== 'miss') continue;
    const id = String(b.rule), t = per.get(id) ?? [0, 0];
    t[b.result === 'hit' ? 0 : 1]++;
    per.set(id, t);
  }
  const rules = [...per].sort((a, b) => (b[1][0] + b[1][1]) - (a[1][0] + a[1][1]) || a[0].localeCompare(b[0])).map(([id, [h, m]]) => ` · \`${id}\` ${h}–${m}`).join('');
  return `Picks a flip rule made: ${tl(tally(made))}${rules}. The rest of the board: ${tl(tally(r.rows.board.filter(b => !b.rule)))}.`;
}

/** The recap as Markdown, for a Claude session (and Abdi) to read. Facts only; the lessons are written from it. */
export function recapMarkdown(r: Recap): string {
  const L: string[] = [];
  L.push(`# Card recap: ${r.card.event} (${r.card.date})`, '');
  L.push(`Written by the laptop ${r.generatedAt}. ${r.settled} of ${r.fighters} fighters have settled results. Card key \`${r.card.key}\`.`, '');
  L.push('## Records on this card', '');
  L.push(`- Best Picks board (last saved): ${tl(r.board)}${byStat(r.board) ? ` · ${byStat(r.board)}` : ''}`);
  const split = boardSplitLine(r);
  if (split) L.push(`  - ${split}`);
  L.push(`- Model, every stat lean: ${tl(r.model)}${byStat(r.model) ? ` · ${byStat(r.model)}` : ''}`);
  L.push(`- 🔎 Scout reads: ${tl(r.scout)} · backed the model ${pct(...r.scout.byEffect.agree)} · against the model ${pct(...r.scout.byEffect.against)} · no model lean ${pct(...r.scout.byEffect.none)}`);
  L.push(`- 🎙 Breakdown leans: ${tl(r.bd)}${byStat(r.bd) ? ` · ${byStat(r.bd)}` : ''}`);
  L.push(`- Your legs: ${tl(r.bets)}${r.bets.slips ? ` · ${r.bets.slips} slip${r.bets.slips === 1 ? '' : 's'}` : ''}${r.bets.staked ? ` · staked $${r.bets.staked}, back $${r.bets.returned} (recorded returns only)` : ''}`);
  if (r.checks.length) {
    L.push('- ⚑ Challengers on this card:');
    for (const c of r.checks) L.push(`  - ${c.id}: ${pct(c.hit, c.miss)}${c.vsLive[0] + c.vsLive[1] ? ` · where the live lean disagreed ${pct(...c.vsLive)}` : ''}`);
  }
  if (r.ready) {
    const when = `counted by the laptop ${r.ready.at}${r.ready.current ? '' : ', before the newest results came in: open the analyzer on the laptop and this recap rewrites itself'}`;
    if (!r.ready.list.length) L.push(`- ⚑ Ready for your call: none yet. A tracked Challenger needs 40 settled legs where it differs from the live lean (${when}).`);
    else {
      L.push(`- ⚑ Ready for your call: tracked Challengers with 40+ settled legs where they differ from the live lean, all cards (${when}):`);
      for (const e of r.ready.list) L.push(`  - ${chalReadyLine(e)}`);
    }
  }
  // The leans each rule flipped on this card, listed under the rule.
  const flips = r.flipped ?? [];
  const byRule = new Map<string, RecapFlip[]>();
  for (const f of flips) (byRule.get(f.rule) || byRule.set(f.rule, []).get(f.rule)!).push(f);
  const why = (f: RecapFlip): string => {
    if (!f.shadow) return f.board ? ' · on the board' : '';
    const other = f.dir === 'over' ? 'UNDER' : 'OVER';
    return f.by ? ` · \`${f.by}\` had the last word, so the lean went ${other}` : ` · would have flipped it: switched off, so the lean stayed ${other}`;
  };
  const flipLines = (id: string): string[] => (byRule.get(id) || []).map(f => `    - ${rowLine(f)}${why(f)}`);
  const listed = new Set<string>();
  if (r.rules) {
    const when = `counted by the laptop ${r.rules.at}${r.rules.current ? '' : ', before the newest results came in: open the analyzer on the laptop and this recap rewrites itself'}`;
    const live = r.rules.list.filter(e => e.n > 0);
    const waiting = r.rules.list.filter(e => e.n === 0);
    const flagged = live.filter(e => ruleFlags(e).length).length;
    if (!live.length) L.push(`- ⚑ Flip rules: no settled leg on any rule's side yet (${when}).`);
    else {
      L.push(`- ⚑ Flip rules: each rule's side on every lean it flipped since it shipped (and, while switched off, every lean it would have flipped), all cards, with the Rule Scoreboard's status. ${flagged ? `⚠ marks ${flagged === 1 ? 'the one' : `the ${flagged}`} that need${flagged === 1 ? 's' : ''} a look` : 'None needs a look'}: FAILING, switched off, or worse than taking its side on every posted line of its stat on its cards (${when}):`);
      // The ones that need a look first, then the rest in the board's order, each with
      // the leans it flipped on this card.
      for (const e of [...live.filter(x => ruleFlags(x).length), ...live.filter(x => !ruleFlags(x).length)]) {
        L.push(`  - ${ruleBoardLine(e, r.card.key)}`, ...flipLines(e.id));
        listed.add(e.id);
      }
    }
    if (waiting.length) L.push(`  - Waiting for a first settled leg: ${waiting.map(e => `v${e.version} ${e.title} (\`${e.id}\`)`).join(', ')}`);
  } else if (flips.length) L.push('- ⚑ Flip rules: the laptop saved no rule records with this recap, so here are only the leans each rule flipped on this card:');
  // A rule the laptop's count hadn't graded yet (or doesn't list) still gets its leans.
  for (const id of [...byRule.keys()].filter(x => !listed.has(x))) L.push(`  - ${ruleName(id, r.rules?.list)}, on this card:`, ...flipLines(id));
  if (flips.length) {
    const made = flips.filter(f => !f.shadow), shown = made.filter(f => f.board), would = flips.filter(f => f.shadow);
    const bits = [
      made.length ? `${made.length} flipped lean${made.length === 1 ? '' : 's'} went ${tl(tally(made))}` : 'no rule flipped a lean',
      ...(!made.length ? [] : [shown.length === made.length ? (made.length === 1 ? 'it was on the board' : 'all were on the board')
        : !shown.length ? (made.length === 1 ? 'it was not on the board' : 'none was on the board')
          : `the ${shown.length === 1 ? 'one' : shown.length} on the board went ${tl(tally(shown))}`]),
      ...(!would.length ? [] : [would.some(f => f.by)
        ? `on ${would.length} more, a rule's side was not taken (switched off, or another rule had the last word), and that side went ${tl(tally(would))}`
        : `switched-off rules would have flipped ${would.length} more, and their side went ${tl(tally(would))}`]),
    ];
    L.push(`  - On this card ${bits.join('; ')}. Each is listed under its rule, graded on the rule's side at the line it was read at.`);
  }
  L.push('', '## Biggest board misses (surest first)', '');
  if (!r.misses.length) L.push('None graded yet.');
  for (const m of r.misses) {
    L.push(`- ${rowLine(m)}${m.conf != null ? ` · ${Math.round(Number(m.conf))}% shown` : ''}`);
    if (m.note) L.push(`  - model said: ${m.note}`);
    for (const s of m.said) L.push(`  - ${s}`);
  }
  const section = (title: string, rows: RecapRow[], extra?: (r: RecapRow) => string): void => {
    if (!rows.length) return;
    L.push('', `## ${title}`, '');
    for (const x of rows) L.push(`- ${rowLine(x)}${extra ? extra(x) : ''}`);
  };
  section('Scout reads', r.rows.scout, x => ` · ${x.tag === 'agree' ? 'backed the model' : x.tag === 'against' ? 'against the model' : 'no model lean'}${x.note ? ` · ${x.note}` : ''}`);
  section('Breakdown leans', r.rows.bd, x => ` · ${x.tag}${x.note ? ` · ${x.note}` : ''}`);
  section('Your legs', r.rows.bets);
  section('Best Picks board', r.rows.board, x => `${x.conf != null ? ` · ${Math.round(Number(x.conf))}%` : ''}${x.rule ? ` · flipped by \`${x.rule}\`` : ''}`);
  section('⚑ Challenger calls', r.rows.checks, x => (x.tag ? ` · ${x.tag}` : ''));
  L.push('', '---', 'Next: tell Claude "grade the card". It writes the brain\'s card note and dated lessons from this file (grade-card skill).');
  return L.join('\n');
}

/** File name for a card: its key with the separator made safe, e.g. `moicano-nolan`. */
export const recapFileBase = (key: string): string => key.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'card';
