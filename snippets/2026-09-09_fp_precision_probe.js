/*
 * READ-ONLY. Writes nothing. Answers ONE question: which archive rows are not
 * at their storage precision, and which propType do they belong to?
 *
 * Context: after the archiveFP fix, a reload + Repair should have reported 0.
 * It reported 26. Rather than replicate healArchiveFromCache's logic here (a
 * copy would drift from it — the exact failure dev/repair_dryrun.js exists to
 * avoid), this just CHARACTERISES the stored data:
 *
 *   Fantasy / Fantasy_PP  must be 1dp   (archiveFP)
 *   ctrl / Control        must be 2dp
 *   FightTime             must be 2dp
 *   SS / SS_R1 / TD / KD  must be integers
 *
 * A row outside its contract was written by something that does not honour it.
 * The propType and the event tell us WHICH producer.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(['prop_archive_v1'], r));
  const rows = Array.isArray(all['prop_archive_v1']) ? all['prop_archive_v1'] : [];
  console.log('%c[fp-precision] READ-ONLY', 'font-weight:bold;font-size:13px', `${rows.length} rows`);

  const dp = (v) => { const s = String(v); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };
  const CONTRACT = { fantasy: 1, fantasy_pp: 1, ctrl: 2, control: 2, fighttime: 2,
                     ss: 0, ss_r1: 0, td: 0, kd: 0, ss_body: 0, ss_leg: 0 };

  const bad = [];
  const byType = {};
  for (const r of rows) {
    const v = Number(r?.result);
    if (!Number.isFinite(v)) continue;
    const pt = String(r.propType ?? '').toLowerCase();
    const max = CONTRACT[pt];
    if (max === undefined) continue;
    const d = dp(v);
    byType[pt] = byType[pt] || { rows: 0, overPrecision: 0, maxDp: 0 };
    byType[pt].rows++;
    if (d > byType[pt].maxDp) byType[pt].maxDp = d;
    if (d > max) {
      byType[pt].overPrecision++;
      bad.push({ fighter: r.fighter, event: String(r.event ?? '').slice(0, 34),
                 date: r.date, propType: r.propType, result: v, dp: d, 'allowed dp': max });
    }
  }

  console.log('  per propType — rows / over-precision / deepest decimals seen:');
  console.table(Object.entries(byType).map(([pt, s]) => ({
    propType: pt, rows: s.rows, 'OVER precision': s.overPrecision,
    'deepest dp': s.maxDp, contract: CONTRACT[pt],
  })));

  console.log(`  rows outside their contract: ${bad.length}`);
  if (bad.length) {
    console.table(bad.slice(0, 40));
    const evs = {};
    for (const b of bad) evs[b.event] = (evs[b.event] || 0) + 1;
    console.log('  by event:', evs);
    const pts = {};
    for (const b of bad) pts[b.propType] = (pts[b.propType] || 0) + 1;
    console.log('  by propType:', pts);
  } else {
    console.log('%c  every row is at its storage precision.', 'color:#3fb950');
  }
})();
