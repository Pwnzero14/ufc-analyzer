// PASS 723 · Control and PrizePicks FP projection scorecard.
// 720 started projecting Pick6 Control (minutes) and PrizePicks FP with the Time
// Machine line model, display only. This grades those projections once a card
// settles, so we can tell when they're good enough for a lean, a Challenger or the
// Signal Stack to read:
//   - how far the projection sat from the posted line (does it track the books?)
//   - how far it sat from what happened, next to how far the posted line sat
//     (the line is the bar to beat)
//   - a side record: projection 10%+ under the line -> did it go under, and the
//     same for over.
import type { PropArchiveRecord } from '../types/index.js';

export type ProjStat = 'CTRL' | 'PP FP';
export interface ProjPredRow { fighter: string; ctrl?: number | null; ppFp?: number | null }
export interface ProjPredEvent { event: string; date?: string; predictions: ProjPredRow[] }
export interface ProjScore {
  stat: ProjStat;
  n: number;
  cards: number;
  /** mean |projection - posted line| */
  vsLine: number;
  /** mean |projection - result| */
  vsResult: number;
  /** mean |posted line - result|: the bar the projection has to beat */
  lineVsResult: number;
  /** projection 10%+ below the line: went under / calls */
  under: { hit: number; n: number };
  over: { hit: number; n: number };
}

export const PROJ_GAP = 0.10;
const key = (s: string): string => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const isStat = (r: PropArchiveRecord, stat: ProjStat): boolean => {
  const plat = String(r.platform || '').toLowerCase();
  const pt = String(r.propType || '').toLowerCase();
  return stat === 'CTRL' ? plat === 'pick6' && pt === 'ctrl' : plat === 'prizepicks' && /^(fantasy(_pp)?|fp|pp fp)$/.test(pt);
};
const median = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** One score per stat (null when nothing has settled yet). */
export function scoreProjections(events: ProjPredEvent[], archive: PropArchiveRecord[]): Record<ProjStat, ProjScore | null> {
  const out: Record<ProjStat, ProjScore | null> = { CTRL: null, 'PP FP': null };
  for (const stat of ['CTRL', 'PP FP'] as ProjStat[]) {
    // fighter -> settled legs. Books spell events differently ("Joaquin Buckley vs Mike
    // Malott" vs "Buckley vs. Malott"), so a leg matches by event name or, failing
    // that, by a date within 3 days of the prediction's card.
    const settled = new Map<string, Array<{ ev: string; at: number; lines: number[]; result: number }>>();
    for (const r of archive) {
      if (!isStat(r, stat) || r.dismissed) continue;
      const line = Number(r.line), res = Number(r.result);
      if (!Number.isFinite(line) || !Number.isFinite(res) || line <= 0) continue;
      const list = settled.get(key(r.fighter)) || [];
      const ev = key(r.event);
      let leg = list.find(x => x.ev === ev);
      if (!leg) { leg = { ev, at: Date.parse(r.date) || NaN, lines: [], result: res }; list.push(leg); }
      leg.lines.push(line);
      settled.set(key(r.fighter), list);
    }
    const find = (e: ProjPredEvent, fighter: string) => {
      const list = settled.get(key(fighter));
      if (!list) return null;
      const ev = key(e.event);
      const at = Date.parse(String(e.date || ''));
      return list.find(x => x.ev === ev)
        || (Number.isFinite(at) ? list.find(x => Number.isFinite(x.at) && Math.abs(x.at - at) < 3 * 864e5) : undefined)
        || null;
    };
    let n = 0, sLine = 0, sRes = 0, sLineRes = 0;
    const cards = new Set<string>();
    const under = { hit: 0, n: 0 }, over = { hit: 0, n: 0 };
    // Latest run per event only (an event regenerated twice counts once).
    const latest = new Map<string, ProjPredEvent>();
    for (const e of events) latest.set(key(e.event), e);
    for (const e of latest.values()) {
      for (const p of e.predictions || []) {
        const proj = Number(stat === 'CTRL' ? p.ctrl : p.ppFp);
        if (p[stat === 'CTRL' ? 'ctrl' : 'ppFp'] == null || !Number.isFinite(proj)) continue;
        const s = find(e, p.fighter);
        if (!s) continue;
        const line = median(s.lines);
        n++; cards.add(e.event);
        sLine += Math.abs(proj - line);
        sRes += Math.abs(proj - s.result);
        sLineRes += Math.abs(line - s.result);
        if (proj <= line * (1 - PROJ_GAP) && s.result !== line) { under.n++; if (s.result < line) under.hit++; }
        if (proj >= line * (1 + PROJ_GAP) && s.result !== line) { over.n++; if (s.result > line) over.hit++; }
      }
    }
    if (n) out[stat] = { stat, n, cards: cards.size, vsLine: sLine / n, vsResult: sRes / n, lineVsResult: sLineRes / n, under, over };
  }
  return out;
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** The strip under Prediction Accuracy. */
export function projScorecardHtml(events: ProjPredEvent[], archive: PropArchiveRecord[]): string {
  const sc = scoreProjections(events, archive);
  const any = sc.CTRL || sc['PP FP'];
  const fmt = (v: number, stat: ProjStat): string => v.toFixed(stat === 'CTRL' ? 2 : 1);
  const rec = (r: { hit: number; n: number }): string => r.n ? `${r.hit}/${r.n} (${Math.round(r.hit / r.n * 100)}%)` : '—';
  const row = (stat: ProjStat): string => {
    const s = sc[stat];
    const label = stat === 'CTRL' ? 'Pick6 Control' : 'PrizePicks FP';
    if (!s) return `<div class="proj-sc-row is-empty"><span class="proj-sc-stat">${label}</span><span class="proj-sc-wait">no settled projections yet</span></div>`;
    const beats = s.vsResult < s.lineVsResult;
    return `<div class="proj-sc-row">
      <span class="proj-sc-stat">${label}</span>
      <span class="proj-sc-n">${s.n} legs · ${s.cards} card${s.cards === 1 ? '' : 's'}</span>
      <span class="proj-sc-cell" title="Average distance between the projection and the posted line (median across books). Small means it tracks where the books post.">vs line ±${fmt(s.vsLine, stat)}</span>
      <span class="proj-sc-cell ${beats ? 'is-good' : 'is-bad'}" title="Average miss against what happened: the projection, then the posted line. The projection has to beat the line's own miss before anything should read it.">miss ±${fmt(s.vsResult, stat)} <i>line ±${fmt(s.lineVsResult, stat)}</i></span>
      <span class="proj-sc-cell" title="Projection ${Math.round(PROJ_GAP * 100)}%+ below the line: how often it went under. Projection ${Math.round(PROJ_GAP * 100)}%+ above: how often it went over.">▼ under ${rec(s.under)} · ▲ over ${rec(s.over)}</span>
    </div>`;
  };
  return `<div class="proj-sc" title="${esc('Pass 723: grades the 720 Time Machine projections for Pick6 Control and PrizePicks FP after each card. They stay display only until this shows they beat the posted line.')}">
    <div class="proj-sc-head">🕰 CTRL &amp; PP FP PROJECTIONS${any ? '' : ' · grades once a card with projections settles (from 11-07)'}</div>
    ${row('CTRL')}${row('PP FP')}
  </div>`;
}
