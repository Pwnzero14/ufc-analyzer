// 914 — Refresh past cards' fighters on their own.
//
// fetchFromUFCStats only runs for fighters on the current board, so a fighter's cached
// UFCStats copy stays as it was before his fight until he is on a board again. Leans never
// see it (he is fetched fresh when he comes back), but everything that reads the cache
// for past cards does: the Dossier, ⟳ Repair from Cache, the brain's weekly fighter
// rebuild. On 11-25 the copies of 148 fighters from the last few cards were behind, and
// the only fix was pasting window.refetchFighters([...]) in the console.
//
// From 914 the laptop's analyzer does it itself: a few minutes after the board loads it
// picks the fighters with a settled result on a recent card whose cached copy has no
// fight from that card, and fetches them one at a time (UFCStats serves a proof-of-work
// challenge, so never in parallel), a limited number per page load. A fighter UFCStats
// still has nothing new for is not tried again for three days. Pure, so it can be
// checked without Chrome.
//
// 1094: no more console pastes. The 60-day window left every older card's fighters
// behind (54 of the 68 the brain's weekly check listed on 12-03), so the window now
// reaches back a year, the laptop keeps going in rounds until the list is empty, and a
// fighter UFCStats keeps having nothing new for waits longer each time (3, 6, 12, 24,
// then 30 days) instead of costing a fetch every three days for good.

export interface StaleRosterInput {
  /** prop_archive_v1 rows: fighter, date (the card's day), result. */
  archive: unknown;
  /** Newest fight date (YYYY-MM-DD) in each fighter's cached copy, by match key; absent
   *  when the fighter has no cached copy. */
  newestCached: Map<string, string>;
  /** When each fighter was last tried by this job (ms), by match key. */
  tried: Record<string, number>;
  /** The fighter's match key (the same normalising the cache key uses). */
  keyOf: (name: string) => string;
  now: number;
  /** Cards older than this many days are left alone. */
  lookbackDays?: number;
  /** Most fighters to return. */
  max?: number;
  /** Don't retry a fighter tried within this many hours. */
  retryHours?: number;
  /** 1094: tries in a row that found nothing new, by match key. Each one doubles the wait. */
  misses?: Record<string, number>;
}

/** 1094: hours to wait before trying a fighter again after `misses` empty tries in a row. */
export function retryWaitHours(misses: number, baseHours = 72): number {
  const n = Math.max(0, Math.floor(Number(misses) || 0));
  return Math.min(30 * 24, baseHours * 2 ** Math.max(0, n - 1));
}

export interface StaleFighter { name: string; key: string; cardDay: string; cachedThrough: string }

/** A card date in a stored form (ISO time at the card's local midnight, or YYYY-MM-DD)
 *  as YYYY-MM-DD; '' when it does not parse. */
function dayOf(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : '';
}

const DAY = 86_400_000;

/** Fighters whose cached copy is behind a card they have a settled result on, newest card
 *  first. A day of slack either side covers archive dates stored at local midnight in UTC. */
export function staleRoster(inp: StaleRosterInput): StaleFighter[] {
  const lookback = inp.lookbackDays ?? 60;
  const max = inp.max ?? 25;
  const baseHours = inp.retryHours ?? 72;
  const today = new Date(inp.now).toISOString().slice(0, 10);
  const oldest = new Date(inp.now - lookback * DAY).toISOString().slice(0, 10);
  const best = new Map<string, { name: string; day: string }>();
  for (const r of (Array.isArray(inp.archive) ? inp.archive : []) as Array<Record<string, unknown>>) {
    if (!r || r['result'] == null || !Number.isFinite(Number(r['result'])) || r['dismissed']) continue;
    const name = String(r['fighter'] || '').trim();
    if (!name) continue;
    const day = dayOf(r['date']);
    if (!day || day < oldest || day >= today) continue;
    const key = inp.keyOf(name);
    if (!key) continue;
    const prev = best.get(key);
    if (!prev || day > prev.day) best.set(key, { name, day });
  }
  const out: StaleFighter[] = [];
  for (const [key, { name, day }] of best) {
    const cached = inp.newestCached.get(key);
    if (!cached) continue; // never fetched: not a copy that fell behind
    if (Date.parse(day) - Date.parse(cached) <= DAY) continue;
    const at = Number(inp.tried[key]);
    if (Number.isFinite(at) && inp.now - at < retryWaitHours(Number(inp.misses?.[key]) || 0, baseHours) * 3_600_000) continue;
    out.push({ name, key, cardDay: day, cachedThrough: cached });
  }
  out.sort((a, b) => b.cardDay.localeCompare(a.cardDay) || a.name.localeCompare(b.name));
  return out.slice(0, max);
}
