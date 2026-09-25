# RESUME — 2026-09-24 (Thu night, fight week) · START HERE

Supersedes `RESUME_2026_09_24_SESSION_END.md` (keep it for 440–447 and the accuracy
thread; don't extend it). Card is **Saturday 2026-09-26**, Rosas Jr. vs. Barcelos.

## STATE
- **Branch** `feature/sleek-theme-v1`, **master** = merged (no-ff), both == origin, tree clean.
- **MODEL_VERSION = 50** (was 49 at the start of the night — see MODEL v50 below).
- **Next GLOW-UP: 460.** 448 is used (shipped, then reverted).
- User must **reload the extension** (`chrome://extensions` → ↻) to pick up anything.

## WHAT THE USER DOES, IN ORDER
1. **Friday:** full props land → run `/ufc-lean-audit`. Re-check v50's picks against the
   same-fight + placeability rules. Watch Slate Check for 444's name-split row.
2. **Saturday:** place, watch. Nothing in the app.
   **Do NOT place Rodolfo Vieira FP OVER 73.5** (overs #8) — 55% WIN, ~+5% on an ASSUMED
   price, ⚠, his own avg 68.7 / proj 69.9 sit under the line. It only backfilled after v50
   (see knock-on below). Treat the overs column as 7 real picks.
3. **Sunday after settle:** settle → learning cycle → clear lines → generate next → backup.
   Then, in order: read 447's board calibration strip (ARCHIVE → Calibration) → fit the
   board-specific recalibration map → the 1,155 display-date archive rows → **remove the
   Best Picks trace** (below) → fix this repo's older resume docs that still say v49.

## MODEL v50 — the important thing from tonight (b0a6e08)
**Symptom:** Ricky Simon's #1 OVER flipped between SS OVER 23.5 (78% / +56%) and TD OVER 1.5
(64% / +28%) across reloads — both states captured in the same minute. Present before any
of tonight's UI work.

**Cause (measured with an in-app trace):** `sortCandidates` chose among a fighter's
same-direction candidates on RAW `conf + sourceBonus`, and raw conf is not one scale across
stat families — TD raw 89 → 64% calibrated, SS raw 87 → 78%. The two sat within 2 points, so
live line updates tipped the #1 back and forth. The tie-break read `lean.ev`, **which no lean
ever sets** (always 0 − 0). Within one session it was stable (`__bpFlips()` = 0 over 11
renders) — a knife-edge between data states, not a render race.

**Fix:** after the raw sort, a same-direction candidate displaces the raw winner when its
CALIBRATED win (`evWinProb`, the row's WIN %) is **≥ 2 pts higher** and **both own their
calibration curve** (`hasOwnRecalibration`: fp / ss / td / ft with a 2+ bucket type map).
**TRAP found doing it:** `getRecalibratedConfidence` sends every source except ss/td/ft to
the **Fantasy** curve — a "recalibrated" CTRL / R1 SS / KD / KO / SUB is FP's history. So
the guard is own-curve, never the `recalibrated` flag.

**Live result (22:52):** Ricky → SS (by 14 pts, stable), Raoni Barcelos TD → SS (78% vs 64%),
Ailin Perez TD → FT 12.5 UD (67% / +9% — v50 picks hit rate, not payout; her TD was +34%),
Brady Hiestand unchanged (CTRL borrows FP's curve).
**Knock-on:** Raoni-SS + Rosas-Jr-TD became a same-fight opposite-stat OVER pair → the
correlation pass cut Rosas Jr TD OVER 3.5 → Rodolfo Vieira FP OVER backfilled #8 (don't
place). *When a selection change moves one pick, check its same-fight partner and the backfill.*

**After the card:** the Grading/Calibration panels split by `modelVersion` — judge v50 there.

## THE TRACE — diagnostic, still in the code, REMOVE SUNDAY
In-memory ring of the last 12 Best Picks renders (never written to storage), in
`renderBestPicks` (`bpTraceRun`) + module-level helpers above it (`BpTraceRow`). Console:
`__bpWhy('Name')` · `__bpVerdicts('Name')` · `__bpFlips()` · `__bpImpact()`. Kept through the
card so any new flip can be diagnosed in one line.

## UI SHIPPED TONIGHT (all on Best Picks, all previewed live first)
- **448** meta rail wraps — **REVERTED**: user wants the ONE-LINE rail (memory:
  `feedback_keep_one_line_best_picks_rail`). Don't propose wrapping again.
- **449** ten levels, room for the one-line rail (grid split, full-width columns, `OVER · TD`,
  book chip drops its repeated line, char-fitted floors, edge fade, reason echo stripped…)
- **450** pass 2 (names before opponent, rail `order` puts warnings/ONLY/PLACED first, vig
  hidden, table header hidden, cut-bar aligned) · **451** `★ ⚠N` badge in COMPACT
- **452–459** eight HUD passes (brackets, meters, reticles, chamfers, signal bars, gauges,
  status LEDs, boot sequence, −EV hatch…). Detail per level: memory
  `project_ui_evolution_roadmap` + the labelled blocks at the end of `analyzer.html`.
- **Spotlight fix** (after 457): dims only while a ROW is hovered, not the column.
- Known cosmetic open: **456 L10 name mark renders full-width**, not the intended 22px —
  unexplained, kept as the user saw it.

## TRAPS LEARNED TONIGHT
- **Preview in the user's Chrome, then build.** A console toggle panel (checkbox per level
  + a live measurement line) caught what the hidden harness never could. Add an
  **alignment guard** (both column header heights + column tops) — the UNDERS header is at
  its width limit and any header addition wraps it (454's `│` dividers did).
- **"Keep them all" ≠ checked.** Compare every before/after for column alignment, empty
  boards, and stretched marks before building.
- **A dead rule can come alive:** an entrance animation with `fill-mode: both` pins its last
  keyframe over normal rules. `.bp-weak {opacity:.6}` was dead for months until 458 replaced
  the entrance. (memory: `project_css_silent_failures`, sixth way.)
- **Never `@property`-register `--p`** — used ~38× app-wide. The gauge animates `--bpg`.
- Boot animations need `!important` to beat `g103-pick-enter` → gate them in
  `prefers-reduced-motion: no-preference` or they also beat the app's reduced-motion rule.
- **Python text-mode writes on Windows emit CRLF** → the storageSet guard (searches `\n}\n`)
  fails → **prebuild DELETES dist**. Write with bytes / `newline=''`; check `\r\n` count = 0.
- Hidden Browser pane ⇒ harness JS eval blocks 1–2 min and layout reads 0 — use synthetic
  elements + `getComputedStyle` for cascade checks, the user's screenshots for layout.

## HOW WE WORK (unchanged)
- Build `npm run build` (guard failure deletes dist; `grep -c "error TS"`). dist/ is tracked.
- Commit on feature → push → `git checkout master` → `git merge --no-ff` → push → back.
- Trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Any lean/pick-logic edit: load `ufc-lean-audit` first, bump `MODEL_VERSION`.
- Standing: verification asks are NUMBERED STEPS with visible click paths.
