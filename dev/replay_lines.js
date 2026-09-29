// READ-ONLY. Replays TODAY's Prop Line Predictor on past cards and scores it against the
// lines books posted. Stored predictions come from whatever model version was live that
// week (v15..v58), so they cannot say how the current model does; this can.
//
//   node dev/replay_lines.js [backup.json] [--ref <git ref> | --dist <dir>] [--trends] [--why FP 10]
//
// Reads the newest ~/Downloads/ufc-storage-backup-*.json unless a path is given. The
// predictor code is taken from the compiled dist/ at --ref (default
// origin/claude/project-thread-e6voxd, extracted with `git show` into a temp dir, so the
// working folder is not touched) or from a local --dist folder.
//
// Per card (the events in prop_predictions_v1): each fighter's UFCStats history is cut to
// fights BEFORE the card date, book priors only see archive rows dated before it, Date.now
// is pinned to the card, and the pre-line pipeline from generatePredictions runs:
// predictFighter -> moneyline shade -> book priors -> debut split (no market anchor: that
// only exists once lines post). Learned trends are left out unless --trends (they were
// learned on these same cards). Career rates (slpm/sapm/str def/TD def) are today's.
//
// Calibration variants: RAW (none), APP (bookCalibration as the app computes it today from
// stored predictions), LOO (per-stat offset measured on this replay's other cards).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
function newestBackup() {
  const dir = path.join(process.env.HOME || process.env.USERPROFILE, 'Downloads');
  const f = fs.readdirSync(dir).filter(x => /^ufc-storage-backup-.*\.json$/i.test(x)).sort().pop();
  if (!f) throw new Error('no ufc-storage-backup-*.json in ' + dir);
  return path.join(dir, f);
}
const file = argv.find(a => a.endsWith('.json')) || newestBackup();
const REF = opt('--ref') || 'origin/claude/project-thread-e6voxd';
const DIST = opt('--dist');
const USE_TRENDS = argv.includes('--trends');
const WHY = argv.includes('--why') ? { stat: opt('--why'), n: Number(argv[argv.indexOf('--why') + 2]) || 10 } : null;

const MODULES = ['services/PropLinePredictorService.js', 'config/index.js', 'analyzer/fantasy-scoring.js', 'analyzer/analytics-helpers.js'];
function stageDist() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'replay-dist-'));
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  for (const m of MODULES) {
    const src = DIST ? fs.readFileSync(path.join(DIST, m), 'utf8')
      : execFileSync('git', ['show', `${REF}:dist/${m}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
    fs.mkdirSync(path.dirname(path.join(tmp, m)), { recursive: true });
    fs.writeFileSync(path.join(tmp, m), src);
  }
  return tmp;
}

(async () => {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const s = raw.storage || raw;
  // chrome shim: reads come from the backup, writes are dropped.
  global.chrome = {
    storage: { local: {
      get: (keys, cb) => { const o = {}; for (const k of [].concat(keys)) if (k in s) o[k] = JSON.parse(JSON.stringify(s[k])); cb(o); },
      set: (_v, cb) => cb && cb(),
    } },
    runtime: {},
  };
  const dir = stageDist();
  const imp = m => import(pathToFileURL(path.join(dir, m)).href);
  const { PropLinePredictorService: P } = await imp('services/PropLinePredictorService.js');
  const { MODEL_VERSION } = await imp('config/index.js');
  const FS = await imp('analyzer/fantasy-scoring.js');
  const AH = await imp('analyzer/analytics-helpers.js');
  console.log(`backup: ${path.basename(file)}   predictor: ${DIST ? DIST : REF} (MODEL v${MODEL_VERSION})${USE_TRENDS ? '   +trends' : ''}`);

  const norm = n => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dayOf = r => { const t = Date.parse(String(r.date || '')); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };
  const med = xs => { const a = [...xs].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };
  const archive = (s.prop_archive_v1 || []).filter(r => !r.dismissed);

  // UFCStats caches by normalised name.
  const caches = new Map();
  for (const [k, v] of Object.entries(s)) if (/^ufcstats_v51_/.test(k) && v && Array.isArray(v.fightHistory)) {
    caches.set(norm(v.name || k.slice(13).replace(/_/g, ' ')), v);
  }
  const styleOv = s.fighter_style_override_v1 || {};

  function buildDB(name, data, beforeDay) {
    if (!data) return { style: 'balanced', finishRate: null, history: [], oppHistory: [], loaded: false };
    const fh = (data.fightHistory || []).filter(f => { const d = dayOf(f); return d && d < beforeDay; });
    const cs = data.careerStats || null;
    const calc = (plat, f, won) => FS.calcFPForPlatform(plat, f.sigStr, f.totStr, f.ctrlSecs, f.timeSecs, f.kd, f.td, f.rev, f.sub, won, f.method, f.round);
    const history = fh.map(f => {
      const won = f.result === 'win';
      const fpP6 = f.sigStr != null ? calc('pick6', f, won) : null;
      const fpUd = f.sigStr != null ? calc('underdog', f, won) : null;
      return { opp: f.opponent, fp: fpP6, fp_p6: fpP6, fp_ud: fpUd, sigStr: f.sigStr, sigStrR1: f.sigStrR1, sigStrBody: f.sigStrBody, sigStrLeg: f.sigStrLeg,
        totStr: f.totStr, ctrlSecs: f.ctrlSecs, timeSecs: f.timeSecs, td: f.td, kd: f.kd, rev: f.rev, sub: f.sub, method: f.method, result: f.result,
        date: f.date ?? undefined, round: f.round ?? undefined, oppStats: f.oppStats };
    }).filter(f => f.fp != null);
    const avg = xs => xs.length ? parseFloat((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1)) : null;
    const valid = history.filter(f => f.fp > 0);
    const betr = fh.filter(f => f.sigStr != null).map(f => calc('betr', f, f.result === 'win')).filter(Number.isFinite);
    const ss = history.filter(f => f.sigStr != null);
    const td = history.filter(f => f.td != null);
    const times = history.filter(h => h.timeSecs > 0).map(h => h.timeSecs / 60);
    const ctrl = history.filter(h => Number.isFinite(Number(h.ctrlSecs))).map(h => Number(h.ctrlSecs));
    const st = AH.calcFPStats(history);
    return {
      record: cs?.record || '—', avgFP: avg(valid.map(f => f.fp)), avgFP_betr: avg(betr),
      avgFP_p6: avg(history.map(f => f.fp_p6).filter(Number.isFinite)), avgFP_ud: avg(history.map(f => f.fp_ud).filter(Number.isFinite)),
      avgSigStr: ss.length ? avg(ss.map(f => f.sigStr)) : (cs?.slpm != null ? parseFloat((cs.slpm * 15).toFixed(1)) : null),
      avgTD: cs?.tdAvg || null, avgTDperFight: avg(td.map(f => f.td)),
      slpm: cs?.slpm || null, sapm: cs?.sapm || null, strAcc: cs?.strAcc || null, strDef: cs?.strDef || null, tdDef: cs?.tdDef || null, tdAcc: cs?.tdAcc || null,
      style: styleOv[name.trim().toLowerCase()] ?? FS.deriveStyle(cs),
      finishRate: valid.length ? valid.filter(f => FS.isFinish(f.method)).length / valid.length : null,
      avgFP_weighted: AH.calcWeightedAvgFP(history), fpFloor: st.floor, fpCeiling: st.ceiling, fpStdDev: st.stdDev, fpConsistency: st.consistency, fpMedian: st.median,
      avgFP_perRound: AH.calcPerRoundFP(history), streak: AH.detectStreak(history),
      fiveRoundRate: history.length ? parseFloat((history.filter(f => (f.round || 0) >= 4).length / history.length).toFixed(2)) : 0,
      avgTimeMins: times.length >= 2 ? avg(times) : null, avgCtrlSecs: ctrl.length >= 2 ? avg(ctrl) : null,
      history,
      oppHistory: history.filter(f => f.oppStats != null).map(f => {
        const o = f.oppStats, oppWon = f.result === 'loss';
        const fp = o.sigStr != null ? FS.calcFPForPlatform('pick6', o.sigStr, o.totStr, o.ctrlSecs, f.timeSecs, o.kd, o.td, null, o.sub, oppWon, f.method, f.round) : null;
        return { opp: f.opp, result: oppWon ? 'win' : 'loss', fp: fp != null ? parseFloat(fp.toFixed(1)) : null, fp_p6: fp != null ? parseFloat(fp.toFixed(1)) : null,
          sigStr: o.sigStr ?? null, sigStrR1: o.sigStrR1 ?? null, sigStrBody: o.sigStrBody ?? null, sigStrLeg: o.sigStrLeg ?? null, totStr: o.totStr ?? null,
          ctrlSecs: o.ctrlSecs ?? null, timeSecs: f.timeSecs, td: o.td ?? null, kd: o.kd ?? null, sub: o.sub ?? null, method: f.method, round: f.round, date: f.date };
      }),
      loaded: true,
    };
  }

  const STATS = [
    { k: 'ss', label: 'SS', types: ['SS'] },
    { k: 'ss_r1', label: 'R1 SS', types: ['SS_R1'] },
    { k: 'td', label: 'TD', types: ['TD'] },
    { k: 'fantasy', label: 'FP', types: ['Fantasy', 'FP'], skipBook: b => /prize/i.test(b) },
  ];
  const weights = await P.getWeights();
  const trends = USE_TRENDS ? await P.getTrends() : [];
  let appCal = null;
  try { appCal = P.bookCalibration(s.prop_predictions_v1 || [], archive); } catch { appCal = null; }
  const realNow = Date.now;

  const rows = [];
  for (const ev of s.prop_predictions_v1 || []) {
    const key = norm(ev.event).slice(0, 20);
    const counts = new Map();
    for (const r of archive) if (norm(r.event).includes(key)) { const d = dayOf(r); if (d) counts.set(d, (counts.get(d) || 0) + 1); }
    let day = null, best = 0;
    for (const [d, n] of counts) if (n > best) { best = n; day = d; }
    if (!day) continue;
    const cardRows = archive.filter(r => dayOf(r) === day);
    const before = archive.filter(r => { const d = dayOf(r); return d && d < day; });
    Date.now = () => Date.parse(day + 'T12:00:00Z');
    try {
      const done = new Set();
      for (const sp of ev.predictions || []) {
        const pairKey = [norm(sp.fighter), norm(sp.opponent)].sort().join('|');
        if (done.has(pairKey)) continue;
        done.add(pairKey);
        const other = (ev.predictions || []).find(x => norm(x.fighter) === norm(sp.opponent)) || { fighter: sp.opponent, opponent: sp.fighter };
        const rounds = sp.scheduledRounds || 3;
        const f1 = sp.fighter, f2 = other.fighter || sp.opponent;
        const db1 = buildDB(f1, caches.get(norm(f1)), day), db2 = buildDB(f2, caches.get(norm(f2)), day);
        const t1 = USE_TRENDS ? P.findTrend(trends, f1) : null, t2 = USE_TRENDS ? P.findTrend(trends, f2) : null;
        let p1 = P.predictFighter(f1, f2, db1, db2, rounds, weights, t1, sp.weightClass || null, P.computeBookPriorFP(before, f1), null, null);
        let p2 = P.predictFighter(f2, f1, db2, db1, rounds, weights, t2, sp.weightClass || other.weightClass || null, P.computeBookPriorFP(before, f2), null, null);
        const ml1 = Number.isFinite(sp.moneyline) ? sp.moneyline : null, ml2 = Number.isFinite(other.moneyline) ? other.moneyline : null;
        p1 = P.applyMoneylineShade(p1, ml1, ml2, db1.history.length);
        p2 = P.applyMoneylineShade(p2, ml2, ml1, db2.history.length);
        for (const [p, name] of [[p1, f1], [p2, f2]]) {
          p.ss = P.applyBookPrior(p.ss, P.computeBookPrior(before, name, ['SS']), 'SS');
          p.td = P.applyBookPrior(p.td, P.computeBookPrior(before, name, ['TD']), 'TD');
          if (p.ss_r1) p.ss_r1 = P.applyBookPrior(p.ss_r1, P.computeBookPrior(before, name, ['SS_R1']), 'R1 SS');
        }
        p1 = P.applyDebutMoneylineSplit(p1, ml1, db1.history.length > 0);
        p2 = P.applyDebutMoneylineSplit(p2, ml2, db2.history.length > 0);
        for (const [p, db, ml, stored] of [[p1, db1, ml1, sp], [p2, db2, ml2, other]]) {
          const app = appCal && appCal.events >= 3 ? P.calibrateToBooks(p, appCal) : p;
          const mine = cardRows.filter(r => norm(r.fighter) === norm(p.fighter));
          for (const st of STATS) {
            const x = p[st.k];
            if (!x || !Number.isFinite(x.line)) continue;
            const rr = mine.filter(r => st.types.includes(String(r.propType)) && !(st.skipBook && st.skipBook(String(r.platform || ''))));
            const opens = rr.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
            const closes = rr.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
            const posted = opens.length ? med(opens) : closes.length ? med(closes) : NaN;
            if (!Number.isFinite(posted)) continue;
            const storedLine = stored && stored[st.k] && Number.isFinite(stored[st.k].line) ? stored[st.k].line : null;
            rows.push({ ev: ev.event, day, f: p.fighter, stat: st.label, raw: x.line, app: app[st.k].line, posted,
              stored: storedLine, storedVer: stored && stored.modelVersion, hist: db.history.length, rounds, ml,
              cached: caches.has(norm(p.fighter)), why: x.reasons || [] });
          }
        }
      }
    } finally { Date.now = realNow; }
  }

  // LOO: per-stat offset = mean(raw - posted) on the OTHER cards, snapped to .5.
  const cards = [...new Set(rows.map(r => r.ev))];
  for (const r of rows) {
    const o = rows.filter(q => q.stat === r.stat && q.ev !== r.ev);
    const off = o.length >= 15 ? o.reduce((a, q) => a + (q.raw - q.posted), 0) / o.length : 0;
    r.loo = Math.round(r.raw - off - 0.5) + 0.5;
  }
  const mae = xs => xs.reduce((a, b) => a + Math.abs(b), 0) / xs.length;
  const bias = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
  const cell = (R, k) => R.length ? `${mae(R.map(r => r[k] - r.posted)).toFixed(2).padStart(6)} ${bias(R.map(r => r[k] - r.posted)).toFixed(2).padStart(6)}` : '     —      —';
  console.log(`cards: ${cards.length}   rows: ${rows.length}   fighters without a UFCStats cache: ${new Set(rows.filter(r => !r.cached).map(r => r.f)).size}`);
  if (appCal) console.log(`APP calibration offsets today: ${Object.entries(appCal.global).map(([k, v]) => `${k} ${v >= 0 ? '+' : ''}${v.toFixed(1)}`).join(', ')} over ${appCal.events} events`);
  for (const st of STATS) {
    const R = rows.filter(r => r.stat === st.label);
    if (!R.length) continue;
    console.log(`\n== ${st.label} ==   (MAE  bias)          RAW            APP            LOO    | stored (old models, same rows)`);
    const S = R.filter(r => r.stored != null);
    const splits = [
      ['all', R], ['3 rounds', R.filter(r => r.rounds === 3)], ['5 rounds', R.filter(r => r.rounds === 5)],
      ['no UFC history', R.filter(r => r.hist === 0)], ['1-2 fights', R.filter(r => r.hist >= 1 && r.hist <= 2)], ['3+ fights', R.filter(r => r.hist >= 3)],
      ['fav (ml <= -200)', R.filter(r => r.ml != null && r.ml <= -200)], ['close (-200..+200)', R.filter(r => r.ml != null && r.ml > -200 && r.ml < 200)],
      ['dog (ml >= +200)', R.filter(r => r.ml != null && r.ml >= 200)],
    ];
    for (const [lbl, xs] of splits) if (xs.length) {
      const sx = xs.filter(r => r.stored != null);
      console.log(`  ${lbl.padEnd(20)} n=${String(xs.length).padStart(3)}  ${cell(xs, 'raw')}  ${cell(xs, 'app')}  ${cell(xs, 'loo')}  | ${sx.length ? cell(sx, 'stored') : ''}`);
    }
    console.log('  per card (LOO MAE vs stored MAE):');
    for (const c of cards) {
      const xs = R.filter(r => r.ev === c);
      if (!xs.length) continue;
      const sx = xs.filter(r => r.stored != null);
      console.log(`    ${c.slice(0, 40).padEnd(40)} ${xs[0].day} n=${String(xs.length).padStart(2)}  LOO ${mae(xs.map(r => r.loo - r.posted)).toFixed(1).padStart(5)}  stored ${sx.length ? mae(sx.map(r => r.stored - r.posted)).toFixed(1).padStart(5) : '    —'} (v${sx[0]?.storedVer ?? '?'})`);
    }
    console.log('  worst LOO misses:');
    for (const r of [...R].sort((a, b) => Math.abs(b.loo - b.posted) - Math.abs(a.loo - a.posted)).slice(0, 8)) {
      console.log(`    ${r.f.padEnd(24)} raw ${String(r.raw).padStart(6)} loo ${String(r.loo).padStart(6)} posted ${String(r.posted).padStart(6)}  hist ${r.hist}  ${r.rounds}R ml ${r.ml ?? '—'}  ${r.ev.slice(0, 30)}`);
    }
  }
  if (WHY) {
    console.log(`\n== reasons for the ${WHY.n} worst ${WHY.stat} misses (RAW) ==`);
    for (const r of rows.filter(r => r.stat === WHY.stat).sort((a, b) => Math.abs(b.raw - b.posted) - Math.abs(a.raw - a.posted)).slice(0, WHY.n)) {
      console.log(`\n${r.f} (${r.ev.slice(0, 40)}): raw ${r.raw} posted ${r.posted}, hist ${r.hist}, ${r.rounds}R, ml ${r.ml ?? '—'}`);
      console.log('  ' + r.why.join('\n  '));
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
