// Q4 (audit II) — every parked recheck in one run.
// Tests that lost or ran too thin get parked "until more cards". This reruns each one
// on a storage snapshot and says which now has the data (READY), which still waits
// (WAITING, with what it needs), and which now holds (HOLDS) so it can be offered.
//
//   node dev/rechecks.mjs [snapshot.json]      (default: newest backup in /mnt/project-files/backups)
//   npm run rechecks
//
// Add a recheck: push an object onto CHECKS with a name, the pass it came from, and a
// run(s) that returns { status, line }. Read-only; prints only, writes nothing.
import fs from 'node:fs';
import path from 'node:path';

const arg = process.argv[2];
const dir = '/mnt/project-files/backups';
const file = arg || (fs.existsSync(dir)
  ? fs.readdirSync(dir).filter(f => /^ufc-storage-backup-.*\.json$/.test(f)).sort().map(f => path.join(dir, f)).pop()
  : null);
if (!file || !fs.existsSync(file)) { console.error('No snapshot: pass a backup .json (or run node dev/fetch-snapshot.mjs first).'); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const S = raw.storage || raw;

// ── helpers ─────────────────────────────────────────────────────────────────
const fin = x => x != null && Number.isFinite(Number(x));
const norm = n => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[.'’]/g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const ekey = n => { const m = String(n || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)/i); return m ? [m[1], m[2]].map(x => x.trim().split(/\s+/).pop().toLowerCase()).sort().join('|') : String(n || '').toLowerCase().trim(); };
const day = d => { const s = String(d || ''); const t = Date.parse(/^\d{4}-/.test(s) ? s.slice(0, 10) : s); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; };
const pct = (h, n) => (n ? `${Math.round(h / n * 100)}%` : '—');
const rec = (h, n) => `${h}/${n} (${pct(h, n)})`;
const halves = (items, dateOf) => { const s = items.slice().sort((a, b) => dateOf(a).localeCompare(dateOf(b))); const m = Math.floor(s.length / 2); return [s.slice(0, m), s.slice(m)]; };
const archive = (Array.isArray(S.prop_archive_v1) ? S.prop_archive_v1 : []).filter(r => r && fin(r.line) && !r.dismissed && day(r.date));
const graded = archive.filter(r => fin(r.result));
const today = new Date().toISOString().slice(0, 10);

// ── the rechecks ────────────────────────────────────────────────────────────
const CHECKS = [
  {
    name: 'TD 1.5 under on UD/PP when DK posts only 0.5',
    from: '552d book gap (10-19: 10/10 fighters, "recheck at ~25 cases")',
    run() {
      const byKey = new Map();
      for (const r of archive) {
        if (r.propType !== 'TD' || !r.platform) continue;
        const k = `${norm(r.fighter)}|${ekey(r.event)}`;
        (byKey.get(k) || byKey.set(k, {}).get(k))[r.platform] = r;
      }
      const hit = [], base = [];
      for (const ps of byKey.values()) {
        const dk = ps.draftkings_sportsbook;
        const at15 = Object.entries(ps).filter(([p, r]) => p !== 'draftkings_sportsbook' && fin(r.result) && Number(r.line) === 1.5);
        if (!at15.length) continue;
        const r0 = at15[0][1];
        const item = { date: day(r0.date), under: Number(r0.result) < 1.5 };
        (dk && Number(dk.line) === 0.5 ? hit : base).push(item);
      }
      const u = hit.filter(x => x.under).length, bu = base.filter(x => x.under).length;
      const [a, b] = halves(hit, x => x.date);
      const ha = a.filter(x => x.under).length, hb = b.filter(x => x.under).length;
      const holds = hit.length >= 25 && ha / Math.max(1, a.length) > bu / Math.max(1, base.length) + 0.1 && hb / Math.max(1, b.length) > bu / Math.max(1, base.length) + 0.1;
      // A boost only matters where the model leaned the other way: count its saved TD leans
      // (picks[].leans.td) at 1.5 on these fighters, last snapshot per card.
      const last = new Map();
      for (const sn of Array.isArray(S.ai_lean_snapshots_v1) ? S.ai_lean_snapshots_v1 : []) {
        const k = ekey(sn.event);
        if (!last.has(k) || String(sn.capturedAt) > String(last.get(k).capturedAt)) last.set(k, sn);
      }
      const sides = { under: 0, over: 0 };
      for (const sn of last.values()) for (const p of sn.picks || []) {
        const L = p.lines || {};
        if (L.draftkings_sportsbook?.td !== 0.5 || !(L.underdog?.td === 1.5 || L.prizepicks?.td === 1.5)) continue;
        const td = p.leans?.td;
        if (td && Number(td.line) === 1.5 && (td.lean === 'over' || td.lean === 'under')) sides[td.lean]++;
      }
      const leanTxt = ` · model's saved TD lean at 1.5 on these: ${sides.under} under, ${sides.over} over${sides.over < 5 ? ' (a boost needs 5+ overs to change anything)' : ''}`;
      return { status: hit.length < 25 ? 'WAITING' : holds ? 'HOLDS' : 'READY', line: `under ${rec(u, hit.length)} vs ${rec(bu, base.length)} for every other 1.5 · halves ${ha}/${a.length}, ${hb}/${b.length}${hit.length < 25 ? ` · needs 25 fighters` : ''}${leanTxt}` };
    },
  },
  {
    name: 'Blowout chase: last SS 50%+ over the line and next line raised 20%+',
    from: 'audit II hidden edge (11-04: over 4/18 fighter-cards vs 40%)',
    run() {
      const by = new Map();
      for (const r of graded) {
        if (r.propType !== 'SS' || !r.platform) continue;
        const k = `${norm(r.fighter)}|${r.platform}`;
        const m = by.get(k) || by.set(k, new Map()).get(k);
        if (!m.has(day(r.date))) m.set(day(r.date), r);
      }
      const fc = new Map(); // fighter|card -> legs
      for (const [k, m] of by) {
        const L = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        for (let i = 1; i < L.length; i++) {
          const [da, a] = L[i - 1], [db, b] = L[i];
          if ((Date.parse(db) - Date.parse(da)) / 864e5 < 21 || !(a.line > 0) || b.result === b.line) continue;
          const id = `${k.split('|')[0]}|${db}`;
          (fc.get(id) || fc.set(id, []).get(id)).push({ ch: b.line / a.line - 1, last: (a.result - a.line) / a.line, over: b.result > b.line, date: db });
        }
      }
      const pick = [], all = [];
      for (const legs of fc.values()) {
        const vote = legs => legs.filter(x => x.over).length / legs.length > 0.5;
        all.push({ date: legs[0].date, over: vote(legs) });
        const X = legs.filter(x => x.ch >= 0.2 && x.last >= 0.5);
        if (X.length) pick.push({ date: X[0].date, over: vote(X) });
      }
      const o = pick.filter(x => x.over).length, bo = all.filter(x => x.over).length;
      const [a, b] = halves(pick, x => x.date);
      const base = bo / Math.max(1, all.length);
      const ra = a.filter(x => x.over).length / Math.max(1, a.length), rb = b.filter(x => x.over).length / Math.max(1, b.length);
      const holds = pick.length >= 40 && ra < base - 0.1 && rb < base - 0.1;
      return { status: pick.length < 40 ? 'WAITING' : holds ? 'HOLDS' : 'READY', line: `over ${rec(o, pick.length)} vs ${rec(bo, all.length)} every repeat fighter · halves ${a.filter(x => x.over).length}/${a.length}, ${b.filter(x => x.over).length}/${b.length}${pick.length < 40 ? ' · needs 40 fighter-cards' : ''}` };
    },
  },
  {
    name: 'Headline stat by record (v79) rerun',
    from: 'audit I W1 (11-03: rerun after ~3 more cards)',
    run() {
      const snaps = Array.isArray(S.ai_lean_snapshots_v1) ? S.ai_lean_snapshots_v1 : [];
      const settled = new Set(graded.map(r => ekey(r.event)));
      const cards = new Set(snaps.filter(s => Number(s.modelVersion ?? s.picks?.[0]?.modelVersion) >= 79).map(s => ekey(s.event)).filter(k => settled.has(k)));
      return { status: cards.size >= 3 ? 'READY' : 'WAITING', line: `${cards.size} settled card${cards.size === 1 ? '' : 's'} built on v79+${cards.size < 3 ? ' · needs 3' : ' · rerun the 675 held-out test'}` };
    },
  },
  {
    name: '5-round SS on market minutes (W7, x1.0 when Total Rounds odds exist)',
    from: 'audit I W7 (scheduled rerun 11-08)',
    run() {
      const cards = Object.values(S.round_totals_archive_v1?.cards || {}).filter(c => (day(c.date) || today) < today);
      const withDk = cards.filter(c => Object.values(c.bouts || {}).some(b => b.dk && (b.scheduledRounds === 5)));
      return { status: withDk.length >= 3 ? 'READY' : 'WAITING', line: `${cards.length} finished card${cards.length === 1 ? '' : 's'} of round totals, ${withDk.length} with a DK 5-round ladder${withDk.length < 3 ? ' · needs 3' : ' · run node dev/replay_lines.js --market --ss5'}` };
    },
  },
  {
    name: 'Market fight script / decision model data',
    from: 'audit II Q1 → Z1, audit I X4',
    run() {
      const cards = Object.values(S.fight_odds_archive_v1?.cards || {});
      const done = cards.filter(c => (day(c.date) || today) < today);
      const bouts = done.reduce((t, c) => t + Object.values(c.bouts || {}).filter(b => b.mov && b.dist).length, 0);
      return { status: done.length >= 5 ? 'READY' : 'WAITING', line: `${done.length} finished card${done.length === 1 ? '' : 's'} kept, ${bouts} bouts with method + distance prices${done.length < 5 ? ' · needs 5 cards' : ''}` };
    },
  },
  {
    name: 'SS stacks vs DK distance price',
    from: '546 (test after ~15 graded stacks)',
    run() {
      const log = Array.isArray(S.ss_stack_log_v1) ? S.ss_stack_log_v1 : [];
      const settled = new Set(graded.map(r => ekey(r.event)));
      const n = log.filter(e => settled.has(ekey(e.event))).reduce((t, e) => t + (e.stacks?.length || 0), 0);
      return { status: n >= 15 ? 'READY' : 'WAITING', line: `${n} stacks on settled cards${n < 15 ? ' · needs 15' : ''}` };
    },
  },
  {
    name: 'Scout reads push sized by record',
    from: 'audit I A2 (kept until 40 graded)',
    run() {
      const st = S.scout_leans_v1 && typeof S.scout_leans_v1 === 'object' ? Object.values(S.scout_leans_v1) : [];
      let h = 0, n = 0;
      for (const c of st) for (const l of c?.leans || []) if (l.result === 'hit' || l.result === 'miss') { n++; if (l.result === 'hit') h++; }
      return { status: n >= 40 ? 'READY' : 'WAITING', line: `${rec(h, n)} graded${n < 40 ? ' · needs 40' : ' · sized pushes now apply; check the record'}` };
    },
  },
];

// ── run ─────────────────────────────────────────────────────────────────────
console.log(`Rechecks on ${path.basename(file)} (${S.__exportedAt || raw.exportedAt || ''})\n`);
const order = { HOLDS: 0, READY: 1, WAITING: 2, ERROR: 3 };
const out = CHECKS.map(c => { try { return { c, ...c.run() }; } catch (e) { return { c, status: 'ERROR', line: e.message }; } })
  .sort((a, b) => order[a.status] - order[b.status]);
for (const { c, status, line } of out) console.log(`${status.padEnd(8)} ${c.name}\n         ${line}\n         from ${c.from}\n`);
const ready = out.filter(o => o.status !== 'WAITING').length;
console.log(`${ready} of ${out.length} have something to look at.`);
