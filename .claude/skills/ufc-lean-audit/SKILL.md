---
name: ufc-lean-audit
description: Audit AI Best Picks / lean output and guard edits to the lean-model code in the UFC Fantasy Lines Grabber. Use this whenever the user asks to audit, sanity-check, or review picks, leans, the Best Picks board, EV numbers, or line selection — and whenever editing lean/pick logic in src/analyzer.ts (computeEffectiveLean, calcSS*, pickTier, best-picks builders). Also use when a pick or line "looks wrong", before locking entries on fight day, or when the user asks why a fighter is/isn't picked.
---

# UFC Lean Audit

House rules for this project's betting model. These were each learned the hard
way (lost entries, wrong lines, unplaceable picks). When auditing picks or
editing model code, check against every section below. When a rule conflicts
with something generic you know about betting, the rule here wins — it encodes
platform-specific reality, not theory.

## Placeability — a correct lean is worthless if the book blocks the side

- A **dog's FP UNDER is blocked on exactly two books: Pick6 and Betr** (both are
  OVER/More-only for dogs). It **IS placeable on Underdog AND PrizePicks** —
  those post the dog's fantasy line with a real under side. This is
  `PICKEM_UNDER_FORBIDDEN_PLATFORMS = {pick6, betr}` in analyzer.ts; the code is
  the source of truth. (Corrected 2026-07-25 by the user; an older note claiming
  "UD only / PP blocks it" was wrong — do not reintroduce it.)
  - **Pick6 lists every dog** (all over-only). **Betr lists only SOME dogs** — so
    a missing Betr dog line is normal, not a scrape failure.
  - Near-pick-em fighters flip fav/dog as the line moves, and UD/PP will sometimes
    post the *dog's* fantasy line instead of the favorite's — with the under
    available. That's why the `role === 'even'` branch fails CLOSED for pick6/betr
    unless the `fp_under_available` Less flag affirmatively confirms the side.
- Betr's dog FP OVER is inflated to +money — not true pick-em value. The user
  does not take those. (So a dog's Betr FP cell has NO takeable side: no under,
  and an over the user won't play.)
- **Fight Time + SS from the same fight can't share a slip** on Underdog, PrizePicks or
  Betr at standard lines; only an alt SS line goes with FT (his word, 2026-11-13), and the
  analyzer carries no alt lines. `FT_SS_BLOCKED_BOOKS` in config; Parlay Lab marks those
  books not on X and the Same-Fight Finder skips the pair. Pick6 posts no FT lines and
  posts control time More only.
- PrizePicks offers SS both sides to all fighters. **Betr posts unders on some lines
  only** (SS and TD; boosted lines are More only): trust its feed's side flags
  (`betr_ss_under_avail`, `betr_td_under_avail`). Every placeability reader goes through
  `ssUnderBookOffered` / `tdUnderBookOffered` (pass 796). **Underdog takes SS unders for favourites too** (Abdi,
  2026-11-13, MODEL v87): `ssUnderBookOffered` reads its `ud_ss_under_avail` flag
  (it used to say underdogs only). Pick6 still takes SS unders for favourites only.
- **Same-fight tax** (MODEL v87, `SAME_FIGHT_TAX`): Underdog and PrizePicks cut a
  slip's payout when it holds both fighters' SS in one fight going the SAME way: both
  SS unders paid ~2.55x on UD (normally 3.5x) and 2x on PP Power (normally 3x; Flex
  1.7x vs 2x). One over and one under pays in full. Both SS overs are taxed too (MODEL
  v88, his 4-pick screenshots); other props are untested and keep the full payout.
  4-picks: Underdog x0.73 per pair (12x, 8.76x, 6.39x), PrizePicks Power by size (10x,
  8.75x with one pair, 5.25x with two). Pick6 doesn't tax: 8x for every 4-pick shape.
  Betr's pick'em won't take both fighters' SS. Never price a taxed pair at the full
  table payout. Underdog's normal 2/3/4-picks pay 3.5x / 6.5x / 12x; Pick6's (in
  PICKEM_PAYOUTS since v88, from his slips) 2.7x / 5x / 8x / 10x / 18x for 2-6 picks.
- **CTRL (control time): Pick6 posts it More-only; PrizePicks takes both sides**
  (Abdi, 2026-11-13). A CTRL under is only placeable on PrizePicks, whose CTRL
  lines usually drop later in fight week than Pick6's. `statUnderBookOffered`
  still returns true for every CTRL book, so an audit should flag any CTRL under
  shown at Pick6. The `matchup-ctrl-under` Challenger (778) reads PrizePicks only.
- A rocket/boost icon on Betr/UD FP lines means OVER-only at +money. The
  line itself is still entered normally; skip logic handles it.
- Underdog's API returns symmetric multipliers even when the app UI is
  one-sided. Availability flags alone are not proof a side exists — the model
  uses chalk-band + plus-money-disagreement rejection for a reason. Don't
  "simplify" that away.

## Line-side selection — which book's number should be shown

- For an OVER pick the **lowest** line across books is the best entry; for an
  UNDER the **highest**. Stat picks (SS/TD/FT/CTRL) already display the
  best-side book via `bestSideLineForPick`; FP keeps its per-book platform.
- Audit check: if a pick shows a book whose line is beaten by 1.5+ points at
  another book in the pick's direction, flag it (the 🏪 tag should be doing
  this for FP; its absence on a beaten line is a bug).

## Correlation — same-fight picks

- Same-fight same-direction is negatively correlated. Both-OVER FP: only one
  fighter gets the win bonus. Both-UNDER FP: needs a fast finish. The board
  demotes these (⬇ corr) or flags them (↔ corr) — an audit should still call
  out any surviving pair as "lean ONE side".
- One FP pick per fight per section, ever (zero-sum stat). Non-FP same-stat
  pairs are allowed but demoted.
- Never recommend same-fight OVERs on opposite stat types either (grappler
  FP-OVER + striker SS-OVER) — negatively correlated, lean one side only.
- **FT is a SHARED stat** — the fight only has one duration. Same-fight FT
  picks in OPPOSITE directions (A "FT OVER 12.5" + B "FT UNDER 12.5") are
  contradictory: at most one can cash. The Best Picks builder auto-drops the
  weaker-confidence side (cross-section FT exclusivity pass, added 2026-07-04).
  If an audit ever sees both again, that pass regressed.
- **Opposite-direction pairs on per-fighter stats (SS/TD) are NOT automatically
  fine.** They're the coherent "A outworks B" shape *only when the under side is
  low output over a full fight*. When the under side's path is a **finish**, the
  shape breaks: a finish suppresses BOTH fighters' volume, so the same-fight
  OVER goes under with it. The two picks then need opposite fight lengths and
  cannot both be right.
  Diagnostic: is the opponent finish-driven — **≥65% finish rate, or ≤7m career
  average fight time**? Cross-check what the OVER needs: `line ÷ SLpM` minutes
  vs the opponent's average. Precedent (2026-07-22): Ponzinibbio SS OVER 29.5
  opposite Patterson SS UNDER 28.5 — Patterson finishes 86%, averages 5:14, five
  of seven inside 3:10; Ponzinibbio needs ~6.2 min at 4.78 SS/min. The board's
  own duration adjustment had already cut him to 24.2, under his line.
  Since MODEL v9 this is detected and demoted 8pts with a `⚠ NEEDS ROUNDS` tag —
  an audit should still call out any surviving pair.
- Same shape across stats: an **SS/TD OVER paired with an FT UNDER on the same
  fight** is the same conflict (volume needs rounds, FT under needs a finish).
  Precedent: Petersen SS OVER 19.5 + Walker FT UNDER 14.99, Walker averaging 4.7m.

## Data traps — when a line or delta looks wrong

- **Combo props**: PrizePicks/UD "(Combo)" props sum BOTH fighters. Diagnostic:
  a line roughly equal to the sum of both fighters' plausible individual lines
  is a combo leak (precedent: Bo Nickal shown 49.5 vs real 28.5).
- **Big |delta| is not a data bug** by default. Check the fighter's UFCStats
  log before suspecting result attribution — some fighters really do average
  40 over their line.
- **DK partial coverage is normal** — DK posts fighter props progressively.
  Missing DK lines are not a scraper failure.
- **UD cross-promotion ghosts**: UD sometimes serves MVP/BKFC/PFL fighters in
  the "UFC" slate. A fighter nobody's heard of with no UFCStats history is
  probably not on the card.
- **Pairing-shift diagnostic**: if every fight after slot N is paired wrong
  and one fighter is missing, a name-form mismatch dropped them (e.g.
  "Cong Wang" vs "Wang Cong"). Check platform spelling vs UFCStats first.

## Rounds & duration

- ONLY the title-matched main event is 5R. Co-mains and everything else are
  3R — never infer 5R from card position alone. All FT/duration reasoning and
  round-normalized projections must use the scheduled rounds.

## Model structure (stable facts for code edits)

- Lean sources: `fp`, `ss`, `ss_r1`, `td`, `ft`, `ctrl`. R1 SS comes from
  PP+UD and is a full lean source; extreme-clean records can overrule FT in
  Best Picks.
- Tiers via `pickTier`: labels are `'High' | 'Med' | 'Low'` (mixed case —
  uppercase on screen is CSS). Stat leans use stricter thresholds
  (78 conf/8 samples for High) than FP (72/7).
- EV is priced at the book the play goes to (`computeDetailedEV`, MODEL v72 /
  pass 605). A **pick'em leg** (Pick6, UD, PP, Betr) is one leg of the user's
  usual slip on that book (`services/pickem-ev.ts`): EV = p × m / be − 1, `be`
  the slip's per-leg breakeven (2-pick 3x 57.7%, UD 3-pick 6x 55.0%, PP Flex
  solved over its tiers), `m` UD's own side multiplier (1 elsewhere) — the same
  way Parlay Lab scales a UD slip. Slip size = most played in the last 50 slips
  on that book in the Parlay Ledger (2-pick with none). Pick6/Betr have no
  confirmed table: they use what the user's own slips there paid (median TO WIN
  ÷ stake, 2+ slips), else the lower of UD/PP Power, marked assumed. A
  **sportsbook** leg uses its posted American odds; **-110 is only** for a
  sportsbook side with no odds or a read no book takes. `priceKind` says which
  ('posted' | 'slip' | 'assumed'); `isAssumedVig` = assumed, shown with `~`/≈.
  **Never price a pick'em leg at -110 again** — it overstated a 57% leg by
  ~10 EV points in a 2-pick. Since v3 the win prob behind EV is the
  DISPLAYED-confidence pipeline (CLV boost → recalibration against realized
  accuracy, `evWinProb`) — not raw conf. An EV chip with ↻ means recalibrated.
  EV and the conf chip beside it must never disagree.
- Best Picks MODEL order (v73 / pass 606): a row whose shown EV is below 0 ranks
  after every row at 0 or above (or with no EV); tier → adjusted confidence →
  demotions only order within each group. A -EV #1 wears `-EV · NO TOP PICK`,
  never ★ TOP PICK. Audit check: a -EV row above a +EV row in MODEL order, or a
  ★ on a -EV row, is a regression.
- The board's play pill (pass 608) shows a ★ alternative when another of the
  fighter's placeable leans (not grade F) prices ≥5 EV points better than the
  headline and above 0; its + adds that play. The lean cell, snapshots and
  calibration keep the headline (`getEffectiveLean`). Audit the model's read
  from the lean cell; the ★ pill is a price choice, not a different read.
- Parlay Lab slip EV multiplies calibrated leg probabilities (clamped 35-85)
  against `PICKEM_PAYOUTS` in `src/config/index.ts` (UD 2/3/4-pick 3.5x / 6.5x / 12x, PP Power 3x,
  PP Flex 2-pick 2x / 0.5x since v87, cut by the same-fight tax) — UD + PP Power/Flex only;
  Betr/Pick6 are absent on purpose until their multipliers are confirmed
  in-app (Pick6 has its table since v88; a `betr` entry would light Betr up,
  in Parlay Lab and in single-leg EV). Contradictory slips show ⛔
  instead of an EV number.
- Weight-miss adjustments mutate sub-leans before effective-lean computation.
- **DK SGP Finder (pass 798, Parlay Lab)** is display-only: it plays both fighters
  through the same simulated fights (`analyzer/sgp-sim.ts`) on top of each one's fantasy
  predictor (DK Round and Method prices for the ending, line pace for strikes), with
  strikes per ending scaled to what landed (`SGP_SS_ADJ`: decisions ×0.85, subs ×0.55;
  `dev/sgp_backtest.mjs`). It never moves a lean. DK's SGP price is typed by him.
- **Never propose Kelly or fractional-Kelly stake sizing.** Declined twice.
  Audits report edges and risks, not bet sizes.
- Hit-rate score ladders use `shrunkHitRate` (Laplace: +1 phantom hit/+1 miss) —
  thin samples score toward 50%. Reason text shows the RAW record on purpose; a
  "75%" reason string beside a mid-tier score is shrinkage working, not a bug.
- **Bump `MODEL_VERSION` in `src/config/index.ts` on ANY change to lean
  scoring, tiering, correlation passes, or EV math.** It's stamped into
  best-picks snapshots and predictions so the Archive can compare accuracy per
  version; an unbumped model change silently pollutes that comparison.
- After any `src/analyzer.ts` change: `npm run build`, commit `dist/` with the
  src, push feature branch AND master.

## Audit procedure (when asked to audit the board / picks)

Work through, in order, reporting only violations and near-misses:

1. Same-fight conflicts: FP doubles in a section, same-direction pairs,
   opposite-stat over pairs, and **duration coupling** — any volume OVER whose
   opponent is finish-driven (≥65% finish rate or ≤7m average), including the
   SS-OVER-plus-FT-UNDER shape.
2. Placeability: every dog FP UNDER on Underdog? Any pick on a blocked side?
3. Line-side optimality: each pick's shown book vs the best book for its
   direction; flag 1.5+ point giveaways.
4. Combo-prop sanity: any line ≈ sum of both fighters' plausible lines.
5. FT picks: scheduled rounds correct (5R only for the title main event)?
6. Tier consistency: High picks with thin samples or archive-note demotions.
   **Never compare a confidence number to one from a different surface.** The
   "considered but cut" list prints RAW `el.conf`; a pick row's WIN% is the
   DISPLAYED confidence (CLV boost → recalibration → `evWinProb`). They are
   different quantities and routinely differ by 15+ points. Comparing across them
   (2026-07-30: "Medic 68% was cut for Rodriguez 52%") manufactures a same-fight
   "rank inversion" that does not exist — checked raw-to-raw, the Medic/Rodriguez
   board had 0 inversions across 5 dedups. The board now reports this itself via
   the ⇅ chip and `⇅ N of M dedupes` in the BOARD strip (GLOW-UP 200) — read that
   instead of deriving it by eye. Same rule for EV: an `~EV` chip (assumed
   price) is not comparable to a posted-odds or slip-priced EV, and two slip-
   priced EVs on different books are priced on different slips.
7. Fighter flags: ⚠ NEWS or ⚖ MISS on any picked fighter — call it out with
   the direction of impact.

Close the audit with a one-line verdict per section (overs / unders): clean,
or the count of flags raised.
