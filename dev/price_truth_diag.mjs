// PASS 762 — PRICE TRUTH: does the side DraftKings prices as likelier win?
//
// DraftKings posts odds on each side of a prop line (SS over 42.5 at -150, under +120).
// From 762 the archive keeps those odds on each DK row (overOdds / underOdds). This reads
// a storage backup and grades "follow the priced side":
//   1. on DraftKings' own line, by how strongly it is priced;
//   2. on every other book's line for the same fighter and stat (the pick'em books hang
//      the line flat), split by whether that line is the same, friendlier or tougher for
//      the priced side;
// each against simply taking the under on the same legs. Run after ~3 cards of logging:
//
//   node dev/price_truth_diag.mjs path/to/ufc-storage-backup-….json
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('usage: node dev/price_truth_diag.mjs <backup.json>'); process.exit(1); }
const raw = JSON.parse(readFileSync(file, 'utf8'));
const storage = raw.storage || raw;
let rows = storage.prop_archive_v1 || [];
if (typeof rows === 'string') rows = JSON.parse(rows);

const imp = (a) => (a > 0 ? 100 / (a + 100) : -a / (-a + 100));
const norm = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[^a-z]/g, '');
const key = (r) => `${norm(r.event)}|${norm(r.fighter)}|${r.propType}`;
const graded = (r) => r.line != null && Number.isFinite(r.result) && r.result !== r.line;

// The priced read per fighter, card and stat.
const priced = new Map();
for (const r of rows) {
  if (r.platform !== 'draftkings_sportsbook' || r.overOdds == null || r.underOdds == null || r.line == null) continue;
  const po = imp(r.overOdds), pu = imp(r.underOdds);
  const pOver = po / (po + pu); // no-vig
  priced.set(key(r), { line: r.line, pOver, side: pOver > 0.5 ? 'over' : pOver < 0.5 ? 'under' : null, edge: Math.abs(pOver - 0.5) });
}
if (!priced.size) { console.log('No DraftKings rows with prices yet (logging starts with pass 762).'); process.exit(0); }

const tab = new Map();
const bump = (k, hit, under, card) => { const o = tab.get(k) || { n: 0, hit: 0, under: 0, cards: new Set() }; o.n++; o.hit += hit ? 1 : 0; o.under += under ? 1 : 0; o.cards.add(card); tab.set(k, o); };
const band = (e) => (e >= 0.15 ? 'C 65%+' : e >= 0.08 ? 'B 58-65%' : e >= 0.03 ? 'A 53-58%' : null);
for (const r of rows) {
  if (!graded(r)) continue;
  const p = priced.get(key(r));
  if (!p || !p.side) continue;
  const b = band(p.edge);
  if (!b) continue; // priced near even: no read
  const went = r.result > r.line ? 'over' : 'under';
  const hit = went === p.side, under = went === 'under';
  if (r.platform === 'draftkings_sportsbook') {
    bump(`1 DK own line      | ${r.propType.padEnd(9)} | ${p.side.padEnd(5)} | ${b}`, hit, under, r.event);
    bump(`1 DK own line      | ALL       | ${p.side.padEnd(5)} | all`, hit, under, r.event);
    continue;
  }
  if (r.propType.startsWith('Fantasy')) continue;
  // friendlier = an easier line for the priced side than DraftKings' own.
  const rel = r.line === p.line ? 'same line' : (p.side === 'over' ? r.line < p.line : r.line > p.line) ? 'friendlier' : 'tougher  ';
  bump(`2 other books      | ${r.propType.padEnd(9)} | ${p.side.padEnd(5)} | ${rel}`, hit, under, r.event);
  bump(`2 other books      | ALL       | ${p.side.padEnd(5)} | ${rel}`, hit, under, r.event);
  bump(`3 by book          | ${String(r.platform).padEnd(9)} | ${p.side.padEnd(5)} | ${rel}`, hit, under, r.event);
}
console.log(`${priced.size} priced DraftKings lines.\n`);
console.log('where              | stat/book | priced side | split      |    n cards | priced side hit | always-under');
for (const [k, o] of [...tab].sort()) {
  console.log(`${k.padEnd(52)} | ${String(o.n).padStart(4)} ${String(o.cards.size).padStart(5)} | ${`${o.hit}/${o.n} (${Math.round(100 * o.hit / o.n)}%)`.padEnd(15)} | ${Math.round(100 * o.under / o.n)}%`);
}
console.log('\nRead it like this: a priced OVER that hits well above 50% on the other books\' same or friendlier line is the edge the leans cannot find from stats. A priced UNDER only matters where it beats always-under.');
