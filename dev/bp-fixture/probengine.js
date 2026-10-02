// ── Probability Engine panel fixture (dev-only) ─────────────────────────────
// Markup the way buildProbEngineHtml (src/analyzer.ts, GLOW-UP 509 → 525)
// writes it once the Engine Backtest calibration is applied: every line gets a
// side, a SLIGHT / LEAN / STRONG tier and its held-out record, NO EDGE on a
// stat that did not beat its base rate, and the vs DK chip strip (512).
// Numbers are from the engine run on a synthetic striker. For shot.js:
//   FIXTURE=probengine VIEW=all node dev/bp-fixture/shot.js out.png [css] [w]
const TIER = ['SLIGHT', 'LEAN', 'STRONG'];
const row = (mk, bk, ln, mean, p, o = {}) => {
  const lean = o.noEdge ? (p >= 0.56 ? 'over' : p <= 0.44 ? 'under' : '') : p >= 0.5 ? 'over' : 'under';
  const hit = o.hit;
  const read = o.noEdge
    ? '<em class="pe-unproven" title="x">NO EDGE</em>'
    : `${o.tier != null ? `<em class="pe-tier t${o.tier}" title="x">${TIER[o.tier]}</em> ` : ''}${lean === 'over' ? '▲ OVER' : '▼ UNDER'}${hit != null ? ` <i class="pe-hist ${hit >= 0.55 ? 'good' : hit >= 0.5 ? 'ok' : 'weak'}" title="x">${Math.round(hit * 100)}%</i>` : ''}${o.trusted ? ' <em class="pe-trusted" title="x">✓</em>' : ''}`;
  const chance = !o.noEdge && hit != null ? hit : lean === 'under' ? 1 - p : p;
  return `<div class="pe-row ${lean}" title="x"><span class="pe-mk">${mk}</span><span class="pe-bk">${bk}</span><span class="pe-ln"><b>${ln}</b><i class="pe-arr ${lean || 'flat'}" title="x">${lean === 'over' ? '▲' : lean === 'under' ? '▼' : '•'} ${mean}</i></span><span class="pe-mean" title="x">${Math.round(chance * 100)}%</span>
      <span class="pe-bar" style="--p:${p.toFixed(3)}"><i></i></span><span class="pe-p over">${Math.round(p * 100)}%</span><span class="pe-p under">${Math.round((1 - p) * 100)}%</span>
      <span class="pe-read">${read}</span></div>`;
};
const dk = (mk, ln, o, u, fair, eng, side, pts, ev, cls = '') => `<span class="dke-chip ${cls}" title="x"><b class="dke-mk">DK ${mk} ${ln}</b><i>${o}/${u}</i><i>fair ${fair}%</i><i>engine ${eng}%</i><span class="dke-side ${side}">${side === 'over' ? '▲' : '▼'} ${side.toUpperCase()} <b>+${pts}</b> pts</span><span class="dke-ev ${ev >= 0 ? 'pos' : 'neg'}">EV ${ev >= 0 ? '+' : ''}${ev}%</span></span>`;
const html = `<div class="detail-grid" style="padding:16px;background:var(--bg2)"><div class="detail-panel">left</div><div class="detail-panel">mid</div><div class="detail-panel">right</div><div class="pe-panel">
    <div class="pe-head"><b>🎲 PROBABILITY ENGINE</b><em>second opinion</em><span class="pe-src" title="x">fight length: DK round ladder + distance · ~11.1 min · decision 55%</span></div>
    <div class="pe-counts"><span title="x">TD ≥1 <b>41%</b> · ≥2 <b>12%</b> <i>exp 0.57</i></span><span title="x">KD ≥1 <b>17%</b> <i>exp 0.19</i></span><span title="x">pace 6.7 SS/min · R1 4.9/min</span></div>
    <div class="pe-table"><div class="pe-row head"><span>stat</span><span>book</span><span>line · read · exp</span><span>chance</span><span></span><span>over</span><span>under</span><span>read</span></div>
    ${row('SS', 'UD/PP/BT', 60.5, 74, 0.584, { tier: 2, hit: 0.61, trusted: 1 })}${row('SS', 'P6', 62.5, 71, 0.553, { tier: 1, hit: 0.56, trusted: 1 })}${row('R1 SS', 'UD', 24.5, 22, 0.416, { tier: 1, hit: 0.58, trusted: 1 })}${row('TD', 'UD', 0.5, '0.6', 0.412, { tier: 0, hit: 0.49 })}${row('KD', 'PP', 0.5, '0.2', 0.167, { noEdge: 1 })}${row('FP', 'UD', 80.99, 73, 0.423, { tier: 0, hit: 0.53 })}${row('FP', 'PP', 65, 57, 0.359, { tier: 2, hit: 0.57 })}</div>
    <div class="dke-strip"><span class="dke-lab" title="x">vs DK</span>${dk('SS', 60.5, '-115', '-115', 50, 58, 'over', 8, 11, 'hot')}${dk('TD', 0.5, '+120', '-155', 44, 41, 'under', 3, -2)}</div>
    <div class="pe-foot">A second opinion beside the leans, not part of them: the model's chance each line goes over, from pace × the fight-length distribution (FP: 4,000 simulated fights per book's scoring). ▲ / ▼ at 56% / 44%. Every line gets a side: over when the engine's chance clears that stat's cutoff from the Engine Backtest, which is set so the share of overs matches how often that stat's lines go over. The % beside each read is how often that stat's calls on that side hit on held-out settled lines; ✓ marks stats that beat their base rate overall.</div>
  </div></div>`;
module.exports = { target: '#cardContainer', html };
