# RESUME — session close 2026-09-18 17:05 · next session starts HERE

**Branch:** `feature/sleek-theme-v1` @ `96e7100` (+ this docs commit), `master` @ `94d4925` (--no-ff), both == origin,
tree clean. **Model:** `MODEL_VERSION = 48` (KO/SUB method-of-victory leans).
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. User holds **26 placed legs
and 11 slips** ($335 pending; placed ledger `UFC 331 · 26 · 12 fights · max 4`).
**Post-fight session starts from `RESUME_2026_09_20_POST_331.md`** — its header still says
MODEL v47 / `d22994e`; THIS file supersedes that header, the rest of it (settle checks,
learning cycle) applies. Supersedes `RESUME_2026_09_17_SESSION_END.md`.
**User workflow (memory `feedback_no_fight_night_live_features`):** builds/places during the
week, watches the card, opens the analyzer AFTER — never mid-card. No live-grading or
fight-night surfaces. No diagnostics on screen (behind `#p6diag`). Never propose Kelly
stakes or My Slate persistence.

## EVERY LIST IS EMPTY — including the post-card digest, built early
The build-week candidates, the extras list, both hardening items AND the post-card digest
(Sunday's #1) shipped 09-18. Sunday's first open after 331 should just work: settle, then
the digest is the first thing on ARCHIVE. Remaining Sunday work: MODEL v49 + KO/SUB
fair-line revisit (need 331's results), ledger CSS pass 402.

## Shipped 09-18 (13 items; 1–4 seen live at 13:08, the rest harness-verified only)
1. **HELD on the board (49d015b)** — `.held-pill` under the play pill (`▲ FP×3 ✗ · ▼ TD ✓`,
   ✓/✗ = `leanForStat`, line-blind); `.line-cell.held-cell` marks the book you hold on
   `.line-value` (the CELL already spends background-image AND box-shadow). Board repaints
   once when the held map's shape changes (`_heldSigSeen`). Hidden under SLIM ROWS.
2. **Middle → action (5682564)** — `.mp-slate-btn` after MIDDLE/HEDGE stages the other side
   into `bestPicksSlate` (key `name|dir|source`); `n staged` in the strip. **FP family gate**:
   middle finder + movers' BEST chip stay inside the held/moved book's `FP_SCORING_FAMILY`.
3. **UD one line-class rule for SS/TD/FT (3e2cd9a)** — standard (1×/1×) beats a priced alt;
   inside a class SS/TD keep highest, FT keeps first; a skipped duplicate writes nothing.
4. **Priced UD lines on the cell (a842ba8)** — `▲0.83× ▼1.13×` under the value, sub-1× side
   amber. New fields `ud_<stat>_over/under_mult` (parser, `mergeFighters`, reconcile groups,
   types, UD combine) because DK's American odds overwrite the shared `*_over_odds`.
5. **Payout-aware EV (e0e2251)** — `udSideMult()`; `computeDetailedEV` prices a UD play at
   UD's multiplier; `computePerBookEV` gets a UD row; Parlay Lab's UD row scales by the
   product of leg multipliers (`×0.83` chip). Harness: Vera SS UNDER `@ 0.83× 1.6%` (was
   `1.00×`); `UD 2.49x ×0.83 +5%` vs `PP Power 3x +27%`.
6. **SINCE YOUR LAST BOARD (648ae78)** — `.bp-since` above EXPOSURE on Best Picks: today's
   columns vs the newest EARLIER-DAY snapshot (`best_picks_snapshots_v1`, keys `event|UTC
   date`): NEW / DROPPED / FLIPPED / MOVED with names. Hidden under FOCUS.
7. **Line leader (3f048a5)** — `lineLeadFor()` from `_lineHistory`; rows `LED UD → P6 +8h`
   (leader in its book hue, contra follower amber, same-fetch `=` tie, `SOLO`); header
   `LEADS UD 10 · BT 4 · P6 4`, median follow lag in the tooltip.
8. **IF PLACED by fight (db94ebf)** — Parlay Lab strip: `n fights → n+1`, `BY FIGHT` chips
   (`Van–Pantoja ×6→×7 both sides`), share % once a stake is typed.
9. **BY TIMING (32d6476)** — placed-ledger facet row: 4D+ EARLY / 2-3D / 1D / DAY OF with
   CLV-beat token, filterable (`data-timing`). **Read on the real ledger:** early entries
   beat the close ~89% but hit 59% vs 60% (1D) vs 52% (2-3D) — all inside 1.5 SE; the price
   story and the cash story are different stories.
10. **Payoff table (2ac7c31)** — `⌗` on a MY POSITIONS row with a middle/hedge: three result
    bands vs recorded money (straights = stake+payout; slip legs = stake at risk / "alive
    for $payout", not cash); multiple held lines split the MIDDLE band per line; second
    side priced only when stake + total-return mult are typed (`_payoffSide`, table-only
    redraw keeps focus). Not sizing advice.
11. **Visit banner per-book (2665593)** — "SINCE YOUR LAST VISIT" snapshotted the ACTIVE
    book's line → P6-active vs PP-active read Tsarukyan FP 102.5→72.55 ▼30 (two scoring
    families). Keys now `name|stat|book`; the first visit after the change reports nothing.
12. **Backup-stale badge (db5d246)** — reads max(manual `ufc_last_backup_ts`, auto
    `__autoBackupLastTs`); title says `(auto)`.
13. normalizeName diacritics — was ALREADY DONE (09-03); the memory index was stale, fixed.
14. **POST-CARD DIGEST (17:05)** — `.dg` at the top of ARCHIVE for the newest card whose
    placed legs have ALL settled (`placedLedgerData.digest`; `parlayLedgerData.slipsByEvent`
    carries per-card slip tallies + killers). Head: `42/65 LEGS 65% · 3/22 SLIPS 13 one-away ·
    +$563 on $1254 · 31/37 BEAT CLOSE · 10/15 WITH · 2/4 AGAINST · 16 CLOSE`; body: KILLERS
    chips, MISSED (sorted by margin) and HIT columns, each leg with actual, margin, book,
    clv, `board ✓/✗` (closing Best Picks snapshot side), `killed n · n sole` (matched on the
    EXACT killer label — fighter+side+line+stat; a looser match put Silva's FP kills on
    his KD/TD/PP-FP hits). NEW until `✓ read` (localStorage `archive_digest_seen_v1` =
    event key), then a one-line strip with `▾ open`. Verified on Noche UFC in the harness.
    **Sunday check:** after settling 331, the digest should name 331, not Noche; if it
    still says Noche, a 331 leg is still pending (the digest requires ALL legs settled).
15. **GLOW-UP 402 (18:20)** — CSS-only ledger pass, five levels on the BY TIMING row and the
    killers strip (clv-token underline ≥80%, sole-miss killer dashed, book-chip hover → that
    card's slips, heaviest killer ringed, timing-cell hover → cohort rows). Details in the
    roadmap memory. Next ledger number **403**.
16. **NEW LINES in the visit banner (18:15)** — keys present now, absent at the last visit,
    grouped book·stat (`📌 11 new lines · P6 CTRL ×7 · PP FP ×4`); banner shows for new
    lines alone; gated on the previous snapshot having three-part keys.
17. **BUSTED BY · ALL CARDS (18:15)** — season roll-up of the killers strip by side|stat above
    the parlay cards (`seasonKillers` in parlayLedgerData; hidden under 5 busted slips).
    **Real finding on the user's ledger: OVER FP legs sat in 36/65 busted slips (55%), 12 as
    the sole miss** — then OVER SS 19, UNDER FP 14, OVER CTRL 14. Worth raising when the
    user builds slips: FP OVER is the leg that kills them.
18. **CLV token on every facet cell (18:25)** — BY BOOK / BY STAT / BY SIDE carry `clv n/m`
    from one `tally` + `clvOf` (legEvent map gives each leg its event for the close). Read:
    UNDERDOG beats the close 93% (39/42) but hits 58%; PRIZEPICKS 67% but hits 72%; BETR
    75% but hits 43% — softest numbers ≠ most cashes, again.
19. **YOUR RECORD with this fighter (18:30)** — `.rec-pill` beside the held pill: settled
    placed legs on the fighter across all cards (`_placedHistory`, `loadPlacedHistory()` once
    per page, repaints the board when it lands). **No fighter on 331 has a prior settled leg
    in the store, so nothing shows this card** — verified, not a bug; overlay-tested on Van.
20. **MIDDLES that paid (18:40)** — fifth placed-ledger breakdown row (`pairTally`, filled
    where 375 L10 finds pairs, rendered after the event map). **Read: MIDDLE 1/11 both
    cashed, 10 split; REVERSE 0/1; HEDGE 1** — the second-side habit has bought splits, not
    doubles; the windows were narrow and far from the actuals (Lima SS 35.5/37.5 → 112).
    Worth saying when a MIDDLE chip tempts: the payoff table is there for the arithmetic.

## Things learned 09-18
- **Jourdain PP FP "not fetching" was timing** — PP posted Fantasy Score (4 fighters) between
  the 12:43 and 13:00 fetches; store has `fp 45.55 ss 65.5 leg 7.5`. PP now posts most UFC
  props as demon/goblin (Jourdain TD 0.5, FT 14.99) — skipped by design.
- UD FT drifters (`UD 7.5→2.5 ▼5 · SOLO · 20h`) are the REAL 09-17 repost, not a bug
  (memory `project_underdog_alt_lines_overwrite.md`).
- Pick6 TD/CTRL landed Friday (`TD 14/24 P6UDPPBTDK`, `CTRL 7/24 P6`) — 58fa0e2 confirmed
  working; the resume's open item is closed.
- Cheap-check candidates still unverified live: priced-line chips, `LEADS`, BY FIGHT,
  BY TIMING, payoff, since-last-board. Shahbazyan's +17.5 FP middle (P6 OVER 73.5 vs UD
  UNDER 90.99) is legitimate by the rules but smells like a stale P6 line — check UD's app.

## Next session (Sunday 09-20, from `RESUME_2026_09_20_POST_331.md`) — ranked
1. **Settle 331, then read the digest** (shipped, item 14). First card with KO/SUB legs to
   grade — watch the Pantoja SUB OVER leg settle (settle grades propType KO/SUB as 1 when
   won by that method). Take the first live screenshot of the digest.
2. **MODEL v49: FP thin-history shrinkage** (designed, measured, deferred) + revisit the
   KO/SUB fair-line heuristic (0.55/mult) once those legs settle.
3. ~~Ledger CSS pass 402~~ — SHIPPED 09-18 18:20 (see item 15); the next ledger number is **403**.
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
  answers; paint is invisible — the user's screenshot is the only visual proof; delete
  `dev/preview-overlay.json` / `dev/preview-view.txt` after use (both clean now).
