// GLOW-UP 546 fixture: the SS STACKS strip with sample lines (not a real card).
const leg = (n, line, bk, shop, lean, cold) => `<button class="ssk-leg"><b class="ssk-dir">▲</b> ${n} <span class="ssk-line">${line}</span><i>${bk}</i>${shop ? `<span class="ssk-shop">${shop}</span>` : ''}<span class="ssk-lean${lean ? ' on' : ''}">${lean ? `lean ▲ ${lean}` : 'no lean'}</span>${cold ? `<span class="ssk-cold">❄ ${cold}</span>` : ''}</button>`;
const fight = (name, strong, legs, fin, dist) => `<div class="ssk-fight${strong ? ' strong' : ''}"><div class="ssk-head"><span class="ssk-name">${name}</span><span class="ssk-tier">${strong ? 'STACK' : 'LEAN STACK'}</span></div><div class="ssk-legs">${legs}</div><div class="ssk-meter"><span class="ssk-k">finish rate</span><span class="ssk-bar"><span style="width:${fin}%"></span></span><b>${fin}%</b>${dist ? `<span class="ssk-dist">DK distance ${dist}%</span>` : ''}</div></div>`;
module.exports = `<div style="padding:16px;max-width:1180px"><div class="bp-ss-stacks"><div class="ssk-label">⇈ SS STACKS <i>3</i><span class="ssk-sub">both fighters over · past hits 14/29, strong 11/20, any fight 48/177</span></div><div class="ssk-grid">`
  + fight('Jourdain vs Ige', true, leg('Jourdain', 48.5, 'P6', 'PP 46.5', 74) + leg('Ige', 52.5, 'P6', '', 0), 31, 64)
  + fight('Soriano vs Pinas', true, leg('Soriano', 39.5, 'P6', '', 0) + leg('Pinas', 41.5, 'P6', 'UD 40.5', 0), 38, 0)
  + fight('Garcia vs Musasa', false, leg('Garcia', 44.5, 'P6', '', 0) + leg('Musasa', 36.5, 'P6', '', 0, '1.2Y'), 44, 51)
  + `</div></div></div>`;
