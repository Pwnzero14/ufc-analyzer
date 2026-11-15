// ── PASS 671 · LOCKS WITH RECEIPTS ───────────────────────────────────────────
// Five locks a card: the model's most confident leans that a book will take,
// one per fight, each shown with its record.
//
// Tested 2026-11-02 on 17 cards of saved leans (the last snapshot before each
// card, placeable sides only): the top 5 by raw lean confidence, one per fight,
// hit 55 of 85 (65%), 65% on the first 8 cards and 64% on the last 9. Every
// placeable lean on those cards hit 55%. On the 11 cards with a saved Best Picks
// shortlist, its top 5 in the order shown hit 27 of 55 (49%) against 37 of 55
// for the locks. Skipping locks whose kind had a poor record changed nothing,
// so confidence picks the locks and the receipts only report.
//
// Pure: the analyzer reads the snapshots and the archive and hands in graded
// leans and cards.
export const LOCK_COUNT = 5;
/** 761: the number a lock is ranked by. */
export const lockRank = (c) => (c.score != null && Number.isFinite(c.score) ? c.score : c.conf);
const sortedPair = (a, b) => [a, b].map(s => String(s || '').toLowerCase().trim()).sort().join('|');
/** The top `n` by rank (761: learned confidence where there is one), one per fight (two locks never ride on one bout). */
export function pickLocks(cands, n = LOCK_COUNT) {
    const seen = new Set();
    const out = [];
    for (const c of cands.slice().sort((a, b) => lockRank(b) - lockRank(a) || b.conf - a.conf)) {
        const k = sortedPair(c.fighter, c.opp || c.fighter);
        if (seen.has(k))
            continue;
        seen.add(k);
        out.push(c);
        if (out.length >= n)
            break;
    }
    return out;
}
export function lockConfBand(c) {
    return c >= 72 ? '72+' : c >= 62 ? '62-71' : '<62';
}
export const lockKindKey = (stat, dir, conf) => `${stat}|${dir}|${lockConfBand(conf)}`;
/** The read the locks are frozen at for a card: 21:00 UTC on the card's Saturday
 *  (a card dated Sunday in UTC moves back a day), before the prelims. */
export function lockCutoffMs(eventDate) {
    const t = Date.parse(String(eventDate || '').slice(0, 10) + 'T12:00:00Z');
    if (!Number.isFinite(t))
        return null;
    const d = new Date(t);
    if (d.getUTCDay() === 0)
        d.setUTCDate(d.getUTCDate() - 1);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 21);
}
/** Can `book` take this UNDER? The same rules Best Picks gates on, read from what a
 *  snapshot keeps (the moneyline tag stands in for the live moneyline). */
export function snapUnderBlocked(stat, book, dog) {
    if (stat === 'fp')
        return (book === 'pick6' || book === 'betr') && dog;
    if (stat === 'ss')
        return (book === 'underdog' && !dog) || (book === 'pick6' && dog);
    if (stat === 'td' || stat === 'ctrl')
        return book === 'pick6';
    if (stat === 'kd' || stat === 'ko' || stat === 'sub')
        return true;
    return false;
}
export function buildLockReceipts(cards, graded) {
    const sorted = cards.slice().sort((a, b) => a.date.localeCompare(b.date));
    const rec = { n: 0, hit: 0 };
    const slots = Array.from({ length: LOCK_COUNT }, () => ({ n: 0, hit: 0 }));
    const recent = new Map();
    for (const c of sorted) {
        c.locks.forEach((l, i) => {
            if (l.hit == null)
                return;
            rec.n++;
            if (l.hit)
                rec.hit++;
            if (slots[i]) {
                slots[i].n++;
                if (l.hit)
                    slots[i].hit++;
            }
            const k = `${l.stat}|${l.dir}`;
            const list = recent.get(k) || [];
            list.unshift({ fighter: l.fighter, event: c.event, date: c.date, line: l.line, hit: l.hit });
            recent.set(k, list);
        });
    }
    const kinds = new Map();
    for (const g of graded) {
        const k = lockKindKey(g.stat, g.dir, g.conf);
        const cell = kinds.get(k) || { n: 0, hit: 0 };
        cell.n++;
        if (g.hit)
            cell.hit++;
        kinds.set(k, cell);
    }
    return { cards: sorted, rec, slots, kinds, recent };
}
//# sourceMappingURL=locks.js.map