import { runSlateStress, type StressRead, type StressRounds, type StressScenario, type StressWager } from '../services/slate-stress.js';

type Fight = { key: string; name: string; rounds: StressRounds };
let lastView: { card: string; open: boolean; fight: string; scenario: StressScenario } | null = null;
const esc = (v: string): string => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || '');
const readLabel = { fails: 'Fails here', clears: 'Clears here', unknown: 'Still unknown' };
const groups: ReadonlyArray<[StressRead, string]> = [
  ['ruled-out', 'Ruled out'],
  ['leg-fails', 'Leg fails; slip outcome unknown'],
  ['unknown', 'Still unknown'],
  ['clears-here', 'Clears this fight'],
];

export function slateStressView(card: string, fights: readonly Fight[], wagers: readonly StressWager[]): { html: string; mount: (el: HTMLElement) => void } {
  const keys = new Set(wagers.flatMap(w => w.legs.map(l => l.fight)));
  const options = fights.filter(f => keys.has(f.key));
  if (!options.length) return { html: '', mount: () => {} };
  const html = `<details class="cxp-stress">
    <summary><span>Slate Stress Test</span><small>WHAT IF?</small></summary>
    <div class="cxp-stress-body">
      <div class="cxp-stress-fields">
        <label>Fight<select data-stress-fight>${options.map((f, i) => `<option value="${i}">${esc(f.name)}</option>`).join('')}</select></label>
        <label>Scenario<select data-stress-scenario><option value="round-one">Round 1 finish</option><option value="distance">Goes the distance</option></select></label>
      </div>
      <div class="cxp-stress-summary" role="status"></div>
      <div class="cxp-stress-results"></div>
      <p>Fight what-if only. No live grades or payouts change. A leg that clears here can still need other fights.</p>
    </div>
  </details>`;
  const mount = (el: HTMLElement): void => {
    const box = el.querySelector<HTMLDetailsElement>('.cxp-stress');
    const fight = box?.querySelector<HTMLSelectElement>('[data-stress-fight]');
    const scenario = box?.querySelector<HTMLSelectElement>('[data-stress-scenario]');
    const summary = box?.querySelector<HTMLElement>('.cxp-stress-summary');
    const results = box?.querySelector<HTMLElement>('.cxp-stress-results');
    if (!box || !fight || !scenario || !summary || !results) return;
    if (lastView?.card === card) {
      const index = options.findIndex(f => f.key === lastView?.fight);
      if (index >= 0) {
        fight.value = String(index);
        scenario.value = lastView.scenario;
        box.open = lastView.open;
      }
    }
    const update = (): void => {
      if (!box.isConnected) return;
      const selected = options[Number(fight.value)];
      if (!selected) return;
      const which: StressScenario = scenario.value === 'distance' ? 'distance' : 'round-one';
      lastView = { card, open: box.open, fight: selected.key, scenario: which };
      if (!box.open) return;
      const report = runSlateStress(wagers, selected.key, which, selected.rounds);
      const n = report.rows.length;
      summary.textContent = `${n} bet${n === 1 ? '' : 's'} touch this fight · ${report.untouched} not tested · ${report.rows.filter(r => r.state === 'ruled-out').length} ruled out`;
      results.innerHTML = groups.map(([key, label]) => {
        const rows = report.rows.filter(r => r.state === key);
        return rows.length ? `<section class="cxp-stress-group" data-stress-state="${key}"><h4>${label} <b>${rows.length}</b></h4><ul>${rows.map(r => `<li>
          <strong>${r.wager.kind === 'slip' ? 'Parlay' : 'Straight'} · ${esc(r.wager.book)}</strong>
          ${r.here.map(l => `<div class="cxp-stress-leg"><span>${esc(l.label)}</span><small>${readLabel[l.read]}</small></div>`).join('')}
          ${r.elsewhere ? `<small>${r.elsewhere} other open leg${r.elsewhere === 1 ? '' : 's'} not tested</small>` : ''}
        </li>`).join('')}</ul></section>` : '';
      }).join('');
    };
    box.addEventListener('toggle', update);
    fight.addEventListener('change', update);
    scenario.addEventListener('change', update);
    if (box.open) update();
  };
  return { html, mount };
}
