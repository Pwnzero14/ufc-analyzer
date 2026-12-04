export type StressScenario = 'round-one' | 'distance';
export type StressRounds = 3 | 5 | null;
export type StressLeg = {
  fight: string | null; stat: string; dir: string; line: number | null; pick?: string; label: string;
};
export type StressWager = {
  id: string; kind: 'straight' | 'slip'; book: string; mustHitAll: boolean; legs: StressLeg[];
};
type LegRead = 'fails' | 'clears' | 'unknown';
export type StressRead = 'ruled-out' | 'leg-fails' | 'unknown' | 'clears-here';
type StressRow = { wager: StressWager; state: StressRead; here: Array<{ label: string; read: LegRead }>; elsewhere: number };

/** Only contradictions that follow from the scenario, never volume or winner guesses. */
export function stressLegRead(leg: StressLeg, scenario: StressScenario, rounds: StressRounds): LegRead {
  if (leg.dir !== 'OVER' && leg.dir !== 'UNDER') return 'unknown';
  const over = leg.dir === 'OVER';
  const choice = (yes: boolean): LegRead => yes === over ? 'clears' : 'fails';
  const distance = scenario === 'distance';
  const time = (line: number): LegRead => {
    if (!Number.isFinite(line) || line <= 0 || (rounds && line > rounds * 5)) return 'unknown';
    // Keep the boundary unresolved; the scenario can include a push or a book-specific grade.
    if (!distance) return line > 5 ? choice(false) : 'unknown';
    if (!rounds || line === rounds * 5) return 'unknown';
    return choice(rounds * 5 > line);
  };
  switch (leg.stat) {
    case 'ft': return leg.line == null ? 'unknown' : time(leg.line);
    case 'trnd': {
      const line = Number(leg.pick);
      return [0.5, 1.5, 2.5, 3.5, 4.5].includes(line) ? time(line * 5) : 'unknown';
    }
    case 'gtd': return choice(distance);
    case 'frnd': {
      const round = Number(leg.pick);
      return Number.isInteger(round) && round >= 1 && round <= (rounds ?? 5) ? choice(!distance && round === 1) : 'unknown';
    }
    case 'fsr': {
      const round = Number(leg.pick);
      if (!Number.isInteger(round) || round < 2 || round > (rounds ?? 5)) return 'unknown';
      return !distance ? choice(false) : rounds == null ? 'unknown' : choice(true);
    }
    default: return 'unknown';
  }
}

export function runSlateStress(wagers: readonly StressWager[], fight: string, scenario: StressScenario, rounds: StressRounds): {
  rows: StressRow[]; untouched: number;
} {
  const rows: StressRow[] = [];
  const seen = new Set<string>();
  let untouched = 0;
  for (const wager of wagers) {
    if (seen.has(wager.id)) continue;
    seen.add(wager.id);
    const here = wager.legs.filter(l => l.fight === fight).map(l => ({ label: l.label, read: stressLegRead(l, scenario, rounds) }));
    if (!here.length) { untouched++; continue; }
    const state: StressRead = here.some(l => l.read === 'fails')
      ? wager.mustHitAll ? 'ruled-out' : 'leg-fails'
      : here.some(l => l.read === 'unknown') ? 'unknown' : 'clears-here';
    rows.push({ wager, state, here, elsewhere: wager.legs.length - here.length });
  }
  return { rows, untouched };
}
