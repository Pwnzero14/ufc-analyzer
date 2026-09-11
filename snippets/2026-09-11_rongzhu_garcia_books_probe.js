/*
 * READ-ONLY. Writes nothing.
 *
 * Rongzhu and Rafa Garcia render lines from Pick6 and Betr only; the user
 * reports Underdog / PrizePicks / DK also post them. Both fighters of ONE
 * fight, the same three books missing on each — that is not the mononym gate
 * (Garcia is two words) and not a scrape failure on one book. The two live
 * candidates are (a) those books spell one of the names in a way that never
 * joins the card, or (b) the stale-opponent guard drops the fight because
 * the opponent string on those books does not match. Both are answered by
 * the RAW rows. "Lines in storage but absent from the row" is always a merge
 * gate, never a fetch — so this dumps what each store actually holds.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const KEYS = ['lines_pick6', 'lines_underdog', 'lines_betr', 'lines_prizepicks', 'lines_draftkings_sportsbook'];
  const all = await new Promise((r) => chrome.storage.local.get([...KEYS, 'upcoming_ufc_card'], r));
  const norm = (v) => String(v ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const HIT = /rong|zhu|garcia|rafa/;
  const L = [];

  L.push('=== CARD PAIRING (the join target) ===');
  const card = all['upcoming_ufc_card'];
  for (const f of (Array.isArray(card?.fighters) ? card.fighters : [])) {
    if (HIT.test(norm(f?.f1)) || HIT.test(norm(f?.f2))) L.push(`  "${f.f1}"  VS  "${f.f2}"`);
  }

  L.push('');
  L.push('=== RAW ROWS PER BOOK — name / opponent / every line_* field ===');
  for (const k of KEYS) {
    const store = all[k];
    const rows = Array.isArray(store?.fighters) ? store.fighters : (Array.isArray(store) ? store : []);
    const age = store?.capturedAt ? `${Math.round((Date.now() - store.capturedAt) / 60000)}m old` : 'no capturedAt';
    L.push(`  ${k}  (${rows.length} rows, ${age})`);
    let any = false;
    for (const r of rows) {
      const n = r?.name ?? r?.fighter;
      if (!HIT.test(norm(n)) && !HIT.test(norm(r?.opponent))) continue;
      any = true;
      const lines = Object.entries(r).filter(([kk, v]) => /^line_/.test(kk) && v != null).map(([kk, v]) => `${kk}=${v}`).join(' ');
      L.push(`     name=${JSON.stringify(n)}  opponent=${JSON.stringify(r.opponent ?? null)}  ${lines || '(no line_* fields)'}`);
    }
    if (!any) L.push('     (no row matches rong/zhu/garcia/rafa)');
  }

  L.push('');
  L.push('=== WHAT THE BOARD ROW ENDED UP WITH (rendered chips) ===');
  for (const who of ['Rongzhu', 'Rafa Garcia']) {
    const rowEl = [...document.querySelectorAll('.fighter-name, .fighter-main, [data-fighter]')]
      .find((el) => norm(el.textContent).includes(norm(who)));
    const host = rowEl?.closest('.fighter-card, .fighter-row, .fighter') || rowEl?.parentElement?.parentElement;
    const chips = host ? [...host.querySelectorAll('[class*="line-chip"], [class*="src-chip"], .line-box')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).slice(0, 14) : [];
    L.push(`  ${who}: ${chips.length ? chips.join(' | ') : '(could not locate the row by class — screenshot is the source here)'}`);
  }

  console.log(L.join('\n'));
})();
