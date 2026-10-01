// ── Probability Engine panel fixture (dev-only) ─────────────────────────────
// Markup the way buildProbEngineHtml (src/analyzer.ts, GLOW-UP 509) writes it,
// numbers from the engine run on a synthetic striker. For shot.js:
//   FIXTURE=probengine VIEW=all node dev/bp-fixture/shot.js out.png [css] [w]
const row = (mk, bk, ln, mean, p) => { const lean = p >= 0.56 ? 'over' : p <= 0.44 ? 'under' : ''; return `<div class="pe-row ${lean}" title="x"><span class="pe-mk">${mk}</span><span class="pe-bk">${bk}</span><span class="pe-ln"><b>${ln}</b><i class="pe-arr ${lean || 'flat'}" title="x">${lean === 'over' ? '▲' : lean === 'under' ? '▼' : '•'} ${mean}</i></span><span class="pe-mean">${Math.round((lean === 'under' ? 1 - p : p) * 100)}%</span><span class="pe-bar" style="--p:${p}"><i></i></span><span class="pe-p over">${Math.round(p * 100)}%</span><span class="pe-p under">${Math.round((1 - p) * 100)}%</span><span class="pe-read">${lean === 'over' ? '▲ OVER' : lean === 'under' ? '▼ UNDER' : '—'}</span></div>`; };
const html = `<div class="detail-grid" style="padding:16px;background:var(--bg2)"><div class="detail-panel">left</div><div class="detail-panel">mid</div><div class="detail-panel">right</div><div class="pe-panel">
    <div class="pe-head"><b>🎲 PROBABILITY ENGINE</b><em>second opinion</em><span class="pe-src" title="x">fight length: DK round ladder + distance · ~11.1 min · decision 55%</span></div>
    <div class="pe-counts"><span title="x">TD ≥1 <b>41%</b> · ≥2 <b>12%</b> <i>exp 0.57</i></span><span title="x">KD ≥1 <b>17%</b> <i>exp 0.19</i></span><span title="x">pace 6.7 SS/min · R1 4.9/min</span></div>
    <div class="pe-table"><div class="pe-row head"><span>stat</span><span>book</span><span>line · read · exp</span><span>chance</span><span></span><span>over</span><span>under</span><span>read</span></div>
    ${row('SS', 'UD/PP/BT', 60.5, 74, 0.544)}${row('SS', 'P6', 62.5, 74, 0.53)}${row('R1 SS', 'UD', 24.5, 22, 0.416)}${row('TD', 'UD', 0.5, '0.6', 0.412)}${row('KD', 'PP', 0.5, '0.2', 0.167)}${row('FP', 'UD', 80.99, 73, 0.423)}${row('FP', 'PP', 65, 57, 0.359)}</div>
    <div class="pe-foot">A second opinion beside the leans, not part of them: the model's chance each line goes over, from pace × the fight-length distribution (FP: 4,000 simulated fights per book's scoring). ▲ / ▼ at 56% / 44%. Not yet backtested on settled cards.</div>
  </div></div>`;
module.exports = { target: '#cardContainer', html };
