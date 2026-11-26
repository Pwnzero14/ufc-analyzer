import assert from 'node:assert/strict';
import { clearedRound, readRoundSplits } from '../dist/analyzer/round-clear.js';
const row = (n, ss, td, ctrl) => '<tr><th>Round ' + n + '</th></tr><tr>' +
  Array.from({length: 10}, (_, i) => '<td><p>' + ({2:ss,5:td,9:ctrl}[i] ?? '-') +
    '</p><p>' + ({2:'7 of 9',5:'0 of 2',9:'0:00'}[i] ?? '-') + '</p></td>').join('') + '</tr>';
const table = row(1, '10 of 20', '0 of 2', '1:40') + row(2, '8 of 20', '2 of 2', '0:55');
const h = {round: 2, splits: readRoundSplits(table, 0)};
assert.equal(clearedRound(h, 'ss', 18, 10), 'Cleared R2');
assert.equal(clearedRound(h, 'td', 2, 1.5), 'Cleared R2');
assert.equal(clearedRound(h, 'ctrl', 155, 150), 'Cleared R2');
assert.equal(clearedRound(h, 'ctrl', 155, 155), '');
assert.equal(clearedRound(h, 'ctrl', 155, 175), '');
assert.equal(clearedRound(h, 'ss', 18, null), '');
assert.equal(clearedRound(h, 'ss', 15, 10), 'Round unknown');
assert.equal(clearedRound({round: 1}, 'ctrl', 71, 70), 'Cleared R1');
assert.equal(clearedRound({round: 5}, 'ctrl', 171, 70), 'Round unknown');
assert.equal(clearedRound({round: 2, sigStrR1: 10}, 'ss', 18, 10), 'Cleared R2');
assert.equal(clearedRound({round: 2, splits: readRoundSplits(table, 1)}, 'ss', 14, 6), 'Cleared R1');
const gap = readRoundSplits(row(1, '3 of 7', '0 of 1', '-') + row(3, '8 of 9', '3 of 3', '1:01'), 0);
assert.equal(gap[1], null);
assert.equal(gap[0].ctrl, null);
assert.equal(clearedRound({round: 3, splits: gap}, 'ss', 15, 10), 'Round unknown');
console.log('Round clear: historical thresholds, both sides, missing splits and clocks passed.');
