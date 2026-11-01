// GLOW-UP 665 · fightPageFinal against the page shapes UFCStats serves on fight night.
// Run after a build: node dev/fight-page-check.mjs (exits 1 on a failure).
import { fightPageFinal, fightPageStatuses } from '../dist/services/fight-page.js';
const page = ({ st = ['W', 'L'], method = 'KO/TKO', round = '3', time = '2:14', sig = ['47 of 98', '30 of 80'], tot = ['60 of 115', '41 of 95'], tbody = true }) => `
<div class="b-fight-details__persons clearfix">
 <div class="b-fight-details__person"><i class="b-fight-details__person-status b-fight-details__person-status_style_green"> ${st[0]} </i>
  <h3 class="b-fight-details__person-name"><a class="b-link b-fight-details__person-link" href="http://www.ufcstats.com/fighter-details/aaa"> Jean Lebosnoyani </a></h3></div>
 <div class="b-fight-details__person"><i class="b-fight-details__person-status b-fight-details__person-status_style_none"> ${st[1]} </i>
  <h3 class="b-fight-details__person-name"><a class="b-link b-fight-details__person-link" href="http://www.ufcstats.com/fighter-details/bbb"> Rustam Hasanov </a></h3></div>
</div>
<p class="b-fight-details__text">
 <i class="b-fight-details__text-item_first"><i class="b-fight-details__label"> Method: </i><i style="font-style: normal"> ${method} </i></i>
 <i class="b-fight-details__text-item"><i class="b-fight-details__label"> Round: </i> ${round} </i>
 <i class="b-fight-details__text-item"><i class="b-fight-details__label"> Time: </i> ${time} </i>
</p>
${tbody ? `<table class="b-fight-details__table"><thead><tr><th>Fighter</th></tr></thead><tbody class="b-fight-details__table-body"><tr class="b-fight-details__table-row">
 <td class="b-fight-details__table-col l-page_align_left"><p class="b-fight-details__table-text"><a href="http://www.ufcstats.com/fighter-details/aaa"> Jean Lebosnoyani </a></p><p class="b-fight-details__table-text"><a href="x"> Rustam Hasanov </a></p></td>
 <td class="b-fight-details__table-col"><p class="b-fight-details__table-text"> 1 </p><p class="b-fight-details__table-text"> 0 </p></td>
 <td class="b-fight-details__table-col"><p class="b-fight-details__table-text"> ${sig[0]} </p><p class="b-fight-details__table-text"> ${sig[1]} </p></td>
 <td class="b-fight-details__table-col"><p class="b-fight-details__table-text"> 47% </p><p class="b-fight-details__table-text"> 37% </p></td>
 <td class="b-fight-details__table-col"><p class="b-fight-details__table-text"> ${tot[0]} </p><p class="b-fight-details__table-text"> ${tot[1]} </p></td>
 <td class="b-fight-details__table-col"><p class="b-fight-details__table-text"> 1 of 2 </p><p class="b-fight-details__table-text"> 0 of 3 </p></td>
</tr></tbody></table>` : ''}`;
const cases = [
  ['complete KO', page({}), true],
  ['decision', page({ method: 'Decision - Unanimous', round: '3', time: '5:00' }), true],
  ['no W/L yet', page({ st: [' ', ' '] }), false],
  ['no method yet', page({ method: ' ' }), false],
  ['zero stats table', page({ sig: ['0 of 0', '0 of 0'], tot: ['0 of 0', '0 of 0'] }), false],
  ['dash stats', page({ sig: ['---', '---'], tot: ['---', '---'] }), false],
  ['no stats table', page({ tbody: false }), false],
  ['12-second KO, zero attempts', page({ round: '1', time: '0:12', sig: ['0 of 0', '0 of 0'], tot: ['0 of 0', '0 of 0'] }), true],
  ['draw', page({ st: ['D', 'D'], method: 'Decision - Split', time: '5:00' }), true],
  ['no contest', page({ st: ['N', 'N'], method: 'Overturned', round: '2', time: '1:00' }), true],
  ['half-posted, the F8 shape', page({ st: [' ', ' '], method: ' ', sig: ['0 of 0', '0 of 0'], tot: ['0 of 0', '0 of 0'] }), false],
];
let ok = 0;
for (const [name, html, want] of cases) { const got = fightPageFinal(html); console.log(got === want ? 'PASS' : 'FAIL', name, got, fightPageStatuses(html).join('')); if (got === want) ok++; }
console.log(`${ok}/${cases.length}`);
if (ok !== cases.length) process.exit(1);
