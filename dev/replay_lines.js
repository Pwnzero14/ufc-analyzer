// READ-ONLY. Replays TODAY's Prop Line Predictor on past cards and scores it against the
// lines books posted. Stored predictions come from whatever model version was live that
// week (v15..v58), so they cannot say how the current model does; this can.
//
//   node dev/replay_lines.js [backup.json] [--ref <git ref> | --dist <dir>] [--trends] [--why FP 10] [--sweep-fp-ml] [--sweep-other] [--sweep-ss2] [--book dk]
//
// --book <regex> scores only against lines from matching platforms (e.g. dk matches
// draftkings_sportsbook; pick6, underdog, prizepicks). Default: median of every book.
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
const BOOK = opt('--book') ? new RegExp(opt('--book') === 'dk' ? '^(dk|draftkings)' : opt('--book'), 'i') : null;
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

  // Moneylines for past cards: the stored prediction, the learning log, then the board
  // snapshots (an exact candidate price, else the band its moneyline:* tag names).
  const BAND_ML = { heavy_favorite: -350, favorite: -170, pickem: -110, underdog: 160, heavy_underdog: 300 };
  const mlBook = [];   // { key: event prefix, f: fighter, ml, src }
  const addMl = (event, fighter, ml, src) => { if (event && fighter && Number.isFinite(Number(ml)) && Number(ml) !== 0) mlBook.push({ key: norm(event).slice(0, 20), f: norm(fighter), ml: Number(ml), src }); };
  for (const ev of s.prop_predictions_v1 || []) for (const p of ev.predictions || []) addMl(ev.event, p.fighter, p.moneyline, 'pred');
  for (const ev of s.prop_predictor_learning_log_v1 || []) for (const p of ev.predictions || []) addMl(ev.event, p.fighter, p.moneyline, 'log');
  for (const store of [s.best_picks_snapshots_v1, s.ai_lean_snapshots_v1]) {
    const list = Array.isArray(store) ? store : Object.values(store || {});
    for (const snap of list) {
      if (!snap || typeof snap !== 'object') continue;
      for (const c of [...(snap.candidates || []), ...(snap.picks || [])]) {
        const f = c && (c.fighter || c.name);
        if (!f) continue;
        if (Number.isFinite(Number(c.moneyline)) && c.moneyline !== null) addMl(snap.event, f, c.moneyline, 'snap');
        const t = (c.memoryTags || []).find(x => typeof x === 'string' && x.startsWith('moneyline:'));
        if (t && BAND_ML[t.slice(10)] != null) addMl(snap.event, f, BAND_ML[t.slice(10)], 'band');
      }
    }
  }
  const SRC_RANK = { pred: 0, log: 1, snap: 2, band: 3 };
  const mlFor = (event, fighter) => {
    const key = norm(event).slice(0, 20), f = norm(fighter);
    const hit = mlBook.filter(m => m.f === f && (m.key.includes(key) || key.includes(m.key))).sort((a, b) => SRC_RANK[a.src] - SRC_RANK[b.src])[0];
    return hit ? hit : null;
  };

  function replay() {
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
        const m1 = mlFor(ev.event, f1), m2 = mlFor(ev.event, f2);
        // One side priced: give the other the mirror price so the pair still normalises.
        const ml1 = m1 ? m1.ml : m2 ? -m2.ml : null, ml2 = m2 ? m2.ml : m1 ? -m1.ml : null;
        const mlSrc1 = m1 ? m1.src : m2 ? 'mirror' : null, mlSrc2 = m2 ? m2.src : m1 ? 'mirror' : null;
        p1 = P.applyMoneylineShade(p1, ml1, ml2, db1.history.length);
        p2 = P.applyMoneylineShade(p2, ml2, ml1, db2.history.length);
        for (const [p, name] of [[p1, f1], [p2, f2]]) {
          // Kept for the --sweep-ss2 what-ifs: the line before the book prior, and the prior.
          p.__pre = { ss: p.ss.line, r1: p.ss_r1 ? p.ss_r1.line : null, td: p.td.line,
            pSS: P.computeBookPrior(before, name, ['SS']), pR1: P.computeBookPrior(before, name, ['SS_R1']), pTD: P.computeBookPrior(before, name, ['TD']) };
          p.ss = P.applyBookPrior(p.ss, P.computeBookPrior(before, name, ['SS']), 'SS');
          p.td = P.applyBookPrior(p.td, P.computeBookPrior(before, name, ['TD']), 'TD');
          if (p.ss_r1) p.ss_r1 = P.applyBookPrior(p.ss_r1, P.computeBookPrior(before, name, ['SS_R1']), 'R1 SS');
          if (typeof P.applyStrikeShape === 'function') {   // MODEL v60+
            const [ml, oppMl] = p === p1 ? [ml1, ml2] : [ml2, ml1];
            const shaped = P.applyStrikeShape(p, ml, oppMl, rounds);
            p.ss = shaped.ss; p.ss_r1 = shaped.ss_r1;
          }
        }
        const pre1 = p1.__pre, pre2 = p2.__pre;
        p1 = P.applyDebutMoneylineSplit(p1, ml1, db1.history.length > 0);
        p2 = P.applyDebutMoneylineSplit(p2, ml2, db2.history.length > 0);
        p1.__pre = pre1; p2.__pre = pre2;
        for (const [p, db, ml, stored, mlSrc, oppMl] of [[p1, db1, ml1, sp, mlSrc1, ml2], [p2, db2, ml2, other, mlSrc2, ml1]]) {
          const app = appCal && appCal.events >= 3 ? P.calibrateToBooks(p, appCal) : p;
          const mine = cardRows.filter(r => norm(r.fighter) === norm(p.fighter));
          for (const st of STATS) {
            const x = p[st.k];
            if (!x || !Number.isFinite(x.line)) continue;
            const rr = mine.filter(r => st.types.includes(String(r.propType)) && !(st.skipBook && st.skipBook(String(r.platform || ''))) && (!BOOK || BOOK.test(String(r.platform || ''))));
            const opens = rr.map(r => Number(r.openLine)).filter(v => Number.isFinite(v) && v > 0);
            const closes = rr.map(r => Number(r.line)).filter(v => Number.isFinite(v) && v > 0);
            const posted = opens.length ? med(opens) : closes.length ? med(closes) : NaN;
            if (!Number.isFinite(posted)) continue;
            const storedLine = stored && stored[st.k] && Number.isFinite(stored[st.k].line) ? stored[st.k].line : null;
            rows.push({ ev: ev.event, day, f: p.fighter, stat: st.label, raw: x.line, app: app[st.k].line, posted,
              stored: storedLine, storedVer: stored && stored.modelVersion, hist: db.history.length, rounds, ml, mlSrc, pWin: ml != null ? (oppMl != null ? P.impliedWinProb(ml) / (P.impliedWinProb(ml) + P.impliedWinProb(oppMl)) : P.impliedWinProb(ml)) : null,
              cached: caches.has(norm(p.fighter)), why: x.reasons || [], pre: p.__pre, before });
          }
        }
      }
    } finally { Date.now = realNow; }
  }
  return rows;
  }
  const rows = replay();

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
      ['exact price', R.filter(r => ['pred', 'log', 'snap'].includes(r.mlSrc))], ['band/mirror price', R.filter(r => ['band', 'mirror'].includes(r.mlSrc))],
      ['exact price fav <= -150', R.filter(r => ['pred', 'log', 'snap'].includes(r.mlSrc) && r.ml <= -150)],
      ['exact price dog >= +150', R.filter(r => ['pred', 'log', 'snap'].includes(r.mlSrc) && r.ml >= 150)],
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
  if (argv.includes('--sweep-fp-ml')) {
    // FP moneyline shade strength: K (history) / K (debut) / cap. Held out a card at a
    // time: K is picked on the other cards (by LOO-calibrated MAE) and scored on this one.
    const base = { h: P.FP_ML_SHADE_K_HISTORY, d: P.FP_ML_SHADE_K_DEBUT, c: P.FP_ML_SHADE_CAP };
    const grid = [];
    for (const h of [0, 20, 30, 40, 50, 60, 75]) for (const c of [15, 25, 35]) grid.push({ h, d: Math.max(h, 50) + (h > 50 ? 0 : 0), c });
    const fpOf = rs => rs.filter(r => r.stat === 'FP');
    const withLoo = rs => { const cs = [...new Set(rs.map(r => r.ev))]; for (const r of rs) { const o = rs.filter(q => q.ev !== r.ev); const off = o.length >= 15 ? o.reduce((a, q) => a + (q.raw - q.posted), 0) / o.length : 0; r.loo = Math.round(r.raw - off - 0.5) + 0.5; } return cs; };
    const res = [];
    for (const g of grid) {
      P.FP_ML_SHADE_K_HISTORY = g.h; P.FP_ML_SHADE_K_DEBUT = g.d; P.FP_ML_SHADE_CAP = g.c;
      const rs = fpOf(replay()); withLoo(rs); res.push({ g, rs });
    }
    P.FP_ML_SHADE_K_HISTORY = base.h; P.FP_ML_SHADE_K_DEBUT = base.d; P.FP_ML_SHADE_CAP = base.c;
    const priced = r => r.ml != null;
    const m = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
    console.log(`\n== FP moneyline shade sweep (live: K ${base.h}/${base.d}, cap ${base.c}) ==`);
    const src = {}; for (const r of res[0].rs) src[r.mlSrc || 'none'] = (src[r.mlSrc || 'none'] || 0) + 1;
    console.log(`  FP rows by price source: ${Object.entries(src).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    console.log('  K hist/debut  cap |  priced rows: MAE   bias  fav-dog gap |  all rows MAE (LOO cal)');
    for (const { g, rs } of res) {
      const pr = rs.filter(priced);
      const fav = pr.filter(r => r.ml <= -150).map(r => r.loo - r.posted), dog = pr.filter(r => r.ml >= 150).map(r => r.loo - r.posted);
      console.log(`  ${String(g.h).padStart(3)}/${String(g.d).padEnd(3)}    ${String(g.c).padStart(3)} |  n=${pr.length} ${mae(pr.map(r => r.loo - r.posted)).toFixed(2).padStart(6)} ${bias(pr.map(r => r.loo - r.posted)).toFixed(2).padStart(6)} ${(m(fav) - m(dog)).toFixed(1).padStart(6)} (${fav.length}/${dog.length}) |  ${mae(rs.map(r => r.loo - r.posted)).toFixed(2)}`);
    }
    const cs = [...new Set(res[0].rs.map(r => r.ev))];
    let held = [], heldBase = [], better = 0, worse = 0;
    const baseRes = res.find(x => x.g.h === base.h && x.g.c === base.c) || res[0];
    for (const c of cs) {
      const pick = res.map(x => ({ x, v: mae(x.rs.filter(r => r.ev !== c && priced(r)).map(r => r.loo - r.posted)) })).sort((a, b) => a.v - b.v)[0].x;
      const a = pick.rs.filter(r => r.ev === c && priced(r)).map(r => r.loo - r.posted), b = baseRes.rs.filter(r => r.ev === c && priced(r)).map(r => r.loo - r.posted);
      if (!a.length) continue;
      held.push(...a); heldBase.push(...b);
      if (mae(a) < mae(b) - 0.05) better++; else if (mae(a) > mae(b) + 0.05) worse++;
      console.log(`    held out ${c.slice(0, 36).padEnd(36)} picked K ${pick.g.h}/cap ${pick.g.c}  MAE ${mae(a).toFixed(2)} vs live ${mae(b).toFixed(2)} (n=${a.length})`);
    }
    console.log(`  held-out priced rows: MAE ${mae(held).toFixed(2)} vs live ${mae(heldBase).toFixed(2)}; better on ${better}, worse on ${worse} of ${cs.length} cards`);
  }
  if (argv.includes('--sweep-other')) {
    // Post-hoc what-ifs for SS / R1 SS / TD on the replayed raw line, re-calibrated
    // leave-one-card-out exactly like LOO above:
    //   price: line × (1 + m × (p − 0.5)), p = pair-normalised win probability
    //   5R:    5-round lines × f
    // K is picked on nine cards and scored on the tenth.
    const m = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
    const evalRows = (R, fn) => {
      const adj = R.map(r => ({ r, v: fn(r) }));
      const out = [];
      for (const a of adj) {
        const o = adj.filter(q => q.r.ev !== a.r.ev);
        const off = o.length >= 15 ? o.reduce((s2, q) => s2 + (q.v - q.r.posted), 0) / o.length : 0;
        out.push({ r: a.r, e: (Math.round(a.v - off - 0.5) + 0.5) - a.r.posted });
      }
      return out;
    };
    const GRIDS = {
      'SS': { m: [0, 0.1, 0.2, 0.3, 0.4, 0.6], f: [0.8, 0.85, 0.9, 0.95, 1.0, 1.05] },
      'R1 SS': { m: [0, 0.1, 0.2, 0.3, 0.4, 0.6], f: [0.85, 0.9, 0.95, 1.0, 1.05, 1.1] },
      'TD': { m: [0, 0.2, 0.4, 0.6, 0.8], f: [0.8, 0.9, 1.0, 1.1] },
    };
    for (const [stat, g] of Object.entries(GRIDS)) {
      const R = rows.filter(r => r.stat === stat);
      if (!R.length) continue;
      const res = [];
      for (const mm of g.m) for (const ff of g.f) {
        const out = evalRows(R, r => r.raw * (1 + (r.pWin != null ? mm * (r.pWin - 0.5) : 0)) * (r.rounds === 5 ? ff : 1));
        res.push({ mm, ff, out });
      }
      const summ = out => {
        const e = out.map(x => x.e);
        const fav = out.filter(x => x.r.pWin != null && x.r.pWin >= 0.6).map(x => x.e), dog = out.filter(x => x.r.pWin != null && x.r.pWin <= 0.4).map(x => x.e);
        const r5 = out.filter(x => x.r.rounds === 5).map(x => x.e);
        return `MAE ${mae(e).toFixed(2).padStart(6)}  fav ${m(fav).toFixed(2).padStart(6)} dog ${m(dog).toFixed(2).padStart(6)}  5R MAE ${mae(r5).toFixed(2).padStart(6)} bias ${m(r5).toFixed(2).padStart(6)}`;
      };
      console.log(`\n== ${stat} what-ifs (n=${R.length}, priced ${R.filter(r => r.pWin != null).length}, 5R ${R.filter(r => r.rounds === 5).length}) ==`);
      const base = res.find(x => x.mm === 0 && x.ff === 1);
      console.log(`  today            ${summ(base.out)}`);
      const sorted = [...res].sort((a, b) => mae(a.out.map(x => x.e)) - mae(b.out.map(x => x.e)));
      for (const x of sorted.slice(0, 6)) console.log(`  m=${String(x.mm).padEnd(4)} 5R×${String(x.ff).padEnd(5)} ${summ(x.out)}`);
      for (const mm of g.m) { const x = res.find(y => y.mm === mm && y.ff === 1); console.log(`  price only m=${String(mm).padEnd(4)} ${summ(x.out)}`); }
      for (const ff of g.f) { const x = res.find(y => y.mm === 0 && y.ff === ff); console.log(`  5R only ×${String(ff).padEnd(5)}   ${summ(x.out)}`); }
      const cs = [...new Set(R.map(r => r.ev))];
      let held = [], hb = [], better = 0, worse = 0;
      for (const c of cs) {
        const pick = res.map(x => ({ x, v: mae(x.out.filter(y => y.r.ev !== c).map(y => y.e)) })).sort((a, b) => a.v - b.v)[0].x;
        const a = pick.out.filter(y => y.r.ev === c).map(y => y.e), b = base.out.filter(y => y.r.ev === c).map(y => y.e);
        if (!a.length) continue;
        held.push(...a); hb.push(...b);
        if (mae(a) < mae(b) - 0.05) better++; else if (mae(a) > mae(b) + 0.05) worse++;
        console.log(`    held out ${c.slice(0, 34).padEnd(34)} picked m ${pick.mm} 5R×${pick.ff}  MAE ${mae(a).toFixed(2)} vs today ${mae(b).toFixed(2)} (n=${a.length})`);
      }
      console.log(`  held-out: MAE ${mae(held).toFixed(2)} vs today ${mae(hb).toFixed(2)}; better on ${better}, worse on ${worse} of ${cs.length} cards`);
    }
  }
  if (argv.includes('--sweep-ss2')) {
    // What-ifs for the two biggest SS / R1 SS miss groups on today's model:
    //   A. book prior: how much weight, and whether to drop a prior far from the model
    //   B. rate shrink: K (minutes of league-average pace mixed into a fighter's rate)
    //   C. no UFC history: scale the component estimate
    // Each is applied post-hoc to the replayed line and re-calibrated leave-one-card-out.
    const LEAGUE = 4.55, K_NOW = 36;
    const m = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
    const blend = (pre, prior, s, t) => {
      if (!prior || prior.sampleCount < 5 || !Number.isFinite(pre) || pre <= 0) return pre;
      if (Number.isFinite(t) && Math.abs(prior.median - pre) / pre > t) return pre;
      const w = Math.max(0.20, Math.min(0.35, 0.10 + prior.sampleCount * 0.02)) * s;
      return (1 - w) * pre + w * prior.median;
    };
    const rateInfo = r => {
      const why = r.why.join(' | ');
      const o = why.match(/Output ([\d.]+) SS\/min(?: \(([\d.]+) raw, regressed on (\d+)min\))?/);
      const opp = why.match(/Opp absorbs ([\d.]+) SS\/min/);
      if (!o) return null;
      return { shrunk: Number(o[1]), raw: o[2] ? Number(o[2]) : Number(o[1]), mins: o[3] ? Number(o[3]) : 0, opp: opp ? Number(opp[1]) : 3.9 };
    };
    for (const stat of ['SS', 'R1 SS']) {
      const R = rows.filter(r => r.stat === stat);
      if (!R.length) continue;
      const key = stat === 'SS' ? ['ss', 'pSS'] : ['r1', 'pR1'];
      for (const r of R) { r.ri = rateInfo(r); r.base = blend(r.pre?.[key[0]], r.pre?.[key[1]], 1, Infinity); }
      // Alternative priors built from the same lines: one median per card DAY (the same card
      // is often archived under two names, which double-counts it), then the median of days.
      const ptype = stat === 'SS' ? 'SS' : 'SS_R1';
      for (const r of R) {
        const cut = Date.parse(r.day) - 730 * 86400000;
        const byDay = new Map();
        for (const q of r.before) {
          if (norm(q.fighter) !== norm(r.f) || q.propType !== ptype || !(Number(q.line) > 0) || Date.parse(q.date) < cut) continue;
          const d = dayOf(q); if (!d) continue;
          (byDay.get(d) || byDay.set(d, []).get(d)).push(Number(q.line));
        }
        const days = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, xs]) => med(xs));
        const nLines = [...byDay.values()].reduce((a, xs) => a + xs.length, 0);
        r.altPrior = {
          dayMed: days.length && nLines >= 5 ? { median: med(days), sampleCount: nLines } : null,
          multiDay: days.length >= 2 && nLines >= 5 ? { median: med(days), sampleCount: nLines } : null,
          lastDay: days.length && nLines >= 5 ? { median: days[days.length - 1], sampleCount: nLines } : null,
        };
      }
      const variant = (r, v) => {
        let x = r.raw;
        const pre = r.pre?.[key[0]], prior = v.alt ? r.altPrior?.[v.alt] : r.pre?.[key[1]];
        if (Number.isFinite(pre) && Number.isFinite(r.base) && r.base > 0) {
          let pre2 = pre;
          if (r.ri && r.ri.mins > 0 && v.K !== K_NOW) {
            const r2 = (r.ri.raw * r.ri.mins + v.K * LEAGUE) / (r.ri.mins + v.K);
            pre2 = pre * ((r2 + r.ri.opp) / 2) / ((r.ri.shrunk + r.ri.opp) / 2);
          }
          x = x * blend(pre2, prior, v.s, v.t) / r.base;
        }
        if (r.hist === 0) x = x * v.c;
        return x;
      };
      const evalV = v => {
        const adj = R.map(r => ({ r, x: variant(r, v) }));
        return adj.map(a => {
          const o = adj.filter(q => q.r.ev !== a.r.ev);
          const off = o.length >= 15 ? o.reduce((s2, q) => s2 + (q.x - q.r.posted), 0) / o.length : 0;
          return { r: a.r, e: (Math.round(a.x - off - 0.5) + 0.5) - a.r.posted };
        });
      };
      const TODAY = { s: 1, t: Infinity, K: K_NOW, c: 1 };
      const splits = out => {
        const g = f => { const xs = out.filter(x => f(x.r)).map(x => x.e); return xs.length ? `${mae(xs).toFixed(2)}/${m(xs).toFixed(1)} (${xs.length})` : '—'; };
        return `all ${mae(out.map(x => x.e)).toFixed(2)} | prior used ${g(r => r.pre?.[key[1]]?.sampleCount >= 5)} | rate 6+ ${g(r => r.ri && r.ri.raw >= 6)} | rate<4 ${g(r => r.ri && r.ri.raw < 4)} | no hist ${g(r => r.hist === 0)}`;
      };
      console.log(`\n== ${stat} what-ifs 2 (MAE/bias (n)) ==`);
      console.log(`  today                 ${splits(evalV(TODAY))}`);
      const grid = [];
      for (const s2 of [0, 0.5, 1, 1.5]) for (const t of [Infinity, 0.5, 0.3]) for (const K of [36, 18, 8, 0]) for (const c of [0.7, 0.85, 1]) for (const alt of [null, 'dayMed', 'lastDay']) grid.push({ s: s2, t, K, c, alt });
      const res = grid.map(v => ({ v, out: evalV(v) }));
      const lbl = v => `prior×${v.s}${v.alt ? ' ' + v.alt : ''} drop>${v.t === Infinity ? '∞' : v.t} K${v.K} debut×${v.c}`;
      for (const x of [...res].sort((a, b) => mae(a.out.map(y => y.e)) - mae(b.out.map(y => y.e))).slice(0, 5)) console.log(`  ${lbl(x.v).padEnd(36)} ${splits(x.out)}`);
      for (const one of [{ s: 0 }, { s: 0.5 }, { s: 1.5 }, { t: 0.5 }, { t: 0.3 }, { K: 18 }, { K: 8 }, { K: 0 }, { c: 0.85 }, { c: 0.7 }, { alt: 'dayMed' }, { alt: 'multiDay' }, { alt: 'lastDay' }]) {
        const v = { ...TODAY, ...one };
        console.log(`  only ${lbl(v).padEnd(31)} ${splits(evalV(v))}`);
      }
      const cs = [...new Set(R.map(r => r.ev))];
      const base = evalV(TODAY);
      let held = [], hb = [], better = 0, worse = 0;
      for (const c of cs) {
        const pick = res.map(x => ({ x, v: mae(x.out.filter(y => y.r.ev !== c).map(y => y.e)) })).sort((a, b) => a.v - b.v)[0].x;
        const a = pick.out.filter(y => y.r.ev === c).map(y => y.e), b = base.filter(y => y.r.ev === c).map(y => y.e);
        if (!a.length) continue;
        held.push(...a); hb.push(...b);
        if (mae(a) < mae(b) - 0.05) better++; else if (mae(a) > mae(b) + 0.05) worse++;
        console.log(`    held out ${c.slice(0, 32).padEnd(32)} picked ${lbl(pick.v)}  ${mae(a).toFixed(2)} vs ${mae(b).toFixed(2)}`);
      }
      console.log(`  held-out: ${mae(held).toFixed(2)} vs today ${mae(hb).toFixed(2)}; better on ${better}, worse on ${worse} of ${cs.length}`);
      if (stat === 'SS') {
        console.log('  book priors furthest from the posted line (prior median vs posted, lines behind the prior):');
        const far = R.filter(r => r.pre?.pSS?.sampleCount >= 5).map(r => ({ r, gap: r.pre.pSS.median - r.posted })).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 8);
        for (const { r, gap } of far) {
          const cut = Date.parse(r.day) - 730 * 86400000;
          const lines = r.before.filter(q => norm(q.fighter) === norm(r.f) && q.propType === 'SS' && Number(q.line) > 0 && !(Date.parse(q.date) < cut));
          console.log(`    ${r.f.padEnd(22)} prior ${r.pre.pSS.median} (n=${r.pre.pSS.sampleCount}) posted ${r.posted} gap ${gap > 0 ? '+' : ''}${gap.toFixed(1)}  ${r.ev.slice(0, 28)}`);
          console.log(`      ${lines.slice(0, 14).map(q => `${q.line}@${String(q.platform || '?').slice(0, 5)} ${String(q.date).slice(0, 10)} ${norm(q.event).slice(0, 18)}`).join(' | ')}`);
        }
      }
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
