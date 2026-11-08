// ── 732 · DIVISION HEAT GRID ────────────────────────────────────────────────
// The model's graded leans (the Base Rate Benchmark's legs: the newest read per
// fighter and stat before each card, at its own line) split by weight class and
// stat. Each cell is the hit rate of its leans, lit gold when it runs above the
// model's overall rate for that stat and chrome blue when below, dim under
// DIV_MIN legs. Shows at a glance which divisions the model reads well or badly.
// Display only. Pure, so it can be checked without Chrome.

import { BENCH_LABEL, BENCH_STATS, type BenchLeg, type BenchStat } from './base-bench.js';

export const DIV_MIN = 10;

const DIV_ORDER: Array<[string, string]> = [
  ['heavyweight', 'HW'], ['lightHeavyweight', 'LHW'], ['middleweight', 'MW'], ['welterweight', 'WW'],
  ['lightweight', 'LW'], ['featherweight', 'FW'], ['bantamweight', 'BW'], ['flyweight', 'FLY'],
  ['womenBantamweight', 'W BW'], ['womenFlyweight', 'W FLY'], ['womenStrawweight', 'W SW'],
];
const DIV_NAME: Record<string, string> = {
  heavyweight: 'Heavyweight', lightHeavyweight: 'Light heavyweight', middleweight: 'Middleweight', welterweight: 'Welterweight',
  lightweight: 'Lightweight', featherweight: 'Featherweight', bantamweight: 'Bantamweight', flyweight: 'Flyweight',
  womenBantamweight: "Women's bantamweight", womenFlyweight: "Women's flyweight", womenStrawweight: "Women's strawweight",
};

interface Cell { h: number; n: number; u: number; oh: number; on: number }
const mk = (): Cell => ({ h: 0, n: 0, u: 0, oh: 0, on: 0 });

export function divisionGridHtml(legs: BenchLeg[], classOf: (fighter: string) => string | null): { html: string; summary: string; n: number } {
  const leaned = legs.filter(l => l.lean !== 'none' && l.f);
  const cols: Array<BenchStat | 'all'> = [...BENCH_STATS, 'all'];
  const grid = new Map<string, Map<string, Cell>>();
  const tot = new Map<string, Cell>();
  let unknown = 0;
  for (const l of leaned) {
    const wc = classOf(l.f!);
    if (!wc) { unknown++; continue; }
    const hit = l.lean === 'over' ? l.res > l.line : l.res < l.line;
    for (const c of [l.stat, 'all']) {
      const row = grid.get(wc) || grid.set(wc, new Map()).get(wc)!;
      for (const cell of [row.get(c) || row.set(c, mk()).get(c)!, tot.get(c) || tot.set(c, mk()).get(c)!]) {
        cell.n++; if (hit) cell.h++;
        if (l.res < l.line) cell.u++;
        if (l.lean === 'over') { cell.on++; if (hit) cell.oh++; }
      }
    }
  }
  const all = tot.get('all');
  if (!all?.n) {
    return { html: '<div class="dke-empty">Graded once a card settles: the model\'s leans by weight class and stat.</div>', summary: 'nothing graded yet', n: 0 };
  }
  const pc = (h: number, n: number): number => Math.round((h / n) * 100);
  const cellHtml = (wc: string, c: BenchStat | 'all', cell: Cell | undefined): string => {
    if (!cell?.n) return '<span class="dvg-cell is-none">·</span>';
    const p = cell.h / cell.n;
    const base = tot.get(c)!;
    const bp = base.h / base.n;
    const d = p - bp;
    const thin = cell.n < DIV_MIN;
    // brightness grows with the gap from the stat's overall rate (full at 20 pts)
    const a = thin ? 0 : Math.min(1, Math.abs(d) / 0.2);
    const tone = thin ? 'is-thin' : d >= 0 ? 'is-up' : 'is-down';
    const tip = `${DIV_NAME[wc] ?? wc} · ${BENCH_LABEL[c]}: leans hit ${cell.h}/${cell.n} (${pc(cell.h, cell.n)}%) vs ${pc(base.h, base.n)}% on every division.`
      + ` Always under on the same legs: ${cell.u}/${cell.n} (${pc(cell.u, cell.n)}%).`
      + (cell.on ? ` Its overs: ${cell.oh}/${cell.on}.` : ' No overs.')
      + (thin ? ` Under ${DIV_MIN} legs, so not lit.` : '');
    return `<span class="dvg-cell ${tone}" style="--a:${a.toFixed(2)}" title="${tip.replace(/"/g, '&quot;')}"><b>${pc(cell.h, cell.n)}<small>%</small></b><i>${cell.n}</i></span>`;
  };
  const known = DIV_ORDER.filter(([k]) => grid.has(k));
  const extra = [...grid.keys()].filter(k => !DIV_ORDER.some(([d]) => d === k)).map(k => [k, k.toUpperCase().slice(0, 5)] as [string, string]);
  const rows = [...known, ...extra].map(([wc, short]) => {
    const row = grid.get(wc)!;
    return `<div class="dvg-row"><span class="dvg-div" title="${DIV_NAME[wc] ?? wc}">${short}<small>${DIV_NAME[wc] ?? wc}</small></span>${cols.map(c => cellHtml(wc, c, row.get(c))).join('')}</div>`;
  }).join('');
  const totRow = `<div class="dvg-row dvg-tot"><span class="dvg-div">ALL<small>every division</small></span>${cols.map(c => {
    const t = tot.get(c);
    return t?.n ? `<span class="dvg-cell is-tot"><b>${pc(t.h, t.n)}<small>%</small></b><i>${t.n}</i></span>` : '<span class="dvg-cell is-none">·</span>';
  }).join('')}</div>`;
  // Best and worst lit cells (enough legs), for the summary line.
  const lit: Array<{ wc: string; c: BenchStat | 'all'; d: number; p: number }> = [];
  for (const [wc, row] of grid) for (const [c, cell] of row) {
    if (c === 'all' || cell.n < DIV_MIN) continue;
    const base = tot.get(c)!;
    lit.push({ wc, c: c as BenchStat, d: cell.h / cell.n - base.h / base.n, p: pc(cell.h, cell.n) });
  }
  lit.sort((a, b) => b.d - a.d);
  const short = (wc: string): string => DIV_ORDER.find(([k]) => k === wc)?.[1] ?? wc;
  const summary = lit.length >= 2
    ? `best ${short(lit[0].wc)} ${BENCH_LABEL[lit[0].c]} ${lit[0].p}% · worst ${short(lit[lit.length - 1].wc)} ${BENCH_LABEL[lit[lit.length - 1].c]} ${lit[lit.length - 1].p}% · ${all.n} leans`
    : `${all.n} leans graded`;
  return {
    summary, n: all.n,
    html: `<div class="dvg-wrap"><div class="dvg-table"><div class="dvg-row dvg-hd"><span>DIVISION</span>${cols.map(c => `<span>${BENCH_LABEL[c]}</span>`).join('')}</div>${rows}${totRow}</div></div>`
      + `<div class="bt-foot">Each cell: how often the model's leans hit in that division and stat, with the number of leans under it. Gold is above the model's rate for that stat across every division, chrome blue below; the brighter, the bigger the gap (full at 20 points). Cells under ${DIV_MIN} leans stay dim. Same legs as the Base Rate Benchmark: the newest read per fighter and stat before each card, at its own line, FT once a fight. A fighter's division comes from the saved prediction boards${unknown ? ` (${unknown} lean${unknown === 1 ? '' : 's'} on fighters with no saved division left out)` : ''}. Display only: nothing here moves a lean.</div>`,
  };
}
