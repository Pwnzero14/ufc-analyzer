// ── GLOW-UP 641 · THE BRAIN ON THE FIGHTER CARD ─────────────────────────────
// The shared brain (the private ufc-brain vault the Claude sessions write to) sits
// inside the project folder on the laptop. Its build writes app.json: for each
// fighter with something to say, his arc, his scouting (FightingStats reports in
// the brain's own words) and the lines in Lessons/ and Cards/ that name him. The
// laptop's auto-update pulls the brain every 15 minutes; the background reads the
// file into BRAIN_KEY when its signature changes (the phone gets it with the
// snapshot), and fighter cards show a 📓 chip that opens it. Display only.

export const BRAIN_KEY = 'brain_app_v1';
/** Inside the extension (= project) folder. */
export const BRAIN_FILE = 'ufc-brain/app.json';

export interface BrainNote { src: string; text: string }
export interface BrainFighter {
  arc?: string;
  arcDate?: string;
  arcNote?: string;
  /** Markdown: a bold first line, then bullets. */
  scouting?: string;
  notes?: BrainNote[];
  tags?: string[];
  /** 821: identity tags from the round-by-round data, each with the numbers behind it. */
  identity?: Array<[string, string]>;
  identityFights?: number;
}
/** 680: a card note in the brain's Cards/: its card's date and the day it was graded (null until then). */
export interface BrainCard { name: string; date: string; graded: string | null }
export interface BrainFeed { v: 1; sig: string; at?: number; fighters: Record<string, BrainFighter>; cards?: BrainCard[] }

export function isBrainFeed(v: unknown): v is BrainFeed {
  const b = v as BrainFeed | null;
  return !!b && b.v === 1 && typeof b.sig === 'string' && !!b.fighters && typeof b.fighters === 'object';
}

/** A fighter's entry, by the app's name matcher (the brain spells names the encyclopedia's way). */
export function brainFor(feed: BrainFeed | null | undefined, name: string, same: (a: string, b: string) => boolean): { name: string; e: BrainFighter } | null {
  if (!feed) return null;
  if (feed.fighters[name]) return { name, e: feed.fighters[name] };
  for (const [n, e] of Object.entries(feed.fighters)) if (same(n, name)) return { name: n, e };
  return null;
}

/** The scouting's bullets as [label, text] pairs (label empty when a bullet has none). */
export function brainBullets(md: string | undefined): { head: string; items: Array<[string, string]> } {
  const lines = String(md || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const head = lines.length && !lines[0].startsWith('- ') ? lines.shift()! : '';
  const items = lines.filter(l => l.startsWith('- ')).map((l): [string, string] => {
    const m = /^- \*\*([^*]+?):?\*\*:?\s*(.*)$/.exec(l);
    return m ? [m[1].replace(/:$/, ''), m[2]] : ['', l.slice(2)];
  });
  return { head: head.replace(/\*\*/g, ''), items };
}

// ── 822 · MATCHUP NOTES ─────────────────────────────────────────────────────
// What happens when two identities meet. A fighter's own record against a kind of
// opponent (his "kryptonite") was tested and does not repeat; these pairings do, in both
// 2012-2020 and 2021 on (ufc-brain Rules/Identity tags has the numbers per period).
// Rates below pool the two periods. Display only.
export interface MatchupNote { stat: 'CTRL' | 'SS' | 'FT' | 'TD'; title: string; text: string; /** 830: the side a strikes read points to, counted by the matchup verdict. */ side?: 'over' | 'under' }
/** 830 · MATCHUP VERDICT. The tested strikes reads on one fighter, counted. Each read was
 *  proven alone; this is what happened when they stacked (every UFC fight since 2012
 *  against rebuilt SS lines, 2012-2020 then 2021 on): no reads 50% over of 3,849; one over
 *  read and no under read 60% of 422 (61%, 60%); two 63% of 106 (60%, 64%); three or more
 *  74% of 19; one under read and no over read 43% over of 1,565 (43%, 42%); two 36% of 272
 *  (38%, 31%). Posted 2026 lines (29 cards) ran the same way: 45% over with no reads, 54%
 *  with one over read (18 fights), 61% with two or more (5 fights), 35% with one under read
 *  (42 fights), 11% with two (7 fights). engine-diag/matchup-verdict-1117. Display only. */
export interface MatchupVerdict { side: 'over' | 'under' | 'split'; over: string[]; under: string[]; text: string }
export function ssVerdict(notes: MatchupNote[]): MatchupVerdict | null {
  const over = notes.filter(n => n.stat === 'SS' && n.side === 'over').map(n => n.title);
  const under = notes.filter(n => n.stat === 'SS' && n.side === 'under').map(n => n.title);
  if (!over.length && !under.length) return null;
  const list = (a: string[]): string => a.map(t => t.toLowerCase()).join(', ');
  if (over.length && under.length) return { side: 'split', over, under, text: `The strikes reads disagree: ${list(over)} say over, ${list(under)} say under. No verdict.` };
  if (over.length) {
    const rec = over.length >= 3 ? '74% of the time (19 fights' : over.length === 2 ? '63% of the time (106 fights' : '60% of the time (422 fights';
    return { side: 'over', over, under, text: `Strikes OVER: ${over.length} read${over.length === 1 ? ' says' : 's say'} over (${list(over)}) and none say under. Fighters with ${over.length >= 3 ? 'three or more over reads' : over.length === 2 ? 'two over reads' : 'one over read'} and no under read went over their strike line ${rec} since 2012; 50% with no reads).` };
  }
  const rec = under.length >= 2 ? '64% of the time (272 fights' : '57% of the time (1,565 fights';
  return { side: 'under', over, under, text: `Strikes UNDER: ${under.length} read${under.length === 1 ? ' says' : 's say'} under (${list(under)}) and none say over. Fighters with ${under.length >= 2 ? 'two under reads' : 'one under read'} and no over read went under their strike line ${rec} since 2012; 50% with no reads).` };
}
export function matchupNotes(me: BrainFighter | null | undefined, opp: BrainFighter | null | undefined, oppName: string): MatchupNote[] {
  const mine = new Set((me?.identity ?? []).map(([t]) => t));
  const his = new Set((opp?.identity ?? []).map(([t]) => t));
  const out: MatchupNote[] = [];
  const HOLD = 'holds people down', HELD = 'gets held down', SLIP = 'hard to hold down';
  if (mine.has(HELD) && his.has(HOLD)) out.push({ stat: 'CTRL', title: 'Bad matchup on the mat', text: `He gets held down and ${oppName} holds people down. In fights like this the holder controlled a quarter or more of the fight 61% of the time (345 fights), against 45% for holders in general.` });
  if (mine.has(HOLD) && his.has(HELD)) out.push({ stat: 'CTRL', title: 'Good matchup on the mat', text: `He holds people down and ${oppName} gets held down. In fights like this the holder controlled a quarter or more of the fight 61% of the time (345 fights), against 45% for holders in general.` });
  if (mine.has(SLIP) && his.has(HOLD)) out.push({ stat: 'CTRL', title: 'Hard to hold', text: `${oppName} holds people down, but he is hard to hold down. In fights like this the holder got a quarter or more of the fight only 27% of the time (165 fights), against 45% for holders in general.` });
  if (mine.has(HOLD) && his.has(SLIP)) out.push({ stat: 'CTRL', title: 'Control may stall', text: `He holds people down, but ${oppName} is hard to hold down. In fights like this the holder got a quarter or more of the fight only 27% of the time (165 fights), against 45% for holders in general.` });
  if (his.has('hard to hit')) out.push({ stat: 'SS', side: 'under', title: 'Hard target', text: `${oppName} is hard to hit. Opponents landed 5 or more strikes a minute on fighters like him 15% of the time (1,338 fights), against 25% in all fights.` });
  if (his.has('takes a lot of strikes')) out.push({ stat: 'SS', side: 'over', title: 'Open target', text: `${oppName} takes a lot of strikes. Opponents landed 5 or more a minute on fighters like him 52% of the time (443 fights), against 25% in all fights.` });
  return out;
}

/** The arc's tone for the chip colour. */
export function brainArcTone(arc: string | undefined): 'up' | 'down' | 'flat' | 'none' {
  const a = String(arc || '').toLowerCase();
  if (!a) return 'none';
  if (/improv|rising|breakout|peak|hot|up/.test(a)) return 'up';
  if (/declin|fading|skid|slump|down|cold|wear/.test(a)) return 'down';
  return 'flat';
}

// ── 680 · LAST CARD GRADED chip (audit S3) ──────────────────────────────────
// The morning after a card the laptop writes its recap (639), and "grade the card"
// (the grade-card skill, or the Sunday task when the laptop is on) turns it into the
// brain's card note with `graded:` set. The brain's build lists each card note's date
// and graded day in app.json, so the top bar can say whether the last card got there.
const DAY = 86_400_000;

/** The brain's note for the card fought on `day` (YYYY-MM-DD), a day either way. */
export function brainCardFor(feed: BrainFeed | null | undefined, day: string): BrainCard | null {
  const t = Date.parse(`${day}T12:00:00Z`);
  if (!feed || !Array.isArray(feed.cards) || !Number.isFinite(t)) return null;
  let best: BrainCard | null = null, gap = Infinity;
  for (const c of feed.cards) {
    const d = Math.abs(Date.parse(`${c?.date}T12:00:00Z`) - t);
    if (Number.isFinite(d) && d <= DAY && d < gap) { best = c; gap = d; }
  }
  return best;
}

export interface GradeChip { state: 'graded' | 'todo' | 'waiting'; text: string; tip: string }

/** What the chip says about the last finished card, or null to hide it: no brain
 *  feed with card notes on this device, no finished card in the last 8 days, or a
 *  card graded more than 3 days ago. `recap` is card_recap_v1 when it is this card's. */
export function gradeChipFor(
  feed: BrainFeed | null | undefined,
  card: { event: string; day: string; ts: number } | null,
  recap: { at?: number; settled?: number; fighters?: number; file?: string } | null,
  now = Date.now(),
): GradeChip | null {
  if (!feed || !Array.isArray(feed.cards) || !card || !Number.isFinite(card.ts) || now - card.ts > 8 * DAY) return null;
  const note = brainCardFor(feed, card.day);
  if (note?.graded) {
    const g = Date.parse(`${note.graded}T12:00:00Z`);
    if (Number.isFinite(g) && now - g > 3 * DAY) return null;
    return { state: 'graded', text: `✓ GRADED ${note.graded.slice(5)}`, tip: `${card.event} is graded in the brain (Cards/${note.name}, ${note.graded}): its lessons, fighter reads and scout-read grades are in.` };
  }
  const sunday = 'The Sunday task (1:17 PM New York time) grades it when the laptop is on.';
  if (!recap?.at) {
    return { state: 'waiting', text: 'RECAP PENDING', tip: `${card.event} has no recap yet: the laptop writes it once the results settle, then it can be graded. ${sunday}` };
  }
  const settled = recap.settled != null && recap.fighters && recap.settled <= recap.fighters ? ` (${recap.settled} of ${recap.fighters} fighters settled)` : '';
  return { state: 'todo', text: 'NOT GRADED', tip: `${card.event} is not graded yet. Its recap is in ${recap.file || 'breakdowns/recap/'}${settled}. Tell Claude "grade the card" to turn it into the brain's card note and lessons. ${sunday}` };
}
