// GLOW-UP 594 — card-night capture.
// Every card night since 579 broke somewhere the cloud couldn't see: it can't reach
// ufcstats.com (http only) or ufc.com, so each fix was written from a guess at what
// the laptop had read (Fight night frozen at 2/14, RND rows, the scorecard reader on
// 5-round cards). This keeps a copy of each UFCStats event / fight page and each
// ufc.com scorecards page and image the laptop reads around a card, saved only when
// the content changed, in IndexedDB. ⋯ More > 🎬 Save card capture (and Card week's
// backup step) write it to Downloads/ufc_project_v2/captures/, where a cloud thread
// can read it, and dev/card_night_replay.mjs replays it: what each parser made of
// every copy, in time order, and anything that looks wrong.
//
// Shared by the service worker and the analyzer page (same extension origin, so the
// same database). Every call swallows its own errors: a capture never breaks a read.

export const CAPTURE_DB = 'ufc_card_capture';
const STORE = 'pages';
/** Captures from more than this long ago are dropped on the next write. */
const KEEP_MS = 10 * 86_400_000;
/** Total kept, oldest dropped first (a card night is ~300-600 copies). */
const MAX_ROWS = 4000;
/** From 12 h before the card's date to 40 h after it (the morning-after settle). */
const BEFORE_MS = 12 * 3_600_000;
const AFTER_MS = 40 * 3_600_000;

export interface CapturedPage {
  id?: number;
  url: string;
  at: number;
  /** 'html' for pages, 'image' for scorecard images (data: URL in body). */
  type: 'html' | 'image';
  hash: string;
  body: string;
}

export interface CaptureFile {
  __ufcCardCapture: true;
  version: 1;
  exportedAt: string;
  cards: Array<{ event: string; date: string; url?: string }>;
  pages: CapturedPage[];
}

/** The pages worth keeping: a card's UFCStats event and fight pages, ufc.com's
 *  scorecards list, its scorecards articles and their images. Not fighter pages
 *  (thousands of history reads that say nothing about card night). */
export function captureWanted(url: string): boolean {
  return /ufcstats\.com\/(event-details|fight-details)\//i.test(url)
    || /ufc\.com\/scorecards\b/i.test(url)
    || /ufc\.com\/news\/[^?#]*scorecards/i.test(url);
}

/** FNV-1a over the text: cheap, and only used to skip unchanged copies. */
function hashText(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${s.length}:${(h >>> 0).toString(16)}`;
}

let _db: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (!_db) {
    _db = new Promise<IDBDatabase>((res, rej) => {
      const req = indexedDB.open(CAPTURE_DB, 1);
      req.onupgradeneeded = () => {
        const s = req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        s.createIndex('url', 'url');
        s.createIndex('at', 'at');
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    _db.catch(() => { _db = null; });
  }
  return _db;
}

const done = (req: IDBRequest): Promise<unknown> => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

type CardRef = { event: string; date: string; url?: string };
let _cards: { at: number; cards: CardRef[] } | null = null;
/** The current and last finished card (read from storage at most once a minute). */
async function captureCards(): Promise<CardRef[]> {
  if (_cards && Date.now() - _cards.at < 60_000) return _cards.cards;
  const raw = await chrome.storage.local.get(['upcoming_ufc_card', 'last_completed_ufc_card']);
  const cards = ([raw.upcoming_ufc_card, raw.last_completed_ufc_card] as Array<Partial<CardRef> | undefined>)
    .filter((c): c is CardRef => !!c && typeof c.event === 'string' && typeof c.date === 'string')
    .map(c => ({ event: c.event, date: c.date, ...(c.url ? { url: c.url } : {}) }));
  _cards = { at: Date.now(), cards };
  return cards;
}

/** A card's date as local midnight. UFCStats writes "October 24, 2026" (or "Oct. 4, 2026",
 *  whose period V8 won't parse); an ISO date works too. */
export function cardDayMs(date: string): number {
  if (/^\d{4}-\d{2}-\d{2}/.test(date)) return Date.parse(`${date.slice(0, 10)}T00:00:00`);
  return Date.parse(date.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./gi, '$1'));
}

/** Whether now is inside a card's window (its date read as local midnight). */
export function inCaptureWindow(cards: CardRef[], now = Date.now()): boolean {
  return cards.some(c => {
    const day = cardDayMs(c.date);
    return Number.isFinite(day) && now >= day - BEFORE_MS && now <= day + 24 * 3_600_000 + AFTER_MS;
  });
}

const _last = new Map<string, string>();
/** Keep a copy of a page the laptop just read, if it's a card-night page, inside
 *  a card's window, and different from the last copy of the same address. A Blob
 *  is a scorecard image (whatever host serves it), kept without the address check. */
export async function capturePage(url: string, body: string | Blob): Promise<void> {
  try {
    if (typeof indexedDB === 'undefined' || (typeof body === 'string' && !captureWanted(url))) return;
    if (!inCaptureWindow(await captureCards())) return;
    let type: CapturedPage['type'] = 'html';
    let text: string;
    if (typeof body === 'string') text = body;
    else {
      type = 'image';
      const buf = new Uint8Array(await body.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      text = `data:${body.type || 'image/png'};base64,${btoa(bin)}`;
    }
    const hash = hashText(text);
    if (_last.get(url) === hash) return;
    const db = await openDb();
    // The worker restarts often, so the last copy of this address comes from the database.
    const prior = await done(db.transaction(STORE).objectStore(STORE).index('url').getAll(IDBKeyRange.only(url))) as CapturedPage[];
    _last.set(url, hash);
    if (prior.length && prior[prior.length - 1].hash === hash) return;
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.add({ url, at: Date.now(), type, hash, body: text } satisfies CapturedPage);
    // Drop what's past keeping, then the oldest past the cap.
    const old = await done(store.index('at').getAllKeys(IDBKeyRange.upperBound(Date.now() - KEEP_MS))) as IDBValidKey[];
    for (const k of old) store.delete(k);
    const n = await done(store.count()) as number;
    if (n > MAX_ROWS) {
      const extra = await done(store.getAllKeys(null, n - MAX_ROWS)) as IDBValidKey[];
      for (const k of extra) store.delete(k);
    }
  } catch (e) {
    console.warn('[Card capture] save failed:', e instanceof Error ? e.message : String(e));
  }
}

/** Everything kept, oldest first, for the download. */
export async function exportCapture(): Promise<CaptureFile> {
  let pages: CapturedPage[] = [];
  try {
    const db = await openDb();
    pages = (await done(db.transaction(STORE).objectStore(STORE).getAll()) as CapturedPage[]).sort((a, b) => a.at - b.at);
  } catch { /* nothing kept */ }
  _cards = null;
  return { __ufcCardCapture: true, version: 1, exportedAt: new Date().toISOString(), cards: await captureCards().catch(() => []), pages };
}
