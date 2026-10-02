// ── Pre-Event Report Card fixture (dev-only) ─────────────────────────────────
// #reportContent the way generateReportCard builds it (src/analyzer.ts ~37349,
// renderFighterRow ~37700), UFC 332 Silva vs Wang from the 2026-10-02 card.
// For shot.js:  FIXTURE=report VIEW=all node dev/bp-fixture/shot.js out.png [css] [w]
// `unhide` opens #reportModal, `shoot` screenshots the modal box. If the
// builder's markup changes, change this.
const BK = { P6: 'pick6', UD: 'underdog', BT: 'betr', DK: 'draftkings_sportsbook' };
const R = (n, lean, conf, stat, src, line, books, fx, avg, extra = {}) => ({ n, lean, conf, stat, src, line, books, fx, avg, ...extra });
const sections = [
  ['MAIN EVENT', 'main-event', '2 leans · 59%', [
    R('Natalia Silva', 'under', 61, 'FP', 'P6', 84.5, [['P6', 84.5], ['UD', 80.99]], ['+MODEL', '.BOOKS', '+OPPONENT'], 73.1, { rank: 3 }),
    R('Wang Cong', 'under', 56, 'TD', 'BT', 0.5, [['BT', 0.5], ['DK', 0.5]], ['-DURATION', '.OPPONENT', '+MODEL'], 0.6),
  ]],
  ['CO-MAIN', 'co-main', '1 leans · 78%', [
    R('Payton Talbott', 'push', 57, 'FP', 'P6', 103.5, [], ['.MODEL', '.BOOKS', '.OPPONENT'], 89.6),
    R('Deiveson Figueiredo', 'over', 78, 'TD', 'P6', 0.5, [['P6', 0.5], ['UD', 0.5], ['DK', 0.5]], ['-WEIGHT', '-DURATION', '+OPPONENT'], 1.6, { rank: 1 }),
  ]],
  ['MAIN CARD', 'main-card', '8 leans · 48%', [
    R('Esteban Ribovics', 'under', 54, 'FP', 'P6', 91.5, [['P6', 91.5], ['BT', 88.5], ['UD', 86.99]], ['+BOOKS', '+OPPONENT', '.MODEL'], 78.6),
    R('King Green', 'over', 38, 'FP', 'P6', 59.5, [['P6', 59.5]], ['-BOOKS', '.OPPONENT', '.MODEL'], 67.1),
    R('Roberto Soldic', 'push', 51, 'FP', 'P6', 94.5, [], ['.MODEL', '.OPPONENT', '.DURATION'], null),
    R('Khaos Williams', 'push', 57, 'FP', 'P6', 62.5, [], ['.MODEL', '.PROJECTION', '.FORM'], 75.2),
    R('Ateba Gautier', 'push', 58, 'FP', 'P6', 88.5, [], ['.MODEL', '.BOOKS', '.OPPONENT'], 98.5),
    R('Roman Kopylov', 'under', 54, 'TD', 'BT', 0.5, [['BT', 0.5], ['DK', 0.5]], ['+DURATION', '.OPPONENT', '.MODEL'], 1.1),
    R('Imanol Rodriguez', 'under', 58, 'FP', 'UD', 81.0, [['UD', 80.99], ['P6', 77.5]], ['+MODEL', '.BOOKS', '+OPPONENT'], 120.1),
    R('Alden Coria', 'over', 44, 'FP', 'P6', 61.5, [['P6', 61.5]], ['-MODEL', '+PROJECTION', '+FORM'], 79.2),
    R('Damian Pinas', 'over', 60, 'FP', 'UD', 98.0, [['UD', 97.99], ['P6', 104.5], ['BT', 104.5]], ['.MODEL', '.BOOKS', '-OPPONENT'], 112.1),
    R('Andrey Pulyaev', 'over', 17, 'KO', 'P6', 0.5, [['P6', 0.5]], ['.FINISH', '-MODEL', '+DURATION'], 44.7),
  ]],
  ['PRELIM', 'prelim', '7 leans · 55%', [
    R('Kevin Christian', 'under', 63, 'SS', 'DK', 41.5, [['DK', 41.5], ['P6', 39.5], ['UD', 38.5]], ['+MODEL', '+BOOKS', '.OPPONENT'], 36.2, { rank: 2 }),
    R('Rafael Estevam', 'under', 49, 'SS', 'BT', 29.5, [['BT', 29.5], ['UD', 28.5]], ['+OPPONENT', '.MODEL', '-FORM'], 31.0, { blocked: 1 }),
  ], 'under'],
];
const confBarPct = (c) => Math.round(Math.min(100, Math.max(4, ((c - 45) / 45) * 100)));
const row = (r) => {
  const isPush = r.lean === 'push';
  const tier = r.conf >= 72 ? 'high' : r.conf >= 58 ? 'med' : 'low';
  const muted = isPush || r.blocked;
  const leanCls = r.lean === 'over' ? 'rc-over' : r.lean === 'under' ? 'rc-under' : 'rc-push';
  const leanLabel = r.lean === 'over' ? '▲ OVER' : r.lean === 'under' ? '▼ UNDER' : 'NO EDGE';
  const confEl = muted ? `<span class="rc-conf is-muted" title="x"><b>${r.conf}%</b></span>`
    : `<span class="rc-conf tier-${tier}" title="x"><b>${r.conf}%</b><i class="rc-conf-bar"><u style="width:${confBarPct(r.conf)}%"></u></i></span>`;
  const srcEl = r.blocked ? '<span class="rc-src is-blocked" title="x"><i class="rc-blocked">⛔</i></span>' : `<span class="rc-src">${r.src}</span>`;
  const pickEl = `<span class="rc-pick ${leanCls}"><i class="rc-dir">${leanLabel}</i><b class="rc-line">${r.line.toFixed(1)}</b><i class="rc-meta"><em class="rc-stat-tag src-${r.stat.toLowerCase()}" title="x">${r.stat}</em>${srcEl}</i></span>`;
  const books = r.books;
  const railEl = books.length ? '<span class="rc-books">' + books.map(([k, v], i) => {
    const takes = !(r.blocked && i === 0);
    const cls = `rc-bk plat-${BK[k]}${!takes ? ' is-blocked' : i === 0 ? ' is-best' : (i === books.length - 1 && books.length > 1) ? ' is-worst' : ''}`;
    return `<span class="${cls}" title="x"><i>${k}</i><b>${v}</b></span>`;
  }).join('') + '</span>' : '<span class="rc-books"></span>';
  const vals = books.map(b => b[1]); const mn = Math.min(...vals), mx = Math.max(...vals), sp = mx - mn;
  const spreadEl = books.length >= 2 && sp > 0
    ? `<span class="rc-spread${sp >= 5 ? ' is-wide' : ''}" title="x"><i class="rc-spread-track"></i>` + books.map(([, v], i) => `<i class="rc-spread-dot${i === 0 ? ' is-best' : ''}" style="left:${((v - mn) / sp * 100).toFixed(1)}%"></i>`).join('') + '</span>'
    : `<span class="rc-spread is-flat"${books.length ? ' title="x"' : ''}></span>`;
  const fx = '<span class="rc-factors">' + r.fx.map(s => { const pol = s[0] === '+' ? 'sup' : s[0] === '-' ? 'opp' : 'ctx'; const g = pol === 'sup' ? '✓' : pol === 'opp' ? '✗' : '·'; return `<span class="rc-fchip rc-fchip-${pol}" title="x">${g} ${s.slice(1)[0] + s.slice(2).toLowerCase()}</span>`; }).join('') + '</span>';
  const delta = r.avg != null ? r.avg - r.line : null;
  const helps = delta == null ? null : (r.lean === 'over' ? delta > 0 : delta < 0);
  const deltaEl = delta != null ? `<span class="rc-delta ${helps ? 'pos' : 'neg'}" title="x">${delta > 0 ? '+' : '−'}${Math.abs(delta).toFixed(1)}</span>` : '<span class="rc-delta"></span>';
  const avgEl = r.avg != null ? `<span class="rc-avg" title="x">avg <b>${r.avg.toFixed(1)}</b></span>` : '<span class="rc-avg"></span>';
  const cls = ['rc-fighter-row', isPush ? 'is-push' : '', r.blocked ? 'is-blocked' : '', muted ? '' : `tier-${tier}`].filter(Boolean).join(' ');
  const rankEl = r.rank ? `<i class="rc-rank" title="x">★${r.rank}</i>` : '';
  return `<div class="${cls}" title="x">
        <span class="rc-name">${rankEl}${r.n}</span>
        ${pickEl}
        ${railEl}
        ${spreadEl}
        ${fx}
        ${confEl}
        ${avgEl}
        ${deltaEl}
      </div>`;
};
const top = `
    <div class="rc-sticky-top">
    <div class="rc-event-header">
      <div class="rc-event-name">UFC 332: Silva vs. Wang</div>
      <div class="rc-event-meta" title="x">Generated Oct 2, 12:34 PM · lines 31m old · T-1d 6h to first bell · MODEL v60</div>
    </div>
    <div class="rc-hero">
      <div class="rc-hero-tile" title="x">
        <span class="rc-hero-label">ACTIONABLE</span>
        <span class="rc-hero-val">18<em>leans</em></span>
        <span class="rc-hero-sub">1 more unplaceable</span>
        <span class="rc-hero-meter"><i style="width:95%"></i></span>
      </div>
      <div class="rc-hero-tile" title="x">
        <span class="rc-hero-label">DIRECTION</span>
        <span class="rc-hero-val rc-split"><b class="rc-over">9</b><i>/</i><b class="rc-under">9</b></span>
        <span class="rc-hero-bar"><i style="width:50%"></i></span>
      </div>
      <div class="rc-hero-tile" title="x">
        <span class="rc-hero-label">AVG CONF</span>
        <span class="rc-hero-val">53<em>%</em></span>
        <span class="rc-hero-sub">thin card</span>
        <span class="rc-hero-meter tier-low"><i style="width:18%"></i></span>
      </div>
      <div class="rc-hero-tile is-top" title="x">
        <span class="rc-hero-label">TOP PICK</span>
        <span class="rc-hero-val">78<em>%</em></span>
        <span class="rc-hero-sub">Deiveson Figueiredo · OVER</span>
        <span class="rc-hero-meter tier-high"><i style="width:73%"></i></span>
      </div>
    </div>
    <div class="rc-legend"><b><i class="rc-rank">★</i> top 3 placeable by confidence</b><s></s><b><i class="rc-blocked">⛔</i> no book takes this side — read only</b><s></s><b><i class="rc-key-push">NO EDGE</i> model has no side</b></div>
    <div class="rc-sortbar">
      <span class="rc-sort-label">SORT</span>
      <button class="rc-sort-btn on" data-rc-sort="card" title="x">CARD</button>
      <button class="rc-sort-btn" data-rc-sort="conf" title="x">CONF</button>
      <button class="rc-sort-btn" data-rc-sort="edge" title="x">Δ LINE</button>
    </div>
    <div class="rc-colhead" aria-hidden="true">
      <span>FIGHTER</span><span>PICK</span><span class="rc-ch-books">BOOKS</span><span>SPREAD</span><span>WHY</span>
      <span class="rc-ch-r">CONF</span><span class="rc-ch-r">AVG</span><span class="rc-ch-r" title="x">Δ LINE</span>
    </div>
    </div>`;
let body = '';
for (const [badge, cls, stat, rows, note] of sections) {
  body += `<div class="rc-section-head rc-badge-${cls}">
          <span>${badge}</span>
          <b class="rc-sec-stat" title="x">${stat}</b>
          <i></i>
        </div>`;
  for (let i = 0; i < rows.length; i += 2) {
    const pair = rows.slice(i, i + 2);
    const fn = note && i === 0 ? `<div class="rc-fight-note is-${note}" title="x">⇊ BOTH UNDER · reads as an early finish</div>` : '';
    body += `<div class="rc-fight-group rc-badge-${cls}"><div class="rc-matchup">${pair.map(row).join('')}</div>${fn}</div>`;
  }
}
module.exports = { target: '#reportContent', html: top + body, unhide: '#reportModal', shoot: '.report-modal-box', sub: ['#reportModalSub', '28 fighters · 18 placeable leans · 1 unplaceable'] };
