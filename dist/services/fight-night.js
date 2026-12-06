// GLOW-UP 556h — Fight night tracker.
// One card's bets in the order the fights happen: every leg you hold (straight
// bets and every slip's legs, one row per bet), each graded from the archive the
// live settle fills every 5 minutes during a card, the slips as cashed / alive /
// busted, and the night's money. Pure: it reads raw storage values, so the
// analyzer's window and the background's live feed for the phone (pushed after
// each live settle) build the same thing.
//
// Grading copies the ledgers' resolver (renderArchivePanel's resolveVsArchive):
// the card's archive rows by the two-surname event key, the first row per
// fighter and prop type in archive order, a stored ledger grade when the archive
// has nothing, and over hits only above the line, under only below it.
import { NAME_ALIASES, foldLetters } from '../config/index.js';
import { cardWeekKey, cardEventName, cardDateMs } from './card-week.js';
import { CARD_TITLE_HISTORY_KEY, cardTitleLookup, revisedBoutResults } from './card-title-history.js';
import { isPickemBook } from './pickem-ev.js';
import { BOUT_HISTORY_KEY, canceledBoutLookup, cancellationSettlement } from './bout-cancellations.js';
import { outcomeKind, gradeOutcome, shownOutcomeLabel, mostProp, gradeMost, slipPayoutAfterVoids } from './outcome-bets.js';
import { LIVE_ROUNDS_KEY, liveRead, officialR2Receipt, ssFinalRangeAfterR2 } from './live-pace.js';
import { cardFirstBell } from './card-start.js';
// 580e: card-start.ts imports fnNormName from here, so its key constants are
// spelled out rather than imported (a circular import's constants aren't set yet).
const FIGHT_STARTS = 'fight_starts_v1';
const CARD_START = 'card_start_v1';
/** 580f: each finished card's recap, kept for the weekly study (newest 12 cards). */
export const FIGHT_NIGHT_RECAP_KEY = 'fight_night_recap_v1';
/** Storage keys buildFightNight reads. */
export const FIGHT_NIGHT_KEYS = ['upcoming_ufc_card', 'last_completed_ufc_card', 'best_picks_placed_v1', 'parlay_placed_v1', 'prop_archive_v1', LIVE_ROUNDS_KEY, FIGHT_STARTS, CARD_START, CARD_TITLE_HISTORY_KEY, BOUT_HISTORY_KEY];
/** One range per fighter with a currently visible Round 2 SS estimate, not per line. */
export function fnFinalSsRanges(bout) {
    if (bout.done || !bout.onNow || bout.rounds !== 3)
        return [];
    const byFighter = new Map();
    for (const l of bout.legs) {
        const lv = l.live;
        if (l.stat !== 'ss' || l.outcome !== 'pending' || l.void || l.oppChanged || lv?.k !== 2 ||
            lv.state !== 'live' || lv.pR2 == null || !Number.isFinite(lv.pR2) || lv.sofar == null)
            continue;
        const key = fnNormName(l.fighter);
        const bounds = ssFinalRangeAfterR2(lv.sofar);
        if (key && bounds && !byFighter.has(key))
            byFighter.set(key, { fighter: l.fighter, lo: bounds[0], hi: bounds[1] });
    }
    return [...byFighter.values()].sort((a, b) => a.fighter.localeCompare(b.fighter));
}
/** 806: one leg's identity for matching a ledger leg to a Fight Night leg. */
export function fnGradeKey(fighter, stat, dir, line, book, pick, threeWay) {
    return `${fnNormName(fighter)}|${String(stat || '').toLowerCase()}|${String(dir || '').toUpperCase() === 'UNDER' ? 'UNDER' : 'OVER'}|${num(line) ?? ''}|${book ?? ''}|${pick == null ? '' : String(pick)}${threeWay ? '|3w' : ''}`;
}
/** 806: every graded (or voided) leg of a Fight Night state, by fnGradeKey. On the phone,
 *  Bets reads the synced copy (up to a few hours old on card night) while Fight Night
 *  reads the laptop's live summary; a leg the copy still has pending takes this grade. */
export function fnLegGrades(st) {
    const out = new Map();
    if (!st)
        return out;
    for (const l of [...st.bouts.flatMap(b => b.legs || []), ...(st.off || [])]) {
        if (!l || l.canceled || (l.outcome !== 'hit' && l.outcome !== 'miss' && !l.void))
            continue;
        out.set(fnGradeKey(l.fighter, l.stat, l.dir, l.line, l.book, l.pick, l.threeWay), { outcome: l.void ? 'pending' : l.outcome, actual: l.actual ?? null, ...(l.void ? { void: true } : {}) });
    }
    return out;
}
/** 658: how long ago, in words: "just now", "4m", "3h 50m". */
export function fnAgo(ms) {
    const m = Math.max(0, Math.round(ms / 60000));
    if (m < 1)
        return 'just now';
    if (m < 60)
        return `${m}m`;
    const h = Math.floor(m / 60), r = m % 60;
    return h >= 48 ? `${Math.round(h / 24)}d` : r ? `${h}h ${r}m` : `${h}h`;
}
export function fnPhase(st) {
    if (st.recap || (st.fights > 0 && st.done >= st.fights))
        return 'over';
    if (!st.live)
        return 'later';
    return st.done > 0 || st.bouts.some(b => b.onNow) ? 'on' : 'pre';
}
const STAT_LABEL = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', td_most: 'MOST TD', ss_most: 'MOST SS', td_tie: 'TD TIE', ss_tie: 'SS TIE', ft: 'FT', ctrl: 'CTRL', kd: 'KD', ko: 'KO', sub: 'SUB', dec: 'DEC' };
const LIVE_AFTER_MS = 36 * 3600000;
const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
/** The analyzer's normalizeName (nameBaseForm, then NAME_ALIASES), lowercased. */
export function fnNormName(name) {
    if (!name || name === 'null' || name === 'undefined')
        return '';
    let n = String(name).replace(/[​-‍﻿­]/g, '').trim();
    n = foldLetters(n).normalize('NFD').replace(/[̀-ͯ]/g, '');
    n = n.replace(/\([^)]*\)/g, ' ');
    n = n.replace(/\./g, '').replace(/-/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();
    n = n.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    return (NAME_ALIASES[n] || n).toLowerCase();
}
/** Same person: exact, same surname and first initial, or a two-name swap ("Yan Xiaonan"). */
export function sameFighter(a, b) {
    if (!a || !b)
        return false;
    if (a === b)
        return true;
    const ap = a.split(' '), bp = b.split(' ');
    if (ap[ap.length - 1] === bp[bp.length - 1] && ap[0][0] === bp[0][0])
        return true;
    return ap.length === 2 && bp.length === 2 && ap[0] === bp[1] && ap[1] === bp[0];
}
/** The ledgers' propTypesFor: archive prop types for a bet's stat, in priority order. (616: exported for the breakdown leans.) */
export function propTypesFor(stat, book) {
    if (stat === 'fp')
        return book === 'prizepicks' ? ['Fantasy_PP', 'Fantasy'] : ['Fantasy', 'Fantasy_PP'];
    if (stat === 'ss' || stat === 'ss_most' || stat === 'ss_tie')
        return ['SS'];
    if (stat === 'ss_r1')
        return ['SS_R1'];
    if (stat === 'td' || stat === 'td_most' || stat === 'td_tie')
        return ['TD'];
    if (stat === 'ft')
        return ['FightTime'];
    if (stat === 'ctrl')
        return ['ctrl', 'Control'];
    if (stat === 'kd')
        return ['KD'];
    if (stat === 'ko')
        return ['KO'];
    if (stat === 'sub')
        return ['SUB'];
    if (stat === 'dec')
        return ['DEC'];
    return [];
}
/** The analyzer's normalizeArchiveResult: FT and CTRL rows once stored seconds. */
export function archiveResult(propType, result) {
    if ((propType === 'FightTime' || propType === 'Control') && result > 25)
        return result / 60;
    return result;
}
function toCard(c) {
    if (!c?.event || !c.date)
        return null;
    const ts = cardDateMs(c.date);
    if (!Number.isFinite(ts))
        return null;
    const event = cardEventName(c.event, c.fighters);
    const bouts = (c.fighters || []).filter(f => f && f.f1 && f.f2).map(f => ({ f1: f.f1, f2: f.f2, rounds: f.scheduledRounds === 5 ? 5 : 3 }));
    return { event, key: cardWeekKey(event), ts, date: c.date, bouts };
}
/** Ledger entries (placed legs or slips) filed under any spelling of this card. */
function onCard(all, card, titles) {
    if (!all || typeof all !== 'object' || Array.isArray(all))
        return [];
    const out = [];
    for (const [evKey, v] of Object.entries(all)) {
        if (!v || typeof v !== 'object')
            continue;
        const same = cardWeekKey(evKey) === card.key;
        const renamed = titles(card.event, card.ts);
        if (!same && !renamed)
            continue;
        for (const entry of Array.isArray(v) ? v : Object.values(v)) {
            if (entry && (same || titles(evKey, Number(entry.placedAt)) === renamed))
                out.push(entry);
        }
    }
    return out;
}
/** Which card the tracker follows: one on its day (or the morning after) that you
 *  bet on, else the upcoming card you bet on, else a card from the last 3 days you
 *  bet on, else the upcoming card with nothing on it yet. */
function pickCard(raw, now) {
    const cards = [toCard(raw['upcoming_ufc_card']), toCard(raw['last_completed_ufc_card'])]
        .filter((c) => c != null)
        .sort((a, b) => b.ts - a.ts);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const titles = cardTitleLookup(raw[CARD_TITLE_HISTORY_KEY]);
    const bet = (c) => onCard(raw['best_picks_placed_v1'], c, titles).length > 0 || onCard(raw['parlay_placed_v1'], c, titles).length > 0;
    return cards.find(c => c.ts <= now && now < c.ts + LIVE_AFTER_MS && bet(c))
        || cards.find(c => c.ts >= today.getTime() && bet(c))
        || cards.find(c => c.ts < today.getTime() && now - c.ts < 3 * 86400000 && bet(c))
        || cards.find(c => c.ts >= today.getTime())
        || null;
}
export function buildFightNight(raw, now = Date.now()) {
    const card = pickCard(raw, now);
    if (!card)
        return null;
    const titles = cardTitleLookup(raw[CARD_TITLE_HISTORY_KEY]);
    const renamed = titles(card.event, card.ts);
    const cancellation = canceledBoutLookup(raw[BOUT_HISTORY_KEY], now);
    // The card's graded archive rows, first row per fighter and prop type.
    const keyOf = new Map();
    const idx = new Map();
    const graded = new Set();
    const rows = Array.isArray(raw['prop_archive_v1']) ? raw['prop_archive_v1'] : [];
    const boutResults = renamed ? revisedBoutResults(rows, titles, fnNormName, now) : null;
    for (const r of rows) {
        const ev = String(r?.event || '');
        let k = keyOf.get(ev);
        if (k === undefined) {
            k = cardWeekKey(ev);
            keyOf.set(ev, k);
        }
        if (k !== card.key)
            continue;
        const res = num(r.result);
        if (res == null)
            continue;
        const at = Date.parse(String(r.date || ''));
        if (!Number.isFinite(at) || at > now)
            continue;
        const who = fnNormName(r.fighter);
        if (!who)
            continue;
        graded.add(who);
        const ik = `${who}|${String(r.propType)}`;
        if (!idx.has(ik))
            idx.set(ik, archiveResult(String(r.propType), res));
    }
    const resultFor = (fighter, opp, pt) => {
        if (!renamed || !boutResults)
            return idx.get(`${fnNormName(fighter)}|${pt}`) ?? null;
        const row = boutResults(renamed, fighter, opp ?? '', pt);
        return row ? archiveResult(pt, Number(row.result)) : null;
    };
    const actualOf = (fighter, opp, stat, book) => {
        for (const pt of propTypesFor(stat, book)) {
            const v = resultFor(fighter, opp, pt);
            if (v != null)
                return v;
        }
        return null;
    };
    const grade = (l, manual) => {
        // 557b: moneyline, method and round bets, the same grader the ledgers use.
        if (outcomeKind(l.stat)) {
            const g = gradeOutcome(l.stat, l.pick, l.dir, pt => resultFor(l.fighter, l.opp, pt), manual, l.line, { threeWay: !!l.threeWay });
            return { outcome: g.outcome, actual: g.actual, ...(g.void ? { void: true } : {}) };
        }
        // 692: MOST SS / MOST TD: whose count is higher; a tie loses. A hand grade stands.
        const most = mostProp(l.stat);
        if (most) {
            const g = gradeMost(actualOf(l.fighter, l.opp, most.base, l.book), l.opp ? actualOf(l.opp, l.fighter, most.base, l.book) : null, l.dir, manual, !!most.tie);
            return { outcome: g.outcome, actual: g.actual };
        }
        const mine = actualOf(l.fighter, l.opp, l.stat, l.book);
        if (mine == null)
            return { outcome: 'pending', actual: null };
        if (l.line == null)
            return { outcome: 'pending', actual: null };
        return { outcome: (l.dir === 'OVER' ? mine > l.line : mine < l.line) ? 'hit' : 'miss', actual: mine };
    };
    // One row per bet: a straight bet and the same leg inside slips share it.
    const legs = new Map();
    const legKey = (fighter, stat, dir, line, book, pick, threeWay) => `${fnNormName(fighter)}|${stat}|${dir}|${line ?? ''}|${book ?? ''}${pick ? `|${pick}` : ''}${threeWay ? '|3w' : ''}`;
    const addLeg = (l, manual, placedAt) => {
        const canceled = cancellation(card.event, Number(placedAt), l.fighter, l.opp);
        const k = legKey(l.fighter, l.stat, l.dir, l.line, l.book, l.pick, l.threeWay)
            + (renamed || canceled ? `|${fnNormName(l.opp)}${canceled ? '|void' : ''}` : '');
        let leg = legs.get(k);
        if (!leg) {
            leg = { ...l, ...(canceled ? { canceled, void: true, outcome: 'pending', actual: null } : grade(l, manual)), slips: 0, stake: null, payout: null, returned: null };
            legs.set(k, leg);
        }
        else if (leg.outcome === 'pending' && manual && !leg.canceled)
            leg.outcome = manual;
        return leg;
    };
    const dirOf = (d) => (String(d || '').toUpperCase() === 'UNDER' ? 'UNDER' : 'OVER');
    const slips = [];
    const slipLegs = new Map();
    for (const s of onCard(raw['parlay_placed_v1'], card, titles)) {
        const ls = (s.legs || []).filter(l => l && l.fighter).map(l => {
            const stat = String(l.stat || '').toLowerCase();
            // 806: a moneyline inside a DraftKings same game parlay is DK's 3-way one.
            const threeWay = stat === 'ml' && !!l.sgp && /draftkings/i.test(String(l.book || l.bookLabel || ''));
            const leg = addLeg({ fighter: String(l.fighter), opp: l.opponent ?? null, stat, label: shownOutcomeLabel(stat, String(l.statLabel || STAT_LABEL[stat] || stat.toUpperCase())), dir: dirOf(l.dir), line: num(l.line), book: l.book ?? null, bookLabel: String(l.bookLabel || ''), ...(l.pick != null ? { pick: String(l.pick) } : {}), ...(threeWay ? { threeWay } : {}) }, l.result === 'hit' || l.result === 'miss' ? l.result : undefined, s.placedAt);
            if (!s.voidedAt)
                leg.slips++;
            return leg;
        });
        if (!ls.length)
            continue;
        const hits = ls.filter(l => l.outcome === 'hit').length;
        const missed = ls.filter(l => l.outcome === 'miss');
        // 587: a leg the book voided drops out; the slip pays on the rest.
        const voids = ls.filter(l => l.void).length;
        const left = ls.filter(l => l.outcome === 'pending' && !l.void);
        const isVoid = !!s.voidedAt || voids === ls.length;
        const { suppressPrice, awaitingBook } = cancellationSettlement(ls.map(l => l.canceled), isVoid, s.returned, ls.every(l => isPickemBook(l.book)));
        const state = isVoid ? 'void' : awaitingBook ? 'open' : missed.length ? 'dead' : !left.length ? 'cashed' : hits ? 'alive' : 'open';
        const slip = {
            id: String(s.id || ''), book: ls[0].book, bookLabel: ls[0].bookLabel, n: ls.length, hits, misses: missed.length,
            stake: num(s.stake), payout: suppressPrice ? null : slipPayoutAfterVoids(num(s.stake), num(s.payout), (s.legs || []).filter(l => l && l.fighter), ls.map(l => !!l.void), s.sgp), returned: num(s.returned), state,
            ...(suppressPrice ? { canceled: true } : {}), ...(awaitingBook ? { awaitingBook: true } : {}),
            ...(s.purple && num(s.returned) != null ? { purple: true } : {}),
            left: [...new Set(left.map(l => l.fighter))], missed: missed.map(l => l.fighter),
            legs: ls.map(l => ({ fighter: l.fighter, stat: l.stat, label: l.label, dir: l.dir, line: l.line, book: l.book, outcome: l.outcome, ...(l.pick != null ? { pick: l.pick } : {}), ...(l.void ? { void: true } : {}) })),
        };
        slips.push(slip);
        slipLegs.set(slip, ls);
    }
    // 667: straight bets per leg row (two bets on the same leg share one row).
    const placedCount = new Map();
    for (const r of onCard(raw['best_picks_placed_v1'], card, titles)) {
        if (!r.name)
            continue;
        const stat = String(r.source || '').toLowerCase();
        const leg = addLeg({ fighter: String(r.name), opp: r.opponent ?? null, stat, label: shownOutcomeLabel(stat, String(r.statLabel || STAT_LABEL[stat] || stat.toUpperCase())), dir: dirOf(r.dir), line: num(r.line), book: r.book ?? null, bookLabel: String(r.bookLabel || ''), ...(r.pick != null ? { pick: String(r.pick) } : {}) }, undefined, r.placedAt);
        // The ledger's own grade counts when the archive has nothing (pruned rows).
        if (!leg.canceled && leg.outcome === 'pending' && (r.outcome === 'hit' || r.outcome === 'miss')) {
            leg.outcome = r.outcome;
            leg.actual = num(r.actual);
        }
        const stake = num(r.stake);
        // A straight bet carries a stake (0 for a bonus bet); a leg riding in a slip has none.
        if (stake != null && stake >= 0) {
            leg.stake = (leg.stake || 0) + stake;
            leg.payout = num(r.payout);
            leg.returned = num(r.returned);
            placedCount.set(leg, (placedCount.get(leg) || 0) + 1);
        }
    }
    // Bouts in fight order: UFCStats lists the main event first.
    const bouts = card.bouts.map((b, i) => ({ no: card.bouts.length - i, f1: b.f1, f2: b.f2, rounds: b.rounds, done: false, legs: [] })).reverse();
    const norm = bouts.map(b => [fnNormName(b.f1), fnNormName(b.f2)]);
    const off = [];
    for (const leg of legs.values()) {
        if (leg.canceled) {
            off.push(leg);
            continue;
        }
        const who = fnNormName(leg.fighter);
        let i = norm.findIndex(([a, b]) => a === who || b === who);
        if (i < 0)
            i = norm.findIndex(([a, b]) => sameFighter(a, who) || sameFighter(b, who));
        if (i < 0) {
            off.push(leg);
            continue;
        }
        const [a, b] = norm[i];
        const other = sameFighter(a, who) ? b : a;
        // Older entries name the opponent by surname alone ("Anheliger"), so any shared name counts.
        const opp = fnNormName(leg.opp);
        if (opp && !sameFighter(opp, other) && !opp.split(' ').some(t => t.length >= 3 && other.split(' ').includes(t)))
            leg.oppChanged = true;
        bouts[i].legs.push(leg);
    }
    bouts.forEach((b, i) => { b.done = graded.has(norm[i][0]) || graded.has(norm[i][1]) || b.legs.some(l => l.outcome !== 'pending'); });
    // 579b: a bout with no line rows and no legs has nothing to grade, so it never
    // read as done and stayed NEXT all night (UFC 333's Santos vs Oki). Fights go
    // in order: one before a finished fight is over too.
    for (let i = bouts.length - 1, later = false; i >= 0; i--) {
        if (later)
            bouts[i].done = true;
        else if (bouts[i].done)
            later = true;
    }
    // 566: legs on a fight still running, against the rounds posted so far.
    const lr = raw[LIVE_ROUNDS_KEY];
    if (lr?.v === 1 && lr.key === card.key && lr.bouts) {
        const lbs = Object.values(lr.bouts).filter(x => x && !x.final && Array.isArray(x.rounds));
        bouts.forEach((b, i) => {
            if (b.done || !b.legs.length)
                return;
            const [a, c] = norm[i];
            const lb = lbs.find(x => { const [p, q] = x.names.map(fnNormName); return (sameFighter(p, a) && sameFighter(q, c)) || (sameFighter(p, c) && sameFighter(q, a)); });
            if (!lb)
                return;
            if (lb.rounds[0].length)
                b.onNow = true;
            if (b.onNow && b.rounds === 3 && b.legs.some(l => l.stat === 'ss' && l.outcome === 'pending' &&
                !l.void && !l.oppChanged && l.line != null && l.line > 0 && l.line % 1 === 0.5)) {
                const receipt = officialR2Receipt(lb, card.ts, now);
                if (receipt !== undefined)
                    b.r2Receipt = receipt;
            }
            const p0 = fnNormName(lb.names[0]);
            for (const leg of b.legs) {
                if (leg.outcome !== 'pending')
                    continue;
                const who = fnNormName(leg.fighter);
                const mine = sameFighter(p0, sameFighter(a, who) ? a : c) ? 0 : 1;
                const read = liveRead(leg, lb.rounds[mine], b.rounds);
                if (read)
                    leg.live = read;
            }
        });
    }
    const done = bouts.filter(b => b.done).length;
    const nextBout = done ? bouts.find(b => !b.done) : undefined;
    // Money: settled = net on graded bets with a stake; riding = stakes still live.
    const money = { net: 0, settled: 0, riding: 0, ridingWin: 0, bets: 0 };
    // A bonus bet is a stake of 0: nothing riding, the whole return is profit.
    const count = (stake, payout, returned, st) => {
        if (stake == null || stake < 0 || (stake === 0 && payout == null && returned == null))
            return;
        money.bets++;
        if (st === 'open') {
            money.riding += stake;
            money.ridingWin += payout ?? 0;
            return;
        }
        const back = returned ?? (st === 'lost' ? 0 : payout);
        if (back == null)
            return;
        money.settled += stake;
        money.net += back - stake;
    };
    for (const s of slips)
        if (s.state !== 'void')
            count(s.stake, s.payout, s.returned, s.state === 'cashed' ? 'won' : s.state === 'dead' ? 'lost' : 'open');
    for (const l of legs.values())
        if (!l.void)
            count(l.stake, l.payout, l.returned, l.outcome === 'hit' ? 'won' : l.outcome === 'miss' ? 'lost' : 'open');
    for (const k of ['net', 'settled', 'riding', 'ridingWin'])
        money[k] = Math.round(money[k] * 100) / 100;
    // 580b / 580g: each open slip's chance to cash from here, and the one leg left.
    // A leg already decided on the official count is in or out; one with a round-1
    // read takes it; any other leg takes the book's own price per leg (stake over
    // payout, split evenly across the legs), or 56% without a payout, which is
    // where the model's leg prices sit (v63: a flat 56% scored the same).
    for (const [slip, ls] of slipLegs) {
        if (slip.state !== 'alive' && slip.state !== 'open')
            continue;
        if (slip.awaitingBook)
            continue;
        const base = slip.stake != null && slip.stake > 0 && slip.payout != null && slip.payout > slip.stake
            ? Math.min(0.85, Math.max(0.3, Math.pow(slip.stake / slip.payout, 1 / slip.n))) : 0.56;
        let p = 1, liveLegs = 0;
        const open = ls.filter(l => l.outcome === 'pending' && !l.void);
        for (const l of open) {
            l.openSlips = (l.openSlips || 0) + 1;
            const lv = l.live;
            if (lv)
                liveLegs++;
            // A live read's hit / miss is already the leg's own side.
            p *= lv?.state === 'hit' ? 1 : lv?.state === 'miss' ? 0 : lv?.p != null ? lv.p : base;
        }
        slip.chance = Math.round(p * 1000) / 1000;
        slip.liveLegs = liveLegs;
        if (open.length === 1) {
            const l = open[0];
            slip.last = { fighter: l.fighter, label: l.label, dir: l.dir, line: l.line, stat: l.stat };
        }
    }
    // 580h: the night's net after each finished fight. A straight bet lands on its
    // fight; a slip on the fight that busted it, or the last one it needed.
    const legBout = new Map();
    bouts.forEach((b, i) => b.legs.forEach(l => legBout.set(l, i)));
    const at = (l) => legBout.get(l) ?? bouts.length;
    const back = (stake, payout, returned, won) => {
        if (stake == null || stake < 0 || (stake === 0 && payout == null && returned == null))
            return null;
        const r = returned ?? (won ? payout : 0);
        return r == null ? null : r - stake;
    };
    const items = [];
    const book = (b, label) => (b === 'draftkings_sportsbook' ? 'DK' : (label || b || '').split(' ')[0]);
    for (const [slip, ls] of slipLegs) {
        if (slip.state !== 'cashed' && slip.state !== 'dead')
            continue;
        const i = slip.state === 'cashed' ? Math.max(...ls.map(at)) : Math.min(...ls.filter(l => l.outcome === 'miss').map(at));
        if (i < bouts.length)
            slip.decidedNo = bouts[i].no;
        const net = back(slip.stake, slip.payout, slip.returned, slip.state === 'cashed');
        if (net == null)
            continue;
        items.push({ i, net, what: `${slip.n}-leg ${book(slip.book, slip.bookLabel)} slip${slip.purple ? ' (purple payout)' : ''}`.trim() });
    }
    const sur = (n) => n.split(' ').slice(-1)[0];
    for (const l of legs.values()) {
        if (l.outcome === 'pending')
            continue;
        const net = back(l.stake, l.payout, l.returned, l.outcome === 'hit');
        if (net == null)
            continue;
        items.push({ i: at(l), net, what: `${sur(l.fighter)} ${l.line != null && !outcomeKind(l.stat) ? `${l.dir === 'OVER' ? 'O' : 'U'} ${l.line} ` : ''}${l.label}` });
    }
    const timeline = [];
    const lastDone = bouts.map(b => b.done).lastIndexOf(true);
    if (items.length && lastDone >= 0) {
        let run = 0;
        timeline.push({ no: 0, net: 0 });
        for (let i = 0; i <= lastDone; i++) {
            for (const it of items)
                if (it.i === i || (i === lastDone && it.i > lastDone))
                    run += it.net;
            timeline.push({ no: bouts[i].no, net: Math.round(run * 100) / 100 });
        }
    }
    // 580f: once every fight has a result, the night in one place.
    let recap;
    if (bouts.length && bouts.every(b => b.done)) {
        const all = [...legs.values()];
        const near = [];
        for (const l of all) {
            if (l.outcome !== 'miss' || l.line == null || l.actual == null || !['ss', 'ss_r1', 'td', 'kd', 'fp', 'ft', 'ctrl'].includes(l.stat))
                continue;
            const over = l.dir === 'OVER';
            // Counts: how many more (an over) or fewer (an under) would have hit. Minutes and points: the gap.
            const count = l.stat === 'ss' || l.stat === 'ss_r1' || l.stat === 'td' || l.stat === 'kd';
            const by = count ? (over ? Math.floor(l.line) + 1 - l.actual : l.actual - (Math.ceil(l.line) - 1)) : Math.round(Math.abs(l.actual - l.line) * 10) / 10;
            const cap = l.stat === 'ss' || l.stat === 'ss_r1' ? 2 : l.stat === 'fp' ? 3 : 1;
            if (by <= 0 || by > cap)
                continue;
            const unit = l.stat === 'ss' || l.stat === 'ss_r1' ? (by === 1 ? 'strike' : 'strikes') : l.stat === 'td' ? (by === 1 ? 'takedown' : 'takedowns') : l.stat === 'kd' ? 'knockdown' : l.stat === 'fp' ? 'pts' : 'min';
            near.push({ fighter: l.fighter, label: l.label, dir: l.dir, line: l.line, actual: l.actual, by, unit });
        }
        near.sort((a, b) => a.by - b.by);
        const dead1 = slips.filter(x => x.state === 'dead' && x.misses === 1);
        const sorted = items.slice().sort((a, b) => b.net - a.net);
        // 667: what you bet, singles and slips apart, then together; by book, stat, side and fight.
        const r2 = (v) => Math.round(v * 100) / 100;
        const sum = () => ({ n: 0, staked: 0, net: 0, open: 0, won: 0 });
        const placed = sum(), parlay = { ...sum(), cashed: 0, dead: 0 };
        const books = new Map();
        const toBook = (b, label, n, staked, net) => {
            const name = book(b, label) || 'Other';
            const e = books.get(name) || { book: name, n: 0, staked: 0, net: 0 };
            e.n += n;
            e.staked += staked;
            if (net != null)
                e.net += net;
            books.set(name, e);
        };
        for (const l of legs.values()) {
            if (l.void || l.stake == null || l.stake < 0 || (l.stake === 0 && l.payout == null && l.returned == null))
                continue;
            const n = placedCount.get(l) || 1;
            const net = l.outcome === 'pending' ? null : back(l.stake, l.payout, l.returned, l.outcome === 'hit');
            placed.n += n;
            placed.staked += l.stake;
            if (net == null)
                placed.open += l.stake;
            else {
                placed.net += net;
                placed.won = (placed.won || 0) + net + l.stake;
            }
            toBook(l.book, l.bookLabel, n, l.stake, net);
        }
        for (const x of slips) {
            if (x.state === 'void' || x.stake == null || x.stake < 0 || (x.stake === 0 && x.payout == null && x.returned == null))
                continue;
            const settledSlip = x.state === 'cashed' || x.state === 'dead';
            const net = settledSlip ? back(x.stake, x.payout, x.returned, x.state === 'cashed') : null;
            parlay.n++;
            parlay.staked += x.stake;
            if (x.state === 'cashed')
                parlay.cashed++;
            if (x.state === 'dead')
                parlay.dead++;
            if (net == null)
                parlay.open += x.stake;
            else {
                parlay.net += net;
                parlay.won = (parlay.won || 0) + net + x.stake;
            }
            toBook(x.book, x.bookLabel, 1, x.stake, net);
        }
        const total = { n: placed.n + parlay.n, staked: placed.staked + parlay.staked, net: placed.net + parlay.net, open: placed.open + parlay.open, won: (placed.won || 0) + (parlay.won || 0) };
        for (const o of [placed, parlay, total]) {
            o.staked = r2(o.staked);
            o.net = r2(o.net);
            o.open = r2(o.open);
            o.won = r2(o.won || 0);
        }
        const stats = new Map();
        const sides = { over: { hits: 0, misses: 0 }, under: { hits: 0, misses: 0 } };
        for (const l of all) {
            if (l.void || (l.outcome !== 'hit' && l.outcome !== 'miss'))
                continue;
            const lab = l.stat === 'gtd' ? 'DISTANCE' : STAT_LABEL[l.stat] || outcomeKind(l.stat)?.label || l.label;
            const e = stats.get(lab) || { label: lab, hits: 0, misses: 0 };
            e[l.outcome === 'hit' ? 'hits' : 'misses']++;
            stats.set(lab, e);
            if (!outcomeKind(l.stat) && !mostProp(l.stat) && l.line != null)
                sides[l.dir === 'OVER' ? 'over' : 'under'][l.outcome === 'hit' ? 'hits' : 'misses']++;
        }
        const perFight = new Map();
        for (const it of items)
            if (it.i < bouts.length)
                perFight.set(it.i, (perFight.get(it.i) || 0) + it.net);
        const fightsNet = [...perFight].map(([i, net]) => ({ no: bouts[i].no, f1: bouts[i].f1, f2: bouts[i].f2, net: r2(net) })).sort((a, b) => b.net - a.net);
        recap = {
            bets: { placed, parlay, total },
            byStat: [...stats.values()].sort((a, b) => (b.hits + b.misses) - (a.hits + a.misses)),
            sides,
            byBook: [...books.values()].filter(e => e.staked > 0 || e.net !== 0).map(e => ({ ...e, staked: r2(e.staked), net: r2(e.net) })).sort((a, b) => b.staked - a.staked),
            bestFight: fightsNet.length && fightsNet[0].net > 0 ? fightsNet[0] : null,
            worstFight: fightsNet.length && fightsNet[fightsNet.length - 1].net < 0 ? fightsNet[fightsNet.length - 1] : null,
            hits: all.filter(l => l.outcome === 'hit').length, misses: all.filter(l => l.outcome === 'miss').length,
            net: money.net, staked: money.settled,
            best: sorted.length && sorted[0].net > 0 ? { what: sorted[0].what, net: Math.round(sorted[0].net * 100) / 100 } : null,
            worst: sorted.length && sorted[sorted.length - 1].net < 0 ? { what: sorted[sorted.length - 1].what, net: Math.round(sorted[sorted.length - 1].net * 100) / 100 } : null,
            near, oneAway: dead1.length, oneAwayPay: Math.round(dead1.reduce((a, x) => a + (x.payout ?? 0), 0) * 100) / 100,
        };
    }
    // 580e: walkout estimates. The card's first bell (Underdog / PrizePicks start
    // times, 556k); each fight after it starts once the one before ends, at its
    // real length when it's done or an average one when not (3 rounds about 11
    // minutes, 5 rounds about 18), plus about 15 minutes of walkouts and the
    // decision read. A book's later start time for a fight (the main card) wins
    // when it's later. The analyzer pushes the rest back when a fight runs late.
    const stored = [raw['upcoming_ufc_card'], raw['last_completed_ufc_card']].find(c => { const k = toCard(c); return k && k.key === card.key && k.date === card.date; });
    const starts = raw[FIGHT_STARTS];
    const cs = raw[CARD_START];
    const bell = cs?.date === card.date && Number.isFinite(cs.at) ? Number(cs.at) : stored ? cardFirstBell(stored, starts)?.at ?? null : null;
    if (bell != null) {
        let t = bell;
        bouts.forEach((b, i) => {
            let booked = null;
            for (const f of [b.f1, b.f2])
                for (const v of Object.values(starts?.[fnNormName(f)] || {})) {
                    if (v && v.at > bell && v.at < bell + 12 * 3600000 && (booked == null || v.at < booked))
                        booked = v.at;
                }
            b.eta = Math.max(t, booked ?? t);
            const ft = b.done ? idx.get(`${norm[i][0]}|FightTime`) ?? idx.get(`${norm[i][1]}|FightTime`) : undefined;
            t = b.eta + ((ft != null && ft > 0 && ft <= 25 ? ft : b.rounds === 5 ? 18 : 11) + 15) * 60000;
        });
    }
    // 658: each live slip's next open leg's fight and its last one.
    for (const [slip, ls] of slipLegs) {
        if (slip.state !== 'alive' && slip.state !== 'open')
            continue;
        const nos = ls.filter(l => l.outcome === 'pending' && !l.void).map(l => legBout.get(l)).filter((i) => i != null).map(i => bouts[i].no);
        if (nos.length) {
            slip.nextNo = Math.min(...nos);
            slip.lastNo = Math.max(...nos);
        }
    }
    // Live slips first, then cashed, busted, void. 658: live ones by the fight that
    // decides their next leg (soonest first), then bigger stakes first.
    const ORDER = { alive: 0, open: 1, cashed: 2, dead: 3, void: 4 };
    slips.sort((a, b) => ORDER[a.state] - ORDER[b.state] || (a.nextNo ?? 99) - (b.nextNo ?? 99) || (b.stake ?? 0) - (a.stake ?? 0));
    return {
        v: 1, at: now, event: card.event, key: card.key, date: card.date, ts: card.ts,
        live: card.ts <= now && now < card.ts + LIVE_AFTER_MS,
        bouts, off, slips, fights: bouts.length, done, next: nextBout ? nextBout.no : null, money,
        timeline, ...(recap ? { recap } : {}),
    };
}
//# sourceMappingURL=fight-night.js.map