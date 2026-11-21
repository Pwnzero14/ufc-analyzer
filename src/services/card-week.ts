// GLOW-UP 556f — Card week on autopilot.
// Which card Card week wraps up, shared by the analyzer (552c's window, which runs
// the steps) and the background (which decides when the autopilot should start
// them), so both always name the same card.
//   card_week_v1            steps done for the finished card (552c)
//   card_week_autopilot_v1  { on } — the autopilot switch, set by a tap (laptop or phone)
//   card_week_auto_v1       what the autopilot last did, written by the laptop only

export const CARD_WEEK_KEY = 'card_week_v1';
export const CARD_WEEK_AUTOPILOT_KEY = 'card_week_autopilot_v1';
export const CARD_WEEK_AUTO_KEY = 'card_week_auto_v1';
export const CARD_WEEK_STEP_IDS = ['backup', 'settle', 'learn', 'clear', 'predict'] as const;
export type CardWeekStep = typeof CARD_WEEK_STEP_IDS[number];

export interface CardWeekCard { event: string; key: string; ts: number; roster: string[] }
export interface CardWeekState { key: string; event: string; done: Partial<Record<CardWeekStep, { at: number; note: string }>> }
/** run: handed to an analyzer tab; done: every step finished; wait: results or the
 *  next card not posted yet (tries again later); stop: needs him (stuck rows). */
export interface CardWeekAutoStatus {
  key?: string; event?: string; at?: number;
  outcome?: 'run' | 'done' | 'wait' | 'stop';
  /** The step it stopped on and that step's note, for the window's row. */
  step?: CardWeekStep; note?: string;
  msg?: string; tries?: number; by?: 'auto' | 'phone';
}
export type StoredCard = { event?: string; date?: string; fighters?: Array<{ f1: string; f2: string; scheduledRounds?: number }> } | null | undefined;

/** The archive's eventDedupeKey: the two headline surnames, sorted. */
export function cardWeekKey(name: string): string {
  const m = name.match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
  if (!m) return name.toLowerCase().trim();
  const a = m[1].trim().split(/\s+/).pop()!.toLowerCase();
  const b = m[2].trim().split(/\s+/).pop()!.toLowerCase();
  return [a, b].sort().join('|');
}

// Same as the analyzer's buildEventDisplayName and parseEventDateMs. 556h's fight
// night tracker names and dates its card with these too.
export function cardEventName(event: string, fighters: NonNullable<StoredCard>['fighters']): string {
  if (/\bvs\.?\b/i.test(event)) return event;
  const pair = fighters?.find(f => f.scheduledRounds === 5) || fighters?.[0];
  if (!pair) return event;
  const lastName = (s: string): string => s.trim().split(/\s+/).pop() || s;
  return `${event}: ${lastName(pair.f1)} vs. ${lastName(pair.f2)}`;
}
export function cardDateMs(raw: string): number {
  const normalized = raw.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./gi, '$1');
  const direct = new Date(normalized).getTime();
  if (Number.isFinite(direct)) return direct;
  const fallback = new Date(`${normalized} UTC`).getTime();
  return Number.isFinite(fallback) ? fallback : NaN;
}

/** The card to wrap up: of the two UFCStats cards on hand (the upcoming one and the
 *  last completed one), the latest dated before today, since a card fought today is
 *  still going. The next card is the upcoming one, if it is a different card. */
export function pickCardWeekCards(upcoming: unknown, lastCompleted: unknown, now = Date.now(), ended?: Record<string, unknown> | null): { finished: CardWeekCard | null; next: CardWeekCard | null } {
  const midnight = new Date(now); midnight.setHours(0, 0, 0, 0);
  const today = midnight.getTime();
  const toCard = (c: StoredCard): CardWeekCard | null => {
    if (!c?.event || !c.date) return null;
    const ts = cardDateMs(c.date);
    if (!Number.isFinite(ts)) return null;
    const event = cardEventName(c.event, c.fighters);
    return { event, key: cardWeekKey(event), ts, roster: (c.fighters || []).flatMap(f => [f.f1, f.f2]).filter(Boolean) };
  };
  const up = toCard(upcoming as StoredCard);
  const last = toCard(lastCompleted as StoredCard);
  // 864: a card fought today counts once every fight has a result (its Fight night
  // recap is saved, keyed by cardWeekKey), so Card week can run that night.
  const over = (c: CardWeekCard): boolean => c.ts < today || (!!ended && ended[c.key] != null && c.ts < today + 86_400_000);
  const past = [up, last].filter((c): c is CardWeekCard => c != null && over(c)).sort((a, b) => b.ts - a.ts);
  const finished = past[0] && today - past[0].ts <= 14 * 86_400_000 ? past[0] : null;
  const next = up && up.ts >= today && (!finished || up.key !== finished.key) ? up : null;
  return { finished, next };
}

/** Steps not yet done for this card. */
export function cardWeekStepsLeft(state: CardWeekState | null | undefined, card: CardWeekCard): CardWeekStep[] {
  const done = state && state.key === card.key && state.done ? state.done : {};
  return CARD_WEEK_STEP_IDS.filter(s => !done[s]);
}
