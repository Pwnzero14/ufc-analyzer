import { fnNormName } from './fight-night.js';
import { fightPageFinal, fightPageStatuses } from './fight-page.js';
import { liveRead, parseLiveRounds } from './live-pace.js';
export const FN_ESTIMATE_SCORE_KEY = 'fight_night_estimate_score_v1';
export const FN_ESTIMATE_CARD_LIMIT = 40;
const boutId = (url) => /^https?:\/\/(?:www\.)?ufcstats\.com\/fight-details\/([a-f0-9]+)$/i.exec(url)?.[1].toLowerCase();
const samePair = (a, b) => a.length === 2 && a[0] !== a[1] && b.length === 2 && a.every(n => n && b.includes(n));
const partialKey = (names) => names.slice().sort().join('|');
const heldLines = (bout, names) => bout.legs.flatMap(l => {
    const fighter = fnNormName(l.fighter);
    const line = l.line;
    if (l.stat !== 'ss' || l.outcome !== 'pending' || l.void || l.oppChanged || !(l.slips > 0 || l.stake != null) ||
        !names.includes(fighter) || line == null || line <= 0 || line % 1 !== 0.5)
        return [];
    return [{ fighter, line }];
});
export function fnEstimateStore(raw) {
    const s = raw;
    return s?.v === 1 && s.bouts && typeof s.bouts === 'object' && !Array.isArray(s.bouts)
        ? s : { v: 1, bouts: {} };
}
export function estimateNeedsFinal(store, card, url) {
    const id = url ? boutId(url) : undefined;
    const pending = (b) => b?.card === card && !b.final;
    return url ? !!id && pending(store.bouts[id]) : Object.values(store.bouts).some(pending);
}
/** Register only held, pending lines we saw on a still-open UFCStats bout.
 *  Sides and books share a single row; payout and slip data never enter the store. */
export function trackEstimateLines(store, card, links) {
    if (!Number.isFinite(card.ts) || card.ts <= 0)
        return false;
    const fights = new Map();
    for (const l of links) {
        const names = l.names.map(fnNormName);
        const key = partialKey(names);
        fights.set(key, fights.has(key) ? null : l);
    }
    let changed = false;
    for (const b of card.bouts) {
        if (b.done || b.rounds !== 3)
            continue;
        const names = [fnNormName(b.f1), fnNormName(b.f2)];
        if (!names[0] || !names[1] || names[0] === names[1])
            continue;
        const link = fights.get(partialKey(names));
        const id = link && !link.done ? boutId(link.url) : undefined;
        if (!id)
            continue;
        const current = store.bouts[id];
        if (current && (current.final || current.card !== card.ts || !samePair(current.names, names)))
            continue;
        const entry = current ?? { card: card.ts, names, lines: {} };
        for (const { fighter, line } of heldLines(b, names)) {
            const key = `${fighter}|${line}`;
            if (entry.lines[key])
                continue;
            entry.lines[key] = { fighter, line };
            store.bouts[id] = entry;
            changed = true;
        }
    }
    if (changed) {
        const cards = [...new Set(Object.values(store.bouts).map(b => b.card))].sort((a, b) => b - a);
        const keep = new Set(cards.slice(0, FN_ESTIMATE_CARD_LIMIT));
        for (const [id, b] of Object.entries(store.bouts))
            if (!keep.has(b.card))
                delete store.bouts[id];
    }
    return changed;
}
/** Freeze only a fresh non-final response from the live reader, never cached rounds. */
export function freezeEstimateReads(store, card, live) {
    const id = boutId(live.url);
    const b = id ? store.bouts[id] : undefined;
    const names = live.names.map(fnNormName);
    if (!b || b.final || b.card !== card.ts || live.final || !Number.isFinite(live.at) || live.at < b.card || !samePair(b.names, names))
        return false;
    const active = card.bouts.find(row => !row.done && row.rounds === 3 && samePair([fnNormName(row.f1), fnNormName(row.f2)], names));
    if (!active)
        return false;
    const eligible = new Set(heldLines(active, names).map(l => `${l.fighter}|${l.line}`));
    let changed = false;
    for (const [key, row] of Object.entries(b.lines)) {
        if (row.first || !eligible.has(key))
            continue;
        const rounds = live.rounds[names.indexOf(row.fighter)];
        if (!rounds)
            continue;
        const r = liveRead({ stat: 'ss', dir: 'OVER', line: row.line }, rounds, 3);
        if (r?.pR2 == null || r.sofar == null || r.pace == null)
            continue;
        row.first = { at: live.at, ss: r.sofar, pOver: r.pR2, pace: r.pace };
        changed = true;
    }
    return changed;
}
function finalStrikeTotals(html) {
    const tbody = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    const first = tbody.match(/<tr[^>]*>([\s\S]*?)<\/tr>/i)?.[1] || '';
    const ss = [...first.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)][2]?.[1] || '';
    const cells = [...ss.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
    return cells.map(cell => {
        const counts = cell[1].replace(/<[^>]+>/g, '').trim().match(/^(\d+)\s+of\s+(\d+)$/i);
        return counts && Number(counts[1]) <= Number(counts[2]) ? Number(counts[1]) : NaN;
    });
}
/** A verified final page establishes the denominator as well as the outcome. */
export function settleEstimateFight(store, url, html, at) {
    const id = boutId(url);
    const b = id ? store.bouts[id] : undefined;
    if (!b || !Number.isFinite(at) || at < b.card || !fightPageFinal(html))
        return false;
    const page = parseLiveRounds(html, url, at);
    if (!page?.final)
        return false;
    const names = page.names.map(fnNormName);
    if (!samePair(b.names, names))
        return false;
    const scheduled = Number(html.match(/Time format:\s*<\/i>\s*(\d+)\s*Rnd\b/i)?.[1]);
    const last = Number(html.match(/Round:\s*<\/i>\s*(\d+)/i)?.[1]);
    const time = html.match(/Time:\s*<\/i>\s*(\d+):(\d{2})\b/i);
    if (!Number.isInteger(scheduled) || !Number.isInteger(last) || !time || last < 1 || last > scheduled)
        return false;
    const secs = 60 * Number(time[1]) + Number(time[2]);
    if (Number(time[2]) >= 60 || secs > 300)
        return false;
    const reason = fightPageStatuses(html).includes('N') ? 'no-contest'
        : scheduled !== 3 ? 'not-three-rounds'
            : last !== 3 ? 'before-round-3'
                : secs === 0 ? 'no-round-3-time'
                    : null;
    let final;
    if (reason)
        final = { excluded: true, reason };
    else {
        const totals = finalStrikeTotals(html);
        if (totals.length !== 2 || page.rounds.some((side, i) => side.length !== 3 ||
            side.some(r => !r.ssReported || !Number.isSafeInteger(r.ss) || r.ss < 0) ||
            side.reduce((s, r) => s + r.ss, 0) !== totals[i]))
            return false;
        const counts = Object.fromEntries(b.names.map(n => {
            const i = names.indexOf(n);
            return [n, { throughR2: page.rounds[i][0].ss + page.rounds[i][1].ss, total: totals[i] }];
        }));
        final = { excluded: false, lateFinish: secs < 300, counts };
    }
    if (JSON.stringify(final) === JSON.stringify(b.final))
        return false;
    b.final = final;
    return true;
}
/** Used by the existing score and the display drilldown so the rows add up to the tiles. */
function estimateState(bout, row) {
    const final = bout.final;
    if (!final)
        return { status: 'waiting' };
    if (final.excluded)
        return { status: 'excluded', reason: final.reason };
    const counts = final.counts?.[row.fighter];
    if (!counts)
        return { status: 'waiting' };
    if (counts.throughR2 > row.line)
        return { status: 'cleared', counts };
    return row.first ? { status: 'read', counts, lateFinish: final.lateFinish, first: row.first }
        : { status: 'missed', counts, lateFinish: final.lateFinish };
}
export function fightNightEstimateCards(storage) {
    const byCard = new Map();
    const order = { missed: 0, read: 1, waiting: 2, cleared: 3, excluded: 4 };
    for (const bout of Object.values(fnEstimateStore(storage).bouts)) {
        if (bout.card <= 0 || !Number.isFinite(new Date(bout.card).getTime()))
            continue;
        for (const row of Object.values(bout.lines)) {
            const card = byCard.get(bout.card) ?? { card: bout.card, eligible: 0, reads: 0, rows: [] };
            const state = estimateState(bout, row);
            const opponent = bout.names.find(n => n !== row.fighter) ?? '';
            card.rows.push({ fighter: row.fighter, opponent, line: row.line, ...state });
            if (state.status === 'read' || state.status === 'missed')
                card.eligible++;
            if (state.status === 'read')
                card.reads++;
            byCard.set(bout.card, card);
        }
    }
    return [...byCard.values()].sort((a, b) => b.card - a.card).map(card => ({
        ...card,
        rows: card.rows.sort((a, b) => order[a.status] - order[b.status] || a.fighter.localeCompare(b.fighter) || a.line - b.line),
    }));
}
export function summarizeFightNightEstimates(storage) {
    let tracked = 0, eligible = 0, unavailable = 0, excluded = 0, unresolved = 0;
    let graded = 0, brier = 0, comparable = 0, estRight = 0, paceRight = 0;
    const cards = new Set();
    const bands = Array.from({ length: 5 }, (_, i) => ({ low: i * 20, n: 0, predicted: 0, overs: 0 }));
    const splits = [
        { label: 'Ended in Round 3', eligible: 0, graded: 0, brier: 0 },
        { label: 'Full three rounds', eligible: 0, graded: 0, brier: 0 },
    ];
    for (const bout of Object.values(fnEstimateStore(storage).bouts)) {
        for (const row of Object.values(bout.lines)) {
            tracked++;
            const state = estimateState(bout, row);
            if (state.status === 'waiting') {
                unresolved++;
                continue;
            }
            if (state.status === 'excluded' || state.status === 'cleared') {
                excluded++;
                continue;
            }
            const split = splits[state.lateFinish ? 0 : 1];
            eligible++;
            split.eligible++;
            cards.add(bout.card);
            if (state.status === 'missed') {
                unavailable++;
                continue;
            }
            const { first, counts } = state;
            const over = Number(counts.total > row.line);
            const error = (first.pOver - over) ** 2;
            graded++;
            brier += error;
            split.graded++;
            split.brier += error;
            const band = bands[Math.min(4, Math.floor(first.pOver * 5))];
            band.n++;
            band.predicted += first.pOver;
            band.overs += over;
            if (first.pace !== row.line) {
                comparable++;
                if (Number(first.pOver >= 0.5) === over)
                    estRight++;
                if (Number(first.pace > row.line) === over)
                    paceRight++;
            }
        }
    }
    return {
        tracked, eligible, unavailable, unresolved, excluded, cards: cards.size,
        graded, brier: graded ? brier / graded : null, comparable, estRight, paceRight,
        bands: bands.map(b => ({ ...b, predicted: b.n ? b.predicted / b.n : null })),
        splits: splits.map(s => ({ ...s, brier: s.graded ? s.brier / s.graded : null })),
    };
}
//# sourceMappingURL=fight-night-estimate-score.js.map