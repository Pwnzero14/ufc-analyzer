// ── 732 · PREDICTED-LINE BREAKDOWN BAR ───────────────────────────────────────
// Each predicted line is built in stages: a base number (pace × minutes for SS),
// then style and form, how books priced the fighter before, win chance and rounds,
// the Time Machine blend, the market anchor and the book calibration. Generate
// Predictions now stores the line after each stage (StatPrediction.steps). This
// draws them as a waterfall, one strip per stat, with the posted book line marked
// on the same scale, so the stage that opens a gap with the book is visible.
// Display only: nothing here changes a line or a lean.

import type { StatPrediction } from '../types/index.js';

export interface BreakdownStat {
  lab: string;                 // 'SS', 'R1 SS', 'TD', 'FP'
  sp: StatPrediction | undefined;
  book: number | null;         // posted line the board compares against
  bookTag: string;             // 'DK', 'UD', …
  digits: number;              // 1 for SS/FP, 2 for TD
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function statStrip(st: BreakdownStat): string {
  const steps = st.sp?.steps;
  if (!st.sp || !steps?.length) return '';
  const fmt = (v: number): string => v.toFixed(st.digits).replace(/\.0+$/, '');
  const line = st.sp.line;
  const vals = [...steps.map(s => s.v), line, ...(st.book != null ? [st.book] : [])];
  const lo0 = Math.min(...vals), hi0 = Math.max(...vals);
  const pad = Math.max((hi0 - lo0) * 0.12, st.digits === 2 ? 0.15 : 1);
  const lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const pct = (v: number): number => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  const bookMark = st.book != null
    ? `<i class="pbd-book" style="left:${pct(st.book).toFixed(1)}%" title="${esc(`${st.bookTag} posted ${st.book}`)}"></i>`
    : '';
  const rows = steps.map((s, i) => {
    const prev = i === 0 ? null : steps[i - 1].v;
    const from = prev == null ? lo : prev;
    const a = pct(Math.min(from, s.v)), b = pct(Math.max(from, s.v));
    const d = prev == null ? null : s.v - prev;
    const cls = prev == null ? 'is-base' : d! >= 0 ? 'is-up' : 'is-down';
    const delta = d == null ? '' : `${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}`;
    return `<div class="pbd-step ${cls}"><span class="pbd-k" title="${esc(s.k)}">${esc(s.k)}</span>`
      + `<span class="pbd-track">${bookMark}<b style="left:${a.toFixed(1)}%;width:${Math.max(0.8, b - a).toFixed(1)}%"></b></span>`
      + `<span class="pbd-d">${delta}</span><span class="pbd-v">${fmt(s.v)}</span></div>`;
  }).join('');
  const gap = st.book != null ? line - st.book : null;
  const biggest = (() => {
    if (gap == null || Math.abs(gap) < (st.digits === 2 ? 0.25 : 1)) return '';
    // the stage that pushed hardest in the direction of the gap
    let best: { k: string; d: number } | null = null;
    for (let i = 1; i < steps.length; i++) {
      const d = steps[i].v - steps[i - 1].v;
      if (Math.sign(d) === Math.sign(gap) && (!best || Math.abs(d) > Math.abs(best.d))) best = { k: steps[i].k, d };
    }
    const base = steps[0];
    if (!best || (st.book != null && Math.sign(base.v - st.book) === Math.sign(gap) && Math.abs(base.v - st.book) > Math.abs(best.d))) {
      return ` · gap starts at the base (${esc(base.k)})`;
    }
    return ` · biggest push: ${esc(best.k)} ${best.d >= 0 ? '+' : '−'}${fmt(Math.abs(best.d))}`;
  })();
  const foot = `<div class="pbd-foot"><span class="pbd-line">MODEL <b>${fmt(line)}</b></span>`
    + (st.book != null
      ? `<span class="pbd-bk"><i></i>${esc(st.bookTag)} <b>${st.book}</b></span><span class="pbd-gap">gap ${gap! >= 0 ? '+' : '−'}${fmt(Math.abs(gap!))}${biggest}</span>`
      : `<span class="pbd-gap">no posted line yet</span>`)
    + `</div>`;
  return `<div class="pbd-stat"><div class="pbd-lab">${esc(st.lab)}</div>${rows}${foot}</div>`;
}

/** The panel under a Predictions row: one waterfall strip per stat that has steps. */
export function lineBreakdownHtml(fighter: string, stats: BreakdownStat[]): string {
  const strips = stats.map(statStrip).filter(Boolean);
  const body = strips.length
    ? `<div class="pbd-grid">${strips.join('')}</div>`
    : `<div class="pbd-empty">This board was generated before the line breakdown existed. Run Generate Predictions once and every line here shows how it was built.</div>`;
  return `<div class="pbd" hidden><div class="pbd-head"><span>HOW ${esc(fighter.toUpperCase())}'S LINES WERE BUILT</span>`
    + `<small>each bar is one stage of the predictor · <i class="pbd-key-book"></i> posted line</small></div>${body}</div>`;
}
