// PASS 747 — does Underdog's discounted side hit more often?
//
// Underdog pays less on the side it thinks is likelier (0.83x higher, 1.08x lower).
// From 747 the archive keeps those multipliers on each UD row (overMult / underMult).
// This reads a storage backup and grades, per stat, the side UD discounted against
// the standard 1x/1x rows. Run after ~4 cards of logging:
//
//   node dev/ud_mult_diag.mjs path/to/ufc-storage-backup-….json
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('usage: node dev/ud_mult_diag.mjs <backup.json>'); process.exit(1); }
const raw = JSON.parse(readFileSync(file, 'utf8'));
const storage = raw.storage || raw;
let rows = storage.prop_archive_v1 || [];
if (typeof rows === 'string') rows = JSON.parse(rows);

const by = new Map();
const bump = (k, f) => { const o = by.get(k) || { n: 0, hit: 0, under: 0, cards: new Set() }; f(o); by.set(k, o); };
for (const r of rows) {
  if (r.platform !== 'underdog' || r.line == null || !Number.isFinite(r.result) || r.result === r.line) continue;
  if (r.overMult == null && r.underMult == null) continue;
  const om = r.overMult ?? 1, um = r.underMult ?? 1;
  const went = r.result > r.line ? 'over' : 'under';
  const fav = om < um ? 'over' : um < om ? 'under' : null; // the side UD pays less on
  const key = `${r.propType} ${fav ? 'discounted ' + fav : 'standard'}`;
  bump(key, (o) => { o.n++; o.cards.add(r.event); if (fav ? went === fav : false) o.hit++; if (went === 'under') o.under++; });
}
console.log('stat / UD pricing         n  cards  discounted side hit  under rate');
for (const [k, o] of [...by].sort()) {
  const hit = k.includes('discounted') ? `${o.hit}/${o.n} (${Math.round(100 * o.hit / o.n)}%)` : '-';
  console.log(`${k.padEnd(24)} ${String(o.n).padStart(4)} ${String(o.cards.size).padStart(6)}  ${hit.padEnd(19)}  ${Math.round(100 * o.under / o.n)}%`);
}
if (!by.size) console.log('No UD rows with multipliers yet (logging starts with pass 747).');
