// ── GLOW-UP 660 · REASON SCORECARD ──────────────────────────────────────────
// Every lean carries reasons ("Hit rate: 5/6 fights cleared this line", "Opponent
// line defense…", "DK Sportsbook sets FT at…"), and nothing graded whether any of
// them predicts anything. This keeps each lean's reasons with the card and grades
// them once the card settles.
//
// A reason pushes one way: LeanReason.icon is directional ('pos' pushes the number
// up, toward the over; 'neg' down, toward the under), except the rule flips, whose
// text says it ("Under, not over: …"). Confidence-memory and recalibration notes
// are about confidence, not direction, and are left out, as are 'neu' notes.
// A reason is RIGHT when the result lands on its side of that prop's line.
//
// The same reason recurs with different numbers and names in it ("5/6", "3/3",
// a surname), so its key is the wording with the names and numbers taken out and
// cut at its first colon or dash: "Hit rate", "Opponent line defense",
// "KO TKO stoppage vulnerability".
//
// Graded per stat and direction, against the side alone on the same props (unders
// hit more than overs on these books, so a ↓ reason has to beat the unders, not
// 50%): 1.5 standard errors either way, as the Rule tester reads a rule.
//
// Pure: the analyzer hands in the stored calls and the archive.

import { RT_PROP_TYPES } from './rule-test.js';

export const REASON_CALLS_KEY = 'reason_calls_v1';
/** Graded calls a reason needs before it gets a verdict. */
export const REASON_MIN = 15;
/** Cards kept (newest first). */
export const REASON_KEEP_CARDS = 40;
export const REASON_STATS = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl'] as const;

export interface ReasonCall { line: number; platform?: string | null; rs: string[] }
export interface ReasonCard { event: string; date: string; at: number; calls: Record<string, ReasonCall> }
export interface ReasonCalls { v: 1; cards: Record<string, ReasonCard> }
export type ReasonVerdict = 'adds' | 'same' | 'trails' | 'few';
export interface ReasonRow { stat: string; key: string; dir: 'up' | 'down'; right: number; wrong: number; cards: number; rate: number; base: number; gap: number; verdict: ReasonVerdict }
export interface ReasonScore { cards: number; calls: number; graded: number; rows: ReasonRow[]; byKey: Map<string, ReasonRow> }

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A reason as stored: "+key" (pushes up), "-key" (down), or null when it has no direction. */
export function reasonEntry(icon: string | undefined, text: string, names: string[]): string | null {
  let t = String(text || '');
  if (!t || /memory|recalibrat/i.test(t)) return null;
  let dir: 1 | -1 | 0 = icon === 'pos' ? 1 : icon === 'neg' ? -1 : 0;
  if (/^\s*over,\s*not under/i.test(t)) dir = 1;
  else if (/^\s*under,\s*not over/i.test(t)) dir = -1;
  if (!dir) return null;
  for (const n of names) {
    for (const part of [n, n.split(/\s+/).pop() || '']) {
      if (part.length >= 3) t = t.replace(new RegExp(`\\b${esc(part)}(?:'s|’s)?\\b`, 'gi'), ' ');
    }
  }
  t = t.replace(/\([^)]*\)/g, ' ').split(/:|\s[—–]\s|\s-\s/)[0];
  t = t.replace(/[+\-−]?\$?\d[\d.,/]*\s?(?:%|pts?|m\b|min\b)?/g, '#');
  t = t.replace(/[^A-Za-z#'’ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const words = t.split(' ').filter(Boolean).slice(0, 7);
  // A cut can end on a number or a joining word ("…sets FT at # vs"): trim those off.
  while (words.length > 1 && /^(#|vs|at|by|of|the|to|and|a|an|in|on|for|with|from|than|is|are)$/i.test(words[words.length - 1])) words.pop();
  const key = words.join(' ').slice(0, 60).trim();
  if (!key || key === '#') return null;
  return `${dir > 0 ? '+' : '-'}${key.charAt(0).toUpperCase()}${key.slice(1)}`;
}

/** Put one card's calls in (newest wins), keeping the newest REASON_KEEP_CARDS. */
export function withCard(store: unknown, cardKey: string, card: ReasonCard): ReasonCalls {
  const prev = store && typeof store === 'object' && (store as ReasonCalls).v === 1 ? (store as ReasonCalls).cards || {} : {};
  const cards = { ...prev, [cardKey]: card };
  const keep = Object.entries(cards).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, REASON_KEEP_CARDS);
  return { v: 1, cards: Object.fromEntries(keep) };
}

type Row = { event?: unknown; fighter?: unknown; propType?: unknown; result?: unknown };

/** Grade every stored reason against the settled archive. */
export function scoreReasons(store: unknown, archive: unknown, keyOf: (e: string) => string, norm: (n: string) => string): ReasonScore {
  const out: ReasonScore = { cards: 0, calls: 0, graded: 0, rows: [], byKey: new Map() };
  const cards = store && typeof store === 'object' && (store as ReasonCalls).v === 1 ? (store as ReasonCalls).cards || {} : {};
  const res = new Map<string, number>();
  for (const r of (Array.isArray(archive) ? archive : []) as Row[]) {
    const v = Number(r?.result);
    if (r?.result == null || !Number.isFinite(v)) continue;
    const k = `${keyOf(String(r.event || ''))}|${norm(String(r.fighter || ''))}|${String(r.propType || '')}`;
    if (!res.has(k)) res.set(k, v);
  }
  type Acc = { right: number; wrong: number; cards: Set<string> };
  const acc = new Map<string, Acc>();
  const side = new Map<string, { up: number; down: number }>();
  for (const [ck, card] of Object.entries(cards)) {
    let graded = false;
    for (const [fk, call] of Object.entries(card.calls || {})) {
      out.calls += call.rs?.length || 0;
      const [name, stat] = fk.split('|');
      const types = RT_PROP_TYPES[stat];
      if (!types || !Number.isFinite(call.line)) continue;
      const order = stat === 'fp' && call.platform === 'prizepicks' ? ['Fantasy_PP', 'Fantasy'] : types;
      let r: number | undefined;
      for (const t of order) { r = res.get(`${ck}|${norm(name)}|${t}`); if (r != null) break; }
      if (r == null || r === call.line) continue;
      const up = r > call.line;
      const s = side.get(stat) || { up: 0, down: 0 };
      if (up) s.up++; else s.down++;
      side.set(stat, s);
      graded = true;
      for (const e of call.rs || []) {
        const dir = e[0] === '+' ? 'up' : 'down';
        const k = `${stat}|${e.slice(1)}|${dir}`;
        const a = acc.get(k) || { right: 0, wrong: 0, cards: new Set<string>() };
        if ((dir === 'up') === up) a.right++; else a.wrong++;
        a.cards.add(ck);
        acc.set(k, a);
        out.graded++;
      }
    }
    if (graded) out.cards++;
  }
  for (const [k, a] of acc) {
    const [stat, key, dir] = k.split('|') as [string, string, 'up' | 'down'];
    const n = a.right + a.wrong;
    const s = side.get(stat) || { up: 0, down: 0 };
    const sn = s.up + s.down;
    const base = sn ? (dir === 'up' ? s.up : s.down) / sn : 0.5;
    const rate = n ? a.right / n : 0;
    const se = Math.sqrt(Math.max(base * (1 - base), 0.01) / Math.max(n, 1));
    const verdict: ReasonVerdict = n < REASON_MIN ? 'few' : rate - base >= 1.5 * se ? 'adds' : base - rate >= 1.5 * se ? 'trails' : 'same';
    const row: ReasonRow = { stat, key, dir, right: a.right, wrong: a.wrong, cards: a.cards.size, rate, base, gap: Math.round((rate - base) * 1000) / 10, verdict };
    out.rows.push(row);
    out.byKey.set(k, row);
  }
  out.rows.sort((a, b) => (b.right + b.wrong) - (a.right + a.wrong));
  return out;
}

/** The stored entry's lookup key for a reason on a stat ("ss|Hit rate|up"). */
export function reasonLookup(stat: string, entry: string | null): string | null {
  return entry ? `${stat}|${entry.slice(1)}|${entry[0] === '+' ? 'up' : 'down'}` : null;
}
