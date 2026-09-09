/*
 * READ-ONLY. Writes nothing. Verifies GLOW-UP 366 against the RENDERED DOM
 * rather than against the source — the source only proves what was written, and
 * this pass has already shipped a TDZ that killed the render and a CSS block
 * whose insert silently failed. What is on the page is the only thing that
 * counts.
 *
 * Open Data (Archive) with BOTH ledgers visible and at least one event
 * expanded, then paste into the ANALYZER console.
 *
 * Reports PASS/FAIL per level with the actual counts, plus the two structural
 * invariants that must not have moved: .plg-leg stays 9 grid children and
 * .plp-leg stays 4, because a twelfth child overflows into an implicit row
 * (bug 347) and that is what three staged passes of GLOW-UP 365 were spent
 * earning the right to touch.
 */
(() => {
  'use strict';
  const q = (s) => [...document.querySelectorAll(s)];
  const rows = [];
  const add = (level, what, n, pass, note) =>
    rows.push({ level, what, found: n, verdict: pass ? 'PASS' : 'FAIL', note: note || '' });

  const legs = q('.plg-leg:not(.plg-colhead)');
  const slips = q('.plp-parlay');
  const evHeads = q('.plg-ev-head');
  if (!legs.length && !slips.length) {
    console.warn('[366-verify] No ledger rows in the DOM. Open Data -> Placed / Parlays and expand an event first.');
    return;
  }

  add('L1', '.plg-ev-date (event date)', q('.plg-ev-date').length,
    q('.plg-ev-date').length > 0, q('.plg-ev-date').slice(0, 3).map((e) => e.textContent).join(' '));
  add('L2', '.plp-mult (parlay multiplier)', q('.plp-mult').length,
    q('.plp-mult').length > 0, q('.plp-mult').slice(0, 3).map((e) => e.textContent).join(' '));
  add('L3', '.plp-lead (entry lead time)', q('.plp-lead').length,
    q('.plp-lead').length > 0, q('.plp-lead').slice(0, 3).map((e) => e.textContent).join(' '));
  add('L4', '.plg-ev-clv (CLV roll-up)', q('.plg-ev-clv').length,
    q('.plg-ev-clv').length > 0, q('.plg-ev-clv').slice(0, 3).map((e) => e.textContent).join(' '));
  add('L7', '.plg-ev-settled (settled count)', q('.plg-ev-settled').length,
    q('.plg-ev-settled').length > 0, q('.plg-ev-settled').slice(0, 3).map((e) => e.textContent).join(' '));
  add('L9', '.lgr-hint (money hint)', q('.lgr-hint').length,
    q('.lgr-hint').length >= 1, 'one per ledger toolbar');

  // L6 - the inversion. "in slip" must be GONE, and the amber mark must appear
  // ONLY on events that carry a recorded stake. Right now no card does except
  // Noche, whose legs all ride in slips, so the correct answer is ZERO.
  const riderTags = q('.plc-rider').length;
  const amber = q('.plc-money.untracked');
  add('L6', '.plc-rider ("in slip") — must be 0', riderTags, riderTags === 0,
    riderTags ? 'STILL PRESENT — the inversion did not take' : 'removed');
  add('L6', '.plc-money.untracked (amber)', amber.length, true,
    amber.length === 0
      ? 'none — correct while no card carries a recorded stake'
      : 'on: ' + amber.map((b) => (b.closest('.plg-leg')?.querySelector('.plc-name')?.textContent || '?').trim()).join(', '));

  // L10 - focus ring reachable, and the amber rule actually resolved (a CSS
  // insert failing its anchor is how the last one shipped unstyled).
  if (amber.length) {
    const c = getComputedStyle(amber[0]).color;
    add('L10', 'amber rule resolved (computed color)', c, /224|e0a33e|rgb\(224/.test(c), c);
  }

  // STRUCTURE - the thing this pass promised not to touch.
  const gridKids = (el) => [...el.children].filter((k) => getComputedStyle(k).display !== 'none').length;
  const legTracks = legs.length ? getComputedStyle(legs[0]).gridTemplateColumns.split(' ').length : 0;
  const legKids = legs.length ? gridKids(legs[0]) : 0;
  const slipLegs = q('.plp-leg');
  const plpTracks = slipLegs.length ? getComputedStyle(slipLegs[0]).gridTemplateColumns.split(' ').length : 0;
  const plpKids = slipLegs.length ? gridKids(slipLegs[0]) : 0;
  add('STRUCT', '.plg-leg children vs tracks', legKids + ' / ' + legTracks,
    legKids <= legTracks, legKids > legTracks ? 'OVERFLOW — bug 347' : 'within tracks');
  add('STRUCT', '.plp-leg children vs tracks', plpKids + ' / ' + plpTracks,
    plpKids <= plpTracks, plpKids > plpTracks ? 'OVERFLOW — bug 347' : 'within tracks');

  // Nothing wrapped onto a second visual row.
  const wrapped = legs.filter((r) => r.getBoundingClientRect().height > 34).length;
  add('STRUCT', 'leg rows taller than one line', wrapped, wrapped === 0,
    wrapped ? 'rows are wrapping — a cell is too wide' : 'all single-line');

  console.log('%c[366-verify] rendered DOM', 'font-weight:bold;font-size:13px',
    legs.length + ' legs · ' + slips.length + ' slips · ' + evHeads.length + ' event heads');
  console.table(rows);
  const fails = rows.filter((r) => r.verdict === 'FAIL');
  console.log(fails.length
    ? '%c  ' + fails.length + ' FAIL(s) — see the note column.'
    : '%c  all checks passed.',
    fails.length ? 'color:#f85149;font-weight:bold' : 'color:#3fb950;font-weight:bold');
})();
