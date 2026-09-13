/*
 * READ-ONLY. Writes nothing.
 *
 * Settle's fallback wrote Noche results under "UFC Fight Night: Brandon Moreno
 * vs Joseph Morales" (dedupe moreno|morales), but the placed legs are under
 * "noche ufc: silva vs. delgado" (dedupe delgado|silva), so the ledger join
 * misses them. The card is split across >1 event name in prop_archive_v1 — the
 * duplicate-event shadow trap. This maps EVERY event name carrying a Noche
 * fighter so a rename can be scoped exactly, with no event filter to bias it.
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
  // Surnames unique to the Noche card — used to FIND every event name that holds
  // its rows, without assuming any particular name.
  const NOCHE = new Set(['silva', 'delgado', 'mcmillen', 'gantt', 'rongzhu', 'garcia', 'moreno', 'morales', 'martinez', 'ige', 'klose', 'chairez', 'belgaroui', 'santos', 'rahiki', 'bahamondes', 'tarin', 'aldrich', 'rosas', 'king', 'blaydes', 'fiorot', 'grasso', 'salikhov', 'acosta']);
  const isNoche = (f) => norm(f).split(' ').some((t) => NOCHE.has(t));

  const byEvent = new Map();
  for (const r of arch) {
    if (!isNoche(r.fighter)) continue;
    const ev = String(r.event || '(blank)');
    const g = byEvent.get(ev) || { rows: 0, results: 0, lines: 0, fighters: new Set() };
    g.rows++;
    if (Number.isFinite(Number(r.result))) g.results++;
    if (Number.isFinite(Number(r.line))) g.lines++;
    g.fighters.add(norm(r.fighter).split(' ').pop());
    byEvent.set(ev, g);
  }

  const L = ['=== EVENT NAMES CARRYING NOCHE FIGHTERS ==='];
  for (const [ev, g] of [...byEvent.entries()].sort((a, b) => b[1].rows - a[1].rows)) {
    L.push(`  "${ev}"`);
    L.push(`      dedupe=${dedupe(ev)}  rows=${g.rows}  withResult=${g.results}  withLine=${g.lines}  fighters=${g.fighters.size}`);
    L.push(`      surnames: ${[...g.fighters].sort().join(', ')}`);
  }
  L.push('');
  L.push('Placed store dedupe (target): delgado|silva');
  L.push('If results sit under a DIFFERENT dedupe, that is the miss.');
  console.log(L.join('\n'));
})();
