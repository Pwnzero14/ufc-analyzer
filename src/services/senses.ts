// 818 · New senses (MODEL v90). The fighter cache keeps a fight's totals and round 1
// strikes. This reads what it never kept, from the public UFCStats copy
// (src/data/senses-fights.ts, written by dev/build-senses.mjs): strikes landed and taken
// in each of the first three rounds, so the model sees who starts fast and who builds or
// fades, and takedown ATTEMPTS for and against, so it sees who will spend round 1
// shooting or defending shots even when few takedowns land.
//
// A gradient-boosted model, trained offline on ~48 thousand rebuilt round 1 SS lines from
// past UFC fights (the Time Machine), reads those plus the usual record (output, damage
// taken, minutes, finishes, takedowns, control, wins; career / last 5 / last 3, both
// fighters), height, reach, age, layoff and the posted line, and gives the chance the
// round 1 SS line goes over. The sense groups were chosen on history alone (fights from
// July 2024 on, model trained on earlier ones): round-by-round pace and takedown attempts
// each sharpened it; strike location, accuracy and knockdowns did not and are left out.
// The analyzer lets it call the round 1 SS side only where it is sure (see analyzer.ts).
//
// The SAME sensesFeatures() builds the training rows offline, so the model sees exactly
// what it is fed here. The trees live in src/data/senses-r1-model.ts (generated; three
// fits with different seeds, averaged, because one fit's read of a line moves a few points).
import { tmEval, type TmModel } from './tm-lines.js';

/** [yyyymmdd, rounds scheduled, seconds fought, won, SS, opp SS, TD, TD attempts, opp TD,
 *  opp TD attempts, control seconds, R1 SS, R2 SS, R3 SS, opp R1 SS, opp R2 SS, opp R3 SS,
 *  opp control seconds] */
export type SensesRow = number[];
export interface SensesFighter { n?: string | null; h: number | null; r: number | null; b: string | null; f: SensesRow[] }
export interface SensesData { asOf: string; fighters: Record<string, SensesFighter> }

export function sensesKey(n: string): string {
  return String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
}
const WINDOWS: Array<['all' | 'l5' | 'l3', number | null]> = [['all', null], ['l5', 5], ['l3', 3]];
const AGG = ['n', 'ss', 'sspm', 'abspm', 'mins', 'fin', 'wins', 'tdp15', 'tdcp15', 'ctrlpm', 'r1',
  'r1pm', 'r2pm', 'r3pm', 'ar1pm', 'ar2pm', 'ar3pm', 'fade', 'afade', 'r1fin',
  'tdap15', 'tdfp15', 'tdacc', 'tddef'] as const;
export const SENSES_FEATURES: string[] = ['sched',
  ...['h', 'o'].flatMap(t => ['height', 'reach', 'age', 'days'].map(k => `${t}_${k}`)),
  ...['h', 'o'].flatMap(t => WINDOWS.flatMap(([w]) => AGG.map(k => `${t}_${w}_${k}`)))];
/** 819: the control model also reads control GIVEN UP per minute and the share of the fight
 *  spent out of anyone's control (appended, so the round 1 model's inputs keep their order). */
export const SENSES_CTRL_FEATURES: string[] = [...SENSES_FEATURES,
  ...['h', 'o'].flatMap(t => WINDOWS.flatMap(([w]) => ['octrlpm', 'standshare'].map(k => `${t}_${w}_${k}`)))];

const ymdMs = (ymd: number): number => Date.UTC(Math.floor(ymd / 10000), Math.floor(ymd / 100) % 100 - 1, ymd % 100);
const sum = (H: SensesRow[], i: number): number => H.reduce((a, x) => a + x[i], 0);
function agg(H: SensesRow[], into: Record<string, number>, p: string): void {
  const N = H.length;
  if (!N) return;
  const mins = sum(H, 2) / 60 || 1e-9, ss = sum(H, 4), ab = sum(H, 5), td = sum(H, 6), tda = sum(H, 7), otd = sum(H, 8), otda = sum(H, 9);
  into[`${p}_n`] = N;
  into[`${p}_ss`] = ss / N;
  into[`${p}_sspm`] = ss / mins;
  into[`${p}_abspm`] = ab / mins;
  into[`${p}_mins`] = mins / N;
  into[`${p}_fin`] = H.filter(x => x[2] < x[1] * 300 - 0.6).length / N;
  into[`${p}_wins`] = sum(H, 3) / N;
  into[`${p}_tdp15`] = td / mins * 15;
  into[`${p}_tdcp15`] = otd / mins * 15;
  into[`${p}_ctrlpm`] = sum(H, 10) / mins;
  into[`${p}_r1`] = sum(H, 11) / N;
  // Pace in each round, over the fights that went through that whole round.
  for (let i = 0; i < 3; i++) {
    const full = H.filter(x => x[2] >= (i + 1) * 300 - 0.6);
    if (!full.length) continue;
    into[`${p}_r${i + 1}pm`] = sum(full, 11 + i) / (5 * full.length);
    into[`${p}_ar${i + 1}pm`] = sum(full, 14 + i) / (5 * full.length);
  }
  if (into[`${p}_r3pm`] != null && into[`${p}_r1pm`] > 0) into[`${p}_fade`] = into[`${p}_r3pm`] / into[`${p}_r1pm`];
  if (into[`${p}_ar3pm`] != null && into[`${p}_ar1pm`] > 0) into[`${p}_afade`] = into[`${p}_ar3pm`] / into[`${p}_ar1pm`];
  into[`${p}_r1fin`] = H.filter(x => x[2] < 300).length / N;
  into[`${p}_tdap15`] = tda / mins * 15;
  into[`${p}_tdfp15`] = otda / mins * 15;
  if (tda > 0) into[`${p}_tdacc`] = td / tda;
  if (otda > 0) into[`${p}_tddef`] = 1 - otd / otda;
  const octrl = sum(H, 17);
  if (Number.isFinite(octrl)) {
    into[`${p}_octrlpm`] = octrl / mins;
    into[`${p}_standshare`] = Math.max(mins - (sum(H, 10) + octrl) / 60, 0.5) / mins;
  }
}
/** A fighter's fights before the card (half a day of slack, like the line model), oldest first. */
export const sensesHistory = (f: SensesFighter | null | undefined, cardMs: number): SensesRow[] =>
  (f?.f || []).filter(x => ymdMs(x[0]) < cardMs - 12 * 3600e3);
/** Feature map for one fighter on a card. Missing values stay out (NaN in the vector). */
export function sensesFeatures(me: SensesFighter | null | undefined, opp: SensesFighter | null | undefined, cardMs: number, rounds: number): Record<string, number> {
  const H = sensesHistory(me, cardMs), O = sensesHistory(opp, cardMs);
  const f: Record<string, number> = { sched: rounds === 5 ? 5 : 3, nH: H.length, nO: O.length };
  for (const [t, who, src] of [['h', me, H], ['o', opp, O]] as Array<[string, SensesFighter | null | undefined, SensesRow[]]>) {
    if (who?.h != null) f[`${t}_height`] = who.h;
    if (who?.r != null) f[`${t}_reach`] = who.r;
    const born = who?.b ? Date.parse(who.b) : NaN;
    if (Number.isFinite(born)) f[`${t}_age`] = (cardMs - born) / (365.25 * 864e5);
    if (src.length) f[`${t}_days`] = Math.round((cardMs - ymdMs(src[src.length - 1][0])) / 864e5);
    for (const [w, n] of WINDOWS) agg(n ? src.slice(-n) : src, f, `${t}_${w}`);
  }
  return f;
}
const fin = (v: number | undefined): number => (v != null && Number.isFinite(v) ? v : NaN);
/** The model's input row: the features, then the line, line / last-5 round 1 average,
 *  line / career round 1 average, line - last-5 round 1 average (same order as the fit). */
export function sensesVector(f: Record<string, number>, line: number): number[] {
  const a5 = fin(f.h_l5_r1), aa = fin(f.h_all_r1);
  return [...SENSES_FEATURES.map(k => fin(f[k])), line, a5 ? line / a5 : NaN, aa ? line / aa : NaN, Number.isNaN(a5) ? NaN : line - a5];
}

/** Control minutes per fight over a window (from control per minute and minutes per fight). */
const ctrlPerFight = (f: Record<string, number>, w: string): number => fin(f[`h_${w}_ctrlpm`]) * fin(f[`h_${w}_mins`]) / 60;
/** The control model's input row: the features, the line (minutes), line / last-5 control
 *  minutes per fight (same order as the fit). */
export function sensesCtrlVector(f: Record<string, number>, line: number): number[] {
  const a5 = ctrlPerFight(f, 'l5');
  return [...SENSES_CTRL_FEATURES.map(k => fin(f[k])), line, a5 ? line / a5 : NaN];
}

/** Takedowns landed per fight over a window (from takedowns per 15 minutes and minutes per fight). */
const tdPerFight = (f: Record<string, number>, w: string): number => fin(f[`h_${w}_tdp15`]) * fin(f[`h_${w}_mins`]) / 15;
/** The takedown model's input row: the control model's features, the line, line - last-5
 *  takedowns per fight, line - career takedowns per fight (same order as the fit). */
export function sensesTdVector(f: Record<string, number>, line: number): number[] {
  return [...SENSES_CTRL_FEATURES.map(k => fin(f[k])), line, line - tdPerFight(f, 'l5'), line - tdPerFight(f, 'all')];
}
/** 868: the full-fight SS model's input row: the control model's features, the line, line -
 *  last-5 SS per fight, line - career SS per fight (same order as the fit). */
export function sensesSsVector(f: Record<string, number>, line: number): number[] {
  return [...SENSES_CTRL_FEATURES.map(k => fin(f[k])), line, line - fin(f.h_l5_ss), line - fin(f.h_all_ss)];
}

let _data: SensesData | null = null;
let _model: TmModel[] | null = null;
let _ctrlModel: TmModel[] | null = null;
let _tdModel: TmModel[] | null = null;
let _ssModel: TmModel[] | null = null;
let _ftModel: TmModel[] | null = null;
let _loading: Promise<boolean> | null = null;
export function loadSenses(): Promise<boolean> {
  if (_data && _model) return Promise.resolve(true);
  if (!_loading) {
    _loading = Promise.all([import('../data/senses-fights.js'), import('../data/senses-r1-model.js'), import('../data/senses-ctrl-model.js'), import('../data/senses-td-model.js'), import('../data/senses-ss-model.js'), import('../data/senses-ft-model.js')])
      .then(([d, m, c, t, ss, ft]: [{ default: SensesData }, { default: TmModel[] }, { default: TmModel[] }, { default: TmModel[] }, { default: TmModel[] }, { default: TmModel[] }]) => { _data = d.default; _model = m.default; _ctrlModel = c.default; _tdModel = t.default; _ssModel = ss.default; _ftModel = ft.default; return true; })
      .catch(() => false);
  }
  return _loading;
}
export const sensesReady = (): boolean => _data != null && !!_model?.length;
/** Test hook: hand the data and model in (the replay scripts use it). */
export function setSenses(d: SensesData | null, m: TmModel[] | null, c: TmModel[] | null = null, t: TmModel[] | null = null, ss: TmModel[] | null = null, ft: TmModel[] | null = null): void { _data = d; _model = m; _ctrlModel = c; _tdModel = t; _ssModel = ss; _ftModel = ft; }
export const sensesAsOf = (): string | null => _data?.asOf ?? null;

export interface SensesRead {
  /** Chance the round 1 SS line goes over. */
  p: number;
  /** His round 1 pace (landed per minute) and the opponent's round 1 pace allowed, last 5. */
  r1pm: number | null; oppR1Allowed: number | null;
  /** Takedown attempts per 15 minutes: the opponent's own, last 5. */
  oppTdAtt: number | null;
  n: number;
}
/** The model's read of this round 1 SS line, or null when it can't speak: not loaded, the
 *  fighter isn't in the data or has no UFC fight before the card, or the data is behind
 *  the fighter cache (`cacheFights` = his UFC fights before the card in the cache). */
export function sensesR1(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesRead | null {
  if (!_data || !_model?.length || !Number.isFinite(line) || line <= 0) return null;
  const me = _data.fighters[sensesKey(name)];
  if (!me) return null;
  const opp = oppName ? _data.fighters[sensesKey(oppName)] ?? null : null;
  const f = sensesFeatures(me, opp, cardMs, rounds);
  if (!(f.nH >= 1)) return null;
  if (cacheFights != null && cacheFights > f.nH) return null;
  // Three fits of the same model (different seeds); their chances are averaged.
  const x = sensesVector(f, line);
  const p = _model.reduce((a, m) => a + 1 / (1 + Math.exp(-tmEval(m, x))), 0) / _model.length;
  if (!Number.isFinite(p)) return null;
  return { p, r1pm: f.h_l5_r1pm ?? null, oppR1Allowed: f.o_l5_ar1pm ?? null, oppTdAtt: f.o_l5_tdap15 ?? null, n: f.nH };
}

export interface SensesCtrlRead {
  /** Chance the control line goes over. */
  p: number;
  /** Last 5: the opponent's control given up per 15 minutes, his takedown attempts per 15
   *  minutes, the opponent's takedown defence (0-1). */
  oppCtrlGiven: number | null; tdAtt: number | null; oppTdDef: number | null;
  n: number;
}
/** The model's read of a control line (minutes), or null when it can't speak: not loaded,
 *  fewer than 2 UFC fights before the card, not in the data, or the data is behind the cache. */
export function sensesCtrl(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesCtrlRead | null {
  if (!_data || !_ctrlModel?.length || !Number.isFinite(line) || line <= 0) return null;
  const me = _data.fighters[sensesKey(name)];
  if (!me) return null;
  const opp = oppName ? _data.fighters[sensesKey(oppName)] ?? null : null;
  const f = sensesFeatures(me, opp, cardMs, rounds);
  if (!(f.nH >= 2)) return null;
  if (cacheFights != null && cacheFights > f.nH) return null;
  const x = sensesCtrlVector(f, line);
  const p = _ctrlModel.reduce((a, m) => a + 1 / (1 + Math.exp(-tmEval(m, x))), 0) / _ctrlModel.length;
  if (!Number.isFinite(p)) return null;
  return { p, oppCtrlGiven: f.o_l5_octrlpm != null ? f.o_l5_octrlpm / 60 * 15 : null, tdAtt: f.h_l5_tdap15 ?? null, oppTdDef: f.o_l5_tddef ?? null, n: f.nH };
}

export interface SensesTdRead {
  /** Chance the takedown line goes over. */
  p: number;
  /** Last 5: his takedown attempts per 15 minutes and how many of them land (0-1), the
   *  opponent's takedown defence (0-1). */
  tdAtt: number | null; tdAcc: number | null; oppTdDef: number | null;
  n: number;
}
/** The model's read of a takedown line, or null when it can't speak: not loaded, no UFC
 *  fight before the card, not in the data, or the data is behind the cache. */
export function sensesTd(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesTdRead | null {
  if (!_data || !_tdModel?.length || !Number.isFinite(line) || line <= 0) return null;
  const me = _data.fighters[sensesKey(name)];
  if (!me) return null;
  const opp = oppName ? _data.fighters[sensesKey(oppName)] ?? null : null;
  const f = sensesFeatures(me, opp, cardMs, rounds);
  if (!(f.nH >= 1)) return null;
  if (cacheFights != null && cacheFights > f.nH) return null;
  const x = sensesTdVector(f, line);
  const p = _tdModel.reduce((a, m) => a + 1 / (1 + Math.exp(-tmEval(m, x))), 0) / _tdModel.length;
  if (!Number.isFinite(p)) return null;
  return { p, tdAtt: f.h_l5_tdap15 ?? null, tdAcc: f.h_l5_tdacc ?? null, oppTdDef: f.o_l5_tddef ?? null, n: f.nH };
}

export interface SensesSsRead {
  /** Chance the full-fight SS line goes over. */
  p: number;
  /** Last 5: his SS per fight and landed per minute, what the opponent gives up per minute. */
  ssPerFight: number | null; sspm: number | null; oppAbsorbed: number | null;
  n: number;
}
/** 868 · The full-fight SS model's read of an SS line, or null when it can't speak: not
 *  loaded, fewer than 3 UFC fights before the card, not in the data, or the data is behind
 *  the cache. */
export function sensesSs(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): SensesSsRead | null {
  if (!_data || !_ssModel?.length || !Number.isFinite(line) || line <= 0) return null;
  const me = _data.fighters[sensesKey(name)];
  if (!me) return null;
  const opp = oppName ? _data.fighters[sensesKey(oppName)] ?? null : null;
  const f = sensesFeatures(me, opp, cardMs, rounds);
  if (!(f.nH >= 3)) return null;
  if (cacheFights != null && cacheFights > f.nH) return null;
  const x = sensesSsVector(f, line);
  const p = _ssModel.reduce((a, m) => a + 1 / (1 + Math.exp(-tmEval(m, x))), 0) / _ssModel.length;
  if (!Number.isFinite(p)) return null;
  return { p, ssPerFight: f.h_l5_ss ?? null, sspm: f.h_l5_sspm ?? null, oppAbsorbed: f.o_l5_abspm ?? null, n: f.nH };
}

/** 871 · Goes-the-distance model: the chance the fight passes `line` minutes, from his view
 *  (the control model's features, the line, and the line as a share of the scheduled
 *  minutes). Null when it can't speak (not loaded, no UFC fight before the card, not in the
 *  data, or the data is behind the cache). Read only by a tracking Challenger. */
export function sensesFt(name: string, oppName: string | null | undefined, cardMs: number, rounds: number, line: number, cacheFights?: number | null): number | null {
  if (!_data || !_ftModel?.length || !Number.isFinite(line) || line <= 0) return null;
  const me = _data.fighters[sensesKey(name)];
  if (!me) return null;
  const opp = oppName ? _data.fighters[sensesKey(oppName)] ?? null : null;
  const r = rounds === 5 ? 5 : 3;
  const f = sensesFeatures(me, opp, cardMs, r);
  if (!(f.nH >= 1)) return null;
  if (cacheFights != null && cacheFights > f.nH) return null;
  const x = [...SENSES_CTRL_FEATURES.map(k => fin(f[k])), line, line / (r * 5)];
  const p = _ftModel.reduce((a, m) => a + 1 / (1 + Math.exp(-tmEval(m, x))), 0) / _ftModel.length;
  return Number.isFinite(p) ? p : null;
}

// 823 · Fight map. Where a fight is likely to happen, from both fighters' last 6 UFC
// fights (3 at least each): the share of the fight each spends in control and the share
// left open (on the feet or scrambling), takedown attempts each way, and who is likelier
// to land more in round 1. Display only: it does not move a lean.
// Fitted on 2012-2020 fights and graded on 2021 on (3,164 fighter-fights, lab script
// engine-diag/senses-818/fight-map/fm2.py): the control share missed by 14 points on
// average against 16 for a flat guess, and was calibrated (called 5-10% -> 8% happened,
// 20-30% -> 27%, 30%+ -> 41%); the fighter it gave 10+ points more control had more 77%
// of the time; the round 1 call was right 64% overall and 70% when it said 60%+.
export interface FightMap {
  /** Share of the fight: him in control, the opponent in control, neither. They sum to 1. */
  ctrl: number; oppCtrl: number; open: number;
  /** Takedown attempts per 15 minutes each way. */
  tda: number; oppTda: number;
  /** Chance he lands more significant strikes in round 1. */
  r1: number;
  n: number; oppN: number;
}
const MAP_WINDOW = 6, MAP_MIN = 3;
function mapProfile(H: SensesRow[]): { c: number; oc: number; tda: number; otda: number; r1: number; or1: number } | null {
  H = H.slice(-MAP_WINDOW);
  if (H.length < MAP_MIN || H.some(x => x.length < 18)) return null;
  const M = sum(H, 2) / 60, m1 = H.reduce((a, x) => a + Math.min(x[2], 300), 0) / 60;
  if (!(M > 0) || !(m1 > 0)) return null;
  return { c: sum(H, 10) / 60 / M, oc: sum(H, 17) / 60 / M, tda: sum(H, 7) / M * 15, otda: sum(H, 9) / M * 15, r1: sum(H, 11) / m1, or1: sum(H, 14) / m1 };
}
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export function sensesFightMap(name: string, oppName: string | null | undefined, cardMs: number): FightMap | null {
  if (!_data || !oppName) return null;
  const HA = sensesHistory(_data.fighters[sensesKey(name)], cardMs), HB = sensesHistory(_data.fighters[sensesKey(oppName)], cardMs);
  const a = mapProfile(HA), b = mapProfile(HB);
  if (!a || !b) return null;
  // Control share = what he usually takes and what the opponent usually gives up.
  let ctrl = clamp01(-0.004 + 0.489 * a.c + 0.423 * b.oc), oppCtrl = clamp01(-0.004 + 0.489 * b.c + 0.423 * a.oc);
  if (ctrl + oppCtrl > 0.95) { const k = 0.95 / (ctrl + oppCtrl); ctrl *= k; oppCtrl *= k; }
  const tda = Math.max(0, 0.01 + 0.631 * a.tda + 0.264 * b.otda), oppTda = Math.max(0, 0.01 + 0.631 * b.tda + 0.264 * a.otda);
  // Round 1: his round 1 pace against the opponent's, and what each lets through.
  const r1 = 1 / (1 + Math.exp(-(0.315 * (a.r1 - b.r1) + 0.312 * (b.or1 - a.or1))));
  return { ctrl, oppCtrl, open: 1 - ctrl - oppCtrl, tda, oppTda, r1, n: Math.min(HA.length, MAP_WINDOW), oppN: Math.min(HB.length, MAP_WINDOW) };
}

/** 1019: a fighter's own takedown attempts per UFC fight across the data file, for telling
 *  opponents who really shoot from those who don't. Null when the data isn't loaded or the
 *  fighter isn't in it (the file holds fighters active since 2024). */
export function sensesTdShotsPerFight(name: string | null | undefined): { perFight: number; n: number } | null {
  if (!_data || !name) return null;
  const f = _data.fighters[sensesKey(name)];
  if (!f?.f?.length) return null;
  return { perFight: f.f.reduce((a, x) => a + (x[7] || 0), 0) / f.f.length, n: f.f.length };
}

/** 1019: expected takedowns from attempts: his attempts a UFC fight times the share of
 *  attempts the opponent has let through, pulled toward the UFC's 38% by 8 attempts. Both
 *  need 3+ UFC fights in the data. The same read the TD attempts Challengers were tested on
 *  (engine-diag/td-attempts-1019/t1.py). */
export function sensesTdExpected(name: string, oppName: string | null | undefined): { shots: number; through: number; exp: number } | null {
  if (!_data || !oppName) return null;
  const me = _data.fighters[sensesKey(name)], op = _data.fighters[sensesKey(oppName)];
  if (!me || !op || me.f.length < 3 || op.f.length < 3) return null;
  const shots = me.f.reduce((a, x) => a + x[7], 0) / me.f.length;
  const through = (op.f.reduce((a, x) => a + x[8], 0) + 0.38 * 8) / (op.f.reduce((a, x) => a + x[9], 0) + 8);
  return { shots, through, exp: shots * through };
}
