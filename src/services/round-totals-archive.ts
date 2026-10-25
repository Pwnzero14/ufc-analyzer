// GLOW-UP 600 — each card's Total Rounds odds, kept.
// fight_total_rounds_dk_v1 is overwritten by every DraftKings fetch and
// fight_total_rounds_bol_v1 drops a bout 21 days after it was last seen, so once a card
// was over its round odds were gone. That's why the 5-round SS path (v67: a DK or
// BetOnline Total Rounds price sets the fight's expected minutes) couldn't be replayed
// against the books: UFC 333 was its only data. This keeps, per card, each bout's first
// and latest Total Rounds price from each book.
//
// A bout goes under the card that lists it (upcoming_ufc_card, or the last finished card
// during the hold after a card). A bout on neither waits for the next write, after the
// card flips. 80 cards kept; small enough to ride the phone sync, so a cloud thread
// reads it with `node dev/fetch-snapshot.mjs` like the rest.
//
// Service worker only. Every call swallows its own errors.

export const ROUND_TOTALS_ARCHIVE_KEY = 'round_totals_archive_v1';
const MAX_CARDS = 80;
const DK_KEY = 'fight_total_rounds_dk_v1';
const BOL_KEY = 'fight_total_rounds_bol_v1';

type Ladder = Record<string, { over: number | null; under: number | null }>;
/** DK: the whole Total Rounds ladder it posted (usually one point). */
export interface DkRoundsPrice { at: number; ladder: Ladder }
/** BetOnline: its one line. */
export interface BolRoundsPrice { at: number; line: number; over: number; under: number }
export interface RoundTotalsBout {
  f1: string;
  f2: string;
  scheduledRounds?: number;
  /** open = first price the app saw, last = the newest (at = when it first showed);
   *  BetOnline's seenAt = the last time it was read. */
  dk?: { open: DkRoundsPrice; last: DkRoundsPrice };
  bol?: { open: BolRoundsPrice; last: BolRoundsPrice; seenAt: number };
}
export interface RoundTotalsCard { event: string; date: string; firstAt: number; lastAt: number; bouts: Record<string, RoundTotalsBout> }
export interface RoundTotalsArchive { v: 1; cards: Record<string, RoundTotalsCard> }

type CardFighter = { f1: string; f2: string; scheduledRounds?: number };
type Card = { event: string; date: string; fighters?: CardFighter[] };

/** Lower case, no accents or dots; lastName is the match the BetOnline fetch uses. */
const plain = (n: unknown): string =>
  String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '').replace(/-/g, ' ')
    .toLowerCase().trim().replace(/\s+/g, ' ');
const lastName = (n: unknown): string => plain(n).split(' ').pop() || '';

const sameLadder = (a: Ladder, b: Ladder): boolean => JSON.stringify(a) === JSON.stringify(b);

let chain: Promise<unknown> = Promise.resolve();

/** Fold the two books' current round totals into the archive. */
export function syncRoundTotalsArchive(): Promise<void> {
  const run = chain.then(async () => {
    try {
      const raw = await chrome.storage.local.get([DK_KEY, BOL_KEY, ROUND_TOTALS_ARCHIVE_KEY, 'upcoming_ufc_card', 'last_completed_ufc_card']);
      const cards = ([raw.upcoming_ufc_card, raw.last_completed_ufc_card] as Array<Partial<Card> | undefined>)
        .filter((c): c is Card => !!c && typeof c.event === 'string' && Array.isArray(c.fighters) && c.fighters.length > 0);
      if (!cards.length) return;
      const stored = raw[ROUND_TOTALS_ARCHIVE_KEY] as RoundTotalsArchive | undefined;
      const arc: RoundTotalsArchive = { v: 1, cards: stored?.cards && typeof stored.cards === 'object' ? stored.cards : {} };
      const now = Date.now();
      let changed = false;

      // Which card and bout a pair of names belongs to.
      const find = (a: string, b: string): { card: RoundTotalsCard; key: string; bout: RoundTotalsBout } | null => {
        const x = lastName(a), y = lastName(b);
        if (!x) return null;
        // Full-name matches first, so two fighters sharing a last name don't swap bouts.
        const full = plain(a);
        const all = cards.flatMap(c => c.fighters!.map(f => ({ c, f })));
        for (const { c, f } of [...all.filter(({ f }) => plain(f.f1) === full || plain(f.f2) === full), ...all]) {
          const names = [lastName(f.f1), lastName(f.f2)];
          if (!names.includes(x) || (y && !names.includes(y))) continue;
          const card = arc.cards[c.event] || (arc.cards[c.event] = { event: c.event, date: c.date, firstAt: now, lastAt: now, bouts: {} });
          const key = [f.f1, f.f2].map(lastName).sort().join('|');
          const bout = card.bouts[key] || (card.bouts[key] = { f1: f.f1, f2: f.f2 });
          if (f.scheduledRounds) bout.scheduledRounds = f.scheduledRounds;
          return { card, key, bout };
        }
        return null;
      };

      // DK is stored per fighter (both fighters of a bout carry the same ladder).
      const dk = raw[DK_KEY] as Record<string, Ladder> | undefined;
      const dkDone = new Set<string>();
      for (const [name, ladder] of Object.entries(dk && typeof dk === 'object' ? dk : {})) {
        if (!ladder || typeof ladder !== 'object' || !Object.keys(ladder).length) continue;
        const hit = find(name, '');
        if (!hit || dkDone.has(`${hit.card.event}|${hit.key}`)) continue;
        dkDone.add(`${hit.card.event}|${hit.key}`);
        const b = hit.bout;
        if (!b.dk) b.dk = { open: { at: now, ladder }, last: { at: now, ladder } };
        else if (!sameLadder(b.dk.last.ladder, ladder)) b.dk.last = { at: now, ladder };
        else continue;
        hit.card.lastAt = now;
        changed = true;
      }

      // BetOnline already keeps each bout's first price (open) and its first-seen time.
      const bol = (raw[BOL_KEY] as { fights?: Record<string, any> } | undefined)?.fights;
      for (const f of Object.values(bol && typeof bol === 'object' ? bol : {})) {
        const line = Number(f?.line), over = Number(f?.over), under = Number(f?.under);
        if (!(line > 0) || !Number.isFinite(over) || !Number.isFinite(under)) continue;
        const hit = find(f.f1, f.f2);
        if (!hit) continue;
        const b = hit.bout;
        const seen = Number(f.lastSeen) || now;
        const cur: BolRoundsPrice = { at: seen, line, over, under };
        const o = f.open && Number(f.open.line) > 0 ? f.open : null;
        if (!b.bol) {
          b.bol = { open: o ? { at: Number(f.firstSeen) || seen, line: Number(o.line), over: Number(o.over), under: Number(o.under) } : cur, last: cur, seenAt: seen };
          changed = true;
        } else if (seen > b.bol.seenAt) {
          const l = b.bol.last;
          if (l.line !== line || l.over !== over || l.under !== under) b.bol.last = cur;
          b.bol.seenAt = seen;
          changed = true;
        } else continue;
        hit.card.lastAt = now;
      }

      if (!changed) return;
      const ids = Object.keys(arc.cards);
      if (ids.length > MAX_CARDS) {
        ids.sort((a, b) => arc.cards[a].lastAt - arc.cards[b].lastAt);
        for (const id of ids.slice(0, ids.length - MAX_CARDS)) delete arc.cards[id];
      }
      await chrome.storage.local.set({ [ROUND_TOTALS_ARCHIVE_KEY]: arc });
    } catch (e) {
      console.warn('[Round totals archive] save failed:', e instanceof Error ? e.message : String(e));
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Fold in a few seconds after either book's totals (or the card) change. */
export function watchRoundTotals(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (!(DK_KEY in changes || BOL_KEY in changes || 'upcoming_ufc_card' in changes)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; void syncRoundTotalsArchive(); }, 3000);
  });
}
