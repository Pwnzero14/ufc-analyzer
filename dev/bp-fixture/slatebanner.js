// ── Slate Check + the three stat tiles (dev-only) ────────────────────────────
// slate.js's #qaPanel plus #modelHealthWidget filled the way the TS fills it
// (src/analyzer.ts ~10050–10130: setTileStatus + values), from the 10-02 board
// in Abdi's screenshot (55% / +37% / 27 of 28). Shoots the whole
// #slateStatusBanner:  VIEW=all FIXTURE=slatebanner node dev/bp-fixture/shot.js out.png
const slate = require('./slate.js');
const tiles = `
  <div class="mh-stat mh-tile mh-warn" id="mhTileHit">
    <span class="mh-label">Calibrated Hit Rate</span>
    <span class="mh-value" id="mhHitRate">55%</span>
    <div class="mh-meter" aria-hidden="true">
      <div class="mh-meter-fill" id="mhHitFill" style="width:55%"></div>
      <span class="mh-meter-be" title="Breakeven 52.4% (−110)"></span>
    </div>
    <span class="mh-trend" id="mhHitTrend">+2.6 pts vs 52.4% breakeven</span>
  </div>
  <div class="mh-stat mh-tile mh-good" id="mhTileEdge">
    <span class="mh-label">Top Edge</span>
    <span class="mh-value" id="mhTopEdge">+37%</span>
    <span class="mh-trend" id="mhTopEdgeTrend">Eric Nolan · FP-UNDER</span>
  </div>
  <div class="mh-stat mh-tile mh-info" id="mhTileCov">
    <span class="mh-label">Actionable Leans</span>
    <span class="mh-value" id="mhCoverage">27</span>
    <div class="mh-meter" aria-hidden="true">
      <div class="mh-meter-fill mh-meter-fill-cov" id="mhCoverageFill" style="width:96%"></div>
    </div>
    <span class="mh-trend" id="mhCoverageTrend">of 28 fighters with leans</span>
  </div>`;
module.exports = [
  { ...slate, shoot: '#slateStatusBanner' },
  { target: '#modelHealthWidget', html: tiles, shoot: '#slateStatusBanner' },
];
