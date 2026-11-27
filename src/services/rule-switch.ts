/**
 * GLOW-UP 552f · RULE SWITCH — the window and the decision behind each flip rule's
 * switch (rule_switch_v1). Pure, so dev/test-rule-switch.mjs can check it.
 *
 * MODEL v69 judged a rule on its last 10 graded cards once they held 20 legs. A rule
 * that fires less than twice a card never gets 20 legs inside 10 cards, so it could
 * never switch off. MODEL v99 counts further back, card by card, until the window
 * holds 20 legs (at most every card the rule has fired on since it shipped).
 */

/** The fewest cards the switch looks at. */
export const RULE_SWITCH_CARDS = 10;
/** The fewest legs it needs before it judges a rule. */
export const RULE_SWITCH_MIN_LEGS = 20;
/** A rule that switched off comes back on at this hit rate (%) or better. */
export const RULE_SWITCH_ON_AT = 55;

/** One graded leg on the rule's side: its card key, the card's date, and whether it hit. */
export interface RuleSwitchLeg { ek: string; date: string; hit: boolean }
export interface RuleSwitchRecord { h: number; n: number; cards: number }
export interface RuleSwitchRow extends RuleSwitchRecord { on: boolean; changedAt: string | null }

/** The cards the switch judges a rule on: its last RULE_SWITCH_CARDS cards with a graded
 *  leg, then further back, one card at a time, while they hold fewer than
 *  RULE_SWITCH_MIN_LEGS legs. Cards the rule never fired on don't count. */
export function ruleWindow(legs: readonly RuleSwitchLeg[]): RuleSwitchRecord {
  const byCard = new Map<string, { date: string; h: number; n: number }>();
  for (const l of legs) {
    let c = byCard.get(l.ek);
    if (!c) { c = { date: l.date, h: 0, n: 0 }; byCard.set(l.ek, c); }
    c.n++; if (l.hit) c.h++;
  }
  const all = [...byCard.values()].sort((a, b) => a.date.localeCompare(b.date));
  let h = 0, n = 0, cards = 0;
  for (let i = all.length - 1; i >= 0; i--) {
    if (cards >= RULE_SWITCH_CARDS && n >= RULE_SWITCH_MIN_LEGS) break;
    h += all[i].h; n += all[i].n; cards++;
  }
  return { h, n, cards };
}

/** Off at 50% or less once the window holds RULE_SWITCH_MIN_LEGS legs; back on at
 *  RULE_SWITCH_ON_AT% or better. In between, the rule keeps the state it had. */
export function decideRuleSwitch(prev: RuleSwitchRow | undefined, rec: RuleSwitchRecord, nowIso: string): RuleSwitchRow {
  const was = prev?.on !== false;
  let on = was;
  if (rec.n >= RULE_SWITCH_MIN_LEGS) {
    const p = rec.h / rec.n * 100;
    if (was && p <= 50) on = false;
    else if (!was && p >= RULE_SWITCH_ON_AT) on = true;
  }
  return { on, changedAt: on === was ? (prev?.changedAt ?? null) : nowIso, ...rec };
}

/** How far a rule is from its first verdict: the legs still to go and, at the pace it
 *  has fired since it shipped (legs over the cards graded since then), about how many
 *  more cards that takes. `cards` is null when it hasn't fired yet. */
export function ruleSwitchToGo(legs: number, cardsSinceShipped: number): { legs: number; cards: number | null } {
  const togo = Math.max(0, RULE_SWITCH_MIN_LEGS - legs);
  if (!togo) return { legs: 0, cards: 0 };
  if (legs <= 0 || cardsSinceShipped <= 0) return { legs: togo, cards: null };
  return { legs: togo, cards: Math.ceil(togo / (legs / cardsSinceShipped)) };
}
