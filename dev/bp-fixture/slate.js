// ── Slate Check fixture (dev-only) ───────────────────────────────────────────
// #qaPanel markup the way renderQAPanel builds it (src/analyzer.ts ~8459–9040:
// cov strip ~8586, stat strip ~8693, drop/book-gap lines ~8724, issues ~8890,
// NEXT ~8970, header ~9025) from the 2026-10-01 board (1 blocker, 4 warnings,
// 93%), for shot.js:  FIXTURE=slate node dev/bp-fixture/shot.js out.png [css] [w]
// Exported as { target, cls, html } — shot.js fills #qaPanel instead of the
// card container. If the builder's markup changes, change this.
const share = (n) => { const m = /^(\d+)\/(\d+)$/.exec(n); return m ? (m[1] / m[2]).toFixed(3) : 0; };
const cov = (label, state, age, n, delta) =>
  `<span class="qa-cov qa-cov-${state}" style="--cov:${share(n)}" title="x"><b>${label}</b><span class="qa-cov-age">${age}</span><span class="qa-cov-n">${n}</span>${delta ? `<span class="qa-cov-delta ${delta[0] === '▲' ? 'up' : 'down'}" title="x">${delta}</span>` : ''}</span>`;
const stat = (label, cls, n, have) =>
  `<span class="qa-stat qa-stat-${cls}" style="--cov:${share(n)}" title="x"><b>${label}</b><i>${n}</i>${have ? `<em>${have}</em>` : ''}</span>`;
const issue = (lvl, text, opts = {}) =>
  `<li class="qa-issue-${lvl}${opts.fighters ? ' qa-expandable' : ''}${opts.open && process.env.QA_OPEN ? ' qa-open' : ''}"${opts.fighters ? ' title="Click to show which fighters"' : ''}><span class="qa-issue-icon" aria-hidden="true">${lvl === 'err' ? '✕' : '!'}</span><span class="qa-issue-text">${text.replace(/^([^:]*: )?(\d+)( of \d+| fighters?)/, (_m, pre, n, rest) => `${pre || ''}<b>${n}</b>${rest}`)}</span>${opts.fix ? `<button class="qa-fix" data-fix="${opts.fix}" title="x">${opts.fix === 'fetch' ? '⚡ FETCH' : '✎ BETR'}</button>` : ''}${opts.ack ? `<button class="qa-ack" data-ack="${opts.ack}" title="x">✓ ACK</button>` : ''}${opts.fighters ? `<span class="qa-exp-caret" aria-hidden="true">▸</span><div class="qa-missing-list">${opts.fighters.map(n => `<button class="qa-missing-chip" data-name="${n}" title="x">${n}</button>`).join('')}</div>` : ''}</li>`;

// QA_OPEN=1 expands the BT row's fighter list (li.qa-open), as a click does.
const html = `
    <div class="qa-panel-header">
      <span class="qa-panel-title">Slate Check</span>
      <span class="qa-tlock" title="x">⏱ T-2d 16h</span>
      <span class="qa-verdict qa-verdict-err" title="x">✕ NOT READY · 93%</span>
    </div>
    <div class="qa-summary"><span class="qa-sum-err">1 blocker</span><span class="qa-sum-sep">·</span><span class="qa-sum-warn">4 warnings</span></div>
    <div class="qa-readiness qa-readiness-err" title="x"><i style="width:93%"></i></div>
    <div class="qa-next"><span class="qa-next-label">NEXT</span><span class="qa-next-text">Wait for props to post — still absent: <b>R1 SS, CTRL, KD, SUB</b> — or acknowledge the 4 known gaps to clear the slate</span><button class="qa-ack-all" title="x">✓ ACK ALL</button></div>
    <div class="qa-cov-strip">${[
      cov('P6', 'warn', 'now', '24/28', '▲24'), cov('UD', 'warn', 'now', '26/28', '▼2'), cov('BT', 'ok', 'now', '28/28', '▲2'),
      cov('PP', 'warn', 'now', '25/28', '▲25'), '<span class="qa-cov qa-cov-nopost" title="x"><b>DK</b><i>none posted</i></span>',
    ].join('')}</div>
    <div class="qa-stat-strip">${[
      stat('FP', 'partial', '12/28', 'UD'), stat('SS', 'partial', '26/28', 'P6UDPPBT'), stat('R1 SS', 'none', 'none', ''),
      stat('TD', 'partial', '3/28', 'UD'), stat('FT', 'partial', '13/28', 'UDPP'), stat('CTRL', 'none', 'none', ''),
      stat('KD', 'none', 'none', ''), stat('KO', 'partial', '14/28', 'P6'), stat('SUB', 'none', 'none', ''),
    ].join('')}</div>
    <div class="qa-drop"><span class="qa-drop-label" title="x">STILL TO DROP</span><span class="qa-drop-absent" title="x">✗ R1 SS · CTRL · KD · SUB</span><span class="qa-drop-partial" title="x">◑ slowest TD 3/28</span></div>
    <div class="qa-bookgaps"><span class="qa-drop-label" title="x">BY BOOK</span>${[
      ['P6', 'FP · TD · FT · CTRL · SUB'], ['UD', 'R1 SS · CTRL'], ['BT', 'FP · TD · FT · CTRL'], ['PP', 'FP · R1 SS · TD · CTRL · KD'],
    ].map(([b, m]) => `<span class="qa-bookgap" title="x"><b>${b}</b> missing ${m}</span>`).join('')}</div>
    <ul class="qa-issues">${[
      issue('err', 'Name split: 1 fighter resolve to two keys — a leg placed on them may not grade', { ack: 'name-split', fighters: ['Jacobe Smith  ⇄  Jacobe Smith Jr   (the archive holds a near-identical name — likely one fighter, two keys)'] }),
      issue('warn', 'P6: 4 of 28 fighters without lines', { ack: 'missing:P6', fighters: ['Bruce Whitehead', 'Lucas Armand', 'Mick Parkin', 'Johnny Walker'] }),
      issue('warn', 'UD: 2 of 28 fighters without lines', { ack: 'missing:UD', fighters: ['Mick Parkin', 'Johnny Walker'] }),
      issue('warn', 'BT: 8 of 28 fighters without lines', { fix: 'betr', ack: 'missing:BT', open: 1, fighters: ['Wang Cong', 'Natalia Silva', 'King Green', 'Esteban Ribovics', 'Rafael Dos Anjos', 'Alexander Hernandez', 'Mick Parkin', 'Johnny Walker'] }),
      issue('warn', 'PP: 3 of 28 fighters without lines', { ack: 'missing:PP', fighters: ['Mick Parkin', 'Johnny Walker', 'Lucas Armand'] }),
    ].join('')}</ul>`;

module.exports = { target: '#qaPanel', cls: 'qa-panel qa-err', html };
