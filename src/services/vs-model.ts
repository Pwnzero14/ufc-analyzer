// ── GLOW-UP 644 · YOU VS THE MODEL, across cards ────────────────────────────
// You vs the Board (506) compares his placed legs with the board's closing
// shortlist. This compares them with EVERY lean the model held on the same prop
// (the card's newest ai-lean snapshot), so it can answer the question the
// shortlist can't: when he bets against the model, who's right?
//
// Each settled leg is one of:
//   with     the model leaned the same side on that fighter and stat
//   against  the model leaned the other side (his override)
//   none     the model had no lean on that prop (or no snapshot for the card)
// On an AGAINST leg exactly one of the two sides cashes (bar a push), so his
// hit rate there IS the head-to-head: above 50% his reads beat the model's.
// A verdict needs the same 1.5-standard-error gap from 50% the ledger's ALPHA
// chip uses; under that it says "not clear yet" rather than guess.
//
// Pure: the analyzer resolves legs and leans from storage and hands them in.

export type VmSide = 'over' | 'under';
export type VmClass = 'with' | 'against' | 'none';
export interface VmCell { n: number; hit: number }
export interface VmLeg { stat: string; dir: VmSide; book: string; hit: boolean; model: VmSide | null }
export interface VmModelLeg { stat: string; dir: VmSide; hit: boolean }
export type VmVerdict = 'you' | 'model' | 'unclear' | 'few';
export interface VmRow { stat: string; dir: VmSide; you: VmCell; with: VmCell; against: VmCell; none: VmCell; model: VmCell; verdict: VmVerdict }
export interface VsModel { cards: number; total: { you: VmCell; with: VmCell; against: VmCell; none: VmCell; model: VmCell; verdict: VmVerdict }; rows: VmRow[]; books: Array<{ book: string; with: VmCell; against: VmCell }> }

/** The fewest AGAINST legs a verdict is drawn from. */
export const VM_MIN_AGAINST = 8;
const STAT_ORDER = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl', 'kd'];

const z = (): VmCell => ({ n: 0, hit: 0 });
const add = (c: VmCell, hit: boolean): void => { c.n++; if (hit) c.hit++; };
export const vmRate = (c: VmCell): number | null => (c.n ? c.hit / c.n : null);

export function vmClass(dir: VmSide, model: VmSide | null): VmClass {
  return model == null ? 'none' : model === dir ? 'with' : 'against';
}

/** Who the AGAINST record favours: his reads, the model's, or not clear yet. */
export function vmVerdict(against: VmCell): VmVerdict {
  if (against.n < VM_MIN_AGAINST) return 'few';
  const p = against.hit / against.n;
  const se = Math.sqrt(0.25 / against.n);
  if (Math.abs(p - 0.5) < 1.5 * se) return 'unclear';
  return p > 0.5 ? 'you' : 'model';
}

/** Every card's legs and model leans, rolled up by stat and side and by book. */
export function buildVsModel(cards: Array<{ legs: VmLeg[]; model: VmModelLeg[] }>): VsModel {
  const rows = new Map<string, VmRow>();
  const row = (stat: string, dir: VmSide): VmRow => {
    const k = `${stat}|${dir}`;
    let r = rows.get(k);
    if (!r) { r = { stat, dir, you: z(), with: z(), against: z(), none: z(), model: z(), verdict: 'few' }; rows.set(k, r); }
    return r;
  };
  const total = { you: z(), with: z(), against: z(), none: z(), model: z(), verdict: 'few' as VmVerdict };
  const books = new Map<string, { book: string; with: VmCell; against: VmCell }>();
  let used = 0;
  for (const c of cards) {
    if (!c.legs.length) continue;
    used++;
    for (const l of c.legs) {
      const r = row(l.stat, l.dir);
      const cls = vmClass(l.dir, l.model);
      add(r.you, l.hit); add(r[cls], l.hit);
      add(total.you, l.hit); add(total[cls], l.hit);
      if (cls !== 'none') {
        const b = books.get(l.book) || { book: l.book, with: z(), against: z() };
        add(b[cls], l.hit);
        books.set(l.book, b);
      }
    }
    for (const m of c.model) { add(row(m.stat, m.dir).model, m.hit); add(total.model, m.hit); }
  }
  for (const r of rows.values()) r.verdict = vmVerdict(r.against);
  total.verdict = vmVerdict(total.against);
  const ord = (s: string): number => { const i = STAT_ORDER.indexOf(s); return i < 0 ? 99 : i; };
  return {
    cards: used,
    total,
    rows: [...rows.values()].filter(r => r.you.n > 0).sort((a, b) => ord(a.stat) - ord(b.stat) || (a.dir === 'over' ? -1 : 1)),
    books: [...books.values()].filter(b => b.with.n + b.against.n > 0).sort((a, b) => (b.with.n + b.against.n) - (a.with.n + a.against.n)),
  };
}

/** The model's side on one fighter and stat in an ai-lean snapshot: the per-stat
 *  `leans` map when the snapshot has it (2026-09-25 on), else the headline lean
 *  when it is on that stat. */
export function vmSnapshotLean(pick: { lean?: unknown; source?: unknown; leans?: Record<string, { lean?: unknown } | undefined> } | undefined, stat: string): VmSide | null {
  if (!pick) return null;
  if (pick.leans && typeof pick.leans === 'object') {
    const l = pick.leans[stat]?.lean;
    return l === 'over' || l === 'under' ? l : null;
  }
  const src = String(pick.source || 'fp');
  return src === stat && (pick.lean === 'over' || pick.lean === 'under') ? pick.lean : null;
}
