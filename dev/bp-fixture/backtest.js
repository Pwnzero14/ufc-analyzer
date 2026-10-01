// ── Engine Backtest section fixture (dev-only) ──────────────────────────────
// The un-run state of the GLOW-UP 510 section; clicking ▶ RUN BACKTEST in the
// preview runs the real runner (empty archive there → 0 lines).
//   FIXTURE=backtest VIEW=archive PROBE='...' node dev/bp-fixture/shot.js out.png
const html = `<div class="best-picks-section" data-section-id="engine-backtest"><div class="best-picks-header"><span class="best-picks-title">Engine Backtest</span><span class="section-chevron">▼</span></div><div class="section-body"><div class="bt-host"><div class="bt-intro">Replays the 🎲 Probability Engine on every settled SS, R1 SS, TD, KD and FP line in the archive, using only fights dated <b>before</b> each card, and grades its P(over) against the result. Takes a few seconds.<button class="bt-run" data-engine-bt="1">▶ RUN BACKTEST</button></div></div></div></div>`;
module.exports = { target: '#cardContainer', html };
