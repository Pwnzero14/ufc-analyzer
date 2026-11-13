// PASS 766 — ≡ 100% AGREED: the props where every one of the analyzer's other reads
// (the Challengers, the line predictor, the scout reads, the breakdowns: 695b's signal
// stack) sides with the board's lean, at least two of them. Pure helpers: the list's
// order, the per-card log it saves before the prelims, and that log's record.
/** A stack needs this many reads, every one agreeing, to make the list. */
export const FA_MIN_SRCS = 2;
export const FA_LOG_MAX = 40;
/** A full stack: at least FA_MIN_SRCS reads and none against the board. */
export function isFullAgree(srcs) {
    return srcs.length >= FA_MIN_SRCS && srcs.every(s => s.agree);
}
/** Most reads first, then TRUST where it speaks, then the lean's confidence. */
export function rankFaPicks(picks) {
    return [...picks].sort((a, b) => b.srcs.length - a.srcs.length
        || (b.trust ?? -1) - (a.trust ?? -1)
        || b.conf - a.conf
        || a.fighter.localeCompare(b.fighter));
}
export function faBucket(n) {
    return n >= 4 ? '4+' : n === 3 ? '3' : '2';
}
/** The saved lists of past cards graded on their lines (the live card left out). */
export function faRecord(log, curEk, grade) {
    const out = { cards: 0, all: { n: 0, hit: 0 }, byN: { '2': { n: 0, hit: 0 }, '3': { n: 0, hit: 0 }, '4+': { n: 0, hit: 0 } } };
    for (const [ek, card] of Object.entries(log || {})) {
        if (ek === curEk || !card || !Array.isArray(card.legs))
            continue;
        let graded = 0;
        for (const leg of card.legs) {
            const h = grade(ek, leg);
            if (h == null)
                continue;
            graded++;
            out.all.n++;
            if (h)
                out.all.hit++;
            const b = out.byN[faBucket(leg.n)];
            b.n++;
            if (h)
                b.hit++;
        }
        if (graded)
            out.cards++;
    }
    return out;
}
//# sourceMappingURL=full-agree.js.map