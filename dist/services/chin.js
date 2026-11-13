// 679 — Knockout-loss chance from Damage Debt (audit A5 / X2 / N2).
//
// Damage Debt is what a fighter has absorbed lately: knockdowns, KO/TKO losses and
// head strikes over the last 3 years, each fight weighted by how recent it is (half
// weight at 18 months). It only turns into risk against someone who can finish, so the
// chance he is knocked out here reads it beside the opponent's power: his KO wins and
// knockdowns landed over the last 5 years, shrunk toward the league.
//
// The weights are a logistic fit on every UFC fight from 2015 to Apr 17 2026 (10,968
// fighter-fights, UFCStats public copy) and were never refit on what came after. On
// the 672 fighter-fights since (Apr 18 to Oct 31) it ranks the KO losers better than
// the FT lean's chin inputs do (KO-loss share of losses × opponent finish rate):
// AUC 0.66 against 0.57, log loss 0.509 against 0.532 (a flat 22% gives 0.537). Head
// strikes add almost nothing once knockdowns and KO losses are in.
//
// The fight's chance of a KO is 1 − (1 − his)(1 − the opponent's). On the archive's FT
// lines of 10 minutes or more (178 fights, 27 cards, the first book line, UD then PP,
// Betr, Pick6, DK), the cuts set from the training years (its thirds were 0.25 and
// 0.32) split them like this:
//   under 0.25   FT over  49 of 73 (67%), against 52% for every FT over;
//                older half 25/34 (base 60%), newer half 24/39 (base 45%)
//   0.32 or more FT under 26 of 41 (63%), against 48% for every FT under;
//                older half 14/23 (base 40%), newer half 12/18 (base 55%)
// Under 10 minutes it says nothing (64% under either way), and on Pick6's KO props it
// ranks no better than the chin inputs already in the FT lean, so it stays off those.
// Pure, so it can be checked without Chrome.
import { factDate } from './fighter-facts.js';
const DAY = 86400000;
const HALF_LIFE_DAYS = 548;
const DEBT_DAYS = 1095;
const POWER_DAYS = 1826;
/** Fight KO chance below this: the FT over. */
export const CHIN_LOW_CUT = 0.25;
/** Fight KO chance at or above this: the FT under. */
export const CHIN_HIGH_CUT = 0.32;
/** FT lines shorter than this carry no signal. */
export const CHIN_MIN_FT_LINE = 10;
const n0 = (v) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : 0; };
const isKo = (m) => /\b(KO|TKO)/i.test(String(m || ''));
// Contender Series bouts sit on his UFCStats page but not in the fit's data (UFC events only).
const DWCS = /^DWCS\b|contender series/i;
/** His decided UFC fights (wins and losses) before `at`, newest first, with their age in days. */
function prior(history, at) {
    if (!Array.isArray(history) || !Number.isFinite(at))
        return [];
    const out = [];
    for (const h of history) {
        const r = String(h?.result || '').toLowerCase();
        if ((r !== 'win' && r !== 'loss') || DWCS.test(String(h?.event || '')))
            continue;
        const t = factDate(h?.date);
        if (!Number.isFinite(t) || !(t < at - DAY / 2))
            continue;
        out.push({ h, days: (at - t) / DAY });
    }
    return out.sort((a, b) => a.days - b.days);
}
export function damageDebt(history, at) {
    let head = 0, kd = 0, koLoss = 0, fights = 0;
    for (const { h, days } of prior(history, at)) {
        if (days > DEBT_DAYS)
            break;
        const w = 0.5 ** (days / HALF_LIFE_DAYS);
        const o = h.oppStats || {};
        head += w * Math.max(0, n0(o.sigStr) - n0(o.sigStrBody) - n0(o.sigStrLeg));
        kd += w * n0(o.kd);
        if (String(h.result).toLowerCase() === 'loss' && isKo(h.method))
            koLoss += w;
        fights++;
    }
    return { head: head / 100, kd, koLoss, fights };
}
export function finishPower(history, at) {
    let n = 0, ko = 0, kd = 0, mins = 0;
    for (const { h, days } of prior(history, at)) {
        if (days > POWER_DAYS)
            break;
        n++;
        if (String(h.result).toLowerCase() === 'win' && isKo(h.method))
            ko++;
        kd += n0(h.kd);
        mins += n0(h.timeSecs) / 60;
    }
    return { koRate: (ko + 0.75) / (n + 3), kd15: (kd + 0.3) / (mins / 15 + 1) };
}
/** The chance he is knocked out (KO/TKO) by this opponent. */
export function koLossChance(me, opp) {
    const z = -2.32256
        + 0.00571 * me.head
        + 0.31645 * me.kd
        + 0.59781 * me.koLoss
        - 0.23168 * Math.log1p(me.fights)
        + 2.76671 * opp.koRate
        + 0.25418 * opp.kd15
        - 0.65202 * me.kd * opp.koRate
        - 0.04019 * me.head * opp.kd15;
    return 1 / (1 + Math.exp(-z));
}
/** The chance this fight ends by KO/TKO either way, from both histories as of `at`.
 *  Null unless both histories are there (an empty one is a UFC debut, which counts). */
export function fightKoChance(aHistory, bHistory, at) {
    if (!Array.isArray(aHistory) || !Array.isArray(bHistory) || !Number.isFinite(at))
        return null;
    const a = koLossChance(damageDebt(aHistory, at), finishPower(bHistory, at));
    const b = koLossChance(damageDebt(bHistory, at), finishPower(aHistory, at));
    const r = (v) => Math.round(v * 1000) / 1000;
    return { fight: r(1 - (1 - a) * (1 - b)), a: r(a), b: r(b) };
}
//# sourceMappingURL=chin.js.map