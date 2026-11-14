// GLOW-UP 563 — same-fight pair rates from the settled archive.
// For every settled card, both fighters' posted lines on the same book are
// paired, one leg on each fighter, and each pair TYPE is counted per book: how
// often "A's SS under + B's SS under" both landed, how often "A's fight time over
// + B's SS over" did, and so on. These are the numbers the Same-Fight Finder
// prices a live pair with.
//
// Fight time is split by line (under 7.5, 7.5 to 15, 15 and up): an FT 2.5 under
// is a first-round finish, an FT 12.5 under is "doesn't go the distance", and
// pooling them priced one as the other. Fight time on both fighters is one
// quantity, never a pair. Pushes (result on the line) are left out.
//
// Checked held out by card on the 10-22 backup (38 cards, pick'em books only):
// pair types this rated 40%+ both hit 1081/2455 (44%), against 33% to break
// even at a 2-pick 3x.
//
// Pure: no storage, no DOM.

export interface SfArchiveRow { event?: string; fighter?: string; opponent?: string | null; platform?: string; propType?: string; line?: number | null; result?: number | null }

/** Stats a pair can carry, as archive propTypes. */
export const SF_PROP_TYPES = ['SS', 'SS_R1', 'TD', 'FightTime', 'Fantasy', 'Fantasy_PP'] as const;
export type SfPropType = typeof SF_PROP_TYPES[number];

/** The pair-type name for one leg: its propType, with fight time split by line. */
export function sfLegType(propType: string, line: number): string {
  if (propType !== 'FightTime') return propType;
  return line < 7.5 ? 'FightTimeLo' : line < 15 ? 'FightTimeMid' : 'FightTimeHi';
}

export interface SfRate { n: number; both: number; cards: number }

const key = (s: string | null | undefined): string => String(s || '').trim().toLowerCase();
const isFt = (t: string): boolean => t.startsWith('FightTime');

/** 797: how far past its line an under leg's normal-pace output over the full span may run
 *  and still count as cashable without an early finish. Archive check (11-13, Underdog
 *  lines, career pace): both-under pairs with each leg within 1.2x hit 25/41 (61%), 12/27
 *  (44%) past R1; the rest hit about 40%, and about 22% past R1, mostly on R1 finishes. */
export const SF_UNDER_PACE_MAX = 1.2;

/** 797: can this under leg cash in a fight that goes the full scheduled distance, at the
 *  fighter's normal pace? `slpm` is strikes landed per minute, `tdPer15` takedowns per 15
 *  minutes. Fight time under 7.5 minutes is an early finish by definition; FP unders hold
 *  in a decision loss. Missing pace answers false (can't show the pair makes sense). */
export function sfUnderHoldsFullFight(type: string, line: number, pace: { slpm?: number | null; tdPer15?: number | null }, rounds: number): boolean {
  if (!(line > 0)) return false;
  const mins = (rounds === 5 ? 5 : 3) * 5;
  if (type === 'SS') return pace.slpm != null && pace.slpm * mins <= SF_UNDER_PACE_MAX * line;
  if (type === 'SS_R1') return pace.slpm != null && pace.slpm * 5 <= SF_UNDER_PACE_MAX * line;
  if (type === 'TD') return pace.tdPer15 != null && pace.tdPer15 * (mins / 15) <= SF_UNDER_PACE_MAX * line;
  if (type === 'FightTimeLo') return false;
  return true;   // FightTimeMid / FightTimeHi / Fantasy
}

/** "SS:O" + "TD:U" in a fixed order, so A/B and B/A are one type. */
export function sfPairType(a: string, aDir: 'O' | 'U', b: string, bDir: 'O' | 'U'): string | null {
  const x = `${a}:${aDir}`, y = `${b}:${bDir}`;
  if (isFt(a) && isFt(b)) return null;
  return x < y ? `${x}+${y}` : `${y}+${x}`;
}

/** Book-specific pair-type counts. `norm` maps a raw name to its canonical form. */
export function buildSameFightRates(rows: SfArchiveRow[], norm: (s: string) => string = key): Map<string, SfRate> {
  const types = new Set<string>(SF_PROP_TYPES);
  const legs = new Map<string, Map<string, { line: number; result: number }>>();   // ev|book|fighter -> propType -> leg
  const opp = new Map<string, string>();                                            // ev|fighter -> opponent
  for (const r of rows) {
    if (!r || r.result == null || r.line == null || !types.has(String(r.propType))) continue;
    const line = Number(r.line), result = Number(r.result);
    if (!Number.isFinite(line) || !Number.isFinite(result) || line === result) continue;
    const ev = key(r.event), book = key(r.platform), f = norm(String(r.fighter || ''));
    if (!ev || !book || !f) continue;
    const k = `${ev}|${book}|${f}`;
    let m = legs.get(k);
    if (!m) { m = new Map(); legs.set(k, m); }
    m.set(sfLegType(String(r.propType), line), { line, result });
    const o = r.opponent ? norm(String(r.opponent)) : '';
    if (o && o !== 'unknown opponent') opp.set(`${ev}|${f}`, o);
  }
  const out = new Map<string, SfRate>();
  const cardsOf = new Map<string, Set<string>>();
  const done = new Set<string>();
  for (const [k, mine] of legs) {
    const [ev, book, f] = k.split('|') as [string, string, string];
    const o = opp.get(`${ev}|${f}`);
    if (!o) continue;
    const theirs = legs.get(`${ev}|${book}|${o}`);
    if (!theirs) continue;
    const pk = `${ev}|${book}|${[f, o].sort().join('~')}`;
    if (done.has(pk)) continue;
    done.add(pk);
    for (const [pa, la] of mine) for (const [pb, lb] of theirs) {
      for (const da of ['O', 'U'] as const) for (const db of ['O', 'U'] as const) {
        const t = sfPairType(pa, da, pb, db);
        if (!t) continue;
        const ha = da === 'O' ? la.result > la.line : la.result < la.line;
        const hb = db === 'O' ? lb.result > lb.line : lb.result < lb.line;
        const rk = `${book}|${t}`;
        const cur = out.get(rk) || { n: 0, both: 0, cards: 0 };
        cur.n++;
        if (ha && hb) cur.both++;
        out.set(rk, cur);
        const cs = cardsOf.get(rk) || new Set<string>();
        cs.add(ev);
        cardsOf.set(rk, cs);
      }
    }
  }
  for (const [rk, r] of out) r.cards = cardsOf.get(rk)?.size ?? 0;
  return out;
}

/** Both-hit chance for a pair type on a book, shrunk toward the 3x break-even
 *  (1/3) by 20 pairs so a thin type can't look better than it is. Null under 30. */
export function sameFightRate(rates: Map<string, SfRate>, book: string, type: string): { p: number; n: number; both: number; cards: number } | null {
  const r = rates.get(`${key(book)}|${type}`);
  if (!r || r.n < 30) return null;
  return { p: (r.both + 20 / 3) / (r.n + 20), n: r.n, both: r.both, cards: r.cards };
}
