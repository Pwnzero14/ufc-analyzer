// GLOW-UP 668 fixture: the CORRELATED PAIRS strip as the 668 code draws it,
// with Moicano vs. Nolan (10-31) lines and each fighter's record before that card.
const row = (i, u, ul, o, ol, why, both, plus) => `<div class="tgt-row"><button class="ssk-leg cfp-leg cfp-fp"><span class="fpt-rank">#${i}</span><b class="cfp-u">▼</b> ${u} FP <span class="cfp-ul">${ul}</span><i>P6</i><span class="cfp-plus">+</span><b class="cfp-o">▲</b> ${o} FP <span class="cfp-ol">${ol}</span><i>P6</i><span class="cfp-why">${why}</span><span class="ssk-lean on">both ${both}%</span></button>${plus}</div>`;
const add = '<button class="tgt-add">+</button>';
module.exports = `<div style="padding:16px;max-width:760px"><div class="bp-ss-stacks bp-cfp"><div class="ssk-label">⛓ CORRELATED PAIRS <i>5</i><span class="ssk-sub">fav FP under + opponent's best over (FP/SS/TD) · past both hit: FP 34%, SS 26%, TD 21%</span></div><div class="ssk-legs cfp-legs">`
  + row(1, 'Moicano', 82.5, 'Nolan', 79.5, 'rides on Nolan winning · under 7/7 in his losses · Nolan finishes 3/6 wins · vs SS 22%', 44, add)
  + row(2, 'Lee', 81.5, 'Erosa', 68.5, 'rides on Erosa winning · under 2/2 in his losses · Erosa finishes 7/10 wins · vs SS 26%', 39, add)
  + row(3, 'Durden', 77.5, 'Osbourne', 62.5, 'rides on Osbourne winning · under 9/9 in his losses · Osbourne finishes 4/6 wins · vs SS 21%', 37, add)
  + row(4, 'Sezinando', 85.5, 'Berggren', 67.5, 'rides on Berggren winning · under 1/1 in his losses', 37, add)
  + row(5, 'Lebosnoyani', 85.5, 'Hasanov', 64.5, 'rides on Hasanov winning · Hasanov finishes 0/1 wins', 35, add)
  + `</div></div></div>`;
