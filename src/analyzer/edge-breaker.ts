import { probOverVolume, type LenDist, type Rate } from './prob-engine.js';

type Side = 'over' | 'under';
type Read = { chance: number; push: number; favors: Side | 'even' };
type Probe = Read & { change: number };
export const EDGE_LINE_LIMIT = 10;
export const EDGE_TIME_LIMIT = 60;

function read(d: LenDist, pace: Rate, late: Rate | undefined, line: number, side: Side): Read {
  const over = probOverVolume(d, pace, line, false, 1, late).pOver;
  const under = 1 - (Number.isInteger(line) ? probOverVolume(d, pace, line - 1, false, 1, late).pOver : over);
  return { chance: side === 'over' ? over : under, push: Math.max(0, 1 - over - under),
    favors: Math.abs(over - under) < 0.01 ? 'even' : over > under ? 'over' : 'under' };
}

/** Raw SS model only. Change the line or length, never both or the pick itself. */
export function strikeEdgeBreaker(d: LenDist, pace: Rate, late: Rate | undefined, line: number, side: Side): {
  base: Read; movedLine: Probe | null; movedTime: Probe | null; label: 'Sensitive' | 'Holds in test' | 'Model disagrees' | 'Model even';
} | null {
  if (!Number.isFinite(line) || line <= 0 || !d.pts.length || !(pace.n > 0) || !Number.isFinite(pace.perMin)) return null;
  const base = read(d, pace, late, line, side);
  const toward = side === 'over' ? 1 : -1;
  const reverses = (x: Read): boolean => x.favors !== 'even' && x.favors !== side;
  let movedLine: Probe | null = null;
  for (let i = 1; i <= EDGE_LINE_LIMIT; i++) {
    const at = line + toward * i;
    if (at <= 0) break;
    movedLine = { ...read(d, pace, late, at, side), change: toward * i };
    if (base.favors === side && reverses(movedLine)) break;
  }
  let movedTime: Probe | null = null;
  for (let seconds = 15; seconds <= EDGE_TIME_LIMIT; seconds += 15) {
    const change = -toward * seconds;
    const pts = d.pts.map(x => ({ ...x, t: Math.min(d.maxMin, Math.max(0, x.t + change / 60)) }));
    if (!pts.some((x, i) => x.p > 0 && x.t !== d.pts[i].t)) break;
    movedTime = { ...read({ ...d, pts }, pace, late, line, side), change };
    if (base.favors === side && reverses(movedTime)) break;
  }
  const label = base.favors === 'even' ? 'Model even' : base.favors !== side ? 'Model disagrees'
    : (movedLine && movedLine.favors !== side) || (movedTime && movedTime.favors !== side) ? 'Sensitive' : 'Holds in test';
  return { base, movedLine, movedTime, label };
}
