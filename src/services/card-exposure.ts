// GLOW-UP 562 — card exposure map.
// The ledgers already say how much money rides on each FIGHTER (374 L2) and
// which slips hold each other's legs (305). Neither says what each fight has to
// DO for the money to come back: a Pick6 SS over, a DK fight-time over and a
// FanDuel decision bet are three different legs and one outcome, the fight going
// long. This reads every open straight bet and slip on a card, turns each leg
// into the outcome it needs (goes long / ends early, which fighter wins) and
// sums the stake on each side per fight, counting a wager once per fight side.
//
// Two flags come out of the same pass:
//   FIGHTS ITSELF  one slip needs the same fight to go long AND end early, or
//                  both fighters to win, so at least one leg is very likely dead.
//   SAME BET       two or more open wagers need exactly the same set of fight
//                  outcomes (two or more of them), whatever the legs are called.
//
// Pure: no storage, no DOM. The Archive renders it above My Placed Ledger.

export type ExpAxis = 'length' | 'winner';

/** One outcome a leg needs. `side` is 'long' | 'short' on the length axis and the
 *  winning fighter's lowercased name on the winner axis. */
export interface ExpNeed { fight: string; axis: ExpAxis; side: string; }

export interface ExpLegIn {
  fighter: string;
  opponent: string | null;
  /** 'OVER' | 'UNDER' (YES / NO on outcome bets). */
  dir: string;
  /** Placed source key: fp, ss, ss_r1, td, ft, ctrl, kd, ko, or an outcome kind (ml, itd, rnd, …). */
  stat: string;
  pick?: string | null;
  label?: string;
}

export interface ExpWagerIn {
  id: string;
  kind: 'straight' | 'slip';
  book: string;
  stake: number | null;
  legs: ExpLegIn[];
}

export interface ExpSide { dollars: number; unpriced: number; wagers: string[]; legs: string[]; }

export interface ExpFight {
  key: string;
  a: string;            // lowercased fighter names, sorted
  b: string;
  long: ExpSide;
  short: ExpSide;
  winA: ExpSide;
  winB: ExpSide;
  /** Stake of every open wager touching this fight, once each. */
  dollars: number;
  wagers: number;
}

export interface ExpReport {
  fights: ExpFight[];
  /** Open stake on the card, once per wager. */
  dollars: number;
  wagers: number;
  /** Wagers with no stake recorded: counted, never priced. */
  unpriced: number;
  selfHedged: Array<{ id: string; fight: string; axis: ExpAxis }>;
  sameBet: Array<{ ids: string[]; needs: ExpNeed[] }>;
  /** The single fight side the most open money needs. */
  top: { fight: string; axis: ExpAxis; side: string; dollars: number; share: number } | null;
}

const norm = (s: string | null | undefined): string => String(s || '').trim().toLowerCase();
export const fightKeyOf = (a: string | null | undefined, b: string | null | undefined): string =>
  [norm(a), norm(b)].sort().join('|');

const ROUND_PICK = /^[1-5](,[1-5])*$/;

/**
 * The outcomes one leg needs. A count prop over needs time on the clock, so SS,
 * TD and control overs read as LONG and their unders as SHORT; R1 SS and KD say
 * nothing about length. FP over leans on the fighter having a good night, which
 * mostly means winning, so it reads as that fighter; FP under as the opponent.
 * Outcome bets name the winner, and their round set or method says the length.
 * Anything the leg doesn't clearly need is left out rather than guessed.
 */
export function legNeeds(leg: ExpLegIn): ExpNeed[] {
  const me = norm(leg.fighter);
  const opp = norm(leg.opponent);
  if (!me || !opp) return [];
  const fight = fightKeyOf(me, opp);
  const over = String(leg.dir).toUpperCase() === 'OVER';
  const out: ExpNeed[] = [];
  const len = (side: 'long' | 'short') => out.push({ fight, axis: 'length', side });
  const win = (who: string) => out.push({ fight, axis: 'winner', side: who });
  const pick = String(leg.pick || '');
  switch (leg.stat) {
    case 'ft': case 'ss': case 'td': case 'ctrl':
      len(over ? 'long' : 'short'); break;
    case 'fp':
      win(over ? me : opp); break;
    case 'ko':
      if (over) { len('short'); win(me); } break;
    case 'ml':
      win(over ? me : opp); break;
    case 'itd': case 'g60':
      if (over) { len('short'); win(me); } else if (leg.stat === 'itd') len('long'); break;
    case 'mdc': {
      // 1099: method double chance. Only a length bet when both sides agree on it.
      const m = /^(ko|sub|dec):(ko|sub|dec)$/i.exec(pick);
      if (over && m && m[1] === 'dec' && m[2] === 'dec') len('long');
      else if (over && m && m[1] !== 'dec' && m[2] !== 'dec') len('short');
      break;
    }
    case 'mdbl':
      // 1105: he wins by one of two methods; KO or SUB also needs a finish.
      if (over) { win(me); if (pick === 'ko:sub') len('short'); } break;
    case 'kornd': case 'subrnd':
      if (over) { len('short'); win(me); } break;
    case 'udec': case 'sdec':
      if (over) { len('long'); win(me); } break;
    case 'fudec': case 'fsdec':
      if (over) len('long'); break;
    case 'gtd':
      len(over ? 'long' : 'short'); break;
    case 'fg60': case 'frnd': case 'frndm':
      if (over) len('short'); break;
    case 'fsr':
      // 801: a NO needs a finish before that round; a YES says little about the end.
      if (!over) len('short'); break;
    case 'rnd': case 'altrnd':
      if (!over) break;
      win(me);
      if (pick === 'D') len('long');
      else if (ROUND_PICK.test(pick)) len('short');
      break;
    case 'wrnd':
      // 751: win + total rounds. An under needs a finish; an over says little about length.
      if (!over) break;
      win(me);
      if (/^u/i.test(pick)) len('short');
      break;
    case 'rsprd':
      if (over) win(me); break;
    default: break;
  }
  return out;
}

const blank = (): ExpSide => ({ dollars: 0, unpriced: 0, wagers: [], legs: [] });
const needKey = (n: ExpNeed): string => `${n.fight}#${n.axis}#${n.side}`;

export function buildExposure(wagers: ExpWagerIn[]): ExpReport {
  const fights = new Map<string, ExpFight>();
  const fightOf = (key: string): ExpFight => {
    let f = fights.get(key);
    if (!f) {
      const [a, b] = key.split('|');
      f = { key, a: a || '', b: b || '', long: blank(), short: blank(), winA: blank(), winB: blank(), dollars: 0, wagers: 0 };
      fights.set(key, f);
    }
    return f;
  };
  const selfHedged: ExpReport['selfHedged'] = [];
  const needSets = new Map<string, { ids: string[]; needs: ExpNeed[] }>();
  let dollars = 0, unpriced = 0;
  for (const w of wagers) {
    const priced = w.stake != null && Number.isFinite(w.stake) && w.stake > 0;
    if (priced) dollars += w.stake as number; else unpriced++;
    const needs = new Map<string, { need: ExpNeed; legs: string[] }>();
    const touched = new Set<string>();
    for (const l of w.legs) {
      const me = norm(l.fighter), opp = norm(l.opponent);
      if (me && opp) touched.add(fightKeyOf(me, opp));
      for (const n of legNeeds(l)) {
        const k = needKey(n);
        const cur = needs.get(k) || { need: n, legs: [] };
        cur.legs.push(l.label || `${l.fighter} ${l.stat} ${l.dir}`);
        needs.set(k, cur);
      }
    }
    for (const fk of touched) {
      const f = fightOf(fk);
      f.wagers++;
      if (priced) f.dollars += w.stake as number;
    }
    const sides = new Map<string, Set<string>>();
    for (const { need, legs } of needs.values()) {
      const f = fightOf(need.fight);
      const side = need.axis === 'length'
        ? (need.side === 'long' ? f.long : f.short)
        : (need.side === f.a ? f.winA : f.winB);
      side.wagers.push(w.id);
      side.legs.push(...legs);
      if (priced) side.dollars += w.stake as number; else side.unpriced++;
      const ax = `${need.fight}#${need.axis}`;
      const s = sides.get(ax) || new Set<string>();
      s.add(need.side);
      sides.set(ax, s);
    }
    for (const [ax, s] of sides) {
      if (s.size < 2) continue;
      const [fight, axis] = ax.split('#');
      selfHedged.push({ id: w.id, fight: fight!, axis: axis as ExpAxis });
    }
    if (needs.size >= 2) {
      const sig = [...needs.keys()].sort().join('&');
      const cur = needSets.get(sig) || { ids: [], needs: [...needs.values()].map(x => x.need) };
      cur.ids.push(w.id);
      needSets.set(sig, cur);
    }
  }
  const list = [...fights.values()].sort((x, y) => (y.dollars - x.dollars) || (y.wagers - x.wagers) || x.key.localeCompare(y.key));
  let top: ExpReport['top'] = null;
  for (const f of list) {
    const opts: Array<[ExpAxis, string, ExpSide]> = [['length', 'long', f.long], ['length', 'short', f.short], ['winner', f.a, f.winA], ['winner', f.b, f.winB]];
    for (const [axis, side, s] of opts) {
      if (s.dollars > 0 && (!top || s.dollars > top.dollars)) top = { fight: f.key, axis, side, dollars: s.dollars, share: dollars ? s.dollars / dollars : 0 };
    }
  }
  return {
    fights: list,
    dollars,
    wagers: wagers.length,
    unpriced,
    selfHedged,
    sameBet: [...needSets.values()].filter(g => g.ids.length >= 2),
    top,
  };
}
