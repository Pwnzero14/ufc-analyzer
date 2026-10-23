// GLOW-UP 564 — opening-line forecaster.
// The predictor's pre-line number misses DK's opener by a pattern that depends on
// the price, the scheduled rounds and how much UFC history the fighter has. A
// ridge regression per stat learns (DK opener - pre-line number) from those, and
// the forecast is the pre-line number plus that residual: where DK should open.
//
// Fit by dev/fit_line_forecast.js on dev/replay_lines.js --dump (10-22 backup,
// 9 cards with DK openers). Held out by card, MAE against DK: SS 8.12 -> 7.98,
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
    mu: [0.0009, 0.178, 0.1232, 2.0096, 0.0507, 38.5036],
    sd: [0.1977, 0.0861, 0.3287, 0.8272, 0.2194, 15.5755],
    w: [1.9239, 2.4629, -2.3386, 0.5998, 1.2405, -0.7605, -2.9101],
    n: 138, cards: 9, offN: 122, offUnder: 84,
  },
  TD: {
    mu: [0.0009, 0.1802, 0.1269, 2.0262, 0.0522, 1.0821],
    sd: [0.1998, 0.0863, 0.3328, 0.8321, 0.2225, 1.0845],
    w: [-0.1343, 0.1073, -0.0776, -0.0129, 0.1184, 0.1344, -0.5226],
    n: 134, cards: 9, offN: 85, offUnder: 64,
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
