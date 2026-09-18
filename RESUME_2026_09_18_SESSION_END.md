# RESUME — session close 2026-09-18 13:10 · next session starts HERE

**Branch:** `feature/sleek-theme-v1` @ `a842ba8`, `master` @ `61112e0` (--no-ff merge), both
== origin, tree clean. **Model:** `MODEL_VERSION = 48` (KO/SUB method-of-victory leans).
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. User holds **26 placed legs
and 11 slips** (placed ledger `UFC 331 · 26 · 12 fights · max 4`). **Post-fight session
starts from `RESUME_2026_09_20_POST_331.md`** — its header still says MODEL v47 / `d22994e`;
THIS file supersedes that header, the rest of it (settle checks, learning cycle) applies.
Supersedes `RESUME_2026_09_17_SESSION_END.md` (all of its content is folded in here).
**User workflow (memory `feedback_no_fight_night_live_features`):** builds/places during the
week, watches the card, opens the analyzer AFTER — never mid-card. No live-grading or
fight-night surfaces. No diagnostics on screen (behind `#p6diag`). Never propose Kelly
stakes or My Slate persistence.

## Shipped 09-18 (Friday), all harness-verified — FIRST LIVE LOOK STILL PENDING on all four
Items 1–4 seen live at 13:08 (HELD pills, cards); items 5–11 harness-verified only.
1. **HELD on the board (49d015b)** — `.held-pill` under the play pill: one token per side
   held (`▲ FP×3 ✗ · ▼ TD ✓`; ✓/✗ = `leanForStat` read, line-blind — MY POSITIONS has
   the vintage-aware one). `.line-cell.held-cell` marks the book you hold that stat on:
   the mark lives on `.line-value` (box-shadow) because the CELL already spends
   background-image (glass gradient) AND box-shadow (source ring / hover lift) — a mark on
   either was silently lost. `renderMyPositions` repaints the board once when the held
   map's shape changes (`_heldSigSeen`); safe, `_renderFightersImpl` never calls back.
   Hidden under SLIM ROWS.
2. **Middle → action (5682564)** — `.mp-slate-btn` (`+`) after every MIDDLE / HEDGE chip
   stages the OTHER side into `bestPicksSlate` via `_leanSlateData`, key `name|dir|source`
   (same entry as Best Picks / Line Movers). Strip shows `n staged`. **Fix found on the
   way:** the middle finder AND the movers' BEST chip shopped FP on PrizePicks too —
   different scoring family (GLOW-UP 212) — both now stay inside the held/moved book's
   family (`FP_SCORING_FAMILY`).
3. **UD one line-class rule for SS/TD/FT (3e2cd9a)** — `parseUnderdogApiFighters`: a
   standard (1×/1×) line beats a priced alternate; inside a class SS/TD keep the highest
   (round-variant guard), FT keeps the first. A skipped duplicate writes NOTHING (the old
   SS/TD path let a skipped entry's odds overwrite the kept line's). 7-case node check in
   the scratchpad (`ud_rule_test.js`).
4. **Priced UD lines on the cell (a842ba8)** — UD SS/TD/FT cell whose sides do not both
   pay 1× shows `▲0.83× ▼1.13×` under the value (`.ud-priced`, sub-1× side amber, book
   tag dotted). New fields `ud_<stat>_over_mult / _under_mult` — parser, `mergeFighters`
   allowlist, `RECONCILABLE_LINE_FIELDS`, `types/index.ts`, `AnalyzerFighter`, the UD
   combine loop. Needed because the shared `*_over_odds` are OVERWRITTEN by DK's American
   odds in the combine whenever DK posts the stat. **Only populated after a fetch under
   the new background.js** — a reload without a fetch shows nothing, and that is correct.

5. **Payout-aware EV for Underdog plays** — `udSideMult()`; `computeDetailedEV` prices a
   play whose `leanBestBook` is UD at UD's own multiplier (the shared `*_over_odds` hold
   DK's American odds whenever DK posts the stat); `computePerBookEV` lists a `UD` row
   from the mults and labels the shared pair `DK` only when it holds American odds;
   Parlay Lab's UD row scales its table by the product of the legs' UD multipliers
   (`×0.83` chip, `.pss-scaled`). Harness (overlay on Vera SS UNDER 0.83/1.13): Best
   Picks `@ 0.83× 1.6%` (was `1.00×`); Parlay Lab `UD 2.49x ×0.83 +5%` vs `PP Power 3x
   +27%`. NOTE: UD FT lines were ALREADY priced this way on the live board (Yoo FT OVER
   `@ 0.81×`) because DK posts no FT — the change matters for SS/TD where DK overwrites.
6. **SINCE YOUR LAST BOARD strip on Best Picks** — `.bp-since` above EXPOSURE (hidden
   under FOCUS): today's full pipeline columns vs the newest EARLIER-DAY snapshot of this
   card in `best_picks_snapshots_v1` (keys are `event|UTC date`, one per day). Compared on
   fighter + stat: NEW / DROPPED / FLIPPED (side changed) / MOVED (line changed), names in
   the chips, details in the tooltip. Read from the same storageGet the render already
   makes. Harness: `SINCE 2026-09-17 1d · 3 NEW · 3 DROPPED · 2 MOVED`. Quiet state says
   "same board — n picks". First open on a card with no earlier snapshot shows nothing.

7. **Line leader on LINE MOVERS** — `lineLeadFor(name, stat)` reads `_lineHistory.series`
   (first point where a book's value differs from its first observed value) → per row
   `LED UD → P6 +8h` (leading book in its own hue — the one place book colour is allowed
   on this board; a follower that went the other way in amber; same-fetch followers are
   `=` ties, not leads; single-book movers `SOLO`), header `LEADS UD 10 · BT 4 · P6 4`
   over moves with a real-interval follower, median follow lag in the tooltip.
   Resolution is the fetch cadence. Harness: 20 tagged rows, 4 ties, 1 contra.

8. **IF PLACED by fight (Parlay Lab)** — the exposure strip now also counts FIGHTS: head
   `n fights → n+1`, a `BY FIGHT` group with one chip per bout already carried
   (`Van–Pantoja ×6→×7 both sides`), share % once a stake is typed, `both sides` in amber
   when the slip or the placed slips hold both fighters of the bout (concentration, not
   conflict). Fight key = sorted fighter|opponent, opponent from the leg else the live card.

9. **BY TIMING in the placed ledger** — fourth facet row (`timingCohort`: days between
   `placedAt` and the card's archive date, measured to end of card day; 4D+ EARLY /
   2-3D / 1D / DAY OF), each cell a filter like BY BOOK (`data-timing` on rows) with the
   cohort's CLV-beat record as a trailing token. Same 10-leg floor / 1.5 SE bar. Harness on
   the backup: `4D+ EARLY 27/46 59% clv 32/36 · 2-3D 73/140 52% clv 50/65 · 1D 40/67 60%
   clv 29/32`, all flat (none separated), no DAY OF cohort (user never places day-of).
   **Read:** early entry beats the close ~89% but does not yet hit more — the price story
   and the cash story are different stories, and the ledger now says so.

10. **MY POSITIONS payoff table (2ac7c31)** — `⌗` on a row with a MIDDLE/HEDGE opens three
    result bands (other side only / MIDDLE both / your side only) against recorded money:
    straights = stake+payout, slip legs = slip stake at risk / "alive for $payout" (not
    cash); multiple held lines split the MIDDLE band per line ("alive only above 94.5");
    second side priced only when stake + total-return mult are typed (`_payoffSide`,
    module state; table-only redraw keeps focus). Not sizing advice.
11. **Visit banner per-book fix (2665593)** — "SINCE YOUR LAST VISIT" snapshotted the
    ACTIVE book's line, so P6-active vs PP-active visits read Tsarukyan FP 102.5→72.55
    ▼30 (two scoring families). Keys are now `name|stat|book`; first visit after the change
    reports nothing (old keys never match), then normal. Baselines/CLV were never touched.
- **Jourdain PP FP "not fetching" was timing** — PP posted Fantasy Score (4 fighters) between
  the 12:43 and 13:00 fetches; store now has `fp 45.55 ss 65.5 leg 7.5`; verified on the
  card (FP HISTORY VS LINE (PRIZEPICKS 45.55)). PP posts most UFC props as demon/goblin now
  (Jourdain TD 0.5, FT 14.99) — skipped by design.
- **Live looks taken 13:08 (screenshots):** HELD pills, SS/FP cards, H2H all rendering; the
  four unseen-live items from the morning list are now seen (1–4). Line leader / BY FIGHT /
  BY TIMING / payoff / since-last-board seen only in the harness.

## Shipped 09-17 (all verified live)
GLOW-UP 397–400 (ledger CSS; next LEDGER number is **402**, resume
`RESUME_2026_09_17_LEDGER_PASS_401.md`) · ARCHIVE open 6× faster (16a8eb6) · IF PLACED strip
(bcf381c) · MY POSITIONS (1453b40) · Pick6 KO/SUB MODEL v48 (…166cdef) · **GLOW-UP 401
LINE MOVERS × MY POSITIONS** (5c9fa1f: HELD/BEST/age+sort/positions strip/MODEL ✓✗~) ·
DK chalk on `sideOfferedOnBook` (155a895) · UD FT one-round batch repost was REAL
(68a3c4e is a guard; memory `project_underdog_alt_lines_overwrite.md`) · 2-leg UD slip
recorded at entry lines (Steveson 98.99 + Tsarukyan 86.99, $150→$375, keys `…|fp|underdog`).

## Open checks (need the user's board)
- **Pick6 TD/CTRL on the slate strip** — Friday is the drop; 58fa0e2's fix has still not
  been seen. If `P6 missing TD · CTRL` persists after a Friday fetch, inspect with `#p6diag`.
- **Shahbazyan FP middle +17.5** (P6 OVER 73.5 held vs UD UNDER 90.99): same family so
  it is legitimate by the rules, but a 17-point gap between books usually means a stale
  line — check UD's app before treating it as free money.
- ~~EV path reading UD multipliers~~ — DONE 11:45 (see item 5 below).

## Next-session candidates (ranked; build-week list is now EMPTY)
**Post-331 (Sunday, from `RESUME_2026_09_20_POST_331.md`)**
1. **Post-card digest on first ARCHIVE open** — hit/miss with margins, slips cashed/bust
   with the killer leg, CLV, MODEL WITH/AGAINST graded vs outcomes. First card with KO/SUB
   legs to grade — watch the Pantoja SUB OVER leg settle.
2. **MODEL v49: FP thin-history shrinkage** (designed, measured, deferred) + revisit the
   KO/SUB fair-line heuristic (0.55/mult) once those legs settle.
Still open from earlier: ledger CSS pass 402. (Backup-stale badge fixed db5d246 — auto-backups
count; normalizeName diacritics turned out to be DONE since 09-03 — memory index was stale.)

## Contract reminders
- Every src change: `npm run build` (prebuild = clean + guard; a guard failure DELETES
  dist — `tsc` still EMITS on a type error, so check the grep, not the file's timestamp),
  commit dist with it, push feature, `master` gets a `--no-ff` merge. Never fast-forward.
- Patches as `.py` written with the Write tool and run from the scratchpad — a bash
  heredoc holding a long Python block broke on quoting twice today.
- Storage-mutating snippets: read-only dump → 💾 Backup → write, dry-run in node first.
- Harness: `preview_start` analyzer-preview; 5–8 min of `1+1` probes before the pane
  answers; paint is invisible — the user's screenshot is the only visual proof; delete
  `dev/preview-overlay.json` after any overlay test (done today).
- Ledger CSS passes: `RESUME_2026_09_17_LEDGER_PASS_397.md` §THE CONTRACT.
