// 690 (G2) — MODEL GATE: old leans against new leans on the same settled cards.
// dev/model-gate.mjs grades two sets of leans (two MODEL versions' saved snapshots,
// or a candidate's leans file against the live ones) with the recap grader, then
// hands the graded rows here. Any MODEL bump should pass it, with its report in the PR.
//
// What decides it, in order of weight:
//   1. Legs both sides held on the same fight, stat and line where they took opposite
//      sides. That is the only clean comparison: a change that moves no side moves no
//      result. The new side has to win at least as many as the old one.
//   2. The same split by the older and newer half of the cards: a change that only
//      wins on one half is a coin.
//   3. Stat x side cells (FP over, SS under ...): none may drop 8+ points with 15+ legs
//      on both sides, so a gain in one stat can't hide a loss in another.
// Fewer than 5 split legs is too thin to call: the verdict is THIN, not PASS.
// Pure: no storage, no DOM.

export interface GateRow {
  card: string;        // card key
  ts: number;          // card time (ms), for the halves
  stat: string;        // fp, ss, ss_r1, td, ft, ctrl, kd
  fighter: string;     // normalised name ('' for FT)
  line: number;
  dir: 'over' | 'under';
  hit: boolean;
}

export interface GateCell { stat: string; dir: 'over' | 'under'; old: [number, number]; neu: [number, number] }
export interface GateSplit { n: number; oldWon: number; newWon: number }
export interface GateReport {
  cards: number;
  old: [number, number];          // [hit, n] over every graded leg
  neu: [number, number];
  shared: number;                 // legs both held (same card, fighter, stat, line)
  split: GateSplit;               // of those, opposite sides
  halves: [GateSplit, GateSplit]; // older half, newer half of the cards
  cells: GateCell[];
  drops: GateCell[];              // cells that fell 8+ points (15+ legs each)
  verdict: 'PASS' | 'FAIL' | 'THIN';
  reasons: string[];
  flips: Array<{ card: string; stat: string; fighter: string; line: number; old: 'over' | 'under'; neu: 'over' | 'under'; newHit: boolean }>;
}

export const GATE_MIN_SPLIT = 5;
export const GATE_CELL_MIN = 15;
export const GATE_CELL_DROP = 0.08;

const legKey = (r: GateRow): string => `${r.card}|${r.stat}|${r.fighter}|${r.line}`;
const rate = (t: [number, number]): number => (t[1] ? t[0] / t[1] : 0);

/** Compare two graded lean sets. Only cards both sides graded count. */
export function modelGate(oldRows: GateRow[], newRows: GateRow[]): GateReport {
  const cardsOld = new Set(oldRows.map(r => r.card));
  const cardsNew = new Set(newRows.map(r => r.card));
  const cards = [...cardsOld].filter(c => cardsNew.has(c));
  const keep = new Set(cards);
  const O = oldRows.filter(r => keep.has(r.card));
  const N = newRows.filter(r => keep.has(r.card));
  const tally = (rows: GateRow[]): [number, number] => [rows.filter(r => r.hit).length, rows.length];

  // The halves split on card time: older half of the cards, newer half.
  const ts = new Map<string, number>();
  for (const r of [...O, ...N]) if (!ts.has(r.card) || r.ts < (ts.get(r.card) as number)) ts.set(r.card, r.ts);
  const order = cards.slice().sort((a, b) => (ts.get(a) || 0) - (ts.get(b) || 0));
  const half = new Map(order.map((c, i) => [c, i < Math.ceil(order.length / 2) ? 0 : 1] as [string, number]));

  const oMap = new Map(O.map(r => [legKey(r), r] as [string, GateRow]));
  const split: GateSplit = { n: 0, oldWon: 0, newWon: 0 };
  const halves: [GateSplit, GateSplit] = [{ n: 0, oldWon: 0, newWon: 0 }, { n: 0, oldWon: 0, newWon: 0 }];
  const flips: GateReport['flips'] = [];
  let shared = 0;
  for (const n of N) {
    const o = oMap.get(legKey(n));
    if (!o) continue;
    shared++;
    if (o.dir === n.dir) continue;
    const h = halves[half.get(n.card) || 0];
    for (const s of [split, h]) { s.n++; if (n.hit) s.newWon++; if (o.hit) s.oldWon++; }
    flips.push({ card: n.card, stat: n.stat, fighter: n.fighter, line: n.line, old: o.dir, neu: n.dir, newHit: n.hit });
  }

  const cellMap = new Map<string, GateCell>();
  const add = (r: GateRow, side: 'old' | 'neu'): void => {
    const k = `${r.stat}|${r.dir}`;
    let c = cellMap.get(k);
    if (!c) { c = { stat: r.stat, dir: r.dir, old: [0, 0], neu: [0, 0] }; cellMap.set(k, c); }
    c[side][1]++; if (r.hit) c[side][0]++;
  };
  O.forEach(r => add(r, 'old'));
  N.forEach(r => add(r, 'neu'));
  const cells = [...cellMap.values()].sort((a, b) => a.stat.localeCompare(b.stat) || a.dir.localeCompare(b.dir));
  const drops = cells.filter(c => c.old[1] >= GATE_CELL_MIN && c.neu[1] >= GATE_CELL_MIN && rate(c.neu) <= rate(c.old) - GATE_CELL_DROP);

  const reasons: string[] = [];
  let verdict: GateReport['verdict'] = 'PASS';
  if (split.newWon < split.oldWon) { verdict = 'FAIL'; reasons.push(`the new sides lost the split legs ${split.newWon}-${split.oldWon} of ${split.n}`); }
  const bothHalvesWorse = halves.every(h => h.n > 0 && h.newWon < h.oldWon);
  if (bothHalvesWorse) { verdict = 'FAIL'; reasons.push('the new sides lost the split legs on both halves of the cards'); }
  for (const d of drops) {
    verdict = 'FAIL';
    reasons.push(`${d.stat.toUpperCase()} ${d.dir} fell ${Math.round(rate(d.old) * 100)}% to ${Math.round(rate(d.neu) * 100)}% (${d.old[1]} and ${d.neu[1]} legs)`);
  }
  if (verdict === 'PASS' && split.n < GATE_MIN_SPLIT) {
    verdict = 'THIN';
    reasons.push(`only ${split.n} leg${split.n === 1 ? '' : 's'} took opposite sides (needs ${GATE_MIN_SPLIT})`);
  }
  if (verdict === 'PASS') {
    reasons.push(`the new sides won the split legs ${split.newWon}-${split.oldWon} of ${split.n}`);
    if (halves.some(h => h.n > 0 && h.newWon < h.oldWon)) reasons.push('one half of the cards went the other way, so read it as a lean, not proof');
  }
  return { cards: cards.length, old: tally(O), neu: tally(N), shared, split, halves, cells, drops, verdict, reasons, flips };
}

/** The report as a markdown block for the PR body. */
export function gateMarkdown(r: GateReport, oldLabel: string, newLabel: string): string {
  const pct = (t: [number, number]): string => (t[1] ? `${t[0]}/${t[1]} (${Math.round((t[0] / t[1]) * 100)}%)` : '—');
  const s = (x: GateSplit): string => (x.n ? `${x.newWon}-${x.oldWon} of ${x.n}` : 'none');
  const lines = [
    `### Model gate: ${newLabel} vs ${oldLabel} · **${r.verdict}**`,
    '',
    `${r.cards} settled card${r.cards === 1 ? '' : 's'} both graded. ${r.reasons.join('; ')}.`,
    '',
    `| | ${oldLabel} | ${newLabel} |`,
    '|---|---|---|',
    `| every graded leg | ${pct(r.old)} | ${pct(r.neu)} |`,
    ...r.cells.map(c => `| ${c.stat.toUpperCase()} ${c.dir} | ${pct(c.old)} | ${pct(c.neu)} |`),
    '',
    `Legs both held: ${r.shared}. Opposite sides (new-old wins): ${s(r.split)} · older half ${s(r.halves[0])} · newer half ${s(r.halves[1])}.`,
  ];
  return lines.join('\n');
}
