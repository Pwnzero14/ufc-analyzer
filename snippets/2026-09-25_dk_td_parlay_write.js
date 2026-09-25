/*
 * Records the DK Sportsbook 4-pick takedown parlay placed 2026-09-25 2:19 PM
 * (DK639259571694148308): $10.60 to pay $444.59 total return, +4094.
 *
 *   Josiah Harrell   UNDER 1.5 TD        (vs Elves Brener)
 *   Raoni Barcelos   5+ TD  = OVER 4.5   (vs Raul Rosas Jr.)   alt line
 *   Rinya Nakamura   MOST TAKEDOWNS      (vs Brady Hiestand)   stat 'td_most'
 *   Ailin Perez      UNDER 3.5 TD        (vs Norma Dumont)
 *
 * Parlay ledger gets all four legs. Placed ledger gets only Harrell and Perez:
 * the analyzer fetches no DK alt-takedown or most-takedowns lines, so those two
 * have no board row to sit against. Placed legs carry no stake (the money is on
 * the parlay; a rider with a stake is counted twice).
 *
 * Paste in the analyzer tab's DevTools console. PASTING WRITES NOTHING: it
 * resolves the event key and stored names from upcoming_ufc_card, prints the
 * plan, and stops. window.__dkCommit() writes; window.__dkUndo() reverts until
 * the tab closes. A second paste after committing is a no-op.
 */
(async () => {
  'use strict';
  const TAG = '[dk-td-parlay]';
  const AT = new Date(2026, 8, 25, 14, 19, 30).getTime();
  const BOOK = 'draftkings_sportsbook', BOOK_LABEL = 'DK Sportsbook';
  const STAKE = 10.6, PAYOUT = 444.59;

  const store = await new Promise((r) => chrome.storage.local.get(
    ['best_picks_placed_v1', 'parlay_placed_v1', 'upcoming_ufc_card'], r));
  const card = store['upcoming_ufc_card'];
  if (!card || !Array.isArray(card.fighters)) { console.error(`${TAG} ABORT: no upcoming_ufc_card in storage. Nothing written.`); return; }

  // Same rule as buildEventDisplayName + bestPicksEventKey in analyzer.ts.
  const last = (s) => s.trim().split(/\s+/).pop() || s;
  const pair = card.fighters.find((f) => f.scheduledRounds === 5) || card.fighters[0];
  const evName = /\bvs\.?\b/i.test(card.event || '') || !pair ? (card.event || '') : `${card.event}: ${last(pair.f1)} vs. ${last(pair.f2)}`;
  let EV = (evName.trim() || 'Unknown Event').toLowerCase();

  // Stored names + opponents come from the card pairing, so legs join the
  // archive rows by the names the archive uses.
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const find = (who) => {
    const w = norm(who).split(' ');
    for (const f of card.fighters) {
      for (const [me, opp] of [[f.f1, f.f2], [f.f2, f.f1]]) {
        const n = norm(me);
        if (w.every((t) => n.includes(t))) return { name: me, opp };
      }
    }
    return null;
  };
  const want = { harrell: 'Josiah Harrell', barcelos: 'Raoni Barcelos', nakamura: 'Rinya Nakamura', perez: 'Ailin Perez' };
  const F = {};
  for (const [k, who] of Object.entries(want)) {
    F[k] = find(who);
    if (!F[k]) { console.error(`${TAG} ABORT: "${who}" is not on the stored card (${card.event}). Nothing written.`); return; }
  }

  const leg = (f, dir, stat, statLabel, line) => ({ fighter: f.name, opponent: f.opp, dir, stat, statLabel, line, book: BOOK, bookLabel: BOOK_LABEL });
  const LEGS = [
    leg(F.harrell, 'UNDER', 'td', 'TD', 1.5),
    leg(F.barcelos, 'OVER', 'td', 'TD', 4.5),
    leg(F.nakamura, 'OVER', 'td_most', 'TD', null),
    leg(F.perez, 'UNDER', 'td', 'TD', 3.5),
  ];
  const placedOf = (l) => ({
    key: `${l.fighter}|${l.dir.toLowerCase()}|td|${BOOK}`,
    name: l.fighter, pretty: l.fighter, dir: l.dir, source: 'td', statLabel: 'TD',
    line: l.line, book: BOOK, bookLabel: BOOK_LABEL,
    opponent: l.opponent, opponentRaw: l.opponent,
    clip: `${l.fighter} ${l.dir} ${l.line} TD @ ${BOOK_LABEL} (vs ${l.opponent})`,
    placedAt: AT,
  });
  const PLACED = [placedOf(LEGS[0]), placedOf(LEGS[3])];

  const placed = store['best_picks_placed_v1'] || {};
  const parlays = store['parlay_placed_v1'] || {};
  // The app can name the event from the lines instead of the card. If a ledger
  // already holds this card under another key, use that one.
  const known = [...new Set([...Object.keys(placed), ...Object.keys(parlays)])];
  if (!known.includes(EV)) {
    const surnames = card.fighters.flatMap((f) => [f.f1, f.f2]).flatMap((n) => norm(n).split(' ').slice(1)).filter((t) => t.length > 3);
    const alt = known.filter((k) => surnames.some((t) => norm(k).split(' ').includes(t)));
    if (alt.length === 1) EV = alt[0];
  }
  const sigOf = (ls) => ls.map((l) => `${String(l.fighter).toLowerCase()}|${l.stat}|${String(l.dir).toLowerCase()}|${l.book ?? ''}|${l.line ?? ''}`).sort().join(',');
  const sig = sigOf(LEGS);
  const slipDup = (parlays[EV] || []).find((p) => sigOf(p.legs || []) === sig);
  const newPlaced = PLACED.filter((p) => !(placed[EV] || {})[p.key]);

  const out = [`${TAG} DRY RUN, nothing written yet`, `event key: "${EV}"  (${Object.keys(placed[EV] || {}).length} placed legs, ${(parlays[EV] || []).length} slips on it now)`];
  if (!known.includes(EV)) out.push(`  NOTE: no ledger has this event yet. Existing keys: ${known.slice(-5).join(' | ') || 'none'}`);
  out.push('', 'PARLAY LEDGER', slipDup ? `  SKIP  already present (id ${slipDup.id})` : `  ADD   4-pick DK  $${STAKE} -> $${PAYOUT}`);
  for (const l of LEGS) out.push(`          ${l.fighter} ${l.stat === 'td_most' ? 'MOST' : `${l.dir} ${l.line}`} ${l.statLabel}  (vs ${l.opponent})`);
  out.push('', 'PLACED LEDGER');
  for (const p of PLACED) out.push(`  ${newPlaced.includes(p) ? 'ADD ' : 'SKIP'}  ${p.clip}`);
  out.push('', newPlaced.length || !slipDup ? 'Run  window.__dkCommit()  to write it.' : 'Nothing to do, everything is already recorded.');
  console.log(out.join('\n'));

  window.__dkCommit = async () => {
    const undo = await new Promise((r) => chrome.storage.local.get(['best_picks_placed_v1', 'parlay_placed_v1'], r));
    window.__dkUndo = () => new Promise((r) => chrome.storage.local.set(undo, () => { console.log(`${TAG} rolled back. Reload the page.`); r(); }));
    const p = { ...(undo['best_picks_placed_v1'] || {}) };
    p[EV] = { ...(p[EV] || {}) };
    for (const rec of newPlaced) p[EV][rec.key] = rec;
    const q = { ...(undo['parlay_placed_v1'] || {}) };
    q[EV] = [...(q[EV] || [])];
    if (!q[EV].some((s) => sigOf(s.legs || []) === sig)) {
      q[EV].push({ id: `${AT}_${Math.random().toString(36).slice(2, 7)}`, placedAt: AT, legs: LEGS, stake: STAKE, payout: PAYOUT });
      q[EV].sort((a, b) => (Number(b.placedAt) || 0) - (Number(a.placedAt) || 0));
    }
    await new Promise((r) => chrome.storage.local.set({ best_picks_placed_v1: p, parlay_placed_v1: q }, r));
    console.log(`${TAG} WROTE. Event now holds ${Object.keys(p[EV]).length} placed legs / ${q[EV].length} slips. window.__dkUndo() reverts until the tab closes. Reload to see it.`);
  };
})();
