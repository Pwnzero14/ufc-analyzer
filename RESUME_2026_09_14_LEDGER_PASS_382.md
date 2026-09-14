# RESUME — next ledger UI pass (GLOW-UP 382) · written 2026-09-14 12:50

**Branch:** `feature/sleek-theme-v1`, synced with `master` and origin. Last commit `da280dd`
(GLOW-UP 381) + memory. **Model:** `MODEL_VERSION = 47`. **Fight week:** UFC 331 — Sat 09-19.

## STATUS 2026-09-14 afternoon: GLOW-UP 382 SHIPPED (d062d33, master 55e8e0d)
Verified in the harness by numbers only (253 rows / 80 slips, 0 multi-row grids,
0 overflow, every head chip 18px at 2000px). Awaiting the user's screenshots:
**Archive > Placed** (an open card head + a row with a money chip) and
**Archive > Parlays** (a busted slip + its BUSTED BY rail). L7 (probability
meter) only shows on pending slips -> first live look is fight week. The ten
levels are listed in `memory/project_ui_evolution_roadmap.md` (382 entry).
Ledgers are saturated (80 levels since 375) - the next visual ask should name
a surface, not another sweep. Everything below is the ORIGINAL brief, kept
for the contract and the do-not-repeat list.

## FIRST TASK (done)
> Another 10-level UI pass on the **Placed Ledger** and **Parlay Ledger** (Archive tab →
> Placed / Parlays). CSS only, like 376–381. Number it **GLOW-UP 382**.

Read this file, then `memory/project_ui_evolution_roadmap.md` (the 375–381 entries at
the bottom) before writing a rule. Do NOT re-do a level that already exists.

---

## What the ledgers already have (do not repeat)

**375 (info, TS):** filter counts · BY SIDE · margin beside ACTUAL · 1 AWAY tally ·
BUSTED BY rail · actual in parlay stat cell · sparks · BY BOOK/STAT/SIDE cells are
filters · jump rail · hedges (MIDDLE/HEDGE/REVERSE).

**376 (frames/heads/controls):** holo frame on the open card · one-shot scan on open ·
LINE/ACTUAL text-shadow · LED outcome strip · status-chip bloom · HUD toolbar with
corner ticks · hover row scan · parlay money ticket · rail level meter (BOTTOM edge) ·
dot-matrix ground + gradient labels/titles.

**377 (surfaces/tokens):** glass slip cards with outcome wash · disc halos · slanted
OVER/UNDER chips (clip-path) · bet-token well · book-key bloom · money-strip tiles ·
scanner along top of `.lgr` · jump rail as tab strip · group-head hairline ·
collapsed-card hover lift.

**378 (unique):** aurora (48s) · spectrum rule under titles · lit initials
(`::first-letter`) · hexagon stat plates (`justify-self:start`!) · collapsed cartridges
(round count, cut-corner date) · oscilloscope grid behind `.lstrip` + hover sweep ·
slip-head rail by outcome · collapsed-head spotlight · `×n` orbit badge · accent
focus for the section.

**379 (controls):** HUD search · switch-bank segments · key-cap COLLAPSE ALL · rack-row
breakdown strips with identity bottom edges · column-header scale + FIGHTER tick ·
`n legs` amber pill · void/remove lit discs · `.plp-lead` tick · slip hover outline ·
readout pill + round caret.

**380 (states/modes):** pending/ALIVE breathe · slip circuit line through discs ·
void = dashed + struck · `1 away` sub-badge · search mode lit left bars · filter mode
recolours scanner + switch bank · event-name diamond + head-chip hover · empty-state
panel · tabular + slashed-zero numerals · hovered row's verdict forward.

**381 (micro-hierarchy):** hover reveals opponent + CLV · leg banding · open-card head
chips match cartridges · group-head name leads · accent focus rings on controls ·
⊂/⊃ glyph accent + α on ALPHA · jump counts as modules · `+n` pill, ⚠ disc · hedged
pair shares a left edge · book/stat/tag light with the row.

## Untouched surfaces / candidate ideas for 382
- The **CLV chips** (`.plg-clv`, 370 gauges) — could animate fill on hover, or get a
  direction-lane edge.
- **Money chips on placed rows** (`.plc-money`) — only 369's green outline; they live
  in the NAME cell, so no border/padding growth (1ed7f9f clip fix). Glow only.
- **`.plp-expo` exposure rail** (pending cards only — only visible once 331 stakes are
  recorded) — chip typography, share fill as a proper meter (376 L9 did the edge).
- **Event head chip family** heights are uneven (12–24px measured) — a unifying
  `min-height`/`line-height` on `.plg-ev-head > span` would settle the row. Risk: the
  strip (`.lstrip`) and the money chip are taller by design; test before shipping.
- **Section collapse (whole ledger)** — the `.section-body` max-height transition; a
  reveal gradient at the fold?
- **Scroll-to-top / long-list affordance** — a "N events below" fade at the bottom of
  the section body.
- **Keyboard**: rows aren't focusable; a `tabindex` would be TS. Skip unless asked.
- **Reduced-motion audit**: everything animated is silenced by 373 L10 (`!important`);
  confirm the aurora/scanner/breathe are covered (they are — same section scope).
- **Colour-blind pass**: HIT/MISS carry ✓/✗ glyphs already; strips are colour-only —
  a shape cue on `.lstrip-t.miss` (e.g. height 8px vs 11px) would be a real level.
- **Print stylesheet** for the ledgers (`@media print`): hide chrome, keep rows.

## THE CONTRACT (every pass has kept it — keep it)
- **CSS only.** Append a new block INSIDE the document's stylesheet, right before the
  closing style tag (the `tail = "\n</style>\n</head>"` anchor the g376–g381 scripts
  used). Write the patch with the **Write tool as a .py file**, then run it — the Bash
  heredoc eats `\b` (and other escapes).
- **No literal tag names inside CSS comments** — the build guard counts them and a
  guard failure runs AFTER `clean`, which deletes `dist/`. Not an issue for CSS-only
  passes (no build), but `npm run guard` is still the check to run.
- Scope every rule to `.best-picks-section[data-section-id="placed-ledger"]` /
  `"parlay-ledger"` (class names are shared with the fighter board).
- No new colour MEANING: accent = chrome, green/red = direction & outcome, amber =
  caution, book/stat tokens = identity only.
- **No grid track changes.** `.plg-leg` 9 children, `.plp-leg` 4. No `::before/::after`
  on a grid CONTAINER (`.plg-leg`, `.plp-leg`, `.plc-bet`) — bug 347.
- **A decorated grid CHILD needs `justify-self: start`** or it paints the whole track
  (378's hex-plate overrun).
- **A marker at a data-driven x must sit on an EDGE**, never across text (376's rail
  line sliced "Jean|Silva").
- Hover effects: **background-image channel** on rows (box-shadow is owned by the
  group spine and 374 L3's cross-highlight); **outline** on slip cards.
- No `backdrop-filter`, no `transform: scale()` entrances. 373 L10 silences motion.
- **Pseudo-elements already TAKEN on the ledgers:** `.plg-event::after`,
  `.plg-ev-inner::before`, `.lgr::before`, `.lgr-toolbar::before/::after`,
  `.plg-ev-head::before/::after`, `.plp-parlay::before`, `.plg-status::before`,
  `.lstrip::after`, `.plp-lead::before`, `.plg-ev-name::before`, `.plg-alpha::before`,
  `.plp-contain::first-letter`, `.plc-nm::first-letter`, `.plp-who::first-letter`,
  `.best-picks-header::before/::after`. Grep before taking another.
- Ship one commit per pass, push `feature/sleek-theme-v1`, then `master` gets a
  `merge: …` **--no-ff** commit (never a fast-forward).

## Verification recipe (harness, no user needed)
1. `printf 'archive' > dev/preview-view.txt`, `preview_start` name `analyzer-preview`
   (server = `node dev/preview-server.js`, serves the newest `~/Downloads/
   ufc-storage-backup-*.json`). Delete the view file afterwards.
2. `javascript_tool` → `document.querySelector('.tab-btn[data-view="archive"]').click()`,
   then probe. Today the page answered within seconds (not the 9 min of last night).
3. Probe pattern: computed style of one element per level + `gridTemplateRows.split(' ').length > 1`
   count on `.plg-leg` / `.plp-leg` (must be 0) + `scrollWidth > clientWidth` on any cell
   you widened. `resize_window` to 2000×1100 to measure at the user's width (the
   harness pane is ~1000px and the ≤1180 breakpoint is live there); reset to desktop.
4. The user reloads (`chrome://extensions` ↻ → F5) and screenshots. Tell them
   **which two views** to capture and what to look for — they asked for clear
   instructions every time.

## Also today
- **Collapse under a filter/search was dead by design (351/359 `!important` override)**
  — fixed d689818: the handler expands all once, collapse works after. TS + dist.
- 331 board is MODEL v47 with `ML` chips on all 26 rows (v47 shipped 09-13).
- Post-331: Learning Cycle → v47 addendum in `snippets/2026-09-13_predictor_bias_probe.js`
  (see `RESUME_2026_09_15_POST_V47.md` §B).
