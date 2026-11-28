import { FN_ESTIMATE_CARD_LIMIT, summarizeFightNightEstimates } from '../services/fight-night-estimate-score.js';

export function fightNightEstimateHtml(storage: unknown): { summary: string; html: string } {
  const s = summarizeFightNightEstimates(storage);
  const ratio = (n: number, d: number) => d ? `${n}/${d}` : '—';
  const pct = (v: number | null) => v == null ? '—' : `${Math.round(v * 100)}%`;
  const brier = (v: number | null) => v == null ? '—' : v.toFixed(3);
  const tile = (label: string, value: string, hint: string) =>
    `<div class="fn-score-tile"><span>${label}</span><b>${value}</b><small>${hint}</small></div>`;
  const empty = s.tracked
    ? 'Waiting for an official final count and a saved Round 2 estimate on the same line.'
    : 'No live reads tracked yet. This starts with new three-round fights that have a held significant-strikes line. Older cards are not backfilled.';
  const bands = s.bands.filter(b => b.n).map(b => `<tr>
    <th scope="row">${b.low}–${b.low + 20}%</th><td>${pct(b.predicted)}</td><td>${pct(b.overs / b.n)} <small>(${b.overs}/${b.n})</small></td>
  </tr>`).join('');
  const cohorts = s.splits.map(c => `<tr>
    <th scope="row">${c.label}</th><td>${ratio(c.graded, c.eligible)}</td><td>${brier(c.brier)}</td>
  </tr>`).join('');
  return {
    summary: s.eligible ? `${s.graded} of ${s.eligible} read · ${s.cards} card${s.cards === 1 ? '' : 's'}` : s.tracked ? 'waiting for verified results' : 'waiting for live reads',
    html: `<div class="fn-score">
      <p class="why-how"><b>Does the Round 2 estimate hold up?</b> One first live read per fighter and line, compared with the official final strike count. The same line on two books counts once.</p>
      <div class="fn-score-tiles">
        ${tile('R2 READS', ratio(s.graded, s.eligible), 'received / verified eligible')}
        ${tile('ESTIMATE CALL', ratio(s.estRight, s.comparable), 'correct side at 50%')}
        ${tile('PACE CALL', ratio(s.paceRight, s.comparable), 'correct side at current pace')}
        ${tile('BRIER ERROR', brier(s.brier), 'lower is better')}
      </div>
      ${s.graded ? `<div class="fn-score-tables">
        <table><caption>Over chance vs. result</caption>
          <thead><tr><th scope="col">Chance band</th><th scope="col">Avg. call</th><th scope="col">Went over</th></tr></thead><tbody>${bands}</tbody>
        </table>
        <table><caption>How the fight ended</caption>
          <thead><tr><th scope="col">Result</th><th scope="col">R2 reads</th><th scope="col">Brier</th></tr></thead><tbody>${cohorts}</tbody>
        </table>
      </div>` : `<div class="sbk-empty">${empty}</div>`}
      <p class="fn-score-foot">${s.unavailable} missed reads · ${s.unresolved} unverified · ${s.excluded} not eligible.
        A read counts when the laptop saved it before the official result, not when the phone displayed it. Early endings and lines cleared through Round 2 are not eligible. Pace ties are left out of both call records. Last ${FN_ESTIMATE_CARD_LIMIT} tracked cards.</p>
    </div>`,
  };
}
