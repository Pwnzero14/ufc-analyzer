// ── GLOW-UP 637 · BET CHECK ─────────────────────────────────────────────────
// On fight morning: every leg he still holds on the card, with what each source
// says about it NOW. The model's read on that stat (and what it was when he placed
// it), the 🔎 scout read, the 🎙 breakdowns, the ⚑ Challengers (playbook, line
// predictor, tape, SOS), the move in his book's line since he took it, and a
// missed weight or injury news. A leg with two or more sources now pointing the
// other way goes red. Pure helpers here; analyzer.ts gathers the signals.
// Display only: it changes no lean and no bet.
export const bcLegKey = (name, stat, dir, line, book) => `${String(name).toLowerCase()}|${stat}|${String(dir).toLowerCase()}|${line ?? ''}|${book ?? ''}`;
/** How far a line has to move before it counts as the market moving (by stat). */
export function bcLineStep(stat, line) {
    switch (stat) {
        case 'td': return 0.5;
        case 'ss_r1': return 1;
        case 'ft': return 1;
        case 'kd': return 0.5;
        case 'fp': return Math.max(2.5, line * 0.05);
        default: return Math.max(1.5, line * 0.05);
    }
}
/**
 * His book's line now against the line he took. An over is better off when the
 * line has gone up since (he holds the lower number) and worse off when it has
 * come down: the book now expects less. Under the other way round.
 */
export function bcLineMove(dir, took, now, stat) {
    if (took == null || now == null || !Number.isFinite(took) || !Number.isFinite(now))
        return null;
    const delta = Math.round((now - took) * 100) / 100;
    if (delta === 0)
        return { delta, tone: 'info' };
    const forHim = dir === 'over' ? delta > 0 : delta < 0;
    if (Math.abs(delta) + 1e-9 < bcLineStep(stat, took))
        return { delta, tone: 'info' };
    return { delta, tone: forHim ? 'for' : 'against' };
}
/** Red: two or more sources against. Amber: one against, or a weight/news warning. Green: some for, none against. */
export function bcLevel(signals) {
    const against = signals.filter(s => s.tone === 'against').length;
    if (against >= 2)
        return 'red';
    if (against === 1 || signals.some(s => s.tone === 'warn'))
        return 'amber';
    if (signals.some(s => s.tone === 'for'))
        return 'green';
    return 'grey';
}
export function bcCounts(signals) {
    return { for: signals.filter(s => s.tone === 'for').length, against: signals.filter(s => s.tone === 'against').length };
}
const LEVEL_ORDER = { red: 0, amber: 1, grey: 2, green: 3 };
/** Red first, then amber; within a level, more sources against first, then by name. */
export function bcSort(rows) {
    return [...rows].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]
        || bcCounts(b.signals).against - bcCounts(a.signals).against
        || a.leg.name.localeCompare(b.leg.name) || a.leg.stat.localeCompare(b.leg.stat));
}
/**
 * The Best Picks board's read on a fighter's stat on the day he placed the leg:
 * the latest board snapshot of this card taken on or before that day. For legs
 * placed before 637 stamped the model's read at placement.
 */
export function bcBoardThen(snapshots, sameEvent, name, stat, placedAt, same) {
    if (!Array.isArray(snapshots))
        return null;
    const day = new Date(placedAt).toISOString().slice(0, 10);
    const snaps = snapshots
        .filter(s => s && sameEvent(String(s.event || '')) && String(s.date || '').slice(0, 10) <= day && Array.isArray(s.picks))
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    for (const s of snaps) {
        const p = s.picks.find(x => x && x.source === stat && same(String(x.fighter || ''), name));
        if (p && (p.lean === 'over' || p.lean === 'under'))
            return { lean: p.lean, conf: Number(p.confidence) || 0 };
    }
    return null;
}
//# sourceMappingURL=bet-check.js.map