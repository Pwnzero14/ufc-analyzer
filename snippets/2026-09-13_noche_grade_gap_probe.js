/*
 * READ-ONLY. Writes nothing.
 *
 * After renaming 305 rows to "Noche UFC: Silva vs. Delgado", only ~5 legs grade
 * — and they're the 4 fighters that were ALREADY in the small backfill set
 * (aldrich, king/iii, rosas, tarin). The renamed rows still don't join. Event
 * key is now correct for all, so the difference is propType, fighter-norm, or a
 * first-row-wins shadow. This dumps every delgado|silva row for a fighter that
 * GRADES (Regina Tarin) beside two that DON'T (Jean Silva, Djorden Santos), so
 * the field that differs is visible directly.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(['prop_archive_v1'], r));
  const arch = Array.isArray(all['prop_archive_v1']) ? all['prop_archive_v1'] : [];
  const norm = (v) => String(v ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dedupe = (name) => {
    const m = String(name).match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
    if (!m) return String(name).toLowerCase().trim();
    return [m[1].trim().split(/\s+/).pop().toLowerCase(), m[2].trim().split(/\s+/).pop().toLowerCase()].sort().join('|');
  };
  const nowTs = Date.now();
  const dv = arch.filter((r) => dedupe(r.event || '') === 'delgado|silva');
  const L = [];
  L.push(`total delgado|silva rows now: ${dv.length}`);
  for (const who of ['tarin', 'silva', 'santos', 'gantt', 'rongzhu']) {
    const rows = dv.filter((r) => norm(r.fighter).split(' ').includes(who));
    L.push('');
    L.push(`=== ${who.toUpperCase()} — ${rows.length} row(s) under delgado|silva ===`);
    // group by exact fighter string so name-variants are visible
    const byName = {};
    for (const r of rows) (byName[r.fighter] = byName[r.fighter] || []).push(r);
    for (const [nm, rs] of Object.entries(byName)) {
      L.push(`  fighter=${JSON.stringify(nm)}  (norm=${JSON.stringify(norm(nm))})  ${rs.length} rows`);
      for (const r of rs) {
        const t = Date.parse(r.date); const dOk = Number.isFinite(t) && t <= nowTs;
        L.push(`     event=${JSON.stringify(r.event)} prop=${JSON.stringify(r.propType)} line=${r.line} result=${JSON.stringify(r.result)} date=${String(r.date).slice(0,10)}${Number.isFinite(Number(r.result)) ? '' : ' [NO RESULT]'}${dOk ? '' : ' [DATE EXCLUDED]'}`);
      }
    }
  }
  console.log(L.join('\n'));
})();
