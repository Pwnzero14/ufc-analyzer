# RESUME — next ledger UI pass (GLOW-UP 401) · written 2026-09-17 03:30

**Branch:** `feature/sleek-theme-v1`, clean, synced with `master` and origin.
Last commit `0498472` (GLOW-UP 400, master `2f2124d`). **Model:** `MODEL_VERSION = 47`.
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Sat 2026-09-19**. 13 placed legs, 3 slips
($90 pending). Post-fight session starts from `RESUME_2026_09_20_POST_331.md` — not here.

## FIRST TASK
> Another UI pass on the **Placed Ledger** and **Parlay Ledger** (Archive → Placed /
> Parlays). CSS only, like 376–400. Number it **GLOW-UP 401**.

Read this file, then `memory/project_ui_evolution_roadmap.md` (entries 375–400 at the
bottom) before writing a rule. **255 levels have shipped since 375.** Measure the BEFORE
state of every rule.

## Done this session (09-17), all verified live except 400 (fight-night surfaces)
397 fine print (CLOSE / FLIPPED / VOID / ALIVE·DEAD counts, MODEL WITH·AGAINST, contrast)
398 what has not happened yet (ON counted, waiting-card tally, CORRELATED, close/lead
    cohort hovers, PENDING module breathes, row→head reverse maps, IN SLIPS, feet)
399 the card that has not happened (LABEL-FIRST GRAMMAR in place, waiting date dashed,
    heaviest exposure ringed, ≥40% share = dashed amber name via style RANGE query,
    ALPHA→cohorts, foot rings under facet/search, MAX n→n-leg fights, shared-leg hover)
400 Saturday (alive ticket ring / dead ticket struck, provisional record dashed, rail tab
    of the grading card dashed, ×n badge takes the verdict, 1-AWAY killer name in red)

## Things learned this session (also in the roadmap memory)
- **Sign-offs are label-first now** (`LEGS 13 · FIGHTS 9`). New tokens must be too.
- **Variant explosion:** the gated TALLY/foot tokens are one `content:` per flag subset —
  placed 7+2 / parlay 15+4 tally rules, feet 15 + 31. **Do not add another parlay flag**
  without a different mechanism (e.g. drop a rarely-true flag, or split the foot into a
  second pseudo on a different element).
- **Style range queries work** (`@container style(--p >= 40)`); `--p` is registered
  `<number>` page-wide (audited: only unitless uses). Every element is a style container
  for its children; an element cannot query its own style.
- `:has()` cannot nest — express "exactly one" / "N-th card with X" with descendant
  selectors inside a single `:has()` or two sibling `:has()`.
- A crashed injection script leaves the harness DOM polluted; re-navigate before
  trusting a re-measure.
- Rejected ideas (do not re-propose): spark↔card map (different sort keys), "doubled
  prop" by adjacent rows (a fight group holds both fighters), scroll-driven timelines
  (`.section-body` is `overflow:hidden` → a scroll container → `view()` is static),
  `data-who` name matching across elements (CSS cannot compare attribute values).

## Candidate ideas for 401 (unverified)
- Fight-night: the PENDING toolbar module breathes (398 L6) — a section HEADER count
  could too; the `.lstrip` head ticks on a grading card; ALIVE slips' last pending leg
  (397 L9) ↔ the placed row of the same prop is impossible (no shared key).
- Exposure rail: hover a fighter chip → nothing (no key). The BOOK chips (`UD $50 ×2`)
  → `.plp-parlay:has(.plp-book.bk-ud)` IS keyable (388 L5 pattern) — hover the book
  exposure chip → its slips. Real.
- The killers strip on a settled card: `.plp-killer[title*="In N of those"]` → N≥3 tape?
- Placed: a fight group where every leg is graded vs one still open — no per-group
  aggregation in CSS; skip.
- `.plp-odds` long-shot / favourite marks — the number is right there; skip.

## THE CONTRACT (unchanged)
See `RESUME_2026_09_17_LEDGER_PASS_397.md` §THE CONTRACT — still exact, plus: no new
pseudo-elements were taken in 397–400. Patch = a `.py` written with the Write tool
(heredocs eat `\n`/`\b`), run it, `npm run guard`, `ls dist/analyzer.js`. One commit per
pass, push feature, `master` gets a `--no-ff` merge.

## Verification recipe
Unchanged from the 397 resume: `printf 'archive' > dev/preview-view.txt` → `preview_start`
analyzer-preview → `resize_window` 2000×1100 → measure. Counter text by width-matching
(pseudo `width` is CONTENT-box: do not add padding to the probe). Real hovers:
`computer{screenshot, scale:0.3}` once (frame 800×440 → page × 0.4), `hover`, then read
`:hover`. No backup has an exposure rail or a live card — inject. Delete the view file
and stop the harness after.
