// GLOW-UP 512 fixture (dev-only): Engine vs DK rows + the Parlay Lab same-fight strip.
const chip = (mk, ln, o, u, fair, eng, side, pts, ev, cls = '') => `<span class="dke-chip ${cls}"><b class="dke-mk">DK ${mk} ${ln}</b><i>${o}/${u}</i><i>fair ${fair}%</i><i>engine ${eng}%</i><span class="dke-side ${side}">${side === 'over' ? '▲' : '▼'} ${side.toUpperCase()} <b>+${pts}</b> pts</span><span class="dke-ev ${ev >= 0 ? 'pos' : 'neg'}">EV ${ev >= 0 ? '+' : ''}${ev}%</span></span>`;
const html = `<div class="best-picks-section" data-section-id="engine-edges"><div class="best-picks-header"><span class="best-picks-title">Engine vs DraftKings</span></div><div class="section-body"><div class="dke-list">
<div class="dke-row hot"><span class="dke-name">Deiveson Figueiredo</span>${chip('TD', 0.5, '-140', '+110', 56, 44, 'under', 12, 8, 'hot')}</div>
<div class="dke-row"><span class="dke-name">Payton Talbott</span>${chip('SS', 53.5, '-115', '-115', 50, 54, 'over', 4, -1)}</div>
<div class="dke-row dim"><span class="dke-name">Umar Nurmagomedov</span>${chip('R1 SS', 10.5, '-120', '-110', 52, 51, 'under', 1, -6)}</div>
</div></div></div>
<div class="parlay-slip-summary" style="margin-top:16px"><div class="psf-strip"><span class="psf-lab">🎲 SAME FIGHT</span><span class="psf-chip with">Talbott SS ▲ + Figueiredo SS ▲<b>×1.27</b><i>move together</i></span><span class="psf-chip against">Talbott FP ▲ + Figueiredo FP ▲<b>×0.59</b><i>work against each other</i></span><span class="psf-sum">all-hit: unrelated <b>14%</b> → engine <b class="neg">11%</b> <i>deck ~13%</i></span></div></div>`;
module.exports = { target: '#cardContainer', html };
