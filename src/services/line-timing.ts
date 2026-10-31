// ── GLOW-UP 646 · BET EARLY OR LATE? ────────────────────────────────────────
// Board CLV (entry-clv) measures from the line the board held when it took a
// lean to the close, by stat. This asks the placing question instead: on each
// book and stat, does the number move toward the model's side after it posts
// (so the opening line was the better bet) or away from it (so waiting pays)?
//
// Every archived line carries its opening number (openLine, first seen) and its
// closing one (line). For each prop the model leaned on, the edge of betting at
// the open is how far the line moved in the model's favour by the close:
//   OVER  close − open  (a rising line means the open was the cheaper over)
//   UNDER open − close
// Above 0 the open was better, below 0 the close was. Lines that never moved
// count toward n but not toward the verdict. The verdict is a sign test on the
// moved lines with the same 1.5-standard-error bar the ledger uses, so a run of
// a few moves is "no clear edge", not a rule.
// It also counts the legs whose RESULT the timing changed: cashed at the open
// but not at the close (EARLY saved it), and the reverse.
//
// Pure: the analyzer hands in the rows.

export type LtSide = 'over' | 'under';
export interface LtRow { book: string; stat: string; dir: LtSide; open: number; close: number; result: number | null }
export type LtVerdict = 'early' | 'late' | 'none' | 'few';
export interface LtCell { n: number; moved: number; early: number; late: number; sum: number; savedEarly: number; savedLate: number; verdict: LtVerdict }
export interface LineTiming { total: LtCell; byStat: Map<string, LtCell>; byBook: Map<string, LtCell>; cells: Map<string, LtCell>; books: string[]; stats: string[] }

/** Moved lines a verdict needs. */
export const LT_MIN_MOVED = 8;
const STAT_ORDER = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl'];
const BOOK_ORDER = ['P6', 'UD', 'PP', 'BT', 'DK'];

/** How far the line moved toward the model's side between open and close. */
export function ltEdge(dir: LtSide, open: number, close: number): number {
  return Math.round((dir === 'over' ? close - open : open - close) * 100) / 100;
}

export function ltVerdict(c: Pick<LtCell, 'moved' | 'early'>): LtVerdict {
  if (c.moved < LT_MIN_MOVED) return 'few';
  const p = c.early / c.moved;
  const se = Math.sqrt(0.25 / c.moved);
  if (Math.abs(p - 0.5) < 1.5 * se) return 'none';
  return p > 0.5 ? 'early' : 'late';
}

const z = (): LtCell => ({ n: 0, moved: 0, early: 0, late: 0, sum: 0, savedEarly: 0, savedLate: 0, verdict: 'few' });
const cashes = (dir: LtSide, line: number, r: number): boolean | null => (r === line ? null : dir === 'over' ? r > line : r < line);

export function buildLineTiming(rows: LtRow[]): LineTiming {
  const total = z();
  const byStat = new Map<string, LtCell>(), byBook = new Map<string, LtCell>(), cells = new Map<string, LtCell>();
  const get = (m: Map<string, LtCell>, k: string): LtCell => { let c = m.get(k); if (!c) { c = z(); m.set(k, c); } return c; };
  for (const r of rows) {
    if (!Number.isFinite(r.open) || !Number.isFinite(r.close)) continue;
    const e = ltEdge(r.dir, r.open, r.close);
    const atOpen = r.result == null ? null : cashes(r.dir, r.open, r.result);
    const atClose = r.result == null ? null : cashes(r.dir, r.close, r.result);
    for (const c of [total, get(byStat, r.stat), get(byBook, r.book), get(cells, `${r.stat}|${r.book}`)]) {
      c.n++;
      if (e !== 0) { c.moved++; c.sum += e; if (e > 0) c.early++; else c.late++; }
      if (atOpen === true && atClose === false) c.savedEarly++;
      if (atClose === true && atOpen === false) c.savedLate++;
    }
  }
  for (const c of [total, ...byStat.values(), ...byBook.values(), ...cells.values()]) c.verdict = ltVerdict(c);
  const ord = (list: string[], k: string): number => { const i = list.indexOf(k); return i < 0 ? 99 : i; };
  return {
    total, byStat, byBook, cells,
    books: [...byBook.keys()].sort((a, b) => ord(BOOK_ORDER, a) - ord(BOOK_ORDER, b) || a.localeCompare(b)),
    stats: [...byStat.keys()].sort((a, b) => ord(STAT_ORDER, a) - ord(STAT_ORDER, b)),
  };
}

/** Short book label for an archive platform key. */
export function ltBook(platform: string): string {
  const s = String(platform || '').toLowerCase();
  if (s.includes('pick6') || s === 'p6') return 'P6';
  if (s.includes('underdog') || s === 'ud') return 'UD';
  if (s.includes('prize') || s === 'pp') return 'PP';
  if (s.includes('betr')) return 'BT';
  if (s.includes('draft') || s === 'dk') return 'DK';
  return s.toUpperCase().slice(0, 4) || '?';
}
