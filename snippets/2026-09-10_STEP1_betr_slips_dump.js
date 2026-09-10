/*
 * STEP 1 of 3 — READ-ONLY. Writes nothing.
 *
 * Recording three Betr slips placed 2026-09-10, all on Noche UFC:
 *
 *   A  2-pick  3x   $25 -> $75    12:09 PM   (Mystery Multiplier promo)
 *        J. Silva   OVER  91.5 FP
 *        T. Gantt   OVER  97.5 FP
 *   B  3-pick  6x   $25 -> $150   (time not shown)
 *        J. Silva   OVER  91.5 FP
 *        D. Martinez UNDER 87.5 FP
 *        T. Gantt   OVER  97.5 FP
 *   C  2-pick  3x   $75 -> $225   12:04 PM   entry 6aa2d521888a39bc5956f84a
 *        T. Gantt   OVER  97.5 FP
 *        J. Silva   OVER  91.5 FP
 *
 * *** A AND C ARE THE SAME TWO LEGS AT THE SAME LINES. ***
 * The parlay dedupe signature is fighter|stat|dir|book|line sorted+joined, so
 * A and C produce an IDENTICAL signature and a signature check would silently
 * drop one. They are two real wagers — different entry IDs, different stakes
 * ($25 and $75), five minutes apart. Leg COUNT usually separates slips; here it
 * does not. The write must skip the signature test for these two and say so.
 *
 * Everything else this prints is a thing the write must not guess:
 *   · the event key (LOWERCASED event name — dumped, never constructed)
 *   · canonical fighter spellings as the PLACED store holds them
 *   · Betr's opponent format — Pick6 stores a bare surname, Underdog the full
 *     name; copying the wrong one ghosts the leg at settle
 *   · whether the bare leg keys are already taken by another book, which
 *     decides if a |betr suffix is needed
 *   · whether Betr actually posted 91.5 / 97.5 / 87.5 FP for these three
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const WANT = ['silva', 'gantt', 'martinez'];
  const all = await new Promise((r) => chrome.storage.local.get(null, r));
  const norm = (v) => String(v ?? '').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const hit = (v) => { const t = norm(v).split(' '); return WANT.some((w) => t.includes(w)); };
  const L = [];

  L.push('=== EVENT KEYS (dump, never construct) ===');
  L.push('placed : ' + JSON.stringify(Object.keys(all['best_picks_placed_v1'] || {})));
  L.push('parlay : ' + JSON.stringify(Object.keys(all['parlay_placed_v1'] || {})));
  const card = all['upcoming_ufc_card'];
  L.push('upcoming_ufc_card.eventName = ' + JSON.stringify(card?.eventName ?? card?.name ?? null));

  L.push('');
  L.push('=== CARD PAIRINGS (array is UFCFight[] — filter on f1/f2, NOT name) ===');
  for (const f of (Array.isArray(card?.fighters) ? card.fighters : [])) {
    if (hit(f?.f1) || hit(f?.f2)) L.push(`  ${f.f1}  VS  ${f.f2}   (${f.scheduledRounds ?? '?'}R)`);
  }

  L.push('');
  L.push('=== BETR ROWS — clone name + opponent from HERE ===');
  const betr = all['lines_betr'];
  const brows = Array.isArray(betr?.fighters) ? betr.fighters : (Array.isArray(betr) ? betr : []);
  L.push(`  lines_betr holds ${brows.length} fighters`);
  for (const f of brows) {
    const n = f?.name ?? f?.fighter;
    if (!hit(n)) continue;
    L.push(`  name=${JSON.stringify(n)} opponent=${JSON.stringify(f.opponent ?? null)} line_fp=${f.line_fp ?? null} line_ss=${f.line_ss ?? null}`);
  }
  const bman = all['lines_betr_manual_v1'];
  const mrows = Array.isArray(bman?.fighters) ? bman.fighters : [];
  if (mrows.length) L.push(`  (manual store also holds ${mrows.length} rows — fallback only)`);

  L.push('');
  L.push('=== DO THE THREE FP LINES MATCH WHAT BETR POSTED? ===');
  for (const [sn, want] of [['silva', 91.5], ['gantt', 97.5], ['martinez', 87.5]]) {
    const row = brows.find((f) => norm(f?.name ?? f?.fighter).split(' ').includes(sn));
    L.push(`  ${sn.padEnd(9)} slip says ${want}  ·  betr board says ${row ? (row.line_fp ?? 'no fp line') : 'NOT ON BOARD'}`
      + (row && Number(row.line_fp) !== want ? '   <-- DIFFERS, entry line is what we record' : ''));
  }

  L.push('');
  L.push('=== EXISTING LEGS — bare-key collisions decide the |betr suffix ===');
  for (const [ev, legs] of Object.entries(all['best_picks_placed_v1'] || {})) {
    const ents = Object.entries(legs || {});
    L.push(`  "${ev}" — ${ents.length} leg(s)`);
    for (const [k, v] of ents) {
      if (!hit(v?.name) && !hit(k)) continue;
      L.push(`     ${k}  ->  name=${JSON.stringify(v.name)} line=${v.line} book=${JSON.stringify(v.book)} opp=${JSON.stringify(v.opponent)}`);
    }
  }

  L.push('');
  L.push('=== EXISTING PARLAYS on the Noche key (A/C signature collision check) ===');
  const sig = (legs) => (legs || []).map((l) =>
    `${String(l.fighter).toLowerCase()}|${l.stat}|${String(l.dir).toLowerCase()}|${l.book}|${l.line}`).sort().join(',');
  for (const [ev, list] of Object.entries(all['parlay_placed_v1'] || {})) {
    if (!/noche|silva/i.test(ev)) continue;
    L.push(`  "${ev}" — ${(list || []).length} slip(s)`);
    for (const p of (list || [])) L.push(`     ${p.legs?.length}-leg  stake=${p.stake ?? '-'} payout=${p.payout ?? '-'}  sig=${sig(p.legs)}`);
  }

  L.push('');
  L.push('=== ONE SAMPLE LEG (the write clones this SHAPE) ===');
  const anyEv = Object.values(all['best_picks_placed_v1'] || {})[0] || {};
  const sample = Object.entries(anyEv)[0];
  L.push(sample ? `  ${sample[0]}\n  ${JSON.stringify(sample[1], null, 1)}` : '  (no legs stored at all)');

  console.log(L.join('\n'));
})();
