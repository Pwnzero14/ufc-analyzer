import assert from 'node:assert/strict';
import { buildObservations, ctrlBookMove, lwCardFrom, stepLineWatch } from '../dist/services/line-watch.js';

const makeCard = f2 => lwCardFrom({event:'UFC Example: North vs West',date:'2026-12-05',fighters:[{f1:'Avery North',f2}]});
const card = makeCard('Casey West');
const capture = (card, p6, pp, prev, at) => {
  const feed = v => ({fighters:v == null ? [] : [{name:'Avery North',opponent:card.sides[0].opp,line_ctrl:v}]});
  return stepLineWatch(prev,buildObservations({lines_pick6:feed(p6),lines_prizepicks:feed(pp)},card),card,at).state;
};
const read = (s,b,n) => ctrlBookMove(s,card.key,'avery north','Casey West',b,n);
const first = capture(card,2,2.25,null,100), moved = capture(card,2.5,1.75,first,200);
assert.equal(read(first,'p6',2),null);
assert.deepEqual(read(moved,'p6',2.5),{from:2,seconds:30});
assert.deepEqual(read(moved,'pp',1.75),{from:2.25,seconds:-30});
assert.equal(read(null,'p6',2.5),null);
assert.equal(read(moved,'pp',2.5),null);
assert.equal(ctrlBookMove(moved,'another card','avery north','Casey West','p6',2.5),null);
assert.equal(ctrlBookMove(moved,card.key,'avery north','Taylor Hill','p6',2.5),null);
assert.equal(read(capture(card,null,1.75,moved,300),'p6',2.5),null);
const replacement = { ...card, sides:makeCard('Taylor Hill').sides };
const fresh = capture(replacement,3,2,moved,400);
assert.equal(ctrlBookMove(fresh,card.key,'avery north','Taylor Hill','p6',3),null);
assert.equal(fresh.keys['avery north|ctrl|pp'].open,2);
console.log('Control book movement: separate books, first capture, stale line, missing book, card and opponent changes passed.');
