# RESUME — session close 2026-09-18 18:45 · next session starts HERE

**Branch:** `feature/sleek-theme-v1` @ `b2461e7` (+ this docs commit), `master` @ `b424031`
(--no-ff), both == origin, tree clean. **Model:** `MODEL_VERSION = 48` (KO/SUB leans).
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. User holds **26 placed legs
and 11 slips** ($335 pending; placed ledger `UFC 331 · 26 · 12 fights · max 4`).
**Post-fight session starts from `RESUME_2026_09_20_POST_331.md`** — its header still says
MODEL v47 / `d22994e`; THIS file supersedes that header, the rest of it (settle checks,
learning cycle) applies. Supersedes `RESUME_2026_09_17_SESSION_END.md`.
**User workflow (memory `feedback_no_fight_night_live_features`):** builds/places during the
week, watches the card, opens the analyzer AFTER — never mid-card. No live-grading or
fight-night surfaces. No diagnostics on screen (behind `#p6diag`). Never propose Kelly
stakes or My Slate persistence.

## EVERY LIST IS EMPTY — 20 items shipped 09-18, nothing left that is not gated on results
Build-week candidates, the extras list, both hardening items, the post-card digest (built
early), ledger pass 402, and the five "any more features" items all shipped. Sunday's work
is settle 331 → read the digest → MODEL v49; ledger pass **403** if another sweep is wanted.

## Shipped 09-18 (items 1–4 seen live at 13:08; the rest harness-verified only)
1. **HELD on the board (49d015b)** — `.held-pill` under the play pill; `.line-cell.held-cell`
   marks the held book on `.line-value`; board repaints once via `_heldSigSeen`.
2. **Middle → action (5682564)** — `.mp-slate-btn` stages the other side into `bestPicksSlate`;
   **FP family gate** on the middle finder and the movers' BEST chip.
3. **UD one line-class rule SS/TD/FT (3e2cd9a)** — standard beats priced alt; skipped dupes
   write nothing.
4. **Priced UD lines on the cell (a842ba8)** — `▲0.83× ▼1.13×`; fields `ud_<stat>_over/under_mult`
   through parser / mergeFighters / reconcile / types / combine.
5. **Payout-aware EV (e0e2251)** — `udSideMult()`; UD plays priced at UD's multiplier; Parlay
   Lab UD row scaled by the legs' multipliers.
6. **SINCE YOUR LAST BOARD (648ae78)** — Best Picks diff vs the newest earlier-day snapshot.
7. **Line leader (3f048a5)** — `LED UD → P6 +8h`, `LEADS` header, ties `=`, `SOLO`.
8. **IF PLACED by fight (db94ebf)** — Parlay Lab exposure counted by bout, `both sides`.
9. **BY TIMING (32d6476)** — placed-ledger facet row with CLV token. Read: early entries beat
   the close ~89% but hit 59% vs 60% (1D) vs 52% (2-3D); all inside 1.5 SE.
10. **Payoff table (2ac7c31)** — `⌗` on a MY POSITIONS row: three result bands vs recorded
    money, per-line MIDDLE band, second side priced only when typed. Not sizing advice.
11. **Visit banner per-book (2665593)** — keys `name|stat|book`; fixed a cross-book ▼30.
12. **Backup-stale badge (db5d246)** — auto-backups count.
13. normalizeName diacritics — already done 09-03; memory index corrected.
14. **POST-CARD DIGEST (96e7100)** — `.dg` at the top of ARCHIVE for the newest card whose
    placed legs ALL settled (`placedLedgerData.digest`, `parlayLedgerData.slipsByEvent`).
    Head `42/65 LEGS · 3/22 SLIPS 13 one-away · +$563 on $1254 · 31/37 BEAT CLOSE · 10/15 WITH ·
    2/4 AGAINST · 16 CLOSE`; KILLERS chips; MISSED/HIT columns with actual, margin, book, clv,
    `board ✓/✗`, `killed n · n sole` (exact label match). NEW until `✓ read`
    (localStorage `archive_digest_seen_v1` = event key). **Sunday: after settling 331 it
    must name 331; if it still says Noche a 331 leg is still pending.**
15. **GLOW-UP 402 (13dfed2)** — CSS-only ledger pass: clv-token underline ≥80%, sole-miss
    killers dashed, book-chip hover → that card's slips, heaviest killer ringed, timing-cell
    hover → cohort rows. Next ledger number **403**.
16. **NEW LINES in the visit banner (6c95ab4)** — `📌 11 new lines · P6 CTRL ×7 · PP FP ×4`.
17. **BUSTED BY · ALL CARDS (6c95ab4)** — season killers by side|stat above the parlay cards.
    **Read: OVER FP legs sat in 36/65 busted slips (55%), 12 as the sole miss**; then OVER SS
    19, UNDER FP 14, OVER CTRL 14. The leg type that kills the user's slips.
18. **CLV token on every facet cell (dc7d9c1)** — BY BOOK/STAT/SIDE via one `tally` + `clvOf`.
    Read: UD beats the close 93% but hits 58%; PP 67% / 72%; Betr 75% / 43%.
19. **YOUR RECORD with this fighter (f8bf871)** — `.rec-pill` beside the held pill from
    `_placedHistory` (loaded once per page). **No 331 fighter has a prior settled leg, so
    nothing shows this card** — verified against the store; overlay-tested on Van.
20. **MIDDLES that paid (7c0ba54)** — fifth placed-ledger row (`pairTally`). **Read: MIDDLE
    1/11 both cashed, 10 split; REVERSE 0/1; HEDGE 1** — the second side has bought splits,
    not doubles; the windows were narrow and far from the actuals.

## Things learned 09-18
- Jourdain PP FP "not fetching" was timing (PP posted Fantasy Score between fetches); PP
  now posts most UFC props as demon/goblin — skipped by design.
- UD FT drifters (`UD 7.5→2.5 ▼5 · SOLO`) are the REAL 09-17 repost, not a bug.
- Pick6 TD/CTRL landed Friday — 58fa0e2 confirmed; that open item is closed.
- Three reads the ledgers now state that the user should hear when building: FP OVER is the
  slip-killer (17); softest prices ≠ most cashes, by book and by timing (9, 18); middles have
  paid 1/11 (20). None of these are model changes — they are the user's own record.
- Still unseen live: items 5–10, 14–20. Shahbazyan's +17.5 FP middle (P6 OVER 73.5 vs UD
  UNDER 90.99) — **CLOSED 18:50**: user checked the Pick6 board, 73.5 is live with both
  sides; it is a real cross-book gap, not a stale line. Same board confirmed Pantoja /
  Ferreira / Menifield / Moura FP as More-only (matches the `fp_under_available` chain).

## Next session (Sunday 09-20, from `RESUME_2026_09_20_POST_331.md`) — ranked
1. **Settle 331, read the digest** (first live look). Watch the Pantoja SUB OVER leg grade
   (first KO/SUB settle: propType KO/SUB = 1 when won by that method).
2. **MODEL v49: FP thin-history shrinkage** (designed, measured, deferred) + revisit the
   KO/SUB fair-line heuristic (0.55/mult) once those legs settle.
3. Ledger CSS pass **403** (`RESUME_2026_09_17_LEDGER_PASS_397.md` §THE CONTRACT; taken
   pseudo-elements listed there; 402 took none).
Rejected/settled — do not re-propose: Kelly stakes; My Slate persistence; fight-night live
surfaces; SS/TD alt-line "highest wins" (now one-class rule).

## Contract reminders
- Every src change: `npm run build` (prebuild = clean + guard; a guard failure DELETES dist —
  `tsc` still EMITS on a type error, so check the error grep, not the file timestamp),
  commit dist with it, push feature, `master` gets a `--no-ff` merge. Never fast-forward.
- Patches as `.py` written with the Write tool and run from the scratchpad — a bash heredoc
  holding a long Python block broke on quoting twice.
- Storage-mutating snippets: read-only dump → 💾 Backup → write, dry-run in node first.
- Harness: `preview_start` analyzer-preview; 5–8 min of `1+1` probes before the pane
  answers; paint is invisible — the user's screenshot is the only visual proof; `computer`
  hover frame is 800×600 against a 1024×768 viewport (×0.78125); delete
  `dev/preview-overlay.json` / `dev/preview-view.txt` after use (both clean now).
