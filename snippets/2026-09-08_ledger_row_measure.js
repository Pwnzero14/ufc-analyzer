/*
 * READ-ONLY. Measures the placed-ledger row: what each grid track is GIVEN
 * against what its content actually NEEDS. Writes nothing.
 *
 * Why measure instead of reading a screenshot: this project has twice had a
 * width problem misjudged from an image — once too severe, once too mild — and
 * the console settled it both times. A track that LOOKS empty may be doing work
 * on a row you are not looking at (the widest ENTRY -> CLOSE value, the longest
 * opponent name), so the number that matters is the max across ALL rows, not
 * the row on screen.
 *
 * Open Data -> Placed with an event EXPANDED, then paste into the ANALYZER console.
 */
(() => {
  'use strict';
  const rows = [...document.querySelectorAll('.plg-leg:not(.plg-colhead)')];
  if (!rows.length) { console.warn('No ledger rows visible — expand an event under Data → Placed first.'); return; }

  const tracks = getComputedStyle(rows[0]).gridTemplateColumns.split(' ').map(parseFloat);
  const names = ['fighter', 'BET', 'opponent', 'book', 'N legs', 'entry→close', 'actual', 'result', 'margin'];
  const gap = parseFloat(getComputedStyle(rows[0]).columnGap) || 0;

  // Widest CONTENT in each column, across every rendered row.
  const need = tracks.map(() => 0);
  const filled = tracks.map(() => 0);
  for (const r of rows) {
    const kids = [...r.children].filter((k) => getComputedStyle(k).display !== 'none');
    kids.forEach((k, i) => {
      if (i >= need.length) return;
      const t = k.textContent.trim();
      // scrollWidth is the laid-out content; for a flex/grid cell measure the inner run
      const w = Math.max(k.scrollWidth, ...[...k.children].map((c) => c.getBoundingClientRect().width || 0));
      if (w > need[i]) need[i] = w;
      if (t) filled[i]++;
    });
  }

  const out = tracks.map((given, i) => ({
    col: names[i] ?? `#${i}`,
    given: Math.round(given),
    'widest content': Math.round(need[i]),
    slack: Math.round(given - need[i]),
    'rows with content': `${filled[i]}/${rows.length}`,
    'empty on': `${Math.round(100 - (filled[i] / rows.length) * 100)}% of rows`,
  }));
  console.table(out);

  const rowW = rows[0].getBoundingClientRect().width;
  const used = tracks.reduce((a, b) => a + b, 0) + gap * (tracks.length - 1);
  const contentW = need.reduce((a, b) => a + b, 0) + gap * (tracks.length - 1);
  console.log(`  row width ${Math.round(rowW)}px · tracks+gaps ${Math.round(used)}px · content needs ${Math.round(contentW)}px`);
  console.log(`  DEAD SPACE INSIDE THE TABLE: ${Math.round(used - contentW)}px  (margin track excluded from "table" below)`);
  const tableOnly = tracks.slice(0, -1).reduce((a, b) => a + b, 0);
  const tableNeed = need.slice(0, -1).reduce((a, b) => a + b, 0);
  console.log(`  table without margin: given ${Math.round(tableOnly)}px vs needs ${Math.round(tableNeed)}px → ${Math.round(tableOnly - tableNeed)}px slack`);
  console.log(`  rows measured: ${rows.length}`);
})();
