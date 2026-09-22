# RESUME — 2026-09-20 (Sunday, post-331) · next session starts HERE

## SUNDAY 09-20 (supersedes the Friday header below; the Friday body still applies)
**Branch:** `feature/sleek-theme-v1` @ `c86d37d` (+ docs commits), `master` == feature (no-ff merges),
both == origin. **Model:** `MODEL_VERSION = 49`. **Next card:** UFC Fight Night:
Rosas Jr. vs. Barcelos (22 fighters, generated under v49 at 14:48).
- **331 settled** (user, 14:38): −$179.60 on $984.60 (legs +$75 32/51 63%, slips −$254.60
  2/20, 9 one-away); 27/29 beat the close; **4/11 WITH · 5/5 AGAINST** — every override hit;
  killers FP both sides (O'Neill U 85.5 ×3 → 90.4 on an R1 sub, Shahbazyan O 73.5 ×3 → 71.5,
  Baraniewski O ×4 → 44, Choi O 87.5 ×2 → 8); Shahbazyan middle SPLIT (UD U 90.99 cashed) →
  middles 1/13. **First KO/SUB settle graded right** (Pantoja SUB O 0.5 → 0 MISS). KD legs graded.
- Learning cycle run, 331 lines cleared, backup 18:43 (post-settle). Digest named 331 ✓ NEW.
- **MODEL v49 (83d3320 / d5072a0):** `FP_ML_SHADE_K_HISTORY` 25 → 30. 331 vs posted lines with the
  live shade: fav −2.0 (n=12) vs dog +8.1 (n=10), gap 10 (> the ≥8 one-card rule, ~1.8 SE);
  replay last 10 cycles n=214: MAE flat K=30–40, gap crosses zero ≈34. Debut 50 / cap 15 kept.
  **Next check after Rosas–Barcelos settles: fav/dog gap at K=30 on two v47+ cards.**
- **Two stale premises corrected in memory:** FP thin-history shrinkage already shipped as v45
  (lean engine) — the OPEN item is the PREDICTOR's n<3 rows at −13 vs the line (needs the
  harness). `dev/fp_moneyline_residual.js` REPLAY stacks K on the live shade for v47+ rows —
  strip it before the next retune.
- **403 seen live (digest renders as designed) → GLOW-UP 408 (d8f35c1 / 199e7f0), JS+CSS, ten
  levels:** cased title via `ledgerJumpLabel`, ROI token, book hue (`ledgerBookClass`, shared with
  the parlay card), stat hue, `.dg-leg.close` + CLOSE hover, `override-paid` / `board-right` ring
  on WITH·AGAINST, column footers by stat, killer glyphs + `n sole` tokens, `.dg-fold` note.
  **Seen live 14:56 — one defect: stat labels render italic (em default; fix = font-style normal).**
- **409 (ca964cd / 6047b0a), JS+CSS, ten levels, seen live 15:03 ✓:** italic fix, `.dg-act .v`
  slot, `--m` margin bars, book pills, `.dg-clv.big`, muted board-✓-on-miss, chip↔row hover
  (`data-k`), CLOSE/WIDE groups, `$` on killer chips, legend while NEW.
- **410 (f52bae1 / bf4c44b) + 410b (9467ab7) — SCROLL-COST pass, user: "way smoother":**
  fight-week jank was 121 per-row `backdrop-filter` blurs + forever `textShimmer` on every
  fighter name + a drop-shadow filter per stat number + dead mousemove/rAF work. All row-scale
  ones off at rest (hover-only); chrome glass kept. 410b pre-parked the per-row pulses that
  only arrive with lines (mv badges, confidence shimmer, strong-lean field, STEAM, avatar).
  **The true test is Friday's full slate** — memory `project_board_scroll_cost` has the next
  suspects (sticky header blur, `transition: all`, sparkline SVGs) and the overlay recipe.
- **411 (002012c / b086131), seen live 15:24 ✓:** facets BY FIGHTER/BOOK/SIDE/STAT, row→fighter
  hover, avg margins, LAST CARD deltas (Noche −2pt legs / −4pt slips / −$742.75), ⧉ copy, one
  hover engine (`data-join` on the root keeps killer hover warn).
- **412 (99c714b / 981cbeb), unseen:** BY FIGHT (BOTH warn) / BY BOARD (OFF-BOARD 23/35!) /
  BY TIMING / BY CLOSE, money on rows, click chip→parlay ledger search, click row→placed ledger
  search, Δ/A–Z/STAT column order, folding dividers, CLOSE 7✗ 6✓, THE READ.
- **412 seen live 15:35 ✓. 413 (4bd2cc6 / 23f2a6b), unseen:** facets packed 2-up, rate bars on
  cells, SLIM rows (remembered), drill affordance, card-over-card ▲/▼pt trends on every cell
  (Underdog +15, UNDER +26, OVER −16, PP −26 vs Noche), column money, copy carries facets + THE
  READ, group avg margins, legend + fold read.
- **413 seen live 15:44 ✓. 414 (f1edfc0 / 4fb5739), unseen:** EVERY settled card is a digest
  (`placedLedgerData.digests`, CARDS rail, click swaps in place via re-entrant `bindDigest`),
  older cards `is-old` (never NEW/fold), click-to-filter facet cells (✕ n of m), head rate bars,
  facet movers line in THE READ, `vs Opp` on rows, sticky MISSED/HIT heads under the sub-nav.
- **414 seen live 15:53 ✓ (one defect, "vs Jr", fixed in 415). 415 (b55bd14 / 82263cc), unseen:**
  suffix-safe surnames, money + date on rail chips, SZN toggle (season hit/legs beside every
  cell — UD szn 57/93 matches the ledger), ←/→ switch cards, filtered heads "n of m", THE READ
  "worked:" line, ⤓ CSV of the card's legs, one-line scrollable rail, cell tooltips list legs,
  sort persists across cards.
- **415 seen live 16:12 ✓. 410c (030641c):** `body.scrolling { filter: brightness(1.02) }` — a
  FILTER ON THE DOCUMENT ROOT during every scroll — removed (listener gated). Found from a
  mid-scroll screenshot where every sticky element (tab bars + digest heads) was missing at
  once. Likely a large share of the fight-week jank.
- **416 (69969ee / 804264c), unseen:** SLIPS strip (20 chips on 331: 2 cash / 9 one-away / 9
  bust, ticket money), slip↔legs hover + click filter, SLIPS BY SIZE (2-LEG 2/6 · 3-LEG 0/2 ·
  4+ 0/12) and BY BOOK, rail slip counts, copy carries slips, THE READ slips line.
- **416 seen live 16:35 ✓ (sticky heads + tab bars pinned mid-scroll after 410c). 417 (9081e50 /
  74316d1), unseen:** KILLERS/SLIPS/FACETS fold (remembered), busts behind "▸ 9 busts", −$stake
  on busts, killer named on one-away chips, rail money bars, Esc clears, print CSS, THE READ
  above the columns, shift-click compare (VS CARD), row hover lights its facet cells.
- **417 seen live 16:48 ✓. 418 (c415928 / 78b09ca), unseen:** THE READ as HURT / WORKED / CONTEXT
  blocks with book, bout and close lines; unread = accent edge; thin cells; `?` legend on
  demand; SLIM hides every token; shift-click slip → parlay drill; season record on names.
  **The digest is saturated after eleven passes** — name a different surface next.
- **418 seen live 16:53 ✓. 419 (7f115fd / f5d7749), unseen:** ARCHIVE scroll — the sub-nav scroll
  spy wrote 14 chip classes every frame (forced layout per frame; the mid-scroll screenshots'
  missing sticky chrome) → writes on change; sub-nav backdrop blur removed. Digest: SIDE × STAT
  facet, row→slips and killer→slips hover, THE READ lines light + filter, MARGIN label, zebra.
- **419 seen live 17:05 ✓ (sticky chrome + heads present mid-scroll — 419 L1 held). 420 (e56cecd /
  e0f703c), unseen:** FIGHT order with bout dividers, BRIEF mode, money split + timing lines in
  THE READ, season chip on the rail, full slip tooltips, CSV slips column, shift-click ⧉ brief,
  killed-token → parlay drill, "n one-away" hover.
- **420 seen live 17:13 ✓. 421 (144326d / 5cd6038), unseen:** season chip leads the rail (fade +
  snap), consistent pretty bout labels in FIGHT order, net on cashed slips, SZN on head stats,
  killer $ in THE READ, double-click row copies it, facet filter survives a card switch, zebra
  off under filter, VS token on the compared chip.
- **421 seen live 17:21 (one defect: scroll-snap hid CARDS + the season chip on load — fixed in
  422). 422 (2598e5b / 615ba85), unseen:** rail snap removed, SLIPS BY TIMING, fighter/book
  streak lines in THE READ, shift-click CSV = season file, rail legs-rate arrows, click "vs Opp"
  filters the bout, FACETS head names the filter, Esc leaves compare, top killer on the fold.
- **422 seen live 17:29 ✓. 423 (df23f31 / 15b9ee4), seen live ~18:50 ✓:** head stats jump to their section,
  killer chips `szn ×n`, SZN on SIDE×STAT, THE READ "next card:" bridge (roster ∩ placed history
  — first live look needed), shift-click killer = filter, column folds, ctrl-click rail → placed
  ledger card, lit killer chips, read time on the fold note.
- **423 seen live ✓. 424 (9b31bf3 / aaedf21), seen live 18:06 ✓:** dblclick-copy regex FIXED (421 had
  shipped `/[" + BS + "s" + BS + "n]+/g` literally — copied lines lost B S s n +), next-card names
  drill the placed ledger (+ "none of the N fighters" line), facet label click = rate order (`%`),
  margin histogram under MISSED / HIT (≤2 ≤5 ≤10 ≤20 20+; hover lights, click keeps), money run
  on the head stat (needs 2+ money cards on one side — can't show yet), keys s/b/l/?/c, busts
  button carries −$, FIGHT dividers carry the bout's hit/n, A–Z by surname, net on the fold note.
- **424 seen live ✓. 425 (8119a77 / 4f2eb5e), seen live 18:14 ✓:** rides token on rows (in n · c cashed),
  "money by book" in CONTEXT (sums to the card net), avg clv on BEAT CLOSE, keys 1–9 → rail card
  (the page palette owns ?/1–5 — digest handler now capture-phase with the pointer on it), season
  ghost bars in the histogram under SZN, med beside avg, click a row's book pill / bet to filter,
  szn tokens colour + ▲n when the card diverges ≥15 pts, legend, slips net on the SLIPS head.
- **425 seen live ✓. 426 (9f5927a / dfcdb30), seen live 18:20 ✓:** shift-click a second facet cell = AND
  filter (FACETS head shows A + B), wasted hits (amber token + HURT line — 28 of 32 hits on 331
  paid nothing in slips), one-away payout in the slips line ($2715), LAST CARD row opens the
  card, BY MOVE SIZE facet (5+ toward 13/17 · <5 5/10 · against 2/2), money-by-book books
  light/filter, timing pill on rows (click filters), AGAINST legs in the WITH tooltip, legend,
  leg dots on slip chips.
- **426 seen live ✓. 427 (d897cf8 / 226591e), seen live 18:26 ✓ (column heads + tab bars
  absent in BOTH screenshots, at rest — sticky layers not captured? ask):** `18 killed` / `28 wasted` tokens on the
  column heads (hover lights, click keeps), rides token muted until hover, worst miss + widest
  hit lines in THE READ (Steveson FP 99 → 0.4 / Van SS 84.5 → 181), STAT-order dividers in stat
  colours with the stat's record, column footers by stat (tokens filter), keys m/a/t/f sort
  both columns, rail chip tooltip carries net + top killer, cells outside a filter recede,
  legend, wasted count on the fold note.
- **427 seen live ✓. 428 (b279bc0 / e7f6824), seen live 22:58 ✓ (sticky bars present again —
  the 427 blanks were the screenshot):** under SZN — THE READ gains a SEASON
  group (▲ CTRL 5/13 · ▼ TD 8/11 · PrizePicks 27/39 vs Betr 15/33 · most bet McMillen 7/8 ·
  8 cards 172/304 57%), a SEASON KILLERS strip (Choi ×6, Steveson ×5 …), the season chip carries
  a card-by-card sparkline; under a filter the column heads' avg/med/$ follow the rows kept;
  LEGS head szn token carries ▲n at 10+; ⇄ both pill on rows in both-corner bouts (38 of 51 on
  331 — muted until hover) + CONTEXT "both corners in 8 bouts: 26/38"; legend; copy carries
  SIDE × STAT and BY MOVE SIZE.
- **428 seen live ✓. 429 (690e9e0 / 5b7a5e6), seen live 23:06 ✓ — the tidy-up:** ⇄ both shrinks to a bare
  glyph when 60%+ of rows carry it and "wasted" drops to an amber dot when 60%+ of hits are
  (the heads carry the counts), row tokens in a fixed order (clv · board · $ · timing · both ·
  rides · killer), timing/both share one muted pill style, the legend folds to two lines with
  ▸ more (? opens it whole), a NEXT chip leads the rail (coming card · roster · known fighters;
  click → Prop Line Predictions — NOT YET SEEN: `allFighters` is empty until lines are fetched,
  ALL FIGHTERS 0 tonight; first look = fight week), LAST CARD carries that
  card's killed · wasted, CSV +4 columns, "yesterday / 3d ago" on the title, sole on season
  killers.
- **Mon 09-21 — 430 (3c81388 / 1715b6d), seen live 13:20 ✓ — lines fetched (22 fighters, board
  ▲4 ▼2, 6 picks), NEXT chip + "next card: none of the 22…" line both live:** CLOSE head stat click keeps the close rows
  (hover lights them), one-leg facet cells fold behind `+n`, killer chips carry `→ $X` (what the
  sole-miss slips would have paid: Steveson $820, Choi $300, Baraniewski $150), `%` head button
  shows margins as a share of the line (TD 0.5 → 0 = −100%), bin tooltips list their legs,
  WORKED "cashed: 2 slips for +$445 — Van ▼R1 SS, …" lights those legs, facet labels explain
  themselves, legend, shift-click a killer chip narrows an existing filter.
- **430 seen live ✓. 431 (1d0b815 / 080ddd3), seen live 13:26 ✓ (board now: ▲ FT ×4 · ▼ FT ×2
  — FT only until props post):** NEXT chip carries `board ▲4 ▼2`,
  CONTEXT "board now: ▲ FP ×n szn h/n · …" (the coming card's leans by side × stat with your
  season on each — lights/filters), click a one-away slip's named leg to keep it, `p` toggles
  %, money and WITH·AGAINST head hovers light their rows, wasted dot is a small ●, movers in
  "vs Noche" light their cells, legend, ctrl-click a killer chip → placed ledger.
- **404–407 still unseen live — lines are fetched now, so Line Movers (404), pill stack (405),
  what-changed (406) and IF PLACED (407) can be looked at this week.**
- **431 seen live ✓. 432 (89de179 / a71352b), TWENTY levels, seen live 13:52 ✓ (head wrapped —
  fixed in 433):** NEXT chip lists the board's
  picks in its tooltip + "in 5d"; board-now season from 3 legs (else "no season"), ctrl-click a
  cohort → AI Best Picks; KILLERS label carries "$929 on them · → $2715 one leg away"; the season
  chip toggles SZN; LAST CARD carries its top killer; fold note carries the next card; worst
  miss / widest hit carry (±%); CLV sort button; THE READ lines carry who-tooltips like cells;
  ctrl-click a BY FIGHTER cell or a row's opponent → placed ledger; slip dots name their leg;
  slip tooltip says when placed; money line carries ROI (+100% / −28%); SLIPS head stat says
  $2715 would have paid; weekday in the title (Sat, Sep 19); legend; `x` clears; copy carries
  NEXT.
- **432 seen live ✓. 433 (c202c74 / 134c765), TWENTY levels, seen live 13:59 ✓ (a blank-cells
  screenshot at the top = capture artifact; no entrance animations exist):** head tools wrap as one
  unit (the `✓ read` orphan fix), NEXT chip `Sat · in 5d` + ctrl-click → ALL FIGHTERS, column
  footers carry the stat's record (`FP 9 · 11/20`), rail chip tooltips carry killed · wasted,
  THE READ group heads count their lines, double-click a read line copies it, killer chip
  tooltips list the slips busted, click a slip dot to keep that leg, folded strip / NEW badge /
  `r` key mark read or open, rail scrolls the open chip into view + wheel scrolls it, "off-board"
  and "both corners" lines light/filter, money stat tooltip splits straights/slips, shift-click
  LAST CARD compares, legend, CLOSE/WIDE dividers carry killed / wasted.
- **433 seen live ✓. 434 (7453bf4 / ddb76c6), TWENTY levels, seen live 14:06 ✓ (the slips line
  broke into five lines — fixed in 435):** board-now cohorts carry
  the other side's season (`▲ FT ×4 szn 2/3 · ▼ 8/11`); the one-away slips line lights the 28
  legs that rode in them; ctrl-click a slip copies it; strip head `9 one-away`; BEAT CLOSE and
  the money head stats keep their rows; Home/End jump the rail; CSV `busted_slips`; hover a
  slip dot → just that leg, hover a season killer → the fighter's rows; under any filter slips
  and killer chips with a kept leg stay bright and every facet cell shows `·n` legs kept;
  shift-click a name keeps the fighter; book/bet/timing/opponent pills narrow on shift; mover
  tooltips carry the card-before number; NEXT chip names known fighters; cashed line names the
  books; KILLERS `$929 on them` click keeps the killer rows; legend.
- **434 seen live ✓. 435 (6255fce / 7b4d132), TWENTY levels, seen live 14:20 ✓ (BY BOOK money
  was hidden outside SZN — fixed in 436):** the slips line is one line
  again; head-stat tooltips list their legs (CLOSE with margins, LEGS by stat, SLIPS by book,
  WITH + AGAINST); board-now cohorts name their fighters; BY BOOK cells carry the book's money
  (`Underdog −$115 · DK +$105.40`); SLIPS BY OUTCOME facet (CASHED 2/2 · ONE-AWAY 0/9 · BUST
  0/9) lights slips + legs; copy carries THE READ as `HURT: … · …` lines; click a row's `in n`
  to keep that state, a divider's `7 killed` to narrow to the group; %, rate order, +n thin
  remembered; `n` jumps to NEXT; sparkline bars name their card; slip facet cells list slips;
  NEW badge tip; LEGS head shows kept under a filter (19/28); legend.
- **435 seen live ✓. 436 (1f5c833 / b267a39), TWENTY levels, seen live 14:36 ✓:** BY BOOK money now shows
  (`Underdog −$115 · DK +$105.40`); a row's `killed n` / `in n` tokens list their slips; the
  opponent token says how your legs on them went (`Your legs on Van this card: 4/5`); name tip
  carries this card; A–Z order gets fighter dividers with records; streak lines list their
  cards; fold note's next-card token jumps to predictions; `1 away` token keeps the one-away
  slips' legs; CLOSE's `7✗ / 6✓` keep close misses / hits; KEYS legend line; LAST CARD deltas
  explained + shift-click hint; book lines in HURT/WORKED carry money (`Pick6 5/10 +$47`);
  `2d ago` carries the full date; BY FIGHTER tips carry the season record; killer legs' dots
  glow amber on slip chips; season killer chip keeps the fighter's rows here; copy KILLERS
  `one leg away from $2715`; NEXT chip "none with a settled leg".
- **436 seen live ✓. 437 (91a2e2a / f5613ae), TWENTY levels, seen live 14:44 ✓ (top-of-page
  screenshot complete — the blank-cells question is CLOSED as capture timing):** every remaining row token
  is a click (board, clv, $ keep their kind; shift on `killed n` keeps the leg); slip dots and
  the named leg narrow on shift; the board counts on NEXT open AI Best Picks; VS CARD carries a
  ✕; copy carries the LAST CARD line; CSV `card_date`; next-card line counts bouts; sparkline
  marks the open card; aria-current / aria-pressed; cell tips say shift narrows; ROI coloured;
  hovering a row lights its killer chip; `9 one-away` on the SLIPS stat keeps those legs; rail
  chip tips carry one-away; `today / yesterday` in the accent; legend.
- **437 seen live ✓. 438 (9810a70 / 67c8ffe), TWENTY levels, seen live 14:52 ✓:** legend, busts, column
  folds, CLOSE/WIDE folds and sort are remembered across reloads (`archive_digest_view_v1`);
  ctrl-click CSV = a slips file, alt-click = clipboard; SLIM hides the book money; % mode
  converts the column avg/med (and a filter's live avg/med); NEXT tooltip carries the full
  date; `4/11 WITH` / `5/5 AGAINST` keep their rows; `avg +5` on BEAT CLOSE orders both
  columns by the close move; **↺ reset-view button** (filter, sort, compare, %, rate, thin,
  folds, legend); one-away slip chips carry `→$payout` and the ONE-AWAY cell the sum; the
  FACETS label's filter name clears it; facet cells are Tab-focusable, Enter keeps; CLOSE's
  `7✗ / 6✓` list their legs; legend.
- **Tue 09-22 — 439 (c86d37d / c077b73), TWENTY levels, seen live 03:04 ✓ (SS lines are out:
  roster 24, board ▲6 ▼5, board now ▲ SS ×4 · ▼ SS ×3 · ▼ FT ×2 · ▲ FT ×2):** the comparison finished
  (head stats, cells and column avgs carry the other card's number in grey; `v` toggles it);
  % mode finished (dividers, clv tokens, row bars, unit tooltips); THE READ gains "widest
  edge: ▼ SS avg +65% of the line" / "deepest miss: ▲ TD avg −31%" and "doubled: 9 picks on
  2+ books (19 legs, 15/19)" with a `×2` pill on those rows; shift-click a facet label folds
  the row; CSV ctrl+alt = JSON; chips are Tab-focusable; `window.__dgPerf`; legend; AND the
  digest's 37 `:has()` CSS rules rewritten to render-time attributes + JS root classes.
- **PERF LEAD (biggest yet, do a dedicated pass):** measured in the harness — any class
  toggle on the archive page costs 250–900ms of style recalc; deleting the 123 `.plg-*:has`
  ledger rules alone drops it to 19ms (all 1007 `:has` → 6ms). This is very likely the
  fight-week "clanky" feel too (`.best-pick-row:has` ×66, `.panel-pair:has` ×50 on the board).
  Fix = rewrite `:has()` to renderer-set classes (the 439 pattern), ledgers first. The cheap
  fallback (`content-visibility:auto` on the ledger bodies, 36ms) was REVERTED once for a
  blank paint — only with a live paint check. Memory: `project_has_selector_cost.md`.
- **404–407 still unseen live.** Next number **440**.
- **SESSION CLOSED Tue 09-22 ~03:10.** Everything committed, merged `--no-ff`, pushed; tree clean.
  Next: the :has() perf pass (above) is the best use of a session before Friday's props audit.
- **SESSION CLOSED Mon 09-21 ~15:00.** Everything committed, merged `--no-ff`, pushed; tree clean.
  Fight week: Rosas Jr. vs Barcelos Sat 09-26; props land Friday (audit then); Friday scroll test.
- **(Sun 09-20 close note, superseded above)** SESSION CLOSED Sun 09-20 ~23:10. Everything committed, merged `--no-ff` to master, pushed;
  tree clean. Next session: fight week — fetch lines, first live look at 404–407 + the NEXT chip +
  the "next card:" line, the Friday scroll test; then whatever the user asks.


**Branch:** `feature/sleek-theme-v1` @ `c7facb2` (+ this docs commit), `master` @ `04fb9a6`
(--no-ff), both == origin, tree clean. Supersedes the 18:45 header below (same day). **Model:** `MODEL_VERSION = 48` (KO/SUB leans).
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
is settle 331 → read the digest → MODEL v49; ledger pass **406** if another sweep is wanted.

## Evening 09-18 — five UI passes, CSS only, harness-verified, NONE seen live yet
Numbers 403–407 went to the surfaces that were on birth CSS, not to the ledgers (26 passes
there already). Each is one appended block before the closing style tag; `.py` patches in the
scratchpad; `npm run guard` green; no build needed. Next GLOW-UP number is **408**. Every
09-18 birth-CSS surface has now had its pass; only the ledgers remain as a CSS-pass target.
- **403 · POST-CARD DIGEST (4e9ea2a / master eece7b8)** — `.dg` stat deck with the money as hero
  (`.dg-stat[title^="Stake across"]`; the head stats have no classes, their `title` prefixes
  are the hooks; title needed `order:-2` to stay ahead), killers ranked (first-after-label
  ringed, sole-miss dashed), verdict rows (hit-against-board dashed pos = override paid;
  miss-against bold rose; killer rows warn edge), NEW lift / read = 29px fold, head-stat hover
  → cohort rows. Measured on the Noche digest (31/34 BEAT CLOSE, 23/42 killers).
- **404 · LINE MOVERS × MY POSITIONS (b06ca16 / ddf5658)** — every count chip in both command
  strips previews its filter on hover; fresh rows accent right-edge + ink line; SOLO+fresh and
  LED-with-contra chips dashed warn (unconfirmed / disputed moves); positions rows on the
  outline channel (middle dashed, wide solid, all-against rose, open payoff row + table share
  one outline); held+bad+fresh rose ring; staged rows accent. Tonight's data had 0 fresh and
  0 held-against, so L2/L5 were verified by class injection.
- **405 · FIGHTER-CARD PILL STACK (451d7fb / 6aa452b)** — found a real defect first: the
  identity column is 149px at 1024 and `.rec-pill` was 162px nowrap → would spill the first
  time play + held + rec met. Held/rec pills are now their own flex row each, capped at the
  column; held pill dashed rose when a token is `.against`; held pill hover ↔ line-grid held
  cells (both directions); play pill staged = accent outline, `no book` = dashed + 0.8; warn
  avatar OUTLINE ring on every held fighter (17 on 331), dashed rose if opposed, survives
  SLIM ROWS. No 331 fighter has a rec-pill, so the full stack shows only on a later card.
- **406 · WHAT CHANGED SINCE YOU LOOKED (8b97dfc / e7af2b4)** — the visit banner
  (`#visitBriefing`) and SINCE YOUR LAST BOARD (`.bp-since`) share one grammar: brand label +
  age pill, 999px chips with the count as hero, FLIPPED dashed warn on both, chip who-lists
  clamp at 44ch and open on hover (the live 331 strip's lists were 400–480px each), largest
  NEW LINES group ringed, +n overflow as a pill, hover focus, quiet state folds. Banner was
  hidden in the harness (snapshot == now) — measured on synthesised markup.
- **407 · BEFORE YOU PLACE (c7facb2 / 04fb9a6)** — IF PLACED (`.plx`): roll-ups as ink pills,
  share % as the chip hero (warn when hot), BY FIGHT in its own well, BOTH-sides dashed warn,
  no-overlap strip quiet. Payoff table (`.mp-payoff`): bands carry who-cashes on a top edge
  and tint, net rows take the band's colour (money signs are text — no sign colour without
  JS), priced/unpriced via `:has(input:placeholder-shown)`. Measured live: two legs at $500 →
  hot strip (Baraniewski 54%, Choi 58%); Shahbazyan's payoff table.
- **Trap learned twice (404, 405), now in memory:** `animation: … both` on mover rows
  (`mvRowSlide`) and line cells (`lineCellFadeIn`) — the END keyframe holds `opacity:1` over
  every normal declaration forever, so any opacity dim on those rows is `!important`. Also:
  `.movement-summary-line` colour and `.fighter-avatar` box-shadow are `!important`-laden
  legacy rules; the pass used outline for the avatar ring. Grep `animation:` before touching a
  row's opacity/transform; inject `transition:none !important` in the harness (inline
  `transition:none` loses to the row's `transition: all !important`).
- **Shahbazyan P6 73.5 middle** — verified live on the Pick6 board, note closed (ea26c6e).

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
3. **First live look at 403–407** — one screenshot each of ARCHIVE (digest head + killers),
   LINE MOVERS (hover a count chip), a held fighter's card (pill stack + avatar ring), the
   top of Best Picks (visit banner + SINCE YOUR LAST BOARD), Parlay Lab with two legs
   checked (IF PLACED) and a ⌗ payoff table open under MY POSITIONS. Paint
   is invisible in the harness; the screenshot is the only visual proof.
4. Ledger CSS pass **408** (`RESUME_2026_09_17_LEDGER_PASS_397.md` §THE CONTRACT; taken
   pseudo-elements listed there; 402–407 took none) — the only CSS-pass target left.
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
