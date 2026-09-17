# RESUME — session close 2026-09-17 13:30 · next session starts HERE

**Branch:** `feature/sleek-theme-v1` @ `166cdef`, `master` @ `b752b1b`, both == origin, tree clean.
**Model:** `MODEL_VERSION = 48` (KO/SUB method-of-victory leans). Predictions board will show
the "model moved" chip until the user regenerates.
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. User holds ~24 placed legs and
8 slips ($335 pending). Post-fight session starts from `RESUME_2026_09_20_POST_331.md`.
**User workflow (memory `feedback_no_fight_night_live_features`):** builds/places during the
week, watches the card, opens the analyzer AFTER — never mid-card. Do not propose live
grading or fight-night surfaces. Does not want diagnostics on screen (keep behind `#p6diag`).

## What shipped today (all verified live unless noted)
1. GLOW-UP 397–400 (35 CSS levels on the ledgers; 255 since 375). 400's L1–L3 are fight-night
   surfaces the user will likely never see; 401 resume: `RESUME_2026_09_17_LEDGER_PASS_401.md`.
2. ARCHIVE open ~6× faster (16a8eb6): normalizeName memo, one archive read, indexed line
   backtest. `content-visibility` on sections REVERTED (blank paint in real Chrome).
3. Parlay Lab **IF PLACED** exposure strip (bcf381c).
4. **MY POSITIONS** panel under LINE MOVERS: held legs vs board + middle finder (1453b40).
5. **Pick6 Knockouts / Submissions (method of victory)** — end to end, MODEL v48:
   - scraper: tabs clicked after Takedowns, before Time/CTRL (worker closes the tab on CTRL);
     cards have NO aria-label → name from the card's first line, resolved by initial+last;
     **the real bug was scrapePick6's result filter dropping fighters with only a method line
     (d7128d4)** — five diagnostic rounds pointed past it. Multiplier parsed from the button row.
   - fields `line_ko/ko_mult/ko_under_available`, `line_sub/…` → `line_p6_ko/p6_ko_mult/…`;
     assumed 0.5 (`p6_ko_assumed`) for any Pick6 fighter without a capture (rail chips,
     coverage, movers ignore assumed lines).
   - `calcMethodLean`: p = shrunk own rate (KO base .15 / SUB .09, K=6), opp susceptibility,
     cap 0.85×ML win prob, clamp 2–60%; fair = min(0.6, 0.55/mult); OVER only if edge ≥10%,
     p ≥ 8%, p−fair ≥ 3pts (166cdef). conf = p.
   - KO LEAN / SUB LEAN panels with OVER-only picker; Parlay Lab (KO/SUB filter chips, ranked
     or off-board with p); ledgers; settle grades propType KO/SUB as 1 when won by that method.
   - Verified live 13:22: Van KO 1.3x/SUB 9.7x, Pantoja KO 4.8x/SUB 1.9x, Ruffy SUB 18.4x;
     user placed Pantoja SUB OVER in a 4-leg slip.

## Added 15:30 — GLOW-UP 401 (5c9fa1f, master e6612f1): LINE MOVERS × MY POSITIONS
JS+CSS, harness-verified, **first live look pending** (Pick6 TD/CTRL not posted yet —
Friday drop, not a fetch fault). L1 HELD chip + filter on mover rows (judged vs your
ENTRY line) · L2 BEST book still beating the moved close for the leaned side · L3 age
of last change + SIZE/RECENT sort · L4 positions command strip + filters · L5 MODEL
✓/✗/~ (vintage = lean flipped only because the line passed your entry). The next
LEDGER pass is **402** (the 401 resume file's contract still applies).

## Open items / next candidates (user-ranked, none urgent before Saturday)
- **Pick6 TD / CTRL missing on today's fetches**: the cached fetch URL became a /category/
  page whose strip has no Takedowns/Time tab. Content no longer caches such pages; the
  fetch opens the plain board alongside a cached category URL (58fa0e2). CHECK the next
  fetch's slate strip: `P6 missing TD · CTRL` should be gone. If not, the plain `?sport=UFC`
  board may also have lost those tabs (DK layout) — inspect with `#p6diag`.
- Fair-line heuristic (0.55/mult) is a guess at Pick6 pricing — revisit after a few KO/SUB
  legs settle. Pick6's per-pick multiplier is NOT in Parlay Lab's EV (payout table is per pick).
- The Parlay Lab exposure strip counts fighters, not fights (same-fight concentration idea).
- Post-card digest on first ARCHIVE open; FP thin-history shrinkage (MODEL v49, post-331);
  BY TIMING in the parlay ledger; HELD ×n tags on board rows; line-blind conflict chip;
  PropArchiveService.normalizeName diacritics; backup-stale badge ignores auto-backups.
- Harness: `dev/chrome-shim.js` now routes EVERY rAF through a timer (occluded pane ≠ hidden).
  Paint is invisible in the harness — anything paint-dependent needs the user's screenshot.
