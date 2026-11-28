export interface Fighter {
    name: string;
    line_fp?: number | null;
    line_ss?: number | null;
    line_ss_r1?: number | null;
    line_ss_body?: number | null;
    line_ss_leg?: number | null;
    line_td?: number | null;
    line_ft?: number | null;
    line_kd?: number | null;
    kd_under_available?: boolean | null;
    line_ctrl?: number | null;
    opponent?: string | null;
    capturedAt?: number;
    ss_over_odds?: number | null;
    ss_under_odds?: number | null;
    ss_r1_over_odds?: number | null;
    ss_r1_under_odds?: number | null;
    td_over_odds?: number | null;
    td_under_odds?: number | null;
    ft_over_odds?: number | null;
    ft_under_odds?: number | null;
    ctrl_over_odds?: number | null;
    ctrl_under_odds?: number | null;
    ctrl_under_available?: boolean | null;
    ss_under_available?: boolean | null;
    td_under_available?: boolean | null;
    fp_under_available?: boolean | null;
    ud_ss_over_avail?: boolean | null;
    ud_ss_under_avail?: boolean | null;
    ud_td_over_avail?: boolean | null;
    ud_td_under_avail?: boolean | null;
    ud_ft_over_avail?: boolean | null;
    ud_ss_over_mult?: number | null;
    ud_ss_under_mult?: number | null;
    ud_td_over_mult?: number | null;
    ud_td_under_mult?: number | null;
    ud_ft_over_mult?: number | null;
    ud_ft_under_mult?: number | null;
    ud_ft_under_avail?: boolean | null;
}
export interface PlatformLines {
    fighters: Fighter[];
    capturedAt?: number;
}
export interface AllLines {
    pick6?: PlatformLines;
    underdog?: PlatformLines;
    betr?: PlatformLines;
    prizepicks?: PlatformLines;
    draftkings_sportsbook?: PlatformLines;
}
export interface FightResult {
    scheduledRounds?: import('../analyzer/fight-length-lens.js').HistoricalRounds | null;
    technicalDecision?: boolean;
    splits?: import('../analyzer/round-clear.js').RoundHistory['splits'];
    opp: string;
    fp?: number | null;
    fp_p6?: number | null;
    fp_ud?: number | null;
    sigStr?: number | null;
    sigStrR1?: number | null;
    sigStrBody?: number | null;
    sigStrLeg?: number | null;
    totStr?: number | null;
    ctrlSecs?: number | null;
    timeSecs?: number | null;
    td?: number | null;
    tdAtt?: number | null;
    kd?: number | null;
    rev?: number | null;
    sub?: number | null;
    method?: string;
    result?: string;
    date?: string;
    round?: number;
    event?: string;
    oppStats?: FightStats | null;
}
export interface FightStats {
    splits?: import('../analyzer/round-clear.js').RoundHistory['splits'];
    sigStr?: number | null;
    sigStrR1?: number | null;
    sigStrBody?: number | null;
    sigStrLeg?: number | null;
    totStr?: number | null;
    ctrlSecs?: number | null;
    kd?: number | null;
    td?: number | null;
    tdAtt?: number | null;
    rev?: number | null;
    sub?: number | null;
}
export interface CareerStats {
    slpm?: number | null;
    sapm?: number | null;
    strAcc?: number | null;
    strDef?: number | null;
    tdAvg?: number | null;
    tdAcc?: number | null;
    tdDef?: number | null;
    subAvg?: number | null;
    record?: string;
    height?: string;
    stance?: string;
    /** 663: from the info box (parsePhysicals). dob is ISO; null when UFCStats shows "--". */
    dob?: string | null;
    heightIn?: number | null;
    reachIn?: number | null;
    weightLbs?: number | null;
}
export interface Streak {
    type: 'hot' | 'cold' | 'neutral';
    count: number;
    text: string;
}
export interface OppFightResult {
    /** Original bout for history research; not the opponent's upcoming schedule. */
    ssLengthSource?: Pick<FightResult, 'date' | 'sigStr' | 'round' | 'timeSecs' | 'method' | 'scheduledRounds' | 'technicalDecision'>;
    splits?: import('../analyzer/round-clear.js').RoundHistory['splits'];
    opp: string | null;
    fp: number | null;
    sigStr: number | null;
    sigStrR1?: number | null;
    sigStrBody?: number | null;
    sigStrLeg?: number | null;
    totStr: number | null;
    td: number | null;
    tdAtt?: number | null;
    kd: number | null;
    sub?: number | null;
    ctrlSecs: number | null;
    /** Fight duration. The builder has always written this (`timeSecs: f.timeSecs`)
     *  and the interface never declared it, so nothing could read it. MODEL v26
     *  needs it: control time only means something as a share of the fight it was
     *  accumulated in. Optional because caches written before it was populated
     *  will not carry it — consumers fall back to raw totals. */
    timeSecs?: number | null;
}
export interface FighterDB {
    record: string;
    country: string;
    avgFP?: number | null;
    avgFP_p6?: number | null;
    avgFP_ud?: number | null;
    avgFP_pp?: number | null;
    avgFP_betr?: number | null;
    avgSigStr?: number | null;
    avgTD?: number | null;
    avgTDperFight?: number | null;
    slpm?: number | null;
    sapm?: number | null;
    strAcc?: number | null;
    strDef?: number | null;
    tdDef?: number | null;
    tdAcc?: number | null;
    stance?: string | null;
    /** 663: date of birth (ISO), height and reach (inches), listed weight (lbs). */
    dob?: string | null;
    heightIn?: number | null;
    reachIn?: number | null;
    weightLbs?: number | null;
    style: 'striker' | 'grappler' | 'balanced';
    finishRate?: number | null;
    avgFP_weighted?: number | null;
    fpFloor?: number | null;
    fpCeiling?: number | null;
    fpStdDev?: number | null;
    fpConsistency?: number | null;
    fpMedian?: number | null;
    ssStdDev?: number | null;
    avgTimeMins?: number | null;
    avgCtrlSecs?: number | null;
    avgFP_perRound?: number | null;
    streak?: Streak;
    fiveRoundRate?: number;
    history: FightResult[];
    oppHistory: OppFightResult[];
    loaded: boolean;
    detailUrl?: string | null;
    /** Set when the resolved UFCStats record looks like it belongs to a DIFFERENT
     *  fighter of the same name — see staleResolveCheck in analyzer.ts. Null when
     *  the record looks consistent with someone on the current card. */
    resolveSuspect?: {
        years: number;
        lastFight: string;
        record: string;
    } | null;
}
export interface LineDropState {
    watching: boolean;
    lastP6Count: number;
    lastUDCount: number;
    lastUDFPCount?: number;
    detectedAt?: number | null;
    eventDate?: string | null;
    eventName?: string | null;
    detectedUD?: number | null;
    detectedUDFP?: number | null;
    detectedP6?: number | null;
    lastPollAt?: number | null;
    daysUntil?: number;
    _currentPollMins?: number;
}
export interface LineDrop {
    platform: string;
    type: string;
    count: number;
}
export type LineDirection = 'drop' | 'rise' | 'both';
export type WatchedStatType = 'fp' | 'ss' | 'td';
export type WatchPlatform = 'pick6' | 'underdog' | 'betr' | 'prizepicks' | 'dk';
export interface LineWatchSettings {
    enabled: boolean;
    direction: LineDirection;
    threshold: number;
    watchPlatforms: WatchPlatform[];
    watchStats: WatchedStatType[];
    fighterAllowList: string[];
    detectStealth: boolean;
    detectSteam: boolean;
    playSound: boolean;
}
export interface LineMovementEvent {
    id: string;
    timestamp: number;
    fighter: string;
    platform: WatchPlatform;
    stat: WatchedStatType;
    from: number;
    to: number;
    delta: number;
    direction: 'drop' | 'rise';
    stealth?: boolean;
    steam?: boolean;
    valueSpike?: boolean;
    rlm?: 'under' | 'over';
    rlmReason?: string;
    notes?: string;
}
export interface LineDropAlert {
    id: string;
    title: string;
    message: string;
    level: 'info' | 'success' | 'warning' | 'error';
    timestamp: number;
    events: LineMovementEvent[];
}
export interface FighterLineHistory {
    fighter: string;
    stat: WatchedStatType;
    points: Array<{
        timestamp: number;
        value: number;
        platform: WatchPlatform;
    }>;
}
/** Compact snapshot point: one timestamp with per-platform values */
export interface LineHistoryPoint {
    t: number;
    v: Record<string, number>;
}
/** Persisted line history for an entire event */
export interface LineHistoryStore {
    eventKey: string;
    updatedAt: number;
    /** Keys: "fighter_name_lower|stat" -> array of timestamped snapshots */
    series: Record<string, LineHistoryPoint[]>;
}
export type WeightClass = 'flyweight' | 'bantamweight' | 'featherweight' | 'lightweight' | 'welterweight' | 'middleweight' | 'lightHeavyweight' | 'heavyweight' | 'womenStrawweight' | 'womenFlyweight' | 'womenBantamweight' | 'womenFeatherweight';
export interface UFCFight {
    f1: string;
    f2: string;
    scheduledRounds?: number;
    /** 757: set when the rounds are known (a title fight, or his own choice), not guessed. */
    roundsBy?: 'title' | 'override';
    weightClass?: WeightClass;
}
export interface UpcomingCard {
    event: string;
    date: string;
    url: string;
    fighters: UFCFight[];
    fetchedAt: number;
    location?: string;
    /** 702: the UFCStats "Location:" line ("Las Vegas, Nevada, USA"). Display and the
     *  🏟 APEX chip only: `location` (the model's venue factors) is left unset. */
    place?: string;
}
export interface ScraperResult {
    platform: string;
    fighters: Fighter[];
    error?: string;
}
export interface AutoScrapeResult {
    status: 'done' | 'already_running';
    results?: Record<string, number>;
}
export interface AppError {
    code: string;
    message: string;
    platform?: string;
    timestamp: number;
    severity: 'debug' | 'warn' | 'error';
}
export type PropType = 'Fantasy' | 'Fantasy_PP' | 'SS' | 'SS_R1' | 'TD' | 'Control' | 'FightTime' | (string & {});
export interface PropArchiveRecord {
    fighter: string;
    opponent: string;
    event: string;
    date: string;
    platform?: string;
    propType: PropType;
    line?: number;
    openLine?: number;
    /**
     * PASS 747: Underdog's per-side payout multipliers for this line (latest fetch;
     * 1 = standard, 0.83 / 1.08 = priced). UD pays less on the side it thinks is
     * likelier, so these are a free read of the book's own lean. Logged only, so a
     * later test can ask whether the discounted side hits more often. UD rows only.
     */
    overMult?: number;
    underMult?: number;
    /**
     * PASS 762 (Price Truth): DraftKings' American odds on each side of this line at the
     * latest fetch (e.g. -150 / +120). The price is the book's own read of which side
     * wins, where the pick'em books hang the same line flat. Logged only, so
     * dev/price_truth_diag.mjs can grade "follow the priced side" once cards settle.
     * DraftKings rows only.
     */
    overOdds?: number;
    underOdds?: number;
    result: number;
    /**
     * TRUE when `result` was SYNTHESISED by the ✕ DISMISS button rather than
     * observed. Dismiss stamps `result = line` on rows that can never settle —
     * name variants the settle cannot match (Betr's "A. Pico", "P. Pitbull"),
     * shadow-event twins — so the pending counter can reach zero.
     *
     * Without this flag a dismissed row is indistinguishable from a measurement
     * once written, and it feeds hit rates, per-fighter records and platform bias
     * as if the fighter really threw exactly the line. Same defect shape as a
     * computed 0.0 being indistinguishable from a measured zero, which is what
     * the ⌀ NO HISTORY badge exists to prevent.
     *
     * Read it through `isDismissedRow()`; never grade a row that carries it.
     */
    dismissed?: true;
}
export interface StatPrediction {
    line: number;
    lean: 'over' | 'under';
    confidence: number;
    reasons: string[];
    /** GLOW-UP 250 — how many past fights the estimate rests on. 0 means the model
     *  had no history and built the number from components. Surfaced in the UI so a
     *  projection off one fight cannot look identical to one off thirteen. Optional
     *  because predictions stored before v28 predate the field; the panel falls back
     *  to parsing the reason string. */
    sampleSize?: number;
    /** MODEL v31 - the model's own number before it was pulled toward the fair
     *  line. Present only when the +/-15 cap actually bit, so the UI can mark the
     *  row and show what the model wanted to say. See applyMarketAnchor. */
    anchoredFrom?: number;
    /** 732 - the line after each named stage of the predictor (first entry = the base
     *  number), for the Predictions board's breakdown bar. Missing on boards generated
     *  before pass 732. */
    steps?: Array<{
        k: string;
        v: number;
    }>;
}
export interface PropPrediction {
    fighter: string;
    opponent: string;
    scheduledRounds: number;
    modelVersion?: number;
    weightClass?: WeightClass;
    ss: StatPrediction;
    /** Prep research only, saved with this exact SS estimate. Never used to price or pick. */
    ssInfluence?: import('../services/prep-ss-influence.js').PrepSsInfluence;
    td: StatPrediction;
    fantasy: StatPrediction;
    /** MODEL v42. Optional: predictions generated before v42 have no R1 SS. */
    ss_r1?: StatPrediction;
    /** MODEL v47 — the American moneyline the FP shade read at generation time. Stored
     *  so the learning cycle can score the prediction BY PRICE ROLE later, when the odds
     *  map has already flipped to the next card. Absent before v47. */
    moneyline?: number | null;
    /** GLOW-UP 564 — where DK should open SS / TD (services/line-forecast.ts), from
     *  the pre-line number before any market input. Absent before 564. */
    forecast?: {
        ss?: number | null;
        td?: number | null;
    };
    /** 720 — Time Machine line model projections for props the predictor has no number
     *  for: Pick6 Control minutes and PrizePicks FP. Raw model output, no calibration. */
    ctrl?: number | null;
    /** Research only: evidence-checked control opener in minutes, separate from the raw model. */
    ctrlOpener?: import('../services/control-opener.js').ControlOpener | null;
    ppFp?: number | null;
}
export interface PredictionEvent {
    event: string;
    date: string;
    generatedAt: number;
    predictions: PropPrediction[];
    settled: boolean;
}
export interface PerClassModifier {
    default: number;
    flyweight?: number;
    bantamweight?: number;
    featherweight?: number;
    lightweight?: number;
    welterweight?: number;
    middleweight?: number;
    lightHeavyweight?: number;
    heavyweight?: number;
    womenStrawweight?: number;
    womenFlyweight?: number;
    womenBantamweight?: number;
    womenFeatherweight?: number;
}
export interface PredictorWeights {
    ss_pace_modifier: PerClassModifier;
    td_attempt_modifier: PerClassModifier;
    fp_global_modifier: PerClassModifier;
    fp_ss_weight: number;
    fp_td_weight: number;
    fp_ctrl_weight: number;
    fp_kd_weight: number;
    fp_win_weight: number;
    /** Learning-cycle RUN COUNTER — incremented once per learning cycle, not a schema
     *  version. Do not use it to gate migrations. */
    version: number;
    /** Set once when the MODEL v13 renormalisation has been applied to
     *  ss_pace_modifier (see PropLinePredictorService.getWeights). */
    ssPaceRenormalizedV13?: boolean;
    /** MODEL v27 one-time fp_global_modifier renormalisation. Like the marker above,
     *  this is NOT `version` — that field is a learning-RUN counter. */
    fpModRenormalizedV27?: boolean;
}
export interface FighterTrend {
    fighter: string;
    ss_trend: number;
    td_trend: number;
    fp_trend: number;
    sampleCount: number;
    lastUpdated: number;
}
export interface LearningPredictionResult {
    fighter: string;
    weightClass?: WeightClass;
    predicted: {
        ss: number;
        td: number;
        fp: number;
    };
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
    effectiveDelta?: {
        ss: number;
        td: number;
        fp: number;
    };
    marketTarget?: {
        ss: number;
        td: number;
        fp: number;
    };
    targetKind?: {
        ss: string;
        td: string;
        fp: string;
    };
    /** MODEL v47 — moneyline carried from the prediction, so favourite/underdog residual
     *  can be measured straight off the log instead of joined from snapshot tags. */
    moneyline?: number | null;
}
/** One cell of the posted-line backtest. */
export interface BacktestCell {
    n: number;
    absSum: number;
    sgnSum: number;
    mae: number;
    /** Signed mean of (predicted - target): positive = the model lines HIGHER than books. */
    bias: number;
}
/**
 * Where books actually put their numbers — measured, never assumed.
 * `grids[book][propType]` is the modal fractional part (SS/TD are .50 everywhere;
 * Fantasy is .50 on Betr/Pick6, .99 on Underdog, .55 on PrizePicks).
 * `offsets[book][stat]` and `global[stat]` are signed (predicted - posted).
 */
export interface BookCalibration {
    grids: Record<string, Record<string, number>>;
    offsets: Record<string, Record<string, number>>;
    global: Record<string, number>;
    events: number;
}
export interface PredictorLineBacktest {
    events: number;
    byStat: Record<string, BacktestCell>;
    byBook: Record<string, Record<string, BacktestCell>>;
    /** The metric the learning panel reported before v40 — predicted vs realised stat. */
    vsResult: Record<string, BacktestCell>;
}
export interface LearningSummary {
    avgAbsDeltaSS: number;
    avgAbsDeltaTD: number;
    avgAbsDeltaFP: number;
    bestPrediction: string;
    worstPrediction: string;
    weightAdjustments: Record<string, number>;
    trendUpdates: number;
}
export interface LearningResult {
    event: string;
    date: string;
    learnedAt: number;
    predictions: LearningPredictionResult[];
    summary: LearningSummary;
}
//# sourceMappingURL=index.d.ts.map