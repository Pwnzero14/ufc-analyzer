// 913 — Keep every card's closing board and leans.
//
// The board (best_picks_snapshots_v1) and the leans (ai_lean_snapshots_v1) are saved once
// per day the analyzer renders, newest first, and the list was cut to its newest 60 / 80
// saves. A card week opens the app most days, so the board cap held only the last four
// cards: every board grade, the board calibration strip and the board recalibration map
// were quietly limited to those four, and older boards were gone for good (the phone-site
// snapshot repo keeps one commit only).
//
// From 913 the newest saves are kept exactly as before (the same 60 / 80), and each card
// that falls out of that window keeps its closing save: the newest one, which since 676
// is the read that stood at the first bell (saving stops once the card starts). A save
// from before 676 has no cardDate, and its newest save may be from fight night, which the
// pre-card filter drops, so those cards keep their two newest saves. Every reader goes
// through preCardSnaps and takes the newest pre-card save per card, so for them nothing
// changes except that older cards stay. Pure, so it can be checked without Chrome.
/** The card a save belongs to: its event plus the card's day when stamped (676+), else
 *  the event alone (older saves are keyed on the save day, `event|YYYY-MM-DD`). */
export function snapCardId(s) {
    const ev = String(s?.event || '').trim() || String(s?.key || '').replace(/\|\d{4}-\d{2}-\d{2}$/, '').trim();
    if (!ev)
        return '';
    const day = String(s?.cardDate || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${ev}|${day}` : ev;
}
/** `list` newest first, as the save functions build it. Keeps the newest `recent` saves
 *  as they are, then one closing save per older card (two when it has no cardDate), up to
 *  `maxCards` cards in all. Saves it cannot place on a card are kept only inside `recent`. */
export function keepSnapshots(list, recent, maxCards = 150) {
    if (!Array.isArray(list))
        return [];
    const head = list.slice(0, Math.max(0, recent));
    const cards = new Set();
    for (const s of head) {
        const id = snapCardId(s);
        if (id)
            cards.add(id);
    }
    const kept = new Map();
    const tail = [];
    for (const s of list.slice(Math.max(0, recent))) {
        const id = snapCardId(s);
        if (!id || cards.has(id))
            continue;
        const n = kept.get(id) || 0;
        const allow = /\|\d{4}-\d{2}-\d{2}$/.test(id) ? 1 : 2;
        if (n >= allow)
            continue;
        if (n === 0) {
            if (cards.size + kept.size >= maxCards)
                continue;
        }
        kept.set(id, n + 1);
        tail.push(s);
    }
    return [...head, ...tail];
}
//# sourceMappingURL=snap-keep.js.map