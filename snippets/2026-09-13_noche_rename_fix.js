/*
 * STORAGE-MUTATING — but pasting this WRITES NOTHING. It dry-runs and stops
 * behind window.__fixNoche(), which keeps an in-tab undo before it writes.
 * Click the app's 💾 Backup FIRST (Desktop JSON) — the undo below dies with
 * the tab; the backup does not.
 *
 * WHY: the scraper archived this card's 290 prop rows under the name of a fight
 * ON it — "UFC Fight Night: Brandon Moreno vs Joseph Morales" (dedupe
 * morales|moreno). The placed legs are under "Noche UFC: Silva vs. Delgado"
 * (dedupe delgado|silva), so resolveVsArchive can't find the results and the
 * ledgers read PENDING. Mapped read-only in 2026-09-13_noche_shadow_map.js:
 * those 290 rows are the only place carrying LINES (withLine=290) for the 25
 * Noche fighters — historical rows never have lines — so they ARE this card.
 *
 * This renames event OLD -> NEW by EXACT string match. Nothing else moves; the
 * write is the same size (one string field per row), so it cannot grow storage
 * toward the quota. Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const OLD = 'UFC Fight Night: Brandon Moreno vs Joseph Morales';
  const NEW = 'Noche UFC: Silva vs. Delgado';
  const KEY = 'prop_archive_v1';
  const all = await new Promise((r) => chrome.storage.local.get([KEY], r));
  const arch = Array.isArray(all[KEY]) ? all[KEY] : [];
  const targets = arch.filter((r) => r && r.event === OLD);
  const fighters = [...new Set(targets.map((r) => r.fighter))].sort();
  const withResult = targets.filter((r) => Number.isFinite(Number(r.result))).length;
  const withLine = targets.filter((r) => Number.isFinite(Number(r.line))).length;
  const alreadyNew = arch.filter((r) => r && r.event === NEW).length;

  console.log('[fix-noche] DRY RUN — nothing written');
  console.log(`  rows under "${OLD}": ${targets.length}`);
  console.log(`  distinct event strings among them: ${JSON.stringify([...new Set(targets.map((r) => r.event))])}`);
  console.log(`  fighters (${fighters.length}): ${fighters.join(', ')}`);
  console.log(`  withResult=${withResult}  withLine=${withLine}  (both == row count means these ARE the live card)`);
  console.log(`  rows already correctly under "${NEW}": ${alreadyNew}`);
  console.log(`  SANITY: rename only proceeds if every target row's event === OLD exactly: ${targets.every((r) => r.event === OLD)}`);
  console.log('');
  console.log('  Click the app 💾 Backup, then run  window.__fixNoche()  to rename these rows.');

  window.__fixNoche = async () => {
    const snap = await new Promise((r) => chrome.storage.local.get([KEY], r));
    const before = Array.isArray(snap[KEY]) ? snap[KEY] : [];
    // In-tab undo. Holds the pre-write array in memory only (no second storage
    // copy — duplicating 43k rows could trip the 10MB quota and fail silently).
    window.__fixNocheUndo = () => new Promise((res) => chrome.storage.local.set({ [KEY]: before }, () => {
      console.log('[fix-noche] reverted to the pre-rename archive. Reload the analyzer.'); res();
    }));
    const beforeOld = before.filter((r) => r && r.event === OLD).length;
    const next = before.map((r) => (r && r.event === OLD ? { ...r, event: NEW } : r));
    const afterNew = next.filter((r) => r && r.event === NEW).length;
    await new Promise((r) => chrome.storage.local.set({ [KEY]: next }, r));
    console.log(`[fix-noche] renamed ${beforeOld} rows "${OLD}" -> "${NEW}".`);
    console.log(`  rows under "${NEW}" now: ${afterNew} (was ${afterNew - beforeOld}).`);
    console.log('  window.__fixNocheUndo() reverts this until you close the tab. Reload the analyzer to regrade.');
  };
})();
