import type { FightResult } from '../types/index.js';
import type { TapeRow } from './tape-index.js';

type Style = 'grappler' | 'striker' | 'balanced';
export interface ControlOpener {
  minutes: number;
  rawSeconds?: number;
  lowUseFights?: number;
  source: 'model' | 'history' | 'regional';
  own: number;
  allowed: number;
}
type Side = { history: FightResult[]; style?: string | null };

/** Match on the other fighter's observed grappling, not on the control total being predicted. */
function samples(db: Side, allowed: boolean, target: string | null | undefined) {
  const rows: { rate: number; matches: boolean; both: boolean; low: boolean }[] = [];
  const styleOf = (td?: number | null, sub?: number | null): Style | null =>
    td == null || sub == null ? null : td + sub >= 2 ? 'grappler' : td + sub === 0 ? 'striker' : 'balanced';
  for (const h of db.history) {
    const secs = h.timeSecs, other = h.oppStats;
    const ctrl = allowed ? other?.ctrlSecs : h.ctrlSecs;
    if (secs == null || !Number.isFinite(secs) || secs <= 0 || ctrl == null || !Number.isFinite(ctrl) || ctrl < 0 || ctrl > secs) continue;
    const style = styleOf(other?.td, other?.sub);
    const matches = style != null && style === target;
    rows.push({rate: ctrl / secs, matches, both: matches && !!db.style && styleOf(h.td, h.sub) === db.style, low: secs >= 300 && ctrl <= 30});
    if (rows.length === 8) break;
  }
  const matched = rows.filter(r => r.matches), both = matched.filter(r => r.both);
  const comparable = both.length >= 2 ? both : matched;
  const median = (xs: typeof rows) => {
    const a = xs.map(r => r.rate).sort((a,b) => a-b), m = Math.floor(a.length / 2);
    return a.length ? (a[m] + a[Math.floor((a.length-1)/2)]) / 2 : 0;
  };
  return { n: rows.length, low: rows.filter(r=>r.low).length, typical: median(rows), similar: median(comparable),
    matches: comparable.length, rate: comparable.length >= 2 ? (median(rows) + median(comparable)) / 2 : median(rows) };
}

export function regionalGrappling(rows: TapeRow[], tags: readonly string[] = []): boolean {
  // Only explicit regional tape tags count, not a general "grappler" label or a film link.
  if (tags.some(t => /^(?:verified[- ]regional[- ](?:wrestling|top[- ]control|grappling))$/i.test(t))) return true;
  const bouts = new Set<string>();
  for (const r of rows) {
    if (!r.event || !r.opp || /\b(?:UFC|DWCS|TUF)\b|Contender Series|Ultimate Fighter/i.test(r.event)) continue;
    const measured = !!r.st && r.st.sec > 0 && r.st.ctrl[0] >= 60 && r.st.tdL[0] >= 1;
    if (measured || (/^(?:w|win)$/i.test(r.result) && /\bsub(?:mission)?\b|choke|armbar|kimura/i.test(r.method)))
      bouts.add([r.event, r.opp, r.date].join('|').toLowerCase());
  }
  return bouts.size >= 2;
}

export function controlOpener(own: Side, opp: Side, duration: number, tm: number | null | undefined,
  regional: boolean): ControlOpener | null {
  if (!Number.isFinite(duration) || duration <= 0 || duration > 25) return null;
  const a = samples(own, false, opp.style);
  const lowUse = a.n === 8 && a.low >= 6;
  const b = samples(opp, true, lowUse ? 'striker' : a.n < 2 && regional ? 'grappler' : own.style);
  let minutes: number, source: ControlOpener['source'];
  if (a.n >= 2 && b.n >= 2) {
    const history = duration * (a.rate + b.rate) / 2;
    const useModel = tm != null && Number.isFinite(tm) && tm > 0 && tm <= duration;
    minutes = useModel ? (tm + history) / 2 : history;
    if (lowUse) {
      // The other side's allowance is opportunity, not evidence this fighter will use it.
      // Only borrow from comparable bouts (no landed TD or sub attempt); otherwise
      // the matchup component stays at the fighter's own typical control pace.
      const ownMinutes = duration * a.typical;
      const comparable = b.matches >= 2 ? duration * b.similar : ownMinutes;
      const external = useModel ? (tm + comparable) / 2 : comparable;
      minutes = ownMinutes + (external - ownMinutes) * (a.n - a.low) / a.n;
    }
    source = useModel ? 'model' : 'history';
  } else if (a.n < 2 && regional && b.n >= 3 && b.matches >= 2) {
    // A submission is evidence of style, never a conversion to minutes. The scale
    // comes from the upcoming opponent's actual control allowed to similar fighters.
    minutes = duration * b.rate;
    source = 'regional';
  } else return null;
  const seconds = Math.round(minutes * 60);
  return { minutes: Math.max(90, seconds) / 60, rawSeconds: seconds, source, own: a.n, allowed: b.n,
    ...(lowUse ? { lowUseFights: a.low } : {}) };
}

export function openerClock(minutes: number): string {
  const sec = Math.round(minutes * 60);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

export function controlFloorExplanation(e: ControlOpener): string {
  const raw = e.rawSeconds;
  if (raw == null || !Number.isInteger(raw) || raw < 0 || Math.max(90, raw) !== Math.round(e.minutes * 60))
    return 'This prediction did not save a verifiable pre-floor estimate.';
  const clock = openerClock(raw / 60);
  return raw < 90 ? `Calculated ${clock}. The 1:30 minimum raised the estimate to 1:30.`
    : `Calculated ${clock}. The 1:30 minimum did not change it.`;
}
