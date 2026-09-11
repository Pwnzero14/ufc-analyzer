/*
 * STEP 3 — READ-ONLY verification of the three Betr slips. Writes nothing.
 *
 * The write reported 42 legs / 15 slips, which proves the records LANDED.
 * It does not prove they will GRADE. A placed leg only grades if a
 * line-bearing archive row for that fighter survives to settle; three stacked
 * layers have each silently dropped that in the past, and the failure is
 * invisible until the card is over and the leg just sits there pending
 * forever. Friday is the last point at which that is fixable.
 *
 * So this checks four things the commit could not:
 *   1. the three legs are readable back with the right lines, no stake, and
 *      the |betr suffix intact
 *   2. all three slips are present AND A and C both survived as separate rows
 *   3. every leg's fighter matches a fighter on the current card by the same
 *      surname-token rule the app joins on — this is the ghost check
 *   4. an FP archive row exists for each of the three, so there is something
 *      for the settle pass to grade against
 *
 * Paste into the ANALYZER page console after the reload.
 */
(async () => {
  'use strict';
  const EV = 'noche ufc: silva vs. delgado';
  const KEYS = ['Jean Silva|over|fp|betr', 'Tommy Gantt|over|fp|betr', 'David Martinez|under|fp|betr'];
  const WANT = [['Jean Silva', 91.5, 'OVER'], ['Tommy Gantt', 97.5, 'OVER'], ['David Martinez', 87.5, 'UNDER']];

  const all = await new Promise((r) => chrome.storage.local.get(null, r));
  const norm = (v) => String(v ?? '').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const surnames = (v) => new Set(norm(v).split(' ').filter((t) => t.length > 2));
  const shareToken = (a, b) => { const B = surnames(b); return [...surnames(a)].some((t) => B.has(t)); };

  const L = [];
  let fail = 0;
  const ok = (cond, msg) => { L.push(`  ${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) fail++; };

  L.push('=== 1. LEGS read back ===');
  const legs = (all['best_picks_placed_v1'] || {})[EV] || {};
  for (const [i, k] of KEYS.entries()) {
    const r = legs[k];
    const [name, line, dir] = WANT[i];
    if (!r) { ok(false, `${k} — MISSING`); continue; }
    ok(r.name === name && r.line === line && r.dir === dir && r.book === 'betr',
      `${k} — ${r.name} ${r.dir} ${r.line} @ ${r.book}`);
    ok(r.stake === undefined && r.payout === undefined,
      `${k} — carries no stake/payout (money lives on the parlay)`);
  }
  L.push(`  total legs on event: ${Object.keys(legs).length}`);

  L.push('');
  L.push('=== 2. SLIPS, and A/C both survived ===');
  const slips = (all['parlay_placed_v1'] || {})[EV] || [];
  const betrSlips = slips.filter((p) => (p.legs || []).some((l) => l.book === 'betr'));
  ok(betrSlips.length === 3, `3 Betr slips present (found ${betrSlips.length} of ${slips.length} total)`);
  for (const p of betrSlips) {
    L.push(`     ${p.legs.length}-leg  $${p.stake} -> $${p.payout}  ${new Date(p.placedAt).toLocaleString()}  id=${p.id}`);
  }
  const twoLeg = betrSlips.filter((p) => p.legs.length === 2);
  ok(twoLeg.length === 2, `both 2-pick slips survived the signature collision (found ${twoLeg.length})`);
  ok(new Set(twoLeg.map((p) => p.stake)).size === twoLeg.length,
    'the two 2-picks are distinguishable by stake ($25 vs $75)');
  const money = betrSlips.reduce((n, p) => n + (Number(p.stake) || 0), 0);
  L.push(`  total staked across the three: $${money}  (expected $125)`);

  L.push('');
  L.push('=== 3. GHOST CHECK — does each leg join a fighter on the card? ===');
  const card = all['upcoming_ufc_card'];
  const roster = [];
  for (const f of (Array.isArray(card?.fighters) ? card.fighters : [])) { roster.push(f.f1, f.f2); }
  for (const [name] of WANT) {
    const hit = roster.find((r) => shareToken(r, name));
    ok(!!hit, `${name} -> card row ${hit ? `"${hit}"` : 'NO MATCH — this leg will ghost'}`);
  }

  L.push('');
  L.push('=== 4. GRADEABILITY — is there an FP archive row to settle against? ===');
  const arch = all['prop_archive_v1'] || all['prop_line_archive_v1'] || null;
  const rows = Array.isArray(arch) ? arch : (arch && typeof arch === 'object' ? Object.values(arch).flat() : []);
  if (!rows.length) {
    L.push('  (no archive rows readable under the keys tried — listing candidates)');
    L.push('  ' + Object.keys(all).filter((k) => /archive/i.test(k)).join(', '));
  } else {
    for (const [name] of WANT) {
      const mine = rows.filter((r) => r && shareToken(r.fighter || r.name, name)
        && /fp|fantasy/i.test(String(r.propType || r.stat || ''))
        && norm(r.event) === norm(EV));
      const books = [...new Set(mine.map((r) => r.book || r.platform).filter(Boolean))];
      ok(mine.length > 0, `${name} — ${mine.length} FP archive row(s) on this event${books.length ? ` [${books.join(', ')}]` : ''}`);
    }
  }

  L.push('');
  L.push(fail === 0
    ? 'ALL CHECKS PASS — the three slips and their legs are recorded and joinable.'
    : `${fail} CHECK(S) FAILED — see above. window.__betrUndo() still works if that tab is open.`);
  console.log(L.join('\n'));
})();
