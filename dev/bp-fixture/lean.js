// ── Lean Over fixture (dev-only) ────────────────────────────────────────────
// lean-raw.html is the live Lean Over board copied from the user's analyzer on
// 2026-10-01 (5 of 12 rows, trimmed of titles/images): the markup
// _renderFightersImpl builds in the lean view (src/analyzer.ts ~27005) with
// buildLeanViewHeader (~25755). For shot.js:
//   FIXTURE=lean VIEW=over node dev/bp-fixture/shot.js out.png [css] [w]
// LEAN_RAW=1 renders it as captured; otherwise the GLOW-UP 502 render-time
// changes are applied here the way the TS now writes them. LEAN_SLIM=1 adds
// the SLIM ROWS container class.
const fs = require('fs');
let html = fs.readFileSync(require('path').join(__dirname, 'lean-raw.html'), 'utf8');
if (!process.env.LEAN_RAW) {
  html = html.replace(/<div style="height: 8px;"><\/div>/g, '');
  html = html.replace(/<span class="lch-tier (high|med|low)" title="([^"]*)">/g, (m, t, ti) => `<span class="lch-tier ${t}${t !== 'high' ? ' has' : ''}" data-lean-tier="${t}" title="${ti}">`)
    .replace('</span>\n      <span class="lch-top"', '</span>\n      <span class="lch-evn" title="x">+EV <b>5</b> of 12</span>\n      <span class="lch-top"');
  html = html.replace(/data-name="([^"]*)" data-conf/g, (m, n) => `data-lean-rank="${{ 'Deiveson Figueiredo': 1, 'Roman Kopylov': 2, 'Alexander Hernandez': 5, 'Payton Talbott': 6, 'Anthony Wint': 10 }[n]}" ${m}`);
  const tierOf = (c) => (c >= 72 ? 'high' : c >= 58 ? 'med' : 'low');
  const label = { high: 'HIGH', med: 'MED', low: 'LOW' }, band = { high: '≥72%', med: '58–71%', low: '<58%' };
  const counts = { high: 0, med: 4, low: 8 };
  let last = '';
  html = html.replace(/<div class="fighter-row ([^"]*)" (data-lean-rank="\d+" )data-name="([^"]*)" data-conf="(\d+)"/g, (m, cls, rk, name, conf) => {
    const t = tierOf(+conf);
    const div = t !== last ? `<div class="lean-tier-div lean-tier-${t}" id="leanTier-${t}"><span class="ltd-label">${label[t]}</span><span class="ltd-band">${band[t]}</span><span class="ltd-n">${counts[t]}</span></div>` : '';
    last = t;
    return `${div}<div class="fighter-row ${cls}" ${rk}data-name="${name}" data-conf="${conf}"`;
  });
  const pair = { 'Deiveson Figueiredo': 6, 'Payton Talbott': 1 };
  html = html.split('<div class="fighter-row ').map((chunk) => {
    const n = (/data-name="([^"]*)"/.exec(chunk) || [])[1];
    return pair[n] ? chunk.replace('<span class="lean-corr-flag" title="x">⚠ corr</span>', `<span class="lean-corr-flag" title="x" data-corr-with="${pair[n]}">⚠ corr #${pair[n]}</span>`) : chunk;
  }).join('<div class="fighter-row ');
  // the play's own line cell
  const pick = { 'Deiveson Figueiredo': /line-cell td src-ud is-priced/, 'Roman Kopylov': /line-cell ss src-betr best-line/, 'Alexander Hernandez': /line-cell fp src-ud held-cell held-over/, 'Payton Talbott': /line-cell fp src-ud"/, 'Anthony Wint': /line-cell fp src-ud held-cell held-over/ };
  html = html.split('<div class="fighter-row ').map((chunk) => {
    const n = (/data-name="([^"]*)"/.exec(chunk) || [])[1];
    if (!n || !pick[n]) return chunk;
    return chunk.replace(pick[n], (s) => s.replace('line-cell ', 'line-cell is-pick '));
  }).join('<div class="fighter-row ');
}
module.exports = { target: '#cardContainer', cls: `lean-triage${process.env.LEAN_SLIM ? ' lean-compact' : ''}`, html };
