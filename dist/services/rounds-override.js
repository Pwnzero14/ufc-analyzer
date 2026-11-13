// GLOW-UP 757 · SCHEDULED ROUNDS FOR TITLE FIGHTS
//
// Only the main event used to count as five rounds unless the books gave it away (a
// fight-time line above 15 minutes, or a Total Rounds line above 3). A co-main title
// fight with neither posted yet (UFC 334: Harrison vs. Nunes) stayed 3R everywhere:
// the leans, the fight cards, the fight night tracker and breakdowns/card.json.
// Two fixes, both carried on the stored upcoming card so every reader sees them:
//   · the UFCStats scrape marks a title fight (the belt icon in its row) as 5R, and
//   · he can set a fight's rounds himself by tapping its 3R / 5R chip; that choice is
//     kept per card and put back on the card after every scrape.
// Pure: no storage, no DOM.
export const ROUNDS_OVERRIDE_KEY = 'rounds_override_v1';
const norm = (s) => String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** The same key whichever corner is listed first. */
export function pairKey(f1, f2) {
    return [norm(f1), norm(f2)].sort().join('|');
}
export function sameCardEvent(a, b) {
    const x = norm(a), y = norm(b);
    return !!x && x === y;
}
/** A UFCStats event-page row for a title fight: the belt icon beside the weight class,
 *  or the words "title bout" in it. */
export function isTitleRow(rowHtml) {
    return /belt\.png/i.test(rowHtml) || /\btitle\s+bout\b/i.test(rowHtml);
}
/** The card with his rounds choices put back on (a copy; the input is left alone).
 *  Choices saved for a different card are ignored. */
export function applyRoundsOverrides(card, ov) {
    if (!card || !Array.isArray(card.fighters) || !ov || !ov.pairs || !sameCardEvent(ov.event, card.event))
        return card;
    let changed = false;
    const fighters = card.fighters.map((f) => {
        const r = f && f.f1 && f.f2 ? ov.pairs[pairKey(f.f1, f.f2)] : undefined;
        if (r !== 3 && r !== 5)
            return f;
        changed = true;
        return { ...f, scheduledRounds: r, roundsBy: 'override' };
    });
    return changed ? { ...card, fighters } : card;
}
/** His overrides with one fight set (or the set restarted for a new card). */
export function setRoundsOverride(ov, event, f1, f2, rounds) {
    const base = ov && sameCardEvent(ov.event, event) ? { event: ov.event, pairs: { ...ov.pairs } } : { event, pairs: {} };
    base.pairs[pairKey(f1, f2)] = rounds;
    return base;
}
//# sourceMappingURL=rounds-override.js.map