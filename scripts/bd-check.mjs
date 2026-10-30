// GLOW-UP 615 · checks a breakdowns/notes.json before the extension reads it.
//   node scripts/bd-check.mjs [breakdowns/notes.json]
// Prints the card, the fights and signals it found, and anything that would keep
// the analyzer from showing it (the same rules the extension applies).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const file = process.argv[2] || 'breakdowns/notes.json';
const dist = (f) => import(pathToFileURL(path.resolve('dist/services', f)).href);
const { bdNotesProblems } = await dist('breakdowns.js');
const { fnNormName } = await dist('fight-night.js');
const { lwSameFighter } = await dist('line-watch.js');
let doc;
try {
  doc = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`✗ ${file}: ${e.message}`);
  process.exit(1);
}
const problems = bdNotesProblems(doc);
const card = doc?.card || {};
const fights = Array.isArray(doc?.fights) ? doc.fights : [];
const sigs = fights.reduce((n, f) => n + (Array.isArray(f.signals) ? f.signals.length : 0), 0);
const scouts = fights.reduce((n, f) => n + (Array.isArray(f.scout) ? f.scout.length : 0), 0);
console.log(`${card.event || '?'} [${card.key || '?'}] · ${fights.length} fights · ${sigs} signals · ${(doc?.sources || []).length} sources${scouts ? ` · ${scouts} scout reads (${doc?.scoutSource?.name || '?'}; these move leans)` : ''} · at ${doc?.at || '?'}`);
try {
  const roster = JSON.parse(fs.readFileSync(path.join(path.dirname(file), 'card.json'), 'utf8'));
  if (roster.key && roster.key !== card.key) problems.push(`card.key "${card.key}" doesn't match card.json's "${roster.key}"`);
  const names = (roster.bouts || []).flatMap((b) => [b.f1, b.f2]).map(String);
  for (const f of fights) for (const n of [f.f1, f.f2]) {
    if (!names.length || names.some((c) => fnNormName(c) === fnNormName(n))) continue;
    const near = names.find((c) => lwSameFighter(fnNormName(c), fnNormName(n)));
    if (near) console.log(`  · ${n}: the card spells it "${near}" (the app matches it anyway)`);
    else problems.push(`${n} isn't on the card (check the spelling, or leave the fight out)`);
  }
} catch { /* no card.json yet: skip the roster check */ }
if (problems.length) {
  for (const p of problems) console.log(`  ✗ ${p}`);
  process.exit(1);
}
console.log('✓ ready: the laptop picks it up within 2 minutes (the phone with its next sync)');
