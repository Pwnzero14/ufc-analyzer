import { FN_ESTIMATE_CARD_LIMIT, fightNightEstimateCards, summarizeFightNightEstimates } from '../services/fight-night-estimate-score.js';
const escapeHtml = (v) => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cardDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const showName = (v) => escapeHtml(v.replace(/\b\w/g, c => c.toUpperCase()));
function readRow(row) {
    let label;
    let detail;
    switch (row.status) {
        case 'read':
            label = 'Read saved';
            detail = `Read at ${row.first.ss} strikes. Official final: ${row.counts.total}.`;
            break;
        case 'missed':
            label = 'No read saved';
            detail = `Eligible at Round 2: ${row.counts.throughR2} strikes. Official final: ${row.counts.total}.`;
            break;
        case 'waiting':
            label = 'Waiting for final';
            detail = 'No verified final count yet.';
            break;
        case 'cleared':
            label = 'Not eligible';
            detail = `Already over ${row.line} by Round 2 (${row.counts.throughR2} strikes).`;
            break;
        case 'excluded':
            label = 'Not eligible';
            switch (row.reason) {
                case 'not-three-rounds':
                    detail = 'The official schedule was not three rounds.';
                    break;
                case 'before-round-3':
                    detail = 'The bout ended before Round 3.';
                    break;
                case 'no-round-3-time':
                    detail = 'The official final lists 0:00 in Round 3.';
                    break;
                case 'no-contest':
                    detail = 'Official result: no contest.';
                    break;
                default: detail = 'The older Scorecard did not store the exclusion reason.';
            }
            break;
    }
    return `<li class="fn-read-row" data-state="${row.status}">
    <strong>${showName(row.fighter)} <span>&middot; ${escapeHtml(row.line)} SS</span></strong>
    <span class="fn-read-mark">${label}</span>
    <small>${row.opponent ? `vs ${showName(row.opponent)} &middot; ` : ''}${escapeHtml(detail)}</small>
  </li>`;
}
function renderReadCard(card) {
    return `<div class="fn-read-cardhead"><b>${escapeHtml(cardDate.format(card.card))}</b><span>
    ${card.eligible ? `${card.reads} of ${card.eligible} eligible ${card.eligible === 1 ? 'line' : 'lines'} read` : 'No verified eligible lines'}
  </span></div><ul class="fn-read-rows" aria-label="Tracked significant-strikes lines">${card.rows.map(readRow).join('')}</ul>`;
}
function readBreakdown(cards, missed) {
    const hint = missed ? `${missed} without a read` : cards.length ? 'Tracked lines by card' : 'No reads yet';
    return `<details class="fn-read-breakdown"><summary><b>Round 2 read breakdown</b><span>${hint}</span></summary>
    <div class="fn-read-body">
      ${cards.length > 1 ? `<label class="fn-read-picker">Card <select data-fn-read-picker>
        ${cards.map(c => `<option value="${c.card}">${escapeHtml(cardDate.format(c.card))}</option>`).join('')}
      </select></label>` : ''}
      <div class="fn-read-card" data-fn-read-card>${cards.length ? renderReadCard(cards[0])
        : '<p class="fn-read-empty">No lines tracked yet. Once a line is tracked, this will show whether its read was saved and its final verified.</p>'}</div>
    </div>
  </details>`;
}
export function fightNightEstimateHtml(storage) {
    const s = summarizeFightNightEstimates(storage);
    const cards = fightNightEstimateCards(storage);
    const ratio = (n, d) => d ? `${n}/${d}` : '—';
    const pct = (v) => v == null ? '—' : `${Math.round(v * 100)}%`;
    const brier = (v) => v == null ? '—' : v.toFixed(3);
    const tile = (label, value, hint) => `<div class="fn-score-tile"><span>${label}</span><b>${value}</b><small>${hint}</small></div>`;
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
        wire(root) {
            const picker = root.querySelector('[data-fn-read-picker]');
            const cardView = root.querySelector('[data-fn-read-card]');
            if (!picker || !cardView)
                return;
            picker.addEventListener('change', () => {
                const card = cards.find(c => c.card === Number(picker.value));
                if (card)
                    cardView.innerHTML = renderReadCard(card);
            });
        },
        // GLOW-UP 1031: before the first live read there is nothing to grade, so the board is one
        // waiting plate naming what it will show, instead of four "—" tiles, an empty breakdown and
        // a row of zero counts.
        html: !s.eligible && !s.tracked && !cards.length ? `<div class="fn-score fn-score-waiting">
      <p class="why-how"><b>Does the Round 2 estimate hold up?</b> One first live read per fighter and line, compared with the official final strike count. The same line on two books counts once.</p>
      <div class="fn-wait"><span class="fn-wait-dot" aria-hidden="true"></span><div class="fn-wait-copy"><b>WAITING FOR LIVE READS</b><span>${empty}</span></div>
        <div class="fn-wait-will" aria-label="What this board will grade"><i>R2 READS</i><i>ESTIMATE CALL</i><i>PACE CALL</i><i>BRIER ERROR</i></div></div>
    </div>` : `<div class="fn-score">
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
      ${readBreakdown(cards, s.unavailable)}
      <p class="fn-score-foot">${s.unavailable} missed reads · ${s.unresolved} unverified · ${s.excluded} not eligible.
        A read counts when the laptop saved it before the official result, not when the phone displayed it. Early endings and lines cleared through Round 2 are not eligible. Pace ties are left out of both call records. Last ${FN_ESTIMATE_CARD_LIMIT} tracked cards.</p>
    </div>`,
    };
}
//# sourceMappingURL=fight-night-estimate-view.js.map