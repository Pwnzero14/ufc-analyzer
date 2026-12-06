// ── FLIP RULES IN THE CARD GRADING ──────────────────────────────────────────
// The flip rules change leans every card (Archive › Rule Scoreboard), but the
// morning-after grading never named them, so a rule that was failing or only riding
// its side showed only on the board. Each time the laptop re-checks the rule switch on
// the settled record (analyzer.ts checkRuleSwitches), it also saves each flip rule's
// record the way the board grades it (RULE_BOARD_KEY): its side's record since it
// shipped and the status that gives, card by card on its last cards, the switch's own
// window and state, and its same-side base (services/challenger-base.ts). The card
// recap lists them, with ⚠ on a rule that needs a look: FAILING, switched off, or worse
// than taking its side on every posted line of its stat on its cards.
// Display only: keeping, changing or rolling back a rule is his call.
// Pure: no storage, no DOM.
import { chalStatLabel } from './challenger-base.js';
import { fnNormName } from './fight-night.js';
import { RULE_SWITCH_MIN_LEGS, RULE_SWITCH_ON_AT } from './rule-switch.js';
export const RULE_BOARD_KEY = 'rule_board_v1';
/** The legs a rule needs before the board judges it (fewer is EARLY). */
export const RULE_MIN_LEGS = 10;
/** The cards the saved list keeps card by card, the board's strip. */
export const RULE_BOARD_CARDS = 6;
export const RULE_STATUS_LABEL = { wait: 'WAITING', early: 'EARLY', on: 'ON TRACK', behind: 'BEHIND', fail: 'FAILING', off: 'SWITCHED OFF' };
/** The Rule Scoreboard's verdict on a rule's live record, by its rounded hit rate: ON
 *  TRACK at `keepAt` or better, FAILING at `floor` or less (a price rule only below
 *  it), BEHIND between; EARLY under RULE_MIN_LEGS legs, WAITING with none. A rule the
 *  switch turned off is SWITCHED OFF whatever its record. */
export function ruleStatus(h, n, keepAt, floor, off, price = false) {
    if (off)
        return 'off';
    if (n <= 0)
        return 'wait';
    if (n < RULE_MIN_LEGS)
        return 'early';
    const p = Math.round((h / n) * 100);
    if (p >= keepAt)
        return 'on';
    return p > floor || (price && p >= floor) ? 'behind' : 'fail';
}
/** Its legs card by card, oldest first, its last `max` cards (the board's strip). */
export function ruleCardRecs(legs, max = RULE_BOARD_CARDS) {
    const m = new Map();
    for (const l of legs) {
        let c = m.get(l.ek);
        if (!c) {
            c = { key: l.ek, date: l.date, h: 0, n: 0 };
            m.set(l.ek, c);
        }
        c.n++;
        if (l.hit)
            c.h++;
    }
    return [...m.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-max);
}
const recOk = (x) => {
    const r = x;
    return !!r && typeof r === 'object' && Number.isInteger(r.h) && Number.isInteger(r.n) && r.h >= 0 && r.h <= r.n;
};
function baseOk(b, n) {
    const x = b;
    return !!x && typeof x === 'object' && Number.isFinite(x.rate) && x.rate >= 0 && x.rate <= 1 && Number.isFinite(x.edge)
        && Number(x.lines) > 0 && Number(x.legs) > 0 && x.legs <= n;
}
function swOk(s) {
    const x = s;
    return !!x && typeof x.on === 'boolean' && recOk(x) && Number.isInteger(x.cards) && (x.changedAt === null || typeof x.changedAt === 'string');
}
/** The saved list, or null when there isn't one. An entry that doesn't read drops out;
 *  a base or switch that doesn't read drops out of its entry, which stays. */
export function ruleBoardStore(raw) {
    const s = raw;
    if (!s || typeof s !== 'object' || s.v !== 1 || !Array.isArray(s.list))
        return null;
    const list = s.list.filter((e) => !!e && typeof e.id === 'string' && typeof e.title === 'string' && Number.isFinite(e.version)
        && typeof e.stat === 'string' && (e.side === 'over' || e.side === 'under') && e.status in RULE_STATUS_LABEL && Number.isFinite(e.promise)
        && recOk(e) && Number.isInteger(e.cards) && Array.isArray(e.recent) && e.recent.every(c => recOk(c) && c.n > 0 && typeof c.key === 'string' && typeof c.date === 'string'))
        .map(e => {
        let out = e;
        if (out.base !== undefined && !baseOk(out.base, out.n)) {
            const { base: _b, ...rest } = out;
            out = rest;
        }
        if (out.sw !== undefined && !swOk(out.sw)) {
            const { sw: _s, ...rest } = out;
            out = rest;
        }
        return out;
    });
    return { v: 1, at: Number(s.at) || 0, settled: Number(s.settled) || 0, list };
}
/** True when two lists hold the same records, whatever order each object's keys come
 *  in: the laptop's storage hands objects back with their keys sorted, so comparing the
 *  saved list's JSON with a new one's would always differ. */
export function ruleBoardSame(a, b) {
    const canon = (x) => Array.isArray(x) ? x.map(canon)
        : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
    return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}
/** Why a rule needs a look in the grading: FAILING, switched off, or worse than its
 *  same-side base. Empty when it doesn't. */
export function ruleFlags(e) {
    const out = [];
    if (e.status === 'fail')
        out.push('FAILING');
    if (e.status === 'off')
        out.push('switched off');
    if (e.base && e.base.edge < 0)
        out.push('worse than its same-side base');
    return out;
}
const pts = (v) => `${v} point${v === 1 ? '' : 's'}`;
const pct = (h, n) => Math.round((h / n) * 100);
const md = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(5, 10) : d || '—');
/** One line per flip rule for the card recap, `cardKey` the recap's card. */
export function ruleBoardLine(e, cardKey) {
    const stat = chalStatLabel(e.stat);
    const parts = [];
    if (!e.n)
        parts.push(`no settled leg on its side yet, promised ${e.promise}%`);
    else {
        parts.push(`the ${e.side} hit ${e.h} of ${e.n} (${pct(e.h, e.n)}%) on ${e.cards} card${e.cards === 1 ? '' : 's'} since it shipped, promised ${e.promise}%`);
        const here = e.recent.find(c => c.key === cardKey);
        parts.push(here ? `this card ${here.h}/${here.n}` : 'no legs on this card');
        if (e.recent.length > 1 || (e.recent.length === 1 && !here))
            parts.push(`by card ${e.recent.map(c => `${md(c.date)} ${c.h}/${c.n}`).join(', ')}`);
    }
    if (e.sw) {
        const w = e.sw.n ? `${e.sw.h}/${e.sw.n} (${pct(e.sw.h, e.sw.n)}%) on its last ${e.sw.cards === 1 ? 'card' : `${e.sw.cards} cards`}` : 'no legs yet';
        parts.push(e.sw.on
            ? `switch on: ${w}, ${e.sw.n < RULE_SWITCH_MIN_LEGS ? `judged at ${RULE_SWITCH_MIN_LEGS} legs` : 'off at 50% or less'}`
            : `switch off${e.sw.changedAt ? ` since ${md(e.sw.changedAt)}` : ''}: ${w}, back on at ${RULE_SWITCH_ON_AT}%+`);
    }
    if (e.base) {
        const did = e.base.edge > 0 ? `it did ${pts(e.base.edge)} better` : e.base.edge < 0 ? `it did ${pts(-e.base.edge)} worse` : 'it was level with it';
        const on = e.base.legs < e.n ? ` on the ${e.base.legs} of its ${e.n} legs with a posted line` : '';
        parts.push(`same side: taking the ${e.side} on every posted ${stat} line on its cards hit ${Math.round(e.base.rate * 100)}% (${e.base.lines} line${e.base.lines === 1 ? '' : 's'}), so${on} ${did}`);
    }
    const flags = ruleFlags(e);
    return `${flags.length ? '⚠ ' : ''}v${e.version} ${e.title} (\`${e.id}\`): ${RULE_STATUS_LABEL[e.status]} · ${parts.join(' · ')}${flags.length ? ` · needs a look: ${flags.join(', ')}` : ''}`;
}
/** The chip a pick a rule flipped wears beside the rule's reason. */
export function ruleChip(e) {
    const flags = ruleFlags(e);
    const warn = flags.length > 0;
    const label = RULE_STATUS_LABEL[e.status];
    // No-break spaces keep the status with its dot and the ⚠ with the rule when a narrow cell wraps it.
    const text = `${warn ? '⚠\u00a0' : ''}v${e.version} ${e.n ? `live ${e.h}/${e.n} ` : ''}·\u00a0${label}`;
    const tip = [`v${e.version} ${e.title}: ${label} on the Rule Scoreboard.`];
    tip.push(e.n
        ? `Since it shipped the ${e.side} hit ${e.h} of ${e.n} (${pct(e.h, e.n)}%) on ${e.cards} card${e.cards === 1 ? '' : 's'}; it promised ${e.promise}%.`
        : `No settled leg on its side yet; it promised ${e.promise}%.`);
    if (e.base) {
        const did = e.base.edge > 0 ? `did ${pts(e.base.edge)} better` : e.base.edge < 0 ? `did ${pts(-e.base.edge)} worse` : 'was level with it';
        tip.push(`Taking the ${e.side} on every posted ${chalStatLabel(e.stat)} line on its cards hit ${Math.round(e.base.rate * 100)}%, so it ${did}.`);
    }
    if (e.sw) {
        tip.push(e.sw.on
            ? e.sw.n < RULE_SWITCH_MIN_LEGS ? `The switch judges it at ${RULE_SWITCH_MIN_LEGS} legs.` : 'The switch turns it off at 50% or less.'
            : `Switched off${e.sw.changedAt ? ` since ${md(e.sw.changedAt)}` : ''}; it comes back on at ${RULE_SWITCH_ON_AT}%+.`);
    }
    if (warn)
        tip.push(`Needs a look: ${flags.join(', ')}.`);
    tip.push('Display only: the pick keeps its side.');
    return { text, tip: tip.join(' '), tone: e.status, warn };
}
/** Display-only: a ranked leg must still match the source lean and saved rule. */
export function parlayRuleChip(leg, leanSide, entry) {
    return !leg.offBoard && leanSide === leg.direction && entry?.side === leg.direction && entry.stat === leg.stat
        ? ruleChip(entry) : null;
}
// ── A RULE'S PICKS ON THE BOARD ─────────────────────────────────────────────
// The Rule Scoreboard grades every lean a rule flipped, but his bets come from the Best
// Picks board, so each rule's card also says how the board picks it made did, beside the
// rest of the board on the same cards (Archive › Rule Scoreboard › ON THE BOARD). A board
// pick is a rule's when that fighter and stat's newest pre-card read carries the rule and
// sits on the side the board showed, the same test the morning-after recap marks its
// board rows with, so the counts match the brain's season table. Display only.
/** The stats the flip rules flip, as the Rule Scoreboard reads them. */
export const RULE_FLIP_STATS = new Set(['fp', 'ss', 'td', 'ss_r1']);
/** Which flip rule made each pick it could have made on one card, keyed
 *  `fighter|stat|side`: one read per fighter and stat, from the newest snapshot that has
 *  it (the card's pre-card lean snapshots), and only while that read carries the rule. */
export function ruleMadeKeys(cardSnaps) {
    const snaps = cardSnaps.filter(s => s && typeof s === 'object')
        .slice().sort((a, b) => String(b.capturedAt || '').localeCompare(String(a.capturedAt || '')));
    const out = new Map();
    const read = new Set();
    for (const s of snaps)
        for (const p of s.picks || []) {
            const who = fnNormName(String(p?.fighter ?? ''));
            if (!who)
                continue;
            for (const [stat, l] of Object.entries(p?.leans || {})) {
                if (!RULE_FLIP_STATS.has(stat) || read.has(`${who}|${stat}`))
                    continue;
                read.add(`${who}|${stat}`);
                if (!l || (l.lean !== 'over' && l.lean !== 'under') || !Number.isFinite(Number(l.line)))
                    continue;
                if (typeof l.rule === 'string' && l.rule)
                    out.set(`${who}|${stat}|${l.lean}`, l.rule);
            }
        }
    return out;
}
/** Each flip rule's picks on the Best Picks board over every card: on each card's last
 *  saved board (the newest `date`; pass the saves from before each card), the picks a rule
 *  made (ruleMadeKeys on that card's lean snapshots), graded at the board's line, and the
 *  board's other picks on the cards where it made one. */
export function ruleBoardPicks(boardSnaps, leanSnaps, keyOf, grade) {
    const list = (x) => (Array.isArray(x) ? x.filter(s => s && typeof s === 'object') : []);
    const boards = new Map();
    for (const s of list(boardSnaps)) {
        const ek = keyOf(String(s.event || ''));
        if (!ek || !Array.isArray(s.picks))
            continue;
        const cur = boards.get(ek);
        if (!cur || String(s.date || '').localeCompare(String(cur.date || '')) > 0)
            boards.set(ek, s);
    }
    const leans = new Map();
    for (const s of list(leanSnaps)) {
        const ek = keyOf(String(s.event || ''));
        if (ek)
            (leans.get(ek) ?? leans.set(ek, []).get(ek)).push(s);
    }
    const out = new Map();
    for (const [ek, b] of boards) {
        const made = ruleMadeKeys(leans.get(ek) ?? []);
        if (!made.size)
            continue;
        const graded = [];
        for (const p of b.picks) {
            if (!p || (p.lean !== 'over' && p.lean !== 'under'))
                continue;
            const stat = String(p.source || 'fp');
            const line = p.line == null || p.line === '' ? NaN : Number(p.line);
            const hit = grade(ek, String(p.fighter || ''), stat, String(p.platform || '').toLowerCase(), p.lean, line);
            if (hit == null)
                continue;
            graded.push({ rule: made.get(`${fnNormName(String(p.fighter || ''))}|${stat}|${p.lean}`) ?? null, hit });
        }
        const rest = graded.filter(g => !g.rule);
        const restH = rest.filter(g => g.hit).length;
        for (const id of new Set(graded.map(g => g.rule).filter((r) => !!r))) {
            const mine = graded.filter(g => g.rule === id);
            const e = out.get(id) ?? { h: 0, n: 0, cards: 0, rest: { h: 0, n: 0 } };
            e.h += mine.filter(g => g.hit).length;
            e.n += mine.length;
            e.cards++;
            e.rest.h += restH;
            e.rest.n += rest.length;
            out.set(id, e);
        }
    }
    return out;
}
//# sourceMappingURL=rule-board.js.map