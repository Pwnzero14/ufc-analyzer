// GLOW-UP 567 — skill ratings (roadmap #1).
// Six ratings for every UFC fighter, each adjusted for who the fights were against:
// striking (sig strikes landed), defence (sig strikes absorbed), wrestling (TDs
// landed), TD defence (TDs allowed), durability (knockdowns and KO/TKO losses taken)
// and cardio (how a fighter's striking margin grows or shrinks after round 1).
//
// Data: a public copy of every UFCStats fight, refreshed daily on GitHub
// (Greco1899/scrape_ufc_stats). The laptop reads it every few days and keeps the
// ratings in skill_ratings_v1; nothing here reads the user's own data.
//
// The first five are rate ratings: a fighter's count in a fight is about
// exp(mu + o_me + d_opp) x minutes, where o is what a fighter does and d what a
// fighter allows. Each fight nudges both by an extended-Kalman step (a big nudge
// for a fighter with few fights, a small one for a veteran), and the uncertainty
// grows again with time off. Tuned one step ahead on 6,000 fights since 2016 (each
// fight predicted from earlier fights only): next-fight SS 5% and TD 6% closer
// than the plain career rates the predictor reads (Poisson deviance 11.16 vs 11.74,
// 1.52 vs 1.60); knockdowns+KO losses 1.4% closer (1.548 vs 1.570).
//
// Replayed against the current predictor on the 24 cards with book lines (Apr-Oct
// 2026, one card held out at a time) they moved predicted lines a little closer
// to DK's openers (MAE SS 9.06 -> 9.03, R1 SS 2.61 -> 2.49, TD 0.30 -> 0.28) but
// left over/under calls where they were (sides right SS 58.9% -> 57.6%, R1 SS
// 52.9% -> 53.7%, TD 71.1% -> 71.4%). So they are a read on fight panels only:
// the model and the leans do not use them. dev/fit_skill_ratings.mjs reruns both.

export const SKILL_RATINGS_KEY = 'skill_ratings_v1';
export const SKILL_DATA_BASE = 'https://raw.githubusercontent.com/Greco1899/scrape_ufc_stats/main/';
export const SKILL_DATA_FILES = { events: 'ufc_event_details.csv', results: 'ufc_fight_results.csv', stats: 'ufc_fight_stats.csv' } as const;
/** Days between reads of the data (it refreshes daily; a card adds its fights once). */
export const SKILL_REFRESH_DAYS = 3;

export const SKILL_ORDER = ['str', 'def', 'wre', 'tdd', 'dur', 'car'] as const;
export type SkillId = typeof SKILL_ORDER[number];

/** One fighter. p: percentile 0-99 among active fighters per SKILL_ORDER (null when
 *  there is nothing to rate it from). v: the rating in its own units, also per
 *  SKILL_ORDER: SS landed / absorbed per minute and TDs landed / allowed per 15
 *  against an average opponent, drops taken per 15 against average power, and the
 *  change in sig-strike margin per minute from round 1 to the full rounds after it
 *  (above 0 = pulls further ahead late).
 *  n: UFC fights, last: ms, wc: the division of the last fight the percentiles rank in. */
export interface SkillEntry { p: Array<number | null>; v: Array<number | null>; n: number; last: number; wc: string }
/** med: each rating's median among active fighters (all divisions), for the tooltips. */
export interface SkillRatingsState { v: 1; at: number; through: string; pool: number; med: Array<number | null>; fighters: Record<string, SkillEntry> }

export interface SrRound { ss: number; td: number; kd: number }
export interface SrFight { t: number; names: [string, string]; res: [string, string]; ko: boolean; secs: number; sched: number; dec: boolean; wc: string; rounds: [SrRound[], SrRound[]] }

const DIVISIONS = ['Light Heavyweight', 'Heavyweight', 'Middleweight', 'Welterweight', 'Lightweight', 'Featherweight', 'Bantamweight', 'Flyweight', 'Strawweight'];
/** "Women's Flyweight", "Light Heavyweight", ... or '' for catchweights and openweights. */
export function divisionOf(weightClass: string): string {
  const d = DIVISIONS.find(x => weightClass.includes(x));
  return d ? `${/women/i.test(weightClass) ? "Women's " : ''}${d}` : '';
}

/** The key a fighter's name is stored under: folded, lowercase, punctuation out. */
export function skillKey(name: string): string {
  return String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[.']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.length >= head.length).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

const landed = (s: string): number => { const m = String(s || '').match(/(\d+)\s+of\s+\d+/); return m ? parseInt(m[1], 10) : 0; };
const mmss = (s: string): number => { const m = String(s || '').match(/(\d+):(\d{2})/); return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 0; };

/** Fights with 5-minute rounds and per-round stats for both corners, oldest first. */
export function fightsFromCsv(eventsCsv: string, resultsCsv: string, statsCsv: string): SrFight[] {
  const when = new Map(parseCsv(eventsCsv).map(e => [e.EVENT, Date.parse(`${e.DATE} UTC`)]));
  const byBout = new Map<string, Array<Record<string, string>>>();
  for (const s of parseCsv(statsCsv)) {
    if (!/^Round \d/.test(s.ROUND)) continue;
    const k = `${s.EVENT}|${s.BOUT}`;
    const list = byBout.get(k);
    if (list) list.push(s); else byBout.set(k, [s]);
  }
  const out: SrFight[] = [];
  for (const r of parseCsv(resultsCsv)) {
    const ev = r.EVENT.trim(), bout = r.BOUT.trim();
    const t = when.get(ev);
    const fm = String(r['TIME FORMAT'] || '').match(/^(\d) Rnd \(([\d-]+)\)$/);
    if (t == null || !Number.isFinite(t) || !fm || fm[2].split('-').some(l => l !== '5')) continue;
    const endR = parseInt(r.ROUND, 10);
    const names = bout.split(/\s+vs\.\s+/);
    if (!endR || names.length !== 2) continue;
    const rows = byBout.get(`${ev}|${bout}`) || [];
    const side = names.map(n => rows.filter(x => x.FIGHTER === n)
      .sort((a, b) => parseInt(a.ROUND.slice(6), 10) - parseInt(b.ROUND.slice(6), 10))
      .map(x => ({ ss: landed(x['SIG.STR.']), td: landed(x.TD), kd: parseFloat(x.KD) || 0 })));
    if (!side[0].length || side[0].length !== side[1].length) continue;
    const res = (r.OUTCOME || '').split('/');
    out.push({ t, names: [names[0], names[1]], res: [res[0] || '', res[1] || ''], ko: /KO/i.test(r.METHOD || ''),
      secs: (endR - 1) * 300 + mmss(r.TIME), sched: parseInt(fm[1], 10), dec: /Decision/i.test(r.METHOD || ''), wc: divisionOf(r.WEIGHTCLASS || ''), rounds: [side[0], side[1]] });
  }
  return out.sort((a, b) => a.t - b.t);
}

interface RateParams { mu0: number; v0: number; tau: number; phi: number }
// Tuned on the dataset (see the header); tau is variance added per year off.
export const SKILL_RATE_PARAMS: Record<'ss' | 'td' | 'drop', RateParams> = {
  ss: { mu0: Math.log(3.5), v0: 0.25, tau: 0.01, phi: 32 },
  td: { mu0: Math.log(0.12), v0: 0.5, tau: 0.05, phi: 3 },
  drop: { mu0: Math.log(0.05), v0: 0.6, tau: 0.05, phi: 4 },
};
const YEAR = 365 * 86400e3;
interface RateState { o: number; vo: number; d: number; vd: number; t: number }

export class SkillRater {
  private st = new Map<string, RateState>();
  mu: number;
  constructor(private p: RateParams) { this.mu = p.mu0; }
  get(name: string): RateState | undefined { return this.st.get(name); }
  /** A whole card at once, so fights on the same night never see each other. */
  card(obs: Array<{ i: string; j: string; x: number; mins: number }>, t: number): void {
    const p = this.p;
    const mk = (n: string): RateState => { let s = this.st.get(n); if (!s) { s = { o: 0, vo: p.v0, d: 0, vd: p.v0, t }; this.st.set(n, s); } return s; };
    const aged = (s: RateState): [number, number] => { const y = Math.max(0, (t - s.t) / YEAR); return [Math.min(p.v0, s.vo + p.tau * y), Math.min(p.v0, s.vd + p.tau * y)]; };
    const steps = obs.filter(o => o.mins > 0.5).map(({ i, j, x, mins }) => {
      const a = mk(i), b = mk(j), va = aged(a)[0], vb = aged(b)[1];
      const e = Math.exp(this.mu + a.o + b.d) * mins;
      return { a, b, va, vb, e, x, den: p.phi + (va + vb) * e };
    });
    for (const { a, b, va, vb, e, x, den } of steps) {
      a.o += va * (x - e) / den; a.vo = va * (1 - va * e / den);
      b.d += vb * (x - e) / den; b.vd = vb * (1 - vb * e / den);
      a.t = t; b.t = t;
      this.mu += 0.0005 * Math.log((x + 1) / (e + 1));
    }
  }
}

/** Ratings as of after the last fight in `fights`. Percentiles rank fighters with
 *  3+ fights whose last one is within 3 years of the newest fight. */
export function computeSkillRatings(fights: SrFight[], at = Date.now()): SkillRatingsState {
  const R = { ss: new SkillRater(SKILL_RATE_PARAMS.ss), td: new SkillRater(SKILL_RATE_PARAMS.td), drop: new SkillRater(SKILL_RATE_PARAMS.drop) };
  const seen = new Map<string, { n: number; last: number; wc: string }>();
  // cardio: recency-weighted change in striking margin (mine minus theirs, per minute)
  // from round 1 to the full rounds after it, over the minutes it covers
  const late = new Map<string, { s: number; m: number }>();
  const HALF = 3 * YEAR;
  let i = 0;
  while (i < fights.length) {
    const t = fights[i].t;
    const obs = { ss: [] as Array<{ i: string; j: string; x: number; mins: number }>, td: [] as Array<{ i: string; j: string; x: number; mins: number }>, drop: [] as Array<{ i: string; j: string; x: number; mins: number }> };
    for (; i < fights.length && fights[i].t === t; i++) {
      const f = fights[i], mins = f.secs / 60;
      for (const k of [0, 1] as const) {
        const me = f.names[k], opp = f.names[1 - k], rs = f.rounds[k];
        const sum = (g: (r: SrRound) => number): number => rs.reduce((a, r) => a + g(r), 0);
        obs.ss.push({ i: me, j: opp, x: sum(r => r.ss), mins });
        obs.td.push({ i: me, j: opp, x: sum(r => r.td), mins });
        obs.drop.push({ i: me, j: opp, x: sum(r => r.kd) + (f.ko && f.res[1 - k] === 'L' ? 1 : 0), mins });
        const s = seen.get(me);
        seen.set(me, { n: (s?.n || 0) + 1, last: t, wc: f.wc || s?.wc || '' });
        // Full rounds only: a round a finish cut short is mostly the finishing burst.
        const full = f.dec ? rs.length : rs.length - 1;
        if (full >= 2) {
          const w = Math.pow(0.5, (at - t) / HALF), os = f.rounds[1 - k];
          const lateMins = 5 * (full - 1);
          let mine = 0, theirs = 0;
          for (let r = 1; r < full; r++) { mine += rs[r].ss; theirs += os[r].ss; }
          const change = (mine - theirs) / lateMins - (rs[0].ss - os[0].ss) / 5;
          const c = late.get(me) || { s: 0, m: 0 };
          late.set(me, { s: c.s + w * lateMins * change, m: c.m + w * lateMins });
        }
      }
    }
    R.ss.card(obs.ss, t); R.td.card(obs.td, t); R.drop.card(obs.drop, t);
  }
  const newest = fights.length ? fights[fights.length - 1].t : at;
  // 30 minutes of pseudo-rounds at no change, so a fighter with one long fight sits near 0
  const K = 30;
  const raw = new Map<string, Array<number | null>>();
  for (const [name, s] of seen) {
    if (newest - s.last > 6 * YEAR) continue;
    const a = R.ss.get(name), b = R.td.get(name), c = R.drop.get(name), l = late.get(name);
    raw.set(name, [
      a ? Math.exp(R.ss.mu + a.o) : null,
      a ? Math.exp(R.ss.mu + a.d) : null,
      b ? 15 * Math.exp(R.td.mu + b.o) : null,
      b ? 15 * Math.exp(R.td.mu + b.d) : null,
      c ? 15 * Math.exp(R.drop.mu + c.d) : null,
      l ? l.s / (l.m + K) : null,
    ]);
  }
  // Percentiles within the fighter's division (all active fighters when it has fewer
  // than 15): higher is better; defence, TD defence and durability rank the low end first.
  const better = [1, -1, 1, -1, -1, 1];
  const poolNames = [...raw.keys()].filter(n => (seen.get(n)?.n || 0) >= 3 && newest - (seen.get(n)?.last || 0) <= 3 * YEAR);
  const sortedOf = (names: string[]): number[][] => better.map((_, k) => names.map(n => raw.get(n)![k]).filter((v): v is number => v != null).sort((x, y) => x - y));
  const all = sortedOf(poolNames);
  const byDiv = new Map<string, number[][]>();
  for (const wc of new Set(poolNames.map(n => seen.get(n)!.wc))) {
    const names = poolNames.filter(n => seen.get(n)!.wc === wc);
    if (wc && names.length >= 15) byDiv.set(wc, sortedOf(names));
  }
  const pct = (sorted: number[][], k: number, v: number | null): number | null => {
    const xs = sorted[k];
    if (v == null || !xs.length) return null;
    let lo = 0, hi = xs.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] < v) lo = m + 1; else hi = m; }
    const q = Math.round(99 * lo / Math.max(1, xs.length - 1));
    return Math.max(0, Math.min(99, better[k] > 0 ? q : 99 - q));
  };
  const fighters: Record<string, SkillEntry> = {};
  for (const [name, v] of raw) {
    const s = seen.get(name)!;
    const sorted = byDiv.get(s.wc) || all;
    fighters[skillKey(name)] = { p: v.map((x, k) => pct(sorted, k, x)), v: v.map(x => (x == null ? null : Math.round(x * 100) / 100)), n: s.n, last: s.last, wc: byDiv.has(s.wc) ? s.wc : '' };
  }
  const med = all.map(xs => (xs.length ? Math.round(xs[xs.length >> 1] * 100) / 100 : null));
  return { v: 1, at, through: new Date(newest).toISOString().slice(0, 10), pool: poolNames.length, med, fighters };
}
