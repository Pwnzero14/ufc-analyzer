// ── Parlay Lab fixture (dev-only) ────────────────────────────────────────────
// Parlay Lab markup the way renderParlayLab builds it (src/analyzer.ts: pool
// rows ~14570, paired off-board rows ~14745, synergy ~15300, suggestions
// ~15245, shell ~15350) from the 2026-09-30 board, for shot.js to inject:
//   FIXTURE=parlay VIEW=parlaylab node dev/bp-fixture/shot.js out.png [css] [w]
// OFF_OPEN=1 expands the off-board tier. If the builder's markup changes,
// change this.
const R = [
  ['Marvin Vettori', 'Naurdiev', 'over', 'ss', 41.5, 'pick6', 'P6', 'YOU 38/64', 60, 80, 56, 1],
  ['Alexander Hernandez', 'Anjos', 'under', 'ft', 12.5, 'underdog', 'UD', 'YOU 1/2', 58, 74, 57, 0],
  ['Natalia Silva', 'Cong', 'over', 'ft', 22.5, 'underdog', 'UD', 'YOU 3/4', 27, 70, 56, 0],
  ['Ismail Naurdiev', 'Vettori', 'over', 'ft', 12.5, 'underdog', 'UD', 'YOU 3/4', 33, 70, 56, 0],
  ['Ateba Gautier', 'Kopylov', 'over', 'ss', 30.5, 'pick6', 'P6', 'YOU 38/64', 24, 67, 52, 0],
  ['Esteban Ribovics', 'Green', 'over', 'ft', 7.5, 'underdog', 'UD', 'YOU 3/4', 22, 64, 55, 0],
  ['Court McGee', 'Nolan', 'over', 'ss', 21.5, 'pick6', 'P6', 'YOU 38/64', 14, 64, 52, 1],
  ['Khaos Williams', 'Soldic', 'under', 'ss', 32.5, 'underdog', 'UD', 'YOU 23/35', 0, 54, 50, 0],
  ['Roman Kopylov', 'Gautier', 'over', 'ko', 0.5, 'pick6', 'P6', '', -3, 30, 30, 0],
];
const OFF = [
  ['Marvin Vettori', 'Naurdiev', 'ss', [['UD', 'underdog', 41.5]], [['P6', 'pick6', 41.5], ['UD', 'underdog', 41.5]], [60, 80, 56], [-8, 20, 49]],
  ['Ateba Gautier', 'Kopylov', 'ss', [['UD', 'underdog', 30.5]], [['P6', 'pick6', 30.5], ['UD', 'underdog', 30.5]], [24, 67, 52], [-8, 33, 49]],
  ['King Green', 'Ribovics', 'ss', [['UD', 'underdog', 70.5], ['P6', 'pick6', 73.5]], [['P6', 'pick6', 73.5], ['UD', 'underdog', 70.5]], [-8, 50, 49], [2, 50, 49]],
  ['Payton Talbott', 'Figueiredo', 'ft', [['UD', 'underdog', 12.5]], [['UD', 'underdog', 12.5]], [2, 50, 50], [2, 50, 50]],
];
const esc = s => String(s).replace(/"/g, '&quot;');
const conf = (c, w) => `<span class="parlay-leg-conf" title="x">${c}%<i class="plc-bar"><b style="width:${Math.max(8, c)}%"></b></i><em class="plc-win">win ${w}%</em></span>`;
const you = t => t ? `<span class="bp-you good" title="x"><i class="plr-you-k">YOU </i>${t.replace('YOU ', '')}</span>` : '<span class="bp-you plr-empty"></span>';
const ev = e => `<span class="parlay-leg-ev ${e > 0 ? 'pos' : e < 0 ? 'neg' : ''}" title="x">${e > 0 ? '+' : ''}${e}%</span>`;
const cc = c => c >= 72 ? 'conf-high' : c >= 58 ? 'conf-med' : 'conf-low';
const avatar = n => `<span class="bp-avatar bp-avatar-sm"><span class="bp-avatar-flag">🥊</span><img class="bp-avatar-img" data-name="${n}" alt="" /></span>`;
const stat = s => s === 'ss_r1' ? 'R1 SS' : s.toUpperCase();

const poolRow = ([n, vs, dir, st, line, pk, pl, y, e, c, w, placed]) =>
  `<div class="parlay-leg-row ${cc(c)}" data-parlay-key="${esc(n + st + dir)}" data-fighter="${n}" data-stat="${st}" data-dir="${dir}">
      <span class="parlay-leg-check">☐</span>
      <span class="plr-id">${avatar(n)}<span class="parlay-leg-name" title="${n}">${n}</span>
        <span class="parlay-leg-vs" title="x">vs ${vs}</span>${placed ? '<span class="parlay-leg-placed" title="x">●</span>' : ''}
      </span>
      <span class="parlay-leg-dir ${dir}">${dir.toUpperCase()}</span>
      <span class="parlay-leg-stat src-${st}">${stat(st)}</span>
      <span class="plr-market"><span class="parlay-leg-line">${line}</span><span class="parlay-leg-plat plat-${pk}" title="x">${pl}</span></span>
      ${you(y)}
      ${ev(e)}<span class="parlay-leg-marg plr-empty"></span>
      ${conf(c, w)}
    </div>`;

const side = (books, dir, [e, c, w], y) => ({
  dirBtn: `<button type="button" class="parlay-leg-dir ${dir} plr-side" data-parlay-key="k" title="x">${dir.toUpperCase()}</button>`,
  rest: `<span class="plr-market"><span class="plg-books" title="x">${books.map(([l, pk, ln], i) => `<button type="button" class="plg-book plat-${pk}${i === 0 ? ' is-best' : ''}" data-parlay-key="k" title="x">${l} <b>${ln}</b></button>`).join('')}</span></span>`
    + you(y) + ev(e) + '<span class="parlay-leg-marg plr-empty"></span>' + conf(c, w),
});
const pairedRow = ([n, vs, st, ob, ub, os, us]) => {
  const o = side(ob, 'over', os, st === 'ft' ? 'YOU 3/4' : 'YOU 38/64');
  const u = side(ub, 'under', us, st === 'ft' ? 'YOU 1/2' : 'YOU 23/35');
  return `<div class="parlay-leg-row is-paired off-board ${cc(Math.max(os[1], us[1]))}" title="Off-board." data-fighter="${n}" data-stat="${st}">
      <span class="parlay-leg-check is-multi plr-span2" title="x">☐</span>
      <span class="plr-id plr-span2">${avatar(n)}<span class="parlay-leg-name" title="${n}">${n}</span>
        <span class="parlay-leg-vs" title="x">vs ${vs}</span>
      </span>
      ${o.dirBtn}
      <span class="parlay-leg-stat src-${st} plr-span2">${stat(st)}</span>
      ${o.rest}
      ${u.dirBtn}${u.rest}
    </div>`;
};

const open = !!process.env.OFF_OPEN;
const offBoard = `<div class="parlay-offboard">
      <button class="parlay-offboard-head${open ? ' open' : ''}" data-plq-offboard title="x">
        <span class="pob-caret">${open ? '▾' : '▸'}</span>
        OFF-BOARD PROPS <span class="parlay-count-pill">156</span>
        <span class="pob-props" title="x">84 props</span>
      </button>
      <div class="parlay-offboard-note" title="x">Fully parlayable — they sort low because the model is against them or silent on them. <b>Hover a row for why.</b>${open ? '' : ' Open to build off them.'}</div>
      ${open ? OFF.map(pairedRow).join('') : ''}
    </div>`;

const head = `<div class="plr-head" aria-hidden="true">
    <span></span><span>Fighter</span><span title="x">Side</span><span title="x">Stat</span><span title="x">Line · Book</span><span title="x">You</span><span title="x">EV</span><span title="x">Δ</span><span title="x">Conf · win</span>
  </div>`;
const controls = `<div class="plq-controls">
    <span class="plq-group"><span class="plq-label">SORT</span><button class="plq-btn on">CONF</button><button class="plq-btn">EV</button><button class="plq-btn">TIER</button></span>
    <span class="plq-group"><span class="plq-label">SHOW</span><button class="plq-chip on">ALL <i>180</i></button><button class="plq-chip">SS <i>104</i></button><button class="plq-chip">FT <i>24</i></button><button class="plq-chip">KO <i>26</i></button><button class="plq-chip">SUB <i>26</i></button></span>
    <span class="plq-group"><button class="plq-chip">OVER <i>116</i></button><button class="plq-chip">UNDER <i>64</i></button></span>
    <span class="plq-group"><button class="plq-chip plq-placed">● PLACED <i>13</i></button></span>
  </div>`;

const sugg = (i, grade, score, legs, chips, foot) => `<div class="parlay-suggest-card grade-${grade}" data-suggest-legs="x" title="x">
        <div class="parlay-suggest-label">#${i} — Score: ${score} (${grade} structure)<span class="psg-load">LOAD →</span></div>
        <div class="parlay-suggest-legs">${legs.map(([n, d, s, l]) => `${n} <span class="parlay-leg-dir ${d}" style="display:inline">${d.toUpperCase()}</span> ${s} ${l}`).join('<br>')}</div>
        <div class="parlay-suggest-meta">${chips}</div>
        <div class="parlay-suggest-score">${foot}</div>
      </div>`;
const suggest = `<div class="parlay-suggest-section">
      <div class="parlay-suggest-title">AI SUGGESTED PARLAYS</div>
      ${sugg(1, 'excellent', 71, [['Marvin Vettori', 'over', 'SS', 41.5], ['Ismail Naurdiev', 'over', 'FT', 12.5], ['Ismail Naurdiev', 'over', 'SS', 51.5]], '<span class="psg-comb">~32%</span><span class="psg-ev pos">PP Power 5x +59%</span>', 'Avg win: 55% · model conf 71% · 3 synergies')}
      ${sugg(2, 'excellent', 64, [['Marvin Vettori', 'over', 'SS', 41.5], ['Alexander Hernandez', 'under', 'FT', 12.5]], '<span class="psg-comb">~32%</span><span class="psg-ev">UD 3.15x +0%</span>', 'Avg win: 56% · model conf 77%')}
    </div>`;
const syn = (a, b, why, scope) => `<div class="synergy-pair-card" data-synergy-key1="a" data-synergy-key2="b">
        <div class="synergy-pair-legs">
          <span class="synergy-pair-leg"><span class="parlay-leg-name">${a[0]}</span> <span class="parlay-leg-dir ${a[1]}">${a[1].toUpperCase()}</span> <span class="parlay-leg-stat">${a[2]}</span> <span class="parlay-leg-line">${a[3]}</span></span>
          <span class="synergy-pair-plus">+</span>
          <span class="synergy-pair-leg"><span class="parlay-leg-name">${b[0]}</span> <span class="parlay-leg-dir ${b[1]}">${b[1].toUpperCase()}</span> <span class="parlay-leg-stat">${b[2]}</span> <span class="parlay-leg-line">${b[3]}</span></span>
          <span class="synergy-pair-scope ${scope === 'SAME FIGHTER' ? 'same-fighter' : 'same-fight'}" title="x">${scope}</span>
        </div>
        <div class="synergy-pair-reason">${why}</div>
        <div class="synergy-pair-meta"><span class="synergy-pair-impact">+12% health</span><span class="synergy-pair-conf">avg 75%</span><span class="synergy-pair-ev pos" title="x">PP Power 3x <b>+21%</b></span></div>
      </div>`;
const synergy = `<div class="synergy-pairs-section">
      <div class="synergy-pairs-title">SYNERGY PAIRS</div>
      <div class="synergy-pairs-subtitle">Correlated legs — if one hits, the other likely does too</div>
      ${syn(['Marvin Vettori', 'over', 'SS', 41.5], ['Ismail Naurdiev', 'over', 'FT', 12.5], 'Over FT + Marvin Vettori Over SS — longer fight = more counting stats', 'SAME FIGHT')}
      ${syn(['Ismail Naurdiev', 'over', 'FT', 12.5], ['Ismail Naurdiev', 'over', 'SS', 51.5], 'Ismail Naurdiev: Over FT + Over SS — longer fight = more stats', 'SAME FIGHTER')}
    </div>`;

// --plr-mk: the builder's rail floor (GLOW-UP 489) — max 2 books per side here.
module.exports = `<div class="parlay-lab no-delta" style="--plr-mk:112px">
    <div class="parlay-lab-header">
      <div>
        <div class="parlay-lab-title">PARLAY LAB</div>
        <div class="parlay-lab-subtitle">Build multi-leg parlays with correlation analysis · 24 ranked legs · 156 off-board</div>
      </div>
      <div class="plh-readout" aria-hidden="true"><span class="idle"><i>SLIP</i><b>standing by</b></span></div>
      <div class="parlay-selected-chip">0 legs selected</div>
    </div>
    <div class="parlay-lab-cols">
      <div class="parlay-pool">
        <div class="parlay-pool-head-sticky">
          <div class="parlay-pool-title">RANKED LEGS <span class="parlay-count-pill">24</span></div>
          ${controls}
          ${head}
        </div>
        ${R.map(poolRow).join('')}
        ${offBoard}
      </div>
      <div>
        <div class="parlay-builder">
          <div class="parlay-builder-title">YOUR PARLAY</div>
          <div class="parlay-slip"><div class="parlay-slip-empty">Click legs on the left to build your parlay</div></div>
        </div>
        ${suggest}
        ${synergy}
      </div>
    </div>
  </div>`;
