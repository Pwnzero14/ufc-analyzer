// ── 686 · METHOD AND DISTANCE ODDS, KEPT (audit II, V2 / Q1) ─────────────────
// DraftKings' method of victory (fight_mov_dk_v1), goes-the-distance
// (fight_distance_dk_v1) and round-by-method (fight_round_mov_dk_v1) prices are
// overwritten by every fetch, so once a card is over its fight-level prices are gone.
// That blocked the decision/judges model (audit I, X4), left the KO/SUB props with
// nothing from the market to test against, and is what the market fight script
// (audit II, Z1) needs. This keeps, per card and bout, the first and latest price of
// each, the way round_totals_archive_v1 (pass 600) keeps Total Rounds.
//
// A bout goes under the card that lists it (upcoming_ufc_card, or the last finished
// card during the hold after a card). 80 cards kept; synced like the rest, so a cloud
// thread reads it with `node dev/fetch-snapshot.mjs`. Display unchanged.
//
// 696 adds the moneylines as a timeline (ml), for testing whether props lag a
// moneyline move.
//
// Service worker only. Every call swallows its own errors.

export const FIGHT_ODDS_ARCHIVE_KEY = 'fight_odds_archive_v1';
const MAX_CARDS = 80;
const MOV_KEY = 'fight_mov_dk_v1';
const DIST_KEY = 'fight_distance_dk_v1';
const RMOV_KEY = 'fight_round_mov_dk_v1';
// 696: the moneylines (fight_odds_moneyline, name -> American odds) as a timeline, so a
// later pass can test whether props lag a moneyline move (big idea 6, Market Ripple).
const ML_KEY = 'fight_odds_moneyline';
const ML_MAX_POINTS = 120;
const SOURCE_KEYS = [MOV_KEY, DIST_KEY, RMOV_KEY, ML_KEY];

/** American odds per fighter for each method. */
export type MovPrice = Record<string, { ko: number | null; sub: number | null; dec: number | null }>;
/** The fight's goes-the-distance price. */
export type DistPrice = { yes: number | null; no: number | null };
/** Per fighter: wins by KO / SUB in round 1, 2, 3 (…), and the distance price DK prints beside it. */
export type RoundMovPrice = Record<string, { dist?: number | null; ko?: number[]; sub?: number[] }>;
export interface Kept<T> { open: { at: number; p: T }; last: { at: number; p: T } }
export interface FightOddsBout {
  f1: string;
  f2: string;
  scheduledRounds?: number;
  mov?: Kept<MovPrice>;
  dist?: Kept<DistPrice>;
  rmov?: Kept<RoundMovPrice>;
  /** 696: every change of the two moneylines, [at, f1 odds, f2 odds], oldest first (first = opener seen). */
  ml?: Array<[number, number | null, number | null]>;
}
export interface FightOddsCard { event: string; date: string; firstAt: number; lastAt: number; bouts: Record<string, FightOddsBout> }
export interface FightOddsArchive { v: 1; cards: Record<string, FightOddsCard> }

type CardFighter = { f1: string; f2: string; scheduledRounds?: number };
type Card = { event: string; date: string; fighters?: CardFighter[] };

const plain = (n: unknown): string =>
  String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.'’]/g, '').replace(/-/g, ' ')
    .toLowerCase().trim().replace(/\s+/g, ' ');
const lastName = (n: unknown): string => plain(n).split(' ').pop() || '';

/** Same JSON whatever order the keys came in. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v as object).sort().map(k => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v ?? null);
}

/** Folds one price into a kept pair; true when something changed. */
export function keep<T>(cur: Kept<T> | undefined, p: T, now: number): { kept: Kept<T>; changed: boolean } {
  if (!cur) return { kept: { open: { at: now, p }, last: { at: now, p } }, changed: true };
  if (stable(cur.last.p) === stable(p)) return { kept: cur, changed: false };
  return { kept: { open: cur.open, last: { at: now, p } }, changed: true };
}

let chain: Promise<unknown> = Promise.resolve();

export function syncFightOddsArchive(): Promise<void> {
  const run = chain.then(async () => {
    try {
      const raw = await chrome.storage.local.get([...SOURCE_KEYS, FIGHT_ODDS_ARCHIVE_KEY, 'upcoming_ufc_card', 'last_completed_ufc_card']);
      const cards = ([raw.upcoming_ufc_card, raw.last_completed_ufc_card] as Array<Partial<Card> | undefined>)
        .filter((c): c is Card => !!c && typeof c.event === 'string' && Array.isArray(c.fighters) && c.fighters.length > 0);
      if (!cards.length) return;
      const stored = raw[FIGHT_ODDS_ARCHIVE_KEY] as FightOddsArchive | undefined;
      const arc: FightOddsArchive = { v: 1, cards: stored?.cards && typeof stored.cards === 'object' ? stored.cards : {} };
      const now = Date.now();
      let changed = false;

      // The card bout a fighter's name belongs to (full-name matches first, so two
      // fighters sharing a last name don't swap bouts).
      const all = cards.flatMap(c => c.fighters!.map(f => ({ c, f })));
      const boutOf = (name: string): { card: FightOddsCard; bout: FightOddsBout; key: string } | null => {
        const x = lastName(name), full = plain(name);
        if (!x) return null;
        const hit = all.find(({ f }) => plain(f.f1) === full || plain(f.f2) === full)
          ?? all.find(({ f }) => lastName(f.f1) === x || lastName(f.f2) === x);
        if (!hit) return null;
        const { c, f } = hit;
        const card = arc.cards[c.event] || (arc.cards[c.event] = { event: c.event, date: c.date, firstAt: now, lastAt: now, bouts: {} });
        const key = [f.f1, f.f2].map(lastName).sort().join('|');
        const bout = card.bouts[key] || (card.bouts[key] = { f1: f.f1, f2: f.f2 });
        if (f.scheduledRounds) bout.scheduledRounds = f.scheduledRounds;
        return { card, bout, key };
      };

      // Each source is stored per fighter; gather each bout's fighters together first.
      type Group = { card: FightOddsCard; bout: FightOddsBout; mov: MovPrice; rmov: RoundMovPrice; dist: DistPrice | null };
      const groups = new Map<string, Group>();
      const groupOf = (name: string): Group | null => {
        const hit = boutOf(name);
        if (!hit) return null;
        const id = `${hit.card.event}|${hit.key}`;
        return groups.get(id) || groups.set(id, { card: hit.card, bout: hit.bout, mov: {}, rmov: {}, dist: null }).get(id)!;
      };
      const obj = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, any> : {});
      for (const [name, p] of Object.entries(obj(raw[MOV_KEY]))) {
        if (!p || typeof p !== 'object') continue;
        const g = groupOf(name); if (g) g.mov[name] = { ko: p.ko ?? null, sub: p.sub ?? null, dec: p.dec ?? null };
      }
      for (const [name, p] of Object.entries(obj(raw[RMOV_KEY]))) {
        if (!p || typeof p !== 'object') continue;
        const g = groupOf(name); if (g) g.rmov[name] = p;
      }
      for (const [name, p] of Object.entries(obj(raw[DIST_KEY]))) {
        if (!p || typeof p !== 'object' || (p.yes == null && p.no == null)) continue;
        const g = groupOf(name); if (g && !g.dist) g.dist = { yes: p.yes ?? null, no: p.no ?? null };
      }

      // Moneylines: full-name matches only. This store keeps every fighter it ever saw,
      // so a last-name match could fold a past fighter's price into tonight's bout.
      const ml = obj(raw[ML_KEY]);
      const mlOf = (n: string): number | null => {
        const full = plain(n);
        for (const [k, v] of Object.entries(ml)) if (plain(k) === full && Number.isFinite(Number(v)) && Number(v) !== 0) return Number(v);
        return null;
      };
      for (const c of cards) for (const f of c.fighters!) {
        const a = mlOf(f.f1), b = mlOf(f.f2);
        if (a == null && b == null) continue;
        const hit = boutOf(f.f1);
        if (!hit || hit.bout.f1 !== f.f1) continue;
        const pts = hit.bout.ml || (hit.bout.ml = []);
        const lastPt = pts[pts.length - 1];
        if (lastPt && lastPt[1] === a && lastPt[2] === b) continue;
        pts.push([now, a, b]);
        if (pts.length > ML_MAX_POINTS) pts.splice(1, pts.length - ML_MAX_POINTS); // keep the opener
        hit.card.lastAt = now;
        changed = true;
      }

      for (const g of groups.values()) {
        let any = false;
        if (Object.keys(g.mov).length) { const r = keep(g.bout.mov, g.mov, now); g.bout.mov = r.kept; any ||= r.changed; }
        if (Object.keys(g.rmov).length) { const r = keep(g.bout.rmov, g.rmov, now); g.bout.rmov = r.kept; any ||= r.changed; }
        if (g.dist) { const r = keep(g.bout.dist, g.dist, now); g.bout.dist = r.kept; any ||= r.changed; }
        if (any) { g.card.lastAt = now; changed = true; }
      }

      if (!changed) return;
      const ids = Object.keys(arc.cards);
      if (ids.length > MAX_CARDS) {
        ids.sort((a, b) => arc.cards[a].lastAt - arc.cards[b].lastAt);
        for (const id of ids.slice(0, ids.length - MAX_CARDS)) delete arc.cards[id];
      }
      await chrome.storage.local.set({ [FIGHT_ODDS_ARCHIVE_KEY]: arc });
    } catch (e) {
      console.warn('[Fight odds archive] save failed:', e instanceof Error ? e.message : String(e));
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Fold in a few seconds after any of the three DK prices (or the card) change. */
export function watchFightOdds(): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (!SOURCE_KEYS.some(k => k in changes) && !('upcoming_ufc_card' in changes)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; void syncFightOddsArchive(); }, 3000);
  });
}
