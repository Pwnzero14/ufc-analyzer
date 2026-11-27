import type { PredictionEvent } from '../types/index.js';
import { fnNormName } from './fight-night.js';
import { cardWeekKey } from './card-week.js';
import { buildObservations, isLineWatchState, lwCardFrom } from './line-watch.js';

export const CTRL_TRACK = 'ctrl_open_tracker_v1';
export interface CtrlTrial {
  card: string; fighter: string; opponent: string;
  est?: number; frozen?: number; regional?: boolean;
  open?: number; seen?: number;
}
export type Trials = Record<string, CtrlTrial>;
export function trackControl(rows: Trials, rawCard: unknown, payload: {fighters?: unknown[]; capturedAt?: number} | undefined,
  board: PredictionEvent | undefined, watch: unknown, now: number, archived: ReadonlySet<string> = new Set()): boolean {
  const card = lwCardFrom(rawCard);
  if (!card) return false;
  let dirty = false;
  const row = (name: string, opp: string) => {
    const k = JSON.stringify([card.key,fnNormName(name),fnNormName(opp)]);
    return rows[k] ??= {card:card.key, fighter:name, opponent:opp};
  };
  const observe = (name:string,opp:string,value:number,at:number) => {
    if (!Number.isFinite(value) || value<=0 || !Number.isFinite(at) || at<=0 || at>now) return;
    const r=row(name,opp);
    if (r.seen != null && r.seen <= at) return;
    r.open=Math.round(value*60); r.seen=at; dirty=true;
    if (r.frozen!=null && r.frozen>=at) {delete r.frozen;delete r.est;delete r.regional;}
  };
  // A line already seen by Line Watch is not a prospective trial, even after Clear.
  const previouslySeen = isLineWatchState(watch) && watch.card===card.key
    ? Object.values(watch.keys).filter(x=>x.b==='p6' && x.s==='ctrl') : [];
  if (payload?.capturedAt) for (const o of buildObservations({lines_pick6:payload},card)) {
    if (o.s==='ctrl') observe(o.name,o.opp,o.line,payload.capturedAt);
  }
  if (!board || board.settled || board.generatedAt>now || now-board.generatedAt>60000 ||
      cardWeekKey(board.event)!==cardWeekKey(card.event)) return dirty;
  for (const p of board.predictions) {
    const e=p.ctrlOpener;
    if (!e || !Number.isFinite(e.minutes) || e.minutes<1.5) continue;
    const side=card.sides.find(x=>x.f===fnNormName(p.fighter) && x.oppKey===fnNormName(p.opponent));
    if (!side || archived.has(side.f) || previouslySeen.some(x=>x.f===side.f && fnNormName(x.opp)===side.oppKey)) continue;
    const r=row(side.name,side.opp);
    if (r.seen!=null || r.frozen!=null) continue;
    r.est=Math.round(e.minutes*60);r.frozen=board.generatedAt;r.regional=e.source==='regional';dirty=true;
  }
  return dirty;
}
