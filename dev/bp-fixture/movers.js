// ── Line Movers + My Positions fixture (dev-only) ────────────────────────────
// #lineMovementSummary and #myPositions the way renderLineMovementSummary
// (src/analyzer.ts ~34784 header, ~34830 row) and renderMyPositions (~34172,
// header ~34334, row ~34492) build them, from the 2026-10-01 board. For shot.js:
//   FIXTURE=movers VIEW=all node dev/bp-fixture/shot.js out.png [css] [w]
// Exported as an array of { target, html } — shot.js fills each and writes
// out-0.png / out-1.png. If the builders' markup changes, change this.
const spark = (vals, up) => {
  const w = 90, h = 18, pad = 2, min = Math.min(...vals), max = Math.max(...vals), r = max - min || 1;
  const pts = vals.map((v, i) => [pad + (i / (vals.length - 1)) * (w - pad * 2), pad + (1 - (v - min) / r) * (h - pad * 2)]);
  const s = up ? '#5ee589' : '#ff5a73';
  return `<span class="movement-summary-spark" title="x"><svg class="line-sparkline" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}" stroke="${s}" stroke-width="1.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts[0][0].toFixed(1)}" cy="${pts[0][1].toFixed(1)}" r="1.8" fill="#6c7080"/><circle cx="${pts.at(-1)[0].toFixed(1)}" cy="${pts.at(-1)[1].toFixed(1)}" r="1.8" fill="${s}"/></svg></span>`;
};
const chip = (cls, label, value) => `<span class="mvs-stat ${cls}" title="x"><b>${value}</b> ${label}</span>`;
const mrow = (o) => {
  const cls = o.d > 0 ? 'rise' : 'drop';
  return `<div class="movement-summary-row ${cls}${o.held ? ' is-held' : ''}" data-jump="${o.n}" title="Open fighter card">
      <span class="movement-summary-fighter">${o.n}</span>
      <span class="movement-summary-stat mvs-${o.s.toLowerCase().replace(' ', '')}">${o.s}</span>
      <span class="movement-summary-line">${o.b} ${o.o}→${o.c}</span>
      <span class="movement-summary-delta ${cls}">${o.d > 0 ? '▲' : '▼'}${Math.abs(o.d)}</span>
      ${o.sp ? spark(o.sp, o.d > 0) : ''}${o.age ? `<span class="mvs-age${o.fresh ? ' fresh' : ''}" title="x">${o.age}</span>` : ''}${o.lead === 'solo' ? '<span class="mvs-lead solo" title="x">SOLO</span>' : o.lead ? `<span class="mvs-lead" title="x">LED <b class="lead-${o.lead[0].toLowerCase()}">${o.lead[0]}</b>${o.lead.slice(1).map(x => ` <i>${x}</i>`).join('')}</span>` : ''}
      <span class="movement-summary-platforms">${o.p.map(p => `<span class="mvp-chip mvp-${p.toLowerCase()}" title="x">${p}</span>`).join('')}</span>
      <span class="mvs-tags">${o.held ? `<span class="mvs-held ${o.held}" title="x">HELD ▲</span>` : ''}${o.price ? `<span class="mvs-price mvs-price-${o.price}" title="x">${o.price === 'better' ? '↑ BETTER' : '↓ WORSE'}</span>` : ''}${o.shop ? `<span class="mvs-shop" title="x">BEST <b>${o.shop}</b></span>` : ''}${o.steam ? '<span class="movement-summary-steam">STEAM</span>' : ''}${o.rlm ? `<span class="rlm-tag rlm-${o.rlm}" title="x">RLM ${o.rlm.toUpperCase()}</span>` : ''}</span><button class="mvs-slate-btn" data-slate-key="x" title="x">+</button>
    </div>`;
};
const rise = [
  { n: 'Jacobe Smith', s: 'FP', b: 'UD', o: 88.99, c: 95.99, d: 7, sp: [88.99, 90.5, 93, 95.99], age: '3h', lead: ['UD', 'P6 +2h', 'PP +3h'], p: ['UD', 'P6', 'PP'], held: 'good', steam: 1 },
  { n: 'Anthony Wint', s: 'FP', b: 'UD', o: 86.99, c: 91.99, d: 5, sp: [86.99, 88, 91.99], age: '5h', lead: 'solo', p: ['UD'], held: 'good', price: 'worse' },
  { n: 'Natalia Silva', s: 'SS', b: 'P6', o: 72.5, c: 76.5, d: 4, sp: [72.5, 74.5, 76.5], age: '42m', fresh: 1, lead: ['P6', 'UD ='], p: ['P6', 'UD'], steam: 1, price: 'better', shop: 'PP 74.5' },
  { n: 'Esteban Ribovics', s: 'FP', b: 'UD', o: 83.99, c: 85.99, d: 2, sp: [83.99, 85.99], age: '1d', lead: 'solo', p: ['UD'], held: 'good' },
  { n: 'Rafael Dos Anjos', s: 'TD', b: 'PP', o: 1.5, c: 2.5, d: 1, sp: [1.5, 2.5], age: '7h', lead: 'solo', p: ['PP'], rlm: 'under' },
];
const drop = [
  { n: 'Wang Cong', s: 'SS', b: 'P6', o: 68.5, c: 61.5, d: -7, sp: [68.5, 66, 63, 61.5], age: '2h', lead: ['P6', 'UD +1h', 'BT +2h'], p: ['P6', 'UD', 'BT'], steam: 1, price: 'better' },
  { n: 'King Green', s: 'FP', b: 'UD', o: 74.99, c: 70.99, d: -4, sp: [74.99, 72, 70.99], age: '9h', lead: 'solo', p: ['UD'], rlm: 'over' },
  { n: 'Alexander Hernandez', s: 'FT', b: 'PP', o: 7.5, c: 6.5, d: -1, sp: [7.5, 6.5], age: '1d', lead: 'solo', p: ['PP'], held: 'bad', price: 'worse' },
];
const movers = `<div class="mvs-cmd">
    <div class="mvs-cmd-stats">
      ${chip('', 'movers', 24)}${chip('mvs-c-rise', '▲', 15)}${chip('mvs-c-drop', '▼', 9)}${chip('mvs-c-steam', 'steam', 3)}${chip('mvs-c-rlm', 'RLM', 2)}${chip('mvs-c-better', 'better', 4)}${chip('mvs-c-worse', 'worse', 3)}${chip('mvs-c-held bad', 'held · 1 against', 6)}${chip('mvs-c-shop', 'shop', 1)}${chip('mvs-c-fresh', 'fresh', 2)}
      <span class="mvs-stat mvs-c-lead" title="x"><b>LEADS</b> <u class="lead-ud">UD 5</u> <u class="lead-p6">P6 3</u> <u class="lead-pp">PP 1</u></span>
      <span class="mvs-top" title="x">TOP <b>Jacobe Smith</b> FP ▲7</span>
    </div>
    <div class="mvs-filters">${['ALL', 'STEAM', 'RLM', 'MY LEANS', 'HELD', '↑ BETTER', '↓ WORSE'].map((l, i) => `<button class="mvs-filter${i ? '' : ' on'}" title="x">${l}</button>`).join('')}
      <span class="mvs-sort" title="x"><button class="mvs-filter mvs-sort-btn on" title="x">SIZE</button><button class="mvs-filter mvs-sort-btn" title="x">RECENT</button></span>
    </div>
  </div>`
  + `<div class="movement-summary-section-header rise">LINE UP <span class="movement-summary-section-count">${rise.length}</span></div>` + rise.map(mrow).join('')
  + `<div class="movement-summary-section-header drop">LINE DOWN <span class="movement-summary-section-count">${drop.length}</span></div>` + drop.map(mrow).join('')
  + '<button class="mvs-more" data-movers-toggle="1">▼ SHOW ALL 24</button>';

const held = (b, l, mv, n) => `<span class="mp-held" title="x">${b} ${l}${n ? `<u>×${n}</u>` : ''}${mv === '=' ? '<i class="mp-move flat" title="x">=</i>' : `<i class="mp-move ${mv[0] === 'g' ? 'good' : 'bad'}" title="x">${mv.slice(1)}</i>`}</span>`;
const prow = (o) => `<div class="mp-row${o.mid ? ' has-middle' : ''}${o.against ? ' against' : ''}${o.model ? ` model-${o.model}` : ''}" data-jump="${o.n}">
      <span class="mp-name">${o.n}</span>
      <span class="mp-bet"><b class="mp-dir ${o.dir}">${o.dir === 'over' ? '▲' : '▼'} ${o.dir.toUpperCase()}</b><i class="mp-stat src-${o.s.toLowerCase()}">${o.s}</i></span>
      <span class="mp-heldset">${o.h.join('')}</span>
      ${o.model ? `<span class="mp-model ${o.model}" title="x">MODEL ${o.model === 'with' ? '✓' : o.model === 'vintage' ? '~' : '✗'}</span>` : ''}
      ${o.mid ? `<span class="mp-middle${o.wide ? ' wide' : ''}" title="x">MIDDLE +${o.mid[0]} <b>${o.mid[1]}</b> ${o.mid[2]}</span>` : o.hedge ? `<span class="mp-hedge" title="x">HEDGE ${o.hedge}</span>` : o.off ? '<span class="mp-none" title="x">off board</span>' : ''}${o.mid || o.hedge ? '<button class="mp-slate-btn" data-mp-slate="x" title="x">+</button><button class="mp-payoff-btn" data-mp-payoff="x" title="x">⌗</button>' : ''}
    </div>`;
const pos = [
  { n: 'Natalia Silva', dir: 'over', s: 'SS', h: [held('P6', '51.5', 'g▲6')], model: 'with', mid: [6, 'UNDER 57.5', 'P6'], wide: 1 },
  { n: 'Jacobe Smith', dir: 'over', s: 'FP', h: [held('UD', '88.99', 'g▲7', 2), held('PP', '89.5', 'g▲5')], model: 'with', mid: [7, 'UNDER 95.99', 'UD'] },
  { n: 'Anthony Wint', dir: 'over', s: 'FP', h: [held('UD', '86.99', 'g▲5')], model: 'with', mid: [5, 'UNDER 91.99', 'UD'] },
  { n: 'Wang Cong', dir: 'under', s: 'SS', h: [held('P6', '66.5', 'g▼5'), held('UD', '67.5', 'g▼4')], model: 'with', mid: [4, 'OVER 62.5', 'UD'] },
  { n: 'Esteban Ribovics', dir: 'over', s: 'FP', h: [held('UD', '83.99', 'g▲2')], model: 'with', mid: [2, 'UNDER 85.99', 'UD'] },
  { n: 'Alexander Hernandez', dir: 'over', s: 'FT', h: [held('PP', '7.5', 'b▼1')], against: 1, model: 'against', hedge: 'UD' },
  { n: 'Mick Parkin', dir: 'under', s: 'TD', h: [held('UD', '1.5', '=')], model: 'vintage', off: 1 },
  { n: 'King Green', dir: 'under', s: 'FP', h: [held('UD', '74.99', '='), held('P6', '75.5', '=')], model: 'with', hedge: 'UD' },
  { n: 'Lucas Armand', dir: 'over', s: 'SS', h: [held('P6', '44.5', '=')] },
];
const positions = `<div class="mvs-cmd mp-cmd">
    <div class="mvs-cmd-stats">
      ${chip('', 'positions', 21)}${chip('mp-c-middle', 'middles', 10)}${chip('mp-c-wide', 'wide', 1)}${chip('mp-c-for', 'for', 10)}${chip('mp-c-against', 'against', 1)}${chip('mp-c-flat', 'unmoved', 10)}${chip('mp-c-model', 'model <i class="w">10</i> with · <i class="a">1</i> against · <i class="v">1</i> vintage', '')}
    </div>
    <div class="mvs-filters">${['ALL', 'MIDDLES', 'WIDE', '↑ FOR', '↓ AGAINST', 'MODEL ✗'].map((l, i) => `<button class="mvs-filter${i ? '' : ' on'}" title="x">${l}</button>`).join('')}</div>
  </div>` + pos.map((o, i) => {
    const g = (x) => x.mid ? 0 : x.against ? 1 : 2;
    const n = [0, 0, 0]; pos.forEach(x => n[g(x)]++);
    const head = i === 0 || g(pos[i - 1]) !== g(o) ? `<div class="movement-summary-section-header mp-sec mp-sec-${g(o)}">${['MIDDLES OPEN', 'MOVED AGAINST', 'HOLDING'][g(o)]} <span class="movement-summary-section-count">${n[g(o)]}</span></div>` : '';
    return head + prow(o);
  }).join('');

const shell = (id, title, mini, time, bodyId, body, extra = '') => ({
  target: `#${id}`,
  html: `<div class="movement-summary-header" id="${id === 'myPositions' ? 'myPositionsHeader' : 'movementSummaryHeader'}">
    <span class="movement-summary-title">${title}</span>
    <span class="movement-summary-mini">${mini}</span>${time ? `<span class="movement-summary-time">${time}</span>` : ''}
    <span class="movement-summary-toggle">▼</span>
  </div>
  <div class="movement-summary-body${extra}" id="${bodyId}">${body}</div>`,
});
module.exports = [
  shell('lineMovementSummary', 'LINE MOVERS', '24 movers · ▲15 ▼9 · 3 steam', 'updated 4m ago', 'movementSummaryBody', movers),
  shell('myPositions', 'MY POSITIONS', '21 positions · 10 middles open (1 wide) · 1 moved against · model against 1', '', 'myPositionsBody', positions, ' mp-body'),
];
