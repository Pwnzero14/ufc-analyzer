# RESUME — next ledger UI pass (GLOW-UP 397) · written 2026-09-17 02:20

**Branch:** `feature/sleek-theme-v1`, clean, synced with `master` and origin.
Last commit `41fa342` (GLOW-UP 396, master `66825c1`). **Model:** `MODEL_VERSION = 47`.
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. The user has 13 placed
legs and 3 slips on it already (one priced, UD 4-leg). Post-fight session starts from
`RESUME_2026_09_20_POST_331.md` — not this file.

## FIRST TASK
> Another 10-level UI pass on the **Placed Ledger** and **Parlay Ledger** (Archive →
> Placed / Parlays). CSS only, like 376–396. Number it **GLOW-UP 397**.

Read this file, then `memory/project_ui_evolution_roadmap.md` (entries 375–396 at the
bottom) before writing a rule. **220 levels have shipped since 375 — every level in
397 must be something NOT on the done-list below.** Measure the BEFORE state of every
rule (a rule whose target already has the value is a no-op and must not ship).

---

## Done (do not repeat) — one line per pass, the detail is in the roadmap memory
375 info (counts, BY SIDE, margins, 1 AWAY, BUSTED BY, sparks, facets, jump rail, hedges)
376 frames/heads (holo frame, scan, LED strip, bloom, HUD toolbar, ticket, dot-matrix)
377 surfaces/tokens (glass cards, halos, slanted side chips, wells, scanner, tab strip)
378 unique (aurora, spectrum rule, lit initials, hex stat plates, cartridges, oscilloscope)
379 controls (HUD search, switch bank, key-cap, rack rows, header scale, pills, discs)
380 states/modes (breathe, circuit, void dashed, search/filter modes, empty panel, numerals)
381 micro-hierarchy (hover reveals, banding, chip shapes, group head, focus rings, α)
382 instruments (CLV lane, money glow, meters, 18px heads, strip shapes, YOU|BOARD, print)
383 second glance (fight-night head, caution bar, money tiles, TAKEN|SKIPPED, ruler, newest card)
384 waiting/lid (dashed grammar, fold fade, ×pill, lid, rail newest, leader meter, projections)
385 loose ends (gated dashed ticket, dashed states, pending rail, book meters, lens, %-pills)
386 frame answers (mode scanner, floor, $ glyph, CLV head lane, accent header, row→cells)
387 head↔body (row↔tick maps, lane counts, signed lanes, ticket by result, head chips→rows)
388 everything points (column wash, fight outline, strip follows filter, books, verdict→leg)
389 map for everyone (keyboard, rail↔stack, bank preview, totals recede, verdict recedes)
390 panel answers everyone (focus context, fight-night pointers, ⚠, contrast/transparency)
391 quiet ones (▲/▼ verdict glyphs, any-row fight outline, touch, straggler, void, margin ticks)
392 finish (map fades, money weight, stack bands, foot, search ✕, ≡ BOARD, token peers) + FIX
393 counts itself (row/slip/card numbers, TALLY sign-off, foot tally, recount under filters)
394 risk shape (deep-stack tape, long-slip underline, correlated edge, CLV/priced/shared counts)
395 even hand (keys press, ×3 glow, sole killers, near-miss card, 25px rows, foot lane)
396 mix (MIX line: books/stats/sides/legs per card, foot legs, ⊂↔⊃, # ruler, one-way ▲/▼)

## Candidate ideas for 397 (none verified; check BEFORE state)
- **Per-fight legs in the group head's tag pill vs CSS** — can't display per group. Skip.
- **Fight-night**: `.plg-ev-live` segments, part-graded plate, ALIVE breathe, lid breathe
  all exist. Left: a DEAD slip's legs (settled miss with legs still pending) — 382 L9 dims.
- **Composition cross-checks**: the MIX line vs the BY BOOK strip — no comparison in CSS.
- **Hover the MIX tokens → rows** — text, no. Hover the TALLY line → nothing yet (cheap:
  `.plg-ev-inner::after` is a pseudo — can't hover-target rows from it without :has on a
  real element). Skip.
- **The section readout pill (JS) vs the CSS foot** — a "self-check" mark if they differ
  is impossible in CSS.
- **Typography audit**: every number tabular? (380 L9 set section-wide). Letter-spacing
  consistency across chips (0.04/0.06/0.10/0.12em used) — a normalisation pass is real but
  needs measurement, not a feeling.
- **`@container` queries** — the ledgers are fixed at the user's 2000px; skip.
- **Scroll-driven animation** (`animation-timeline: view()`) on the head strip or lid —
  novel; reduced-motion must silence it; the hidden harness pane pauses animations so
  verify by computed `animation-timeline`, not pixels.
- **Row numbers ↔ tick index under a filter** — they diverge (numbers count visible rows,
  ticks map DOM position). A fix is TS (data-index on rows). Note only.
- **Exposure rail chips → keyboard**: not focusable (TS). Skip.
- **A DEAD/ALIVE tally in the parlay TALLY on fight night** — `.plg-status.alive` /
  `.dead` counters → "2 ALIVE · 5 DEAD"; verify by injection. Real for Saturday.
- **Hedge PAIRS counted** (394 counts hedged legs; pairs = legs/2 — CSS can't divide;
  count only `.hedge-middle` heads? no head marker). Skip.
- **Cards folded: the MIX line is inside the body (hidden)** — fine.
- **A11y: `@media (prefers-reduced-motion)` covers 395 L8; `forced-colors` covers chips —
  the new sign-off text is fine.** Nothing to add.
- **The BY STAT strip's per-stat hit-rate vs the card's MIX** — different questions.

## THE CONTRACT (unchanged, every pass has kept it)
- **CSS only.** Append a block INSIDE the document stylesheet before the closing style
  tag (`tail = "\n</style>\n</head>"` anchor; the g376–g396 scripts in the scratchpad
  all did it the same way). Write the patch as a **.py file with the Write tool**, run it.
- **No literal tag names in CSS comments** (the build guard counts them; a guard failure
  runs AFTER `clean` and deletes dist/ — CSS passes don't build, but `npm run guard`
  is still the check; `ls dist/analyzer.js` after).
- Scope every rule to `.best-picks-section[data-section-id="placed-ledger"]` /
  `"parlay-ledger"`.
- No new colour MEANING: accent = chrome, green/red = direction & outcome, amber =
  caution, book/stat tokens = identity. Probability has NO hue.
- No grid track changes; no `::before/::after` on a grid CONTAINER (`.plg-leg`,
  `.plp-leg`, `.plc-bet`). A decorated grid CHILD needs `justify-self`.
- Markers at data-driven x sit on an EDGE. Rows: background-image channel; cards/rows/
  heads: outline channel (392 L1 gave them a transparent base + transition).
- **Gradient-clipped text** (`.plp-title`, `.plp-expo-label`, `.plm-lead`,
  `.plg-sel-label`, the section titles): their background IS their ink — NEVER
  background-image; decorations (underline) and `-webkit-text-fill-color` on pseudos only.
- **Counters**: `counter-increment` is ONE property per element — each counter lives on a
  different, NEVER-HIDDEN child (`.plc-tag` hides <1500px, `.bps-vs` <1180px). Card
  counters reset on `.plg-ev-inner` (TALLY) or `.plg-ev-body` (MIX); ledger counters on
  `.lgr`. A `display:none` element increments nothing — that is how filters recount.
- **Never end a sibling range with a blanket `outline: none`** — exclude inside the
  selector with `:not(head ~ head ~ *)` (392's fix).
- **Pseudo-elements TAKEN on the ledgers** (grep before taking another):
  `.plg-event::after` · `.plg-ev-inner::before/::after` · `.plg-ev-body::after` ·
  `.lgr::before/::after` · `.lgr-toolbar::before/::after` · `.plg-ev-head::before/::after`
  · `.plg-ev-name::before/::after` · `.plg-ev-record::before` (good/bad/board states) ·
  `.plg-ev-clv::before` · `.plg-ev-settled.all::before` · `.plp-parlay::before` ·
  `.plp-head::after` · `.plp-title::first-letter/::after` · `.plg-status::before/
  ::first-letter` · `.lstrip::after` · `.plp-lead::before` · `.plg-alpha::before` ·
  `.plp-contain::first-letter` · `.plc-nm::first-letter` · `.plp-who::first-letter` ·
  `.plp-expo b::first-letter` · `.bps-dir::first-letter` · `.plg-bd-cell::before` ·
  `.plg-bd-cell i::before` · `.plc-gap::after` · `.plc-clv/.plc-actual/.plc-status::after`
  (placeholders) · `.plc-money/.plp-money::first-letter` · `.lgr-hint::before` ·
  `.lgr-allbtn::first-letter` · `.lgr-search::-webkit-search-cancel-button` ·
  `.best-picks-header::before/::after`.
- Ship one commit per pass, push `feature/sleek-theme-v1`, then `master` gets a
  `merge: …` **--no-ff** commit. Never a fast-forward.

## Verification recipe (harness — read `memory/project_dev_preview_harness.md` first)
1. `printf 'archive' > dev/preview-view.txt` → `preview_start` name `analyzer-preview`
   → `resize_window` 2000×1100 → `navigate` again if the page says "No extension data".
   Delete the view file afterwards.
2. **Traps that bit this week, all documented:** the viewport silently drops to
   1280 or 533 ("pane width changes") — check `innerWidth` before trusting ANY geometry
   (394's FIGHTS-0 bug was found this way); `scrollIntoView` needs
   `documentElement.style.scrollBehavior='auto'` + `{behavior:'instant'}`; hover-driven
   box-shadow/outline reads stale until `el.style.transition='none'` + reflow;
   screenshots are black/timeouts — geometry is the proof.
3. Probe per level: computed style of one target; `gridTemplateRows.split(' ').length>1`
   count on `.plg-leg`/`.plp-leg` must be 0; head-chip overflow 0; every head chip 18px;
   every `.plg-leg` 25px (395 L7).
4. **Counter text is invisible to `getComputedStyle(...).content` (returns the
   `counter()` expression) and to the a11y tree** — verify by making the pseudo
   `inline-block`/`max-content` and comparing its computed `width` to a probe span
   rendering the expected string in the same font (sub-pixel match = proof). Recount
   checks: set `lgr.dataset.filter='hit'` and re-measure.
5. Real hovers: `computer{screenshot, scale:0.3}` once (frame 800×439 for 2000×1100 →
   multiply page coords by 0.4), then `hover`, then read `document.querySelectorAll(':hover')`.
6. The user reloads (`chrome://extensions` ↻ → F5) and screenshots — tell them which two
   views and what to look for. **A screenshot caught 394 L2 when the harness could not**
   (gradient-clipped title): pixels still matter for anything on text-clipped elements.

## Memory to update after the pass
`memory/project_ui_evolution_roadmap.md` (append the 397 entry with its traps),
`memory/MEMORY.md` index line for project_status (keep under ~200 chars — the index is
at its 24.4KB limit; trim before adding), `memory/project_status.md`.
