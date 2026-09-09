/*
 * READ-ONLY. Writes nothing.
 *
 * 21 SS rows hold a HALF-INTEGER result. Significant strikes are a count, so a
 * result of 50.5 is not a measurement — and .5 is the shape of a LINE. This
 * dumps those rows whole to test the obvious hypothesis: result === line, i.e.
 * a line was written into the result field.
 *
 * Prints every field so the producer can be identified from what IS and ISN'T
 * populated (a settle-written row carries opponent/date; a line-archived row
 * may not). Does NOT assume the hypothesis is right — the point is to see the
 * rows, including the ones that DISAGREE with it.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(['prop_archive_v1'], r));
  const rows = Array.isArray(all['prop_archive_v1']) ? all['prop_archive_v1'] : [];

  const intProps = new Set(['ss', 'ss_r1', 'td', 'kd', 'ss_body', 'ss_leg']);
  const hits = rows.filter((r) => {
    const v = Number(r?.result);
    return Number.isFinite(v) && intProps.has(String(r.propType ?? '').toLowerCase())
      && !Number.isInteger(v);
  });

  console.log('%c[ss-halfint] READ-ONLY', 'font-weight:bold;font-size:13px',
    `${hits.length} non-integer count-prop rows of ${rows.length}`);

  console.table(hits.map((r) => ({
    fighter: r.fighter, propType: r.propType, result: Number(r.result), line: r.line ?? null,
    'result === line': Number(r.result) === Number(r.line) ? 'YES' : '',
    platform: r.platform ?? null, event: String(r.event ?? '').slice(0, 30),
    date: String(r.date ?? '').slice(0, 10), opponent: r.opponent ?? null,
  })));

  const eq = hits.filter((r) => Number(r.result) === Number(r.line)).length;
  console.log(`  result === line on ${eq} of ${hits.length}`);
  const byPlat = {}, byEvent = {}, byProp = {};
  for (const r of hits) {
    byPlat[r.platform ?? '(none)'] = (byPlat[r.platform ?? '(none)'] || 0) + 1;
    byEvent[String(r.event ?? '').slice(0, 30)] = (byEvent[String(r.event ?? '').slice(0, 30)] || 0) + 1;
    byProp[r.propType] = (byProp[r.propType] || 0) + 1;
  }
  console.log('  by platform:', byPlat, '\n  by propType:', byProp, '\n  by event:', byEvent);

  // Is the same fighter+event ALSO stored correctly elsewhere? If a good twin
  // exists, these are duplicate/shadow rows rather than a broken settle.
  const key = (r) => `${String(r.fighter).toLowerCase()}|${String(r.event).toLowerCase()}|${String(r.propType).toLowerCase()}`;
  const twins = hits.map((r) => {
    const sibs = rows.filter((o) => o !== r && key(o) === key(r) && Number.isFinite(Number(o.result)));
    return { fighter: r.fighter, event: String(r.event ?? '').slice(0, 28), bad: Number(r.result),
             'other rows same key': sibs.length,
             'their results': sibs.map((s) => s.result).join(', ') || '—' };
  });
  console.log('  does a correctly-valued twin exist for the same fighter+event+prop?');
  console.table(twins);
})();
