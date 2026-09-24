# RESUME — 2026-09-24 (Thu, fight week) · START HERE

Supersedes `RESUME_2026_09_22_FIGHT_WEEK.md` (keep it for the per-pass detail on 440–447;
don't extend it). Card is **Saturday 2026-09-26**.

## STATE
- **Branch** `feature/sleek-theme-v1` @ `b40bf09`, **master** @ `3786ff0` (no-ff merges),
  both == origin, tree clean.
- **Model** `MODEL_VERSION = 49`. No model change shipped this session — everything below
  is measurement, guards and UI.
- **Card** UFC Fight Night: Rosas Jr. vs. Barcelos. 24 fighters, board live, ~15 picks.
  Full props (TD / R1 SS / CTRL / FP) land **Friday** — audit then, not earlier.
- **Last settled** UFC 331 (Sep 19). Next GLOW-UP number: **448**.

## WHAT THE USER SHOULD DO, IN ORDER
1. **Reload the extension** (`chrome://extensions` → ↻) to pick up 444–447.
2. **Friday:** full props post → run `/ufc-lean-audit`. Watch Slate Check for 444's
   **name-split** row — that is the one that costs a leg its grade.
3. **Saturday:** place, watch. Nothing in the app.
4. **Sunday after settle:** settle → learning cycle → clear lines → generate next → backup.
   Then **read 447's board calibration strip** (ARCHIVE → Calibration). If the board is
   still short ~15pts across buckets → **fit a board-specific recalibration map** (see
   ACCURACY below). Same session: the 1,155 display-date rows.

## SHIPPED THIS SESSION — GLOW-UPs 440–447 (all merged)
- **440** `:has()` perf. Archive class toggle **200ms → 0.1ms**. The finding that
  generalises: **cost follows the `:has()` SUBJECT, not the argument** — 45
  `.plg-event:has()` rules carried all of it, the other 204 measured 0ms.
- **441** the twelve small archive panels, ten levels. Wilson ranking on the three roster
  hit-rate boards (they had never had it), per-stat scales on the bias chart, worst-band
  callout on calibration.
- **442** two **live name splits** aliased (`Heili Alatengheili`→`Alatengheili`,
  `Mikey Gall`→`Mickey Gall`), roster hit-rate gate 2+ → 1+, settle stopped writing a
  display date.
- **443** the hidden-factor chip leads with `+N` again.
- **444** the **NAME-JOIN GUARD** in Slate Check — three checks per card fighter, ack-able
  `err`. A/B'd: aliases ON → 0 hits, OFF → exactly the 2 known splits.
- **445** the MIDDLE chip carries its base rate. Middles paid 1/13 **and that IS the base
  rate** (11 FP middles, mean 8.7% prior, paid 9.1%).
- **446/447** the Grading and Calibration panels now grade the **BOARD**, not just the lean
  engine. This is the big one — see below.

## THE ACCURACY THREAD (the user's stated goal)
**Nothing in the app had ever graded the board.** `Prop Archive Grading` and
`Calibration Curve` both iterated `aiSnapsFinal` = `ai_lean_snapshots_v1` only. Best Picks
runs its own engine and snapshots to `best_picks_snapshots_v1`. So a healthy panel was
describing a population the user was not betting.

Both populations, identical grader, live in the app:

| population | n | overall | A | B | C | D |
|---|---|---|---|---|---|---|
| LEAN ENGINE | 451 | **57%** | 79 | 63 | 54 | 47 |
| BEST PICKS BOARD | 310 | **50%** | 63 | 52 | 45 | 53 |

And the board by **RAW** confidence (447's strip, 282 graded):

| bucket | 50–54 | 55–59 | 60–64 | 65–69 | 70–74 | 75–79 | 80–84 |
|---|---|---|---|---|---|---|---|
| actual | 40% | 51% | 45% | **43%** | 55% | 60% | 67% |
| vs claim | −12 | −6 | −17 | **−24** | −17 | −17 | −15 |
| n | 30 | 68 | 64 | 56 | 29 | 15 | 15 |

**Short in every bucket, but it climbs above 60** → a **LEVEL** problem (~15pt uniform
over-confidence), not a broken ranking. 446's non-monotonic A–D is on DISPLAYED confidence
(the map's output); 447 is RAW. Both true, different objects.

**Root cause:** `initRecalibrationMap` (~line 30674) fits `_recalibrationMap` on
`ai_lean_snapshots_v1` **only**, then it is applied to board picks too.

**NEXT, in order:**
1. **Fit a board-specific recalibration map** — raw board confidence → board outcomes,
   K=6 shrinkage. Uniform over-confidence is exactly what a map fixes. **Read 447's strip
   after Saturday first**: 282 picks, 15–68/bucket, four cells already under the thin line.
2. **Then** a per-stat directional prior. Every stat is better on the UNDER (FP ▼60/▲53,
   SS ▼54/▲50, FT ▼69/▲60) and Platform Bias agrees (FP avg edge −11.8 UD / −13.6 Pick6 /
   −17.7 Betr). MODEL v32 does one slice already. **Fit it AFTER the board map** — fitting
   on top of a mis-levelled confidence bakes the error in.
3. **Watch v47+.** Board by era: pre-v32 48%, v32–46 53%, v47+ 42% on n=67 (~2 cards). Too
   thin to act on. NB: lean snapshots carry **no `modelVersion`**, so that side can't be
   era-split at all.

## OPEN / BLOCKED
- **BLOCKED ON THE USER:** `tryV("C")` / `tryV("B")` / `tryV()` in the console. Picks the
  variant for the `.best-pick-meta` clipping fix — **239–363px of chips hidden per row**,
  including `⚑ UD ONLY` and `Δ`. It is `flex-wrap: nowrap` + `overflow-x: auto` with the
  scrollbar hidden (309f, to save 3px so 8 rows fit). The trade is row height vs never
  hiding a chip. Don't ship blind: `feedback_test_dense_grid_rewrites_visually`.
- **1,155 display-date archive rows** — write path fixed in 442, stored rows deliberately
  deferred to post-card. Plan + collision survey in `project_archive_display_date_rows`.
- **Price the middle window live** — show `P(both) ≈9%` instead of a width.
  `renderMyPositions()` is **synchronous** and needs a 45k-row read → use 444's memoised
  async index pattern. `project_middles_are_base_rate`.
- **Narrow-width board lead** — unverified, needs the Browser pane VISIBLE (a hidden pane
  reports `clientWidth 0` and every layout number is garbage).
- **Archive health panel** — the idea that survived; post-card.

## SCOPED AND *NOT* BUILT, ON PURPOSE
- **Entry timing ("place now or wait")** — KILLED. Open→close drift direction agrees with
  the pooled mean on ~50% of events (DK·SS: 31%). `project_line_drift_not_predictable`.
  **Do not re-derive it** — it suggests itself every time you see the schema.
- **House rules** — the rules that matter can be *computed and shown at the point of
  decision* instead (445 does exactly that). Better than a checklist.

## TRAPS LEARNED THIS SESSION
- **`innerText` is not the screen.** `TOP PICK⚠1` and `1 NEWRicky Simon` looked like
  collisions; the first has `margin-left:5px`+border, the second is `display:block`.
  Measure with `getBoundingClientRect` / `getComputedStyle`.
- **Hidden Browser pane ⇒ `clientWidth === 0`** ⇒ every overflow number is garbage, and
  `resize_window` on top of it moves the WRONG way. Check `clientWidth` first, discard if 0.
- **The board view blocks JS eval for 1–2 min** after load (24 CORS-failing news fetches
  from localhost). Wait with a BACKGROUND `sleep`, then probe with a one-token script.
- **A backup taken MID-WEEK carries `lines_*`** and unlocks the board/Parlay Lab in the
  harness. Post-CLEAR-LINES backups render empty — that is why 404–407 were never seen.
- **`.best-pick-row` stacks FOUR `both` enter animations** — a plain `opacity` on it reads
  back as 1. Needs `!important`; verify with `el.getAnimations().forEach(a=>a.finish())`.
- **Two snapshot stores, different field names**: `activeLine`/`activePlatform` (lean) vs
  `line`/`platform` (board). Extract one grader, never copy it.

## HOW WE WORK
- **Patch workflow:** `gNNN.py` in the session scratchpad with a `rep(old,new)` that asserts
  an exact match count; append CSS as one block before the unique anchor
  `"\n</style>\n</head>"` in `analyzer.html`. Build backslash patterns with `chr(92)`
  OUTSIDE triple quotes; grep for `BS +` after.
- **Build:** `npm run build` (prebuild = clean + guard; **a guard failure DELETES dist**).
  tsc emits on type errors — always `grep -c "error TS"`.
- **dist/ is tracked.** Rebuild + commit dist with every src change.
- **Never fast-forward:** commit on feature → push → `git checkout master` →
  `git merge --no-ff` → push → back to feature.
- **Trailer:** `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>`.
- **Harness:** `preview_start` name `analyzer-preview` (8123). Pre-set the view with
  `printf 'archive' > dev/preview-view.txt`, DELETE it after. Reads the newest
  `~/Downloads/ufc-storage-backup-*.json`. Verify by computed style / DOM values.
- **Scope before you build.** Two features died in scoping this session and that was the
  best work in it. Measure, then decide.
