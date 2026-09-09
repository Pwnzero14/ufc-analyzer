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
  const DRY = true;                       // <<< set to false to write
  const KEY = 'prop_archive_v1';
  const COUNT_PROPS = new Set(['ss', 'ss_r1', 'td', 'kd', 'ss_body', 'ss_leg']);

  const all = await new Promise((r) => chrome.storage.local.get(null, r));
  const rows = Array.isArray(all[KEY]) ? all[KEY] : [];
  console.log('%c[dismiss-backfill]', 'font-weight:bold;font-size:13px',
    DRY ? 'DRY RUN — writes nothing' : 'WRITE MODE', `${rows.length} rows`);

  const proven = [], ambiguous = [];
  for (const r of rows) {
    const line = Number(r?.line), result = Number(r?.result);
    if (!Number.isFinite(line) || !Number.isFinite(result) || result !== line) continue;
    if (r.dismissed === true) continue;                    // already flagged
    const pt = String(r.propType ?? '').toLowerCase();
    if (COUNT_PROPS.has(pt) && !Number.isInteger(result)) proven.push(r);
    else ambiguous.push(r);
  }

  console.log(`  result === line and unflagged: ${proven.length + ambiguous.length}`);
  console.log(`%c  PROVEN synthetic (fractional count prop): ${proven.length}`, 'color:#d29922;font-weight:bold');
  console.table(proven.map((r) => ({ fighter: r.fighter, propType: r.propType, result: Number(r.result),
    platform: r.platform ?? null, event: String(r.event ?? '').slice(0, 30), date: String(r.date ?? '').slice(0, 10) })));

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

  if (!proven.length) { console.log('  nothing to flag.'); return; }
  if (DRY) { console.log('%c  DRY RUN — set DRY = false to write these.', 'color:#58a6ff;font-weight:bold'); return; }

  const mark = all['last_ledger_backup_v1'];
  const ageH = mark && mark.at ? (Date.now() - mark.at) / 3600000 : Infinity;
  if (!(ageH < 2)) {
    console.error('%c  NO RECENT BACKUP — run snippets/2026-09-06_STEP1_backup.js first.', 'color:#f85149;font-weight:bold');
    console.error(mark ? `  newest backup is ${ageH.toFixed(1)}h old; need < 2h` : '  no backup marker at all');
    return;
  }

  for (const r of proven) r.dismissed = true;
  const err = await new Promise((res) => chrome.storage.local.set({ [KEY]: rows }, () => res(chrome.runtime.lastError || null)));
  if (err) { console.error('%c  WRITE REJECTED:', 'color:#f85149;font-weight:bold', err.message || err); return; }

  const chk = await new Promise((r) => chrome.storage.local.get([KEY], r));
  const after = (Array.isArray(chk[KEY]) ? chk[KEY] : []).filter((r) => r?.dismissed === true).length;
  console.log(`  read-back: ${after} rows now carry dismissed (expected >= ${proven.length})`);
  console.log(after >= proven.length
    ? '%c  VERIFIED.' : '%c  WRITE DID NOT PERSIST as expected.',
    after >= proven.length ? 'color:#3fb950;font-weight:bold' : 'color:#f85149;font-weight:bold');
})();
