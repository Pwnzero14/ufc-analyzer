// MODEL v100 · checks oddsHistoryRows (services/odds-history-key.ts): a book spelling with a
// hyphen or a space where the closing-odds file has the other still finds the fighter.
// Run after `npm run build`:
//   node dev/test-odds-history-key.mjs
import assert from 'node:assert/strict';
import { oddsHistoryRows } from '../dist/services/odds-history-key.js';
import { sensesKey } from '../dist/services/senses.js';
import ODDS from '../dist/data/odds-history.js';

const A = [[20260509, 0.6]], B = [[20260613, 0.4]], C = [[20261003, 0.5]], X = [[20260101, 0.3]], Y = [[20260102, 0.7]];
const file = { fighters: { 'waldo cortes acosta': A, 'kai karafrance': B, 'casey oneill': C, 'jean paul x': X, 'jeanpaul x': Y } };

// The file's own key still comes first.
assert.equal(oddsHistoryRows(file, 'Casey O’Neill'), C);
assert.equal(oddsHistoryRows(file, "Casey O'Neill"), C);
assert.equal(oddsHistoryRows(file, 'Waldo Cortes Acosta'), A);
// A hyphen where the file has a space, and a space where it has a hyphen.
assert.equal(sensesKey('Waldo Cortes-Acosta'), 'waldo cortesacosta');
assert.equal(oddsHistoryRows(file, 'Waldo Cortes-Acosta'), A);
assert.equal(oddsHistoryRows(file, 'Kai Kara France'), B);
assert.equal(oddsHistoryRows(file, 'Kai Kara-France'), B);
// Letters two fighters share match neither (but each still finds itself by its own key).
assert.equal(oddsHistoryRows(file, 'Jean Paul-X'), undefined);
assert.equal(oddsHistoryRows(file, 'Jean Paul X'), X);
assert.equal(oddsHistoryRows(file, 'Jean-Paul X'), Y);
// Not in the file, or no letters at all.
assert.equal(oddsHistoryRows(file, 'Nobody Here'), undefined);
assert.equal(oddsHistoryRows(file, ''), undefined);
assert.equal(oddsHistoryRows(file, '---'), undefined);

// The real file: every two-word-or-longer key, spelled with a hyphen where it has a space,
// finds the same rows, and no two keys share their letters.
const keys = Object.keys(ODDS.fighters);
const letters = new Map();
for (const k of keys) letters.set(k.replace(/[^a-z]/g, ''), (letters.get(k.replace(/[^a-z]/g, '')) || 0) + 1);
assert.equal([...letters.values()].filter(n => n > 1).length, 0, 'two fighters in the file share their letters');
let tried = 0;
for (const k of keys) {
  if (!k.includes(' ')) continue;
  const hyph = k.replace(/ (?=\S+$)/, '-'); // "waldo cortes acosta" -> "waldo cortes-acosta"
  assert.equal(oddsHistoryRows(ODDS, hyph), ODDS.fighters[k], hyph);
  tried++;
}
assert.ok(tried > 500, `only ${tried} keys tried`);

console.log(`✓ closing-odds lookup: own key first, hyphen or space either way, shared letters match neither (${tried} real names)`);
