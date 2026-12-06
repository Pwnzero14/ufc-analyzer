// GLOW-UP 665 · fightPageFinal against the page shapes UFCStats serves on fight night.
// Run after a build: node dev/fight-page-check.mjs (exits 1 on a failure).
import { fightPageFinal, fightPageStatuses, fightPageRows } from '../dist/services/fight-page.js';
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

// PASS 1113 · fightPageRows finds each table by its contents. The Nov. 2026 layout
// puts a header <tbody> ("Round 1") ahead of each round's data, which made the
// settle read every round 1 strike as 0 (Adesanya vs. Kopylov, Dec. 5, 2026).
const p2 = (a, b) => `<p class="b-fight-details__table-text"> ${a} </p><p class="b-fight-details__table-text"> ${b} </p>`;
const tr = (cols) => `<tr class="b-fight-details__table-row">${cols.map(c => `<td class="b-fight-details__table-col">${p2(c[0], c[1])}</td>`).join('')}</tr>`;
const TOT_H = '<thead><tr><th>Fighter</th><th>KD</th><th>Sig. str.</th><th>Sig. str. %</th><th>Total str.</th><th>Td %</th><th>Td %</th><th>Sub. att</th><th>Rev.</th><th>Ctrl</th></tr></thead>';
const SIG_H = '<thead><tr><th>Fighter</th><th>Sig. str</th><th>Sig. str. %</th><th>Head</th><th>Body</th><th>Leg</th><th>Distance</th><th>Clinch</th><th>Ground</th></tr></thead>';
const totRow = (ss, r) => tr([['Israel Adesanya', 'Roman Kopylov'], ['0', '0'], ss, ['56%', '47%'], ss, ['0 of 0', `${r} of 6`], ['---', '83%'], ['0', '0'], ['0', '0'], ['0:00', '1:52']]);
const sigRow = tr([['Israel Adesanya', 'Roman Kopylov'], ['114 of 202', '76 of 159'], ['56%', '47%'], ['40 of 110', '47 of 113'], ['31 of 41', '23 of 37'], ['43 of 51', '6 of 9'], ['111 of 199', '64 of 144'], ['3 of 3', '7 of 8'], ['0 of 0', '5 of 7']]);
const head = (n) => `<tbody class="b-fight-details__table-row_type_head"><tr><th class="b-fight-details__table-col" colspan="10">Round ${n}</th></tr></tbody>`;
const newLayout = `<table style="width: 745px">${TOT_H}<tbody>${totRow(['114 of 202', '76 of 159'], 5)}</tbody></table>
<table class="b-fight-details__table js-fight-table">${TOT_H}${head(1)}<tbody>${totRow(['19 of 28', '7 of 20'], 0)}</tbody>${head(2)}<tbody>${totRow(['20 of 30', '15 of 30'], 1)}</tbody></table>
<table style="width: 745px">${SIG_H}<tbody>${sigRow}</tbody></table>
<table class="b-fight-details__table js-fight-table">${SIG_H}${head(1)}<tbody>${sigRow}</tbody></table>`;
const oldLayout = `<table>${TOT_H}<tbody>${totRow(['114 of 202', '76 of 159'], 5)}</tbody></table>
<table class="b-fight-details__table js-fight-table">${TOT_H}<tbody>${totRow(['19 of 28', '7 of 20'], 0)}${totRow(['20 of 30', '15 of 30'], 1)}</tbody></table>
<table>${SIG_H}<tbody>${sigRow}</tbody></table>`;
const cellsOf = (row) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
let rowsOk = 0;
const rowCases = [['header <tbody> per round', newLayout], ['one <tbody> for all rounds', oldLayout]];
for (const [name, html] of rowCases) {
  const r = fightPageRows(html);
  const got = [cellsOf(r.totals)[2], cellsOf(r.r1)[2], cellsOf(r.sig)[4], cellsOf(r.sig)[5]].join(' | ');
  const want = '114 of 202 76 of 159 | 19 of 28 7 of 20 | 31 of 41 23 of 37 | 43 of 51 6 of 9';
  console.log(got === want ? 'PASS' : 'FAIL', 'rows:', name, got);
  if (got === want) rowsOk++;
}
if (ok !== cases.length || rowsOk !== rowCases.length) process.exit(1);
