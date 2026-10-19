// GLOW-UP 549 fixture (dev-only): the Archive's tab row with every group it shows
// on a full backup, to check nothing sits past the edge at laptop width.
//   FIXTURE=archnav VIEW=archive node dev/bp-fixture/shot.js out.png "" 1707
const groups = [
  ['Other', 'other', ['Rule Scoreboard', 'SS Stack Scorecard', 'Season by Bucket', 'You vs the Board', 'Same-Fight Scorecard', 'Engine Backtest', 'Miss Autopsy']],
  ['Forecast', 'forecast', ['Predictions', 'vs Lines', 'vs DK', 'Learning']],
  ['Results', 'results', ['Per-Event', 'AI Accuracy', 'Grading']],
  ['My Bets', 'my-bets', ['Bankroll', 'Placed', 'Parlays', 'CLV']],
  ['Hit Rates', 'hit-rates', ['FP', 'SS', 'TD']],
  ['Model', 'model', ['Calibration', 'Backtest', 'Platform Bias']],
];
const nav = `<div class="data-subnav"><div class="dsn-rail">${groups.map(([g, k, items], gi) => `<div class="dsn-group" data-dgrp="${k}"><span class="dsn-group-label">${g}</span>${items.map((l, i) => `<button class="dsn-chip${gi === 0 && i === 0 ? ' active' : ''}" type="button">${l}</button>`).join('')}</div>`).join('')}</div><div class="dsn-actions"><button class="dsn-action" type="button">⊞ ALL</button><button class="dsn-action" type="button">⊟ NONE</button></div></div>`;
const html = `${nav}<div class="best-picks-section" data-section-id="rule-score" style="margin:0 0 12px"><div class="best-picks-header"><span class="best-picks-title">Rule Scoreboard</span></div><div class="section-body" style="height:200px"></div></div>`;
module.exports = { target: '#cardContainer', html };
