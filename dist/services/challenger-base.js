// ── SAME-SIDE BASE (Challengers) ─────────────────────────────────────────────
// A Challenger is judged against the live lean on the legs where they differ, so
// 50% is the bar. Where the live model has no lean that bar is a coin, not the
// market: on cards where unders lost, an under idea looks far behind when it did
// about as well as taking the under on everything. Each Challenger card with a
// record now also shows how simply taking its side did on the same stats and
// cards: every posted line of each stat it called, on each card it called it on,
// graded at that line on its side, with each of its legs counting its own card,
// stat and side. A Challenger that calls more than one stat also gets each stat's
// record beside that stat's own base, so one stat can be kept or dropped on its own.
// Display only: no verdict, lean or rank changes.
// Pure: no storage, no DOM. The analyzer grades the posted lines.
/** The stats' short names, as the Challengers board writes them. */
export const CHAL_STAT_LABEL = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ft: 'FT', ctrl: 'CTRL', ss_body: 'BODY', ss_leg: 'LEG' };
export const chalStatLabel = (stat) => CHAL_STAT_LABEL[stat] || stat.toUpperCase();
/** Its rate minus the base, in whole points, each rounded as it is shown. */
export const baseEdge = (hit, legs, rate) => Math.round((hit / legs) * 100) - Math.round(rate * 100);
/** One side's record over posted lines: hits and lines, pushes and lines with no result left out. */
export function sideRecord(lines, side) {
    let h = 0, n = 0;
    for (const l of lines) {
        if (l.result == null || !Number.isFinite(l.result) || !Number.isFinite(l.line) || l.result === l.line)
            continue;
        n++;
        if (side === 'over' ? l.result > l.line : l.result < l.line)
            h++;
    }
    return { h, n };
}
/** The same-side base for a Challenger's legs, or null when none has a posted line to compare. */
export function chalSideBase(legs, rateOf) {
    let sum = 0, legsN = 0, hit = 0, lines = 0;
    const counted = new Set();
    const cards = new Set();
    const parts = new Map();
    for (const l of legs) {
        const r = rateOf(l.card, l.stat, l.side);
        if (!r || !(r.n > 0))
            continue;
        sum += r.h / r.n;
        legsN++;
        if (l.hit)
            hit++;
        cards.add(l.card);
        const k = `${l.card}|${l.stat}`;
        if (!counted.has(k)) {
            counted.add(k);
            lines += r.n;
        }
        const pk = `${l.stat}|${l.side}`;
        const p = parts.get(pk) || parts.set(pk, { stat: l.stat, side: l.side, legs: 0, hit: 0, sum: 0 }).get(pk);
        p.legs++;
        p.sum += r.h / r.n;
        if (l.hit)
            p.hit++;
    }
    if (!legsN)
        return null;
    const rate = sum / legsN;
    return {
        rate, legs: legsN, hit,
        edge: baseEdge(hit, legsN, rate),
        lines, cards: cards.size,
        parts: [...parts.values()]
            .map(p => ({ stat: p.stat, side: p.side, legs: p.legs, hit: p.hit, rate: p.sum / p.legs, edge: baseEdge(p.hit, p.legs, p.sum / p.legs) }))
            .sort((a, b) => b.legs - a.legs || a.stat.localeCompare(b.stat) || a.side.localeCompare(b.side)),
    };
}
//# sourceMappingURL=challenger-base.js.map