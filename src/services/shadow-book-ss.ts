import { cardDateMs } from './card-week.js';
import { fnNormName } from './fight-night.js';
import type { LwBook } from './line-watch.js';
import type { RoundTotalsBout } from './round-totals-archive.js';
import type { PropArchiveRecord } from '../types/index.js';

export const SHADOW_SS_KEY = 'shadow_book_ss_v1';
export const SHADOW_ENGINE_MAX_LAG_MS = 120_000;
const DAY = 86_400_000;
const BOOK_ORDER: LwBook[] = ['p6', 'pp', 'ud', 'dk', 'betr'];
type Sample = { ss: number; seconds: number; weight: number };
type Distribution = Array<[strikes: number, weight: number]>;
export type ShadowLine = { at: number; book: LwBook; line: number };
export type ShadowEngineTarget = { day: string; fighter: string; opponent: string; first: ShadowLine };
export type ShadowEngineRead = ShadowEngineTarget & { pOver: number; mean: number; modelVersion: number; calibrated: boolean };
type ShadowEngineSample = ShadowEngineRead & { savedAt: number };
export type ShadowQuote = { at: number; book: 'dk' | 'bol'; rounds: number; pOver: number };
export type ShadowForecast = { history: Distribution; duration: Distribution };
export type ShadowLock = { at: number; quote: ShadowQuote; sides: Record<string, ShadowForecast> };
export type ShadowTrial = { day: string; f1: string; f2: string; blocked?: true; lock?: ShadowLock; lines?: Record<string, ShadowLine>; engine?: Record<string, ShadowEngineSample> };
export type ShadowStore = Record<string, ShadowTrial>;
export type ShadowHistory = { date?: string | null; sigStr?: number | null; timeSecs?: number | null; oppStats?: { sigStr?: number | null } | null };

export function shadowDay(date: string | null | undefined): string | null {
  if (!date) return null;
  const ts = cardDateMs(date);
  if (!Number.isFinite(ts)) return null;
  return /^\d{4}-\d{2}-\d{2}/.exec(date)?.[0] ?? new Date(ts).toISOString().slice(0, 10);
}
export function shadowKey(day: string, f1: string, f2: string): string {
  return JSON.stringify([day, ...[fnNormName(f1), fnNormName(f2)].sort()]);
}

const implied = (v: number | null | undefined): number | null =>
  v == null || !Number.isFinite(v) || Math.abs(v) < 100 ? null : v < 0 ? -v / (100 - v) : 100 / (100 + v);
export function shadowDurationQuote(bout: RoundTotalsBout, now: number): ShadowQuote | null {
  const point = (at: number, rounds: number, over: number | null, under: number | null, book: ShadowQuote['book']): ShadowQuote | null => {
    const a = implied(over), b = implied(under);
    return at > 0 && at < now && now - at <= 14 * DAY && rounds > 0 && rounds < 3 && rounds % 1 === .5 && a != null && b != null
      ? { at, book, rounds, pOver: a / (a + b) } : null;
  };
  const dk = [bout.dk?.last, bout.dk?.open].flatMap(q => q
    ? Object.entries(q.ladder).map(([line, odds]) => point(q.at, Number(line), odds.over, odds.under, 'dk')) : [])
    .filter((q): q is ShadowQuote => !!q).sort((a, b) => b.at - a.at || Math.abs(a.rounds - 1.5) - Math.abs(b.rounds - 1.5));
  if (dk[0]) return dk[0];
  return [bout.bol?.last, bout.bol?.open].map(q => q ? point(q.at, q.line, q.over, q.under, 'bol') : null)
    .filter((q): q is ShadowQuote => !!q).sort((a, b) => b.at - a.at)[0] ?? null;
}

function samples(history: readonly ShadowHistory[], day: string, allowed: boolean): Sample[] {
  const prior = history.flatMap(r => {
    const date = shadowDay(r.date);
    const ss = allowed ? r.oppStats?.sigStr : r.sigStr;
    const seconds = r.timeSecs;
    return date && date < day && ss != null && Number.isInteger(ss) && ss >= 0 &&
      seconds != null && Number.isFinite(seconds) && seconds > 0 && seconds <= 900 ? [{ date, ss, seconds }] : [];
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return prior.length >= 3 ? prior.map(({ ss, seconds }) => ({ ss, seconds, weight: .5 / prior.length })) : [];
}
function distribution(points: Sample[]): Distribution {
  const totals = new Map<number, number>();
  for (const p of points) totals.set(p.ss, (totals.get(p.ss) ?? 0) + p.weight);
  return [...totals.entries()].sort((a, b) => a[0] - b[0]);
}
/** Keep historical strike/time paths intact; change only their duration weights. */
export function shadowForecast(own: readonly ShadowHistory[], opponent: readonly ShadowHistory[], day: string, quote: ShadowQuote): ShadowForecast | null {
  const a = samples(own, day, false), b = samples(opponent, day, true);
  if (!a.length || !b.length || !(quote.pOver > 0 && quote.pOver < 1)) return null;
  const points = [...a, ...b], cut = quote.rounds * 300;
  // At an exact clock boundary the book's grading convention may differ.
  if (points.some(p => p.seconds === cut)) return null;
  const long = points.filter(p => p.seconds > cut).reduce((sum, p) => sum + p.weight, 0);
  if (!(long > 1e-9 && long < 1 - 1e-9)) return null;
  const moved = points.map(p => ({ ...p, weight: p.weight * (p.seconds > cut ? quote.pOver / long : (1 - quote.pOver) / (1 - long)) }));
  if (1 / moved.reduce((sum, p) => sum + p.weight ** 2, 0) < 4) return null;
  return { history: distribution(points), duration: distribution(moved) };
}

/** Block unknown-time captures and invalidated trials permanently, even if lines are cleared. */
export function observeShadowSs(trial: ShadowTrial, fighter: string, line: ShadowLine | null): boolean {
  const key = fnNormName(fighter);
  if (trial.blocked || !key || ![fnNormName(trial.f1), fnNormName(trial.f2)].includes(key)) return false;
  if (!trial.lock || !line || !Number.isFinite(line.at) || line.at <= trial.lock.at) {
    trial.blocked = true;
    delete trial.lock;
    delete trial.lines;
    delete trial.engine;
    return true;
  }
  const prior = trial.lines?.[key];
  if (prior && (prior.at < line.at || (prior.at === line.at && BOOK_ORDER.indexOf(prior.book) <= BOOK_ORDER.indexOf(line.book)))) return false;
  if (trial.engine?.[key]) delete trial.engine[key];
  (trial.lines ??= {})[key] = line;
  return true;
}

const sameFirst = (a: ShadowLine | undefined, b: ShadowLine | undefined): boolean =>
  !!a && !!b && a.line === b.line && a.at === b.at && a.book === b.book;
const freshFirst = (first: ShadowLine, now: number): boolean =>
  first.line > 0 && first.line % 1 === .5 && now >= first.at && now - first.at <= SHADOW_ENGINE_MAX_LAG_MS;

export function shadowEngineTargets(trials: ShadowStore, day: string, now: number): ShadowEngineTarget[] {
  return Object.values(trials).flatMap(t => t.day !== day || t.blocked || !t.lock ? []
    : [[t.f1,t.f2],[t.f2,t.f1]].flatMap(([fighter,opponent]) => {
      const name = fnNormName(fighter);
      const first = t.lines?.[name];
      return first && first.at > t.lock!.at && t.lock!.sides[name] && !t.engine?.[name] && freshFirst(first, now)
        ? [{ day, fighter, opponent, first }] : [];
    }));
}

export function saveShadowEngine(trial: ShadowTrial, read: ShadowEngineRead, active: ShadowLine, now: number): boolean {
  const name = fnNormName(read.fighter);
  const first = trial.lines?.[name];
  if (!first || !trial.lock?.sides[name] || trial.blocked || trial.engine?.[name] ||
      first.at <= trial.lock.at || !freshFirst(first, now) ||
      shadowKey(read.day, read.fighter, read.opponent) !== shadowKey(trial.day, trial.f1, trial.f2) ||
      !sameFirst(first, read.first) || !sameFirst(first, active) ||
      !Number.isFinite(read.pOver) || read.pOver < 0 || read.pOver > 1 ||
      !Number.isFinite(read.mean) || read.mean < 0 || !Number.isInteger(read.modelVersion) || read.modelVersion < 1 ||
      typeof read.calibrated !== 'boolean') return false;
  (trial.engine ??= {})[name] = { day: trial.day, fighter: read.fighter, opponent: read.opponent, first: { ...first },
    pOver: read.pOver, mean: read.mean, modelVersion: read.modelVersion, calibrated: read.calibrated, savedAt: now };
  return true;
}
export function lockShadowSs(trial: ShadowTrial, quote: ShadowQuote, now: number, getHistory: (name: string) => readonly ShadowHistory[]): boolean {
  if (trial.blocked || trial.lock || !(quote.at > 0 && quote.at < now) || !(now < Date.parse(trial.day))) return false;
  const sides: ShadowLock['sides'] = {};
  for (const [f, o] of [[trial.f1, trial.f2], [trial.f2, trial.f1]]) {
    const forecast = shadowForecast(getHistory(f), getHistory(o), trial.day, quote);
    if (forecast) sides[fnNormName(f)] = forecast;
  }
  if (!Object.keys(sides).length) return false;
  trial.lock = { at: now, quote, sides };
  return true;
}

const median = (xs: Distribution): number => {
  let sum = 0;
  for (const [count, weight] of xs) if ((sum += weight) >= .5 - 1e-9) return count;
  return xs[xs.length - 1]![0];
};
const over = (xs: Distribution, line: number): number | null => {
  const decided = xs.reduce((n, [s, w]) => n + (s !== line ? w : 0), 0);
  return decided > 1e-9 ? xs.reduce((n, [s, w]) => n + (s > line ? w : 0), 0) / decided : null;
};
export function gradeShadowSs(trials: ShadowStore, settled: readonly PropArchiveRecord[]) {
  const actual = new Map<string, Set<number>>();
  for (const r of settled) {
    const day = shadowDay(r.date);
    if (r.propType !== 'SS' || !day || r.dismissed || !r.fighter || !r.opponent || !Number.isInteger(r.result) || r.result < 0) continue;
    const k = shadowKey(day, r.fighter, r.opponent) + '|' + fnNormName(r.fighter);
    const set = actual.get(k) ?? new Set<number>();
    set.add(r.result);
    actual.set(k, set);
  }
  const grades: Array<{ day: string; line: number; actual: number; history: number; duration: number; hOver: number | null; dOver: number | null; engine?: ShadowEngineSample }> = [];
  let locked = 0;
  for (const t of Object.values(trials)) {
    if (!t.lock || t.blocked || t.lock.at >= Date.parse(t.day) || t.lock.quote.at >= t.lock.at) continue;
    for (const [name, dist] of Object.entries(t.lock.sides)) {
      locked++;
      const first = t.lines?.[name];
      if (!first || first.at <= t.lock.at || !dist.history.length || !dist.duration.length) continue;
      const set = actual.get(shadowKey(t.day, t.f1, t.f2) + '|' + name);
      if (set?.size !== 1) continue;
      const saved = t.engine?.[name];
      const engine = saved && sameFirst(saved.first, first) && freshFirst(first, saved.savedAt) ? saved : undefined;
      grades.push({ day: t.day, line: first.line, actual: [...set][0]!, history: median(dist.history), duration: median(dist.duration),
        hOver: over(dist.history, first.line), dOver: over(dist.duration, first.line), engine });
    }
  }
  const probability = grades.filter(g => g.actual !== g.line && g.hOver != null && g.dOver != null);
  const avg = (values: number[]): number | null => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const matched = probability.filter(g => g.engine);
  const brier = (p: number, g: typeof grades[number]): number => (p - Number(g.actual > g.line)) ** 2;
  return { locked, graded: grades.length, cards: new Set(grades.map(g => g.day)).size, probabilityN: probability.length,
    mae: { history: avg(grades.map(g => Math.abs(g.history - g.actual))), duration: avg(grades.map(g => Math.abs(g.duration - g.actual))),
      firstLine: avg(grades.map(g => Math.abs(g.line - g.actual))) },
    brier: { history: avg(probability.map(g => (g.hOver! - Number(g.actual > g.line)) ** 2)),
      duration: avg(probability.map(g => (g.dOver! - Number(g.actual > g.line)) ** 2)) },
    engineBenchmark: { n: matched.length, cards: new Set(matched.map(g => g.day)).size,
      calibrated: matched.filter(g => g.engine!.calibrated).length,
      modelVersions: [...new Set(matched.map(g => g.engine!.modelVersion))].sort((a, b) => a - b),
      brier: { history: avg(matched.map(g => brier(g.hOver!, g))), duration: avg(matched.map(g => brier(g.dOver!, g))),
        postedLineEngine: avg(matched.map(g => brier(g.engine!.pOver, g))) },
      mae: { historyMedian: avg(matched.map(g => Math.abs(g.history - g.actual))),
        durationMedian: avg(matched.map(g => Math.abs(g.duration - g.actual))),
        postedLineEngineMean: avg(matched.map(g => Math.abs(g.engine!.mean - g.actual))),
        firstLine: avg(matched.map(g => Math.abs(g.line - g.actual))) } } };
}
