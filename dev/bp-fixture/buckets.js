// ── Season by Bucket fixture (dev-only) ─────────────────────────────────────
// The archive section GLOW-UP 504 adds (src/analyzer.ts, bucketsHtml before
// __lap('gradingDash')), with made-up season numbers. For shot.js:
//   FIXTURE=buckets VIEW=archive node dev/bp-fixture/shot.js out.png [css] [w]
const row = (l, h, n, money, mg, cls = '') => {
  const r = h / n;
  const tag = cls === ' best' ? '<em class="sbk-tag best">BEST</em>' : cls === ' worst' ? '<em class="sbk-tag worst">LEAK</em>' : '';
  return `<div class="sbk-row${n < 5 ? ' thin' : cls}" style="--mg:${Math.max(-1, Math.min(1, mg / 50)).toFixed(2)}" title="x"><span class="sbk-l">${l}${tag}</span><span class="sbk-n">${h}/${n}</span><span class="sbk-bar" style="--r:${r.toFixed(3)};--t:0.540"><i></i></span><span class="sbk-pct ${r >= 0.55 ? 'pos' : r < 0.45 ? 'neg' : ''}">${Math.round(r * 100)}%</span><span class="sbk-m ${money == null ? 'none' : money >= 0 ? 'pos' : 'neg'}">${money == null ? '—' : (money >= 0 ? '+$' : '−$') + Math.abs(money)}</span><span class="sbk-mg ${mg >= 0 ? 'pos' : 'neg'}">${mg >= 0 ? '+' : ''}${mg}%</span></div>`;
};
let ci = 0;
const card = (id, t, note, rows) => `<div class="sbk-card" data-dim="${id}"><div class="sbk-head"><i class="sbk-idx">0${++ci}</i><b>${t}</b><small>${note}</small></div><div class="sbk-cols"><span>bucket</span><span>hit</span><span></span><span>rate</span><span>net $</span><span>vs line</span></div>${rows.join('')}</div>`;
const html = `<div class="best-picks-section" data-section-id="season-buckets"><div class="best-picks-header"><span class="best-picks-title">Season by Bucket</span><span class="best-picks-count"><span style="font-size:10px;color:var(--text-muted)">212 settled placed legs · stat · side · book · confidence · timing · CLV</span></span><span class="section-chevron">▼</span></div><div class="section-body">
<div class="sbk-hero">
      <div class="sbk-ring" style="--p:0.589" title="x"><b>59<small>%</small></b><span>season</span></div>
      <div class="sbk-kpi"><b>206<small>/350</small></b><span>legs hit</span></div>
      <div class="sbk-kpi"><b>9</b><span>settled cards</span></div>
      <div class="sbk-kpi pos" title="x"><b>+$1,225</b><span>net · 41 staked</span></div>
      <div class="sbk-call best" title="x"><span>strongest</span><b>KD</b><em>stat · 11/16 · 69%</em></div>
      <div class="sbk-call worst" title="x"><span>weakest</span><b>MED 58–71%</b><em>board confidence · 6/16 · 38%</em></div>
    </div><div class="sbk-sum">114/212 legs hit across 9 settled cards · <b>54%</b>. The tick on each bar is that season rate; green / red rows are the best and worst bucket with 5+ legs, faded rows have fewer than 5.</div><div class="sbk-grid">
${card('stat', 'STAT', 'the stat you bet', [row('SS', 61, 104, 85, 6, ' best'), row('FP', 38, 77, -120, -3, ' worst'), row('TD', 9, 18, 15, 2), row('FT', 5, 9, null, 11), row('R1 SS', 1, 4, null, -8)])}
${card('side', 'SIDE', 'over or under', [row('▲ OVER', 79, 141, 60, 3, ' best'), row('▼ UNDER', 35, 71, -80, -2, ' worst')])}
${card('book', 'BOOK', 'where you placed it', [row('Pick6', 44, 76, 40, 5, ' best'), row('Underdog', 51, 97, -65, -1, ' worst'), row('Betr', 12, 24, 10, 1), row('PrizePicks', 7, 15, null, 0)])}
${card('conf', 'BOARD CONFIDENCE', "the board's displayed confidence on your side when it was snapshotted", [row('MED 58–71%', 30, 49, 35, 7, ' best'), row('LOW <58%', 52, 98, -10, 1), row('against the board', 13, 33, -40, -6, ' worst'), row('board had no lean', 19, 32, null, 2)])}
${card('timing', 'WHEN PLACED', 'how long before the card', [row('day-of', 40, 70, 30, 4), row('2d early', 51, 96, -20, 1), row('5d early', 23, 46, -10, -2)])}
${card('clv', 'CLOSING LINE', 'did the number move your way after you placed', [row('beat the close', 48, 77, 70, 8, ' best'), row('lost to the close', 22, 52, -90, -7, ' worst'), row('no move / no close', 44, 83, null, 1)])}
</div></div></div>`;
module.exports = { target: '#cardContainer', html };
