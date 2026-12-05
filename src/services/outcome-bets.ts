// GLOW-UP 557b — outcome bets for ＋ Add bet.
// Sportsbook markets that pay on how the fight ends rather than on a count:
// moneyline, inside the distance, decision type, round betting (exact and the
// "Round 1 or 2" / "Round 3 or by Decision" alt markets), KO/TKO or submission
// in a round set (FanDuel's round combos and method & round combos), Gone in
// 60 Seconds, and the fight-level "won by split or majority / unanimous
// decision" and "will the fight go the distance" (557h). Settle writes three result rows per fighter for these (WIN, MTH,
// RND, beside the FightTime row it already writes) and every grader (the two
// ledgers and the fight night tracker) calls gradeOutcome, so they agree.
// A round point spread grades itself when the fighter wins inside that round
// (settled as won or lost whatever the spread) and from RSD<round> rows, the
// fighter's judges' total for the round minus the opponent's, once a
// scorecard reader writes them (557e). A round that never starts is void at the
// book: the leg comes back `void` (587), a slip drops it and pays on the rest. 'hand', anything else in the book's own words,
// is graded by hand from the Parlay or Placed Ledger; so is any outcome leg
// settle leaves pending.

/** MTH row codes. 0 is never written; a method that didn't read writes no row. */
export const MTH = { KO: 1, SUB: 2, UDEC: 3, SDEC: 4, MDEC: 5, DQ: 6, NC: 7, DEC: 8 } as const;

/** UFCStats method text → MTH code; NaN when it didn't read. */
export function methodCode(method: string): number {
  const m = String(method || '').trim();
  if (!m) return NaN;
  if (/KO|TKO/i.test(m)) return MTH.KO;
  if (/SUB/i.test(m)) return MTH.SUB;
  if (/U-?DEC|unanimous/i.test(m)) return MTH.UDEC;
  if (/S-?DEC|split/i.test(m)) return MTH.SDEC;
  if (/M-?DEC|majority/i.test(m)) return MTH.MDEC;
  if (/DEC/i.test(m)) return MTH.DEC;
  if (/DQ|disqualif/i.test(m)) return MTH.DQ;
  return MTH.NC;
}
const isDec = (c: number): boolean => c === MTH.UDEC || c === MTH.SDEC || c === MTH.MDEC || c === MTH.DEC;
const isFinish = (c: number): boolean => c === MTH.KO || c === MTH.SUB || c === MTH.DQ;

export interface OutcomeKind {
  key: string;
  /** Short name in the stat list and on ledger rows. */
  label: string;
  /** What a YES needs, said under the leg ("wins by KO/TKO in R1 or R2"). */
  says: (pick: string) => string;
  /** Round sets to choose from: value like "1,2" or "3,D", shown label. */
  picks?: Array<[value: string, label: string]>;
  /** Either fighter: the bet is on the fight, not on the named fighter. */
  fight?: boolean;
  /** Graded by hand: settle has nothing to grade it from. */
  hand?: boolean;
  /** Takes a points line beside the round (a round point spread). */
  spread?: boolean;
  /** The direction is over/under the selected point, not yes/no. */
  overUnder?: boolean;
  /** 751: the pick list's prompt and what a missing pick is called ("total rounds"). */
  pickHint?: string;
}

const ROUND_ONE: Array<[string, string]> = [['1', 'R1'], ['2', 'R2'], ['3', 'R3'], ['4', 'R4'], ['5', 'R5']];
const ROUND_SETS: Array<[string, string]> = [
  ...ROUND_ONE, ['1,2', 'R1 or R2'], ['2,3', 'R2 or R3'], ['1,2,3', 'R1-R3'], ['3,4', 'R3 or R4'], ['4,5', 'R4 or R5'],
  // 860: the rest of FanDuel's KO/TKO and Submission Round Combos (5 rounds).
  ['2,3,4', 'R2,3,4'], ['3,4,5', 'R3,4,5'],
];
// 751: "To Win Fight and Total Rounds" (Fanatics' "Winner + Total Rounds"): the
// fighter wins AND the fight's length is under / over a Total Rounds point. X.5
// rounds is X full rounds and half the next, so 0.5 is 2:30 of R1, 1.5 is 2:30 of
// R2 (7:30 in), and so on; a decision counts as the full scheduled length.
const TOTAL_ROUNDS_LINES = [0.5, 1.5, 2.5, 3.5, 4.5];
const TOTAL_ROUNDS: Array<[string, string]> = TOTAL_ROUNDS_LINES.map(n => [String(n), String(n)]);
export const totalRoundsPicks = (scheduledRounds?: number): ReadonlyArray<readonly [string, string]> =>
  scheduledRounds === 3 ? TOTAL_ROUNDS.slice(0, 3) : TOTAL_ROUNDS;
const WIN_ROUNDS: Array<[string, string]> = TOTAL_ROUNDS_LINES.flatMap(n => [[`u${n}`, `Under ${n}`], [`o${n}`, `Over ${n}`]] as Array<[string, string]>);
/** A WIN + ROUNDS pick ("u0.5", "o2.5") as its side and Total Rounds point. */
export function winRoundsPick(pick: string | null | undefined): { under: boolean; line: number; mins: number; mark: string } | null {
  const m = /^([uo])(\d+(?:\.5))$/i.exec(String(pick || '').trim());
  if (!m) return null;
  const line = Number(m[2]);
  if (!(line > 0)) return null;
  return { under: m[1].toLowerCase() === 'u', line, mins: line * 5, mark: `2:30 of R${Math.floor(line) + 1}` };
}
const winRoundsSays = (p: string): string => {
  const w = winRoundsPick(p);
  if (!w) return 'wins, and the fight is under / over a Total Rounds point';
  return w.under ? `wins, and the fight ends before ${w.mark} (under ${w.line} rounds)` : `wins, and the fight reaches ${w.mark} (over ${w.line} rounds; a decision counts)`;
};
// 771: Fanatics' "Winning Round of Either Fighter" and "Winning Round and Method"
// (either fighter): the fight ends inside the distance in that round, whoever
// wins; the method pick also needs KO/TKO/DQ or submission. A pick is "1:ko".
const FIGHT_ROUND_METHOD: Array<[string, string]> = [1, 2, 3, 4, 5].flatMap(r => [[`${r}:ko`, `R${r} KO/TKO/DQ`], [`${r}:sub`, `R${r} SUB`]] as Array<[string, string]>);
/** A FIGHT RND + METHOD pick ("1:ko") as its round and method. */
export function fightRoundMethodPick(pick: string | null | undefined): { round: number; how: 'ko' | 'sub' } | null {
  const m = /^([1-5]):(ko|sub)$/i.exec(String(pick || '').trim());
  return m ? { round: Number(m[1]), how: m[2].toLowerCase() as 'ko' | 'sub' } : null;
}
// 1099: DK's "Alternate Method of Victory Double Chance": the named fighter wins by
// one method OR his opponent wins by another (both can be the same method). Either
// side hitting wins; a draw or no winner loses. A pick is "dec:ko" (his method, then
// the opponent's); DQ counts with KO/TKO, as DK words it.
const MDC_METHODS: Array<[string, string, string]> = [['ko', 'KO', 'KO/TKO/DQ'], ['sub', 'SUB', 'submission'], ['dec', 'DEC', 'decision']];
const METHOD_DOUBLE: Array<[string, string]> = MDC_METHODS.flatMap(([a, al]) => MDC_METHODS.map(([b, bl]) => [`${a}:${b}`, `${al} or opp ${bl}`] as [string, string]));
/** A METHOD DBL CHANCE pick ("dec:ko") as the named fighter's method and the opponent's. */
export function methodDoublePick(pick: string | null | undefined): { mine: 'ko' | 'sub' | 'dec'; theirs: 'ko' | 'sub' | 'dec' } | null {
  const m = /^(ko|sub|dec):(ko|sub|dec)$/i.exec(String(pick || '').trim());
  return m ? { mine: m[1].toLowerCase() as 'ko' | 'sub' | 'dec', theirs: m[2].toLowerCase() as 'ko' | 'sub' | 'dec' } : null;
}
const mdcWords = (h: string): string => (MDC_METHODS.find(x => x[0] === h) || ['', '', h])[2];
const methodDoubleSays = (p: string): string => {
  const d = methodDoublePick(p);
  return d ? `wins by ${mdcWords(d.mine)}, or his opponent wins by ${mdcWords(d.theirs)} (Alt. Method of Victory Double Chance; a draw loses)`
    : 'wins by one method, or his opponent wins by another (Alt. Method of Victory Double Chance; a draw loses)';
};
const pickText = (pick: string): string => pick.split(',').map(p => (p === 'D' ? 'by decision' : `R${p}`)).join(' or ');

export const OUTCOME_KINDS: OutcomeKind[] = [
  { key: 'ml', label: 'ML', says: () => 'wins the fight (moneyline)' },
  { key: 'itd', label: 'ITD', says: () => 'wins inside the distance (KO/TKO or SUB)' },
  { key: 'udec', label: 'U-DEC', says: () => 'wins by unanimous decision' },
  { key: 'sdec', label: 'S/M-DEC', says: () => 'wins by split or majority decision' },
  { key: 'rnd', label: 'ROUND', says: p => (p === 'D' ? 'wins by decision' : `wins in ${pickText(p)}`), picks: [...ROUND_ONE, ['D', 'Decision']] },
  { key: 'altrnd', label: 'ALT ROUND', says: p => `wins in ${pickText(p)}`,
    picks: [['1,2', 'R1 or R2'], ['2,3', 'R2 or R3'], ['3,4', 'R3 or R4'], ['4,5', 'R4 or R5'], ['3,D', 'R3 or DEC'], ['5,D', 'R5 or DEC'], ['4,5,D', 'R4, R5 or DEC'], ['1,2,3', 'R1-R3']] },
  { key: 'kornd', label: 'KO + RND', says: p => `wins by KO/TKO in ${pickText(p)}`, picks: ROUND_SETS },
  { key: 'subrnd', label: 'SUB + RND', says: p => `wins by submission in ${pickText(p)}`, picks: ROUND_SETS },
  { key: 'wrnd', label: 'WIN + RNDS', says: winRoundsSays, picks: WIN_ROUNDS, pickHint: 'total rounds' },
  { key: 'trnd', label: 'Total Rounds', says: p => p === '…' ? 'the total time both fighters spend in the fight' : `2:30 of Round ${Math.floor(Number(p)) + 1}`,
    picks: TOTAL_ROUNDS, pickHint: 'total rounds', fight: true, overUnder: true },
  { key: 'mdc', label: 'METHOD DBL CHANCE', says: methodDoubleSays, picks: METHOD_DOUBLE, pickHint: 'methods' },
  // 1105: FanDuel's "Double Chance" method: he wins by either of two methods.
  { key: 'mdbl', label: 'METHOD DBL', says: p => { const d = methodDoublePick(p); return d ? `wins by ${mdcWords(d.mine)} or by ${mdcWords(d.theirs)} (Double Chance; a draw loses)` : 'wins by either of two methods (Double Chance; a draw loses)'; },
    picks: [['ko:sub', 'KO or SUB'], ['ko:dec', 'KO or DEC'], ['sub:dec', 'SUB or DEC']], pickHint: 'methods' },
  { key: 'g60', label: 'GONE IN 60', says: () => 'wins in the first 60 seconds' },
  // 754: the fight-level Gone in 60 Seconds ("Either Fighter to Win in the First 60 Seconds").
  { key: 'fg60', label: 'FIGHT GONE IN 60', says: () => 'either fighter wins in the first 60 seconds', fight: true },
  // 771: either fighter wins in that round (a finish; a decision is a NO).
  { key: 'frnd', label: 'FIGHT ROUND', says: p => (p === '…' ? 'the fight ends inside the distance in that round, whoever wins' : `the fight ends inside the distance in R${p}, whoever wins (Winning Round of Either Fighter)`), picks: ROUND_ONE, fight: true },
  { key: 'frndm', label: 'FIGHT RND + METHOD', says: p => { const f = fightRoundMethodPick(p); return f ? `the fight ends by ${f.how === 'ko' ? 'KO/TKO or DQ' : 'submission'} in R${f.round}, whoever wins (Winning Round and Method)` : 'the fight ends in that round by that method, whoever wins'; }, picks: FIGHT_ROUND_METHOD, fight: true, pickHint: 'round and method' },
  { key: 'gtd', label: 'GOES THE DISTANCE', says: () => 'the fight goes the distance, whoever wins (a draw counts)', fight: true },
  // 801: FanDuel's "Fight To Start Round 3" (DK: "Fight to Reach Round 3"): YES when that
  // round begins, whoever wins. A finish in an earlier round, or a stoppage between
  // rounds (UFCStats: the earlier round at 5:00), is a NO; a decision is a YES.
  { key: 'fsr', label: 'FIGHT STARTS', says: p => (p === '\u2026' || !p ? 'the fight reaches the start of that round, whoever wins' : `the fight reaches the start of R${p}, whoever wins (no finish in R1${Number(p) > 2 ? `-R${Number(p) - 1}` : ''})`), picks: [['2', 'R2'], ['3', 'R3'], ['4', 'R4'], ['5', 'R5']], fight: true, pickHint: 'round' },
  { key: 'fsdec', label: 'FIGHT S/M-DEC', says: () => 'fight is won by split or majority decision (either fighter)', fight: true },
  { key: 'fudec', label: 'FIGHT U-DEC', says: () => 'fight is won by unanimous decision (either fighter)', fight: true },
  // 727: a point taken by the referee at any time in the fight (either fighter).
  // UFCStats doesn't record deductions; 731 reads them from the fight's official
  // scorecard (its Point Deduct. columns) into PTD rows, and a ✓/✗ tap still wins.
  { key: 'ptded', label: 'POINT DEDUCTED', says: () => 'a point is deducted during the fight (either fighter); graded from the official scorecard after the card, or by your ✓/✗', fight: true },
  { key: 'rsprd', label: 'RND SPREAD', says: p => `wins ${p === '…' ? 'the round' : `R${p}`} inside the distance, or covers the spread on the judges' cards for it`, picks: ROUND_ONE, spread: true },
  { key: 'hand', label: 'OTHER', says: () => 'type the bet as the book words it; you grade it ✓/✗ in the ledger', hand: true },
];
export const outcomeKind = (stat: string): OutcomeKind | undefined => OUTCOME_KINDS.find(k => k.key === stat);
export const outcomeSideLabel = (stat: string, dir: string): string => {
  const under = String(dir).toUpperCase() === 'UNDER';
  return outcomeKind(stat)?.overUnder ? (under ? 'UNDER' : 'OVER') : (under ? 'NO' : 'YES');
};

/** The leg's label on ledger rows: "KO + RND R1 or R2", "ML", "R3 SPREAD -1.5",
 *  or the typed wording. */
export function outcomeLabel(stat: string, pick: string | null | undefined, line?: number | null): string {
  const k = outcomeKind(stat);
  if (!k) return stat.toUpperCase();
  if (k.spread) return `R${pick || '?'} SPREAD${line != null && Number.isFinite(line) ? ` ${line > 0 ? '+' : ''}${line}` : ''}`;
  if (k.hand) return String(pick || 'OTHER');
  if (!k.picks || !pick) return k.label;
  if (stat === 'rnd' && pick === 'D') return 'Decision';
  const shown = (k.picks.find(p => p[0] === pick) || [pick, pickText(pick)])[1];
  return `${k.label} ${shown}`;
}

/** 557g: a saved leg's label as shown. ROUND legs on Decision were saved as
 *  "ROUND Decision" before he asked for plain "Decision". */
export const shownOutcomeLabel = (stat: string, label: string): string =>
  stat === 'rnd' && /^ROUND Decision$/i.test(label) ? 'Decision' : label;

/** Next state of a hand-grade tap: not graded → ✓ → ✗ → not graded. */
export const nextHandGrade = (cur: 'hit' | 'miss' | 'pending' | null | undefined): 'hit' | 'miss' | null =>
  cur === 'hit' ? 'miss' : cur === 'miss' ? null : 'hit';

/** 582: the round the fight ended in. The RND row, unless the FightTime row
 *  (total minutes, read with the finish time) puts the end in an earlier round:
 *  a half-posted UFCStats page once wrote RND 3 for a 4:28 round-1 TKO. */
export function roundEnded(get: (propType: string) => number | null): number | null {
  const rnd = get('RND');
  let ft = get('FightTime');
  if (rnd == null || ft == null || !(ft > 0)) return rnd;
  if (ft > 25) ft /= 60;
  const byTime = Math.max(1, Math.ceil(ft / 5 - 1e-6));
  return byTime < rnd ? byTime : rnd;
}

/** `void`: the book voided the leg (587), so it stays 'pending' for any reader
 *  that doesn't know voids, and slips leave it out. */
export type OutcomeGrade = { outcome: 'hit' | 'miss' | 'pending'; actual: number | null; note?: string; void?: boolean };

/** American odds → decimal; null when it isn't a price (|odds| under 100). */
export function decimalOdds(american: unknown): number | null {
  const a = Number(american);
  if (!Number.isFinite(a) || Math.abs(a) < 100) return null;
  return a > 0 ? 1 + a / 100 : 1 + 100 / -a;
}

/** 587: what a slip pays once `voids` of its `n` legs are voided, when the
 *  book's actual return isn't recorded. The book reprices without those legs:
 *  588: with each kept leg's own price (`keptOdds`, American) that is exact,
 *  the stake times their decimal odds; without them each leg is taken at the
 *  slip's average price. */
export function voidReducedPayout(stake: number | null, payout: number | null, n: number, voids: number, keptOdds?: unknown[]): number | null {
  if (stake == null || !(stake > 0) || n < 1 || voids < 1) return payout;
  if (voids >= n) return stake;
  const dec = (keptOdds || []).map(decimalOdds);
  if (dec.length === n - voids && dec.every(d => d != null)) return Math.round(stake * dec.reduce<number>((a, d) => a * (d as number), 1) * 100) / 100;
  if (payout == null || !(payout > 0)) return payout;
  return Math.round(stake * Math.pow(payout / stake, (n - voids) / n) * 100) / 100;
}

// ── GLOW-UP 692 · head-to-head "most" props and same game parlays ───────────
// MOST SS / MOST TD (FanDuel's "Most Significant Strikes", DK's "Most
// Takedowns"): no line, the named fighter just has to out-land his opponent on
// the stat. Graded from both fighters' settled rows. A tie loses, as at DK,
// where Tie is its own outcome; a book that voids a tie is graded by hand.
// 805: DK's Tie outcome on Most Takedowns / Most Significant Strikes is its own leg:
// both fighters land the same number. Either fighter names the fight.
export type MostPropDef = { base: 'ss' | 'td'; label: string; says: string; tie?: boolean };
export const MOST_PROPS: Record<string, MostPropDef> = {
  ss_most: { base: 'ss', label: 'MOST SS', says: 'lands more significant strikes than' },
  td_most: { base: 'td', label: 'MOST TD', says: 'lands more takedowns than' },
  ss_tie: { base: 'ss', label: 'SS TIE', says: 'lands the same number of significant strikes as', tie: true },
  td_tie: { base: 'td', label: 'TD TIE', says: 'lands the same number of takedowns as', tie: true },
};
export const mostProp = (stat: string): MostPropDef | undefined => MOST_PROPS[String(stat || '').toLowerCase()];

/** A MOST leg from the two fighters' counts. `manual` (a hand grade) wins. */
export function gradeMost(mine: number | null, theirs: number | null, dir: string, manual?: 'hit' | 'miss' | null, tie = false): { outcome: 'hit' | 'miss' | 'pending'; actual: number | null; oppActual: number | null; note?: string } {
  if (manual === 'hit' || manual === 'miss') return { outcome: manual, actual: mine, oppActual: theirs };
  if (mine == null || theirs == null) return { outcome: 'pending', actual: null, oppActual: null };
  // 805: a TIE leg wins only on equal counts (0-0 included).
  const yes = tie ? mine === theirs : mine > theirs;
  const hit = String(dir).toUpperCase() === 'UNDER' ? !yes : yes;
  return { outcome: hit ? 'hit' : 'miss', actual: mine, oppActual: theirs, ...(!tie && mine === theirs ? { note: `a ${mine}-${theirs} tie, which loses here (as at DK); if your book voided it, grade it by hand` } : {}) };
}

/** One game of a same game parlay: its fight key, label, and the price the book
 *  quoted for that game's legs together (American). FanDuel's SGP+ is several
 *  of these multiplied together; a plain SGP is one. */
export interface SgpGame { key: string; label: string; odds?: number }

/** What an SGP slip pays once some legs are voided. A game whose legs are all
 *  void drops out, and the rest pay at their own game prices, exactly. A game
 *  with only some legs void is repriced by the book in a way we can't know, so
 *  that falls back to voidReducedPayout's average-price estimate. */
export function sgpVoidPayout(stake: number | null, payout: number | null, legs: Array<{ sgp?: string | null; void?: boolean }>, games: SgpGame[] | null | undefined): number | null {
  const voids = legs.filter(l => l.void).length;
  if (!voids) return payout;
  if (stake == null || !(stake > 0)) return payout;
  if (voids >= legs.length) return stake;
  if (!games?.length) return voidReducedPayout(stake, payout, legs.length, voids);
  let mult = 1;
  for (const g of games) {
    const mine = legs.filter(l => l.sgp === g.key);
    const v = mine.filter(l => l.void).length;
    if (!mine.length || v === mine.length) continue;
    const dec = decimalOdds(g.odds);
    if (v > 0 || dec == null) return voidReducedPayout(stake, payout, legs.length, voids);
    mult *= dec;
  }
  return Math.round(stake * mult * 100) / 100;
}

/** A slip's payout after its voided legs drop: by game for a same game parlay,
 *  otherwise by each kept leg's own price (588) or the slip's average (587).
 *  `voided[i]` is whether `legs[i]` was voided. */
export function slipPayoutAfterVoids(stake: number | null, payout: number | null, legs: Array<{ odds?: unknown; sgp?: string | null }>, voided: boolean[], games?: SgpGame[] | null): number | null {
  const voids = voided.filter(Boolean).length;
  if (!voids) return payout;
  if (games?.length) return sgpVoidPayout(stake, payout, legs.map((l, i) => ({ sgp: l.sgp, void: !!voided[i] })), games);
  return voidReducedPayout(stake, payout, legs.length, voids, legs.filter((_, i) => !voided[i]).map(l => l.odds));
}

/** The slip price the game prices give, decimal, or null if any game has none. */
export function sgpDecimal(games: SgpGame[]): number | null {
  if (!games.length) return null;
  let d = 1;
  for (const g of games) { const x = decimalOdds(g.odds); if (x == null) return null; d *= x; }
  return d;
}

/** Grades one outcome leg. `get` returns the fighter's settled archive value for
 *  a prop type (WIN, MTH, RND, FightTime), or null. NO flips a YES. A no
 *  contest stays pending so it can be graded by hand (books void those).
 *  806: a draw settles. A 2-way moneyline is void (stake back); DK's same game
 *  parlay moneyline is "Moneyline (3 Way)", where Draw is its own outcome, so
 *  there (`threeWay`) it loses. Every other bet that names a winner (method,
 *  round, win + rounds, inside the distance, Gone in 60) loses on a draw. */
export function gradeOutcome(stat: string, pick: string | null | undefined, dir: string, get: (propType: string) => number | null, manual?: 'hit' | 'miss' | null, line?: number | null, opts?: { threeWay?: boolean }): OutcomeGrade {
  if (manual === 'hit' || manual === 'miss') return { outcome: manual, actual: null };
  const k = outcomeKind(stat);
  if (!k || k.hand) return { outcome: 'pending', actual: null };
  // 731: the PTD row comes from the fight's official scorecard (its Point Deduct.
  // columns), read after the card like round spreads.
  if (stat === 'ptded') {
    const ptd = get('PTD');
    if (ptd == null) return { outcome: 'pending', actual: null, note: 'waiting on the official scorecard (read from ufc.com after the card); you can grade it ✓/✗ by hand' };
    const hit = String(dir).toUpperCase() === 'UNDER' ? ptd !== 1 : ptd === 1;
    return { outcome: hit ? 'hit' : 'miss', actual: null };
  }
  const win = get('WIN');
  const mth = get('MTH');
  if (mth === MTH.NC) return { outcome: 'pending', actual: null };
  if (stat === 'trnd') {
    const point = Number(pick);
    const time = get('FightTime');
    if (mth == null || !TOTAL_ROUNDS_LINES.includes(point) || time == null || !Number.isFinite(time) || time <= 0) {
      return { outcome: 'pending', actual: null };
    }
    // FightTime is archived as elapsed minutes, or seconds in legacy rows.
    const minutes = time > 25 ? time / 60 : time;
    if (minutes > 25) return { outcome: 'pending', actual: null };
    const delta = minutes - point * 5;
    if (Math.abs(delta) < 0.5 / 60) return {
      outcome: 'pending', actual: null,
      note: `ended exactly at 2:30 of R${Math.floor(point) + 1}; books differ, so grade it by hand`,
    };
    const hit = String(dir).toUpperCase() === 'UNDER' ? delta < 0 : delta > 0;
    return { outcome: hit ? 'hit' : 'miss', actual: null };
  }
  let yes: boolean | null = null;
  if (k.fight) {
    if (mth == null || win == null) return { outcome: 'pending', actual: null };
    // 557h: going the distance is any decision, a draw included.
    if (stat === 'fg60') {
      // 754: a finish at or before 1:00 of round 1, whoever lands it. Settle's FightTime row is
      // the minutes the fight ran (some rows carry seconds).
      let ft = get('FightTime');
      if (ft == null) return { outcome: 'pending', actual: null };
      if (ft > 25) ft /= 60;
      yes = (mth === MTH.KO || mth === MTH.SUB) && ft * 60 <= 60;
    } else if (stat === 'frnd' || stat === 'frndm') {
      // 771: a finish (KO/TKO, SUB or DQ) in the picked round, whoever wins.
      const want = stat === 'frndm' ? fightRoundMethodPick(pick) : { round: Number(pick), how: null as 'ko' | 'sub' | null };
      if (!want || !(want.round >= 1)) return { outcome: 'pending', actual: null };
      if (!isFinish(mth)) yes = false;
      else {
        const rnd = roundEnded(get);
        if (rnd == null) return { outcome: 'pending', actual: null };
        const howOk = want.how == null || (want.how === 'ko' ? mth === MTH.KO || mth === MTH.DQ : mth === MTH.SUB);
        yes = howOk && rnd === want.round;
      }
    } else if (stat === 'fsr') {
      // 801: the round the fight ended in is the last one that started (a decision
      // ends in the last scheduled round), so the picked round began when it's at least that.
      const want = Number(pick);
      const rnd = roundEnded(get);
      if (!(want >= 2) || rnd == null) return { outcome: 'pending', actual: null };
      yes = rnd >= want;
    } else
    yes = stat === 'gtd' ? isDec(mth) : win !== 0.5 && (stat === 'fudec' ? mth === MTH.UDEC : mth === MTH.SDEC || mth === MTH.MDEC);
  } else {
    if (win == null) return { outcome: 'pending', actual: null };
    // A round spread is the judges' round scores, whoever won; everything else on a draw:
    if (win === 0.5 && stat !== 'rsprd') {
      if (stat === 'ml' && !opts?.threeWay) return { outcome: 'pending', actual: null, void: true, note: 'a draw: a 2-way moneyline is void (stake back); a 3-way one (DK\u2019s SGP moneyline) loses, so grade it \u2717 if yours was 3-way' };
      const hitDraw = String(dir).toUpperCase() === 'UNDER';
      return { outcome: hitDraw ? 'hit' : 'miss', actual: null, note: hitDraw ? 'a draw: he didn\u2019t win, so NO wins' : stat === 'ml' ? 'a draw: Moneyline (3 Way) loses' : 'a draw: he didn\u2019t win, so this loses' };
    }
    if (stat === 'rsprd') {
      const round = Number(pick);
      const rnd = roundEnded(get);
      if (!(round >= 1) || rnd == null || mth == null) return { outcome: 'pending', actual: null };
      if (rnd < round) return { outcome: 'pending', actual: null, note: `R${round} never started, so the book voids this leg`, void: true };
      if (rnd === round && isFinish(mth)) yes = win === 1;
      else {
        const margin = get(`RSD${round}`);
        if (margin == null || line == null || !Number.isFinite(line)) return { outcome: 'pending', actual: null, note: `waiting on the judges' R${round} scores (read from ufc.com after the card)` };
        if (margin + line === 0) return { outcome: 'pending', actual: null, note: 'a push on the judges\' scores' };
        yes = margin + line > 0;
      }
    } else if (stat === 'ml') yes = win === 1;
    else if (stat === 'mdc') {
      // 1099: his method if he won, the opponent's if the opponent won (win 0).
      const d = methodDoublePick(pick);
      if (!d || mth == null) return { outcome: 'pending', actual: null };
      const want = win === 1 ? d.mine : d.theirs;
      yes = want === 'ko' ? mth === MTH.KO || mth === MTH.DQ : want === 'sub' ? mth === MTH.SUB : isDec(mth);
    }
    else if (win !== 1) yes = false;
    else if (stat === 'mdbl') {
      // 1105: he won; either picked method counts (KO/TKO includes DQ).
      const d = methodDoublePick(pick);
      if (!d || mth == null) return { outcome: 'pending', actual: null };
      const ok = (h: string): boolean => h === 'ko' ? mth === MTH.KO || mth === MTH.DQ : h === 'sub' ? mth === MTH.SUB : isDec(mth);
      yes = ok(d.mine) || ok(d.theirs);
    }
    else {
      if (mth == null) return { outcome: 'pending', actual: null };
      if (stat === 'itd') yes = mth === MTH.KO || mth === MTH.SUB;
      else if (stat === 'udec') yes = mth === MTH.UDEC;
      else if (stat === 'sdec') yes = mth === MTH.SDEC || mth === MTH.MDEC;
      else if (stat === 'wrnd') {
        // 751: he won; now the length. Settle's FightTime row is the minutes the fight ran
        // (a decision is the full 15 or 25). Ending exactly on the half-round mark is left
        // to a hand grade: books word that edge differently.
        const w = winRoundsPick(pick);
        let ft = get('FightTime');
        if (!w || ft == null) return { outcome: 'pending', actual: null };
        if (ft > 25) ft /= 60;
        if (Math.abs(ft - w.mins) < 0.5 / 60) return { outcome: 'pending', actual: null, note: `ended exactly at ${w.mark}; books differ on that edge, so grade it ✓/✗ by hand` };
        yes = w.under ? ft < w.mins : ft > w.mins;
      } else if (stat === 'g60') {
        let ft = get('FightTime');
        if (ft == null) return { outcome: 'pending', actual: null };
        if (ft > 25) ft /= 60;
        yes = (mth === MTH.KO || mth === MTH.SUB) && ft * 60 <= 60;
      } else {
        const set = String(pick || '').split(',').filter(Boolean);
        const rnd = roundEnded(get);
        if (!set.length) return { outcome: 'pending', actual: null };
        const byDec = isDec(mth) && set.includes('D');
        const methodOk = stat === 'kornd' ? mth === MTH.KO : stat === 'subrnd' ? mth === MTH.SUB : isFinish(mth);
        if (methodOk && rnd == null) return { outcome: 'pending', actual: null };
        yes = byDec || (methodOk && set.includes(String(rnd)));
      }
    }
  }
  const hit = String(dir).toUpperCase() === 'UNDER' ? !yes : yes;
  // No `actual`: there's no count to show beside a YES / NO.
  return { outcome: hit ? 'hit' : 'miss', actual: null };
}
