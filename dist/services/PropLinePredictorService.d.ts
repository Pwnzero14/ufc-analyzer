import type { FighterDB, FighterTrend, LearningResult, PredictionEvent, PredictorWeights, PropArchiveRecord, PredictorLineBacktest, BookCalibration, PropPrediction, StatPrediction, WeightClass } from '../types/index.js';
export declare class PropLinePredictorService {
    static getWeights(): Promise<PredictorWeights>;
    static saveWeights(w: PredictorWeights): Promise<void>;
    static getTrends(): Promise<FighterTrend[]>;
    static saveTrends(trends: FighterTrend[]): Promise<void>;
    static getPredictions(): Promise<PredictionEvent[]>;
    static savePredictions(preds: PredictionEvent[]): Promise<void>;
    static getLearningLog(): Promise<LearningResult[]>;
    static findTrend(trends: FighterTrend[], fighter: string): FighterTrend | null;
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
    static computeMarketFpShift(archive: PropArchiveRecord[]): {
        shift: number;
        sampleCount: number;
    };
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
    static readonly FP_GAP_CAP = 15;
    static applyMarketAnchor(fantasy: StatPrediction, postedLine: number | null, shift: number): StatPrediction;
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
    static computeBookPrior(archive: PropArchiveRecord[], fighter: string, propTypes: string[], books?: Set<string>): {
        median: number;
        sampleCount: number;
    } | null;
    /**
     * Blend a fighter's own historical book prior into a projection. Same weight curve
     * predictFantasy already uses for FP: 0.10 + 0.02 per sample, capped 0.20-0.35, so a
     * thin prior nudges and a deep one pulls without ever dominating the model.
     */
    static applyBookPrior(sp: StatPrediction, prior: {
        median: number;
        sampleCount: number;
    } | null, label: string): StatPrediction;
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
    static readonly ANCHOR_GAP_FRACTION = 0.18;
    static applyMarketAnchorFor(sp: StatPrediction, postedLine: number | null, shift: number, label: string, minCap: number): StatPrediction;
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
    static readonly DEBUT_ML_GAP: Record<string, number>;
    static applyDebutMoneylineSplit(pred: PropPrediction, moneyline: number | null | undefined, hasHistory: boolean): PropPrediction;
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
    static readonly FP_ML_SHADE_K_HISTORY = 60;
    static readonly FP_ML_SHADE_K_DEBUT = 60;
    static readonly FP_ML_SHADE_CAP = 25;
    static impliedWinProb(ml: number): number;
    static applyMoneylineShade(pred: PropPrediction, moneyline: number | null | undefined, opponentMoneyline: number | null | undefined, historyCount: number): PropPrediction;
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
    static readonly SS_ML_SCALE = 0.3;
    static readonly SS_R1_ML_SCALE = 0.6;
    static readonly SS_FIVE_ROUND_SCALE = 0.9;
    /**
     * MODEL v71 (pass 591, after UFC 333): refit on the 10 cards through UFC 333 (backup
     * 2026-10-24, 22 five-round rows per stat), each scale picked on nine cards and
     * scored on the tenth:
     *     R1 SS  0.9 → 1.0: 5R bias −1.25 → about 0, 5R MAE 2.84 → 2.34; held out 3.13 → 3.10, better on 5, worse on 2
     *     TD     1.0 → 0.8: 5R bias +0.23 → −0.14, 5R MAE 0.59 → 0.41; held out 0.41 → 0.39, better on 4, worse on 0
     * SS still runs ~4.7 low on 5-rounders, but a bigger SS scale lost held out (worse on
     * 5 of 10 cards, it drags the shared calibration offset on 3-round rows), so it stays.
     */
    static readonly SS_R1_FIVE_ROUND_SCALE = 1;
    static readonly TD_FIVE_ROUND_SCALE = 0.8;
    static applyStrikeShape(pred: PropPrediction, moneyline: number | null | undefined, opponentMoneyline: number | null | undefined, scheduledRounds: number): PropPrediction;
    static computeBookPriorFP(archive: PropArchiveRecord[], fighter: string): {
        median: number;
        sampleCount: number;
    } | null;
    static estimateExpectedMinutes(fighterDB: FighterDB, opponentDB: FighterDB | null, scheduledRounds: number): {
        expectedMin: number;
        pFinish: number;
        avgHistMin: number;
        avgFinishMin: number;
    };
    static predictSS(fighterDB: FighterDB, opponentDB: FighterDB | null, scheduledRounds: number, weights: PredictorWeights, trend: FighterTrend | null, weightClass?: WeightClass | null, marketFtMin?: number | null, marketExpectedMin?: number | null, marketMinSource?: string | null): StatPrediction;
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
    static predictSSR1(fighterDB: FighterDB, opponentDB: FighterDB | null, scheduledRounds: number, weights: PredictorWeights, trend: FighterTrend | null, weightClass?: WeightClass | null, marketExpectedMin?: number | null): StatPrediction;
    static predictTD(fighterDB: FighterDB, opponentDB: FighterDB | null, scheduledRounds: number, weights: PredictorWeights, trend: FighterTrend | null, weightClass?: WeightClass | null): StatPrediction;
    private static calcBetrFP;
    static predictFantasy(fighterDB: FighterDB, opponentDB: FighterDB | null, scheduledRounds: number, weights: PredictorWeights, trend: FighterTrend | null, ssLine: number, tdLine: number, weightClass?: WeightClass | null, bookPriorFP?: {
        median: number;
        sampleCount: number;
    } | null): StatPrediction;
    static predictFighter(fighter: string, opponent: string, fighterDB: FighterDB, opponentDB: FighterDB | null, scheduledRounds: number, weights: PredictorWeights, trend: FighterTrend | null, weightClass?: WeightClass | null, bookPriorFP?: {
        median: number;
        sampleCount: number;
    } | null, marketFtMin?: number | null, marketExpectedMin?: number | null, marketMinSource?: string | null): PropPrediction;
    /** 732 · add a named stage to a stat's line breakdown (skipped when it moved the line < 0.05). */
    static stamp<T extends StatPrediction | undefined>(sp: T, k: string): T;
    /** 732 · stamp all four stats of a prediction. */
    static stampAll(p: PropPrediction, k: string): PropPrediction;
    /**
     * Median OPENING line across books for one fighter+prop, with the closing line as
     * fallback. This is the quantity the predictor is actually trying to forecast: the
     * number a book will POST, not the number the fighter will produce.
     *
     * Opening rather than closing on purpose — the predictor runs before books post, so
     * the opener is the like-for-like target. The close is a different (later, sharper)
     * question and only stands in when no opener was archived.
     */
    static marketLineFor(archiveRecords: PropArchiveRecord[], fighter: string, propTypes: string[]): {
        line: number;
        kind: 'open' | 'close';
        books: number;
    } | null;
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
    static backtestVsPostedLines(predictionEvents: PredictionEvent[], archiveRecords: PropArchiveRecord[]): PredictorLineBacktest;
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
    static bookCalibration(predictionEvents: PredictionEvent[], archiveRecords: PropArchiveRecord[]): BookCalibration;
    /** Snap to the nearest postable value on `frac`'s grid (63.7 -> 63.5 / 63.99 / 63.55). */
    static snapToGrid(value: number, frac: number): number;
    /**
     * The line THIS book is expected to post. Applies that book's measured offset when
     * there is enough of it, else the all-book offset, then snaps to that book's grid.
     */
    static expectedLineAtBook(predicted: number, statLabel: string, propType: string, book: string, cal: BookCalibration): number | null;
    /**
     * Calibrate a whole prediction toward what books will post: de-bias on the
     * shared-scoring consensus, then snap to the .5 grid that SS/TD use and that every
     * book except Underdog/PrizePicks uses for FP.
     *
     * The headline number stays one number — per-book variants come from
     * expectedLineAtBook — so this uses the ALL-BOOK offset rather than any single
     * book's, and PrizePicks' scoring-basis gap cannot drag the headline with it.
     */
    static calibrateToBooks(pred: PropPrediction, cal: BookCalibration): PropPrediction;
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
    static archiveRowsForEvent(archiveRecords: PropArchiveRecord[], event: string, from: number, to: number): PropArchiveRecord[];
    /** Grade one fighter's stored prediction against ONE card's archive rows. */
    static gradeFighter(archiveRecords: PropArchiveRecord[], fighter: string, predicted: {
        ss: number;
        td: number;
        fp: number;
    }): {
        actual: {
            ss: number;
            td: number;
            fp: number;
        };
        delta: {
            ss: number;
            td: number;
            fp: number;
        };
        effectiveDelta: {
            ss: number;
            td: number;
            fp: number;
        };
        marketTarget: {
            ss: number;
            td: number;
            fp: number;
        };
        targetKind: {
            ss: string;
            td: string;
            fp: string;
        };
    };
    /**
     * Fold one graded card into a fighter's trend.
     * α = clamp(1 / (n+2), 0.10, 0.50) where n is pre-update sampleCount.
     * First sample → α=0.50 (absorb half), n=3 → 0.20, n=8+ → 0.10 (stabilize).
     */
    static stepTrend(trends: FighterTrend[], fighter: string, effectiveDelta: {
        ss: number;
        td: number;
        fp: number;
    }, at: number): void;
    /**
     * MODEL v58 — re-derive every fighter's trend from the learning log, grading each
     * logged card against that card's own archive rows. The stored trends were built by
     * the pre-v58 grader, which could score a fighter against another card's fight, so
     * they are replayed rather than trusted. Cards replay oldest first with the same
     * EWMA the live cycle uses. A fighter with no logged card keeps the trend he has
     * (it cannot be re-graded); the apply-time cap still bounds it.
     */
    static rebuildTrendsFromLog(log: LearningResult[], archiveRecords: PropArchiveRecord[], previous: FighterTrend[]): {
        trends: FighterTrend[];
        cards: number;
        fighters: number;
    };
    /** Run rebuildTrendsFromLog once per install; the old trends are kept under TRENDS_PRE_V58_KEY. */
    static rebuildTrendsOnceV58(archiveRecords: PropArchiveRecord[]): Promise<boolean>;
    static runLearningCycle(eventName: string, archiveRecords: PropArchiveRecord[]): Promise<LearningResult | null>;
}
//# sourceMappingURL=PropLinePredictorService.d.ts.map