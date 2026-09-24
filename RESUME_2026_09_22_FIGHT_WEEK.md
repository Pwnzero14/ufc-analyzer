# RESUME — 2026-09-22 (Tue, fight week)

> **SUPERSEDED by `RESUME_2026_09_24_SESSION_END.md` — start there.**
> This file keeps the per-pass detail for GLOW-UPs 440–447; don't extend it.

Supersedes `RESUME_2026_09_18_SESSION_END.md` (that file holds the per-pass detail for
GLOW-UPs 403–439 and the 331 settle; keep it for reference, don't extend it).

## STATE
- **Branch** `feature/sleek-theme-v1` @ `a020150`, **master** @ `8548f92` (no-ff merges),
  both == origin, tree clean.
- **Model** `MODEL_VERSION = 49` (`src/config/index.ts`); FP shade K = 30 history / 50 debut.
- **Card** UFC Fight Night: Rosas Jr. vs. Barcelos — **Sat 2026-09-26**. Lines fetched Mon;
  by Tue 03:00 the board had 24 fighters, 11 picks, ▲6 ▼5 (FT + SS out; TD / R1 SS / CTRL / FP
  land **Friday** — see memory `feedback_audit_timing_full_props_friday`).
- **Last settled card** UFC 331 (Sep 19): −$179.60 on $984.60, legs 32/51, slips 2/20,
  9 one-away, 5/5 AGAINST the board hit.
- **Digest** GLOW-UPs 408–439 shipped and all seen live. **440 = the ledger perf pass
  (no pixels changed).** Next number **441**.

## THIS WEEK
0. ~~The `:has()` perf pass~~ — DONE, see below.
1. **Friday: props audit.** Full props post Friday. Run `/ufc-lean-audit` on the board then,
   not before. 404–407 (Line Movers, fighter-card pill stack, what-changed pair, Parlay Lab
   IF PLACED) have still never been seen live — Friday's full slate is the first real look.
2. **Friday: the scroll test.** 410/410b/419 turned off the per-row backdrop blurs and the
   name shimmer; the user called the empty board "way smoother". The true test is a full
   slate. Memory: `project_board_scroll_cost`.
3. **Saturday/Sunday: the card.** Settle → learning cycle → clear lines → generate next →
   backup → MODEL v50 check. The v49 note to close: **fav/dog FP gap at K=30 across two
   v47+ cards** (`node dev/fp_moneyline_residual.js`; its REPLAY stacks K on the live shade —
   strip that before retuning). Memory: `project_predictor_calibration_state`.

## DONE — the `:has()` perf pass (GLOW-UP 440, a159e38, merged to master)
**Archive class toggle 200ms → 0.1ms.** The resume's plan was right about the symptom and
wrong about the cause, and the correction is the reusable part:

- The cost follows the **SUBJECT** the `:has()` sits on, not how ugly its argument is.
  Bisecting the ledgers' 249 `:has()` rules by subject: `.plg-event:has()` — 45 rules —
  **205ms**; `.lgr:has()` (72), `.plg-ev-inner:has()` (47), `.plp-parlay:has()` (17) and
  everything else — 204 rules — **0ms**. The `:is([title*=…])` monsters were free.
- `.plg-event` wraps every row on a card, so the "affected by :has" flag propagates to the
  root and a class toggle in the DIGEST paid for the placed ledger's hover highlights.
- Rewrote only those 45 (264 selector lines → 38): structural facts → classes the renderer
  sets, hover facts → `data-hot` token list from one delegated handler per ledger, index
  pairing → `.co-tick`/`.co-row`/`.co-fn`. The other 204 are untouched.
- Method + the Chrome `cssRules` recursion trap are in memory `project_has_selector_cost`.

**Still to see live:** `ev-openleg / ev-openslip / ev-alive / ev-recplain` are all "off" on
every card in the harness backup (fully settled, 51/51 …). Friday's slate is the first card
with pending rows and therefore their first render — check the ○ n chip, the ALIVE chip and
the all-pending date plate then.

**Not done on purpose:** the board's `.best-pick-row:has` ×66 / `.panel-pair:has` ×50 were
never measured with a populated board (the harness board is empty). If fight-week jank
persists after 440, bisect those BY SUBJECT — do not assume.

## DONE — GLOW-UP 441, ten levels on the twelve small archive panels (15fa01a)
First pass those panels have ever had. Each level was a defect the live data exposed:

1. **The three roster hit-rate boards ranked by RAW RATE**, so with the n≥2 gate every
   visible row was a tie — eight fighters at "100% · 2/2" on FP, eight at "50% · 1/2" on
   TD, in alphabetical order. `wilsonBound` already existed and the Grading panel already
   used it; these three were the one place the project's own convention was never applied.
2. Rank cell is now the FLOOR, observed rate moved to the sub-line, THIN mark under 4
   fights — and **no colour grade under n=5** (a 2/2 floors at 34% and the ladder painted
   that red, i.e. "bad fighter" for "two fights").
3. `.rt-spine` reconciles the header ("198/523 · 38%") with rows reading 100%.
4. `.rt-nosep` NOT SEPARATED, **with the tie count** — all three boards are in that state
   now ("19 fighters sit at 1/2; these 8 are listed alphabetically, not ranked").
5. Bankroll summary says **ALL PROJECTED** — 48/48 wagers behind "+17.1% ROI" are
   projections from TO WIN, and the summary is the line that survives collapse.
6. AI accuracy badges read their own over/under split. Gated both-sides-n≥5 AND gap≥8, so
   exactly ONE of four fires (FT ▼ UNDER CARRIES +9). A rule that fired on all four
   would be furniture.
7. The two ghost DWCS event rows say they are empty shells. Marked, **not hidden** — that
   row carries the only ✕ that can delete the event.
8. The Platform Bias chart scales **per stat**. `maxEdgeScale` was one axis across four
   different units, so SS drew at 9% of the bar and TD at 2% — three of four stats were
   flat nubs. Every row now reaches 80% and the ± label states its own scale.
9. "Which book's pricing the model already matches" is now answered: ✦ on the closest
   book per stat, ×n beside the book, rows ranked. It was an alphabetical list.
10. The calibration headline names the worst credible band — 75–79% landing at 56% on
    n=39, twenty-one points short, inside a 92/100 "Excellent".

**Trap paid again:** `.best-pick-row` stacks FOUR `both` enter animations, so a plain
`opacity` on it reads back as 1. Needs `!important`. Verify with
`el.getAnimations().forEach(a=>a.finish())` — the harness never scrolls, so off-screen rows
sit at the 0% frame (opacity 0) and look like a completely different bug.

**Not seen live:** all of 441 was verified by computed style / DOM value in the harness,
not by eye. Worth a look on the next archive open.

## DONE — GLOW-UP 442 (480848c), from one read-only probe of the live store
Started as "where is the hit rate board?" and turned up three things:

1. **Two name splits on SATURDAY'S CARD** (aliased in `config/index.ts`):
   `Heili Alatengheili` holds this week's only archived line while the board key is the
   bare `Alatengheili`; `Mikey Gall` is a live-side TYPO holding this week's 2 line rows
   while his 11 UFCStats result rows sit under `Mickey Gall`. Directions confirmed against
   `upcoming_ufc_card`. Same exposure as the Duclos entry — resolveVsArchive needs an
   EXACT `event|normalizedName|propType`, so a placed leg would not have graded.
2. **Roster hit-rate gate 2+ → 1+.** The boards were never reachable on a live roster, and
   NOT because the archive is thin: **line rows and result rows are disjoint per fighter**
   (Rosas Jr: 21 rows, 3 withLine, 18 withResult, **zero both**). A fighter counts only when
   a line was scraped for a PAST event AND it settled — 9 of 24 have exactly one, none has
   two. 1+ is only honest because 441 put a Wilson floor in the rank cell.
3. **The settle path stopped writing a DISPLAY date.** `ensureResultRow` wrote the UFCStats
   page spelling verbatim. See below.

## DEFERRED ON PURPOSE — the 1,155 display-date archive rows
`"August 29, 2026"` instead of ISO, 2.5% of 45,792 rows. **Write path fixed in 442; the
stored rows are deliberately left alone until after a card settles.**

Surveyed against the 09-23 01:55 backup, and the survey shrank the problem twice:
- All 1,155 are **result-only with no platform**, so `resolvedRows` (needs line AND result)
  and `dedupeBiasRows` (needs platform) both exclude them — the hit-rate boards and Platform
  Bias **never see them**. An earlier read of this said they inflated the bias denominators;
  they do not.
- **A re-settle cannot duplicate them.** `ensureResultRow`'s guard is fighter+event+propType
  and date-blind, so it returns 0 whatever the date says.
- Measured harm is **7 duplicate rows in 45,792** (Dooho Choi, Allen vs. Costa), from two
  writers with two identity notions — `ensureResultRow` date-blind vs `recordKey`
  date-sensitive.

**Do it post-card**, inside settle → learning cycle → backup. Plan: 1,148 rows
`Date.parse` → `toISOString()` in place; the **7 twins DELETED not rewritten** (all 7 collide
on the normalised recordKey, all 7 carry identical results). Via `mutate()`, dry-run against
the backup file first. Memory: `project_archive_display_date_rows`.

**Also found, separate:** duplicate event SPELLINGS among those 8 events
(`Dan Hooker vs Salahdine Parnasse` / `Hooker vs. Parnasse`, `Arnold Allen vs Melquizael
Costa` / `Allen vs. Costa`) — that is the shadow-row defect, not this one.

## DONE — 404–407 verified live + GLOW-UP 443 (03ab4e9)
**The unlock:** a backup taken MID-WEEK carries `lines_*`, so the harness renders the real
board, Parlay Lab, Line Movers and My Positions for the first time. Post-CLEAR-LINES
backups do not — that is why these four had never been seen.

**All four render; no dead CSS.** 404: 7 movers, 9 stat chips, 2 positions, payoff buttons.
405: 24 rows, 2 held pills, 14 play pills. 406: "SINCE 2026-09-23 1d · 1 NEW · 1 DROPPED".
407: needs legs SELECTED first, then lead + 2 cards + BY FIGHT. Everything un-exercised is
DATA-GATED (fresh <2h, held movers, middles, flips), not broken.

**443 shipped ONE level:** the hidden-factor chip leads with `+N` again ("+2 ✓1 ✗1"). A bare
"✓1 ✗1" sat 4px from the factor rail at the same size, so it read as a fifth factor or a
summary — and as a summary it contradicts the visible four, because it counts the HIDDEN
ones. Three other candidates died on measurement (innerText artifacts).

## OPEN LEAD — the board at narrow widths (NEEDS THE PANE VISIBLE)
At an emulated 1100px: document overflowed **35px** (the ✏️ BETR LINES button past the edge —
`.filter-bar` is `display:flex` with **no `flex-wrap`**) and **5/12 best-pick rows**
overflowed 24–103px in the right-hand stat block. This matters: the DevTools-docked window
is ~965px.

**NOT confirmed and NOT fixed.** The same probe at 1400px reported WORSE overflow, which is
impossible, and the viewport then read 0×0 — a hidden pane reports `clientWidth 0` and every
layout number becomes garbage. Re-measure with the pane VISIBLE before touching anything;
`feedback_test_dense_grid_rewrites_visually` exists for exactly this.

## DONE — GLOW-UP 444, the name-join guard (024a458)
Slate Check now catches a fighter filed under two keys BEFORE you place on them — the
failure that has cost a graded leg at least six times (Duclos, Orolbai, Sumudaerji, Cong
Wang, and the two found by hand on 09-23). Three checks per card fighter: board name vs the
**UFCStats roster** spelling, vs a different spelling in **this event's** archive, vs a
**near-miss** archive-wide. Renders as an ack-able `err` naming the pair; fix is a
NAME_ALIASES entry as always.

A/B'd offline against the real 09-23 backup: **aliases ON → 0 hits** (no false positives
over 33 roster names × 45,792 rows), **aliases OFF → exactly the 2 known splits**, each
naming the wrong spelling and the right one.

**Not seen live** — with 442's aliases shipped it correctly finds nothing on this card, and
the harness blocks JS eval on the board view. Watch for it on the NEXT card's first fetch.

## OPEN — the meta-strip clipping fix, waiting on one console command
`.best-pick-meta` is `flex-wrap: nowrap` + `overflow-x: auto` with the **scrollbar hidden**
(309f, to save 3px of height so 8 rows fit). MEASURED on the live board: **239–363px hidden
per row**, and what is off-screen includes `⛑ UD ONLY` (placeability) and `Δ` (edge), with
no scrollbar and no fade to say so. It bites at full width too, because the two-column
board halves each row to ~880px.

Three candidates were injected for the user to compare (`tryV("A")` wrap · `tryV("B")`
72px floors + right-edge fade · `tryV("C")` both · `tryV()` off). **Awaiting which reads
best at their width** — the trade is row height (309f fought for 8 rows in view) against
never hiding a chip. Do not ship blind:
`feedback_test_dense_grid_rewrites_visually`.

## DONE — two ideas SCOPED, one killed, one turned into GLOW-UP 445
Both scoped before building, and the scoping is the point — one cost 2 queries instead of
a feature.

**KILLED: entry timing ("place now or wait").** Open→close drift is NOT predictable per
book×stat. Direction agrees with the pooled mean on only ~50% of events (DK·SS: **31%**);
the healthy t-stats are a pooling artifact. Move-frequency is equally unstable (UD·SS
50%±31). The board's own CLV panel already said it — SS reads "51% beat". Memory:
`project_line_drift_not_predictable`. **Do not re-derive.**

**SHIPPED 445: middles are a base-rate loss, and the finder was mis-grading them.**
"Middles paid 1/13" is CORRECT (replayed the ledger's pairing over the placed store). But
it was not variance — the eleven FP middles carried a **mean 8.7% prior** and paid
**9.1%**. FP is finish-weighted so its distribution is bimodal (p25 20 / p50 59 / p75 98),
and a middle straddles the band where FP has least mass. The live defect: `MIDDLE_WIDE`
grades middles in **POINTS**, so a 6-point FP middle is labelled "wide" and is a ~5% shot;
the widest ever placed (19.5pts) caught 16%. Chip now carries the record and says width is
not likelihood. Memory: `project_middles_are_base_rate`.

## OPEN — price the middle window LIVE (the real fix for 445)
Show `P(both) ~9%` on the chip instead of a width, computed from the archive's distribution
for that stat. Blocker: `renderMyPositions()` is **synchronous** and it needs a ~45k-row
read. Use the memoised async index pattern 444's `nameJoinHits` established — prime once,
re-render on arrival. Post-card. Mind `project_archive_scan_perf`.

## DONE — GLOW-UP 446: the board is now graded, and its confidence is broken (6191399)
Asked "how do I make leans more accurate", measured, and found a **measurement gap** first.

`Prop Archive Grading` and `Calibration Curve` both iterated `aiSnapsFinal` —
`ai_lean_snapshots_v1` ONLY. Best Picks runs its own engine and snapshots to a different
store. **Nothing in the app had ever graded the board.** The healthy curve on that panel was
describing a population that is not what gets served.

Both populations, identical grader, live in the app:

| population | n | overall | A | B | C | D |
|---|---|---|---|---|---|---|
| LEAN ENGINE | 451 | **57%** | 79 | 63 | 54 | 47 |
| BEST PICKS BOARD | 310 | **50%** | 63 | 52 | **45** | **53** |

The lean engine's confidence discriminates. **The board's does not** — C 45% below D 53%,
and 50% sits under the 52.4% breakeven. A ⚠ NOT MONOTONIC chip (derived, not asserted)
flags it. One `gradePick()` serves both; additive, no lean changed.

## DONE — GLOW-UP 447: the board's RAW calibration strip (a6c9780)
Added under the Calibration Curve. 282 graded board picks by RAW confidence:

| bucket | 50–54 | 55–59 | 60–64 | 65–69 | 70–74 | 75–79 | 80–84 |
|---|---|---|---|---|---|---|---|
| actual | 40% | 51% | 45% | 43% | 55% | 60% | 67% |
| vs claim | −12 | −6 | −17 | **−24** | −17 | −17 | −15 |
| n | 30 | 68 | 64 | 56 | 29 | 15 | 15 |

**Short in EVERY bucket** — but it climbs above 60, so this is a **LEVEL** problem
(~15pt uniform over-confidence), NOT a broken ranking. 446's non-monotonic curve is on
DISPLAYED confidence (the map's output); this is RAW. Both true, different objects.

RAW on purpose: displayed is the output of `_recalibrationMap`, fitted on
`ai_lean_snapshots_v1` ONLY (`initRecalibrationMap`, ~line 30674) and then applied to board
picks too — plotting displayed would show that map's correction, not the board's behaviour.

## NEXT ON ACCURACY — in this order
1. **Fit a BOARD-SPECIFIC recalibration map.** 447 made the case: uniform ~15pt
   over-confidence is exactly what a map corrects, and the board is currently corrected by
   a curve fitted on a different engine. Fit on RAW board confidence → board outcomes, with
   K=6 shrinkage (the lean map needed it at a larger n). **Read 447's strip on the next
   settled card first** — 282 picks with 15–68 per bucket is thin, and four cells are
   already under the thin line. Memory: `project_confidence_recalibration_engine`,
   `project_board_vs_lean_accuracy_gap`.
2. **Then** the per-stat directional prior. Every stat is better on the UNDER
   (FP ▒60/▔53, SS ▒54/▔50, FT ▒69/▔60, TD ▒75/▔25) and Platform Bias agrees — FP avg edge
   −11.8 UD / −13.6 Pick6 / −17.7 Betr. MODEL v32 already does one slice (FP OVER on a dog);
   this is the general version. **Fit it AFTER the board's confidence is fixed** — fitting on
   top of a non-discriminating confidence bakes the error in.
3. **Watch v47+.** Board picks carry `modelVersion`: pre-v32 48%, v32–46 53%, v47+ 42% on
   n=67 (~2 cards). Too thin to act on; re-check once more cards settle.

**Caveat on the era split:** `ai_lean_snapshots_v1` picks carry NO `modelVersion` (only
`memoryVersion`), so the lean side cannot be era-split at all.

## OTHER OPEN THREADS (not urgent)
- FP predictor thin history: n<3 rows run −13 vs the line; needs the harness
  (`project_fp_thin_history_shrinkage`). The lean engine's K=3 shrink already shipped (v45).
- Per-class FP nudge + backtest harness: deferred.
- DK SS/TD tab parallelization: deferred, risky.

## HOW WE WORK (conventions that bite if skipped)
- **Patch workflow:** write `gNNN.py` in the session scratchpad with a `rep(old, new)` helper
  that asserts an exact match count; append CSS as one block before the unique anchor
  `"\n</style>\n</head>"` in `analyzer.html`. Python `"""…"""` turns a literal `\n` into a real
  newline — build backslash patterns with `chr(92)` OUTSIDE the triple quotes, and grep the
  source for `BS +` afterwards (a 421 regex shipped as a literal once).
- **Build:** `npm run build` (prebuild = clean + `scripts/guard-invariants.js`; **a guard
  failure DELETES dist**). tsc emits on type errors — always grep the output for `error TS`.
- **dist/ is tracked.** Rebuild and commit dist with every src change, on feature AND master.
- **Never fast-forward:** commit on `feature/sleek-theme-v1`, push, `git checkout master`,
  `git merge --no-ff`, push, `git checkout feature/sleek-theme-v1`.
- **Commit trailer:** `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>`.
- **Harness:** `preview_start` name `analyzer-preview` (port 8123). Pre-set the view with
  `printf 'archive' > dev/preview-view.txt` and DELETE it after. It reads the newest
  `~/Downloads/ufc-storage-backup-*.json`. After navigate, wait ~6s before probing. Verify by
  computed style / DOM values, not by screenshots — inject `.dg *{transition:none !important}`
  before reading anything transition-dependent. Memory: `project_dev_preview_harness`.
- **Verify by numbers, not by dist presence** (`feedback_verify_by_numbers_not_dist_presence`).

## DIGEST TRAPS (all learned the hard way; full list in the roadmap memory)
- `.dg-stat`'s click handler returns early by title prefix — a sub-token check must sit ABOVE
  those branches.
- `.dg-fold-btn` stops propagation; a label click inside it must be handled there.
- The page has its OWN document keydown palette (`?`, `/`, `k`, `1`–`5` switch views) — the
  digest's handler is capture-phase and stops the keys it owns while `.dg[data-hot]` is set.
  It also gates on `ev.key.length === 1`, so word keys (Home/End) live outside that block.
- `.dg-cell small` is the SZN-hidden token — a new `<small>` in a cell needs its own display
  rule (the BY BOOK money was invisible for a pass).
- A line of THE READ must be ONE tag start-to-end or the group wrapper wraps it (the one-away
  line broke into five lines for a pass).
- A leg's `opp` is a SURNAME — match on the last name token, not `areSameFighter`.
- A flex item's set `width` shrinks under the default `flex: 0 1 auto`.
- Clicking a DETACHED element (stale NodeList after a re-render) double-binds `bindDigest`.

## USER PREFERENCES WORTH REMEMBERING
- Asks for "another N level UI pass" — ship N genuinely distinct levels, verify each in the
  harness, then commit + `--no-ff` merge + push, update the roadmap memory entry and this
  resume, and say what to look at on reload.
- Never proposes/accepts: Kelly stakes, My Slate persistence, fight-night live features.
- Line data is irreplaceable: no storage-mutating snippet without a read-only diagnosis AND a
  backup first.
