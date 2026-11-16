// 818 · Writes src/data/senses-fights.ts: every UFC fight of each fighter active since
// 2024, with what the fighter cache doesn't keep: strikes landed in each of the first
// three rounds (his and the opponent's), takedown attempts for and against, control, and
// height / reach / birth date (and the name as UFCStats spells it, for the brain's identity tags). The round 1 SS and control models (services/senses.ts) read it.
// Source: the public daily UFCStats copy (github.com/Greco1899/scrape_ufc_stats).
//   node dev/build-senses.mjs [dir with the four CSVs] [--all out.json]
// --all also writes every fighter's fights since 2007 as JSON (the offline lab trains on it).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAW = 'https://raw.githubusercontent.com/Greco1899/scrape_ufc_stats/main/';
const args = process.argv.slice(2);
const allAt = args.indexOf('--all');
const allOut = allAt >= 0 ? args.splice(allAt, 2)[1] : null;
const src = args[0] || null;
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'senses-fights.ts');
const ACTIVE_FROM = '2024-01-01';

// Same key as sensesKey in services/senses.ts.
const key = (n) => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

async function read(name) {
  if (src) return fs.readFileSync(path.join(src, name), 'utf8');
  const r = await fetch(RAW + name);
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
  return r.text();
}
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i].trim()])));
}
const bout = (s) => s.replace(/\s+/g, ' ').trim();
const xOf = (s) => { const m = /^(\d+) of (\d+)$/.exec(String(s)); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
const secs = (s) => { const m = /^(\d+):(\d+)$/.exec(String(s)); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
const iso = (s) => { const d = new Date(`${s} UTC`); return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : null; };

const dates = new Map(parseCsv(await read('ufc_event_details.csv')).map(r => [r.EVENT, iso(r.DATE)]));
// Only five-minute-round fights (3 or 5 rounds), like every line the model is scored on.
const results = new Map();
for (const r of parseCsv(await read('ufc_fight_results.csv'))) {
  const tf = String(r['TIME FORMAT']);
  const sched = tf.startsWith('3 Rnd (5') ? 3 : tf.startsWith('5 Rnd (5') ? 5 : 0;
  const rd = Number(r.ROUND);
  if (!sched || !Number.isFinite(rd) || !/^\d+:\d+$/.test(r.TIME)) continue;
  const names = bout(r.BOUT).split(' vs. '), o = String(r.OUTCOME).split('/');
  const win = names.length === 2 && o.length === 2 ? { [key(names[0])]: o[0], [key(names[1])]: o[1] } : {};
  results.set(`${r.EVENT}|${bout(r.BOUT)}`, { sched, secs: (rd - 1) * 300 + secs(r.TIME), win });
}
const shown = new Map(); // fighter key -> the name as UFCStats spells it
const per = new Map(); // event|bout -> { fighter key: totals }
for (const r of parseCsv(await read('ufc_fight_stats.csv'))) {
  const k = `${r.EVENT}|${bout(r.BOUT)}`;
  if (!r.FIGHTER || !results.has(k)) continue;
  const m = per.get(k) || {};
  const f = key(r.FIGHTER);
  if (!shown.has(f)) shown.set(f, r.FIGHTER.replace(/\s+/g, ' ').trim());
  const d = m[f] || (m[f] = { ss: 0, td: 0, tda: 0, ctrl: 0, r: [0, 0, 0] });
  const [s] = xOf(r['SIG.STR.']), [t, ta] = xOf(r.TD);
  d.ss += s; d.td += t; d.tda += ta; d.ctrl += secs(r.CTRL);
  const rm = /^Round (\d)/.exec(r.ROUND);
  if (rm && Number(rm[1]) <= 3) d.r[Number(rm[1]) - 1] += s;
  per.set(k, m);
}
const inch = (v) => { const m = /^(\d+)' (\d+)/.exec(String(v || '')); return m ? Number(m[1]) * 12 + Number(m[2]) : null; };
const tott = new Map();
for (const r of parseCsv(await read('ufc_fighter_tott.csv'))) {
  const rc = /^(\d+)/.exec(String(r.REACH || ''));
  tott.set(key(r.FIGHTER), { h: inch(r.HEIGHT), r: rc ? Number(rc[1]) : null, b: r.DOB && r.DOB !== '--' ? iso(r.DOB) : null });
}
// One row per fighter per fight (see SensesRow in services/senses.ts):
// [yyyymmdd, rounds scheduled, seconds fought, won, SS, opp SS, TD, TD attempts, opp TD,
//  opp TD attempts, control seconds, R1 SS, R2 SS, R3 SS, opp R1 SS, opp R2 SS, opp R3 SS,
//  opp control seconds]
const fights = new Map();
for (const [k, m] of per) {
  const names = Object.keys(m), event = k.split('|')[0], R = results.get(k), date = dates.get(event);
  if (names.length !== 2 || !date) continue;
  for (let i = 0; i < 2; i++) {
    const me = m[names[i]], op = m[names[1 - i]];
    if (!fights.has(names[i])) fights.set(names[i], []);
    fights.get(names[i]).push([Number(date.replace(/-/g, '')), R.sched, R.secs, R.win[names[i]] === 'W' ? 1 : 0,
      me.ss, op.ss, me.td, me.tda, op.td, op.tda, me.ctrl, ...me.r, ...op.r, op.ctrl]);
  }
}
const pack = (minDate) => {
  const o = {};
  const cut = Number(minDate.replace(/-/g, ''));
  for (const [f, list] of fights) {
    list.sort((a, b) => a[0] - b[0]);
    if (list[list.length - 1][0] < cut) continue;
    const t = tott.get(f) || {};
    o[f] = { n: shown.get(f) ?? null, h: t.h ?? null, r: t.r ?? null, b: t.b ?? null, f: list };
  }
  return o;
};
const latest = [...dates.values()].filter(Boolean).sort().pop();
if (allOut) fs.writeFileSync(allOut, JSON.stringify({ asOf: latest, fighters: pack('2007-01-01') }));
const rows = pack(ACTIVE_FROM);
const body = `// Generated by dev/build-senses.mjs on ${new Date().toISOString().slice(0, 10)} (UFCStats through ${latest}). Do not edit by hand.
// Every UFC fight of each fighter active since ${ACTIVE_FROM}, keyed by sensesKey(name). Row layout: services/senses.ts SensesRow.
import type { SensesData } from '../services/senses.js';
const D: SensesData = { asOf: '${latest}', fighters: ${JSON.stringify(rows)} };
export default D;
`;
fs.writeFileSync(out, body);
console.log(`senses-fights: ${Object.keys(rows).length} fighters, ${Object.values(rows).reduce((a, x) => a + x.f.length, 0)} fights, UFCStats through ${latest} -> ${out} (${Math.round(body.length / 1024)} KB)`);
