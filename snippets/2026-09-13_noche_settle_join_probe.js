/*
 * READ-ONLY. Writes nothing.
 *
 * Noche settled + learning ran, but placed legs and parlays read PENDING —
 * except ONE (Sean King III SS 49.5 @ PrizePicks, HIT). The ledgers grade via
 * resolveVsArchive: an exact-match index keyed
 *     eventDedupeKey(event) | normalizeName(fighter) | propType
 * over prop_archive_v1, admitting a row ONLY IF Number.isFinite(result) AND the
 * row date is not in the future. Sean King III matched, so the path works; the
 * join is missing for everyone else. Three things can break it — a missing/NaN
 * result, a future date, or a propType not in the leg's candidate list — and
 * the earlier settle logged "0 fights found for Noche", which would mean the
 * archive `result` field was never populated even though Learning (which fetches
 * its own actuals) shows deltas. This dumps the raw rows so we can SEE which.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(['prop_archive_v1', 'best_picks_placed_v1'], r));
  const arch = Array.isArray(all['prop_archive_v1']) ? all['prop_archive_v1'] : [];
  const norm = (v) => String(v ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dedupe = (name) => {
    const m = String(name).match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
    if (!m) return String(name).toLowerCase().trim();
    const a = m[1].trim().split(/\s+/).pop().toLowerCase();
    const b = m[2].trim().split(/\s+/).pop().toLowerCase();
    return [a, b].sort().join('|');
  };
  const nowTs = Date.now();
  const L = [];

  // The placed event key(s) and the dedupe key the join will look under.
  const placed = all['best_picks_placed_v1'] || {};
  L.push('=== PLACED EVENT KEYS -> dedupe key the ledger joins on ===');
  for (const k of Object.keys(placed)) L.push(`  "${k}"  ->  ${dedupe(k)}`);

  L.push('');
  L.push('=== NOCHE ARCHIVE ROWS: do results exist at all? ===');
  const noche = arch.filter((r) => dedupe(r.event || '') === 'delgado|silva');
  const withResult = noche.filter((r) => Number.isFinite(Number(r.result)));
  const futureDated = noche.filter((r) => { const t = Date.parse(r.date); return !Number.isFinite(t) || t > nowTs; });
  L.push(`  rows under dedupe "delgado|silva": ${noche.length}`);
  L.push(`  ...with a finite result: ${withResult.length}`);
  L.push(`  ...excluded by the future/NaN date guard: ${futureDated.length}  (nowTs=${new Date(nowTs).toISOString().slice(0,10)})`);
  L.push(`  distinct RAW event names among them: ${JSON.stringify([...new Set(noche.map((r) => r.event))])}`);
  L.push(`  distinct dates among them: ${JSON.stringify([...new Set(noche.map((r) => r.date))].slice(0, 8))}`);
  L.push(`  distinct propTypes among them: ${JSON.stringify([...new Set(noche.map((r) => r.propType))])}`);

  L.push('');
  L.push('=== PER-FIGHTER: the row the join wants vs what exists ===');
  L.push('   (Sean King III GRADED — the rest did not; compare them)');
  for (const who of ['king', 'silva', 'santos', 'mcmillen', 'rongzhu']) {
    const rows = noche.filter((r) => norm(r.fighter).split(' ').includes(who));
    L.push(`  ${who}: ${rows.length} row(s)`);
    for (const r of rows.slice(0, 12)) {
      const finite = Number.isFinite(Number(r.result));
      const t = Date.parse(r.date);
      const dateOk = Number.isFinite(t) && t <= nowTs;
      L.push(`     event=${JSON.stringify(r.event)} prop=${JSON.stringify(r.propType)} line=${r.line} result=${JSON.stringify(r.result)} date=${r.date} ${finite ? '' : '[NO RESULT]'}${dateOk ? '' : ' [DATE EXCLUDED]'}`);
    }
  }

  console.log(L.join('\n'));
})();
