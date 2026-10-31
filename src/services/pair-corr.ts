// ── GLOW-UP 647 · MEASURED CORRELATIONS FOR PARLAY LAB ──────────────────────
// Parlay Lab prices a slip with a Gaussian copula: each pair of same-fight legs
// gets a correlation ρ, from hand-set rules (calcPairCorrelation's impact × 4).
// Those rules guessed how strongly, say, a fighter's SS over and his FP over hit
// together. The archive knows: every settled fight has each fighter's line and
// result on each prop. This measures each pair type from it.
//
// A pair type is (relation, stat+side, stat+side), relation one of
//   self   the same fighter's two props
//   opp    one prop each from the two fighters in a fight
//   fight  any pair that includes the fight time (FT is one number for both)
// For each settled fight, one line per fighter and prop (Underdog's first, then
// the other books), each leg's hit is result > line (over) or < line (under);
// pushes are left out. The 2×2 table of the two hits gives a tetrachoric
// correlation (the copula's own scale), by the cos-π approximation
//   ρ ≈ cos(π / (1 + √OR)),  OR = (a·d)/(b·c) with 0.5 added to each cell.
// Priced with: ρ = (n·measured + 40·rule) / (n + 40) once n ≥ 20, else the rule.
// So a thin pair leans on the rule and a well-measured one on the archive.
//
// Pure: the analyzer hands in the archive and its name/event keys.

export const CORR_PROP_TYPES: Record<string, string[]> = {
  fp: ['Fantasy', 'Fantasy_PP'], ss: ['SS'], ss_r1: ['SS_R1'], td: ['TD'], ft: ['FightTime'], ctrl: ['ctrl', 'Control'],
};
/** Fights a pair type needs before its measurement is used at all. */
export const CORR_MIN_N = 20;
/** How many fights' weight the hand-set rule keeps in the blend. */
export const CORR_PRIOR_N = 40;
const BOOK_PREF = ['underdog', 'prizepicks', 'pick6', 'betr', 'draftkings'];
const RHO_CAP = 0.85;

export type CorrSide = 'over' | 'under';
export type CorrRel = 'self' | 'opp' | 'fight';
export interface CorrStat { n: number; rho: number; phi: number; a: number; b: number; c: number; d: number }

/** The canonical key of a pair type (order of the two legs doesn't matter). */
export function corrKey(rel: CorrRel, s1: string, d1: CorrSide, s2: string, d2: CorrSide): string {
  const r: CorrRel = s1 === 'ft' || s2 === 'ft' ? 'fight' : rel;
  const t = [`${s1}.${d1}`, `${s2}.${d2}`].sort();
  return `${r}|${t[0]}|${t[1]}`;
}

/** Tetrachoric ρ (cos-π) and φ from a 2×2 table: a both hit, b first only, c second only, d neither. */
export function corrFromTable(a: number, b: number, c: number, d: number): { rho: number; phi: number } {
  const or = ((a + 0.5) * (d + 0.5)) / ((b + 0.5) * (c + 0.5));
  const rho = Math.cos(Math.PI / (1 + Math.sqrt(or)));
  const den = Math.sqrt((a + b) * (c + d) * (a + c) * (b + d));
  const phi = den > 0 ? (a * d - b * c) / den : 0;
  return { rho: Math.max(-RHO_CAP, Math.min(RHO_CAP, rho)), phi };
}

type Row = { event?: unknown; fighter?: unknown; opponent?: unknown; propType?: unknown; platform?: unknown; line?: unknown; result?: unknown };
type Prop = { line: number; result: number; book: number };

/** Every pair type's measurement from the settled archive. */
export function measurePairCorrelations(archive: unknown, keyOf: (event: string) => string, norm: (name: string) => string): Map<string, CorrStat> {
  const typeToStat = new Map<string, string>();
  for (const [st, ts] of Object.entries(CORR_PROP_TYPES)) for (const t of ts) if (!typeToStat.has(t)) typeToStat.set(t, st);
  // event → fighter → stat → the preferred book's line and result; fighter → opponent.
  const ev = new Map<string, { props: Map<string, Map<string, Prop>>; opp: Map<string, string> }>();
  for (const r of (Array.isArray(archive) ? archive : []) as Row[]) {
    const stat = typeToStat.get(String(r?.propType || ''));
    if (!stat) continue;
    const line = Number(r.line), result = Number(r.result);
    if (r.result == null || r.line == null || !Number.isFinite(line) || !Number.isFinite(result)) continue;
    const ek = keyOf(String(r.event || ''));
    const f = norm(String(r.fighter || ''));
    if (!ek || !f) continue;
    let e = ev.get(ek);
    if (!e) { e = { props: new Map(), opp: new Map() }; ev.set(ek, e); }
    const o = norm(String(r.opponent || ''));
    if (o && !e.opp.has(f)) e.opp.set(f, o);
    let pm = e.props.get(f);
    if (!pm) { pm = new Map(); e.props.set(f, pm); }
    const bi = BOOK_PREF.indexOf(String(r.platform || '').toLowerCase());
    const book = bi < 0 ? 99 : bi;
    // FP: the Underdog-scored Fantasy row over PrizePicks' own, so one rulebook per fighter.
    const fpRank = stat === 'fp' && String(r.propType) === 'Fantasy_PP' ? 50 : 0;
    const prev = pm.get(stat);
    if (!prev || book + fpRank < prev.book) pm.set(stat, { line, result, book: book + fpRank });
  }
  const cells = new Map<string, [number, number, number, number]>();
  const hit = (p: Prop, d: CorrSide): boolean | null => (p.result === p.line ? null : d === 'over' ? p.result > p.line : p.result < p.line);
  const SIDES: CorrSide[] = ['over', 'under'];
  const tally = (rel: CorrRel, s1: string, p1: Prop, s2: string, p2: Prop): void => {
    for (const d1 of SIDES) for (const d2 of SIDES) {
      const h1 = hit(p1, d1), h2 = hit(p2, d2);
      if (h1 == null || h2 == null) continue;
      const k = corrKey(rel, s1, d1, s2, d2);
      // Keep the table's orientation fixed to the key's token order.
      const flip = `${s1}.${d1}` > `${s2}.${d2}`;
      const x = flip ? h2 : h1, y = flip ? h1 : h2;
      const t = cells.get(k) || [0, 0, 0, 0];
      t[x && y ? 0 : x ? 1 : y ? 2 : 3]++;
      cells.set(k, t);
    }
  };
  for (const e of ev.values()) {
    for (const [f, pm] of e.props) {
      const stats = [...pm.keys()].filter(s => s !== 'ft').sort();
      // Same fighter, two different props.
      for (let i = 0; i < stats.length; i++) for (let j = i + 1; j < stats.length; j++) tally('self', stats[i], pm.get(stats[i])!, stats[j], pm.get(stats[j])!);
      // His props with the fight time (counted from each corner).
      const ft = pm.get('ft') || e.props.get(e.opp.get(f) || '')?.get('ft');
      if (ft) for (const s of stats) tally('fight', s, pm.get(s)!, 'ft', ft);
      // His props with his opponent's, each fight once.
      const o = e.opp.get(f);
      const om = o ? e.props.get(o) : undefined;
      if (!om || !o || f > o) continue;
      for (const s1 of stats) for (const s2 of [...om.keys()].filter(s => s !== 'ft')) tally('opp', s1, pm.get(s1)!, s2, om.get(s2)!);
    }
  }
  const out = new Map<string, CorrStat>();
  for (const [k, [a, b, c, d]] of cells) {
    const n = a + b + c + d;
    if (!n) continue;
    out.set(k, { n, ...corrFromTable(a, b, c, d), a, b, c, d });
  }
  return out;
}

/** The ρ a pair is priced at: the rule alone under CORR_MIN_N fights, else the blend. */
export function corrBlend(rule: number, m: CorrStat | undefined): { rho: number; measured: boolean } {
  if (!m || m.n < CORR_MIN_N) return { rho: rule, measured: false };
  const rho = (m.n * m.rho + CORR_PRIOR_N * rule) / (m.n + CORR_PRIOR_N);
  return { rho: Math.max(-RHO_CAP, Math.min(RHO_CAP, rho)), measured: true };
}
