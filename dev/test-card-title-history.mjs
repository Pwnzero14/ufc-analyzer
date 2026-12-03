import assert from 'node:assert/strict';
import { cardTitleLookup, matchesCardIdentity, rememberCardTitle, revisedBoutResults } from '../dist/services/card-title-history.js';

const known = cardTitleLookup();
const old = 'UFC Fight Night: Adesanya vs. Magomedov';
const current = 'UFC Fight Night: Adesanya vs. Kopylov';
const dec = Date.parse('2026-12-05');
assert.equal(known(old, dec)?.title, current);
assert.equal(known(current.toLowerCase(), dec), known(old, dec));
assert.equal(known(old, Date.parse('2027-08-01')), undefined);
assert.equal(known(old, NaN), undefined);
assert.equal(known('UFC Fight Night: Other vs. Card', dec), undefined);

const before = {
  event: 'UFC Fight Night: Rivera vs. Park', date: 'Jan. 9, 2027',
  url: 'http://www.ufcstats.com/event-details/aaaa00',
  fighters: [{ f1: 'Alex Rivera', f2: 'Jamie Park' }, { f1: 'Riley Gray', f2: 'Cameron Chen' }],
};
const mid = {...before, event:'UFC Fight Night: Rivera vs. Banks'};
const after = {...mid, event:'UFC Fight Night: Gray vs. Chen'};
const jan = Date.parse('2027-01-09');
const first = rememberCardTitle(null, before);
const second = rememberCardTitle(first, mid);
const third = rememberCardTitle(second, after);
const lookup = cardTitleLookup(third);
assert.equal(lookup(before.event, jan)?.title, after.event);
assert.equal(lookup(mid.event, jan)?.title, after.event);
assert.equal(lookup(after.event, jan), lookup(before.event, jan));
assert.equal(lookup(before.event, Date.parse('2027-03-06')), undefined);
assert.equal(rememberCardTitle(third, after), null);
const separate = rememberCardTitle(first, {...mid, url:'https://ufcstats.com/event-details/bbbb00'}, before);
assert.equal(cardTitleLookup(separate)(before.event, jan), undefined);
const newDate = rememberCardTitle(first, {...mid, date:'2027-01-23'}, before);
assert.equal(cardTitleLookup(newDate)(before.event, jan), undefined);
assert.equal(rememberCardTitle(first, {...mid, url:'https://other.example/event-details/aaaa00'}, before), null);
assert.equal(matchesCardIdentity(lookup(after.event, jan), 'https://ufcstats.com/event-details/aaaa00', '2027-01-09'), true);
assert.equal(matchesCardIdentity(lookup(after.event, jan), 'https://ufcstats.com/event-details/bbbb00', '2027-01-09'), false);

const rows = [
  { event:current, date:'2026-12-05', fighter:'Israel Adesanya', opponent:'Roman Kopylov', propType:'FightTime', result:21 },
  { event:current, date:'2026-12-05', fighter:'Riley Gray', opponent:'Cameron Chen', propType:'SS', result:0 },
  { event:old, date:'2026-12-05', fighter:'Israel Adesanya', opponent:null, propType:'WIN', result:1 },
  { event:old, date:'2026-12-05', fighter:'Israel Adesanya', opponent:'Shara Magomedov', propType:'FightTime', result:null },
  { event:old, date:'2026-12-05', fighter:'Riley Gray', opponent:'Cameron Chen', propType:'SS', result:53 },
];
const resultFor = revisedBoutResults(rows, known, n => n.toLowerCase(), dec + 10_000);
const card = known(old, dec);
assert.equal(resultFor(card, 'Israel Adesanya', 'Shara Magomedov', 'FightTime'), undefined);
assert.equal(resultFor(card, 'Israel Adesanya', 'Roman Kopylov', 'FightTime')?.result, 21);
assert.equal(resultFor(card, 'Israel Adesanya', 'Roman Kopylov', 'WIN'), undefined);
assert.equal(resultFor(card, 'Riley Gray', 'Cameron Chen', 'SS')?.result, 0);
assert.equal(resultFor(card, 'Riley Gray', '', 'SS'), undefined);
assert.equal(revisedBoutResults(rows, known, n => n.toLowerCase(), dec - 1)(card, 'Riley Gray', 'Cameron Chen', 'SS'), undefined);
console.log('OK card rename: same calendar day and event ID, multiple revisions, Riyadh regrouping, and original-opponent grading');
