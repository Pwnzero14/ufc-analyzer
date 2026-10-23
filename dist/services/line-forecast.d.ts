export type ForecastStat = 'SS' | 'TD';
interface ForecastFit {
    mu: number[];
    sd: number[];
    w: number[];
    n: number;
    cards: number;
    offN: number;
    offUnder: number;
}
export declare const FORECAST_FIT: Record<ForecastStat, ForecastFit>;
/** How far above the forecast a posted line has to open to be flagged. */
export declare const OFF_FORECAST_GAP = 0.15;
/**
 * Where DK should open. `raw` is the pre-line number, `pWin` the pair-normalised
 * implied win chance (null when unpriced: read as a pick'em, as the fit did),
 * `hist` the fighter's UFC fights. Features must match dev/fit_line_forecast.js.
 */
export declare function lineForecast(stat: ForecastStat, raw: number, pWin: number | null, rounds: number, hist: number): number | null;
/** The posted line's gap above the forecast, as a share of it, when it clears the flag. */
export declare function offForecastGap(line: number | null | undefined, forecast: number | null | undefined): number | null;
export {};
//# sourceMappingURL=line-forecast.d.ts.map