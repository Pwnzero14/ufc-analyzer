/*
 * READ-ONLY. Writes nothing. Surveys the FULL ghost population, not just the
 * 13 rows the dismissed-flag work happened to surface.
 *
 * WHY THE SETTLE'S PURGE MISSES THEM: background.ts ~1315 gates on
 * `lineOk && !hasResult`. ✕ DISMISS gives a row a result, so a ghost that was
 * dismissed can never be purged again. That is why the last settle reported
 * `purged 0 foreign ghost(s)` while these sat there.
 *
 * A ROW IS NOT A GHOST JUST BECAUSE IT LOOKS ODD. Three different causes are
 * mixed together here and they need different fixes — deleting all of them
 * would destroy line data, which is irreplaceable:
 *
 *   FOREIGN     fighter genuinely not on that card (Rousey, Ngannou, Perry —
 *               the cross-promotion scrape). Deletion is right.
 *   NAME-ORDER  a REAL fighter stored reversed ("Parnasse Salahdine" for
 *               Salahdine Parnasse). Wants an ALIAS, not deletion.
 *   JUNK        page furniture captured as a fighter ("HELP CENTERHOW TO
 *               PLAY..."). Deletion is right.
 *
 * The event roster is derived from rows that settled GENUINELY (a finite result
 * that is NOT dismissed) — those fighters demonstrably fought on that card.
 *
 * Cache check follows clearOrphanResults: a fighter MISSING from the cache means
 * "not recently fetched", NOT "not on the card". 238 of 249 previous orphans
 * were stale cache, so that distinction is reported separately and never
 * treated as evidence of a ghost.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(null, r));
  const rows = Array.isArray(all['prop_archive_v1']) ? all['prop_archive_v1'] : [];
  const norm = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const surname = (v) => norm(v).split(' ').filter(Boolean).pop() || '';
  const ne = (v) => String(v ?? '').trim().toLowerCase();
  const TOL = 2 * 24 * 60 * 60 * 1000;

  // UFCStats cache: fighter -> fight dates
  const cache = new Map();
  for (const [k, v] of Object.entries(all)) {
    if (/^ufcstats_v51_/.test(k) && v?.name && Array.isArray(v.fightHistory)) {
      cache.set(norm(v.name), v.fightHistory.map((f) => Date.parse(String(f?.date ?? ''))).filter(Number.isFinite));
    }
  }

  // Roster per event = fighters whose result is REAL.
  //
  // v1 DEFINED THIS AS "finite result and not dismissed" AND FOUND NOTHING.
  // A ghost that ✕ DISMISS gave a result to, and that we had NOT flagged, was
  // counted into the roster it was being tested against — the row vouched for
  // itself. The only rows that surfaced were the 28 already flagged, because
  // flagging them is what removed them from the roster. Self-referential.
  //
  // A genuinely settled row has result !== line. Every synthetic push has
  // result === line by construction, so that single condition excludes all of
  // them from the roster whether or not they carry the flag.
  const roster = new Map(), rosterFull = new Map();
  for (const r of rows) {
    if (!Number.isFinite(Number(r?.result)) || r?.dismissed === true) continue;
    if (Number(r.result) === Number(r.line)) continue;   // synthetic — cannot vouch
    const e = ne(r.event); if (!e) continue;
    if (!roster.has(e)) { roster.set(e, new Set()); rosterFull.set(e, new Set()); }
    roster.get(e).add(surname(r.fighter));
    rosterFull.get(e).add(norm(r.fighter));
  }

  const out = [];
  for (const r of rows) {
    const e = ne(r.event);
    const rs = roster.get(e);
    if (!rs || rs.size < 2) continue;                      // roster unknown — no claim
    const sn = surname(r.fighter);
    if (rs.has(sn)) continue;                              // on the card
    const n = norm(r.fighter);
    const toks = n.split(' ').filter(Boolean);
    // name-order swap: the same tokens exist on the roster in another order
    const swapped = [...(rosterFull.get(e) || [])].find((full) => {
      const ft = full.split(' ').filter(Boolean);
      return ft.length === toks.length && ft.length > 1
        && [...ft].sort().join(' ') === [...toks].sort().join(' ') && full !== n;
    });
    const dates = cache.get(n);
    const rowTs = Date.parse(String(r.date ?? ''));
    const cached = dates === undefined ? 'NOT CACHED'
      : dates.some((t) => Math.abs(t - rowTs) <= TOL) ? 'has fight on date' : 'no fight on date';
    out.push({
      fighter: r.fighter, propType: r.propType, result: Number(r.result),
      dismissed: r?.dismissed === true ? 'YES' : '',
      platform: r.platform ?? '', event: String(r.event ?? '').slice(0, 30),
      date: String(r.date ?? '').slice(0, 10),
      'cache says': cached,
      'CLASS': swapped ? `NAME-ORDER -> ${swapped}`
        : /help|scoring|how to play|chart/i.test(String(r.fighter)) ? 'JUNK'
        : cached === 'NOT CACHED' ? 'UNKNOWN — not cached, NOT evidence'
        : 'FOREIGN',
    });
  }

  console.log('%c[ghost-survey] READ-ONLY', 'font-weight:bold;font-size:13px',
    `${out.length} row(s) whose fighter is not on their event's settled roster · ${rows.length} rows scanned`);
  console.table(out);
  const cls = {};
  for (const o of out) cls[String(o.CLASS).split(' ->')[0]] = (cls[String(o.CLASS).split(' ->')[0]] || 0) + 1;
  console.log('  by class:', cls);
  console.log('  FOREIGN + JUNK are deletion candidates. NAME-ORDER wants an alias.');
  console.log('  UNKNOWN means the fighter is not in the cache — that is "not recently fetched",');
  console.log('  NOT "not on the card". 238 of 249 previous orphans were exactly this.');
})();
