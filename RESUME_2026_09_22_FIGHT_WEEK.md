# RESUME — 2026-09-22 (Tue, fight week) · START HERE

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
