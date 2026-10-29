// GLOW-UP 564 — opening-line forecaster.
// The predictor's pre-line number misses DK's opener by a pattern that depends on
// the price, the scheduled rounds and how much UFC history the fighter has. A
// ridge regression per stat learns (DK opener - pre-line number) from those, and
// the forecast is the pre-line number plus that residual: where DK should open.
//
// Fit by dev/fit_line_forecast.js on dev/replay_lines.js --dump (10-22 backup,
// 9 cards with DK openers; refit 10-24 on 10 cards for MODEL v71's TD 5-round scale:
// SS 8.56 -> 8.19, TD 0.39 -> 0.40 now that the shape carries the 5-round TD gap;
// OFF FORECAST unders SS 84/132 (64%), TD 80/110 (73%)). Held out by card, MAE against DK: SS 8.12 -> 7.98,
// TD 0.38 -> 0.37. The forecast's real use is the gap: a book opening 15%+ ABOVE
// it went under 84/122 (69%) on SS against ~59% for any SS under, and 64/85
// (75%) on TD against ~69%. Below the forecast the over was a coin flip, so only
// the high side is flagged. R1 SS showed nothing (24/49) and isn't flagged.
//
// The pre-line number must be built exactly as the replay builds it: shade, book
// prior, strike shape, debut split; no market length, no learned trends, no
// anchor. Display only: no lean, confidence or price changes.

export type ForecastStat = 'SS' | 'TD';

interface ForecastFit { mu: number[]; sd: number[]; w: number[]; n: number; cards: number; offN: number; offUnder: number }

// Refit with dev/fit_line_forecast.js and paste its output here.
export const FORECAST_FIT: Record<ForecastStat, ForecastFit> = {
  SS: {
    mu: [0.0008, 0.1682, 0.1364, 2.037, 0.0455, 38.3474],
    sd: [0.1916, 0.0917, 0.3432, 0.8152, 0.2083, 16.0159],
    w: [2.6591, 2.4497, -2.9067, 1.6857, 1.5682, -0.5591, -2.2353],
    n: 154, cards: 10, offN: 132, offUnder: 84,
  },
  TD: {
    mu: [0.0008, 0.17, 0.14, 2.0526, 0.0467, 1.1367],
    sd: [0.1934, 0.0922, 0.347, 0.8188, 0.2109, 1.1149],
    w: [-0.1367, 0.0937, -0.103, 0.0675, 0.1069, 0.1258, -0.4974],
    n: 150, cards: 10, offN: 110, offUnder: 80,
  },
};

/** How far above the forecast a posted line has to open to be flagged. */
export const OFF_FORECAST_GAP = 0.15;

/**
 * Where DK should open. `raw` is the pre-line number, `pWin` the pair-normalised
 * implied win chance (null when unpriced: read as a pick'em, as the fit did),
 * `hist` the fighter's UFC fights. Features must match dev/fit_line_forecast.js.
 */
export function lineForecast(stat: ForecastStat, raw: number, pWin: number | null, rounds: number, hist: number): number | null {
  const m = FORECAST_FIT[stat];
  if (!m || !Number.isFinite(raw)) return null;
  const p = pWin ?? 0.5;
  const x = [p - 0.5, Math.abs(p - 0.5), rounds === 5 ? 1 : 0, Math.log1p(hist), hist === 0 ? 1 : 0, raw];
  let d = m.w[0]!;
  for (let j = 0; j < x.length; j++) d += m.w[j + 1]! * (x[j]! - m.mu[j]!) / m.sd[j]!;
  const f = raw + d;
  return Number.isFinite(f) && f > 0 ? Math.round(f * 10) / 10 : null;
}

/** The posted line's gap above the forecast, as a share of it, when it clears the flag. */
export function offForecastGap(line: number | null | undefined, forecast: number | null | undefined): number | null {
  if (line == null || forecast == null || !(forecast > 0)) return null;
  const g = (line - forecast) / forecast;
  return g >= OFF_FORECAST_GAP ? g : null;
}
