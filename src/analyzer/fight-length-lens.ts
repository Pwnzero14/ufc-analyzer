import type { SensesData } from '../services/senses.js';

export type FightLengthMode = 'all' | 'full' | 'finish';
export const FIGHT_LENGTH_OPTIONS = [['all', 'All'], ['full', 'Full distance'], ['finish', 'Finishes']] as const;
export type HistoricalRounds = 3 | 5;
export type FightLengthEvidence = { scheduledRounds?: HistoricalRounds | null; technicalDecision?: boolean };
type Row = FightLengthEvidence & {
  round?: number | null; timeSecs?: number | null; method?: string | null;
  date?: string | null; sigStr?: number | null; oppStats?: { sigStr?: number | null } | null;
};

function historicalRounds(value: unknown): HistoricalRounds | null { return value === 3 || value === 5 ? value : null; }
const keyOf = (name: string): string => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** UFCStats' Time format is the schedule, not the round in which the fight ended. */
export function fightLengthEvidence(html: string, rawMethod: string): FightLengthEvidence {
  const format = html.match(/Time format:\s*<\/i>\s*(?:<[^>]+>\s*)*([35])\s*Rnd\s*\(([\d\s-]+)\)/i);
  const rounds = historicalRounds(Number(format?.[1]));
  const minutes = format?.[2].split('-').map(Number);
  return {
    ...(rounds && minutes?.length === rounds && minutes.every(n => n === 5) ? { scheduledRounds: rounds } : {}),
    ...(/\btechnical\b/i.test(rawMethod) && /\bdecision\b/i.test(rawMethod) ? { technicalDecision: true } : {}),
  };
}

type Schedules = Pick<SensesData, 'fighters'>;
let schedulePromise: Promise<Schedules | null> | undefined;
let schedules: Schedules | null = null;
const scheduleIndex = new WeakMap<Schedules, Map<string, SensesData['fighters'][string] | null>>();

export function loadFightLengthSchedules(): Promise<Schedules | null> {
  return schedulePromise ??= import('../data/senses-fights.js')
    .then(m => { schedules = m.default; return schedules; }).catch(() => null);
}

/** Only borrow a schedule from the shipped UFCStats copy on an unambiguous dated stat match. */
export function matchedFightLengthRounds(name: string, row: Row, source: Schedules | null = schedules): HistoricalRounds | null {
  if (historicalRounds(row.scheduledRounds)) return historicalRounds(row.scheduledRounds);
  if (!source || !row.date || !Number.isFinite(row.timeSecs) || !Number.isFinite(row.sigStr)) return null;
  const ms = Date.parse(row.date);
  if (!Number.isFinite(ms)) return null;
  const day = Number(new Date(ms).toISOString().slice(0, 10).replace(/-/g, ''));
  let byName = scheduleIndex.get(source);
  if (!byName) {
    byName = new Map();
    for (const [n, data] of Object.entries(source.fighters)) {
      const key = keyOf(n);
      byName.set(key, byName.has(key) ? null : data);
    }
    scheduleIndex.set(source, byName);
  }
  const match = byName.get(keyOf(name))?.f.filter(x => x[0] === day && x[2] === row.timeSecs && x[4] === row.sigStr
    && (row.oppStats?.sigStr == null || x[5] === row.oppStats.sigStr));
  return match?.length === 1 ? historicalRounds(match[0][1]) : null;
}

export function fightLengthGroup(row: Row, scheduled: HistoricalRounds | null): { mode: 'full' | 'finish'; rounds: HistoricalRounds | null } | null {
  const { timeSecs: sec, round } = row;
  if (sec == null || !Number.isFinite(sec) || round == null || !Number.isInteger(round) || round < 1 || round > 5
      || sec <= (round - 1) * 300 || sec > round * 300 || (scheduled != null && round > scheduled)) return null;
  if (row.technicalDecision) return null;
  const method = String(row.method ?? '').trim().toUpperCase();
  if (/^(?:[USM][ -])?DEC$|^(?:(?:UNANIMOUS|SPLIT|MAJORITY)\s+)?DECISION$/.test(method)) {
    const ended = historicalRounds(round);
    return ended && sec === ended * 300 && (scheduled == null || scheduled === ended) ? { mode: 'full', rounds: ended } : null;
  }
  if (/^(?:KO(?:\/TKO)?|TKO|SUB(?:MISSION)?|TECHNICAL SUBMISSION)$/.test(method)) {
    return { mode: 'finish', rounds: scheduled };
  }
  return null;
}
