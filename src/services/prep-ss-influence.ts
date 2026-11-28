import { isFinish } from '../analyzer/fantasy-scoring.js';
import type { FightResult, FighterDB } from '../types/index.js';

export interface PrepSsInfluence {
  estimate: number;
  without: number;
  side: 'fighter' | 'opponent' | 'both';
  pastOpponent: string;
  date: string;
  landed: number;
}

const MIN_HISTORY = 3;
const display = (value: number): number => Math.round(value * 10) / 10;

function omit(db: FighterDB, fight: FightResult | undefined): FighterDB {
  if (!fight) return db;
  const history = db.history.filter(f => f !== fight);
  const strikes = history.flatMap(f => f.sigStr != null ? [f.sigStr] : []);
  const minutes = history.flatMap(f => f.timeSecs != null && f.timeSecs > 0 ? [f.timeSecs / 60] : []);
  const avg = (xs: number[]): number => Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1));
  const valid = history.filter(f => (f.fp ?? 0) > 0);
  // Rebuild the history summaries SS reads. Career header stats and matchup inputs
  // stay fixed; the career header is a separate input, not a sum of the loaded rows.
  return {
    ...db, history,
    avgSigStr: strikes.length ? avg(strikes) : db.slpm != null ? Number((db.slpm * 15).toFixed(1)) : null,
    avgTimeMins: minutes.length >= 2 ? avg(minutes) : null,
    finishRate: valid.length ? valid.filter(f => isFinish(f.method)).length / valid.length : null,
  };
}

/** One physical fight at a time; a rematch's prior meeting is removed from both histories. */
export function prepSsInfluence(
  fighter: string, opponent: string, own: FighterDB, opp: FighterDB, saved: number,
  cardMs: number, nameKey: (name: string) => string | null,
  project: (own: FighterDB, opp: FighterDB) => number,
): PrepSsInfluence | null {
  type Row = { date: string; fight: FightResult; landed: number };
  const rows = (db: FighterDB): Map<string, Row> | null => {
    const out = new Map<string, Row>();
    for (const fight of db.history) {
      const ts = Date.parse(fight.date ?? '');
      const id = nameKey(fight.opp);
      const landed = fight.sigStr;
      if (!(ts < cardMs) || !id || landed == null || !Number.isFinite(landed) || landed < 0 || !(Number(fight.timeSecs) > 0)) continue;
      const date = new Date(ts).toISOString().slice(0, 10);
      const key = date + '|' + id;
      if (out.has(key)) return null; // Ambiguous records: do not assign an explanation.
      out.set(key, { date, fight, landed });
    }
    return out;
  };
  const a = rows(own), b = rows(opp);
  const ownKey = nameKey(fighter), oppKey = nameKey(opponent);
  if (!ownKey || !oppKey || ownKey === oppKey || !a || !b || a.size < MIN_HISTORY || b.size < MIN_HISTORY) return null;
  const parity = project(own, opp);
  if (!Number.isFinite(saved) || !Number.isFinite(parity) || Math.abs(parity - saved) > 1e-9) return null;

  const estimate = display(saved);
  let best: PrepSsInfluence | null = null;
  let swing = 0;
  const check = (row: Row, side: PrepSsInfluence['side'], ownDrop?: FightResult, oppDrop?: FightResult): void => {
    const without = display(project(omit(own, ownDrop), omit(opp, oppDrop)));
    if (!Number.isFinite(without)) return;
    const delta = display(Math.abs(estimate - without));
    if (delta <= swing) return;
    swing = delta;
    best = { estimate, without, side, date: row.date, pastOpponent: row.fight.opp, landed: row.landed };
  };
  for (const row of a.values()) {
    const rematch = nameKey(row.fight.opp) === oppKey ? b.get(row.date + '|' + ownKey) : undefined;
    check(row, rematch ? 'both' : 'fighter', row.fight, rematch?.fight);
  }
  for (const row of b.values()) {
    if (nameKey(row.fight.opp) === ownKey && a.has(row.date + '|' + oppKey)) continue;
    check(row, 'opponent', undefined, row.fight);
  }
  return best;
}

export function prepSsReceiptForLine(receipt: PrepSsInfluence | null | undefined, line: number | null): PrepSsInfluence | null {
  if (!receipt || line == null || !Number.isFinite(line) || receipt.estimate !== line
      || !Number.isFinite(receipt.without) || receipt.without <= 0 || receipt.without === line
      || !['fighter', 'opponent', 'both'].includes(receipt.side)
      || typeof receipt.pastOpponent !== 'string' || !receipt.pastOpponent.trim()
      || !/^\d{4}-\d{2}-\d{2}$/.test(receipt.date) || !Number.isFinite(Date.parse(receipt.date))
      || !Number.isFinite(receipt.landed) || receipt.landed < 0) return null;
  return receipt;
}
