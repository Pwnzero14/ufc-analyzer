/*
 * READ-ONLY. Writes nothing to storage.
 *
 * Betr IS auto-fetched (MODEL v34) — the manual store is only the outage
 * fallback — so "Auto-Fetch does not ping Betr" is a real fault, not the
 * manual-entry design.
 *
 * >>> RUN THIS IN THE SERVICE WORKER CONSOLE, NOT THE ANALYZER PAGE. <<<
 *     chrome://extensions -> UFC Fantasy Lines Grabber -> "service worker"
 * fetchBetrFromBackground lives in background.ts, so every log it writes goes
 * to the worker's console. Looking at the page console is why this can appear
 * to do nothing at all.
 *
 * Re-runs the EXACT query background.ts sends and reports which of the five
 * failure points it hits, because they are indistinguishable from the outside:
 *
 *   1. transport      — fetch throws (offline, blocked, timeout)
 *   2. auth / schema  — body.data missing, body.errors populated
 *   3. no events      — getUpcomingEventsV2 empty, or all FINISHED
 *   4. marketStatus   — projections present but none 'OPENED'  <-- likeliest
 *   5. key rename     — projections OPENED but no SIG_STRIKES / FANTASY_POINTS
 *                       / TAKEDOWNS / FIGHT_TIME, so every fighter parses to
 *                       all-null and the final filter drops them to zero
 *
 * 4 and 5 both end with "0 fighters" and NO warning, because
 * `if (!fresh.length) return ...` exits silently. That is the case this exists
 * to catch.
 */
(async () => {
  'use strict';
  const ENDPOINT = 'https://api.fantasy.betr.app/graphql';
  const QUERY = `query LeagueUpcomingEvents($league: League!) {
  getUpcomingEventsV2(league: $league) {
    id name date status
    ... on TeamVersusEvent {
      teams {
        players {
          id firstName lastName
          projections {
            marketStatus type label key value nonRegularValue
            allowedOptions { outcome }
          }
        }
      }
    }
  }
}`;

  console.log('%c[betr-probe] READ-ONLY', 'font-weight:bold;font-size:13px');

  let res, body;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Origin: 'https://picks.betr.app',
        Referer: 'https://picks.betr.app/',
      },
      body: JSON.stringify({ query: QUERY, variables: { league: 'UFC' } }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    console.error('%c  1. TRANSPORT FAILED —', 'color:#f85149;font-weight:bold', e);
    console.log('     The request never completed. Offline, blocked, or 15s timeout.');
    return;
  }
  console.log(`  HTTP ${res.status} ${res.statusText}`);

  try { body = await res.json(); }
  catch (e) { console.error('  response was not JSON:', e); return; }

  if (body?.errors?.length) {
    console.warn('%c  GraphQL errors:', 'color:#d29922;font-weight:bold');
    body.errors.slice(0, 5).forEach((e, i) => console.warn(`     [${i}] ${e?.message}`));
  }
  if (!body?.data) {
    console.error('%c  2. NO DATA — auth or schema.', 'color:#f85149;font-weight:bold');
    console.log('     background.ts logs "betr: no data" here and gives up.');
    console.log('     If the message mentions a field or type, Betr changed the schema.');
    return;
  }

  const events = Array.isArray(body.data.getUpcomingEventsV2) ? body.data.getUpcomingEventsV2 : [];
  console.log(`  events returned: ${events.length}`);
  console.table(events.map((e) => ({ name: e?.name, date: e?.date, status: e?.status,
    teams: (e?.teams || []).length,
    players: (e?.teams || []).reduce((n, t) => n + (t?.players || []).length, 0) })));

  const live = events.filter((e) => e?.status !== 'FINISHED');
  if (!live.length) {
    console.error('%c  3. NO LIVE EVENTS — every event is FINISHED (or none returned).', 'color:#f85149;font-weight:bold');
    return;
  }

  // 4 + 5: what do the projections actually look like?
  const statuses = {}, keys = {}, types = {};
  let projTotal = 0, opened = 0;
  const WANT = new Set(['FANTASY_POINTS', 'SIG_STRIKES', 'TAKEDOWNS', 'FIGHT_TIME']);
  let openedWanted = 0;
  for (const ev of live) {
    for (const team of ev?.teams || []) {
      for (const p of team?.players || []) {
        for (const pr of p?.projections || []) {
          projTotal++;
          const st = String(pr?.marketStatus ?? '(none)');
          statuses[st] = (statuses[st] || 0) + 1;
          const k = String(pr?.key ?? '(none)').toUpperCase();
          keys[k] = (keys[k] || 0) + 1;
          types[String(pr?.type ?? '(none)')] = (types[String(pr?.type ?? '(none)')] || 0) + 1;
          if (st === 'OPENED') { opened++; if (WANT.has(k)) openedWanted++; }
        }
      }
    }
  }
  console.log(`  projections: ${projTotal} total · ${opened} with marketStatus OPENED`);
  console.log('  marketStatus values seen:', statuses);
  console.log('  projection KEYS seen:', keys);
  console.log('  projection TYPES seen:', types);

  if (projTotal && !opened) {
    console.error('%c  4. NOTHING IS "OPENED" — every projection is skipped.', 'color:#f85149;font-weight:bold');
    console.log('     background.ts skips any projection whose marketStatus is not exactly');
    console.log('     "OPENED". The values above are what Betr is actually sending.');
    return;
  }
  if (opened && !openedWanted) {
    console.error('%c  5. KEY RENAME — none of the four analyzer stats are present.', 'color:#f85149;font-weight:bold');
    console.log('     Expected FANTASY_POINTS / SIG_STRIKES / TAKEDOWNS / FIGHT_TIME.');
    console.log('     Compare against the KEYS list above; the switch falls through to');
    console.log('     default, every fighter parses all-null, and the final filter drops');
    console.log('     them to zero with NO warning.');
    return;
  }

  console.log(`%c  parseable: ${openedWanted} OPENED projections carry an analyzer stat.`, 'color:#3fb950;font-weight:bold');
  console.log('  If Auto-Fetch still stores nothing, the fault is downstream of the parse');
  console.log('  (mergeOrReplaceFighters / reconcileRemovals / StorageService.setLines).');
})();
