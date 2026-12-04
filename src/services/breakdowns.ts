// ── GLOW-UP 615 · Breakdowns ────────────────────────────────────────────────
// YouTube breakdowns of the card, turned into notes per fight.
//
//   1. Links: he pastes a video's link (laptop or phone). They live under the
//      card in BD_LINKS_KEY, item by item, so the phone's outbox merges them like
//      bets (an add on the phone never drops one the laptop added).
//   2. Transcripts: the laptop opens each video muted in a background tab, has
//      the player load its English captions, keeps them, and closes the tab.
//      YouTube's caption files need a token only its own player makes, so this is
//      the reliable way in. The text is saved beside the project in
//      Downloads/ufc_project_v2/breakdowns/transcripts/<video>.txt with the card's
//      roster in breakdowns/card.json, where a Claude session reads them.
//   3. Notes: Claude reads every transcript and writes breakdowns/notes.json
//      (the ufc-breakdowns skill). The project folder is the extension's folder,
//      so the background reads that file, keeps each card's notes in
//      BD_NOTES_KEY and the analyzer shows them: a chip on the fighter's card, a
//      mark on the Best Picks row when the analysts lean the same way or the
//      other way, and the 📺 Breakdowns window.
//
// The analysts' notes don't move a lean. Their stat signals are what each
// analyst's read implies for the props, kept with the card so they can be graded
// against results before they ever earn a say in the model. The one exception
// (GLOW-UP 629, MODEL v74) is a fight's `scout` reads, from the FightingStats
// matchup reports: those nudge the matching lean's confidence (analyzer.ts,
// applyScoutToFighter).
import { fnNormName, propTypesFor, archiveResult } from './fight-night.js';
import { SCOUT_AGREE_CONF, SCOUT_AGAINST_CONF } from '../config/index.js';
import { lwSameFighter, lwCardFrom, buildObservations } from './line-watch.js';
import type { LwBook, LwObs } from './line-watch.js';
import { cardWeekKey, cardEventName, cardDateMs } from './card-week.js';
import type { StoredCard } from './card-week.js';

export const BD_LINKS_KEY = 'breakdown_links_v1';
export const BD_STATUS_KEY = 'breakdown_status_v1';
export const BD_NOTES_KEY = 'breakdown_notes_v1';
/** Where Claude writes the notes, inside the project (= extension) folder. */
export const BD_NOTES_FILE = 'breakdowns/notes.json';
/** chrome.downloads paths, relative to Downloads (the project lives in Downloads/ufc_project_v2). */
export const BD_DOWNLOAD_DIR = 'ufc_project_v2/breakdowns';
/** A failed capture is tried again after this long, at most BD_MAX_TRIES times in all. */
export const BD_RETRY_MS = 30 * 60_000;
export const BD_MAX_TRIES = 3;
/** Cards of notes kept (newest first). */
export const BD_KEEP_CARDS = 12;

export interface BdCard { event: string; date: string; key: string; bouts: Array<{ f1: string; f2: string; rounds: number }> }
/** The upcoming card as the breakdowns file it: the same key the fight night tracker uses. */
export function bdCardOf(raw: unknown): BdCard | null {
  let c = raw as StoredCard;
  if (typeof raw === 'string') { try { c = JSON.parse(raw) as StoredCard; } catch { return null; } }
  if (!c || !c.event) return null;
  const event = cardEventName(c.event, c.fighters);
  const bouts = (c.fighters || []).filter(f => f && f.f1 && f.f2).map(f => ({ f1: f.f1, f2: f.f2, rounds: f.scheduledRounds === 5 ? 5 : 3 }));
  return { event, date: String(c.date || ''), key: cardWeekKey(event), bouts };
}

export type BdStat = 'fp' | 'ss' | 'ss_r1' | 'td' | 'ft' | 'ctrl' | 'kd';
export const BD_STATS: BdStat[] = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl', 'kd'];
export const BD_STAT_LABEL: Record<BdStat, string> = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ft: 'FT', ctrl: 'CTRL', kd: 'KD' };

/** `again` (GLOW-UP 618): when he last asked for another try (RETRY, or adding the link again). */
export interface BdLink { id: string; url: string; at: number; by: 'laptop' | 'phone' | 'notes'; event?: string; again?: number }
/** cardKey → videoId → link */
export type BdLinks = Record<string, Record<string, BdLink>>;
export interface BdStatus {
  state: 'saved' | 'failed' | 'working';
  at: number; tries: number;
  title?: string; channel?: string; published?: string; secs?: number; chars?: number;
  captions?: string; file?: string; err?: string;
}
export type BdStatuses = Record<string, BdStatus>;

export interface BdSource { id: string; name: string; title?: string; video?: string; published?: string; mins?: number }
export interface BdPick { src: string; pick: string | null; method?: string; conf?: 'low' | 'lean' | 'solid'; note?: string }
export interface BdSignal {
  /** null: the fight's own stat (fight time). */
  fighter: string | null;
  stat: BdStat;
  dir: 'over' | 'under' | 'split';
  /** Sources behind this direction, of the sources that covered the fight. */
  n: number; of: number;
  why?: string;
}
/**
 * GLOW-UP 629 · a scouting read (FightingStats matchup reports, kept in the
 * private brain) on one prop. Unlike the analysts' signals these DO move the
 * model: services/scout.ts nudges the matching lean's confidence.
 */
export interface BdScout {
  /** null: the fight's own stat (fight time). */
  fighter: string | null;
  stat: BdStat;
  dir: 'over' | 'under';
  why?: string;
}
export interface BdScoutSource { id: string; name: string; asOf?: string }
export interface BdFight {
  f1: string; f2: string;
  /** 629: scouting reads on this fight's props (see BdScout). */
  scout?: BdScout[];
  status?: 'on' | 'off';
  /** The winner every covering source picked, or null when they split. */
  consensus?: string | null;
  agree?: number; of?: number;
  picks: BdPick[];
  read?: string;
  signals: BdSignal[];
  line?: string;
}
export interface BdNotes {
  v: 1;
  card: { event: string; date?: string; key: string };
  /** When the notes were written (ISO). A new value replaces the card's notes. */
  at: string;
  by?: string;
  sources: BdSource[];
  /** 629: where the fights' scout reads come from. */
  scoutSource?: BdScoutSource;
  fights: BdFight[];
  /** 1091: set when these notes were carried over from the same card under its earlier main event. */
  carried?: BdCarried;
}
/** 1091: where carried-over notes came from, and the fights left behind (not on the card anymore). */
export interface BdCarried { from: string; fromEvent: string; at: string; dropped: Array<{ f1: string; f2: string }> }
export type BdNotesStore = Record<string, BdNotes & { importedAt?: number }>;

/** The 11-character video id in any YouTube link (watch, youtu.be, live, shorts, embed), or a bare id. */
export function youtubeId(input: string): string | null {
  const s = String(input || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] || null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v');
    if (!id) {
      const m = u.pathname.match(/^\/(?:live|shorts|embed|v)\/([^/?#]+)/);
      id = m ? m[1] : null;
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export const bdWatchUrl = (id: string): string => `https://www.youtube.com/watch?v=${id}`;

/** The card's links, newest first. */
export function bdLinksFor(raw: unknown, cardKey: string): BdLink[] {
  const all = raw && typeof raw === 'object' ? (raw as BdLinks)[cardKey] : null;
  if (!all || typeof all !== 'object') return [];
  return Object.values(all).filter(l => l && typeof l.id === 'string').sort((a, b) => (b.at || 0) - (a.at || 0));
}

/** Adds a link to the card (a no-op when it's already there). */
export function bdAddLink(raw: unknown, cardKey: string, link: BdLink): BdLinks {
  const all: BdLinks = raw && typeof raw === 'object' ? { ...(raw as BdLinks) } : {};
  const card = { ...(all[cardKey] || {}) };
  if (!card[link.id]) card[link.id] = link;
  all[cardKey] = card;
  return all;
}

export function bdRemoveLink(raw: unknown, cardKey: string, id: string): BdLinks {
  const all: BdLinks = raw && typeof raw === 'object' ? { ...(raw as BdLinks) } : {};
  const card = { ...(all[cardKey] || {}) };
  delete card[id];
  if (Object.keys(card).length) all[cardKey] = card; else delete all[cardKey];
  return all;
}

/** When he last asked for this link to be read: added, or asked again (618). */
export const bdAskedAt = (link: BdLink): number => Math.max(Number(link.at) || 0, Number(link.again) || 0);

/** 618: a link he asked for again after its last try starts over with a full set of tries. */
export function bdAskedAgain(link: BdLink, st: BdStatus | undefined): boolean {
  return !!st && st.state !== 'saved' && bdAskedAt(link) > (Number(st.at) || 0);
}

/** 618: asks for another try at a link that's already on the card (RETRY on the phone, or pasting it again). */
export function bdAskAgain(raw: unknown, cardKey: string, id: string, now: number): BdLinks | null {
  const all: BdLinks = raw && typeof raw === 'object' ? { ...(raw as BdLinks) } : {};
  const card = all[cardKey];
  if (!card || !card[id]) return null;
  all[cardKey] = { ...card, [id]: { ...card[id], again: now } };
  return all;
}

/** Links still waiting for a transcript: never tried, asked for again since the last try (618), or failed a while ago with tries left. */
export function bdPending(links: unknown, status: unknown, now: number, cards?: string[]): Array<{ card: string; link: BdLink }> {
  const st = (status && typeof status === 'object' ? status : {}) as BdStatuses;
  const out: Array<{ card: string; link: BdLink }> = [];
  for (const [card, items] of Object.entries((links && typeof links === 'object' ? links : {}) as BdLinks)) {
    if (cards && !cards.includes(card)) continue;
    for (const link of Object.values(items || {})) {
      if (!link || !link.id) continue;
      const s = st[link.id];
      if (!s) { out.push({ card, link }); continue; }
      if (s.state === 'saved') continue;
      if (bdAskedAgain(link, s)) { out.push({ card, link }); continue; }
      // A capture cut off by a reload is left 'working'; after the retry wait it counts as failed.
      if (s.tries >= BD_MAX_TRIES || now - s.at < BD_RETRY_MS) continue;
      out.push({ card, link });
    }
  }
  return out.sort((a, b) => a.link.at - b.link.at);
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** True for a notes file in the shape the skill writes. */
export function isBdNotes(v: unknown): v is BdNotes {
  const d = v as BdNotes | null;
  if (!d || d.v !== 1 || !d.card || !isStr(d.card.key) || !isStr(d.card.event) || !isStr(d.at)) return false;
  if (!Array.isArray(d.sources) || !Array.isArray(d.fights)) return false;
  return d.fights.every(f => f && isStr(f.f1) && isStr(f.f2) && Array.isArray(f.picks) && Array.isArray(f.signals)
    && f.signals.every(s => s && BD_STATS.includes(s.stat) && (s.dir === 'over' || s.dir === 'under' || s.dir === 'split') && Number.isFinite(s.n) && Number.isFinite(s.of)));
}

/** Problems in a notes file, in plain words (empty when it's fine). For the skill's check script. */
export function bdNotesProblems(v: unknown): string[] {
  const out: string[] = [];
  const d = v as BdNotes | null;
  if (!d || typeof d !== 'object') return ['not a JSON object'];
  if (d.v !== 1) out.push('v must be 1');
  if (!d.card || !isStr(d.card.key) || !isStr(d.card.event)) out.push('card needs event and key');
  if (!isStr(d.at) || !Number.isFinite(Date.parse(d.at))) out.push('at must be an ISO time');
  if (!Array.isArray(d.sources) || !d.sources.length) out.push('sources is empty');
  const srcIds = new Set((d.sources || []).map(s => s && s.id));
  (d.fights || []).forEach((f, i) => {
    const where = `fight ${i + 1} (${f?.f1 || '?'} vs ${f?.f2 || '?'})`;
    if (!f || !isStr(f.f1) || !isStr(f.f2)) { out.push(`${where}: f1 and f2 are required`); return; }
    if (!Array.isArray(f.picks)) out.push(`${where}: picks must be a list`);
    for (const p of f.picks || []) if (!srcIds.has(p.src)) out.push(`${where}: pick from unknown source "${p.src}"`);
    if (!Array.isArray(f.signals)) { out.push(`${where}: signals must be a list`); return; }
    for (const s of f.signals) {
      if (!BD_STATS.includes(s.stat)) out.push(`${where}: unknown stat "${s.stat}"`);
      if (s.dir !== 'over' && s.dir !== 'under' && s.dir !== 'split') out.push(`${where}: dir must be over, under or split`);
      if (!(s.n >= 0 && s.of >= 1 && s.n <= s.of)) out.push(`${where}: n/of must be counts with n ≤ of`);
      if (s.fighter != null && fnNormName(s.fighter) !== fnNormName(f.f1) && fnNormName(s.fighter) !== fnNormName(f.f2)) out.push(`${where}: signal names ${s.fighter}, who isn't in this fight`);
      if (s.stat === 'ft' && s.fighter != null) out.push(`${where}: an FT signal is the fight's, so fighter must be null`);
    }
    // 629: scout reads.
    if (f.scout != null && !Array.isArray(f.scout)) out.push(`${where}: scout must be a list`);
    for (const s of Array.isArray(f.scout) ? f.scout : []) {
      if (!s || !BD_STATS.includes(s.stat)) { out.push(`${where}: scout read with unknown stat "${s?.stat}"`); continue; }
      if (s.dir !== 'over' && s.dir !== 'under') out.push(`${where}: a scout read's dir must be over or under`);
      if (s.stat === 'ft' ? s.fighter != null : !isStr(s.fighter)) out.push(`${where}: a scout read needs its fighter (null only for FT)`);
      else if (s.fighter != null && fnNormName(s.fighter) !== fnNormName(f.f1) && fnNormName(s.fighter) !== fnNormName(f.f2)) out.push(`${where}: scout read names ${s.fighter}, who isn't in this fight`);
    }
  });
  if (d.fights?.some(f => Array.isArray(f?.scout) && f.scout.length) && !(d.scoutSource && isStr(d.scoutSource.name))) out.push('scout reads need scoutSource (its name)');
  if (!out.length && !isBdNotes(d)) out.push('shape check failed');
  return out;
}

/** Keeps the new notes for their card (newest BD_KEEP_CARDS cards). `changed` false when they're already in. */
export function bdMergeNotes(stored: unknown, doc: BdNotes, now = Date.now()): { notes: BdNotesStore; changed: boolean } {
  const cur = (stored && typeof stored === 'object' ? stored : {}) as BdNotesStore;
  const had = cur[doc.card.key];
  if (had && had.at === doc.at) return { notes: cur, changed: false };
  const next: BdNotesStore = { ...cur, [doc.card.key]: { ...doc, importedAt: now } };
  const keep = Object.entries(next).sort((a, b) => (b[1].importedAt || 0) - (a[1].importedAt || 0)).slice(0, BD_KEEP_CARDS);
  return { notes: Object.fromEntries(keep), changed: true };
}

/** The notes' sources joined to the card's links (by 'notes'), so the window lists them. Null when nothing's new. */
export function bdSourceLinks(raw: unknown, doc: BdNotes, now: number): BdLinks | null {
  let out: BdLinks | null = null;
  for (const s of doc.sources) {
    const id = s.video ? youtubeId(s.video) : null;
    if (!id) continue;
    if (bdLinksFor(out ?? raw, doc.card.key).some(l => l.id === id)) continue;
    out = bdAddLink(out ?? raw, doc.card.key, { id, url: bdWatchUrl(id), at: now, by: 'notes', event: doc.card.event });
  }
  return out;
}

const same = (a: string, b: string): boolean => {
  const x = fnNormName(a), y = fnNormName(b);
  return !!x && !!y && (x === y || lwSameFighter(x, y));
};

/** The notes' fight for a fighter on the card. */
export function bdFightFor(doc: BdNotes | null | undefined, name: string): BdFight | null {
  if (!doc) return null;
  return doc.fights.find(f => same(f.f1, name) || same(f.f2, name)) || null;
}

/**
 * 629: the scout read on a fighter's stat (FT: his fight's), or null. Malformed
 * entries are skipped rather than trusted, since this one moves a lean.
 */
export function bdScoutFor(doc: BdNotes | null | undefined, name: string, stat: string): BdScout | null {
  const f = bdFightFor(doc, name);
  if (!f || f.status === 'off' || !Array.isArray(f.scout)) return null;
  return f.scout.find(s => s && s.stat === stat && (s.dir === 'over' || s.dir === 'under')
    && (stat === 'ft' ? s.fighter == null : typeof s.fighter === 'string' && same(s.fighter, name))) || null;
}

/** A fighter's signals in his fight, then the fight's own (fight time). */
export function bdSignalsFor(doc: BdNotes | null | undefined, name: string): BdSignal[] {
  const f = bdFightFor(doc, name);
  if (!f) return [];
  return [...f.signals.filter(s => s.fighter != null && same(s.fighter, name)), ...f.signals.filter(s => s.fighter == null)];
}

export interface BdVerdict { tone: 'agree' | 'against' | 'split'; n: number; of: number; why?: string; signal: BdSignal }
/**
 * What the breakdowns say about one pick: the fighter's signal on that stat (the
 * fight's for fight time), against the pick's side. Null when they say nothing.
 */
export function bdPickVerdict(doc: BdNotes | null | undefined, name: string, stat: string, dir: 'over' | 'under'): BdVerdict | null {
  const f = bdFightFor(doc, name);
  if (!f || f.status === 'off') return null;
  const s = f.signals.find(x => x.stat === stat && (stat === 'ft' ? x.fighter == null : x.fighter != null && same(x.fighter, name)));
  if (!s) return null;
  if (s.dir === 'split') return { tone: 'split', n: s.n, of: s.of, why: s.why, signal: s };
  return { tone: s.dir === dir ? 'agree' : 'against', n: s.n, of: s.of, why: s.why, signal: s };
}

/**
 * GLOW-UP 617: two or more breakdowns lean this pick's way and none the other
 * (a breakdown lean, as in 616). Null otherwise. Display and filtering only.
 */
export function bdBacks(doc: BdNotes | null | undefined, name: string, stat: string, dir: 'over' | 'under'): BdVerdict | null {
  const v = bdPickVerdict(doc, name, stat, dir);
  return v && v.tone === 'agree' && v.n >= BD_LEAN_MIN ? v : null;
}

const pad = (n: number): string => String(n).padStart(2, '0');
export function bdClock(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/** YouTube's json3 caption events → timestamped paragraphs of about `size` characters. */
export function bdParagraphs(events: Array<{ tStartMs?: number; segs?: Array<{ utf8?: string }> }>, size = 900): string {
  const out: string[] = [];
  let cur = '', st = 0;
  for (const ev of events || []) {
    if (!ev || !Array.isArray(ev.segs)) continue;
    const t = ev.segs.map(s => s?.utf8 || '').join('').replace(/\n/g, ' ').replace(/\[(?:music|applause|laughter)\]/gi, '').trim();
    if (!t) continue;
    if (!cur) { st = Math.floor((ev.tStartMs || 0) / 1000); cur = t; continue; }
    cur += ' ' + t;
    if (cur.length > size) { out.push(`[${bdClock(st)}] ${cur.replace(/\s+/g, ' ')}`); cur = ''; }
  }
  if (cur) out.push(`[${bdClock(st)}] ${cur.replace(/\s+/g, ' ')}`);
  return out.join('\n');
}

export interface BdMeta { title?: string; channel?: string; published?: string; secs?: number; captions?: string }
/** The saved transcript file: a short header Claude reads first, then the text. */
export function bdTranscriptFile(id: string, meta: BdMeta, card: { event: string; date?: string; key: string } | null, body: string, savedAt: number): string {
  const lines = [
    '# UFC Analyzer breakdown transcript (GLOW-UP 615)',
    `video: ${id}`,
    `url: ${bdWatchUrl(id)}`,
    `title: ${meta.title || ''}`,
    `channel: ${meta.channel || ''}`,
    `published: ${meta.published || ''}`,
    `length: ${meta.secs ? bdClock(meta.secs) : ''}`,
    `card: ${card ? `${card.event}${card.date ? ` (${card.date})` : ''} [${card.key}]` : ''}`,
    `captions: ${meta.captions || ''}`,
    `saved: ${new Date(savedAt).toISOString()}`,
    '---',
  ];
  return `${lines.join('\n')}\n${body}\n`;
}


// ── GLOW-UP 616 · Breakdown leans ───────────────────────────────────────────
// A call two or more breakdowns make, with none of them going the other way,
// becomes a lean of its own, so its record can be kept:
//   · a stat signal with n ≥ 2 (over or under; a split never counts)
//   · a winner, when two or more sources picked the same fighter and none the other
// Before the card each lean is shown against the line posted now. When the line
// refresh stops (just before the first bell) the background locks the card's
// leans: the line each will be graded at (Underdog first, then PrizePicks, Pick6,
// Betr, DK), the model's own read of the same prop and the winner's price. After
// the card they're graded from the archive like the ledgers, and the record
// builds across cards: overall, by stat, and when the model read it the other way.
export const BD_LEANS_KEY = 'breakdown_leans_v1';
export const BD_LEAN_MIN = 2;
const BD_KEEP_LEAN_CARDS = 30;
const LEAN_BOOKS: LwBook[] = ['ud', 'pp', 'p6', 'betr', 'dk'];
const LEAN_BOOK_LABEL: Record<LwBook, string> = { ud: 'UD', pp: 'PP', p6: 'P6', betr: 'BT', dk: 'DK' };

export interface BdLean {
  /** fighter|stat (fight time: f1|f2|ft), stable across rebuilds of the notes. */
  id: string;
  f1: string; f2: string;
  /** The fighter the lean is on; null for fight time. */
  fighter: string | null;
  /** A stat, or 'ml' for the winner. */
  stat: BdStat | 'ml';
  dir: 'over' | 'under';
  n: number; of: number;
  why?: string;
  /** The line it's graded at (null for the winner) and where it came from. */
  line: number | null; book: string | null;
  /** The winner's moneyline when locked. */
  odds?: number | null;
  /** The model's read of the same prop when locked (the newest lean snapshot). */
  model?: { lean: 'over' | 'under'; conf: number } | null;
  result?: 'hit' | 'miss' | 'void';
  actual?: number | null;
  /** 674: what it read before the archive was corrected (set on a re-grade). */
  regradedFrom?: { result: 'hit' | 'miss' | 'void'; actual: number | null };
}
export interface BdLeanCard {
  v: 1;
  card: { event: string; date?: string; key: string };
  /** Set when the line refresh stopped: from then on nothing changes but the results. */
  lockedAt: number | null;
  leans: BdLean[];
}
export type BdLeanStore = Record<string, BdLeanCard>;

const ML_STAT = 'ml' as const;
const bdLeanId = (f: BdFight, fighter: string | null, stat: string): string =>
  `${fighter ? fnNormName(fighter) : `${fnNormName(f.f1)}|${fnNormName(f.f2)}`}|${stat}`;

/** The leans in a card's notes, without lines yet. */
export function bdConsensusLeans(doc: BdNotes | null | undefined): BdLean[] {
  if (!doc) return [];
  const out: BdLean[] = [];
  for (const f of doc.fights) {
    if (f.status === 'off') continue;
    const of = f.of ?? f.picks.length;
    // The winner: two or more for one fighter, none for the other.
    const forA = f.picks.filter(p => p.pick && same(p.pick, f.f1)).length;
    const forB = f.picks.filter(p => p.pick && same(p.pick, f.f2)).length;
    const winner = forA >= BD_LEAN_MIN && !forB ? f.f1 : forB >= BD_LEAN_MIN && !forA ? f.f2 : null;
    if (winner) out.push({ id: bdLeanId(f, winner, ML_STAT), f1: f.f1, f2: f.f2, fighter: winner, stat: ML_STAT, dir: 'over', n: Math.max(forA, forB), of, why: 'picked to win', line: null, book: null });
    for (const sg of f.signals) {
      if (sg.dir === 'split' || sg.n < BD_LEAN_MIN) continue;
      const fighter = sg.stat === 'ft' ? null : sg.fighter;
      if (sg.stat !== 'ft' && !fighter) continue;
      out.push({ id: bdLeanId(f, fighter, sg.stat), f1: f.f1, f2: f.f2, fighter, stat: sg.stat, dir: sg.dir, n: sg.n, of: sg.of, why: sg.why, line: null, book: null });
    }
  }
  return out;
}

type AiSnap = { event?: string; capturedAt?: string; picks?: Array<{ fighter?: string; leans?: Record<string, { lean?: string; conf?: number; line?: number | null }> }> };
/** The model's read of a fighter's stat in the card's newest lean snapshot. */
export function bdModelRead(aiSnapshots: unknown, cardKey: string, keyOf: (event: string) => string, fighter: string, stat: string): { lean: 'over' | 'under'; conf: number } | null {
  const snaps = (Array.isArray(aiSnapshots) ? aiSnapshots : []) as AiSnap[];
  const snap = snaps.filter(x => x && x.event && keyOf(String(x.event)) === cardKey).sort((a, b) => String(b.capturedAt || '').localeCompare(String(a.capturedAt || '')))[0];
  const p = snap?.picks?.find(x => x.fighter && same(x.fighter, fighter));
  const l = p?.leans?.[stat];
  return l && (l.lean === 'over' || l.lean === 'under') ? { lean: l.lean, conf: Math.round(Number(l.conf) || 0) } : null;
}

/** The card's leans with the line each would be graded at now (and, when locking, the model's read and the price). */
export function bdLeansWithLines(doc: BdNotes | null | undefined, raw: Record<string, unknown>, opts: { keyOf?: (event: string) => string; withModel?: boolean } = {}): BdLean[] {
  return bdAttachLines(doc, bdConsensusLeans(doc), raw, opts);
}

/** Attaches to each lean the line it would be graded at now (and, when locking, the model's read and the price). */
export function bdAttachLines(doc: BdNotes | null | undefined, leans: BdLean[], raw: Record<string, unknown>, opts: { keyOf?: (event: string) => string; withModel?: boolean } = {}): BdLean[] {
  if (!leans.length) return leans;
  const lwCard = lwCardFrom(raw['upcoming_ufc_card']);
  const obs: LwObs[] = lwCard ? buildObservations(raw, lwCard) : [];
  const ml = (raw['fight_odds_moneyline'] || {}) as Record<string, number>;
  const lineFor = (fighters: string[], stat: string): { line: number; book: string } | null => {
    for (const b of LEAN_BOOKS) {
      const o = obs.find(x => x.b === b && x.s === stat && fighters.some(n => same(x.name, n) || x.f === fnNormName(n)));
      if (o) return { line: o.line, book: LEAN_BOOK_LABEL[b] };
    }
    return null;
  };
  for (const l of leans) {
    if (l.stat === ML_STAT) {
      const key = Object.keys(ml).find(k => same(k, l.fighter || ''));
      l.odds = key != null && Number.isFinite(Number(ml[key])) ? Number(ml[key]) : null;
    } else {
      const at = lineFor(l.fighter ? [l.fighter] : [l.f1, l.f2], l.stat);
      l.line = at?.line ?? null;
      l.book = at?.book ?? null;
    }
    if (opts.withModel && opts.keyOf && doc && l.stat !== ML_STAT) {
      const who = l.fighter ? [l.fighter] : [l.f1, l.f2];
      l.model = who.map(n => bdModelRead(raw['ai_lean_snapshots_v1'], doc.card.key, opts.keyOf!, n, l.stat)).find(Boolean) || null;
    }
  }
  return leans;
}

/** Locks a card's leans (once). Returns the next store, or null when nothing changed. */
export function bdLockLeans(store: unknown, doc: BdNotes, leans: BdLean[], now: number): BdLeanStore | null {
  const cur = (store && typeof store === 'object' ? store : {}) as BdLeanStore;
  if (cur[doc.card.key]?.lockedAt) return null;
  const next: BdLeanStore = { ...cur, [doc.card.key]: { v: 1, card: { ...doc.card }, lockedAt: now, leans } };
  const keep = Object.entries(next).sort((a, b) => (b[1].lockedAt || 0) - (a[1].lockedAt || 0)).slice(0, BD_KEEP_LEAN_CARDS);
  return Object.fromEntries(keep);
}

type ArchiveRow = { event?: string; fighter?: string; propType?: string; result?: number | null; date?: string };
// 674: a lean was graded once, from whatever the archive held at that moment, and
// never again. On 10-31 that froze fight-night reads the settle later put right:
// Alencar vs. Rodriguez read after R2, F8's zeros, Erosa vs. Lee at 15 minutes, the
// Santos swap. Now a card's graded leans follow the archive for BD_REGRADE_MS after
// they lock (the settle's own corrections land within 60 hours, Card week the
// morning after).
export const BD_REGRADE_MS = 7 * 24 * 3_600_000;
/** What a store needs: 'open' (leans still waiting on a result), 'regrade' (a card inside its re-grade window), or null. */
export function bdGradeNeed(store: unknown, now = Date.now()): 'open' | 'regrade' | null {
  const cards = Object.values((store && typeof store === 'object' ? store : {}) as BdLeanStore).filter(c => c.lockedAt);
  if (cards.some(c => c.leans.some(l => !l.result))) return 'open';
  return cards.some(c => now - c.lockedAt! < BD_REGRADE_MS) ? 'regrade' : null;
}
/** Grades the locked leans from the archive (settled rows of the card), and re-grades a
 *  card's graded leans while it is inside BD_REGRADE_MS. Null when nothing changed. */
export function bdGradeLeans(store: unknown, archive: unknown, keyOf: (event: string) => string, now = Date.now()): BdLeanStore | null {
  const cur = (store && typeof store === 'object' ? store : {}) as BdLeanStore;
  const open = Object.values(cur).filter(c => c.lockedAt && (c.leans.some(l => !l.result) || now - c.lockedAt < BD_REGRADE_MS));
  if (!open.length) return null;
  const rows = Array.isArray(archive) ? archive as ArchiveRow[] : [];
  const keys = new Set(open.map(c => c.card.key));
  // card key → fighter → prop type → the first settled value (archive order, like the ledgers)
  const idx = new Map<string, Map<string, Map<string, number>>>();
  for (const r of rows) {
    const k = keyOf(String(r?.event || ''));
    if (!keys.has(k) || r.result == null || !Number.isFinite(Number(r.result))) continue;
    const at = Date.parse(String(r.date || ''));
    if (Number.isFinite(at) && at > now) continue;
    const who = fnNormName(r.fighter);
    if (!who) continue;
    const byWho = idx.get(k) || new Map<string, Map<string, number>>();
    idx.set(k, byWho);
    const vals = byWho.get(who) || new Map<string, number>();
    byWho.set(who, vals);
    const pt = String(r.propType);
    if (!vals.has(pt)) vals.set(pt, archiveResult(pt, Number(r.result)));
  }
  const valsFor = (k: string, name: string): Map<string, number> | null => {
    const byWho = idx.get(k);
    if (!byWho) return null;
    const who = fnNormName(name);
    if (byWho.has(who)) return byWho.get(who)!;
    for (const [w, v] of byWho) if (lwSameFighter(w, who)) return v;
    return null;
  };
  let changed = false;
  const next: BdLeanStore = { ...cur };
  for (const c of open) {
    const k = c.card.key;
    // The lean graded from the archive as it stands, or null when the archive can't say yet.
    const grade = (l: BdLean): BdLean | null => {
      // Nothing until the fight has a result row.
      if (!valsFor(k, l.f1) && !valsFor(k, l.f2)) return null;
      if (l.stat === ML_STAT) {
        const win = valsFor(k, l.fighter || '')?.get('WIN');
        if (win == null) return null;
        return { ...l, result: win === 0.5 ? 'void' : win === 1 ? 'hit' : 'miss', actual: null };
      }
      let actual: number | null = null;
      for (const n of l.fighter ? [l.fighter] : [l.f1, l.f2]) {
        const vals = valsFor(k, n);
        for (const pt of propTypesFor(l.stat, l.book === 'PP' ? 'prizepicks' : null)) { const v = vals?.get(pt); if (v != null) { actual = v; break; } }
        if (actual != null) break;
      }
      if (actual == null) return null;
      // No line to grade at, or exactly on it: no result.
      if (l.line == null || actual === l.line) return { ...l, result: 'void', actual };
      return { ...l, result: (l.dir === 'over' ? actual > l.line : actual < l.line) ? 'hit' : 'miss', actual };
    };
    const leans = c.leans.map((l): BdLean => {
      const g = grade(l);
      if (l.result) {
        // Already graded: follow the archive when it now says something else.
        if (!g || (g.result === l.result && (g.actual ?? null) === (l.actual ?? null))) return l;
        changed = true;
        return { ...g, regradedFrom: { result: l.result, actual: l.actual ?? null } };
      }
      if (!g) {
        // The fight is graded but the archive never got this stat: after two days, call it no result.
        if ((valsFor(k, l.f1) || valsFor(k, l.f2)) && c.lockedAt && now - c.lockedAt > 48 * 3_600_000) { changed = true; return { ...l, result: 'void', actual: null }; }
        return l;
      }
      changed = true;
      return g;
    });
    next[k] = { ...c, leans };
  }
  return changed ? next : null;
}

export interface BdRecord { hits: number; misses: number; cards: number; byStat: Record<string, [number, number]>; modelAgree: [number, number]; modelAgainst: [number, number]; unanimous: [number, number] }
/** The graded leans' record across cards. */
export function bdLeanRecord(store: unknown): BdRecord {
  const rec: BdRecord = { hits: 0, misses: 0, cards: 0, byStat: {}, modelAgree: [0, 0], modelAgainst: [0, 0], unanimous: [0, 0] };
  for (const c of Object.values((store && typeof store === 'object' ? store : {}) as BdLeanStore)) {
    const graded = c.leans.filter(l => l.result === 'hit' || l.result === 'miss');
    if (!graded.length) continue;
    rec.cards++;
    for (const l of graded) {
      const h = l.result === 'hit' ? 0 : 1;
      if (h === 0) rec.hits++; else rec.misses++;
      const st = l.stat === 'ml' ? 'WIN' : BD_STAT_LABEL[l.stat];
      (rec.byStat[st] ||= [0, 0])[h]++;
      if (l.model) (l.model.lean === l.dir ? rec.modelAgree : rec.modelAgainst)[h]++;
      if (l.n === l.of) rec.unanimous[h]++;
    }
  }
  return rec;
}


// ── GLOW-UP 638 · Scout record ──────────────────────────────────────────────
// Every 🔎 scout read (GLOW-UP 629) is locked and graded the way breakdown leans
// are (616): the line it would be graded at when the line refresh stops, the
// model's read of the same prop then, and the result from the archive. Kept apart
// from the breakdown leans (SC_LEANS_KEY) so the two records never mix. Since
// MODEL v74 a scout read moves the model's confidence (+4 with it, −5 against),
// so the record splits by what the read did to the model: backed its side, went
// against it, or met no lean.
export const SC_LEANS_KEY = 'scout_leans_v1';
/** Points a scout read moves the model (config SCOUT_AGREE_CONF / SCOUT_AGAINST_CONF). */
export const SC_DELTA = { agree: SCOUT_AGREE_CONF, against: SCOUT_AGAINST_CONF } as const;

/** The card's scout reads as leans (one source each), without lines yet. */
export function scoutLeansOf(doc: BdNotes | null | undefined): BdLean[] {
  if (!doc) return [];
  const out: BdLean[] = [];
  for (const f of doc.fights) {
    if (f.status === 'off' || !Array.isArray(f.scout)) continue;
    for (const r of f.scout) {
      if (!r || !BD_STATS.includes(r.stat) || (r.dir !== 'over' && r.dir !== 'under')) continue;
      const fighter = r.stat === 'ft' ? null : r.fighter;
      if (r.stat !== 'ft' && !fighter) continue;
      out.push({ id: bdLeanId(f, fighter, r.stat), f1: f.f1, f2: f.f2, fighter, stat: r.stat, dir: r.dir, n: 1, of: 1, why: r.why, line: null, book: null });
    }
  }
  return out;
}
export function scoutLeansWithLines(doc: BdNotes | null | undefined, raw: Record<string, unknown>, opts: { keyOf?: (event: string) => string; withModel?: boolean } = {}): BdLean[] {
  return bdAttachLines(doc, scoutLeansOf(doc), raw, opts);
}

/** What a read did to the model's lean on that prop: backed it (+4), went against it (−5), or met no lean. */
export function scoutEffect(l: BdLean): 'agree' | 'against' | 'none' {
  return !l.model ? 'none' : l.model.lean === l.dir ? 'agree' : 'against';
}
/** The model's confidence on that prop with the read and (by taking the nudge back out) without it. */
export function scoutConfPair(l: BdLean): { with: number; without: number } | null {
  if (!l.model) return null;
  const e = scoutEffect(l);
  return { with: l.model.conf, without: e === 'agree' ? l.model.conf - SC_DELTA.agree : l.model.conf + SC_DELTA.against };
}

export interface ScRecord {
  hits: number; misses: number; cards: number;
  byStat: Record<string, [number, number]>;
  /** The read backed the model's side (+4): the shared side's record. */
  agree: [number, number];
  /** The read went against the model (−5): the read's side's record (the model's side is the mirror). */
  against: [number, number];
  /** No model lean on that prop: the read's own record. */
  none: [number, number];
}
export function scoutRecord(store: unknown): ScRecord {
  const rec: ScRecord = { hits: 0, misses: 0, cards: 0, byStat: {}, agree: [0, 0], against: [0, 0], none: [0, 0] };
  for (const c of Object.values((store && typeof store === 'object' ? store : {}) as BdLeanStore)) {
    const graded = c.leans.filter(l => l.result === 'hit' || l.result === 'miss');
    if (!graded.length) continue;
    rec.cards++;
    for (const l of graded) {
      const h = l.result === 'hit' ? 0 : 1;
      if (h === 0) rec.hits++; else rec.misses++;
      (rec.byStat[l.stat === 'ml' ? 'WIN' : BD_STAT_LABEL[l.stat]] ||= [0, 0])[h]++;
      rec[scoutEffect(l)][h]++;
    }
  }
  return rec;
}

// ── GLOW-UP 1091 · Main event changed mid-week ─────────────────────────────
// Links and notes are filed under the card key, the two headliners' surnames. When
// a headliner is replaced in fight week (Adesanya vs. Magomedov became Adesanya vs.
// Kopylov), the key changes and every breakdown already added vanished from the
// window. The background now carries them over: the links move to the new key,
// and the notes come along without the fights that aren't on the card anymore (the
// old main event's picks, signals and scout reads were about a different fight, so
// they mustn't touch the new one).

/** The earlier key this card's breakdowns sit under, when the main event changed mid-week. */
export function bdEarlierKey(card: BdCard | null, linksRaw: unknown, notesRaw: unknown, now: number): string | null {
  if (!card || !card.key.includes('|')) return null;
  const links = (linksRaw && typeof linksRaw === 'object' ? linksRaw : {}) as BdLinks;
  const notes = (notesRaw && typeof notesRaw === 'object' ? notesRaw : {}) as BdNotesStore;
  const mine = new Set(card.key.split('|'));
  const day = cardDateMs(card.date);
  let best: { key: string; at: number } | null = null;
  for (const key of new Set([...Object.keys(links), ...Object.keys(notes)])) {
    if (key === card.key || !key.split('|').some(n => mine.has(n))) continue; // one headliner stays
    const doc = notes[key];
    const items = bdLinksFor(links, key);
    let at: number;
    if (doc?.card?.date) {
      // Notes say which day they were for: it must be this card's day.
      if (!Number.isFinite(day) || cardDateMs(doc.card.date) !== day) continue;
      at = Math.max(doc.importedAt || 0, ...items.map(l => l.at || 0));
    } else {
      // Links only: added in the last two weeks, and never under this card's name.
      if (!items.length || items.some(l => l.event && l.event === card.event)) continue;
      at = Math.max(...items.map(l => l.at || 0));
      if (now - at > 14 * 86_400_000) continue;
    }
    if (!best || at > best.at) best = { key, at };
  }
  return best ? best.key : null;
}

/** Notes for the old key, refiled under this card: only fights still on it. */
export function bdCarryNotes(doc: BdNotes, card: BdCard, from: string): BdNotes {
  const onCard = (f: BdFight): boolean => card.bouts.some(b => (same(b.f1, f.f1) && same(b.f2, f.f2)) || (same(b.f1, f.f2) && same(b.f2, f.f1)));
  const { carried: _prev, ...rest } = doc as BdNotes & { importedAt?: number };
  delete (rest as { importedAt?: number }).importedAt;
  return {
    ...rest,
    card: { event: card.event, date: card.date, key: card.key },
    fights: doc.fights.filter(onCard),
    carried: { from, fromEvent: doc.card.event, at: doc.at, dropped: doc.fights.filter(f => !onCard(f)).map(f => ({ f1: f.f1, f2: f.f2 })) },
  };
}

/**
 * The stores with the old key's breakdowns carried to this card, or null when
 * there's nothing to carry. Notes are carried when the card has none, or when the
 * ones it has were carried from an older version of the old key's notes. Notes
 * written for the new card itself are never replaced. The old key's notes stay, so
 * re-reading an old notes.json doesn't bring them back here; its links move.
 */
export function bdCarryOver(card: BdCard | null, linksRaw: unknown, notesRaw: unknown, now: number): { from: string; links: BdLinks | null; notes: BdNotesStore | null } | null {
  const from = bdEarlierKey(card, linksRaw, notesRaw, now);
  if (!card || !from) return null;
  // The links move (not copy): a link left under the old key would be read twice,
  // and one he removes from this card would come straight back on the next pass.
  let links: BdLinks | null = null;
  for (const l of bdLinksFor(linksRaw, from)) {
    if (!bdLinksFor(links ?? linksRaw, card.key).some(x => x.id === l.id)) links = bdAddLink(links ?? linksRaw, card.key, { ...l, event: card.event });
    links = bdRemoveLink(links ?? linksRaw, from, l.id);
  }
  const store = (notesRaw && typeof notesRaw === 'object' ? notesRaw : {}) as BdNotesStore;
  const old = store[from];
  const have = store[card.key];
  let notes: BdNotesStore | null = null;
  if (old && isBdNotes(old) && (!have || (have.carried?.from === from && have.carried.at !== old.at))) {
    notes = { ...store, [card.key]: { ...bdCarryNotes(old, card, from), importedAt: now } };
  }
  return links || notes ? { from, links, notes } : null;
}
