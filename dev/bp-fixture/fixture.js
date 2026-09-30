// ── Best Picks fixture (dev-only) ────────────────────────────────────────────
// Cloud sessions have no ~/Downloads storage backup, so the preview harness
// renders an empty board. This builds Best Picks markup the way renderBestPicks
// does (row builder ~src/analyzer.ts 11551, section header, archive chips,
// BOARD strip, considered-but-cut) from the 2026-09-25 01:24 board, for
// shot.js to inject into the REAL analyzer.html. Labels follow the builder as of
// GLOW-UP 460 (P6/UD/BTR/DK, FP). If the builder's markup changes, change this.
const O = [
  { n: 'Ricky Simon', vs: 'Montel Jackson', src: 'ss', stat: 'SS', tier: 'High', plat: 'pick6', pl: 'Pick6', line: 23.5, d: -1.6, vin: '↑ 25.5→23.5', w: 78, ev: 56, top: 1, ex: 3, reason: '(proj <b class="bpr-key">21.9</b>) — Market-anchored: SS projection blends model and market' },
  { n: 'Ailin Perez', vs: 'Norma Dumont', src: 'ft', stat: 'FT', tier: 'Med', plat: 'underdog', pl: 'Underdog', line: 12.5, d: 0.2, only: 'UD', w: 67, ev: 9, ex: 0, reason: '(avg <b class="bpr-key">12.7m</b>) — Avg fight time (12.7m) is above the line' },
  { n: 'Raoni Barcelos', vs: 'Raul Rosas Jr', src: 'ss', stat: 'SS', tier: 'Med', plat: 'pick6', pl: 'Pick6', line: 30.5, d: 3.5, vin: '↑ 28.5→30.5', w: 78, ev: 46, ex: 3, reason: '(proj <b class="bpr-key">34.0</b>) — Duration-adjusted: market expects a long fight' },
  { n: 'Rodolfo Bellato', vs: 'Christian Edwards', src: 'ss', stat: 'SS', tier: 'Med', plat: 'pick6', pl: 'Pick6', line: 26.5, d: 8.8, price: '@ -118', w: 62, ev: 16, ex: 1, reason: '(proj <b class="bpr-key">35.3</b>) — Market-anchored: SS projection clears the line' },
  { n: 'Brady Hiestand', vs: 'Rinya Nakamura', src: 'td', stat: 'TD', tier: 'Low', plat: 'draftkings_sportsbook', pl: 'DK', line: 0.5, d: 1.1, check: 1, w: 64, ev: 3, ex: 2, reason: '(proj <b class="bpr-key">1.6</b>) — Duration-adjusted: market expects grappling' },
  { n: 'Yazmin Jauregui', vs: 'Vanessa Demopoulos', src: 'ft', stat: 'FT', tier: 'Low', plat: 'underdog', pl: 'Underdog', line: 12.5, d: -4.0, only: 'UD', w: 65, ev: 14, ex: 3, proj: 1, reason: '(avg <b class="bpr-key">8.5m</b>) — Avg fight time (8.5m) is below the line' },
  { n: 'Rinya Nakamura', vs: 'Brady Hiestand', src: 'td', stat: 'TD', tier: 'Low', plat: 'pick6', pl: 'Pick6', line: 1.5, d: -0.2, price: '@ -150', w: 54, ev: -10, ex: 4, reason: '(proj <b class="bpr-key">1.3</b>) — Duration-adjusted: market leans grappling' },
  { n: 'Rodolfo Vieira', vs: 'Robert Bryczek', src: 'fp', stat: '', tier: 'Low', plat: 'pick6', pl: 'Pick6', line: 73.5, d: -3.6, only: 'P6', w: 55, ev: 5, assumed: 1, ex: 2, proj: 1, reason: '(avg <b class="bpr-key">68.7</b>) — Proj FP (69.9 — avg 72.0 last three)' },
];
const U = [
  { n: 'John Castaneda', vs: 'Montel Jackson', src: 'fp', stat: '', tier: 'High', plat: 'betr', pl: 'Betr', line: 83.5, d: 25.6, w: 71, ev: 36, assumed: 1, top: 1, ex: 1, reason: '(avg <b class="bpr-key">65.7</b>) — Proj FP (57.9 — avg 76.3 last three)' },
  { n: 'Montel Jackson', vs: 'Ricky Simon', src: 'fp', stat: '', tier: 'Med', plat: 'betr', pl: 'Betr', line: 79.5, d: 20.0, w: 69, ev: 32, assumed: 1, ex: 3, reason: '(avg <b class="bpr-key">86.1</b>) — Books diverge: P6 76.5 / Betr 79.5' },
  { n: 'Raul Rosas Jr', vs: 'Raoni Barcelos', src: 'ss', stat: 'SS', tier: 'Med', plat: 'draftkings_sportsbook', pl: 'DK', line: 31.5, d: 2.9, price: '@ -125', w: 58, ev: 8, ex: 3, reason: '(proj <b class="bpr-key">28.6</b>) — Duration-adjusted: market expects a finish' },
  { n: 'Tina Black', vs: 'Melissa Amaya', src: 'fp', stat: '', tier: 'Low', plat: 'pick6', pl: 'Pick6', line: 65.5, d: 7.9, thin: 1, w: 73, ev: 39, assumed: 1, ex: 0, noimg: 1, reason: '(avg <b class="bpr-key">22.3</b>) — Thin history (1 fight): average from one loss' },
  { n: 'Josiah Harrell', vs: 'Elves Brener', src: 'fp', stat: '', tier: 'Low', plat: 'pick6', pl: 'Pick6', line: 61.5, d: 1.5, thin: 1, w: 59, ev: 13, assumed: 1, ex: 1, reason: '(avg <b class="bpr-key">2.8</b>) — Thin history (1 fight): average from one loss' },
  { n: 'Robert Bryczek', vs: 'Rodolfo Vieira', src: 'ss', stat: 'SS', tier: 'Low', plat: 'underdog', pl: 'Underdog', line: 28.5, d: 4.4, vin: '↑ 26.5→28.5', w: 55, ev: 10, ex: 2, reason: '(proj <b class="bpr-key">24.1</b>) — Duration-adjusted: market expects a finish' },
  { n: 'Brady Hiestand', vs: 'Rinya Nakamura', src: 'ss', stat: 'SS', tier: 'Low', plat: 'draftkings_sportsbook', pl: 'DK', line: 21.5, d: 5.3, price: '@ -140', w: 52, ev: -3, ex: 3, reason: '(proj <b class="bpr-key">16.3</b>) — Duration-adjusted: market expects grappling' },
  { n: 'Vanessa Demopoulos', vs: 'Yazmin Jauregui', src: 'td', stat: 'TD', tier: 'Low', plat: 'pick6', pl: 'Pick6', line: 0.5, d: 0.4, check: 1, w: 63, ev: 20, ex: 2, reason: '(proj <b class="bpr-key">0.1</b>) — Proj TDs (0.1 — avg 0.3 last three)' },
];

const extraPool = [
  '<span class="bp-flag bp-flag-inv" title="x">⇅ 72% CUT</span>',
  '<span class="bp-samefight" title="x">↔ corr</span>',
  '<span class="bp-lineshop" title="x">🛒 +2.0</span>',
  '<span class="bp-flag bp-flag-news" title="x">⚠ NEWS</span>',
];
const factorsHtml = '<div class="bp-factors"><span class="bp-factor bp-factor-sup">✓ Volume</span><span class="bp-factor bp-factor-sup">✓ Opponent</span><span class="bp-factor bp-factor-opp">✗ Duration</span></div>';

// ALL_ONLY=1: every pick placeable on UD only, as on the 09-29 card; renders
// what the 488 builder does then (BOARD note, grid class, row chips kept).
if (process.env.ALL_ONLY) [...O, ...U].forEach(r => { r.only = 'UD'; });
const SHORT = { Pick6: 'P6', Underdog: 'UD', Betr: 'BTR', DK: 'DK' };
[...O, ...U].forEach(r => { r.pl = SHORT[r.pl]; });
function row(r, i, type) {
  const typeClass = type;
  const evClass = r.ev >= 10 ? ' ev-hot' : r.ev > 0 ? ' ev-pos' : r.ev < 0 ? ' bp-weak' : '';
  const t = r.tier.toLowerCase();
  const top = r.top ? ` <span class="bp-top-pick qualified" title="x">★<span class="bp-tp-txt"> TOP PICK</span><i class="bp-tp-warn">⚠1</i></span>` : '';
  const extras = extraPool.slice(0, r.ex);
  const extraHtml = extras.length ? `<span class="bp-badge-extra">${extras.join('')}</span><span class="bp-badge-more" title="x">⋯${extras.length}</span>` : '';
  const vs = ` <span class="bp-vs">vs ${r.vs}${/Rosas|Barcelos/.test(r.n) ? ' <b class="bp-main">MAIN</b>' : ''}</span>`;
  const line = String(r.line);
  const m = line.match(/^(-?\d+)(\.\d+m?)$/);
  const readout = m ? `${m[1]}<small class="bp-dec">${m[2]}</small>` : line;
  const ratio = Math.abs(r.d) / parseFloat(line);
  const edge = `<span class="bp-edge ${r.d > 0 ? 'pos' : r.d < 0 ? 'neg' : 'flat'}" style="--dm:${Math.min(1, ratio / 0.35).toFixed(2)}" title="x">Δ <b>${r.d > 0 ? '+' : ''}${r.d.toFixed(1)}</b></span>`;
  const check = r.check ? '<span class="bp-edge-suspect" title="x">⚠ CHECK LINE</span>' : '';
  const thin = r.thin ? '<span class="bp-thin" title="x">⌀ n=1</span>' : '';
  const vin = r.vin ? `<span class="bp-vintage pos" title="x">${r.vin}</span>` : '';
  const price = r.assumed ? '<span class="bp-price assumed" title="x">≈ -110</span>' : r.price ? `<span class="bp-price real" title="x">${r.price}</span>` : '';
  const only = r.only ? `<span class="bp-onlybook" title="x">⚑ ${r.only} ONLY</span>` : '';
  const proj = r.proj ? `<div class="bp-proj-split" title="x">⚠ PROJ SAYS ${type === 'over' ? 'UNDER' : 'OVER'} <b>${Math.abs(r.d).toFixed(1)}</b></div>` : '';
  const neg = r.ev < 0;
  const assumed = r.assumed ? ' bp-assumed' : '';
  const recal = Math.abs(r.w - 60) >= 2 ? '<i class="bp-recal" title="x">&#8635;</i>' : '';
  return `<div class="best-pick-row tier-${t} ${typeClass}${evClass}" data-jump="${r.n}" data-fightkey="${[r.n, r.vs].sort().join('|').toLowerCase()}" title="Open fighter card">
        <span class="bp-fx" aria-hidden="true"></span>
        <div class="best-pick-rank">#${i + 1}</div>
        <div class="bp-avatar"><span class="bp-avatar-flag">🥊</span><img class="bp-avatar-img" data-name="${r.n}" alt="" /></div>
        <div class="bp-main"><div class="best-pick-name"><span class="bp-name-txt">${r.n}</span>${top}${vs}${extraHtml}</div><div class="best-pick-reason" title="x">${r.reason}</div>${factorsHtml}</div>
        <div class="best-pick-meta">
          <span class="best-pick-type ${typeClass} bpt-${r.src}" title="${type.toUpperCase()} · ${r.stat || 'FP'}"><span class="bpt-dir">${type.toUpperCase()}<b class="bpt-sep"> · </b></span><i class="bpt-stat">${r.stat || 'FP'}</i></span>
          <span class="best-pick-tier ${t}" title="x">${r.tier}</span>
          <span class="best-pick-platform plat-${r.plat}" title="x">${r.pl}</span>${edge}${check}${thin}${vin}${price}${only}
        </div>
        <div class="best-pick-line-wrap">
          <div class="bp-hero-stats${i === 0 ? '' : ' bp-row-stats'}">
            <div class="best-pick-line">${readout}</div>
            <div class="bp-hero-side">
              <div class="bp-hs" title="x"><span class="bp-hs-label">WIN</span><b class="bp-hs-val" style="--p:${r.w}">${r.w}<small class="bp-unit">%</small></b></div>
              <div class="bp-hs${neg ? ' bp-hs-neg' : ''}" title="x"><span class="bp-hs-label">EV${recal}</span><b class="bp-hs-val ${r.ev > 0 ? 'pos' : 'neg'}${assumed}">${r.assumed ? '~' : ''}${r.ev > 0 ? '+' : ''}${r.ev}<small class="bp-unit">%</small></b></div>
            </div>
          </div>
          <div class="best-pick-conf ${t}" title="x"><i style="width:${r.w}%"></i></div>
          ${proj}
        </div>
        <button class="bp-slate-toggle" data-slate-key="k" title="Add to My Slate">+</button><button class="bp-copy" data-clip="c" title="Copy">⧉</button>
      </div>`;
}

function section(list, type) {
  const counts = { High: 0, Med: 0, Low: 0 };
  list.forEach(r => counts[r.tier]++);
  const avg = Math.round(list.reduce((s, r) => s + r.w, 0) / list.length);
  const tc = Math.max(...list.map(r => (r.stat || 'FP').length));
  const pc = Math.max(...list.map(r => r.pl.length));
  const pos = list.filter(r => r.ev > 0).length, neg = list.filter(r => r.ev < 0).length;
  const stats = `<span class="bph-stats">${['High', 'Med', 'Low'].filter(k => counts[k]).map(k => `<span class="bps-tally bps-${k.toLowerCase()}">${counts[k]} ${k.toUpperCase()}</span>`).join('')}<span class="bph-avg">avg ${avg}%</span><span class="bph-move pos">⇅ ${type === 'over' ? '0↑/2↓' : '1↑/2↓'} <i>of ${type === 'over' ? 2 : 3}</i></span><span class="bph-avgd">avg Δ +${type === 'over' ? '0.5' : '8.5'}</span><span class="bph-ev-split"><b class="bps-evpos">${pos} +EV</b> · <b class="bps-evneg">${neg} −EV</b></span></span>`;
  let arch = type === 'over'
    ? '<div class="bph-archive"><span class="bph-arch down">▼ SS OVER · PICK6 33% <i>n=15</i></span><span class="bph-arch down">▼ TD OVER · DRAFTKINGS_SPORTSBOOK 33% <i>n=6</i></span><span class="bph-arch up thin">▲ TD OVER · PICK6 100% <i>n=3</i></span><span class="bph-arch down">▼ Fantasy OVER · PICK6 14% <i>n=14</i></span></div>'
    : '<div class="bph-archive"><span class="bph-arch up">▲ Fantasy UNDER · PICK6 86% <i>n=14</i></span><span class="bph-arch down thin">▼ TD UNDER · PICK6 0% <i>n=3</i></span></div>';
  // ARCH_UNDER=none reproduces the pre-488 builder on a column with no archive
  // notes (row #1 lands at nth-child(2)); ARCH_UNDER=empty is the 488 builder.
  if (type === 'under' && process.env.ARCH_UNDER === 'none') arch = '';
  if (type === 'under' && process.env.ARCH_UNDER === 'empty') arch = '<div class="bph-archive bph-archive-empty" aria-hidden="true"></div>';
  arch = arch.replace('DRAFTKINGS_SPORTSBOOK', 'DK').replace(/PICK6/g, 'P6').replace(/Fantasy /g, 'FP ');
  const icon = type === 'over' ? '▲' : '▼';
  const title = type === 'over' ? 'Best Overs' : 'Best Unders';
  return `<div class="best-picks-section ${type}" style="--bpt-ch:${tc};--bpp-ch:${pc}"><div class="best-picks-header"><span class="best-picks-title">${icon} ${title}</span>${stats}<span class="best-picks-count">${list.length} picks</span></div>${arch}${list.map((r, i) => row(r, i, type)).join('')}</div>`;
}

const controls = `<div class="bp-controls"><span class="bpc-group bpc-chrome"><button class="bpc-btn bpc-focus" data-bp-focus="1">⚠ FOCUS</button><button class="bpc-btn bpc-compact on" data-bp-compact="1">⊟ COMPACT</button></span></div>`;
const verdict = `<div class="bp-verdict bpv-strong"><span class="bpv-label">BOARD</span><span class="bpv-picks">16 picks</span><span class="bpv-conf">avg conf <b>69%</b></span><span class="bpv-ev pos">avg EV <b>+18.4%</b></span>${process.env.ALL_ONLY ? '<span class="bpv-only" title="x">⚑ all UD only</span>' : ''}<span class="bpv-sep"></span><button class="bpv-flag" data-bp-flaggedonly="1">⚠ 4 need review</button><span class="bpv-neg">2 −EV</span><span class="bpv-inv">⇅ 1 inversion</span></div>`;
const nearMiss = `<div class="best-picks-section bp-nearmiss collapsed"><div class="best-picks-header bpnm-head"><span class="best-picks-title">Considered but cut</span><span class="best-picks-count">6</span><span class="bpnm-summary"><span class="bpnm-s">5 same-fight</span><span class="bpnm-s">1 below bar</span></span><span class="section-chevron">▼</span></div><div class="section-body"></div></div>`;
const tray = `<div class="bp-slate-tray"><div class="bps-head"><span class="bps-title">MY SLATE</span><span class="bps-count">19 legs</span></div></div>`;

module.exports = controls + verdict + `<div class="best-picks-grid${process.env.ALL_ONLY ? ' bp-only-all' : ''}">${section(O, 'over')}${section(U, 'under')}</div>` + nearMiss + tray;
