// ── GLOW-UP 665 · is a UFCStats fight page final? ────────────────────────────
// On fight night the event page flags a bout as finished a minute or two before
// its fight page has caught up. In that window the fight page can show the two
// names (and even the round) with no W/L, no method and an empty or all-zero
// stats table, and every stat parsed from it reads 0. The settle must not grade
// from such a page: on Moicano vs. Nolan (Oct. 31, 2026) it did, and F8's SS,
// FP and KO legs graded against zeros.
//
// A page is FINAL when both fighters' result (W/L/D/NC) is posted, the method is
// posted, and the Totals table carries real "X of Y" values for both fighters
// that aren't all zero attempts. Zero attempts is accepted only for a fight
// that lasted under 30 seconds, where it can be true.
//
// Pure: the background's fetchFightDetails hands in the page.

/** The page's W/L/D/N letters for the two fighters, in page order. */
export function fightPageStatuses(html: string): string[] {
  return [...String(html || '').matchAll(/person-status[^>]*>\s*([WLDN])/gi)].slice(0, 2).map(m => m[1].toUpperCase());
}

export function fightPageFinal(html: string): boolean {
  const h = String(html || '');
  const statuses = fightPageStatuses(h);
  if (statuses.length < 2) return false;
  // The method sits in its own tag after the label. Read that tag, so an empty
  // one doesn't fall through to the next label ("Round:") and pass as a method.
  const strict = h.match(/Method:\s*<\/i>\s*<i[^>]*>([^<]*)<\/i>/i);
  const loose = h.match(/Method:[^<]*<\/i>\s*(?:<[^>]*>\s*)*([A-Za-z][^<\n]*)/i);
  const method = (strict ? strict[1] : loose ? loose[1] : '').trim();
  if (!method || /^(Round|Time|Referee|Details)\b/i.test(method)) return false;
  const round = h.match(/Round:[^<]*<\/i>\s*(?:<[^>]*>\s*)*(\d+)/i);
  const time = h.match(/Time:[^<]*<\/i>\s*(?:<[^>]*>\s*)*(\d+):(\d+)/i);
  const mins = round && time ? (Number(round[1]) - 1) * 5 + Number(time[1]) + Number(time[2]) / 60 : NaN;
  // Totals: the first <tbody>, its first row, one <td> per column; each cell holds
  // the two fighters' values in <p> tags. Columns: fighter, KD, Sig.Str, Sig.Str %, Total str, TD, …
  const tbody = h.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || '';
  const row = tbody.match(/<tr[^>]*>([\s\S]*?)<\/tr>/i)?.[1] || '';
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1]);
  const val = (cell: string | undefined, i: number): string => (cell || '')
    .split(/<\/p>|<br\s*\/?>/i).map(s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)[i] ?? '';
  let attempts = 0;
  for (let i = 0; i < 2; i++) {
    const sig = val(cells[2], i).match(/(\d+)\s+of\s+(\d+)/);
    const tot = val(cells[4], i).match(/(\d+)\s+of\s+(\d+)/);
    if (!sig || !tot) return false;
    attempts += Number(tot[2]) || 0;
  }
  return attempts > 0 || (Number.isFinite(mins) && mins < 0.5);
}

// ── PASS 1113 · find the fight page's tables by what they are, not by count ──
// The settle read the Totals, the per-round Totals and the Significant Strikes
// tables as <tbody> number 0, 1 and 2. Around Nov. 21, 2026 UFCStats began
// giving each round its own header <tbody> ("Round 1") ahead of its data, so
// <tbody> 1 became that header (no <td>, every round 1 strike read 0) and
// <tbody> 2 became round 1's data (read as body and leg strikes). Every R1 SS
// result on Prochazka vs. Stirling's five-round fights and all of Adesanya vs.
// Kopylov's settled as 0. This finds each table by its contents, the way the
// fighter-history parser (analyzer/parsers.ts) always has, so either layout reads.

/** First data row (<td> cells, no <th>) of a table's HTML, or ''. */
function firstDataRow(tableHtml: string): string {
  for (const r of tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    if (r[1].includes('<td') && !r[1].includes('<th')) return r[1];
  }
  return '';
}

/** The rows the settle reads, each the inner HTML of one <tr> holding both fighters:
 *  `totals` (all rounds: KD, Sig.Str, Total str, TD, Sub, Rev, Ctrl), `r1` (round 1
 *  of the per-round Totals, same columns) and `sig` (Significant Strikes: Sig.Str,
 *  %, Head, Body, Leg, …). '' when the page has no such table. */
export function fightPageRows(html: string): { totals: string; r1: string; sig: string } {
  const h = String(html || '');
  const tables = [...h.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/gi)].map(m => ({ open: m[0].slice(0, m[0].indexOf('>') + 1), body: m[1] }));
  const headers = (t: string): string[] => [...(t.match(/<thead[^>]*>([\s\S]*?)<\/thead>/i)?.[1] || '').matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)]
    .map(x => x[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase());
  const isSig = (t: string): boolean => { const hs = headers(t); return hs.includes('head') && hs.includes('body') && hs.includes('leg'); };
  const isTotals = (t: string): boolean => { const hs = headers(t); return hs.includes('kd') && hs.includes('ctrl'); };
  // The per-round tables carry js-fight-table; the first of them is the Totals one.
  const perRound = tables.filter(t => /js-fight-table/.test(t.open));
  const totalsT = tables.find(t => !/js-fight-table/.test(t.open) && isTotals(t.body));
  const r1T = perRound.find(t => isTotals(t.body)) || perRound[0];
  const sigT = tables.find(t => !/js-fight-table/.test(t.open) && isSig(t.body));
  if (totalsT || r1T || sigT) {
    return { totals: totalsT ? firstDataRow(totalsT.body) : '', r1: r1T ? firstDataRow(r1T.body) : '', sig: sigT ? firstDataRow(sigT.body) : '' };
  }
  // No recognisable tables: the old layout's order, data <tbody>s only.
  const data = [...h.matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/gi)].map(m => m[1]).filter(b => b.includes('<td'));
  return { totals: firstDataRow(data[0] || ''), r1: firstDataRow(data[1] || ''), sig: firstDataRow(data[2] || '') };
}
