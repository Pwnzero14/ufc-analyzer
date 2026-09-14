# RESUME — 2026-09-15 · after MODEL v47 (moneyline in every FP line)

**Branch:** `feature/sleek-theme-v1` — synced with `master` and origin as of 2026-09-13 late evening.
**Model:** `MODEL_VERSION = 47` (`src/config/index.ts`).
**Last commits:** `3460edd` MODEL v47 · `1b1eaa4` docs(v47) midpoint wording · master merges `691cc16`, then the v47-wording merge.
**Fight week:** UFC 331: Van vs. Pantoja 2 — **Saturday 2026-09-19**.

---

## LATE ADDITION — GLOW-UP 375 shipped (10 levels, both ledgers)

Commits `2581d20` → `3935ec3`, master `557402b`. Harness-verified by DOM probe
(zero grid overflow, facet + jump behave). **First look on the real board is
still pending** — reload the extension, open Archive → Placed / Parlays, and
screenshot: L3 margins beside ACTUAL, L10 HEDGE/MIDDLE/REVERSE tags and ⇅ head
chips, L5 BUSTED BY rail on Noche, L9 jump rail above each toolbar, L7 spark in
the section headers, L8 click a BY BOOK cell. If anything overflows, the probe
to rerun is in this session's transcript (checks `.plc-actual`, `.plc-tag`,
`.plp-leg .plc-bet` scrollWidth and gridTemplateRows).

Build trap learned tonight: `npm run build` runs clean+guard BEFORE tsc — a
guard failure leaves NO dist and `git add -A` commits the deletion. Always
`ls dist/analyzer.js` after a build.

## What happened 2026-09-13 (evening)

1. **MODEL v47 shipped and verified live.** `PropLinePredictorService.applyMoneylineShade`
   shades EVERY fighter's FP by `K × (p − 0.5)`, p = win probability normalised over the
   pair. K = 25 with ≥3 fights of history, ramping to 50 at debut; cap ±15; floor 5.
   Runs after the book prior and BEFORE the FP market anchor (so the ±15 anchor still
   bounds the finished line once lines post). The old debut split now carries SS / R1 SS
   only. `PropPrediction.moneyline` + learning-log rows carry the price.
2. **User reloaded the extension, regenerated 331, backed up.** Verified from
   `ufc-storage-backup-2026-09-14T00-40-59-271Z.json`: 26/26 rows v47, `moneyline` on all
   26, `ML ±x.x` chip in the gold correction lane on all 26. Pairs equal-and-opposite
   except the two thin-history pairs (Steveson/Sharaf +15.0/−13.6, Yoo/Aswell +6.7/−5.0)
   — intended, max midpoint drift 1.7 FP.
3. **Measurement that justified it** (`node dev/fp_moneyline_residual.js`, read-only,
   newest Downloads backup): predicted − posted FP by the board's role tag, last 10
   cycles, n=196 — heavy fav −16.5 · fav −4.3 · pick'em −1.5 · dog −5.5 · heavy dog +2.6.
   Replay sweep: K=0 MAE 16.67 / fav-dog gap −8.4 → K=25-30 MAE ≈15.75 / gap ≈ 0 →
   K=50 MAE 16.06 / gap +10.5. n≥3 rows alone 15.84 → 14.75 (no double-count).
4. **Correction recorded in memory:** the earlier "FP bias +0.1 vs the line, n≈411" was
   never a vs-line number — only the last 2 cycles carry `marketTarget`; older rows'
   `effectiveDelta` is result-based (and it is target − predicted, opposite sign to the
   probe's assumption). Use the dev script's archive join for vs-line numbers.

---

## TOMORROW — nothing is blocking. Pick from:

### A. Fight-week routine (no code)
- Lines land progressively; **full props (TD / R1 SS / CTRL / FP) only post Friday** —
  audit then, not earlier (`feedback_audit_timing_full_props_friday`).
- Betr is auto-fetched; do NOT bump `BETR_EVENT_DATE` or edit seed.
- Yoo and Diaz had no DK moneyline in my backup but did in the real extension — if any
  fighter shows no `ML` chip after a regen, it is an odds-scrape gap, not the shade.

### B. Post-331 (Sunday 09-20 onward) — the v47 check
1. Load the NEXT card's lines first, then **Run Learning Cycle** (gated on
   `upcomingEventName` flip — `project_learning_cycle_workflow`).
2. Paste the **v47 addendum** at the bottom of `snippets/2026-09-13_predictor_bias_probe.js`
   into the analyzer console. It prints FP residual (predicted − posted) by
   heavy fav / fav / dog / heavy dog from the v47+ log rows only.
   - favourites well BELOW underdogs → K=25 too weak (raise toward 30-35)
   - favourites ABOVE underdogs → too strong (drop toward 20)
   - both ≈ equal → leave it. One card is n≈26; don't retune on one card unless the
     gap is > ~8. Two cards is the honest minimum.
3. If K changes: `FP_ML_SHADE_K_HISTORY` in `PropLinePredictorService.ts`, bump
   `MODEL_VERSION` → 48, `npm run build`, commit dist with src, push feature AND master
   (master gets a `merge: …` --no-ff commit, never a fast-forward).

### C. Deferred predictor work (still open, in priority order)
1. **Offline backtest harness** — the v47 replay in `dev/fp_moneyline_residual.js` is
   80% of it (loads the newest backup, joins log ↔ archive posted lines ↔ snapshot role
   tags). Generalising it to replay any predictor change before→after is the precondition
   for every future retune. Extend that file rather than starting over.
2. **Per-class FP nudge** (welterweight +6.1 / flyweight −4.9 were measured on the
   MIXED result/line data — re-measure vs-line with the dev script before trusting them).
3. **SS convergence** — `global.SS` reaching `calibrateToBooks` at generation is still
   unconfirmed. Also noted in the v47 measurement: SS residual by role is flat
   (fav −3.1 / dog −3.8), so the debut-only gate IS right for SS; leave it.
4. FP thin-history shrinkage (designed, deferred) — partly superseded: the K ramp
   (50 → 25 over 0-3 fights) now gives thin-history fighters more of the market's
   number, which is the same instinct from the other direction.

---

## Also outstanding (unchanged)
- 1 Noche leg still PENDING (Rongzhu R1 SS) — UFCStats hasn't posted that split.
- Noche archive rows are under a different event name than the learning log's
  ("Noche UFC: Silva vs. Delgado") — the dev script's archive join found 0 Noche rows.
  Settle canonicalisation (0759a45/613cde7) covers grading; the join key mismatch is a
  measurement nuisance only. Worth a 5-minute look if the harness (C1) gets built.

## Harness notes from tonight (adds to `project_dev_preview_harness` memory)
- Churn window before `javascript_tool` answers was **~9 minutes** tonight (12 probes
  at 45s), longer than the 5-8 documented. The page IS alive during it —
  `read_console_messages` works and showed the card loading. Just keep probing `1+1`.
- Set `dev/preview-view.txt` to `archive` BEFORE `preview_start` to land on the
  Predictions panel; `#predictorGenerateBtn` click via `javascript_tool` regenerates
  against the backup's in-memory storage. Deleted the view file afterwards.
- Screenshots stay impossible while hidden; DOM reads of `.pred-row` + `[class*="pf-"]`
  chip text/title were the proof.
