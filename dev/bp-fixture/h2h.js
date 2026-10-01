// ── Head-to-head modal fixture (dev-only) ────────────────────────────────────
// #h2hContent the way renderH2HModal builds it (src/analyzer.ts ~31080; common
// opps from spineCommonOppsHTML ~26158), Silva vs Wang from the 2026-10-01
// card. For shot.js:  FIXTURE=h2h VIEW=all node dev/bp-fixture/shot.js out.png [css] [w]
// `unhide` opens #h2hModal, `shoot` screenshots the modal box. Headshots stay
// hidden (the app loads them async). If the builder's markup changes, change this.
const edge = { a: 0, b: 0 }, secEdge = {}; let cur = '';
const row = (label, a, b, hb = true) => {
  const na = a == null ? null : parseFloat(a), nb = b == null ? null : parseFloat(b);
  let ca = '', cb = '', bar = '';
  if (na != null && nb != null) {
    if (na !== nb) { const aw = hb ? na > nb : na < nb; ca = aw ? 'h2h-win' : 'h2h-lose'; cb = aw ? 'h2h-lose' : 'h2h-win'; edge[aw ? 'a' : 'b']++; secEdge[cur][aw ? 'a' : 'b']++; }
    const A = Math.abs(na), B = Math.abs(nb), m = Math.max(A, B), n = Math.min(A, B);
    const wA = hb ? Math.round(A / m * 100) : Math.round(n / A * 100), wB = hb ? Math.round(B / m * 100) : Math.round(n / B * 100);
    if (m > 0) bar = `<tr class="h2h-bar-row"><td colspan="3"><div class="h2h-adv-track"><div class="h2h-adv-half a"><i style="width:${wA}%"></i></div><div class="h2h-adv-half b"><i style="width:${wB}%"></i></div></div></td></tr>`;
  }
  return `<tr><td class="${ca}">${a ?? '—'}</td><td class="h2h-label">${label}${hb ? '' : ' <i class="h2h-lo" title="Lower is better">↓</i>'}</td><td class="${cb}">${b ?? '—'}</td></tr>${bar}`;
};
const sec = (t) => { cur = t; secEdge[t] = { a: 0, b: 0 }; return `<tr><td colspan="3" class="h2h-section-head"><span class="h2h-sec-label"><b>${t}</b></span>%%SEC:${t}%%</td></tr>`; };
const plain = (label, a, b) => `<tr><td>${a}</td><td class="h2h-label">${label}</td><td>${b}</td></tr>`;
const lean = (d, c) => d === 'over' ? `<span class="h2h-lean over">▲ OVER ${c}%</span>` : d === 'under' ? `<span class="h2h-lean under">▼ UNDER ${c}%</span>` : '<span class="h2h-lean none">—</span>';
const cmn = (n, a, b, yr) => `
      <div class="spine-cmn-row">
        <div class="spine-cmn-name">${n} <i class="spine-cmn-yr" title="x">'${yr}</i></div>
        <div class="spine-cmn-stats">
          <span class="spine-cmn-stat" style="color:#5ee5e0" title="x">${a[0]}·${a[1]}·<b class="cmn-res cmn-res-${a[2] === 'W' ? 'w' : 'l'}">${a[2]}/${a[3]}</b></span>
          <span class="spine-cmn-sep">·</span>
          <span class="spine-cmn-stat" style="color:#ffd24a" title="x">${b[0]}·${b[1]}·<b class="cmn-res cmn-res-${b[2] === 'W' ? 'w' : 'l'}">${b[2]}/${b[3]}</b></span>
        </div>
      </div>`;
const raw = `
    <div class="h2h-fighters">
      <div class="h2h-fighter-col h2h-side-a">
        <div class="h2h-img-wrap"><img id="h2hImgA" class="h2h-img" src="" alt="Natalia Silva" /></div>
        <div class="h2h-fighter-name">Natalia Silva</div>
        <div class="h2h-fighter-record">20-5-1</div>
      </div>
      <div class="h2h-vs">VS</div>
      <div class="h2h-fighter-col h2h-side-b">
        <div class="h2h-img-wrap"><img id="h2hImgB" class="h2h-img" src="" alt="Wang Cong" /></div>
        <div class="h2h-fighter-name">Wang Cong</div>
        <div class="h2h-fighter-record">10-1-0</div>
      </div>
    </div>
    <div class="h2h-prob-strip">
        <span class="h2h-prob-val a">71%</span>
        <div class="h2h-prob-track"><i class="a" style="width:71%"></i><i class="b" style="width:29%"></i></div>
        <span class="h2h-prob-val b">29%</span>
      </div>
      <div class="h2h-prob-label">WIN PROBABILITY · DK implied, vig removed</div>
    <div class="h2h-prob-strip h2h-handle-strip">
        <span class="h2h-prob-val a">64%</span>
        <div class="h2h-prob-track h2h-handle-track"><i class="a" style="width:64%"></i><i class="b" style="width:36%"></i></div>
        <span class="h2h-prob-val b">36%</span>
      </div>
      <div class="h2h-prob-label">% OF BETS PLACED · DK public money</div>
    %%EDGE%%
    <div class="h2h-common">
    <div class="spine-section">
      <div class="spine-section-head">COMMON OPPS <span class="spine-cmn-count">3</span></div>
      <div class="spine-cmn-key">SS · FP · result</div>
      ${cmn('Jennifer Maia', [88, 72, 'W', 'DEC'], [61, 58, 'W', 'DEC'], 25)}
      ${cmn('Viviane Araujo', [74, 66, 'W', 'DEC'], [40, 31, 'L', 'DEC'], 24)}
      ${cmn('Nasrat Haqparast', [76, 70, 'L', 'DEC'], [188, 120, 'W', 'DEC'], 22)}
    </div></div>
    <table class="h2h-table">
      <thead><tr><th class="h2h-side-a">Silva</th><th></th><th class="h2h-side-b">Wang</th></tr></thead>
      <tbody>
        ${plain('STYLE', 'striker', 'grappler')}
        <tr><td id="h2hCountryA">Brazil</td><td class="h2h-label">COUNTRY</td><td id="h2hCountryB">China</td></tr>
        ${sec('LINES')}
        ${plain('FP LINE', 84.5, 70.5)}${plain('SS LINE', 76.5, 98.5)}${plain('TD LINE', 0.5, '—')}<tr><td class="h2h-fav">-265</td><td class="h2h-label">MONEYLINE</td><td>+215</td></tr>
        ${sec('PROJECTIONS')}
        ${row('AVG FP (W)', '82.4', '71.0')}${row('FP FLOOR', '48.0', '39.5')}${row('FP CEILING', '118.0', '104.0')}${row('FP STD DEV', 21.4, 24.9, false)}${row('CONSISTENCY', '72%', '61%')}${row('FINISH RATE', '35%', '50%')}
        ${sec('STRIKING')}
        ${row('AVG SIG STR', '74.2', '71.8')}${row('SLpM', '5.21', '6.02')}${row('STR ACC %', '55%', '49%')}${row('STR DEF %', '61%', '58%')}
        ${sec('GRAPPLING')}
        ${row('TD AVG/15', '0.84', '1.92')}${row('TD ACC %', '38%', '44%')}${row('TD DEF %', '78%', '70%')}
        ${sec('LEANS')}
        <tr><td>${lean('under', 62)}</td><td class="h2h-label">FP LEAN</td><td>${lean('over', 58)}</td></tr>
        <tr><td>${lean('under', 55)}</td><td class="h2h-label">SS LEAN</td><td>${lean('none')}</td></tr>
        <tr><td>${lean('none')}</td><td class="h2h-label">TD LEAN</td><td>${lean('over', 64)}</td></tr>
      </tbody>
    </table>`;
const t = edge.a + edge.b, pa = Math.round(edge.a / t * 100);
const html = raw.replace('%%EDGE%%', `<div class="h2h-prob-strip h2h-edge-strip" title="x">
      <span class="h2h-prob-val h2h-edge-n a${edge.a > edge.b ? ' lead' : ''}">${edge.a}</span>
      <div class="h2h-prob-track h2h-edge-track"><i class="a" style="width:${pa}%"></i><i class="b" style="width:${100 - pa}%"></i></div>
      <span class="h2h-prob-val h2h-edge-n b${edge.b > edge.a ? ' lead' : ''}">${edge.b}</span>
    </div>
    <div class="h2h-prob-label">STAT EDGES · rows won of ${t}</div>`).replace(/%%SEC:([A-Z]+)%%/g, (_m, k) => { const e = secEdge[k]; return e.a + e.b ? `<span class="h2h-sec-edge" title="x"><i class="a">${e.a}</i>–<i class="b">${e.b}</i></span>` : ''; });
module.exports = { target: '#h2hContent', html, unhide: '#h2hModal', shoot: '.h2h-modal-box' };
