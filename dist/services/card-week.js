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
export const CARD_WEEK_STEP_IDS = ['backup', 'settle', 'learn', 'clear', 'predict'];
/** The archive's eventDedupeKey: the two headline surnames, sorted. */
export function cardWeekKey(name) {
    const m = name.match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
    if (!m)
        return name.toLowerCase().trim();
    const a = m[1].trim().split(/\s+/).pop().toLowerCase();
    const b = m[2].trim().split(/\s+/).pop().toLowerCase();
    return [a, b].sort().join('|');
}
// Same as the analyzer's buildEventDisplayName and parseEventDateMs. 556h's fight
// night tracker names and dates its card with these too.
export function cardEventName(event, fighters) {
    if (/\bvs\.?\b/i.test(event))
        return event;
    const pair = fighters?.find(f => f.scheduledRounds === 5) || fighters?.[0];
    if (!pair)
        return event;
    const lastName = (s) => s.trim().split(/\s+/).pop() || s;
    return `${event}: ${lastName(pair.f1)} vs. ${lastName(pair.f2)}`;
}
export function cardDateMs(raw) {
    const normalized = raw.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./gi, '$1');
    const direct = new Date(normalized).getTime();
    if (Number.isFinite(direct))
        return direct;
    const fallback = new Date(`${normalized} UTC`).getTime();
    return Number.isFinite(fallback) ? fallback : NaN;
}
/** The card to wrap up: of the two UFCStats cards on hand (the upcoming one and the
 *  last completed one), the latest dated before today, since a card fought today is
 *  still going. The next card is the upcoming one, if it is a different card. */
export function pickCardWeekCards(upcoming, lastCompleted, now = Date.now(), ended) {
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const today = midnight.getTime();
    const toCard = (c) => {
        if (!c?.event || !c.date)
            return null;
        const ts = cardDateMs(c.date);
        if (!Number.isFinite(ts))
            return null;
        const event = cardEventName(c.event, c.fighters);
        return { event, key: cardWeekKey(event), ts, roster: (c.fighters || []).flatMap(f => [f.f1, f.f2]).filter(Boolean) };
    };
    const up = toCard(upcoming);
    const last = toCard(lastCompleted);
    // 864: a card fought today counts once every fight has a result (its Fight night
    // recap is saved, keyed by cardWeekKey), so Card week can run that night.
    const over = (c) => c.ts < today || (!!ended && ended[c.key] != null && c.ts < today + 86400000);
    const past = [up, last].filter((c) => c != null && over(c)).sort((a, b) => b.ts - a.ts);
    const finished = past[0] && today - past[0].ts <= 14 * 86400000 ? past[0] : null;
    const next = up && up.ts >= today && (!finished || up.key !== finished.key) ? up : null;
    return { finished, next };
}
/** Steps not yet done for this card. */
export function cardWeekStepsLeft(state, card) {
    const done = state && state.key === card.key && state.done ? state.done : {};
    return CARD_WEEK_STEP_IDS.filter(s => !done[s]);
}
//# sourceMappingURL=card-week.js.map