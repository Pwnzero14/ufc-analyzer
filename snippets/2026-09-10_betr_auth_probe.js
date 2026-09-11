/*
 * READ-ONLY. Writes nothing. RUN IN THE SERVICE WORKER CONSOLE.
 *
 * Betr's GraphQL endpoint now answers 401. The current fetch sends no
 * credentials at all — only Origin and Referer headers:
 *
 *     [UFC Auto-Scrape] betr: no data — 401
 *
 * Underdog already solves exactly this with `credentials: 'include'`
 * (background.ts:2461), riding the user's logged-in session cookie. An
 * extension fetch with host_permissions bypasses CORS, so the cookie attaches.
 *
 * BUT that only works if Betr's session lives in a COOKIE scoped to .betr.app.
 * If they use a bearer token in the page's localStorage instead, credentials
 * changes nothing and the fix is different. Those two look identical from the
 * outside — both are 401 — so this tests both before any code changes.
 *
 * A: current behaviour        expect 401 (confirms the baseline)
 * B: credentials: 'include'   if this returns data, the fix is one line
 * C: what cookies exist       names only, never values, so the scope question
 *                             is answerable without handling a secret
 */
(async () => {
  'use strict';
  const ENDPOINT = 'https://api.fantasy.betr.app/graphql';
  const QUERY = `query LeagueUpcomingEvents($league: League!) {
  getUpcomingEventsV2(league: $league) { id name date status }
}`;
  const payload = JSON.stringify({ query: QUERY, variables: { league: 'UFC' } });
  const headers = {
    'content-type': 'application/json',
    Origin: 'https://picks.betr.app',
    Referer: 'https://picks.betr.app/',
  };

  const run = async (label, init) => {
    try {
      const res = await fetch(ENDPOINT, { method: 'POST', headers, body: payload, ...init });
      let body = null;
      try { body = await res.json(); } catch { /* non-JSON */ }
      const n = Array.isArray(body?.data?.getUpcomingEventsV2) ? body.data.getUpcomingEventsV2.length : null;
      console.log(
        `%c  ${label}`, 'font-weight:bold',
        `HTTP ${res.status}`,
        n !== null ? `· ${n} events` : '',
        body?.errors?.length ? `· error: ${String(body.errors[0]?.message).slice(0, 120)}` : ''
      );
      return { status: res.status, events: n };
    } catch (e) {
      console.warn(`  ${label} threw:`, e);
      return { status: 'threw', events: null };
    }
  };

  console.log('%c[betr-auth] READ-ONLY', 'font-weight:bold;font-size:13px');
  const a = await run('A · no credentials (current code)  ', {});
  const b = await run("B · credentials: 'include'         ", { credentials: 'include' });

  // C — cookie SCOPE only. Names and domains, never values: the question is
  // whether a session cookie reaches api.fantasy.betr.app, not what it says.
  try {
    const cookies = await chrome.cookies.getAll({ domain: 'betr.app' });
    console.log(`  cookies visible for betr.app: ${cookies.length}`);
    console.table(cookies.map((c) => ({
      name: c.name,
      domain: c.domain,
      hostOnly: c.hostOnly,
      secure: c.secure,
      sameSite: c.sameSite,
      'reaches api.fantasy.betr.app': (!c.hostOnly && c.domain.replace(/^\./, '') === 'betr.app') ? 'YES' : 'no',
    })));
  } catch (e) {
    console.warn('  cookie read unavailable (needs the "cookies" permission):', e?.message || e);
  }

  console.log('');
  if (b.events !== null && b.status === 200) {
    console.log("%c  VERDICT: credentials:'include' works. One-line fix in fetchBetrFromBackground.", 'color:#3fb950;font-weight:bold');
  } else if (a.status === 401 && b.status === 401) {
    console.log('%c  VERDICT: still 401 WITH credentials.', 'color:#d29922;font-weight:bold');
    console.log('     The session is not a cookie the worker can send — most likely a bearer');
    console.log('     token held in the picks.betr.app page. That needs a different fix, and');
    console.log('     the manual store (lines_betr_manual_v1) remains the documented fallback.');
  } else {
    console.log('%c  VERDICT: inconclusive — see the statuses above.', 'color:#d29922;font-weight:bold');
  }
})();
