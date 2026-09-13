# RESUME — Moneyline in the Fantasy line prediction for EVERY fighter

**Branch:** `feature/sleek-theme-v1` (synced with `master` and both origins as of 2026-09-13).
**Model:** `MODEL_VERSION = 46` in `src/config/index.ts:735`.

---

## FIRST TASK (the reason for this session)

> Make sure **moneyline is accounted for every fighter** when making the **Fantasy (FP)** line prediction — not just debutants.

### Where it stands today

Moneyline only touches FP for **debut fighters**. The gate is in
`applyDebutMoneylineSplit` — `src/services/PropLinePredictorService.ts:572`:

```ts
if (hasHistory || !Number.isFinite(ml) || ml === 0) return pred;
```

A fighter with any UFCStats history returns unchanged — their record is
assumed to already encode their level, and shading them again on price would
double-count.

It is called per fighter in `generatePredictions`, `src/analyzer.ts:15918-15919`:

```ts
p1 = PropLinePredictorService.applyDebutMoneylineSplit(p1, resolveMoneylineFromMap(pair.f1), !!(f1DB?.history?.length));
p2 = PropLinePredictorService.applyDebutMoneylineSplit(p2, resolveMoneylineFromMap(pair.f2), !!(f2DB?.history?.length));
```

The gap constants that feed it (`DEBUT_ML_GAP`, line ~570), from the measured
favourite-vs-underdog line shading (favourite priced ABOVE underdog):

| stat  | gap   | notes |
|-------|-------|-------|
| FP    | +16.0 | n=94  |
| SS    | +13.4 | |
| R1 SS | +4.7  | |
| TD    | +0.2  | deliberately omitted — under the 0.5 posting grid |

Applied as **half the gap to each side** so the pair's midpoint stays on the
league prior (separates the two fighters without moving the level of the fight).
Keep that pattern for any every-fighter version.

Moneyline source (already wired, reuse it): `f.moneyline ?? resolveMoneylineFromMap(f.name)`
— see `src/analyzer.ts:2918`.

### CRITICAL guardrails before shipping

1. **This is a MODEL scoring change → bump `MODEL_VERSION` (46 → 47)** in
   `src/config/index.ts:735`. Unbumped, it silently pollutes the Archive's
   per-version accuracy comparison. (House rule, ufc-lean-audit skill.)

2. **DOUBLE-COUNTING is the real risk, and it is why the gate exists.** A
   fighter's own FP history *already correlates with their favourite/underdog
   status* — good fighters are favourites and post higher lines. Adding the full
   +16 FP shade on top of a history-derived line will over-shade. So an
   every-fighter version must NOT reuse the debut gap at full strength for
   fighters with history. Options, roughly in order of safety:
   - a **partial/shrunk** shade for fighters with history (e.g. scale by how
     little history they have, or a small fixed fraction of the debut gap), OR
   - shade only the **residual** — the part of the price not already explained
     by the fighter's line vs the league mean.
   Whatever the shape, keep the **half-gap-per-side midpoint-preserving**
   structure so the pair's level does not drift.

3. **Validate before/after.** The honest path (my recommendation, and consistent
   with the calibration work) is to measure the change against posted lines
   rather than ship blind. The read-only bias harness already lives at
   `tools/` — the last probe was `snippets/2026-09-13_predictor_bias_probe.js`
   and commit `b25edba` ("read-only predictor bias-vs-posted-line measurement").
   Current measured FP bias vs the posted line is ≈ **+0.1** (n≈400) — i.e. FP is
   already well-centred, so a full-strength every-fighter shade could easily push
   it OFF centre. Run the probe, apply the change, re-run, confirm FP bias did not
   grow. If it grows, the shade is too strong.

   **The user's stated intent is to get this done, not merely planned** — so
   implement it, but implement the shrunk/residual form (guardrail #2) rather than
   the raw debut gap, and report the before/after FP bias in the same turn so the
   user sees it landed without breaking calibration.

### Suggested implementation sketch

- Rename/generalise `applyDebutMoneylineSplit` → a moneyline-shading step that
  runs for all fighters, with a `hasHistory`-dependent strength:
  `strength = hasHistory ? SHRUNK_FRACTION : 1.0` (start `SHRUNK_FRACTION` small,
  e.g. 0.25-0.35, and let the bias harness tune it).
- Keep TD out (gap under grid resolution).
- Keep the reason string honest about strength and role.
- Bump MODEL_VERSION. `npm run build`, commit `dist/` with src, push feature AND master.

---

## Repo / calibration state (context)

- Predictor pipeline: raw → book prior → market anchor (FP absolute via
  `applyMarketAnchor`; SS/TD/R1SS fractional via `applyMarketAnchorFor`, cap
  0.18×fair) → `calibrateToBooks` (subtract measured per-stat bias, snap to grid)
  → stored. The stored prediction IS the final calibrated line.
- `bookCalibration.global[stat]` = measured (predicted − posted) bias, needs
  `MIN_OFFSET_N=15`. Recomputed every generation, so a hard-coded ML constant
  would fight the learner — hence prefer the shrunk/harness-tuned approach.
- Measured biases vs the posted line (n≈400 each): **SS ≈ -2.58, TD ≈ +0.09,
  FP ≈ +0.1**. Irreducible spreads ≈ ±25 SS / ±27 FP. FP is centred; SS runs low.
- Deferred (in `memory/project_predictor_calibration_state.md`): offline backtest
  harness (build it — it de-risks all predictor changes incl. this one), per-class
  FP nudge, confirm SS convergence, root-cause the headliner mis-derivation.

## Also outstanding

- Nothing to push — branches synced 2026-09-13.
- 1 Noche leg still PENDING (Rongzhu R1 SS) — UFCStats hasn't posted that split;
  not a bug, will grade when the split lands.
