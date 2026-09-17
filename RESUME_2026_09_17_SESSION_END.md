# RESUME — session close 2026-09-17 18:15 · next session starts HERE

**Branch:** `feature/sleek-theme-v1` @ `68a3c4e`, `master` @ `2805b64` (--no-ff merge), both
== origin, tree clean. **Model:** `MODEL_VERSION = 48` (KO/SUB method-of-victory leans).
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. User holds **26 placed legs
and 11 slips** on the card (placed ledger `UFC 331 · 26 · 12 fights · max 4`). Post-fight
session starts from `RESUME_2026_09_20_POST_331.md` — its header still says MODEL v47 /
`d22994e`; this file supersedes that header, the rest of it (settle checks, learning cycle)
still applies.
**User workflow (memory `feedback_no_fight_night_live_features`):** builds/places during
the week, watches the card, opens the analyzer AFTER — never mid-card. No live-grading or
fight-night surfaces. No diagnostics on screen (keep behind `#p6diag`). Never propose Kelly
stakes or My Slate persistence.

## What shipped today, in order (all verified live on the user's board)
1. GLOW-UP 397–400 (ledger CSS, 35 levels; 255 since 375). Ledger passes resume from
   `RESUME_2026_09_17_LEDGER_PASS_401.md` — **the next LEDGER number is 402** (401 was
   used by the movers/positions pass below).
2. ARCHIVE open ~6× faster (16a8eb6). `content-visibility` on sections REVERTED (blank paint).
3. Parlay Lab **IF PLACED** exposure strip (bcf381c).
4. **MY POSITIONS** panel under LINE MOVERS (1453b40): held legs vs board + middle finder.
5. **Pick6 KO/SUB method of victory, MODEL v48** (a0ebb2f…166cdef): scraper, `calcMethodLean`,
   KO LEAN / SUB LEAN panels, Parlay Lab chips, settle grades propType KO/SUB. Real bug was
   scrapePick6's result filter dropping method-only fighters (d7128d4).
6. **GLOW-UP 401 — LINE MOVERS × MY POSITIONS, five levels (5c9fa1f, master e6612f1).**
   JS+CSS like 201. L1 `HELD ▲×n` chip on mover rows, coloured against the ENTRY line you
   hold (not the opening baseline — first draft disagreed with the positions panel by one
   row), `HELD` filter, header/mini counts; join = module-level `_heldByFighterStat`, filled
   by `renderMyPositions` which runs FIRST inside `renderLineMovementSummary`. L2 `BEST <book>
   <line>` — another book still beating the moved close for the leaned side. L3 age of the
   source book's last change (`12m`/`3h`, fresh <2h) + SIZE/RECENT sort. L4 positions command
   strip + filters (`_positionFilter`). L5 `MODEL ✓/✗/~` per position; `~` = vintage (lean
   flipped only because the line passed your entry; projection = `projectionForLeg`, the
   ledger's number). Trap fixed in passing: sort buttons share `.mvs-filter` — the filter
   handler is bound on `[data-mover-filter]` or a sort click resets the filter.
7. **DK chalk on the shared side gate (155a895):** `sideOfferedOnBook` (used ONLY by the
   middle finder + the BEST chip) now applies `dkSideChalk` (−300 or worse) like Best Picks.
8. **UD FT batch repost (68a3c4e) — the moves were REAL, the patch is a guard.** 16:42 fetch:
   six fighters' UD FT lines moved exactly one round (four down — Steveson to a 2.5-min line
   at 0.83×/1.13× — two up) while Betr/PP never moved. Looked like an alternate line
   overwriting the standard (FT slot was last-write-wins over every `over_under_lines`
   entry). Parser now prefers the 1×/1× standard class; user reloaded + fetched and values
   did NOT revert → UD reposted its FT market with no standard line beside the priced ones.
   Memory `project_underdog_alt_lines_overwrite.md` says so. SS/TD still use "highest
   wins" (a higher priced alt would win) — not seen, noted, not changed.
9. **Manual entry (storage, not code):** 2-leg Underdog Champions slip recorded at entry
   lines after the board moved — Steveson OVER FP 98.99 + Tsarukyan OVER FP 86.99, $150
   bonus → $375, placed 09-17 17:58, keys `…|over|fp|underdog`. `added legs: 2 | added
   parlays: 1 | legs 24→26 | parlays 10→11`. Dry-run twice in node first (scratchpad
   `merge331.js`). If the $150 bonus is not real money at risk the user clears the stake
   via the money chip (blank = not tracked, never 0).

## Things observed today worth knowing
- Pick6 TD/CTRL "missing" mid-week = DK has not posted them (Friday drop), NOT the fetch.
  58fa0e2's fix is still unverified — check the slate strip Friday.
- A Pick6 fetch came back `none posted ▼24` once (16:53) and was fine on the next pass —
  an empty pass, not a wipe.
- UD now posts PRICED lines (non-1× payouts) as its only line on some props. Steveson FT
  2.5 at 0.83× over is the live example. Whether the FT/SS/TD leans and Parlay Lab EV read
  the UD multipliers at all is an open question (candidate 3 below).
- Harness: `dev/chrome-shim.js` routes EVERY rAF through a timer; paint is invisible there
  — screenshots come from the user. The dev server died during a usage-limit pause; just
  `preview_start` again.

## Next-session candidates (user asked; ranked)
**Post-331 (Sunday, from `RESUME_2026_09_20_POST_331.md`)**
1. **Post-card digest on first ARCHIVE open** — hit/miss with margins, slips cashed/bust
   with the killer leg, CLV, and MODEL WITH/AGAINST graded vs outcomes (the positions
   panel computes the pre-fight read; the digest closes the loop). First card with KO/SUB
   legs to grade — watch the Pantoja SUB OVER leg settle.
2. **MODEL v49: FP thin-history shrinkage** (designed, measured, deferred) + revisit the
   KO/SUB fair-line heuristic (0.55/mult) once those legs settle.
**Build-week**
3. **Priced-line awareness for Underdog** — `PRICED 0.83×` chip on the line cell and
   payout-adjusted EV if the leans/Parlay Lab ignore UD multipliers.
4. **HELD on the board rows/cards** — `_heldByFighterStat` exists; ALL FIGHTERS / lean rows
   / fighter cards can carry the same chip cheaply.
5. **Middle → action** — `+` on the MIDDLE chip stages the other side into My Slate.
**Hardening**
6. UD parser SS/TD one-class rule (same as the FT fix, ~10 lines).
7. Friday: confirm Pick6 TD/CTRL land on the slate strip.
Also still open from earlier: Parlay Lab exposure strip counts fighters not fights;
BY TIMING in the parlay ledger; PropArchiveService.normalizeName diacritics; backup-stale
badge ignores auto-backups.

## Contract reminders
- Every src change: `npm run build` (prebuild = clean + guard; a guard failure DELETES
  dist), commit dist with it, push feature, `master` gets a `--no-ff` merge. Never a
  fast-forward.
- Storage-mutating snippets: read-only dump → 💾 Backup → write, dry-run in node first.
- Ledger CSS passes: `RESUME_2026_09_17_LEDGER_PASS_397.md` §THE CONTRACT.
