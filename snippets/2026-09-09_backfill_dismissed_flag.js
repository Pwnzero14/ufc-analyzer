/*
 * ⚠ SUPERSEDED — DO NOT RUN. Kept for the diagnosis it produced.
 *
 * The write half of this snippet CANNOT WORK. It writes prop_archive_v1 raw,
 * and the settle that runs on page load read-modify-writes the same key under
 * PropArchiveService's lock, so a console write landing mid-settle is silently
 * overwritten: set() reports no error, chrome.runtime.lastError is null, and
 * the change is simply not there. Proven here — it read back 0 of 28 rows
 * flagged. Exactly the failure that swallowed the alias relabel and the orphan
 * clear before it.
 *
 * REPLACED BY window.backfillDismissedFlag() in analyzer.ts, which goes through
 * PropArchiveService.mutate() and takes the lock:
 *
 *     window.backfillDismissedFlag()        // dry run
 *     window.backfillDismissedFlag(false)   // write
 *
 * The classification logic below is what moved into that function unchanged.
 * The dry-run half was and remains sound — it is what established the
 * 21 proven / 7 inferred / 13 ambiguous split.
 */

/*
 * Backfills the `dismissed` flag onto rows the ✕ DISMISS button synthesised
 * BEFORE the flag existed (analyzer.ts now stamps it at write time).
 *
 * DRY RUN BY DEFAULT. Set DRY = false to write. A write requires a backup
 * marker under 2h old and reads the archive back to prove it persisted — a
 * set() callback fires whether or not the write survived, and a console write
 * can lose the lock race with settle.
 *
 * THE HARD PART IS TELLING SYNTHETIC FROM REAL. Dismiss stamps result = line,
 * but a GENUINE push is also result === line, and nothing distinguishes them
 * after the fact. So this only flags rows that are IMPOSSIBLE as measurements:
 *
 *   SS / SS_R1 / TD / KD / ss_body / ss_leg are COUNTS. A fractional result
 *   cannot be observed. result === line AND fractional => synthesised, proven.
 *
 * Everything else that merely matches result === line is reported as AMBIGUOUS
 * and left alone. Flagging those would assert something not in evidence, and a
 * wrongly-flagged real push silently drops a true measurement out of every hit
 * rate — worse than leaving it unflagged.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const DRY = false;                      // <<< WRITE MODE. Set back to true to re-run the dry run.
  const KEY = 'prop_archive_v1';
  const COUNT_PROPS = new Set(['ss', 'ss_r1', 'td', 'kd', 'ss_body', 'ss_leg']);

  const all = await new Promise((r) => chrome.storage.local.get(null, r));
  const rows = Array.isArray(all[KEY]) ? all[KEY] : [];
  console.log('%c[dismiss-backfill]', 'font-weight:bold;font-size:13px',
    DRY ? 'DRY RUN — writes nothing' : 'WRITE MODE', `${rows.length} rows`);

  const cand = [];
  for (const r of rows) {
    const line = Number(r?.line), result = Number(r?.result);
    if (!Number.isFinite(line) || !Number.isFinite(result) || result !== line) continue;
    if (r.dismissed === true) continue;                    // already flagged
    cand.push(r);
  }

  // TIER 1 — PROVEN. A count prop cannot hold a fractional measurement.
  const proven = cand.filter((r) => COUNT_PROPS.has(String(r.propType ?? '').toLowerCase())
    && !Number.isInteger(Number(r.result)));

  // TIER 2 — INFERRED, and the inference is sound rather than convenient.
  // DISMISS stamps EVERY unresolved row in one pass, and settle matches a
  // fighter+event by NAME: if a fighter's SS failed to match for an event, no
  // propType matched, so every row that fighter has for that event was
  // unresolved at the same moment and was stamped in the same click. So a row
  // sharing fighter+event with a TIER 1 row was dismissed too.
  const nk = (r) => `${String(r.fighter ?? '').toLowerCase()}|${String(r.event ?? '').toLowerCase()}`;
  const provenPairs = new Set(proven.map(nk));
  const inferred = cand.filter((r) => !proven.includes(r) && provenPairs.has(nk(r)));

  const ambiguous = cand.filter((r) => !proven.includes(r) && !inferred.includes(r));

  console.log(`  result === line and unflagged: ${proven.length + ambiguous.length}`);
  console.log(`%c  PROVEN synthetic (fractional count prop): ${proven.length}`, 'color:#d29922;font-weight:bold');
  console.table(proven.map((r) => ({ fighter: r.fighter, propType: r.propType, result: Number(r.result),
    platform: r.platform ?? null, event: String(r.event ?? '').slice(0, 30), date: String(r.date ?? '').slice(0, 10) })));

  console.log(`%c  INFERRED synthetic (shares fighter+event with a proven row): ${inferred.length}`, 'color:#d29922;font-weight:bold');
  console.table(inferred.map((r) => ({ fighter: r.fighter, propType: r.propType, result: Number(r.result),
    platform: r.platform ?? null, event: String(r.event ?? '').slice(0, 30) })));

  console.log(`%c  AMBIGUOUS — left alone: ${ambiguous.length}`, 'color:#8b949e');
  if (ambiguous.length) {
    const byProp = {};
    for (const r of ambiguous) byProp[r.propType] = (byProp[r.propType] || 0) + 1;
    console.log('    by propType:', byProp);
    console.log('    These could be REAL pushes. Flagging one would drop a true');
    console.log('    measurement out of every hit rate, which is worse than leaving it.');
    console.table(ambiguous.slice(0, 20).map((r) => ({ fighter: r.fighter, propType: r.propType,
      result: Number(r.result), line: Number(r.line), event: String(r.event ?? '').slice(0, 30) })));
  }

  const toFlag = [...proven, ...inferred];
  if (!toFlag.length) { console.log('  nothing to flag.'); return; }
  if (DRY) { console.log('%c  DRY RUN — set DRY = false to write tier 1 + tier 2.', 'color:#58a6ff;font-weight:bold'); return; }

  const mark = all['last_ledger_backup_v1'];
  const ageH = mark && mark.at ? (Date.now() - mark.at) / 3600000 : Infinity;
  if (!(ageH < 2)) {
    console.error('%c  NO RECENT BACKUP — run snippets/2026-09-06_STEP1_backup.js first.', 'color:#f85149;font-weight:bold');
    console.error(mark ? `  newest backup is ${ageH.toFixed(1)}h old; need < 2h` : '  no backup marker at all');
    return;
  }

  for (const r of toFlag) r.dismissed = true;
  const err = await new Promise((res) => chrome.storage.local.set({ [KEY]: rows }, () => res(chrome.runtime.lastError || null)));
  if (err) { console.error('%c  WRITE REJECTED:', 'color:#f85149;font-weight:bold', err.message || err); return; }

  const chk = await new Promise((r) => chrome.storage.local.get([KEY], r));
  const after = (Array.isArray(chk[KEY]) ? chk[KEY] : []).filter((r) => r?.dismissed === true).length;
  console.log(`  read-back: ${after} rows now carry dismissed (expected >= ${toFlag.length})`);
  console.log(after >= toFlag.length
    ? '%c  VERIFIED.' : '%c  WRITE DID NOT PERSIST as expected.',
    after >= toFlag.length ? 'color:#3fb950;font-weight:bold' : 'color:#f85149;font-weight:bold');
})();
