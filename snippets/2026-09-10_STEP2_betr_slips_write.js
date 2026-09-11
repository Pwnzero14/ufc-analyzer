/*
 * STEP 2 of 2 — records three Betr slips placed 2026-09-10 on Noche UFC.
 *
 * PASTING THIS WRITES NOTHING. It plans, prints the plan, and stops.
 * Only window.__betrCommit() writes, and it stashes an in-session undo first.
 * Click the app's own BACKUP button before committing anyway: the undo below
 * dies with the tab, the backup does not.
 *
 * EVERY VALUE HERE WAS DUMPED FROM STORAGE, NOT TYPED FROM THE SCREENSHOTS.
 * What the dump changed:
 *
 *  1. NAMES. Betr renders "J. Silva" / "T. Gantt" / "D. Martinez" on the slip.
 *     The store holds "Jean Silva" / "Tommy Gantt" / "David Martinez". Written
 *     as stored, or the leg never joins its archive row and silently never
 *     grades.
 *
 *  2. OPPONENTS come from the CARD PAIRING, not from lines_betr — a deliberate
 *     departure from "clone the opponent from the book you are recording",
 *     because Betr's copy is unusable for two of the three: it holds
 *     "Jose Miguel Delgado" where the card and all 39 existing legs on this
 *     event say "Jose Delgado", and it holds NULL for Martinez. opponentRaw is
 *     only ever compared leg-to-leg (analyzer.ts:11410), never to the archive,
 *     so internal consistency is the whole requirement and the pairing wins.
 *
 *  3. TWO OF THE THREE LINES ARE NOT THE BOARD LINES.
 *        Silva    entry  91.5   board now  96.5
 *        Gantt    entry  97.5   board now 101.5
 *        Martinez entry  87.5   board now  87.5
 *     The two that differ are both OVERs and both are LOWER than the board;
 *     the one that matches is the UNDER. That is the Mystery Multiplier
 *     signature, not line movement and not a misread — a boosted pick-em OVER
 *     is priced at an EASIER number. Either way the rule is the same: record
 *     the ENTRY line. The board line is a fact about today, not about the bet.
 *
 *  4. BARE KEY COLLISION. "Tommy Gantt|over|fp" is ALREADY TAKEN by a Pick6
 *     leg at 106.5. All three legs therefore carry the |betr suffix, which is
 *     also what keeps them distinct from the Pick6 Silva 96.5 and Martinez
 *     84.5 legs already sitting on this event.
 *
 *  5. NO STAKE OR PAYOUT ON THE LEGS. Money lives on the parlay; a leg that
 *     rides inside one must stay blank or the ledger counts it twice
 *     (analyzer.ts:521).
 *
 * AND THE ONE THAT NEEDED A DECISION — slips A and C are the SAME two legs at
 * the SAME lines on the SAME book. persistPlacedParlay would reject the second
 * as a duplicate: its signature is fighter|stat|dir|book|line sorted+joined,
 * and leg COUNT, the thing that normally separates two slips, is 2 for both.
 * They are not a duplicate. Different entry IDs, five minutes apart, $25 and
 * $75. So this writes them directly and dedupes on (signature + stake + payout)
 * instead, which keeps them apart while still making a second paste of this
 * snippet a no-op.
 */
(async () => {
  'use strict';

  const EV = 'noche ufc: silva vs. delgado';   // dumped from both stores
  const D = (h, m) => new Date(2026, 8, 10, h, m, 0, 0).getTime();

  // Three unique legs. book/bookLabel/dir/source/statLabel copied from the
  // stored sample record shape (Brandon Moreno|over|fp|pick6).
  const mk = (name, dir, line, opp) => ({
    key: `${name}|${dir.toLowerCase()}|fp|betr`,
    name, pretty: name,
    dir, source: 'fp', statLabel: 'FP',
    line, book: 'betr', bookLabel: 'Betr',
    opponent: opp, opponentRaw: opp,
    clip: `${name} ${dir} ${line} FP @ Betr (vs ${opp})`,
  });
  const SILVA = mk('Jean Silva', 'OVER', 91.5, 'Jose Delgado');
  const GANTT = mk('Tommy Gantt', 'OVER', 97.5, 'Drakkar Klose');
  const MARTINEZ = mk('David Martinez', 'UNDER', 87.5, 'Dan Ige');

  // A parlay leg is the same record minus the placed-store-only fields.
  const pl = (l) => ({
    fighter: l.name, opponent: l.opponent, dir: l.dir, stat: l.source,
    statLabel: l.statLabel, line: l.line, book: l.book, bookLabel: l.bookLabel,
  });

  // B's submit time was not on the screenshot. 12:06 sits between the two that
  // were, which is right for ordering and for the days-early chip; the minute
  // is display only. Flagged rather than passed off as read.
  const SLIPS = [
    { tag: 'A  2-pick 3x  (Mystery Multiplier)', legs: [SILVA, GANTT], stake: 25, payout: 75, at: D(12, 9) },
    { tag: 'B  3-pick 6x  (time assumed 12:06)', legs: [SILVA, MARTINEZ, GANTT], stake: 25, payout: 150, at: D(12, 6) },
    { tag: 'C  2-pick 3x  entry 6aa2d521...', legs: [GANTT, SILVA], stake: 75, payout: 225, at: D(12, 4) },
  ];

  const store = await new Promise((r) => chrome.storage.local.get(
    ['best_picks_placed_v1', 'parlay_placed_v1'], r));
  const placed = store['best_picks_placed_v1'] || {};
  const parlays = store['parlay_placed_v1'] || {};

  if (!placed[EV] || !parlays[EV]) {
    console.error(`[betr-entry] ABORT — "${EV}" is missing from one of the stores. Nothing written.`);
    return;
  }

  const sigOf = (ls) => ls
    .map((l) => `${l.fighter.toLowerCase()}|${l.stat}|${String(l.dir).toLowerCase()}|${l.book ?? ''}|${l.line ?? ''}`)
    .sort().join(',');

  const out = [];
  out.push('[betr-entry] DRY RUN — nothing written yet');
  out.push(`event: "${EV}"  (${Object.keys(placed[EV]).length} legs, ${parlays[EV].length} slips right now)`);
  out.push('');
  out.push('LEGS -> placed ledger');
  const newLegs = [];
  for (const l of [SILVA, GANTT, MARTINEZ]) {
    if (placed[EV][l.key]) { out.push(`  SKIP  ${l.key}   (already present)`); continue; }
    const bare = l.key.replace('|betr', '');
    const taken = placed[EV][bare];
    newLegs.push(l);
    out.push(`  ADD   ${l.key}`);
    out.push(`          ${l.clip}`);
    if (taken) out.push(`          bare key "${bare}" is taken by ${taken.book} @ ${taken.line} — the suffix is doing real work`);
  }

  out.push('');
  out.push('SLIPS -> parlay ledger');
  const newSlips = [];
  for (const s of SLIPS) {
    const legs = s.legs.map(pl);
    const sig = sigOf(legs);
    const clash = parlays[EV].find((p) => sigOf(p.legs || []) === sig
      && Number(p.stake) === s.stake && Number(p.payout) === s.payout);
    if (clash) { out.push(`  SKIP  ${s.tag}   (already present, id ${clash.id})`); continue; }
    const twin = parlays[EV].find((p) => sigOf(p.legs || []) === sig);
    newSlips.push({ ...s, legs });
    out.push(`  ADD   ${s.tag}`);
    out.push(`          $${s.stake} -> $${s.payout} total return   ${new Date(s.at).toLocaleString()}`);
    for (const l of legs) out.push(`          ${l.fighter} ${l.dir} ${l.line} ${l.statLabel}`);
    if (twin) out.push(`          NOTE: same signature as slip ${twin.id} — written anyway, this is the second entry`);
  }

  const AC = SLIPS.filter((s) => s.legs.length === 2).map((s) => sigOf(s.legs.map(pl)));
  out.push('');
  out.push(`A/C signature check: ${AC[0] === AC[1]
    ? 'IDENTICAL as expected — both still written, separated by stake'
    : 'DIFFER — unexpected, re-read the slips before committing'}`);
  out.push('');
  out.push(newLegs.length || newSlips.length
    ? `Run  window.__betrCommit()  to write ${newLegs.length} leg(s) and ${newSlips.length} slip(s).`
    : 'Nothing to do — everything is already recorded.');
  console.log(out.join('\n'));

  window.__betrCommit = async () => {
    const undo = await new Promise((r) => chrome.storage.local.get(
      ['best_picks_placed_v1', 'parlay_placed_v1'], r));
    window.__betrUndo = () => new Promise((r) => chrome.storage.local.set(undo, () => {
      console.log('[betr-entry] rolled back to the pre-write state. Reload the page.');
      r();
    }));

    const p = { ...(undo['best_picks_placed_v1'] || {}) };
    p[EV] = { ...(p[EV] || {}) };
    for (const l of newLegs) p[EV][l.key] = { ...l, placedAt: SLIPS[0].at };

    const q = { ...(undo['parlay_placed_v1'] || {}) };
    q[EV] = [...(q[EV] || [])];
    for (const s of newSlips) {
      q[EV].push({
        id: `${s.at}_${Math.random().toString(36).slice(2, 7)}`,
        placedAt: s.at, legs: s.legs, stake: s.stake, payout: s.payout,
      });
    }
    q[EV].sort((a, b) => (Number(b.placedAt) || 0) - (Number(a.placedAt) || 0));

    await new Promise((r) => chrome.storage.local.set(
      { best_picks_placed_v1: p, parlay_placed_v1: q }, r));
    console.log(`[betr-entry] WROTE ${newLegs.length} leg(s), ${newSlips.length} slip(s).`);
    console.log(`[betr-entry] event now holds ${Object.keys(p[EV]).length} legs / ${q[EV].length} slips.`);
    console.log('[betr-entry] window.__betrUndo() reverts this, until you close the tab. Reload to see it.');
  };
})();
