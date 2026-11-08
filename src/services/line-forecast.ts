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
  // 734: refit on the 11-08 backup (9 cards) for the new TD formula. The new
  // pre-line number already sits 0.29 from DK's opener (was 0.37); a book 15%+
  // above the held-out forecast went under 61/88 (69%, was 62/96 on the old formula).
  TD: {
    mu: [0.0036, 0.1637, 0.1466, 2.1956, 0.0172, 0.8491],
    sd: [0.1895, 0.0957, 0.3537, 0.7314, 0.1302, 0.6167],
    w: [0.1595, 0.1066, -0.0967, 0.066, 0.0752, 0.0768, 0.0173],
    n: 116, cards: 9, offN: 88, offUnder: 61,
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
