// ── GLOW-UP 918 · FEED HEALTH: THE PLACEABILITY FLAGS ───────────────────────
// Slate Check already counts lines per book and per stat. What it could not see is a
// scrape that brings the LINES in fine but loses the side flags beside them: the Less
// button on Pick6, the Higher/Lower prices on Underdog, the Less side on PrizePicks KD.
// Those flags decide whether an under can be placed at all, and when they go missing
// nothing else looks wrong.
//
// It happened on 2026-07-24 (Ankalaev vs Guskov): Pick6 moved its page, findCardText
// stopped finding the cards, and fp_under_available came back empty for all 26
// fighters. Every dog FP under then failed open and could reach the board as a pick
// with no Less button behind it. Lines, counts and freshness all read fine.
//
// This reads the stored lines (lines_pick6 / lines_underdog / lines_prizepicks) and
// returns rows for Slate Check's issue list:
//   - a flag empty for EVERY fighter holding that line (4 or more): a blocker, the
//     scrape lost it;
//   - a flag empty for a share of them (3+ fighters and 25%+): a warning, with names;
//   - Pick6 FP only (8+ fighters): the Less button read the same for everyone. Pick6
//     gives underdogs More only, so all-Less or no-Less means the read is off.
// Underdog writes its side flags as true/false whenever it writes the line, so there
// the failure is a line with NEITHER side offered, for every fighter.
// Display only: nothing here moves a lean or drops a pick.

export type FeedHealthBook = 'P6' | 'UD' | 'PP';

export interface FeedHealthRow {
  book: FeedHealthBook;
  stat: string;
  level: 'err' | 'warn';
  text: string;
  chip: string;
  fighters?: string[];
  ackKey: string;
}

/** Fewest fighters on a line before an all-empty flag counts as a broken read. */
export const FEED_HEALTH_MIN_LINES = 4;
/** A partial gap needs at least this many fighters and this share of the line. */
export const FEED_HEALTH_PARTIAL_MIN = 3;
export const FEED_HEALTH_PARTIAL_SHARE = 0.25;
/** The Pick6 FP same-for-everyone check needs this many fighters. */
export const FEED_HEALTH_SAME_MIN = 8;

type Rec = Record<string, unknown>;

const has = (v: unknown): boolean => v !== null && v !== undefined;

function fightersOf(store: unknown): Rec[] {
  const list = (store as { fighters?: unknown } | null | undefined)?.fighters;
  return Array.isArray(list) ? (list.filter((f) => f && typeof f === 'object') as Rec[]) : [];
}

const nameOf = (f: Rec): string => String(f['name'] ?? '').trim();

// [line field, flag field, stat label, what the flag is called on the book]
const P6_FLAGS: Array<[string, string, string]> = [
  ['line_fp', 'fp_under_available', 'FP'],
  ['line_ss', 'ss_under_available', 'SS'],
  ['line_td', 'td_under_available', 'TD'],
  ['line_ctrl', 'ctrl_under_available', 'CTRL'],
];
const PP_FLAGS: Array<[string, string, string]> = [
  ['line_kd', 'kd_under_available', 'KD'],
];
// [line field, over flag, under flag, stat label]
const UD_SIDES: Array<[string, string, string, string]> = [
  ['line_ss', 'ud_ss_over_avail', 'ud_ss_under_avail', 'SS'],
  ['line_td', 'ud_td_over_avail', 'ud_td_under_avail', 'TD'],
  ['line_ft', 'ud_ft_over_avail', 'ud_ft_under_avail', 'FT'],
];

function underFlagRows(book: FeedHealthBook, fighters: Rec[], flags: Array<[string, string, string]>, sideWord: string): FeedHealthRow[] {
  const rows: FeedHealthRow[] = [];
  for (const [lineKey, flagKey, stat] of flags) {
    const onLine = fighters.filter((f) => has(f[lineKey]));
    const n = onLine.length;
    if (n < FEED_HEALTH_MIN_LINES) continue;
    const unread = onLine.filter((f) => !has(f[flagKey]));
    if (unread.length === n) {
      rows.push({
        // PP KD is one small prop: worth a look, not a blocker on the whole slate.
        book, stat, level: book === 'PP' ? 'warn' : 'err',
        text: `${book} ${stat}: the ${sideWord} button was not read for any of ${n} fighters, so ${stat} unders are not being checked for placeability. The lines came in; the scrape lost the flag.`,
        chip: `${book} ${stat} ${sideWord} unread`,
        fighters: unread.map(nameOf),
        ackKey: `feed:${book}:${stat}:unread`,
      });
      continue;
    }
    if (unread.length >= FEED_HEALTH_PARTIAL_MIN && unread.length / n >= FEED_HEALTH_PARTIAL_SHARE) {
      rows.push({
        book, stat, level: 'warn',
        text: `${book} ${stat}: ${unread.length} of ${n} fighters have no ${sideWord} button read, so their ${stat} unders are unchecked`,
        chip: `${book} ${stat} ${unread.length} unread`,
        fighters: unread.map(nameOf),
        ackKey: `feed:${book}:${stat}:partial`,
      });
      continue;
    }
    // Pick6 FP: underdogs get More only, so the Less button has to split the card.
    if (book === 'P6' && stat === 'FP') {
      const read = onLine.filter((f) => has(f[flagKey]));
      if (read.length >= FEED_HEALTH_SAME_MIN) {
        const withLess = read.filter((f) => f[flagKey] === true).length;
        if (withLess === read.length) {
          rows.push({
            book, stat, level: 'warn',
            text: `${book} FP: all ${read.length} fighters read as having a Less button. Pick6 gives underdogs More only, so the read is probably off and dog FP unders may not be placeable.`,
            chip: 'P6 FP Less on all',
            ackKey: 'feed:P6:FP:same',
          });
        } else if (withLess === 0) {
          rows.push({
            book, stat, level: 'warn',
            text: `${book} FP: none of ${read.length} fighters read as having a Less button. Favourites normally have one, so the read is probably off and every FP under is being dropped.`,
            chip: 'P6 FP Less on none',
            ackKey: 'feed:P6:FP:same',
          });
        }
      }
    }
  }
  return rows;
}

function udSideRows(fighters: Rec[]): FeedHealthRow[] {
  const rows: FeedHealthRow[] = [];
  for (const [lineKey, overKey, underKey, stat] of UD_SIDES) {
    const onLine = fighters.filter((f) => has(f[lineKey]));
    const n = onLine.length;
    if (n < FEED_HEALTH_MIN_LINES) continue;
    const noSide = onLine.filter((f) => f[overKey] !== true && f[underKey] !== true);
    if (noSide.length === n) {
      rows.push({
        book: 'UD', stat, level: 'err',
        text: `UD ${stat}: neither Higher nor Lower was read for any of ${n} fighters, so the side prices did not parse and UD ${stat} picks cannot be checked`,
        chip: `UD ${stat} sides unread`,
        fighters: noSide.map(nameOf),
        ackKey: `feed:UD:${stat}:unread`,
      });
    }
  }
  return rows;
}

/**
 * Slate Check rows for the stored lines. `payload` is what storage returns for the
 * line keys: { lines_pick6: { fighters, capturedAt }, lines_underdog: …, … }.
 * Books with no store are skipped (Slate Check already reports those).
 */
export function feedHealthRows(payload: Record<string, unknown> | null | undefined): FeedHealthRow[] {
  const p = payload || {};
  return [
    ...underFlagRows('P6', fightersOf(p['lines_pick6']), P6_FLAGS, 'Less'),
    ...udSideRows(fightersOf(p['lines_underdog'])),
    ...underFlagRows('PP', fightersOf(p['lines_prizepicks']), PP_FLAGS, 'Less'),
  ];
}
