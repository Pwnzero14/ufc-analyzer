/*
 * READ-ONLY. Writes nothing.
 *
 * GLOW-UP 366 L6 marks a placed leg UNTRACKED (amber) when it carries no stake
 * AND is in no parlay on that card. Two legs render amber on Hooker vs. Parnasse:
 *
 *   Fares Ziam       OVER 1.5  TD  DK      <- expected; had no `in slip` before
 *   Salahdine Parnasse OVER 97.5 FP Pick6  <- NOT expected; it IS in the
 *                                             2-LEG Pick6 slip with Mario Pinto
 *
 * If the second is a genuine mismatch the join key is wrong, and a wrong mark
 * here claims a bet is unrecorded when the parlay holds the money.
 *
 * Reproduces the EXACT key the code builds:
 *   placed  name|dir|line|source     (all lowercased, void slips excluded)
 *   parlay  fighter|dir|line|stat
 * and for every non-match reports the NEAR MISSES — parlay legs on the same
 * event that agree on some fields — so the disagreeing field names itself
 * instead of being guessed at.
 *
 * Paste into the ANALYZER page console.
 */
(async () => {
  'use strict';
  const all = await new Promise((r) => chrome.storage.local.get(
    ['best_picks_placed_v1', 'parlay_placed_v1'], r));
  const placed = all['best_picks_placed_v1'] || {};
  const parlays = all['parlay_placed_v1'] || {};
  const ev = (k) => String(k).trim().toLowerCase();

  // the index exactly as analyzer.ts builds it
  const idx = new Map();
  for (const [k, list] of Object.entries(parlays)) {
    if (!Array.isArray(list)) continue;
    const set = new Set(), raw = [];
    for (const slip of list) {
      if (slip?.voidedAt) continue;
      for (const l of (slip?.legs || [])) {
        set.add(String(l.fighter || '').toLowerCase() + '|' + String(l.dir || '').toLowerCase() + '|' + l.line + '|' + l.stat);
        raw.push(l);
      }
    }
    idx.set(ev(k), { set, raw });
  }

  const amber = [], ok = [];
  for (const [evKey, legs] of Object.entries(placed)) {
    const bucket = idx.get(ev(evKey)) || { set: new Set(), raw: [] };
    for (const [legKey, r] of Object.entries(legs || {})) {
      if (Number.isFinite(Number(r?.stake))) continue;          // has a stake, not blank
      const key = String(r.name || '').toLowerCase() + '|' + String(r.dir || '').toLowerCase() + '|' + r.line + '|' + r.source;
      const hit = bucket.set.has(key);
      const row = { event: String(evKey).slice(0, 28), fighter: r.name, dir: r.dir, line: r.line, source: r.source, book: r.book, key };
      if (hit) { ok.push(row); continue; }
      // near misses: which field disagrees?
      const near = bucket.raw.filter((l) => String(l.fighter || '').toLowerCase() === String(r.name || '').toLowerCase());
      row['parlay legs w/ same NAME'] = near.length;
      row['their keys'] = near.map((l) => String(l.fighter || '').toLowerCase() + '|' + String(l.dir || '').toLowerCase() + '|' + l.line + '|' + l.stat).join('  ||  ') || '(none)';
      row.DIFFERS = near.length === 0 ? 'name not in any slip on this event'
        : near.some((l) => String(l.dir).toLowerCase() === String(r.dir).toLowerCase() && String(l.line) === String(r.line))
          ? 'STAT/SOURCE differs'
          : near.some((l) => String(l.stat) === String(r.source)) ? 'LINE or DIR differs' : 'multiple fields differ';
      amber.push(row);
    }
  }

  console.log('%c[rider-join] READ-ONLY', 'font-weight:bold;font-size:13px',
    `${amber.length} leg(s) would render AMBER (untracked) · ${ok.length} matched a slip`);
  console.log('%c  AMBER — no stake and no slip match:', 'color:#d29922;font-weight:bold');
  console.table(amber);
  const byEv = {};
  for (const a of amber) byEv[a.event] = (byEv[a.event] || 0) + 1;
  console.log('  amber by event:', byEv);
  const byReason = {};
  for (const a of amber) byReason[a.DIFFERS] = (byReason[a.DIFFERS] || 0) + 1;
  console.log('  reason breakdown:', byReason);
  console.log('  If a leg you KNOW is in a slip appears above, the DIFFERS column names the field to fix.');
})();
