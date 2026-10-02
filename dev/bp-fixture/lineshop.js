// ── Line Shop fixture (dev-only) ─────────────────────────────────────────────
// #lineShopContent the way generateLineShopModal builds it (src/analyzer.ts
// ~29927: renderCell, renderTrack, renderTake, renderRow, hero tiles, controls),
// from Abdi's 2026-10-02 UFC 332 board. For shot.js:
//   FIXTURE=lineshop VIEW=all node dev/bp-fixture/shot.js out.png [css] [w]
// `unhide` opens #lineShopModal, `shoot` screenshots the modal box. Takes are
// spelled out per stat as the board showed them rather than recomputed from
// default books. If the builder's markup changes, change this.
const TAG = { P6: 'pick6', UD: 'underdog', BT: 'betr', PP: 'prizepicks', DK: 'draftkings_sportsbook' };
// [name, opp, lean, conf, rank, FP, SS, TD]; a stat is 'BK:val ... | take'
// where take is '+g BK val', 'best', 'D<spread>', '=' or ''. A leading '^' or
// 'v' on the stat string overrides its side (SS/TD leans differ from FP's).
const R = [
  ['Wang Cong', 'Silva', 'under', 61, 0, 'P6:69.5', 'P6:98.5 UD:79.5 BT:79.5 PP:79.5 DK:77.5 | best', 'BT:0.5 DK:0.5 | ='],
  ['King Green', 'Ribovics', 'over', 38, 2, 'P6:59.5', 'P6:73.5 UD:53.5 BT:53.5 PP:53.5 DK:53.5 | +20 UD 53.5', 'DK:0.5'],
  ['Payton Talbott', 'Figueiredo', 'none', 0, 3, 'P6:103.5 UD:88.99 BT:101.5 | D14.5', 'P6:53.5 UD:54.5 BT:53.5 PP:53.5 DK:55.5 | D2', 'BT:0.5 DK:0.5 | ='],
  ['Natalia Silva', 'Cong', 'under', 61, 0, 'P6:84.5 UD:80.99 | best', 'P6:74.5 UD:80.5 BT:80.5 PP:80.5 DK:87.5 | +13 DK 87.5', 'DK:0.5'],
  ['Esteban Ribovics', 'Green', 'under', 54, 0, 'P6:91.5 UD:86.99 BT:88.5 | best', 'P6:68.5 UD:62.5 BT:57.5 PP:61.5 DK:56.5 | best', 'DK:0.5'],
  ['Anthony Wint', 'Armand', 'none', 0, 0, 'P6:105.5 UD:98.99 BT:107.5 | D8.5', 'P6:13.5 UD:13.5 BT:12.5 PP:13.5 | D1', 'P6:1.5 UD:1.5 | ='],
  ['Ateba Gautier', 'Kopylov', 'none', 0, 0, 'P6:88.5 UD:88.99 | D0.5', '^P6:37.5 UD:36.5 BT:36.5 PP:37.5 DK:44.5 | +1 UD 36.5', 'DK:0.5'],
  ['Damian Pinas', 'Pulyaev', 'over', 60, 0, 'P6:104.5 UD:97.99 BT:104.5 | +6.5 UD 97.99', 'P6:30.5 UD:29.5 BT:30.5 PP:30.5 | +1 UD 29.5', ''],
  ['Jacobe Smith', 'Whitehead', 'over', 57, 0, 'P6:107.5 UD:102.99 | +4.5 UD 102.99', 'P6:22.5 UD:22.5 BT:20.5 | +2 BT 20.5', 'P6:1.5 UD:1.5 | ='],
  ['Johnny Walker', 'Parkin', 'under', 56, 0, 'P6:72.5 UD:76.99 | +4.5 UD 76.99', 'P6:34.5 UD:34.5 BT:34.5 PP:34.5 | =', ''],
  ['Ismail Naurdiev', 'Vettori', 'over', 44, 0, 'P6:69.5 UD:73.99 | best', 'P6:52.5 UD:53.5 BT:51.5 PP:51.5 | +1 BT 51.5', ''],
  ['Alden Coria', 'Rodriguez', 'over', 44, 0, 'P6:61.5', 'P6:34.5 UD:36.5 BT:35.5 PP:32.5 | +2 PP 32.5', ''],
  ['Alexander Hernandez', 'Anjos', 'over', 45, 0, 'P6:86.5 UD:82.99 BT:84.5 | +3.5 UD 82.99', 'P6:36.5 UD:38.5 BT:35.5 PP:37.5 | +1 BT 35.5', ''],
  ['Imanol Rodriguez', 'Coria', 'under', 58, 0, 'P6:77.5 UD:80.99 | +3.5 UD 80.99', 'P6:38.5 UD:39.5 BT:38.5 PP:38.5 | best', ''],
  ['Marvin Vettori', 'Naurdiev', 'under', 68, 0, 'P6:68.5', '^P6:43.5 UD:43.5 BT:41.5 PP:44.5 | +2 BT 41.5', ''],
  ['Deiveson Figueiredo', 'Talbott', 'none', 0, 0, '', 'P6:24.5 UD:23.5 BT:26.5 PP:23.5 DK:25.5 | D3', 'P6:0.5 UD:0.5 DK:0.5 | ='],
];
const TOP = 20;
const parse = (s, dir) => {
  if (!s) return null;
  if (s[0] === '^') { dir = 'over'; s = s.slice(1); } else if (s[0] === 'v') { dir = 'under'; s = s.slice(1); }
  const [cellStr, take = ''] = s.split('|').map(x => x.trim());
  const cells = cellStr.split(/\s+/).map(t => { const [bk, v] = t.split(':'); return { tag: bk, bk: TAG[bk], val: Number(v) }; });
  const vals = cells.map(c => c.val), lo = Math.min(...vals), hi = Math.max(...vals), spread = +(hi - lo).toFixed(1);
  const pick = (want) => cells.reduce((a, b) => (want === 'hi' ? b.val > a.val : b.val < a.val) ? b : a);
  const best = spread ? pick(dir === 'under' ? 'hi' : 'lo') : null;
  const worst = spread ? pick(dir === 'under' ? 'lo' : 'hi') : null;
  return { dir, cells, lo, hi, spread, best, worst, take };
};
const cell = (sv, c) => {
  const isBest = sv.best === c, isWorst = sv.worst === c;
  const cls = `plat-${c.bk} ${isBest ? 'ls-best' : isWorst ? 'ls-worst' : 'ls-neutral'}${isBest ? ' ls-take' : ''}`;
  if (sv.dir === 'none') return `<span class="ls-cell-val ${cls}" title="x"><span class="ls-plat-tag">${c.tag}</span>${c.val}</span>`;
  return `<button class="ls-cell-val ${cls}" data-ls-take="x" title="x"><span class="ls-plat-tag">${c.tag}</span>${c.val}</button>`;
};
const track = (sv) => {
  if (!sv.spread) return '';
  const span = sv.hi - sv.lo;
  const dots = sv.cells.map(c => `<b class="ls-dot plat-${c.bk}${sv.best === c ? ' is-best' : ''}" style="left:${(((c.val - sv.lo) / span) * 100).toFixed(1)}%" title="x"></b>`).join('');
  return `<div class="ls-track good-${sv.dir === 'under' ? 'hi' : 'lo'}" title="x">
      <i class="ls-track-rail"></i>${dots}
    </div>`;
};
const take = (sv) => {
  const t = sv.take;
  if (!t || sv.cells.length < 2) return '';
  if (t === '=') return '<span class="ls-take-mini is-flat" title="x">=</span>';
  if (t[0] === 'D') return `<span class="ls-take-mini is-nolean" title="x">Δ${t.slice(1)}</span>`;
  if (t === 'best') return '<span class="ls-take-mini is-none" title="x">✓ best</span>';
  const [g, bk, v] = t.split(' ');
  return `<span class="ls-take-mini is-take${Number(g) === TOP ? ' is-jewel' : ''}" title="x"><b>${g}</b> ${bk} ${v}</span>`;
};
let total = 0;
const rows = R.map(([n, opp, lean, conf, rank, ...st]) => {
  const svs = st.map(s => parse(s, lean));
  const gain = Math.max(0, ...svs.filter(Boolean).map(s => (s.take[0] === '+' ? Number(s.take.split(' ')[0]) : 0)));
  total += gain;
  const heat = gain >= 8 ? 'heat-3' : gain >= 4 ? 'heat-2' : gain > 0 ? 'heat-1' : 'heat-0';
  const leanChip = lean !== 'none' ? `<span class="ls-lean-chip ls-lean-${lean}">${lean === 'over' ? '▲' : '▼'} ${lean.toUpperCase()} ${conf}%</span>` : '';
  const cols = svs.map(sv => `<td class="ls-stat-td">
        <div class="ls-cellrow">${sv ? sv.cells.map(c => cell(sv, c)).join('') + (take(sv) ? `<i class="ls-lead"></i>${take(sv)}` : '') : ''}</div>
        ${sv ? track(sv) : ''}
      </td>`).join('');
  return `<tr class="ls-row ${heat}">
      <td class="lineshop-fighter-name">
        <div class="ls-name-line">
          ${rank ? `<span class="ls-rank" title="x">${rank}</span>` : ''}
          <span class="ls-name">${n}</span>
          ${gain > 0 ? `<span class="ls-row-gain" title="x">+${gain}</span>` : ''}
        </div>
        <div class="ls-meta-line">${leanChip}<span class="ls-vs">vs ${opp}</span></div>
      </td>${cols}
    </tr>`;
}).join('');
const th = (k, n) => `<th class="ls-th src-${k}" title="x">
              <span class="ls-th-label">${k.toUpperCase()}</span>
              <span class="ls-th-sub">${n ? `${n} shoppable` : 'lines · take'}</span>
            </th>`;
const html = `
    <div class="ls-hero">
      <div class="ls-hero-tile is-primary" title="x">
        <span class="ls-hero-label">ON THE TABLE</span>
        <span class="ls-hero-val">89.5<em>pts</em></span>
        <span class="ls-hero-sub">across ${R.length} fighters</span>
      </div>
      <div class="ls-hero-tile" title="x">
        <span class="ls-hero-label">WIDE SPREADS</span>
        <span class="ls-hero-val">16</span>
        <span class="ls-hero-sub">of 28 on the card</span>
      </div>
      <div class="ls-hero-tile is-top" title="x">
        <span class="ls-hero-label">BIGGEST EDGE</span>
        <span class="ls-hero-val">+20<em>UD</em></span>
        <span class="ls-hero-sub">King Green · SS</span>
      </div>
    </div>
    <div class="ls-controls">
      <span class="ls-ctl-group">
        <span class="ls-ctl-label">SORT</span>
        <button class="ls-btn on" data-ls-sort="spread" title="x">SPREAD</button>
        <button class="ls-btn" data-ls-sort="conf" title="x">CONF</button>
        <button class="ls-btn" data-ls-sort="card" title="x">CARD</button>
      </span>
      <span class="ls-ctl-group">
        <span class="ls-ctl-label">STAT</span>
        <button class="ls-chip on" data-ls-stat="all" title="x">ALL</button>
        <button class="ls-chip" data-ls-stat="fp" title="x">FP</button><button class="ls-chip" data-ls-stat="ss" title="x">SS</button><button class="ls-chip" data-ls-stat="td" title="x">TD</button>
      </span>
      <span class="ls-ctl-group">
        <button class="ls-chip on" data-ls-big title="x">Δ ≥ 2.5</button>
        <button class="ls-chip" data-ls-bias-toggle title="x">BIAS</button>
      </span>
      <span class="ls-legend-inline">
        <span class="ls-cell-val ls-best ls-legend-swatch"><span class="ls-plat-tag">BT</span>80.5</span> take
        <span class="ls-cell-val ls-worst ls-legend-swatch"><span class="ls-plat-tag">P6</span>92.5</span> worst
        <span class="ls-cell-val ls-blocked ls-legend-swatch"><span class="ls-plat-tag">UD</span>—</span> won't take the side
        <em>OVER wants the lowest line · UNDER the highest</em>
      </span>
    </div>
    <table class="lineshop-table">
      <thead><tr>
        <th style="text-align:left">FIGHTER + LEAN</th>
        ${th('fp', 7)}${th('ss', 11)}${th('td', 0)}
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
module.exports = { target: '#lineShopContent', html, unhide: '#lineShopModal', shoot: '#lineShopModal .modal-box', sub: ['#lineShopSub', '16 shoppable · 16 with spread ≥ 2.5 · sorted by biggest discrepancy'] };
