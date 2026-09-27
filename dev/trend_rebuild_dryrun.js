/*
 * OFFLINE DRY RUN of the MODEL v58 trend rebuild, against a real storage backup.
 * Writes nothing.
 *
 * runLearningCycle graded each prediction against the FIRST settled archive row
 * for the fighter from ANY event, so a card was routinely scored against the
 * fighter's previous fight (Ribovics at UFC 330: logged 4 SS — the Gamrot fight —
 * against a real 63). This replays every logged event with event-scoped rows and
 * prints what the per-fighter trends become.
 *
 *   node dev/trend_rebuild_dryrun.js ["<ufc-storage-backup-*.json>"] ["fighter", ...]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
let file = args[0] && args[0].endsWith('.json') ? args.shift() : null;
if (!file) {
  const dl = path.join(os.homedir(), 'Downloads');
  const c = fs.readdirSync(dl).filter(f => /^ufc-storage-backup-.*\.json$/.test(f)).sort();
  file = path.join(dl, c[c.length - 1]);
}
const S = JSON.parse(fs.readFileSync(file, 'utf8')).storage;
const archive = S.prop_archive_v1 || [];
const log = S.prop_predictor_learning_log_v1 || [];
const oldTrends = S.prop_predictor_trends_v1 || [];
const preds = S.prop_predictions_v1 || [];

// Same as PropLinePredictorService.normName.
const normName = s => String(s).replace(/[​-‍﻿­]/g, '').replace(/\./g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 86400000;
const dayOf = r => { const t = Date.parse(String(r.date || '')); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };

// Mirrors PropLinePredictorService.eventScopedRows.
function eventScopedRows(eventName, from, to) {
  const key = normName(eventName).slice(0, 20);
  const counts = new Map();
  for (const r of archive) {
    if (!normName(r.event || '').includes(key)) continue;
    const d = dayOf(r); if (d) counts.set(d, (counts.get(d) || 0) + 1);
  }
  let evDay = null, best = 0;
  for (const [d, n] of counts) if (n > best) { best = n; evDay = d; }
  if (evDay) return archive.filter(r => dayOf(r) === evDay);
  const lo = new Date(from).toISOString().slice(0, 10), hi = new Date(to).toISOString().slice(0, 10);
  const inWin = archive.filter(r => { const d = dayOf(r); return d && d >= lo && d <= hi; });
  const first = new Map();
  for (const r of inWin) { const f = normName(r.fighter || ''); const d = dayOf(r); if (!first.has(f) || d < first.get(f)) first.set(f, d); }
  return inWin.filter(r => first.get(normName(r.fighter || '')) === dayOf(r));
}
const med = xs => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
function marketLineFor(rows, fighter, types) {
  const k = normName(fighter);
  const rs = rows.filter(r => normName(r.fighter || '') === k && types.includes(String(r.propType)));
  const o = rs.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
  if (o.length) return med(o);
  const c = rs.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
  return c.length ? med(c) : null;
}
function resultFor(rows, fighter, types) {
  const k = normName(fighter);
  const r = rows.find(r => normName(r.fighter || '') === k && types.includes(String(r.propType)) && Number.isFinite(Number(r.result)));
  return r ? Number(r.result) : NaN;
}

const events = [...log].sort((a, b) => a.learnedAt - b.learnedAt);
const trends = new Map();
const onlyNames = args.map(normName);
let changedTotal = 0, gradedTotal = 0;
console.log(`backup: ${path.basename(file)}   events in log: ${events.length}   old trend rows: ${oldTrends.length}\n`);
for (const ev of events) {
  const gen = preds.find(p => normName(p.event) === normName(ev.event));
  const from = gen ? gen.generatedAt - 3 * DAY : ev.learnedAt - 21 * DAY;
  const rows = eventScopedRows(ev.event, from, ev.learnedAt);
  let changed = 0;
  for (const x of ev.predictions) {
    const ss = resultFor(rows, x.fighter, ['SS']);
    const tgt = marketLineFor(rows, x.fighter, ['SS']);
    const target = tgt != null ? tgt : ss;
    const eff = target - x.predicted.ss;
    const tdT = marketLineFor(rows, x.fighter, ['TD']); const tdR = resultFor(rows, x.fighter, ['TD']);
    const fpT = marketLineFor(rows, x.fighter, ['Fantasy', 'FP', 'Fantasy_PP']); const fpR = resultFor(rows, x.fighter, ['Fantasy', 'FP']);
    const effTd = (tdT != null ? tdT : tdR) - x.predicted.td;
    const effFp = (fpT != null ? fpT : fpR) - x.predicted.fp;
    if (Number.isFinite(x.actual.ss) || Number.isFinite(ss)) gradedTotal++;
    if (!(x.actual.ss === ss || (Number.isNaN(x.actual.ss) && Number.isNaN(ss)))) { changed++; changedTotal++; }
    const k = normName(x.fighter);
    const t = trends.get(k) || { fighter: x.fighter, ss_trend: 0, td_trend: 0, fp_trend: 0, sampleCount: 0 };
    const a = clamp(1 / (t.sampleCount + 2), 0.10, 0.50);
    if (Number.isFinite(eff)) t.ss_trend = t.ss_trend * (1 - a) + eff * a;
    if (Number.isFinite(effTd)) t.td_trend = t.td_trend * (1 - a) + effTd * a;
    if (Number.isFinite(effFp)) t.fp_trend = t.fp_trend * (1 - a) + effFp * a;
    t.sampleCount++;
    trends.set(k, t);
    if (onlyNames.includes(k)) console.log(`   ${ev.event}: ${x.fighter} predicted ${x.predicted.ss}  logged actual ${x.actual.ss} -> scoped actual ${ss}, line target ${tgt}, SS delta ${Number.isFinite(eff) ? eff.toFixed(1) : '—'}`);
  }
  console.log(`${ev.event.padEnd(52)} fighters ${String(ev.predictions.length).padStart(2)}  SS actual corrected: ${changed}`);
}
console.log(`\nSS actuals corrected: ${changedTotal} of ${gradedTotal} graded rows`);

const upcoming = preds.find(p => !p.settled);
const show = onlyNames.length ? onlyNames : (upcoming ? upcoming.predictions.map(p => normName(p.fighter)) : []);
console.log(`\nSS trend, stored -> rebuilt${upcoming && !onlyNames.length ? ` (${upcoming.event})` : ''}:`);
for (const k of show) {
  const o = oldTrends.find(t => normName(t.fighter) === k);
  const n = trends.get(k);
  const f = v => (v == null ? '   —' : (v >= 0 ? '+' : '') + v.toFixed(1)).padStart(6);
  const name = (o || n || { fighter: k }).fighter;
  console.log(`  ${name.padEnd(26)} ${f(o ? o.ss_trend : null)} -> ${f(n ? n.ss_trend : null)}   (FP ${f(o ? o.fp_trend : null)} -> ${f(n ? n.fp_trend : null)})`);
}
