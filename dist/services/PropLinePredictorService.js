// ── PROP LINE PREDICTOR SERVICE ──────────────────────────────────────────
// Predicts SS, TD, and Fantasy lines for upcoming fights using fighter history,
// opponent data, and self-learned weights. After settlement, runs a learning
// cycle to update fighter trends and formula weights.
import { FANTASY_SCORING, MODEL_VERSION, FP_CONFIDENCE_CEILING } from '../config/index.js';
/** Books that score fantasy points with FANTASY_SCORING. PrizePicks is deliberately
 *  absent: it is a different rulebook (no control time, no non-sig strikes, a
 *  decision pays 10 against 30) and its totals are archived as `Fantasy_PP`. */
const FANTASY_SCORING_BOOKS = new Set(['pick6', 'underdog', 'betr']);
// ── Storage Keys ────────────────────────────────────────────────────────
const PREDICTIONS_KEY = 'prop_predictions_v1';
const WEIGHTS_KEY = 'prop_predictor_weights_v1';
const TRENDS_KEY = 'prop_predictor_trends_v1';
// MODEL v58 one-time trend rebuild: done-flag, and the pre-rebuild trends kept for rollback.
const TRENDS_REBUILT_V58_KEY = 'prop_predictor_trends_rebuilt_v58';
const TRENDS_PRE_V58_KEY = 'prop_predictor_trends_v1_pre_v58';
const LEARNING_LOG_KEY = 'prop_predictor_learning_log_v1';
// ── Helpers ─────────────────────────────────────────────────────────────
function chromeGet(keys) {
    return new Promise((resolve) => chrome.storage.local.get(keys, (data) => resolve(data)));
}
function chromeSet(values) {
    return new Promise((resolve, reject) => {
        chrome.storage.local.set(values, () => {
            const err = chrome.runtime?.lastError;
            if (err)
                reject(new Error(err.message));
            else
                resolve();
        });
    });
}
function normName(s) {
    return s.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').replace(/\./g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
}
/** 732 · line-breakdown steps: the line after each named stage, dropping stages that
 *  moved it by less than 0.05. Read by the Predictions board's breakdown bar. */
function stepsOf(...pairs) {
    const out = [];
    for (const [k, v] of pairs) {
        if (!Number.isFinite(v))
            continue;
        const last = out[out.length - 1];
        if (last && Math.abs(last.v - v) < 0.05)
            continue;
        out.push({ k, v: Math.round(v * 100) / 100 });
    }
    return out;
}
function round1(v) {
    return Math.round(v * 2) / 2; // round to nearest 0.5
}
// ── Per-class modifier helpers ──────────────────────────────────────────
function makeModifier(v = 1.0) {
    return { default: v };
}
// Read the modifier for a given weight class; fall back to `default` when the
// class is unknown or has never been sampled.
function getMod(map, wc) {
    if (!wc)
        return map.default;
    const v = map[wc];
    return typeof v === 'number' ? v : map.default;
}
// Normalize a possibly-legacy (number) modifier field into a PerClassModifier.
// Old stored weights had `ss_pace_modifier: number` — migrate by moving that
// value into the `default` bucket. Idempotent for already-migrated values.
function ensureModifier(v) {
    if (typeof v === 'number' && Number.isFinite(v))
        return { default: v };
    if (v && typeof v === 'object' && typeof v.default === 'number') {
        return v;
    }
    return { default: 1.0 };
}
function clampModifier(map, lo, hi) {
    map.default = clamp(map.default, lo, hi);
    for (const k of Object.keys(map)) {
        if (k === 'default')
            continue;
        const val = map[k];
        if (typeof val === 'number')
            map[k] = clamp(val, lo, hi);
    }
}
// ── Default Weights ─────────────────────────────────────────────────────
const DEFAULT_WEIGHTS = {
    ss_pace_modifier: makeModifier(1.0),
    td_attempt_modifier: makeModifier(1.0),
    fp_global_modifier: makeModifier(1.0),
    fp_ss_weight: FANTASY_SCORING.sigStrike,
    fp_td_weight: FANTASY_SCORING.takedown,
    fp_ctrl_weight: FANTASY_SCORING.controlTimePerSec,
    fp_kd_weight: FANTASY_SCORING.knockdown,
    fp_win_weight: FANTASY_SCORING.winBonus.decision,
    version: 2,
};
// Learning-cycle hyperparams
const LEARNING_RATE = 0.1; // fraction of relative error applied per event
const MAX_STEP_PER_EVENT = 0.08; // cap per-event multiplicative change at ±8%
// MODEL v12 — SS rate bounds. Sustained UFC significant-strike output tops out
// around 8-9 per minute; anything beyond that is a parse artifact rather than a
// fighter (e.g. a single cached row reading 235 SS, which implies 15.7/min).
// Clamping the rate keeps one bad history row from blowing up a projection.
const SS_RATE_MIN = 0.5;
const SS_RATE_MAX = 9.0;
const LEAGUE_SS_RATE = 3.9; // league-typical SS landed (and absorbed) per minute
// MODEL v15 — the MEASURED mean realised SS rate over 1,891 walk-forward fights from
// the cached population. Deliberately a separate constant from LEAGUE_SS_RATE above:
// this is the shrinkage TARGET that SS_RATE_SHRINK_K was fitted against, and using a
// different value here would re-bias every shrunk rate. (LEAGUE_SS_RATE is the
// zero-data FALLBACK and is left at 3.9 — moving it is a separate, unvalidated change
// affecting fighters with no history at all. Worth revisiting together.)
const SS_RATE_LEAGUE_MEAN = 4.55;
// ── MODEL v42 — round-1 significant strikes ──────────────────────────────
// Measured, not chosen. 3,930 R1 observations from the cached fighter logs (494
// cached fighters, 99% of their fights carry sigStrR1) give a league mean of 17.15
// R1 significant strikes. Kept as its own constant for the same reason
// SS_RATE_LEAGUE_MEAN is separate from LEAGUE_SS_RATE: R1_SS_SHRINK_K was fitted
// against THIS number and substituting another average would re-bias every
// projection.
const R1_SS_LEAGUE_MEAN = 17.15;
// Phantom fights at the league mean. Swept K over 0..12 on 3,104 walk-forward
// samples; K=10 minimised MAE (9.47 -> 9.01) while flattening the worst bucket bias
// from 8.87 to 1.02. See predictSSR1 for the full bucket table.
const R1_SS_SHRINK_K = 10;
// A full-fight trend is a full-fight quantity. Median R1 SS is 0.565 of full-fight SS
// across 451 paired fighter-events, so the trend is scaled before it is applied to a
// single round — applying it whole would count it nearly twice.
const R1_SS_TREND_SHARE = 0.57;
// MODEL v58 — bounds on the per-fighter SS trend. The trend is an EWMA whose first
// sample counts at alpha 0.5, so ONE bad card set it hard: Esteban Ribovics carried
// −25 into UFC 332 off a single card (said 47, landed 4 in a round-2 submission loss
// to Gamrot, who smothers everyone's volume), which halved a ~55 projection to 29.5
// while his next fight (63 SS in under two rounds) was never scored.
//  - APPLY cap: at most this many strikes either way on the full-fight projection.
//    R1 already caps its share at ±6; this is the full-fight counterpart.
//  - RESULT cap: when no posted line was archived and the learner falls back to the
//    raw outcome, a finish or a lopsided grappling fight is not a pricing signal,
//    so that sample's delta is bounded before it enters the EWMA.
const SS_TREND_APPLY_CAP = 10;
const SS_TREND_RESULT_DELTA_CAP = 12;
// ── MODEL v27 — FP regression to the mean ────────────────────────────────
// Mean Betr FP across the walk-forward population (1,307 fights / 272 fighters
// in the cached histories). Measured, and deliberately its own constant for the
// same reason SS_RATE_LEAGUE_MEAN is separate from LEAGUE_SS_RATE: the retention
// below was fitted against THIS number, so substituting another FP average would
// re-bias every shrunk projection.
const FP_LEAGUE_MEAN = 69.4;
// How much of a fighter's deviation from the league mean survives. Same
// walk-forward test SS v15 used — rebuild the baseline from PRIOR fights only,
// compare to that fight's actual Betr score:
//
//   regression slope of actual on predicted:  0.267
//   bucket residual (mean / median / trimmed), predicted FP:
//     0-40   +32.09 / +36.44 / +32.41      40-60  +13.44 / +16.96 / +14.12
//     60-80   -3.43 /  +3.79 /  -2.85      80-100 -16.60 /  -5.77 / -15.85
//     100-130 -23.85 / -12.61 / -22.97
//
// Monotonic across every bucket, and mean agrees with trimmed everywhere, so it
// is not outlier-driven — that is the check v15 insists on before trusting a
// correction. Unlike SS, BOTH tails are evidenced (the 40-60 cell alone is
// n=263 with all three statistics agreeing), so this is two-sided where SS's
// shrinkage had to be one-sided.
//
// Fitted by sweeping retention against residual spread across buckets, which is
// what decides OVER vs UNDER against a line. MAE cannot choose here — every
// candidate sits at 35.75-35.88, indistinguishable — but spread collapses from
// 46.8 (uncorrected) to ~8, and bias from -4.54 to -1.59. 0.30/0.35/0.40 all land
// within noise of each other; 0.35 sits mid-range and stays deliberately ABOVE
// the raw 0.267 fit, keeping more of the model's own signal than the pure
// regression would.
//
// Shrinkage is a monotonic linear transform, so it cannot reorder picks — the
// correlation with actual is unchanged. It moves only the LEVEL, which is
// exactly what was wrong.
const FP_SHRINK_RETENTION = 0.35;
// Retention for the no-history path, where the baseline is not a historical average
// at all but a construction from the model's own SS/TD lines. Those lines are
// themselves built from league fallbacks when the fighter is unknown — Terrance
// Chatman on the Hernandez card read `output 3.90 SS/min` against `opp absorbs 3.90`,
// both literally LEAGUE_SS_RATE — so the estimate carried no fighter-specific signal
// and still emitted 27.5 against a league mean of 69.4. With no information the honest
// projection is the mean, not 42 points under it.
//
// Cannot be measured directly: a fighter with no history cannot be walk-forward
// tested. Bounded by argument instead — zero priors cannot carry MORE signal than
// one prior, whose slope measured 0.212 (n=215), so 0.20 is an upper bound rather
// than a fitted value. What survives is the little that is real: opponent absorption
// still separates these fighters (Kuse's opponent absorbs 6.65 S/min, Chatman's 3.90).
const FP_NO_HISTORY_RETENTION = 0.20;
// Shrinkage strength in "phantom minutes at the league mean": a fighter with 36 logged
// minutes gets a 50/50 blend, a veteran with 150 keeps ~80% of their own rate. Fitted
// by MAE sweep on the same 1,891 observations (best at 36; the curve is flat from
// ~25-50, so this is not a sharp overfit).
const SS_RATE_SHRINK_K = 36;
// MODEL v65: weight on the opponent's absorbed rate in the SS blend (was 0.5, a plain
// average). Today's predictor replayed on 10 cards (history cut to each card, 244 posted
// SS lines): MAE vs every book's opener 8.68 -> 8.39 held out a card at a time, better
// on 9 of 10 cards; vs DraftKings alone 8.36 -> 8.15 (better 5, worse 2 of 9); vs
// Underdog 8.97 -> 8.71. Books price a fighter's own output more than the opponent's
// leakiness. R1 SS's 50/50 blend was tested the same way and left alone (noise).
const SS_OPP_RATE_WEIGHT = 0.35;
const MIN_CLASS_SAMPLES = 2; // need at least this many per-class samples to update a class-specific bucket
// ── Service ─────────────────────────────────────────────────────────────
export class PropLinePredictorService {
    // ── Storage Accessors ───────────────────────────────────────────────
    static async getWeights() {
        const raw = await chromeGet([WEIGHTS_KEY]);
        const stored = raw[WEIGHTS_KEY];
        if (!stored) {
            return {
                ...DEFAULT_WEIGHTS,
                ss_pace_modifier: makeModifier(),
                td_attempt_modifier: makeModifier(),
                fp_global_modifier: makeModifier(),
            };
        }
        // Migrate legacy numeric modifiers → PerClassModifier. Keeps older learned
        // bias alive by putting the stored scalar into `default`.
        const merged = {
            ...DEFAULT_WEIGHTS,
            ...stored,
            ss_pace_modifier: ensureModifier(stored.ss_pace_modifier),
            td_attempt_modifier: ensureModifier(stored.td_attempt_modifier),
            fp_global_modifier: ensureModifier(stored.fp_global_modifier),
        };
        // ── MODEL v13 one-time renormalisation ────────────────────────────────────
        // Until v12 the SS formula double-counted duration and ran hot, so the learning
        // cycle spent events pushing ss_pace_modifier DOWN to compensate — far enough
        // that lightHeavyweight pinned at the 0.70 clamp floor (saturated, i.e. it
        // wanted to go lower and couldn't). Those values are an artifact of the bug,
        // not learned signal: with the formula corrected they under-predict by 3-6 SS.
        // Rescale once so `default` returns to 1.0 (DEFAULT_WEIGHTS' intent), applying
        // the SAME factor to every class so the relative per-class learning survives.
        // Gated on its OWN marker — `version` is a learning-RUN counter (incremented
        // per cycle, 14 and climbing), so gating on it would both never fire and reset
        // the user's run count.
        if (!merged.ssPaceRenormalizedV13) {
            const anchor = merged.ss_pace_modifier.default;
            if (Number.isFinite(anchor) && anchor > 0 && Math.abs(anchor - 1) > 0.02) {
                const factor = 1 / anchor;
                for (const k of Object.keys(merged.ss_pace_modifier)) {
                    const v = merged.ss_pace_modifier[k];
                    if (typeof v === 'number' && Number.isFinite(v))
                        merged.ss_pace_modifier[k] = v * factor;
                }
                clampModifier(merged.ss_pace_modifier, 0.7, 1.4);
            }
            merged.ssPaceRenormalizedV13 = true;
            await this.saveWeights(merged);
        }
        // MODEL v27 — same scar, this time on FP. 18 learning cycles spent damping an
        // over-predicting baseline into fp_global_modifier: every class landed under
        // 1.0 (default 0.892, lightweight 0.810, womenFlyweight 0.771 against a 0.75
        // clamp floor — saturating, exactly as lightHeavyweight did for SS). Those
        // values are the shape of the bug, not learned signal. Now that Step 2b
        // corrects the bias at its source and level-dependently, the flat damp is
        // double-correction and has to come off.
        //
        // Rescale once so `default` returns to 1.0, applying the SAME factor to every
        // class so relative per-class learning survives. Own marker, never `version`
        // — that is a learning-RUN counter.
        if (!merged.fpModRenormalizedV27) {
            const anchor = merged.fp_global_modifier.default;
            if (Number.isFinite(anchor) && anchor > 0 && Math.abs(anchor - 1) > 0.02) {
                const factor = 1 / anchor;
                for (const k of Object.keys(merged.fp_global_modifier)) {
                    const v = merged.fp_global_modifier[k];
                    if (typeof v === 'number' && Number.isFinite(v))
                        merged.fp_global_modifier[k] = v * factor;
                }
                clampModifier(merged.fp_global_modifier, 0.75, 1.30);
            }
            merged.fpModRenormalizedV27 = true;
            await this.saveWeights(merged);
        }
        return merged;
    }
    static async saveWeights(w) {
        await chromeSet({ [WEIGHTS_KEY]: w });
    }
    static async getTrends() {
        const raw = await chromeGet([TRENDS_KEY]);
        return Array.isArray(raw[TRENDS_KEY]) ? raw[TRENDS_KEY] : [];
    }
    static async saveTrends(trends) {
        // Prune to 200 most recently updated
        const sorted = [...trends].sort((a, b) => b.lastUpdated - a.lastUpdated).slice(0, 200);
        await chromeSet({ [TRENDS_KEY]: sorted });
    }
    static async getPredictions() {
        const raw = await chromeGet([PREDICTIONS_KEY]);
        const preds = Array.isArray(raw[PREDICTIONS_KEY]) ? raw[PREDICTIONS_KEY] : [];
        // Fix duplicated "vs" in event names (e.g. "UFC FN: A vs. B: A vs. B" → "UFC FN: A vs. B")
        for (const p of preds) {
            const m = p.event.match(/^(.+\bvs\.?\s+\S+)\s*:\s*\S+\s+vs\.?\s+\S+$/i);
            if (m)
                p.event = m[1];
        }
        return preds;
    }
    static async savePredictions(preds) {
        await chromeSet({ [PREDICTIONS_KEY]: preds.slice(-10) });
    }
    static async getLearningLog() {
        const raw = await chromeGet([LEARNING_LOG_KEY]);
        return Array.isArray(raw[LEARNING_LOG_KEY]) ? raw[LEARNING_LOG_KEY] : [];
    }
    // ── Find trend for a fighter ────────────────────────────────────────
    static findTrend(trends, fighter) {
        const key = normName(fighter);
        return trends.find(t => normName(t.fighter) === key) ?? null;
    }
    // ── Bookmaker prior from archived Betr FP lines ──────────────────────
    //
    // Past Betr fantasy lines for the same fighter are bookmaker-aggregated
    // information — they incorporate signals (camp news, weight cut rumors,
    // Vegas action) that the model can't see. Each individual line was set
    // for a specific opponent, so the noise is high — but the median across
    // many lines is a useful central-tendency estimate that regularizes
    // wild model predictions.
    //
    // Returns `{ median, sampleCount }` if ≥ MIN_BOOK_SAMPLES recent records
    // exist, else null. Recency window is 24 months — older lines reflect a
    // different version of the fighter.
    /**
     * MODEL v30 — how far a posted FANTASY-POINTS line sits above the outcome.
     *
     * Measured over 354 settled Pick6 FP props, recomputed from raw UFCStats with
     * the current scorer (the archived `result` values predate the 2026-08-16 fix
     * and grade ~4.4 points light on average, 12% of them by more than 5). The
     * posted line beat this model on accuracy — MAE 32.7 against 36.2 — but ran a
     * bias of -10.7, where the model's own bias was ~0.
     *
     * Walk-forward, training only on prior events, 308 props:
     *
     *   raw posted line        MAE 33.44   bias -10.98
     *   line + learned shift   MAE 32.66   bias  -1.00
     *
     * And the shift is not a fluke of one card: all twelve event-clusters between
     * April and August came in negative, -4.2 to -21.8, over-rate 38-48%.
     *
     * The mechanism is that fantasy points are dominated by the win bonus (30-90),
     * so clearing a line essentially means winning the fight. Split by outcome:
     * winners clear 81.7% of the time, losers 2.9%. A pick-em book setting the
     * line near the mean is therefore setting it well above the median outcome.
     *
     * Only rows settled AFTER the scorer fix are learned from; everything earlier
     * is graded against the wrong rulebook. Until enough of those accumulate the
     * estimate is shrunk toward the offline-measured value, so this starts correct
     * and gets more specific rather than starting noisy.
     */
    static computeMarketFpShift(archive) {
        const MEASURED_DEFAULT = -11;
        const SHRINK_K = 80;
        const SCORER_FIX_TS = Date.parse('2026-08-16T00:00:00Z');
        const diffs = [];
        for (const r of archive) {
            if (r.propType !== 'Fantasy')
                continue;
            if (!r.platform || !FANTASY_SCORING_BOOKS.has(r.platform))
                continue;
            const line = Number(r.line);
            const res = Number(r.result);
            if (!Number.isFinite(line) || !Number.isFinite(res) || line <= 0)
                continue;
            const ts = Date.parse(r.date);
            if (!Number.isFinite(ts) || ts < SCORER_FIX_TS)
                continue;
            diffs.push(res - line);
        }
        const n = diffs.length;
        const empirical = n > 0 ? diffs.reduce((a, x) => a + x, 0) / n : MEASURED_DEFAULT;
        const shift = (n * empirical + SHRINK_K * MEASURED_DEFAULT) / (n + SHRINK_K);
        return { shift, sampleCount: n };
    }
    static applyMarketAnchor(fantasy, postedLine, shift) {
        if (postedLine == null || !Number.isFinite(postedLine) || !Number.isFinite(shift))
            return fantasy;
        const fair = postedLine + shift;
        const cap = this.FP_GAP_CAP;
        const gap = fantasy.line - fair;
        if (Math.abs(gap) <= cap)
            return fantasy;
        const anchored = round1(clamp(fair + Math.sign(gap) * cap, 5, 250));
        return {
            ...fantasy,
            line: anchored,
            anchoredFrom: fantasy.line,
            reasons: [
                ...fantasy.reasons,
                `Anchored to market: model said ${fantasy.line.toFixed(1)}, ${Math.abs(gap).toFixed(1)} from the fair line ${fair.toFixed(1)} — capped at ${cap}`,
            ],
        };
    }
    /**
     * SUGGESTION 2 — the book prior, generalised off FP.
     *
     * computeBookPriorFP has existed since v22 and is FP-ONLY: SS and TD had nothing
     * tying them to how books have historically priced THIS fighter, which is the most
     * likely reason FP tracks the market better than SS does (FP MAE 17.8 on lines
     * averaging ~85 is proportionally far better than SS 12.6 on ~43).
     *
     * Same shape as the FP version: median of that fighter's posted lines inside the
     * recency window, needing MIN_BOOK_SAMPLES before it is allowed to say anything.
     * `books` is optional and only FP needs it — fantasy scoring differs by rulebook, so
     * PrizePicks has to stay out of an FP median; SS and TD are the same quantity
     * everywhere and take every book.
     */
    static computeBookPrior(archive, fighter, propTypes, books) {
        const MIN_BOOK_SAMPLES = 5;
        const RECENCY_DAYS = 730;
        const cutoff = Date.now() - RECENCY_DAYS * 86400 * 1000;
        const key = normName(fighter);
        const lines = [];
        for (const r of archive) {
            if (normName(r.fighter) !== key)
                continue;
            if (books && (!r.platform || !books.has(r.platform)))
                continue;
            if (!propTypes.includes(String(r.propType)))
                continue;
            const lineVal = Number(r.line);
            if (!Number.isFinite(lineVal) || lineVal <= 0)
                continue;
            const recordTs = Date.parse(r.date);
            if (Number.isFinite(recordTs) && recordTs < cutoff)
                continue;
            lines.push(lineVal);
        }
        if (lines.length < MIN_BOOK_SAMPLES)
            return null;
        lines.sort((a, b) => a - b);
        const median = lines.length % 2 === 0
            ? (lines[lines.length / 2 - 1] + lines[lines.length / 2]) / 2
            : lines[(lines.length - 1) / 2];
        return { median, sampleCount: lines.length };
    }
    /**
     * Blend a fighter's own historical book prior into a projection. Same weight curve
     * predictFantasy already uses for FP: 0.10 + 0.02 per sample, capped 0.20-0.35, so a
     * thin prior nudges and a deep one pulls without ever dominating the model.
     */
    static applyBookPrior(sp, prior, label) {
        if (!sp || !prior || prior.sampleCount < 5 || !Number.isFinite(sp.line))
            return sp;
        const w = clamp(0.10 + prior.sampleCount * 0.02, 0.20, 0.35);
        const before = sp.line;
        const blended = round1((1 - w) * before + w * prior.median);
        if (blended === before)
            return sp;
        return {
            ...sp,
            line: blended,
            reasons: [...sp.reasons, `Book prior: books have posted this fighter's ${label} at a median ${prior.median.toFixed(1)} over ${prior.sampleCount} lines (w=${w.toFixed(2)}) → ${before.toFixed(1)}→${blended.toFixed(1)}`],
        };
    }
    static applyMarketAnchorFor(sp, postedLine, shift, label, minCap) {
        if (!sp || postedLine == null || !Number.isFinite(postedLine) || postedLine <= 0)
            return sp;
        if (!Number.isFinite(sp.line) || !Number.isFinite(shift))
            return sp;
        const fair = postedLine + shift;
        const cap = Math.max(minCap, this.ANCHOR_GAP_FRACTION * fair);
        const gap = sp.line - fair;
        if (Math.abs(gap) <= cap)
            return sp;
        const anchored = round1(fair + Math.sign(gap) * cap);
        return {
            ...sp,
            line: anchored,
            anchoredFrom: sp.line,
            reasons: [...sp.reasons, `Anchored to market: model said ${sp.line.toFixed(1)} for ${label}, ${Math.abs(gap).toFixed(1)} from the fair line ${fair.toFixed(1)} — capped at ${cap.toFixed(1)}`],
        };
    }
    static applyDebutMoneylineSplit(pred, moneyline, hasHistory) {
        const ml = Number(moneyline);
        if (hasHistory || !Number.isFinite(ml) || ml === 0)
            return pred;
        const side = ml < 0 ? 1 : -1; // negative American price = favourite
        const role = ml < 0 ? 'favourite' : 'underdog';
        const bump = (sp, key, floor) => {
            if (!sp || !Number.isFinite(sp.line))
                return sp;
            const half = (this.DEBUT_ML_GAP[key] ?? 0) / 2;
            if (!half)
                return sp;
            const before = sp.line;
            const after = round1(Math.max(floor, before + side * half));
            if (after === before)
                return sp;
            return {
                ...sp,
                line: after,
                reasons: [...sp.reasons, `Debut split ${side > 0 ? '+' : '-'}${half.toFixed(1)}: no history, so separated from the opponent on price (${role} at ${ml > 0 ? '+' : ''}${ml}). Books post ${role}s ~${(half * 2).toFixed(1)} ${side > 0 ? 'above' : 'below'} on this prop; half applied so the pair's midpoint stays put → ${before.toFixed(1)}→${after.toFixed(1)}`],
            };
        };
        return {
            ...pred,
            ss: bump(pred.ss, 'ss', 1),
            ss_r1: bump(pred.ss_r1, 'ss_r1', 1),
        };
    }
    static impliedWinProb(ml) {
        return ml < 0 ? Math.abs(ml) / (Math.abs(ml) + 100) : 100 / (ml + 100);
    }
    static applyMoneylineShade(pred, moneyline, opponentMoneyline, historyCount) {
        const ml = Number(moneyline);
        const sp = pred.fantasy;
        if (!Number.isFinite(ml) || ml === 0 || !sp || !Number.isFinite(sp.line))
            return pred;
        const own = this.impliedWinProb(ml);
        const oppMl = Number(opponentMoneyline);
        const opp = Number.isFinite(oppMl) && oppMl !== 0 ? this.impliedWinProb(oppMl) : null;
        // Pair-normalised win probability. With no opponent price the vigged own number
        // stands in — a small upward drift on both sides, better than dropping the signal.
        const p = opp != null ? own / (own + opp) : own;
        const n = Math.max(0, Math.floor(historyCount));
        const ramp = Math.max(0, Math.min(1, (3 - n) / 3)); // 1 at no history → 0 at three fights
        const k = this.FP_ML_SHADE_K_HISTORY + (this.FP_ML_SHADE_K_DEBUT - this.FP_ML_SHADE_K_HISTORY) * ramp;
        const shade = Math.max(-this.FP_ML_SHADE_CAP, Math.min(this.FP_ML_SHADE_CAP, k * (p - 0.5)));
        const before = sp.line;
        const after = round1(Math.max(5, before + shade));
        if (after === before)
            return { ...pred, moneyline: ml };
        const role = ml < 0 ? 'favourite' : 'underdog';
        const fmtMl = (v) => `${v > 0 ? '+' : ''}${v}`;
        const weight = k === this.FP_ML_SHADE_K_DEBUT ? 'same weight with or without history'
            : n === 0 ? 'no history, full weight' : n < 3 ? `${n} fight${n === 1 ? '' : 's'} of history, partial weight` : 'history carries part of this already, so reduced weight';
        const reason = `Moneyline shade ${shade >= 0 ? '+' : ''}${shade.toFixed(1)}: ${role} at ${fmtMl(ml)}` +
            `${opp != null ? ` vs ${fmtMl(oppMl)}` : ''} → ${(p * 100).toFixed(0)}% to win (pair-normalised). ` +
            `Books price the win bonus at that probability; ${weight} (K=${k.toFixed(0)} × (p − 0.5)). ` +
            `Opponent gets the opposite-signed shade → ${before.toFixed(1)}→${after.toFixed(1)}`;
        return {
            ...pred,
            moneyline: ml,
            fantasy: { ...sp, line: after, reasons: [...sp.reasons, reason] },
        };
    }
    static applyStrikeShape(pred, moneyline, opponentMoneyline, scheduledRounds) {
        const ml = Number(moneyline);
        const oppMl = Number(opponentMoneyline);
        const own = Number.isFinite(ml) && ml !== 0 ? this.impliedWinProb(ml) : null;
        const opp = Number.isFinite(oppMl) && oppMl !== 0 ? this.impliedWinProb(oppMl) : null;
        const p = own != null ? (opp != null ? own / (own + opp) : own) : null;
        const five = scheduledRounds === 5;
        const shape = (sp, m, f, label) => {
            if (!sp || !Number.isFinite(sp.line))
                return sp;
            const priceF = p != null ? 1 + m * (p - 0.5) : 1;
            const lenF = five ? f : 1;
            const before = sp.line;
            const after = round1(Math.max(0.5, before * priceF * lenF));
            if (after === before)
                return sp;
            const parts = [];
            if (p != null && priceF !== 1)
                parts.push(`${(p * 100).toFixed(0)}% to win → ×${priceF.toFixed(3)} (favourites land more, underdogs get finished sooner)`);
            if (lenF !== 1)
                parts.push(`5-round fight ×${lenF} (books post 5-rounders ${lenF < 1 ? 'lower' : 'higher'} than rate × minutes)`);
            return { ...sp, line: after, reasons: [...sp.reasons, `${label} shape: ${parts.join('; ')} → ${before.toFixed(1)}→${after.toFixed(1)}`] };
        };
        return {
            ...pred,
            ss: shape(pred.ss, this.SS_ML_SCALE, this.SS_FIVE_ROUND_SCALE, 'SS'),
            ss_r1: shape(pred.ss_r1, this.SS_R1_ML_SCALE, this.SS_R1_FIVE_ROUND_SCALE, 'R1 SS'),
            td: shape(pred.td, 0, this.TD_FIVE_ROUND_SCALE, 'TD'),
        };
    }
    static computeBookPriorFP(archive, fighter) {
        const MIN_BOOK_SAMPLES = 5;
        const RECENCY_DAYS = 730;
        const cutoff = Date.now() - RECENCY_DAYS * 86400 * 1000;
        const key = normName(fighter);
        const lines = [];
        for (const r of archive) {
            if (normName(r.fighter) !== key)
                continue;
            // MODEL v30: was `!== 'betr'`. The archive holds 29 Betr FP rows against 553
            // from Pick6, and measured against the ≥5-per-fighter threshold the Betr-only
            // filter qualified EXACTLY ZERO fighters — the feature has never once fired in
            // production. Pick6, Underdog and Betr all score fantasy points with the same
            // rulebook (see FANTASY_SCORING), so all three are the same quantity; only
            // PrizePicks, which is a different rulebook, has to stay out.
            if (!r.platform || !FANTASY_SCORING_BOOKS.has(r.platform))
                continue;
            if (r.propType !== 'Fantasy' && r.propType !== 'FP')
                continue;
            const lineVal = Number(r.line);
            if (!Number.isFinite(lineVal) || lineVal <= 0)
                continue;
            const recordTs = Date.parse(r.date);
            if (Number.isFinite(recordTs) && recordTs < cutoff)
                continue;
            lines.push(lineVal);
        }
        if (lines.length < MIN_BOOK_SAMPLES)
            return null;
        lines.sort((a, b) => a - b);
        const median = lines.length % 2 === 0
            ? (lines[lines.length / 2 - 1] + lines[lines.length / 2]) / 2
            : lines[(lines.length - 1) / 2];
        return { median, sampleCount: lines.length };
    }
    // ── Expected fight duration model ────────────────────────────────────
    //
    // Returns the expected actual length of this fight in minutes, alongside
    // the fighter's own historical average for ratio scaling. Counting-stat
    // predictions (SS, TD, FP base) should scale by `expectedMin / avgHistMin`
    // — this is what fixes early-finish blowups like Davey Grant where the
    // career average is built from 15-min fights but the matchup is highly
    // finishable.
    //
    // P(finish) blends fighter's own finish rate with opponent's finish-loss
    // rate; either side can end the fight early. E[finishMinute] is the mean
    // total-fight-duration across the fighter's past finish wins (falls back
    // to ~7.5 min when sample is too thin).
    static estimateExpectedMinutes(fighterDB, opponentDB, scheduledRounds) {
        const fighterFinishRate = fighterDB.finishRate ?? 0.45;
        let oppFinishLossRate = 0.45;
        if (opponentDB) {
            const oppLosses = opponentDB.history.filter(f => f.result === 'loss');
            const oppFinishLosses = oppLosses.filter(f => /KO|TKO|SUB/i.test(f.method || ''));
            oppFinishLossRate = oppLosses.length >= 2 ? oppFinishLosses.length / oppLosses.length : 0.45;
        }
        // Both fighters can end the fight; symmetric blend.
        const pFinish = clamp((fighterFinishRate + oppFinishLossRate) / 2, 0.10, 0.85);
        // E[finishMinute] from fighter's own finish wins (timeSecs is total fight duration).
        const finishWins = fighterDB.history.filter(f => f.result === 'win' && /KO|TKO|SUB/i.test(f.method || '')
            && Number.isFinite(Number(f.timeSecs)) && Number(f.timeSecs) > 0);
        const avgFinishMin = finishWins.length >= 2
            ? finishWins.reduce((s, f) => s + (Number(f.timeSecs) / 60), 0) / finishWins.length
            : 7.5;
        const fullLengthMin = scheduledRounds * 5;
        const expectedMin = pFinish * avgFinishMin + (1 - pFinish) * fullLengthMin;
        // Fighter's own historical avg fight duration — the denominator for ratio scaling.
        let avgHistMin = fighterDB.avgTimeMins ?? NaN;
        if (!Number.isFinite(avgHistMin) || avgHistMin < 1) {
            const valid = fighterDB.history.filter(f => Number.isFinite(Number(f.timeSecs)) && Number(f.timeSecs) > 0);
            avgHistMin = valid.length > 0
                ? valid.reduce((s, f) => s + Number(f.timeSecs) / 60, 0) / valid.length
                : (scheduledRounds === 5 ? 15 : 9); // league-typical fallback
        }
        return { expectedMin, pFinish, avgHistMin, avgFinishMin };
    }
    // ── SS Prediction ───────────────────────────────────────────────────
    static predictSS(fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass, marketFtMin, marketExpectedMin, marketMinSource) {
        const reasons = [];
        // ── MODEL v12: rate-based projection ──────────────────────────────────────
        // The old formula blended `avgSigStr` (a per-FIGHT total, deflated by the
        // fighter's own early finishes) with `sapm * 15` (already a per-15-MINUTE
        // rate), then multiplied the blend by `expectedMin / avgHistMin`. That applied
        // a duration multiplier to a term that was already duration-normalised, so a
        // finisher with a short average fight length got scaled 2-2.6x — Uros Medic
        // (22.3 avg SS, 3:59 avg fight, career max 69) projected 101.5 against a 29.5
        // opener, and the error correlated -0.50 with average fight length across the
        // slate. Everything is now a per-minute RATE and duration is applied ONCE.
        const { expectedMin: rawModelMin, pFinish, avgHistMin } = this.estimateExpectedMinutes(fighterDB, opponentDB, scheduledRounds);
        // MODEL v14: the career-based estimate systematically over-reads duration — it
        // weights the non-finish branch against `rounds × 5` with pFinish capped at 0.85,
        // so a fight the market prices as a near-certain early finish still carries a big
        // full-length component. Measured against the DK round-market read on the Ankalaev
        // slate: mean 11.16min career vs 9.66min market, i.e. the career figure runs ~15%
        // long. Correct it at source so every downstream branch is on the same scale —
        // without this, projections silently drop ~13% the moment DK opens its round
        // markets mid-fight-week, which is a data-availability artifact, not a real signal.
        const CAREER_MIN_DAMPING = 0.87;
        const modelMin = rawModelMin * CAREER_MIN_DAMPING;
        // Duration source, best first (MODEL v13):
        //  1. Market-DERIVED E[minutes] from DK's round ladder + Go-the-Distance. The
        //     career-rate estimate can't see that a fight is priced 64% to end inside
        //     7:30. Weighted 0.75 rather than 1.0 so a misparsed/stale market can't fully
        //     drive the projection — measured on the Ankalaev slate, 0.75 and 1.0 were
        //     within noise (MAE 7.9 vs 8.0) and 0.75 kept bias nearer zero.
        //  2. The pick-em fight-time line (a median, cruder but usually present earlier).
        //  3. Career-based estimate alone.
        const MARKET_MIN_WEIGHT = 0.75;
        const expectedMin = (marketExpectedMin != null && Number.isFinite(marketExpectedMin) && marketExpectedMin > 0)
            ? MARKET_MIN_WEIGHT * marketExpectedMin + (1 - MARKET_MIN_WEIGHT) * modelMin
            : (marketFtMin != null && Number.isFinite(marketFtMin) && marketFtMin > 0)
                ? 0.5 * modelMin + 0.5 * marketFtMin
                : modelMin;
        // Fighter's own output rate. NOTE the `> 0` guards: `??` does NOT fall through
        // on 0, and an unfetched fighter has slpm/avgSigStr of exactly 0 — which used
        // to yield fighterAvgSS = 0 and make the projection purely the opponent's
        // absorbed number (Rzepecki/Vagaev/Tuchalov were the slate's three biggest
        // under-predictions for exactly this reason).
        const histRate = (fighterDB.avgSigStr != null && fighterDB.avgSigStr > 0 && avgHistMin > 0)
            ? fighterDB.avgSigStr / avgHistMin
            : null;
        const rawRate = clamp(histRate ?? ((fighterDB.slpm ?? 0) > 0 ? fighterDB.slpm : LEAGUE_SS_RATE), SS_RATE_MIN, SS_RATE_MAX);
        // ── MODEL v15: shrink the observed rate toward the league mean ─────────────
        // An observed SS/min is a NOISY estimate of a fighter's true rate, and extreme
        // observations carry the most noise — so they regress. Measured walk-forward over
        // 1,891 fights from 325 cached fighters (rate from prior fights only, projected
        // across the fight's ACTUAL duration so this isolates the rate, not the duration):
        //   prior rate   mean error (predicted - actual)
        //     0-3 SS/min      -6.83   <- LOW rates were UNDER-predicted
        //     3-4             -2.03
        //     4-5             +2.51
        //     5-6             +5.29
        //     6+             +17.45   <- HIGH rates badly OVER-predicted, 72% of the time
        // Regressing actual rate on prior rate gives slope 0.49 — about half of any
        // deviation from the league mean evaporates — and the slope rises with sample
        // size (0.28 at 3-5 prior fights, 0.70 at 8+), exactly as regression to the mean
        // predicts. Empirical-Bayes form is used rather than that raw linear fit, which
        // over-corrects the extreme low end (it wanted +134% on a 1.32 SS/min fighter
        // where the bucket evidence supports ~+11%). K is in "phantom minutes at league
        // average", fitted on the same set: it shrinks proportionally, cannot overshoot,
        // and handles sample size natively — a fighter with few logged minutes is pulled
        // harder than a veteran. Effect on bias: 6+ bucket +17.45 -> +4.96, 0-3 bucket
        // -6.83 -> +0.74. MAE gains only 3.6%, but the systematic tilt is what mattered:
        // the model was over-projecting precisely the fighters an OVER would be bet on.
        // ONE-SIDED on purpose. Splitting mean vs median vs trimmed mean per bucket shows
        // the two tails are not equally supported:
        //     6+ SS/min : mean +17.45, median +16.20, trimmed +18.08  <- robust, not outliers
        //     5-6       : mean  +5.29, median  +4.28, trimmed  +6.05  <- solid
        //     3-4       : mean  -2.03, median  +0.32, trimmed  -0.51  <- ~zero
        //     0-3       : mean  -6.83, median  -3.88, trimmed  -5.30  <- half the mean is skew
        // The over-prediction at high rates is consistent however it's measured. The
        // low-end under-prediction is materially weaker AND is contradicted by the live
        // market: shrinking Robert Valentin UP (1.30 -> 3.21 SS/min) moved a projection
        // that matched his posted line almost exactly (22.8 vs 21.5) out to 30.4. Claiming
        // the book is that wrong about a low-output fighter needs better evidence than an
        // outlier-skewed bucket mean, so only rates ABOVE the league mean are shrunk.
        const priorMinutes = (avgHistMin > 0 && histRate != null)
            ? avgHistMin * (fighterDB.history?.length ?? 0)
            : 0;
        const fighterRate = (priorMinutes > 0 && rawRate > SS_RATE_LEAGUE_MEAN)
            ? clamp((rawRate * priorMinutes + SS_RATE_SHRINK_K * SS_RATE_LEAGUE_MEAN) / (priorMinutes + SS_RATE_SHRINK_K), SS_RATE_MIN, SS_RATE_MAX)
            : rawRate;
        // Opponent's absorbed rate (SAPM is already per-minute — no ×15).
        const oppRate = clamp((opponentDB && (opponentDB.sapm ?? 0) > 0) ? opponentDB.sapm : LEAGUE_SS_RATE, SS_RATE_MIN, SS_RATE_MAX);
        // Show the shrink when it actually moved the number, so a projection that
        // disagrees with the raw career rate explains itself.
        reasons.push(Math.abs(fighterRate - rawRate) >= 0.15
            ? `Output ${fighterRate.toFixed(2)} SS/min (${rawRate.toFixed(2)} raw, regressed on ${priorMinutes.toFixed(0)}min)`
            : `Output ${fighterRate.toFixed(2)} SS/min`);
        if (opponentDB)
            reasons.push(`Opp absorbs ${oppRate.toFixed(2)} SS/min`);
        reasons.push(`Expected ${expectedMin.toFixed(1)}min (`
            + (marketExpectedMin != null && marketExpectedMin > 0
                ? `${marketMinSource || 'DK round market'} ${marketExpectedMin.toFixed(1)}min`
                : marketFtMin != null && marketFtMin > 0
                    ? `market FT ${marketFtMin}, career P(fin) ${(pFinish * 100).toFixed(0)}%`
                    : `career P(fin) ${(pFinish * 100).toFixed(0)}%`)
            + ')');
        // Core formula — pace modifier is per-weight-class so flyweight error doesn't drift heavyweight calibration
        const ssMod = getMod(weights.ss_pace_modifier, weightClass);
        let predicted = (fighterRate * (1 - SS_OPP_RATE_WEIGHT) + oppRate * SS_OPP_RATE_WEIGHT) * expectedMin * ssMod;
        // 732: the first piece of the line-breakdown bar (pace x minutes).
        const ssBasePace = (fighterRate * (1 - SS_OPP_RATE_WEIGHT) + oppRate * SS_OPP_RATE_WEIGHT) * ssMod;
        const ssBase = predicted;
        // Style adjustments
        if (fighterDB.style === 'striker') {
            predicted *= 1.08;
            reasons.push('Striker style (+8%)');
        }
        if (opponentDB?.style === 'grappler') {
            predicted *= 0.88;
            reasons.push('vs Grappler (-12%)');
        }
        // Apply learned trend
        if (trend && Number.isFinite(trend.ss_trend) && Math.abs(trend.ss_trend) > 0.5) {
            const step = clamp(trend.ss_trend, -SS_TREND_APPLY_CAP, SS_TREND_APPLY_CAP);
            predicted += step;
            reasons.push(`Trend adj: ${step > 0 ? '+' : ''}${step.toFixed(1)}`
                + (step !== trend.ss_trend ? ` (learned ${trend.ss_trend.toFixed(1)}, capped at ±${SS_TREND_APPLY_CAP})` : ''));
        }
        // Confidence
        const sampleSize = fighterDB.history.filter(f => f.sigStr != null).length;
        const confidence = clamp(40 + sampleSize * 3 + (fighterDB.fpConsistency ?? 50) * 0.15 + (opponentDB ? 10 : 0), 25, 90);
        const line = round1(clamp(predicted, 0.5, 200));
        // "over"/"under" here means: is this matchup projected ABOVE the fighter's own
        // historical per-fight norm? Derive the norm from the rate so a fighter with no
        // usable avgSigStr still gets a sane comparison instead of a divide-by-zero.
        const ownNorm = (fighterDB.avgSigStr != null && fighterDB.avgSigStr > 0)
            ? fighterDB.avgSigStr
            : fighterRate * (avgHistMin > 0 ? avgHistMin : expectedMin);
        const lean = predicted > ownNorm ? 'over' : 'under';
        return {
            line, lean, confidence: Math.round(confidence), reasons,
            steps: stepsOf([`Pace ${ssBasePace.toFixed(2)}/min × ${expectedMin.toFixed(1)} min`, ssBase], ['Style & form', line]),
        };
    }
    // ── TD Prediction ───────────────────────────────────────────────────
    /**
     * MODEL v42 — round-1 significant strikes.
     *
     * R1 is structurally EASIER than full-fight SS and deliberately does not reuse
     * predictSS's machinery: round one is a fixed five minutes, so there is no duration
     * multiplier to get wrong — the whole v12 "rate × expected minutes" apparatus, and
     * the v14/v15 corrections that had to be bolted onto it, simply do not apply. The
     * only duration term is early-finish risk INSIDE round one.
     *
     * Constants are fitted, not chosen. Walk-forward over 3,104 samples from 478 cached
     * fighters (baseline rebuilt from PRIOR fights only, compared to that fight's actual
     * R1 SS) shows the same regression to the mean the full-fight rate has:
     *     prior  0-8   n=111  mean err -8.25   <- LOW priors UNDER-predicted
     *     prior  8-13  n=631  mean err -2.61
     *     prior 13-18  n=986  mean err -0.55
     *     prior 18-24  n=950  mean err +1.28
     *     prior 24+    n=426  mean err +8.87   <- HIGH priors OVER-predicted
     * A 17-point tilt across the range. Empirical-Bayes shrinkage toward the measured
     * league mean flattens every bucket to within ±1.02 and takes MAE 9.47 -> 9.01. As
     * with v15 the MAE gain is small; removing the systematic tilt is the point, because
     * the tilt sits exactly where an OVER would be bet.
     */
    static predictSSR1(fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass, marketExpectedMin) {
        const reasons = [];
        const r1Of = (h) => {
            const v = Number(h?.sigStrR1);
            return Number.isFinite(v) && v >= 0 ? v : null;
        };
        const own = (fighterDB.history || []).map(r1Of).filter((v) => v != null);
        const priorN = own.length;
        const rawPrior = priorN ? own.reduce((s, v) => s + v, 0) / priorN : R1_SS_LEAGUE_MEAN;
        // Empirical Bayes in "phantom fights at the league mean" — shrinks proportionally,
        // cannot overshoot, and handles sample size natively: a debut is pulled all the way
        // to the mean, a twelve-fight veteran barely moves.
        let predicted = (rawPrior * priorN + R1_SS_LEAGUE_MEAN * R1_SS_SHRINK_K) / (priorN + R1_SS_SHRINK_K);
        const r1Base = predicted; // 732
        if (priorN) {
            reasons.push(`R1 SS prior ${rawPrior.toFixed(1)} over ${priorN} fight${priorN === 1 ? '' : 's'} → ${predicted.toFixed(1)} (shrunk toward league ${R1_SS_LEAGUE_MEAN}, K=${R1_SS_SHRINK_K})`);
        }
        else {
            reasons.push(`No R1 history — league mean ${R1_SS_LEAGUE_MEAN}`);
        }
        // What the opponent ALLOWS in round one. Same 50/50 blend the full-fight SS lean
        // uses, and only when there is enough of it to mean anything.
        const oppAllowed = (opponentDB?.oppHistory || []).map(r1Of).filter((v) => v != null);
        if (oppAllowed.length >= 3) {
            const oppAvg = oppAllowed.reduce((s, v) => s + v, 0) / oppAllowed.length;
            const before = predicted;
            predicted = 0.5 * predicted + 0.5 * oppAvg;
            reasons.push(`Opponent allows ${oppAvg.toFixed(1)} R1 SS over ${oppAllowed.length} fights → ${before.toFixed(1)}→${predicted.toFixed(1)}`);
        }
        // Early-finish risk, the ONLY duration term round one has. A fight the market
        // prices to end inside five minutes cannot bank a full round of striking; one
        // priced for fifteen banks the whole round either way, so this is one-sided.
        if (marketExpectedMin != null && Number.isFinite(marketExpectedMin) && marketExpectedMin > 0 && marketExpectedMin < 5) {
            const scale = clamp(marketExpectedMin / 5, 0.45, 1);
            const before = predicted;
            predicted *= scale;
            reasons.push(`Market prices ~${marketExpectedMin.toFixed(1)}m total — round one may not finish (×${scale.toFixed(2)}) → ${before.toFixed(1)}→${predicted.toFixed(1)}`);
        }
        // Per-class pace modifier is shared with full-fight SS on purpose: a division that
        // strikes at a high rate does so in round one too, and a separate R1 modifier would
        // be fitted on a fifth of the samples for the same underlying effect.
        const paceMod = getMod(weights.ss_pace_modifier, weightClass);
        if (paceMod !== 1) {
            predicted *= paceMod;
            reasons.push(`${weightClass ?? 'default'} pace ×${paceMod.toFixed(2)}`);
        }
        if (trend && Number.isFinite(trend.ss_trend) && trend.ss_trend !== 0) {
            // Full-fight trend, scaled to a round. Median R1 is ~0.57 of full-fight SS
            // (451 paired fighter-events), so a full-fight trend applied whole would be
            // nearly double-counted here.
            const step = clamp(trend.ss_trend * R1_SS_TREND_SHARE, -6, 6);
            predicted += step;
            reasons.push(`Fighter trend ${step >= 0 ? '+' : ''}${step.toFixed(1)} (SS trend × ${R1_SS_TREND_SHARE})`);
        }
        const line = round1(clamp(predicted, 1, 55));
        const conf = clamp(
        // Sample size drives it; R1 output is noisier than a full fight, so the ceiling
        // is lower than the full-fight SS cap by design.
        38 + Math.min(priorN, 10) * 3.2 + (oppAllowed.length >= 3 ? 6 : 0), 35, 82);
        const lean = predicted > rawPrior ? 'over' : 'under';
        return {
            line, lean, confidence: Math.round(conf), reasons, sampleSize: priorN,
            steps: stepsOf([priorN ? `R1 average ${rawPrior.toFixed(1)}, regressed` : 'League R1 average', r1Base], ['Opponent, pace & form', line]),
        };
    }
    static predictTD(fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass) {
        const reasons = [];
        // Fighter's TD per fight from history
        const tdPerFight = fighterDB.avgTDperFight ?? 0;
        reasons.push(`Avg TD/fight: ${tdPerFight.toFixed(1)}`);
        // Opponent TD defense rate (0-1)
        const oppTdDef = opponentDB ? (opponentDB.tdDef ?? 50) / 100 : 0.5;
        if (opponentDB)
            reasons.push(`Opp TD Def: ${(oppTdDef * 100).toFixed(0)}%`);
        // Expected-duration scaling — same logic as predictSS. TDs are time-distributed,
        // so a finish-prone matchup truncates the TD count.
        const { expectedMin, avgHistMin } = this.estimateExpectedMinutes(fighterDB, opponentDB, scheduledRounds);
        const durationModifier = avgHistMin > 0 ? expectedMin / avgHistMin : (scheduledRounds / 3);
        if (scheduledRounds === 5)
            reasons.push('5-round fight');
        // Core formula: attempts * success rate adjusted for opponent — per-class TD modifier
        const tdMod = getMod(weights.td_attempt_modifier, weightClass);
        // 734 (Predictor Constant Lab): the opponent's TD defence takes 70% of the
        // attempts off, not 50%, and the grappler (+15%) / vs-striker (+5%) boosts are
        // gone. Replayed on 9 cards (138 posted TD lines, each card held out), the
        // average miss after book calibration fell 0.40 -> 0.33 and was lower on 6 of
        // 8 cards; the boosts double-counted what tdPerFight already carries.
        const TD_DEF_FACTOR = 0.7;
        let predicted = tdPerFight * (1 - oppTdDef * TD_DEF_FACTOR) * durationModifier * tdMod;
        const tdBase = predicted; // 732
        // Apply learned trend
        if (trend && Math.abs(trend.td_trend) > 0.1) {
            predicted += trend.td_trend;
            reasons.push(`Trend adj: ${trend.td_trend > 0 ? '+' : ''}${trend.td_trend.toFixed(1)}`);
        }
        // Confidence — TD is harder to predict, lower base
        const sampleSize = fighterDB.history.filter(f => f.td != null).length;
        const confidence = clamp(30 + sampleSize * 3 + (opponentDB ? 10 : 0) + (tdPerFight > 1 ? 10 : 0), 20, 85);
        const line = round1(clamp(predicted, 0.5, 20));
        const lean = predicted > tdPerFight ? 'over' : 'under';
        const tdSteps = stepsOf([`${tdPerFight.toFixed(2)} TD/fight vs ${Math.round(oppTdDef * 100)}% TDD × length`, tdBase], ['Form', line]);
        return { line, lean, confidence: Math.round(confidence), reasons, steps: tdSteps };
    }
    // ── Calculate Betr FP for a single historical fight ──────────────────
    static calcBetrFP(f) {
        if (f.sigStr == null && f.totStr == null && f.kd == null && f.td == null && f.ctrlSecs == null)
            return null;
        const nonSig = Math.max(0, (f.totStr || 0) - (f.sigStr || 0));
        const won = f.result === 'win';
        let fp = (f.sigStr || 0) * FANTASY_SCORING.sigStrike
            + nonSig * FANTASY_SCORING.nonSigStrike
            + (f.ctrlSecs || 0) * FANTASY_SCORING.controlTimePerSec
            + (f.kd || 0) * FANTASY_SCORING.knockdown
            + (f.td || 0) * FANTASY_SCORING.takedown
            + (f.rev || 0) * FANTASY_SCORING.reversal;
        // Win bonus
        if (won) {
            const isDec = /DEC/i.test(f.method || '');
            if (isDec) {
                fp += FANTASY_SCORING.winBonus.decision;
            }
            else {
                const r = f.round || 3;
                if (r === 1)
                    fp += FANTASY_SCORING.winBonus.round1;
                else if (r === 2)
                    fp += FANTASY_SCORING.winBonus.round2;
                else if (r === 3)
                    fp += FANTASY_SCORING.winBonus.round3;
                else
                    fp += FANTASY_SCORING.winBonus.round4Plus;
                // Quick win bonus: R1 finish ≤60s
                if (r === 1 && (f.timeSecs || 9999) <= 60)
                    fp += FANTASY_SCORING.quickWinBonus;
            }
        }
        return fp;
    }
    // ── Fantasy Prediction (Betr Scoring) ───────────────────────────────
    //
    // Strategy: Calculate what each historical fight scored under Betr rules,
    // use recency-weighted average as baseline, then adjust for opponent
    // matchup (defensive stats, finish susceptibility) and scheduled rounds.
    static predictFantasy(fighterDB, opponentDB, scheduledRounds, weights, trend, ssLine, tdLine, weightClass, bookPriorFP) {
        const reasons = [];
        // ── Step 1: Compute per-fight Betr scores from raw history ──────
        const fightScores = [];
        const history = fighterDB.history;
        for (let i = 0; i < history.length; i++) {
            const f = history[i];
            const betrFP = this.calcBetrFP(f);
            if (betrFP == null)
                continue;
            fightScores.push({
                fp: betrFP,
                isRecent: i < 3, // first 3 in history = most recent fights
                rounds: f.round || 3,
                won: f.result === 'win',
                isFinish: /KO|TKO|SUB/i.test(f.method || ''),
                round: f.round || 3,
            });
        }
        // ── Step 2: Recency-weighted average ────────────────────────────
        // Weights: most recent fight = 1.0, then 0.85, 0.72, 0.61, 0.52, etc.
        let baseline;
        let usedComponentEstimate = false;
        if (fightScores.length > 0) {
            let weightSum = 0;
            let fpSum = 0;
            for (let i = 0; i < fightScores.length; i++) {
                const w = Math.pow(0.85, i); // exponential decay
                fpSum += fightScores[i].fp * w;
                weightSum += w;
            }
            baseline = fpSum / weightSum;
            const plainAvg = fightScores.reduce((s, f) => s + f.fp, 0) / fightScores.length;
            reasons.push(`Betr avg: ${plainAvg.toFixed(1)} (${fightScores.length} fights)`);
            if (Math.abs(baseline - plainAvg) > 1) {
                reasons.push(`Recency-weighted: ${baseline.toFixed(1)}`);
            }
        }
        else if (fighterDB.avgFP_betr != null && fighterDB.avgFP_betr > 0) {
            baseline = fighterDB.avgFP_betr;
            reasons.push(`Betr platform avg: ${baseline.toFixed(1)}`);
        }
        else if (fighterDB.avgFP != null && fighterDB.avgFP > 0) {
            baseline = fighterDB.avgFP;
            reasons.push(`Career avg fallback: ${baseline.toFixed(1)}`);
        }
        else {
            // No history at all — build from predicted components as last resort
            baseline = ssLine * FANTASY_SCORING.sigStrike
                + ssLine * 0.3 * FANTASY_SCORING.nonSigStrike
                + tdLine * FANTASY_SCORING.takedown
                + FANTASY_SCORING.winBonus.decision * 0.5;
            usedComponentEstimate = true;
            reasons.push('No history — component estimate');
        }
        // ── Step 2b: Shrink toward the league mean (MODEL v27) ───────────
        // A recency-weighted average of past Betr scores badly over-states how much
        // of a fighter's level repeats. FP is dominated by win bonuses, which are
        // lumpy and largely non-repeatable: three straight R1 finishes build a ~130
        // baseline out of points that mostly will not recur. The walk-forward test
        // measures the surviving signal at 0.267 of the deviation from league mean.
        //
        // Paired with the fp_global_modifier renormalisation in getWeights(). They
        // ship together and must stay together: that modifier had been absorbing this
        // same bias as a flat per-class damp (every class under 1.0 after 18 cycles,
        // womenFlyweight pinned near the 0.75 floor). A flat multiplier is the wrong
        // instrument for a level-dependent bias — it drags the low end further down
        // when the data says it should come UP — and applying shrinkage on top of the
        // damp, without the renorm, would double-correct.
        // v28: applies to EVERY baseline, not just the fightScores branch. The
        // avgFP_betr / avgFP fallbacks are career averages too and regress the same way;
        // they were skipping the correction purely because of how the branch was written.
        // The component-estimate branch retains less, per FP_NO_HISTORY_RETENTION.
        {
            const retention = usedComponentEstimate ? FP_NO_HISTORY_RETENTION : FP_SHRINK_RETENTION;
            const shrunk = FP_LEAGUE_MEAN + retention * (baseline - FP_LEAGUE_MEAN);
            if (Math.abs(shrunk - baseline) > 1) {
                reasons.push(`Regression to mean: ${baseline.toFixed(1)}→${shrunk.toFixed(1)} (keeps ${(retention * 100).toFixed(0)}% of the gap to league ${FP_LEAGUE_MEAN}${usedComponentEstimate ? ', no history' : ''})`);
            }
            baseline = shrunk;
        }
        // ── Step 3: duration — REMOVED in MODEL v29 ──────────────────────
        // This scaled the counting-stat portion by expectedMin/avgHistMin, holding the
        // win-bonus portion flat. Walk-forward over 1,329 fights says the ratio carries
        // no usable information about FP, and that applying it actively hurts:
        //
        //   model                  MAE     bias
        //   no duration           35.77   -1.87   <- best of seven
        //   sqrt(ratio)           36.60   -1.13
        //   damped 0.5            36.68   -2.94
        //   capped 1.5            37.45   -0.82
        //   FULL RATIO (was live) 38.83   -4.01   <- worst of seven
        //
        //   ratio      n   meanActual  bias_none  bias_full
        //   0-0.8    468      68.8       -1.5      +17.8
        //   0.8-1.2  249      69.9       -1.0       -2.6
        //   1.2-1.6  318      66.8       -3.5      -15.7
        //   1.6-2.2  180      70.8       -1.8      -24.6
        //   2.2+     114      72.9       -0.9      -31.6
        //
        // bias_none is flat across every bucket, and meanActual barely moves with the
        // ratio (68.8 / 69.9 / 66.8 / 70.8 / 72.9) — duration simply does not predict
        // the LEVEL of a fantasy score. bias_full is wrong at both ends, so the step was
        // not mis-tuned, it was injecting noise. Tuning variants were measured and all
        // lost to removal; none is kept.
        //
        // The mechanism is one this project already knew: FP is FINISH-weighted. A longer
        // fight means more strikes but a less likely finish bonus; a shorter fight means
        // fewer strikes but a likelier one, and the two offset. Applying SS-style
        // duration coupling to FP is exactly what the finish-weighted note warns against.
        //
        // estimateExpectedMinutes is still called — predictSS and predictTD both use it,
        // and pFinish is reported below because it is genuinely informative about SHAPE
        // even though it does not move the level.
        const { pFinish, avgFinishMin } = this.estimateExpectedMinutes(fighterDB, opponentDB, scheduledRounds);
        if (pFinish > 0.6) {
            reasons.push(`High P(finish) ${(pFinish * 100).toFixed(0)}% (E[finish] ${avgFinishMin.toFixed(1)}min)`);
        }
        // ── Step 4: Opponent matchup adjustments ────────────────────────
        let oppMultiplier = 1.0;
        const oppReasons = [];
        if (opponentDB) {
            // 4a. Striking absorption — opponent's SAPM vs league average (~3.5)
            //     High SAPM = opponent gets hit a lot = more striking FP for our fighter
            const oppSAPM = opponentDB.sapm ?? 3.5;
            const sapmDelta = (oppSAPM - 3.5) / 3.5; // e.g. SAPM=5 → +43%, SAPM=2 → -43%
            const strikingAdj = 1 + sapmDelta * 0.15; // dampen: ±6% per unit
            if (Math.abs(sapmDelta) > 0.1) {
                oppReasons.push(`Opp absorbs ${oppSAPM.toFixed(1)} S/min (${sapmDelta > 0 ? '+' : ''}${(sapmDelta * 15).toFixed(0)}%)`);
            }
            // 4b. Opponent striking defense — high strDef = harder to land
            const oppStrDef = opponentDB.strDef ?? 55;
            const strDefDelta = (55 - oppStrDef) / 100; // Below 55% = easier target
            const strDefAdj = 1 + strDefDelta * 0.20;
            if (Math.abs(strDefDelta) > 0.05) {
                oppReasons.push(`Opp str def ${oppStrDef}%`);
            }
            // 4c. Opponent TD defense — affects grappling scoring
            const oppTdDef = opponentDB.tdDef ?? 55;
            const tdDefDelta = (55 - oppTdDef) / 100;
            // Only applies to the grappling portion — estimate ~20% of FP from grappling
            const tdAdj = 1 + tdDefDelta * 0.08;
            if (Math.abs(tdDefDelta) > 0.05) {
                oppReasons.push(`Opp TD def ${oppTdDef}%`);
            }
            // 4d. Opponent finish susceptibility — affects win bonus expectation
            //     Look at opponent's loss history for KO/TKO/SUB losses
            const oppLosses = opponentDB.history.filter(f => f.result === 'loss');
            const oppFinishLosses = oppLosses.filter(f => /KO|TKO|SUB/i.test(f.method || ''));
            const oppFinishLossRate = oppLosses.length >= 2 ? oppFinishLosses.length / oppLosses.length : 0.45;
            // Compare to fighter's own finish rate
            const fighterFinishRate = fighterDB.finishRate ?? 0.45;
            // If fighter finishes often AND opponent gets finished often → boost win bonus
            const finishSynergyDelta = ((fighterFinishRate - 0.45) + (oppFinishLossRate - 0.45)) / 2;
            const finishAdj = 1 + finishSynergyDelta * 0.12;
            if (Math.abs(finishSynergyDelta) > 0.05) {
                oppReasons.push(`Finish synergy: ${fighterFinishRate > 0.5 ? 'finisher' : 'grinder'} vs ${oppFinishLossRate > 0.5 ? 'vulnerable' : 'durable'}`);
            }
            oppMultiplier = strikingAdj * strDefAdj * tdAdj * finishAdj;
            oppMultiplier = clamp(oppMultiplier, 0.78, 1.25); // cap total adjustment ±22%
        }
        let predicted = baseline * oppMultiplier;
        if (opponentDB && Math.abs(oppMultiplier - 1) > 0.01) {
            reasons.push(`Opp adj: ×${oppMultiplier.toFixed(2)} (${oppReasons.join('; ')})`);
        }
        // ── Step 5: Style matchup modifiers ─────────────────────────────
        if (fighterDB.style === 'grappler' && opponentDB?.style === 'grappler') {
            // Grappler vs grappler often neutralizes grappling → less ctrl time
            predicted *= 0.94;
            reasons.push('Grappler vs grappler (-6%)');
        }
        if (fighterDB.style === 'striker' && opponentDB?.style === 'striker') {
            // Striker vs striker = more action, more KD potential
            predicted *= 1.04;
            reasons.push('Striker vs striker (+4%)');
        }
        // ── Step 6: Apply learned trend ─────────────────────────────────
        if (trend && Math.abs(trend.fp_trend) > 1) {
            predicted += trend.fp_trend;
            reasons.push(`Trend: ${trend.fp_trend > 0 ? '+' : ''}${trend.fp_trend.toFixed(1)}`);
        }
        // ── Step 6b: Apply learned FP calibration modifier (per weight class) ───
        // This is the knob `runLearningCycle` turns to correct FP bias — per class so
        // heavyweight over-prediction doesn't drag flyweight calibration down.
        const fpMod = getMod(weights.fp_global_modifier, weightClass);
        if (Math.abs(fpMod - 1) > 0.005) {
            predicted *= fpMod;
            reasons.push(`FP cal (${weightClass ?? 'default'}): ×${fpMod.toFixed(3)}`);
        }
        // ── Step 6c: Blend bookmaker prior (median past Betr FP lines) ───
        // Bookmakers see signals the model doesn't (camp news, weight-cut chatter,
        // late action). When we have ≥5 recent (≤24mo) Betr FP lines for this
        // fighter, blend the median in as a 30% regularizer. This dampens wild
        // model predictions and brings projections closer to market consensus
        // when the fighter has a reasonable bookmaker history.
        if (bookPriorFP && bookPriorFP.sampleCount >= 5) {
            // Blend weight scales with sample size (5 → 0.20, 10 → 0.30, 20+ → 0.35).
            const blendW = clamp(0.10 + bookPriorFP.sampleCount * 0.02, 0.20, 0.35);
            const oldPredicted = predicted;
            predicted = (1 - blendW) * predicted + blendW * bookPriorFP.median;
            if (Math.abs(oldPredicted - predicted) > 1) {
                reasons.push(`Book prior: ${bookPriorFP.median.toFixed(1)} (n=${bookPriorFP.sampleCount}, w=${blendW.toFixed(2)}) → ${oldPredicted.toFixed(1)}→${predicted.toFixed(1)}`);
            }
        }
        // ── Step 7: Floor/ceiling sanity from history ────────────────────
        if (fighterDB.fpFloor != null && fighterDB.fpCeiling != null && fightScores.length >= 3) {
            // Don't predict outside reasonable range unless opponent adjustments push it
            const historicFloor = fighterDB.fpFloor * 0.85;
            const historicCeiling = fighterDB.fpCeiling * 1.1;
            if (predicted < historicFloor || predicted > historicCeiling) {
                const clamped = clamp(predicted, historicFloor, historicCeiling);
                reasons.push(`Clamped to historic range: ${historicFloor.toFixed(0)}-${historicCeiling.toFixed(0)}`);
                predicted = clamped;
            }
        }
        // ── Confidence ──────────────────────────────────────────────────
        const sampleSize = fightScores.length;
        const consistencyBonus = (fighterDB.fpConsistency ?? 50) * 0.25;
        const oppBonus = opponentDB ? 10 : 0;
        const recentBonus = sampleSize >= 3 ? 5 : 0;
        const confidence = clamp(30 + sampleSize * 4 + consistencyBonus + oppBonus + recentBonus, 20, FP_CONFIDENCE_CEILING);
        const historicalAvg = fighterDB.avgFP_betr ?? fighterDB.avgFP ?? predicted;
        const line = round1(clamp(predicted, 5, 250));
        const lean = predicted > historicalAvg ? 'over' : 'under';
        return { line, lean, confidence: Math.round(confidence), reasons, sampleSize: fightScores.length };
    }
    // ── Predict All Stats for a Fighter ─────────────────────────────────
    static predictFighter(fighter, opponent, fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass, bookPriorFP, marketFtMin, marketExpectedMin, marketMinSource) {
        const ss = this.predictSS(fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass, marketFtMin, marketExpectedMin, marketMinSource);
        const td = this.predictTD(fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass);
        const fantasy = this.predictFantasy(fighterDB, opponentDB, scheduledRounds, weights, trend, ss.line, td.line, weightClass, bookPriorFP);
        const ss_r1 = this.predictSSR1(fighterDB, opponentDB, scheduledRounds, weights, trend, weightClass, marketExpectedMin);
        // 732: every stat starts its breakdown here (FP as one "Model" piece).
        const seed = (sp) => (sp.steps?.length ? sp : { ...sp, steps: stepsOf(['Model', sp.line]) });
        return { fighter, opponent, scheduledRounds, modelVersion: MODEL_VERSION, weightClass: weightClass ?? undefined, ss: seed(ss), td: seed(td), fantasy: seed(fantasy), ss_r1: ss_r1 ? seed(ss_r1) : ss_r1 };
    }
    /** 732 · add a named stage to a stat's line breakdown (skipped when it moved the line < 0.05). */
    static stamp(sp, k) {
        if (!sp || !Number.isFinite(sp.line))
            return sp;
        const st = sp.steps ?? [];
        const last = st[st.length - 1];
        if (last && Math.abs(last.v - sp.line) < 0.05)
            return sp;
        return { ...sp, steps: [...st, { k, v: Math.round(sp.line * 100) / 100 }] };
    }
    /** 732 · stamp all four stats of a prediction. */
    static stampAll(p, k) {
        return { ...p, ss: this.stamp(p.ss, k), td: this.stamp(p.td, k), fantasy: this.stamp(p.fantasy, k), ss_r1: this.stamp(p.ss_r1, k) };
    }
    // ── Learning Cycle ──────────────────────────────────────────────────
    /**
     * Median OPENING line across books for one fighter+prop, with the closing line as
     * fallback. This is the quantity the predictor is actually trying to forecast: the
     * number a book will POST, not the number the fighter will produce.
     *
     * Opening rather than closing on purpose — the predictor runs before books post, so
     * the opener is the like-for-like target. The close is a different (later, sharper)
     * question and only stands in when no opener was archived.
     */
    static marketLineFor(archiveRecords, fighter, propTypes) {
        const fkey = normName(fighter);
        const rows = archiveRecords.filter(r => normName(r.fighter) === fkey && propTypes.includes(String(r.propType)));
        if (!rows.length)
            return null;
        const med = (xs) => {
            const s = [...xs].sort((a, b) => a - b);
            return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
        };
        const opens = rows.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
        if (opens.length)
            return { line: med(opens), kind: 'open', books: opens.length };
        const closes = rows.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
        if (closes.length)
            return { line: med(closes), kind: 'close', books: closes.length };
        return null;
    }
    /**
     * SUGGESTION 6 — score stored predictions against the number books ACTUALLY POSTED.
     *
     * The learning panel has always reported error against the fighter's realised stat,
     * which is a different and much noisier question: measured over 149 settled SS props,
     * the posted line sat 0.29 from the eventual result on average but with a mean
     * absolute error of 25.90. Predicting the outcome therefore carries ~26 points of
     * irreducible noise that books are not even attempting to price. This scores the
     * thing the predictor is for.
     *
     * Read-only and archive-driven: it needs no live card and no posted lines for the
     * upcoming event — every past event with archived open lines is a labelled row.
     * `vsResult` is reported alongside so the two targets can be compared directly.
     */
    static backtestVsPostedLines(predictionEvents, archiveRecords) {
        const PROPS = [
            { stat: 'ss', label: 'SS', types: ['SS'] },
            { stat: 'td', label: 'TD', types: ['TD'] },
            { stat: 'fp', label: 'FP', types: ['Fantasy', 'FP', 'Fantasy_PP'] },
            // MODEL v42 — 543 archived rows, every one carrying an openLine, on a clean
            // .50 grid at DK / PrizePicks / Underdog.
            { stat: 'ss_r1', label: 'R1 SS', types: ['SS_R1'] },
        ];
        const mkCell = () => ({ n: 0, absSum: 0, sgnSum: 0, mae: 0, bias: 0 });
        const seal = (c) => {
            c.mae = c.n ? c.absSum / c.n : NaN;
            c.bias = c.n ? c.sgnSum / c.n : NaN;
            return c;
        };
        const byStat = {};
        const vsResult = {};
        const byBook = {};
        for (const p of PROPS) {
            byStat[p.label] = mkCell();
            vsResult[p.label] = mkCell();
        }
        // PERF (2026-09-17): this scored every prediction event by re-normalising
        // the EVENT string of all ~40k archive rows (a regex chain per row), then
        // every prediction × prop by re-normalising the FIGHTER of every row on that
        // event — ~1.7 million normName calls, ~500ms of the ARCHIVE skeleton.
        // Normalise each row's event and fighter ONCE (memoised on the raw string,
        // there are only a few hundred distinct values), keep archive order, and
        // group an event's rows by fighter once so the inner loop is a Map lookup.
        // Same predicates, same row order, same numbers.
        const normMemo = new Map();
        const norm = (raw) => {
            let v = normMemo.get(raw);
            if (v === undefined) {
                v = normName(raw);
                normMemo.set(raw, v);
            }
            return v;
        };
        const N = archiveRecords.length;
        const evNorm = new Array(N);
        const fNorm = new Array(N);
        for (let i = 0; i < N; i++) {
            const r = archiveRecords[i];
            evNorm[i] = norm(String(r.event || ''));
            fNorm[i] = norm(String(r.fighter ?? ''));
        }
        let events = 0;
        for (const ev of predictionEvents) {
            // Only events whose props have actually been archived can be scored.
            const evKey = norm(ev.event).slice(0, 20);
            const byFighter = new Map();
            for (let i = 0; i < N; i++) {
                if (!evNorm[i].includes(evKey))
                    continue;
                const arr = byFighter.get(fNorm[i]);
                if (arr)
                    arr.push(archiveRecords[i]);
                else
                    byFighter.set(fNorm[i], [archiveRecords[i]]);
            }
            if (!byFighter.size)
                continue;
            events++;
            for (const pred of ev.predictions) {
                const fRows = byFighter.get(norm(pred.fighter));
                if (!fRows)
                    continue;
                for (const p of PROPS) {
                    const predicted = p.stat === 'ss' ? pred.ss.line
                        : p.stat === 'td' ? pred.td.line
                            : p.stat === 'ss_r1' ? (pred.ss_r1 ? pred.ss_r1.line : NaN)
                                : pred.fantasy.line;
                    if (!Number.isFinite(predicted))
                        continue;
                    const rows = fRows.filter(r => p.types.includes(String(r.propType)));
                    if (!rows.length)
                        continue;
                    const mkt = this.marketLineFor(rows, pred.fighter, p.types);
                    if (mkt) {
                        const d = predicted - mkt.line;
                        const c = byStat[p.label];
                        c.n++;
                        c.absSum += Math.abs(d);
                        c.sgnSum += d;
                        // Per BOOK: books disagree systematically, so one blended number cannot
                        // match all four and the per-book split is what says which it is closest to.
                        for (const r of rows) {
                            const book = String(r.platform || '').toLowerCase();
                            const bl = Number.isFinite(Number(r.openLine)) ? Number(r.openLine) : Number(r.line);
                            if (!book || !Number.isFinite(bl) || bl <= 0)
                                continue;
                            byBook[book] = byBook[book] || {};
                            byBook[book][p.label] = byBook[book][p.label] || mkCell();
                            const bc = byBook[book][p.label];
                            const bd = predicted - bl;
                            bc.n++;
                            bc.absSum += Math.abs(bd);
                            bc.sgnSum += bd;
                        }
                    }
                    // Contrast: the metric the panel reports today.
                    const res = rows.map(r => Number(r.result)).find(v => Number.isFinite(v));
                    if (res != null && Number.isFinite(res)) {
                        const d = predicted - res;
                        const c = vsResult[p.label];
                        c.n++;
                        c.absSum += Math.abs(d);
                        c.sgnSum += d;
                    }
                }
            }
        }
        for (const k of Object.keys(byStat)) {
            seal(byStat[k]);
            seal(vsResult[k]);
        }
        for (const b of Object.keys(byBook))
            for (const k of Object.keys(byBook[b]))
                seal(byBook[b][k]);
        return { events, byStat, byBook, vsResult };
    }
    /**
     * SUGGESTIONS 3 + 5 — where books actually put their numbers.
     *
     * Two separate facts, measured from the archive rather than assumed, because both
     * turned out to be things I would have got wrong by eye:
     *
     *  GRID (5). Every book posts SS, TD and R1 SS on a .50 grid — but FANTASY is
     *  book-specific: Betr and Pick6 use .50, Underdog uses .99 (366/366 rows) and
     *  PrizePicks uses .55 (100%). A prediction of 63.7 is not postable anywhere; the
     *  same number rounds to 63.5, 63.99 or 63.55 depending on who is pricing it.
     *
     *  OFFSET (3). Books disagree with the model by a CONSTANT per stat, which is the
     *  correctable half of the error — MAE spread is not. Measured over 10 events:
     *  FP ran 7.8 BELOW the books, SS 4.1 ABOVE, TD flat.
     *
     * Both are recomputed from the archive on every call rather than frozen as
     * constants. That matters: MODEL v40 now trains against the line too, so the true
     * bias shrinks event over event and this layer must shrink with it or it would
     * over-correct. A stored constant would fight the learner.
     *
     * PrizePicks Fantasy is deliberately NOT special-cased. Its +19.2 offset is a
     * different scoring basis (`Fantasy_PP`), and a per-book offset absorbs that on its
     * own — the same reason v33 excludes PP from FP best-line comparisons.
     */
    static bookCalibration(predictionEvents, archiveRecords) {
        const MIN_GRID_N = 20; // below this a modal fraction is noise, not a convention
        const MIN_OFFSET_N = 15; // below this an offset is one bad event, not a bias
        // ── grids ────────────────────────────────────────────────────────────────
        const fracCount = new Map();
        for (const r of archiveRecords) {
            const book = String(r.platform || '').toLowerCase();
            const prop = String(r.propType || '');
            if (!book || !prop)
                continue;
            for (const v of [r.openLine, r.line]) {
                const n = Number(v);
                if (!Number.isFinite(n) || n <= 0)
                    continue;
                const frac = Math.round((n - Math.floor(n)) * 100) / 100;
                const k = `${book}|${prop}`;
                if (!fracCount.has(k))
                    fracCount.set(k, new Map());
                const m = fracCount.get(k);
                m.set(frac, (m.get(frac) || 0) + 1);
            }
        }
        const grids = {};
        for (const [k, m] of fracCount) {
            const total = [...m.values()].reduce((s, v) => s + v, 0);
            if (total < MIN_GRID_N)
                continue;
            const [frac, n] = [...m.entries()].sort((a, b) => b[1] - a[1])[0];
            // Only treat it as a convention when the book is overwhelmingly consistent.
            // FightTime is genuinely mixed (.50/.75/.25/.99) and must NOT be snapped.
            if (n / total < 0.8)
                continue;
            const [book, prop] = k.split('|');
            grids[book] = grids[book] || {};
            grids[book][prop] = frac;
        }
        // ── offsets ──────────────────────────────────────────────────────────────
        const bt = this.backtestVsPostedLines(predictionEvents, archiveRecords);
        const offsets = {};
        for (const [book, byStat] of Object.entries(bt.byBook)) {
            for (const [stat, cell] of Object.entries(byStat)) {
                if (!cell || cell.n < MIN_OFFSET_N || !Number.isFinite(cell.bias))
                    continue;
                offsets[book] = offsets[book] || {};
                offsets[book][stat] = cell.bias;
            }
        }
        const global = {};
        for (const [stat, cell] of Object.entries(bt.byStat)) {
            if (cell && cell.n >= MIN_OFFSET_N && Number.isFinite(cell.bias))
                global[stat] = cell.bias;
        }
        return { grids, offsets, global, events: bt.events };
    }
    /** Snap to the nearest postable value on `frac`'s grid (63.7 -> 63.5 / 63.99 / 63.55). */
    static snapToGrid(value, frac) {
        if (!Number.isFinite(value))
            return value;
        return Math.round(value - frac) + frac;
    }
    /**
     * The line THIS book is expected to post. Applies that book's measured offset when
     * there is enough of it, else the all-book offset, then snaps to that book's grid.
     */
    static expectedLineAtBook(predicted, statLabel, propType, book, cal) {
        if (!Number.isFinite(predicted))
            return null;
        const b = book.toLowerCase();
        const off = cal.offsets[b]?.[statLabel] ?? cal.global[statLabel] ?? 0;
        // bias is (predicted - posted), so the posted number is predicted MINUS the bias.
        const corrected = predicted - off;
        const frac = cal.grids[b]?.[propType];
        return frac == null ? round1(corrected) : this.snapToGrid(corrected, frac);
    }
    /**
     * Calibrate a whole prediction toward what books will post: de-bias on the
     * shared-scoring consensus, then snap to the .5 grid that SS/TD use and that every
     * book except Underdog/PrizePicks uses for FP.
     *
     * The headline number stays one number — per-book variants come from
     * expectedLineAtBook — so this uses the ALL-BOOK offset rather than any single
     * book's, and PrizePicks' scoring-basis gap cannot drag the headline with it.
     */
    static calibrateToBooks(pred, cal) {
        const apply = (sp, statLabel) => {
            if (!sp || !Number.isFinite(sp.line))
                return sp;
            const off = cal.global[statLabel] ?? 0;
            if (!off && !Number.isFinite(off))
                return sp;
            const before = sp.line;
            const snapped = this.snapToGrid(before - off, 0.5);
            if (snapped === before)
                return sp;
            return {
                ...sp,
                line: snapped,
                reasons: [
                    ...(sp.reasons || []),
                    `Book calibration: ${before.toFixed(1)} → ${snapped.toFixed(1)} (measured ${statLabel} offset ${off >= 0 ? '+' : ''}${off.toFixed(1)} over ${cal.events} events, snapped to the .5 grid books post on)`,
                ],
            };
        };
        return {
            ...pred,
            ss: this.stamp(apply(pred.ss, 'SS'), 'Book calibration'),
            td: this.stamp(apply(pred.td, 'TD'), 'Book calibration'),
            fantasy: this.stamp(apply(pred.fantasy, 'FP'), 'Book calibration'),
            ss_r1: pred.ss_r1 ? this.stamp(apply(pred.ss_r1, 'R1 SS'), 'Book calibration') : undefined,
        };
    }
    /**
     * MODEL v58 — the archive rows that belong to ONE card.
     *
     * Grading used to search the WHOLE archive by fighter name, so `find` returned
     * whichever card came first. Replaying the 20 logged events on the 2026-09-27 backup,
     * 404 of 489 SS actuals were the wrong fight: Ribovics at UFC 330 logged 4 (his Gamrot
     * night) against a real 63 and carried a −21.5 SS trend into his next card.
     *
     * Books name one card several ways ("UFC 330: Makhachev vs. Machado Garry" / "UFC
     * Fight Night: Ian Machado Garry vs Islam Makhachev"), so the name only finds the
     * card's DATE (the most common date among name-matched rows) and the date selects the
     * rows; that also drops a row filed under this card's name for a different night.
     * With no name match, each fighter takes their EARLIEST dated rows inside [from, to].
     */
    static archiveRowsForEvent(archiveRecords, event, from, to) {
        const dayOf = (r) => {
            const t = Date.parse(String(r.date || ''));
            return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
        };
        const key = normName(event).slice(0, 20);
        const counts = new Map();
        if (key) {
            for (const r of archiveRecords) {
                if (!normName(String(r.event || '')).includes(key))
                    continue;
                const d = dayOf(r);
                if (d)
                    counts.set(d, (counts.get(d) ?? 0) + 1);
            }
        }
        let evDay = null;
        let best = 0;
        for (const [d, n] of counts)
            if (n > best) {
                best = n;
                evDay = d;
            }
        if (evDay)
            return archiveRecords.filter(r => dayOf(r) === evDay);
        const lo = new Date(from).toISOString().slice(0, 10);
        const hi = new Date(to).toISOString().slice(0, 10);
        const inWindow = archiveRecords.filter(r => { const d = dayOf(r); return d != null && d >= lo && d <= hi; });
        const firstDay = new Map();
        for (const r of inWindow) {
            const f = normName(String(r.fighter ?? ''));
            const d = dayOf(r);
            const cur = firstDay.get(f);
            if (cur == null || d < cur)
                firstDay.set(f, d);
        }
        return inWindow.filter(r => firstDay.get(normName(String(r.fighter ?? ''))) === dayOf(r));
    }
    /** Grade one fighter's stored prediction against ONE card's archive rows. */
    static gradeFighter(archiveRecords, fighter, predicted) {
        // RLM-as-calibration: when the closing line moved meaningfully from open
        // on a prop, sharp action says the model was off by the RLM amount. Blend
        // the closing line into the truth target as a partial signal:
        //   effectiveActual = 0.7 × actual + 0.3 × closingLine  (only if |rlm| > threshold)
        // Trend EWMA + per-class weight updates use the resulting effectiveDelta.
        const RLM_FP = 5, RLM_SS = 3, RLM_TD = 0.5;
        const getMarketSignal = (name, propType) => {
            const fkey = normName(name);
            const matching = archiveRecords.filter(r => normName(r.fighter) === fkey &&
                r.propType === propType &&
                Number.isFinite(Number(r.openLine)) &&
                Number.isFinite(Number(r.line)));
            if (matching.length === 0)
                return null;
            const closes = matching.map(r => Number(r.line)).sort((a, b) => a - b);
            const drifts = matching.map(r => Number(r.line) - Number(r.openLine)).sort((a, b) => a - b);
            return {
                closingLine: closes[Math.floor(closes.length / 2)],
                rlm: drifts[Math.floor(drifts.length / 2)],
            };
        };
        const blendActual = (raw, market, threshold) => {
            if (!Number.isFinite(raw) || !market || Math.abs(market.rlm) <= threshold)
                return raw;
            return 0.7 * raw + 0.3 * market.closingLine;
        };
        // Find matching settled archive records (rows are one card's since v58)
        const key = normName(fighter);
        const ssActual = archiveRecords.find(r => normName(r.fighter) === key && r.propType === 'SS' && Number.isFinite(Number(r.result)));
        const tdActual = archiveRecords.find(r => normName(r.fighter) === key && r.propType === 'TD' && Number.isFinite(Number(r.result)));
        const fpActual = archiveRecords.find(r => normName(r.fighter) === key && (r.propType === 'Fantasy' || r.propType === 'FP') && Number.isFinite(Number(r.result)));
        const actual = {
            ss: ssActual ? Number(ssActual.result) : NaN,
            td: tdActual ? Number(tdActual.result) : NaN,
            fp: fpActual ? Number(fpActual.result) : NaN,
        };
        const delta = {
            ss: actual.ss - predicted.ss,
            td: actual.td - predicted.td,
            fp: actual.fp - predicted.fp,
        };
        const ssMarket = getMarketSignal(fighter, 'SS');
        const tdMarket = getMarketSignal(fighter, 'TD');
        const fpMarket = getMarketSignal(fighter, 'Fantasy');
        // ── MODEL v40: learn against the POSTED LINE, not the realised stat ────────
        // This predictor forecasts a LINE. It was being trained on `result` — the number
        // the fighter went on to produce — which is a different and far noisier target:
        // over 149 settled SS props the posted line sat 0.29 from the eventual result on
        // average, with a mean absolute error of 25.90. Training on the outcome spends the
        // whole gradient chasing ~26 points of variance no book is trying to price.
        //
        // The tuning notes above already give this away — v13 cites MAE 7.9, which is only
        // reachable against a LINE, never against a result that scatters by 26. The model
        // was tuned on one target and learned on the other; this reconciles them.
        //
        // Fallback chain per stat: median opening line -> median closing line (both from
        // marketLineFor) -> the old RLM-blended result -> the raw result. So a prop with no
        // archived line behaves exactly as it did before rather than dropping out.
        const targetFor = (stat, types, rawActual, mkt, rlmThreshold) => {
            const posted = this.marketLineFor(archiveRecords, fighter, types);
            if (posted)
                return { target: posted.line, kind: posted.kind === 'open' ? 'line-open' : 'line-close' };
            const blended = blendActual(rawActual, mkt, rlmThreshold);
            return { target: blended, kind: blended === rawActual ? 'result' : 'result-rlm' };
        };
        const tSS = targetFor('ss', ['SS'], actual.ss, ssMarket, RLM_SS);
        const tTD = targetFor('td', ['TD'], actual.td, tdMarket, RLM_TD);
        const tFP = targetFor('fp', ['Fantasy', 'FP', 'Fantasy_PP'], actual.fp, fpMarket, RLM_FP);
        const marketTarget = { ss: tSS.target, td: tTD.target, fp: tFP.target };
        const targetKind = { ss: tSS.kind, td: tTD.kind, fp: tFP.kind };
        const effectiveDelta = {
            // v58: bounded only when the target is the raw outcome — see SS_TREND_RESULT_DELTA_CAP.
            ss: tSS.kind.startsWith('line')
                ? tSS.target - predicted.ss
                : clamp(tSS.target - predicted.ss, -SS_TREND_RESULT_DELTA_CAP, SS_TREND_RESULT_DELTA_CAP),
            td: tTD.target - predicted.td,
            fp: tFP.target - predicted.fp,
        };
        return { actual, delta, effectiveDelta, marketTarget, targetKind };
    }
    /**
     * Fold one graded card into a fighter's trend.
     * α = clamp(1 / (n+2), 0.10, 0.50) where n is pre-update sampleCount.
     * First sample → α=0.50 (absorb half), n=3 → 0.20, n=8+ → 0.10 (stabilize).
     */
    static stepTrend(trends, fighter, effectiveDelta, at) {
        let fighterTrend = this.findTrend(trends, fighter);
        if (!fighterTrend) {
            fighterTrend = { fighter, ss_trend: 0, td_trend: 0, fp_trend: 0, sampleCount: 0, lastUpdated: 0 };
            trends.push(fighterTrend);
        }
        const alpha = clamp(1 / (fighterTrend.sampleCount + 2), 0.10, 0.50);
        if (Number.isFinite(effectiveDelta.ss))
            fighterTrend.ss_trend = fighterTrend.ss_trend * (1 - alpha) + effectiveDelta.ss * alpha;
        if (Number.isFinite(effectiveDelta.td))
            fighterTrend.td_trend = fighterTrend.td_trend * (1 - alpha) + effectiveDelta.td * alpha;
        if (Number.isFinite(effectiveDelta.fp))
            fighterTrend.fp_trend = fighterTrend.fp_trend * (1 - alpha) + effectiveDelta.fp * alpha;
        fighterTrend.sampleCount++;
        fighterTrend.lastUpdated = at;
    }
    /**
     * MODEL v58 — re-derive every fighter's trend from the learning log, grading each
     * logged card against that card's own archive rows. The stored trends were built by
     * the pre-v58 grader, which could score a fighter against another card's fight, so
     * they are replayed rather than trusted. Cards replay oldest first with the same
     * EWMA the live cycle uses. A fighter with no logged card keeps the trend he has
     * (it cannot be re-graded); the apply-time cap still bounds it.
     */
    static rebuildTrendsFromLog(log, archiveRecords, previous) {
        const seen = new Set();
        const cards = [...log]
            .sort((a, b) => (a.learnedAt || 0) - (b.learnedAt || 0))
            .filter(c => {
            const k = normName(c.event).slice(0, 20);
            if (!k || seen.has(k))
                return false;
            seen.add(k);
            return true;
        });
        const rebuilt = [];
        for (const card of cards) {
            const at = card.learnedAt || Date.parse(card.date) || Date.now();
            const rows = this.archiveRowsForEvent(archiveRecords, card.event, at - 14 * 86400000, at);
            if (!rows.length)
                continue;
            for (const r of card.predictions || []) {
                if (!r?.fighter || !r.predicted)
                    continue;
                const { effectiveDelta } = this.gradeFighter(rows, r.fighter, r.predicted);
                if (![effectiveDelta.ss, effectiveDelta.td, effectiveDelta.fp].some(Number.isFinite))
                    continue;
                this.stepTrend(rebuilt, r.fighter, effectiveDelta, card.learnedAt || Date.now());
            }
        }
        const fighters = rebuilt.length;
        for (const t of previous)
            if (!this.findTrend(rebuilt, t.fighter))
                rebuilt.push(t);
        return { trends: rebuilt, cards: cards.length, fighters };
    }
    /** Run rebuildTrendsFromLog once per install; the old trends are kept under TRENDS_PRE_V58_KEY. */
    static async rebuildTrendsOnceV58(archiveRecords) {
        const flag = await chromeGet([TRENDS_REBUILT_V58_KEY]);
        if (flag[TRENDS_REBUILT_V58_KEY])
            return false;
        const [previous, log] = await Promise.all([this.getTrends(), this.getLearningLog()]);
        const { trends, cards, fighters } = this.rebuildTrendsFromLog(log, archiveRecords, previous);
        await chromeSet({ [TRENDS_PRE_V58_KEY]: previous });
        await this.saveTrends(trends);
        await chromeSet({ [TRENDS_REBUILT_V58_KEY]: { at: Date.now(), cards, fighters } });
        return true;
    }
    static async runLearningCycle(eventName, archiveRecords) {
        const predictions = await this.getPredictions();
        // Match ALL unsettled entries for this event — duplicates can occur when
        // predictions were re-generated under slightly different event-name strings
        // or auto-corrected after the fact. Learn from the first, mark all settled
        // so the duplicates don't double-update weights on subsequent clicks.
        const eventMatches = predictions.filter(p => !p.settled && normName(p.event).includes(normName(eventName).slice(0, 20)));
        const eventPred = eventMatches[0];
        if (!eventPred)
            return null;
        const weights = await this.getWeights();
        const trends = await this.getTrends();
        const results = [];
        // MODEL v58 — grade this card against THIS card's archive rows only.
        const eventRows = this.archiveRowsForEvent(archiveRecords, eventPred.event, (eventPred.generatedAt || Date.now()) - 3 * 86400000, Date.now());
        for (const pred of eventPred.predictions) {
            const predicted = { ss: pred.ss.line, td: pred.td.line, fp: pred.fantasy.line };
            const { actual, delta, effectiveDelta, marketTarget, targetKind } = this.gradeFighter(eventRows, pred.fighter, predicted);
            results.push({ fighter: pred.fighter, weightClass: pred.weightClass, predicted, actual, delta, effectiveDelta, marketTarget, targetKind, moneyline: pred.moneyline ?? null });
            this.stepTrend(trends, pred.fighter, effectiveDelta, Date.now());
        }
        // ── Per-class proportional weight updates ──────────────────────────
        // Each modifier (ss, td, fp) is now a PerClassModifier. We always update the
        // `default` bucket using all samples (so events with no class data still learn)
        // AND update each class-specific bucket that has ≥ MIN_CLASS_SAMPLES samples
        // this event. This means flyweight bias no longer leaks into heavyweight calibration.
        const weightAdj = {};
        const proportionalStep = (samples, pickActual, pickDelta, minActual) => {
            if (samples.length === 0)
                return null;
            const valid = samples.filter(r => Number.isFinite(pickDelta(r)));
            if (valid.length === 0)
                return null;
            const avgActual = valid.reduce((s, r) => s + pickActual(r), 0) / valid.length;
            if (avgActual < minActual)
                return null;
            const avgDelta = valid.reduce((s, r) => s + pickDelta(r), 0) / valid.length;
            const relErr = avgDelta / avgActual;
            return clamp(relErr * LEARNING_RATE, -MAX_STEP_PER_EVENT, MAX_STEP_PER_EVENT);
        };
        // Group results by weight class (undefined/unknown → 'default' bucket)
        const resultsByClass = new Map();
        for (const r of results) {
            const key = (r.weightClass ?? 'default');
            const bucket = resultsByClass.get(key) ?? [];
            bucket.push(r);
            resultsByClass.set(key, bucket);
        }
        const statConfigs = [
            // MODEL v40: the denominator follows the numerator onto the LINE scale. relErr is
            // avgDelta/avgActual, so leaving `actual` here while effectiveDelta became a
            // line-delta would divide a line-scale error by a result-scale magnitude and
            // silently mis-size every weight step — most visibly on TD, where a result of 0
            // and a line of 0.5 are routine.
            { mod: 'ss_pace_modifier', label: 'ss', pickActual: r => r.marketTarget?.ss ?? r.actual.ss, pickDelta: r => r.effectiveDelta?.ss ?? r.delta.ss, minActual: 1 },
            { mod: 'td_attempt_modifier', label: 'td', pickActual: r => r.marketTarget?.td ?? r.actual.td, pickDelta: r => r.effectiveDelta?.td ?? r.delta.td, minActual: 0.3 },
            { mod: 'fp_global_modifier', label: 'fp', pickActual: r => r.marketTarget?.fp ?? r.actual.fp, pickDelta: r => r.effectiveDelta?.fp ?? r.delta.fp, minActual: 5 },
        ];
        for (const cfg of statConfigs) {
            const map = weights[cfg.mod];
            // 1) Always update the `default` bucket using ALL samples — this is the fallback
            //    applied to classes we've never seen, and the most stable signal each event.
            const allStep = proportionalStep(results, cfg.pickActual, cfg.pickDelta, cfg.minActual);
            if (allStep != null) {
                const old = map.default;
                map.default = old * (1 + allStep);
                weightAdj[`${cfg.mod}.default`] = map.default - old;
            }
            // 2) Update each weight class that has enough samples to be trustworthy.
            //    Class-specific bucket is seeded from `default` (post-update) the first time
            //    we see that class, so it inherits accumulated bias rather than starting at 1.0.
            for (const [wc, bucket] of resultsByClass) {
                if (wc === 'default')
                    continue;
                const valid = bucket.filter(r => Number.isFinite(cfg.pickDelta(r)));
                if (valid.length < MIN_CLASS_SAMPLES)
                    continue;
                const step = proportionalStep(valid, cfg.pickActual, cfg.pickDelta, cfg.minActual);
                if (step == null)
                    continue;
                const old = typeof map[wc] === 'number' ? map[wc] : map.default;
                const next = old * (1 + step);
                map[wc] = next;
                weightAdj[`${cfg.mod}.${wc}`] = next - old;
            }
        }
        // Clamp every bucket to sane ranges
        clampModifier(weights.ss_pace_modifier, 0.7, 1.4);
        clampModifier(weights.td_attempt_modifier, 0.5, 1.6);
        clampModifier(weights.fp_global_modifier, 0.75, 1.30);
        weights.version++;
        // Persist
        await this.saveWeights(weights);
        await this.saveTrends(trends);
        // Build summary
        const allDeltas = results.filter(r => Number.isFinite(r.delta.ss) || Number.isFinite(r.delta.fp));
        const bestIdx = allDeltas.reduce((best, r, i) => {
            const score = Math.abs(r.delta.ss || 0) + Math.abs(r.delta.td || 0) + Math.abs(r.delta.fp || 0);
            const bestScore = Math.abs(allDeltas[best].delta.ss || 0) + Math.abs(allDeltas[best].delta.td || 0) + Math.abs(allDeltas[best].delta.fp || 0);
            return score < bestScore ? i : best;
        }, 0);
        const worstIdx = allDeltas.reduce((worst, r, i) => {
            const score = Math.abs(r.delta.ss || 0) + Math.abs(r.delta.td || 0) + Math.abs(r.delta.fp || 0);
            const worstScore = Math.abs(allDeltas[worst].delta.ss || 0) + Math.abs(allDeltas[worst].delta.td || 0) + Math.abs(allDeltas[worst].delta.fp || 0);
            return score > worstScore ? i : worst;
        }, 0);
        const meanAbs = (arr, pick) => {
            const valid = arr.filter(r => Number.isFinite(pick(r)));
            if (!valid.length)
                return 0;
            return valid.reduce((s, r) => s + Math.abs(pick(r)), 0) / valid.length;
        };
        const summary = {
            avgAbsDeltaSS: meanAbs(results, r => r.delta.ss),
            avgAbsDeltaTD: meanAbs(results, r => r.delta.td),
            avgAbsDeltaFP: meanAbs(results, r => r.delta.fp),
            bestPrediction: allDeltas[bestIdx]?.fighter ?? '—',
            worstPrediction: allDeltas[worstIdx]?.fighter ?? '—',
            weightAdjustments: weightAdj,
            trendUpdates: results.filter(r => Number.isFinite(r.delta.ss) || Number.isFinite(r.delta.td) || Number.isFinite(r.delta.fp)).length,
        };
        const learningResult = {
            event: eventName,
            date: new Date().toISOString(),
            learnedAt: Date.now(),
            predictions: results,
            summary,
        };
        // Append to log
        const log = await this.getLearningLog();
        log.push(learningResult);
        await chromeSet({ [LEARNING_LOG_KEY]: log.slice(-20) });
        // Mark settled — all duplicate entries, not just the one we learned from
        for (const p of eventMatches)
            p.settled = true;
        await this.savePredictions(predictions);
        return learningResult;
    }
}
/**
 * MODEL v31 — the model may disagree with the fair line, but only so far.
 *
 * v30 fixed WHERE the gap is measured from. This fixes HOW BIG the gap is
 * allowed to be, which turned out to be the larger error.
 *
 * Measured on 133 strict same-event joins of a stored prediction to a settled
 * outcome (8 cards, model versions 7-22), bucketed by the gap between the
 * model and the fair line:
 *
 *   gap        n    over%   MAE model   MAE fair line
 *   below 0    63    43%      36.7          32.1
 *   0..+15     36    33%      28.4          27.3
 *   +15..+30   15    47%      39.3          37.5
 *   +30 up     19    37%      48.8          32.7
 *
 * Two things to read there. The model is beaten by the bare line in every
 * bucket, and it is beaten WORST exactly where it disagrees most — a 48.8 MAE
 * against the line's 32.7 on the rows the board was presenting as its biggest
 * edges. And the over-rate never clears 50% in any bucket: across the 70 rows
 * where the model called OVER, the prop went over 26 times, 37%.
 *
 * So the distance between the model and the line is not signal. Capping it
 * improves accuracy monotonically (MAE 36.5 uncapped -> 33.0 at +/-15 -> 31.5
 * at zero), but a zero cap makes the board mute, so this keeps a +/-15 voice:
 * wide enough to be a real fantasy edge (a takedown is 5 points), narrow
 * enough that the +47s stop being manufactured.
 *
 * Symmetric on purpose. The model loses to the line on the under side too
 * (36.7 against 32.1), so there is no case for a one-sided cap.
 *
 * Caveat, stated because it is load-bearing: every stored prediction with a
 * settled result comes from MODEL v7-v22, the only versions old enough to have
 * been graded. The MAE ordering is consistent and large, but it has not been
 * confirmed on a v31 board, and cannot be until one settles.
 */
PropLinePredictorService.FP_GAP_CAP = 15;
/**
 * Market anchor for SS / R1 SS / TD. FP keeps applyMarketAnchor and its absolute
 * FP_GAP_CAP of 15; these props span wildly different magnitudes (TD lines average
 * 1.3, SS 43) so one absolute cap cannot serve them. The cap is a FRACTION of the
 * fair line instead — 0.18, which is what FP's 15 already is against its ~85 average,
 * so the three stay on one rule rather than three hand-picked numbers.
 *
 * `shift` is the measured per-stat offset from bookCalibration, so "fair" means the
 * posted line adjusted by how this model is known to sit against books.
 */
PropLinePredictorService.ANCHOR_GAP_FRACTION = 0.18;
/**
 * SUGGESTION 4 — two debutants in one fight were rendering IDENTICAL rows.
 *
 * With no history, a fighter's projection is the league prior; and because the
 * opponent has no history either, the "opponent allows" term is ALSO the league
 * default. Both sides of a debut-vs-debut fight therefore came out byte-identical —
 * Michael Aljarouj and Fabia Sintes both at SS 47.5 / R1 SS 22.5 / TD 0.5 / FP 73.5
 * / conf 53%. Books never do that; they separate the two on price.
 *
 * Moneyline is the one differentiator available with zero fight history, and it is a
 * real one. Measured on POSTED OPENING LINES (the thing v40 predicts), favourites are
 * priced above underdogs by:
 *     SS +13.4 (n=266)   FP +16.0 (n=94)   R1 SS +4.7 (n=77)   TD +0.2 (n=75)
 * Deliberately measured on lines, not results: on RESULTS the same split reads +24.2
 * SS, but favourites win more and winners fight longer, so the outcome gap is roughly
 * double what books actually price. Using the results number would over-separate.
 *
 * Applied as HALF the gap to each side so the pair's midpoint stays on the league
 * prior — this separates two debutants without moving the level of the fight — and
 * ONLY when the fighter has no history, since a fighter with a record already encodes
 * their level and would be double-counted.
 *
 * MODEL v47: that double-count assumption was MEASURED and it held for SS but not for
 * FP — FP now goes through applyMoneylineShade for every fighter, and this split only
 * carries SS and R1 SS.
 */
// TD is deliberately ABSENT. Its measured favourite-underdog gap is 0.2, which is
// SMALLER than the 0.5 grid TD lines are posted on — a ±0.1 nudge on a prop that only
// takes 0.5 / 1.5 / 2.5 cannot express itself, and the floor at 0.5 then breaks the
// midpoint symmetry the other three keep (replayed: fav 0.6 / dog 0.5, midpoint 0.6
// against a 0.5 base). A gap under the grid resolution is not a signal you can post.
// MODEL v47: FP is no longer here either — every fighter's FP takes the price via
// applyMoneylineShade below, debutants included, so the debut split is SS / R1 SS only.
PropLinePredictorService.DEBUT_ML_GAP = { ss: 13.4, ss_r1: 4.7 };
/**
 * MODEL v47 — the moneyline shades EVERY fighter's FP line, not just debutants.
 *
 * FP is finish-weighted: the win bonus (30-90 by round) dominates the line, and a
 * book prices that bonus at the fighter's win probability — which is the moneyline.
 * A fighter's own FP history averages the bonuses they collected in PAST fights, so
 * it carries their past win rate, not THIS fight's price. The gap showed up cleanly
 * when the stored predictions were scored against the archived posted line by the
 * role tag the board recorded at the time (dev/fp_moneyline_residual.js, backup of
 * 2026-09-13, last 10 cycles, n=196): predicted − posted ran
 *     heavy favourite −16.5   favourite −4.3   pick'em −1.5   underdog −5.5   heavy underdog +2.6
 * i.e. the model sat ~19 FP too LOW on heavy favourites relative to heavy underdogs,
 * and the effect scaled with the price. That is the v43 debut gap (+16) showing up
 * on fighters WITH history — the record does not encode it after all.
 *
 * Shape: `K × (p − 0.5)`, where p is the fighter's win probability NORMALISED OVER
 * THE PAIR (own implied / (own + opponent implied)), so the vig cancels and the two
 * sides' shades are equal and opposite whenever both fighters carry the same K — the
 * pair's midpoint stays where the model put it, the same midpoint-preserving rule the
 * debut split keeps. A −110/−110 fight shades nobody; a −350/+300 fight moves each
 * side ~±6. The midpoint DOES drift when the two K differ (a debutant against a
 * veteran) or when the cap bites one side only — seen live on Steveson/Sharaf at
 * −1650/+950, +15.0 (capped, K=42) against −13.6 (K=33). That is deliberate: the
 * thin-history side's line rests on the league prior, which carries none of the
 * price, so it needs more of it than the veteran's record-based line does.
 *
 * K was fitted on the same replay, not assumed: sweeping K over the rows
 *     K=0  MAE 16.67  fav/dog gap −8.4  |  K=20 15.81 / −0.8  |  K=30 15.73 / +2.9  |  K=50 16.06 / +10.5
 * MAE bottoms out around 25-30 and the favourite/underdog residual gap crosses zero
 * near 25, so 25 is the history strength. It is HALF of the ~50 the scoring table
 * implies (E[win bonus] ≈ 50 × p) — the missing half is what a record already carries
 * (good fighters post higher lines), which is exactly the double-count the old
 * `hasHistory` gate feared. Fighters with fewer than 3 fights have less of it (below
 * three fights their own FP average is worse than the league mean — see the FP
 * shrinkage note), so K ramps from 50 at no history down to 25 at three: a debutant
 * at typical odds lands near the ±8 the flat debut split used to give.
 * Checked separately on the n≥3 rows the gate used to protect: MAE 15.84 → 14.75.
 *
 * MODEL v49 (2026-09-20) — K 25 → 30 after the first card generated under v47.
 * UFC 331 scored vs its posted lines with the K=25 shade live: favourites −2.0 (n=12)
 * against underdogs +8.1 (n=10) — a 10-point gap, past the ≥8 threshold the post-fight
 * note set for touching K on one card (about 1.8 SE, so a lead, not a proof on its
 * own). The offline replay over the last 10 cycles (n=214, backup of 2026-09-20)
 * independently moved the same way as the log grew:
 *     K=20 MAE 15.35 gap −5.6  |  K=30 15.14 / −1.7  |  K=40 15.13 / +2.1  |  K=50 15.26 / +5.9
 * MAE is flat from 30 to 40 and the gap crosses zero near 34; on n≥3 rows K=30 and
 * K=43 tie (14.03 / 13.97). 30 takes the half of the evidence both reads share and
 * leaves the rest for a second v47+ card. The debut end (50) and the cap (15) do not
 * move; the ramp now runs 50 → 30 over the first three fights.
 *
 * MODEL v59 (2026-09-29) — K 60 for everyone, cap 25. The fits above scored STORED
 * predictions, which were made by whatever model was live that week (v15..v49), so the
 * shade was tuned against other versions' errors. dev/replay_lines.js reruns TODAY's
 * model on each past card (history cut at the card date) and scores it against the
 * posted FP line; on the 2026-09-29 backup (10 cards, 210 priced rows):
 *     K=30 cap 15 (v58)  MAE 10.70  fav−dog gap −11.8
 *     K=50 cap 25        MAE  9.47  gap −5.1
 *     K=60 cap 25        MAE  9.26  gap −1.5
 *     K=75 cap 25        MAE  9.19  gap +4.3
 * Picking K on nine cards and scoring the tenth: 9.45 vs 10.70, better on 7 of 9. The
 * record does not carry the price the way v47 assumed (favourites still ran 7-8 under
 * books with it), so K no longer halves with history; 60 is the scoring table's ~50 × p
 * plus the underdog's lost finish upside. 60 over 75 because the gap crosses zero there.
 */
PropLinePredictorService.FP_ML_SHADE_K_HISTORY = 60;
PropLinePredictorService.FP_ML_SHADE_K_DEBUT = 60;
PropLinePredictorService.FP_ML_SHADE_CAP = 25;
/**
 * MODEL v60 (2026-09-29) — SS and R1 SS take the price and the fight length the way
 * books do. Replaying the v59 model on 10 cards against posted lines (dev/replay_lines.js
 * --sweep-other, backup 2026-09-29), both stats ran low on favourites and high on
 * underdogs (SS −2.6 / +2.0, R1 SS −2.0 / +2.1), and 5-round lines ran high
 * (SS +4.4, R1 SS +1.8). Scaling the line by (1 + m × (p − 0.5)), p the pair-normalised
 * win probability, and 5-round lines by 0.9:
 *     SS     MAE 9.02 → 8.55 (5R 14.3 → 12.8), held out a card at a time 8.78, better on 6 of 10
 *     R1 SS  MAE 3.72 → 3.27, held out 3.34, better on 8 of 9
 * A favourite lands more strikes and fights longer; an underdog gets finished sooner.
 * TD showed no price or length pattern (held out it only got worse), so it is untouched.
 * Multiplicative rather than FP's additive K because SS lines run from ~10 to ~100.
 */
PropLinePredictorService.SS_ML_SCALE = 0.3;
PropLinePredictorService.SS_R1_ML_SCALE = 0.6;
PropLinePredictorService.SS_FIVE_ROUND_SCALE = 0.9;
/**
 * MODEL v71 (pass 591, after UFC 333): refit on the 10 cards through UFC 333 (backup
 * 2026-10-24, 22 five-round rows per stat), each scale picked on nine cards and
 * scored on the tenth:
 *     R1 SS  0.9 → 1.0: 5R bias −1.25 → about 0, 5R MAE 2.84 → 2.34; held out 3.13 → 3.10, better on 5, worse on 2
 *     TD     1.0 → 0.8: 5R bias +0.23 → −0.14, 5R MAE 0.59 → 0.41; held out 0.41 → 0.39, better on 4, worse on 0
 * SS still runs ~4.7 low on 5-rounders, but a bigger SS scale lost held out (worse on
 * 5 of 10 cards, it drags the shared calibration offset on 3-round rows), so it stays.
 */
PropLinePredictorService.SS_R1_FIVE_ROUND_SCALE = 1.0;
PropLinePredictorService.TD_FIVE_ROUND_SCALE = 0.8;
//# sourceMappingURL=PropLinePredictorService.js.map