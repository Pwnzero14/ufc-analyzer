// GLOW-UP 557e (part 2) — round spreads graded from ufc.com's Official Scorecards.
//
// A round point spread ("Petr Yan R1 -1.5") that went to the cards grades on
// each fighter's judges' score for that round. After a card ufc.com posts an
// Official Scorecards article (www.ufc.com/scorecards lists them) with one
// scorecard image per fight, under a line like "SuYoung You defeated Cody
// Chovancek by submission...". The laptop finds the article for the card,
// picks the image of each fight with a spread leg still waiting on the judges,
// reads it (scorecard-reader.ts) and writes RSD<round> rows to the archive:
// the fighter's three judges' scores for that round added up, minus the
// opponent's (30-27 is 3). The leg covers when that plus its spread is above 0
// (outcome-bets.ts).
//
// Corners: the image's file name was "<red>-vs-<blue>" (862: from 11-21 it is
// "<winner>-def-<loser>", so corners come from the card's ufc.com event page) and the red corner's
// scores are on the left. On a decision the judges' totals must also agree
// with who won; a card that doesn't is left alone. Anything that doesn't read
// cleanly leaves the leg for his ○ tap.

import { readScorecard, SCORECARD_WIDTH } from './scorecard-reader.js';
import type { ScorecardRead } from './scorecard-reader.js';
import { fnNormName } from './fight-night.js';
import { MTH, roundEnded } from './outcome-bets.js';
import { capturePage } from './card-night-capture.js';

export const SCORECARDS_KEY = 'scorecards_v1';
export const SCORECARDS_LIST_URL = 'https://www.ufc.com/scorecards';
/** Retry a card no sooner than this, and give up this long after it. */
export const SCORECARDS_RETRY_MS = 30 * 60_000;
export const SCORECARDS_GIVE_UP_MS = 5 * 86_400_000;
/** 583: within this long of the card's date (its whole night, in any time
 *  zone), each live settle tick reads again, at most this often. */
export const SCORECARDS_CARD_NIGHT_MS = 36 * 3_600_000;
export const SCORECARDS_LIVE_RETRY_MS = 4 * 60_000;

type Row = { fighter?: string; opponent?: string; event?: string; date?: string; propType?: string; result?: unknown };

/** A fight with a round spread leg waiting on the judges. */
export interface SpreadFight {
  fighter: string;
  opponent: string;
  event: string;
  date: string;
  /** 1 won, 0 lost, 0.5 draw or no contest; null when settle hasn't said. */
  won: number | null;
  decision: boolean;
  rounds: number[];
  /** 731: a POINT DEDUCTED leg on this fight waits for its PTD row. */
  ptded?: boolean;
}

export interface ScorecardTry {
  at: number;
  tries: number;
  article?: string;
  /** What the last try found, one line per fight or problem. */
  notes: string[];
}
export type ScorecardsState = Record<string, ScorecardTry>;

const finite = (v: unknown): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const isDecision = (m: number | null): boolean => m === MTH.UDEC || m === MTH.SDEC || m === MTH.MDEC || m === MTH.DEC;
const isFinish = (m: number | null): boolean => m === MTH.KO || m === MTH.SUB || m === MTH.DQ;

/** Fights with a pending RND SPREAD leg whose round went to the judges and has
 *  no RSD row yet, grouped by the archive's event name. Legs settle hasn't
 *  reached (no RND row) wait for it; a round that never started or ended in a
 *  finish grades without scorecards. */
export function spreadFights(placed: unknown, parlays: unknown, archive: Row[], now = Date.now()): Map<string, SpreadFight[]> {
  // 731: round 0 marks a POINT DEDUCTED leg (fight-level, either fighter).
  const legs: Array<{ who: string; round: number }> = [];
  const recent = (t: unknown): boolean => { const n = finite(t); return n == null || now - n < 21 * 86_400_000; };
  const evs = (o: unknown): unknown[] => (o && typeof o === 'object' ? Object.values(o as Record<string, unknown>) : []);
  for (const ev of evs(placed)) for (const r of evs(ev) as Array<Record<string, unknown>>) {
    if (r && r['source'] === 'rsprd' && !r['outcome'] && recent(r['placedAt'])) legs.push({ who: String(r['name'] || ''), round: Number(r['pick']) });
    if (r && r['source'] === 'ptded' && !r['outcome'] && recent(r['placedAt'])) legs.push({ who: String(r['name'] || ''), round: 0 });
  }
  for (const ev of evs(parlays)) for (const p of (Array.isArray(ev) ? ev : []) as Array<Record<string, unknown>>) {
    if (!p || !recent(p['placedAt'])) continue;
    for (const l of (Array.isArray(p['legs']) ? p['legs'] : []) as Array<Record<string, unknown>>) {
      if (l && l['stat'] === 'rsprd' && !l['result']) legs.push({ who: String(l['fighter'] || ''), round: Number(l['pick']) });
      if (l && l['stat'] === 'ptded' && !l['result']) legs.push({ who: String(l['fighter'] || ''), round: 0 });
    }
  }
  const out = new Map<string, SpreadFight[]>();
  if (!legs.length) return out;
  // The settled result rows of the last ten days, by fighter, event and type.
  const rows = new Map<string, Row>();
  const rnd = new Map<string, Row>();
  for (const r of archive) {
    const pt = String(r.propType || '');
    if (pt !== 'RND' && pt !== 'MTH' && pt !== 'WIN' && pt !== 'FightTime' && pt !== 'PTD' && !pt.startsWith('RSD')) continue;
    const ts = Date.parse(String(r.date || ''));
    if (!Number.isFinite(ts) || now - ts > 10 * 86_400_000 || finite(r.result) == null) continue;
    const who = fnNormName(r.fighter);
    rows.set(`${who}|${String(r.event || '').toLowerCase()}|${pt}`, r);
    const prev = rnd.get(who);
    if (pt === 'RND' && (!prev || Date.parse(String(prev.date)) < ts)) rnd.set(who, r);
  }
  for (const leg of legs) {
    const who = fnNormName(leg.who);
    const r = rnd.get(who);
    if (!r || !(leg.round >= 0)) continue;
    const ev = String(r.event || '');
    const get = (pt: string): number | null => finite(rows.get(`${who}|${ev.toLowerCase()}|${pt}`)?.result);
    const ended = roundEnded(pt => (pt === 'RND' ? finite(r.result) : get(pt))) ?? Number(r.result), mth = get('MTH');
    if (leg.round === 0) { if (get('PTD') != null) continue; }
    else if (leg.round > ended || (leg.round === ended && isFinish(mth)) || get(`RSD${leg.round}`) != null) continue;
    const list = out.get(ev) || [];
    let f = list.find(x => fnNormName(x.fighter) === who || fnNormName(x.opponent) === who);
    if (!f) {
      f = { fighter: String(r.fighter), opponent: String(r.opponent || ''), event: ev, date: String(r.date), won: get('WIN'), decision: isDecision(mth), rounds: [] };
      list.push(f);
    }
    if (leg.round === 0) f.ptded = true;
    else if (!f.rounds.includes(leg.round)) f.rounds.push(leg.round);
    out.set(ev, list);
  }
  return out;
}

// ── Finding the article and its images ────────────────────────────────────

const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&amp;/g, '&');
const words = (s: string): string[] => fold(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const NOT_A_NAME = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'de', 'da', 'do', 'dos', 'van', 'von', 'the']);
const lastName = (name: string): string => words(name).filter(w => !NOT_A_NAME.has(w)).pop() || '';
const stripTags = (h: string): string => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

/** The card's Official Scorecards article on ufc.com's scorecards list: the
 *  link that names the main event's two fighters (or the card's number and
 *  one of them). */
export function findArticle(listHtml: string, event: string): string | null {
  const title = event.includes(':') ? event.slice(event.indexOf(':') + 1) : event;
  const sides = title.split(/\s+vs\.?\s+/i);
  const heads = sides.length === 2 ? sides.map(lastName).filter(Boolean) : [];
  const no = (event.match(/\bUFC\s+(\d{2,4})\b/i) || [])[1];
  let best: string | null = null, bestScore = 1;
  for (const m of listHtml.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = m[1];
    if (!/scorecard/i.test(href) || !/\/news\//i.test(href)) continue;
    const hay = ` ${words(`${href} ${stripTags(m[2])}`).join(' ')} `;
    const score = heads.filter(h => hay.includes(` ${h} `)).length + (no && hay.includes(` ${no} `) ? 1 : 0);
    if (score > bestScore) { best = new URL(href, 'https://www.ufc.com').href; bestScore = score; }
  }
  return best;
}

export interface ArticleImage {
  url: string;
  /** "<red>-vs-<blue>" from the file name, as name words; null when the name isn't that. */
  red: string[] | null;
  blue: string[] | null;
  /** The text line just above the image ("X defeated Y by ..."). */
  heading: string;
}

/** The scorecard images in an article, in order, each with the line above it. */
export function articleImages(html: string): ArticleImage[] {
  const out: ArticleImage[] = [];
  let from = 0;
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    // The last line of text since the previous image that names a result.
    const lines = html.slice(from, m.index).split(/<\/(?:h[1-6]|p|div|li|strong|figcaption)>|<br\s*\/?>/i).map(stripTags).map(t => t.trim()).filter(Boolean);
    from = (m.index ?? 0) + tag.length;
    const attr = (n: string): string => (tag.match(new RegExp(`\\s${n}="([^"]*)"`, 'i')) || [])[1] || '';
    const set = (attr('srcset') || attr('data-srcset')).split(',').map(s => s.trim().split(/\s+/)).filter(p => p[0]);
    const widest = set.sort((a, b) => (parseInt(b[1] || '0', 10) || 0) - (parseInt(a[1] || '0', 10) || 0))[0]?.[0];
    const raw = attr('data-src') || widest || attr('src');
    if (!raw || raw.startsWith('data:')) continue;
    // 862: a fight photo standing in until the card goes up, not a scorecard.
    if (/gettyimages/i.test(raw)) continue;
    const url = new URL(raw.replace(/&amp;/g, '&'), 'https://www.ufc.com').href;
    const file = decodeURIComponent(new URL(url).pathname.split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '').toLowerCase()
      .replace(/^(official-)?scorecards?[-_]/, '').replace(/[-_]\d+$/, '');
    const vs = file.split(/[-_]vs[-_]/);
    const heading = (lines.reverse().find(t => /\b(defeated|def\.|vs\.?|draw|no contest)\b/i.test(t)) || '').slice(0, 200);
    if (vs.length !== 2 && !/\b(defeated|def\.|draw|no contest)\b/i.test(heading)) continue;
    out.push({ url, red: vs.length === 2 ? words(vs[0]) : null, blue: vs.length === 2 ? words(vs[1]) : null, heading });
  }
  return out;
}

/** Whether a set of name words (from a file name or a sentence) names this fighter. */
function names(ws: string[], fighter: string): boolean {
  const mine = words(fighter).filter(w => !NOT_A_NAME.has(w));
  const last = mine[mine.length - 1];
  const theirs = ws.filter(w => !NOT_A_NAME.has(w));
  return !!last && (theirs.includes(last) || (theirs.length > 0 && mine.includes(theirs[theirs.length - 1])));
}

/** The image for a fight, and whether the fighter is the red corner (null when
 *  only the line above it named the fight, so the corners aren't known). */
export function imageFor(images: ArticleImage[], f: SpreadFight): { image: ArticleImage; fighterRed: boolean | null } | null {
  for (const image of images) {
    if (image.red && image.blue) {
      if (names(image.red, f.fighter) && names(image.blue, f.opponent)) return { image, fighterRed: true };
      if (names(image.red, f.opponent) && names(image.blue, f.fighter)) return { image, fighterRed: false };
    }
  }
  for (const image of images) {
    const ws = words(image.heading);
    if (names(ws, f.fighter) && names(ws, f.opponent)) return { image, fighterRed: null };
  }
  return null;
}

/** 862: the card's ufc.com event page, as the scorecards article links it. */
export function eventLink(articleHtml: string): string | null {
  const m = articleHtml.match(/href="((?:https?:\/\/(?:www\.)?ufc\.com)?\/event\/[a-z0-9-]+)"/i);
  return m ? new URL(m[1], 'https://www.ufc.com').href : null;
}

/** 862: each bout's corners from the ufc.com event page (red listed first). From
 *  11-21 the scorecard images are named "<winner>-def-<loser>", not
 *  "<red>-vs-<blue>", so a finish's corners come from here. */
export function eventCorners(eventHtml: string): Array<{ red: string[]; blue: string[] }> {
  const out: Array<{ red: string[]; blue: string[] }> = [];
  const re = /c-listing-fight__corner-name--red"[^>]*>([\s\S]*?)<\/div>[\s\S]*?c-listing-fight__corner-name--blue"[^>]*>([\s\S]*?)<\/div>/gi;
  for (const m of eventHtml.matchAll(re)) {
    const red = words(stripTags(m[1])), blue = words(stripTags(m[2]));
    if (red.length && blue.length) out.push({ red, blue });
  }
  return out;
}

/** 862: whether the fighter is the red corner, from the event page's bouts. */
export function cornerFromEvent(corners: Array<{ red: string[]; blue: string[] }>, f: SpreadFight): boolean | null {
  for (const c of corners) {
    if (names(c.red, f.fighter) && names(c.blue, f.opponent)) return true;
    if (names(c.red, f.opponent) && names(c.blue, f.fighter)) return false;
  }
  return null;
}

/** The decision's winner by the cards: true red, false blue, null a draw or a
 *  card that didn't read. */
function cardsWinnerRed(read: ScorecardRead): boolean | null {
  let red = 0, blue = 0;
  for (const j of read.judges) {
    // 583: a judge with a round that didn't read (a hand-corrected deduction)
    // still says who led, from the rounds that did, when all three agree.
    const partial = j.bad.some(Boolean);
    if (j.problems.some(p => !/^judge \d+ R\d+:/.test(p))) return null;
    const sum = (xs: Array<number | null>): number => xs.reduce<number>((t, x, i) => t + (j.bad[i] || !Number.isFinite(x ?? 0) ? 0 : (x ?? 0)), 0);
    const d = sum(j.red) - sum(j.blue);
    if (d > 0) red++; else if (d < 0) blue++; else if (partial) return null;
  }
  if (read.judges.some(j => j.bad.some(Boolean)) && red !== 3 && blue !== 3) return null;
  return red === blue ? null : red > blue;
}

export interface SpreadRow { fighter: string; opponent: string; event: string; date: string; propType: string; result: number }

/** RSD rows for one fight from its scorecard, both fighters, every round all
 *  three judges scored. Returns why not when it can't. */
/** 731: whether the referee took a point, from the cards' Point Deduct. columns
 *  (a judge crosses out the round score, writes the new one and marks the point
 *  there). 1 when any judge's card has one, 0 when all three cards read with
 *  every scored round's deduction cells empty, null when that can't be told. */
export function deductionFromCard(read: ScorecardRead): number | null {
  if (read.judges.length !== 3) return null;
  // The box under the cards names it ("R2 Brown 1pt Other"), even after an R1
  // finish whose rounds are blank; the Point Deduct. columns mark it per round.
  if (read.deductionNote === true || read.judges.some(j => j.deducted.some(Boolean))) return 1;
  // An empty box is enough on its own; without it, every judge's card must have
  // read at least one round to vouch for its empty cells.
  if (read.deductionNote === false) return 0;
  if (read.judges.some(j => !j.red.some(x => x != null) && !j.blue.some(x => x != null))) return null;
  return 0;
}

export function rowsFromCard(f: SpreadFight, read: ScorecardRead, fighterRed: boolean | null): { rows: SpreadRow[]; note: string } {
  const who = `${f.fighter} vs ${f.opponent}`;
  // 731: the point deduction is the fight's, whichever corner is which.
  const ptdRows: SpreadRow[] = [];
  let ptdNote = '';
  if (f.ptded) {
    const ptd = deductionFromCard(read);
    if (ptd == null) ptdNote = '; point deduction didn\'t read, left for a tap';
    else {
      ptdRows.push({ fighter: f.fighter, opponent: f.opponent, event: f.event, date: f.date, propType: 'PTD', result: ptd });
      ptdRows.push({ fighter: f.opponent, opponent: f.fighter, event: f.event, date: f.date, propType: 'PTD', result: ptd });
      ptdNote = ptd ? '; a point was deducted' : '; no point deducted';
    }
    // Only the deduction was asked: done, whatever the rounds say.
    if (!f.rounds.length) return { rows: ptdRows, note: `${who}${ptdNote.replace(/^;/, ':')}` };
  }
  const spread = rowsFromCardSpread(f, read, fighterRed);
  return { rows: [...ptdRows, ...spread.rows], note: spread.note + ptdNote };
}

function rowsFromCardSpread(f: SpreadFight, read: ScorecardRead, fighterRed: boolean | null): { rows: SpreadRow[]; note: string } {
  const who = `${f.fighter} vs ${f.opponent}`;
  if (read.problems.length && read.margins.every(m => m == null)) return { rows: [], note: `${who}: scorecard didn't read (${read.problems[0]})` };
  // On a decision the cards' winner must be the fighter settle says won.
  if (f.decision && (f.won === 0 || f.won === 1)) {
    const redWon = cardsWinnerRed(read);
    if (redWon != null) {
      const red = f.won === 1 ? redWon : !redWon;
      if (fighterRed != null && fighterRed !== red) return { rows: [], note: `${who}: the cards' winner isn't the fighter UFCStats has winning, left for a tap` };
      fighterRed = red;
    }
  }
  if (fighterRed == null) return { rows: [], note: `${who}: can't tell which corner is which, left for a tap` };
  const rows: SpreadRow[] = [];
  read.margins.forEach((m, i) => {
    if (m == null) return;
    const mine = fighterRed ? m : -m;
    rows.push({ fighter: f.fighter, opponent: f.opponent, event: f.event, date: f.date, propType: `RSD${i + 1}`, result: mine });
    rows.push({ fighter: f.opponent, opponent: f.fighter, event: f.event, date: f.date, propType: `RSD${i + 1}`, result: -mine });
  });
  const missing = f.rounds.filter(r => read.margins[r - 1] == null);
  const got = read.margins.map((m, i) => {
    if (m == null) return null;
    const v = fighterRed ? m : -m;
    return `R${i + 1} ${v > 0 ? '+' : ''}${v}`;
  }).filter(Boolean).join(', ');
  return { rows, note: `${who}: ${got || 'no round read'}${missing.length ? `; R${missing.join(', R')} didn't read${read.problems.length ? ` (${read.problems[0]})` : ''}` : ''}` };
}

// ── Reading an image (service worker) ─────────────────────────────────────

/** The image's pixels at SCORECARD_WIDTH, on white (a transparent PNG would
 *  otherwise read as black). */
export async function scorecardPixels(url: string): Promise<{ px: Uint8ClampedArray; w: number; h: number }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000), cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  void capturePage(url, blob);   // 594: card-night copy
  const bmp = await createImageBitmap(blob);
  const w = SCORECARD_WIDTH, h = Math.round(bmp.height * w / bmp.width);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return { px: ctx.getImageData(0, 0, w, h).data, w, h };
}

export interface ScorecardDeps {
  text: (url: string) => Promise<string>;
  pixels: (url: string) => Promise<{ px: ArrayLike<number>; w: number; h: number }>;
}

/** 581: the article addresses ufc.com has used for a card's scorecards
 *  ("/news/official-judges-scorecards-ufc-323-dvalishvili-vs-yan-2"), tried in
 *  order when the scorecards list doesn't load or doesn't link the card. */
export function guessArticles(event: string): string[] {
  const title = event.includes(':') ? event.slice(event.indexOf(':') + 1) : event;
  const sides = title.split(/\s+vs\.?\s+/i);
  const heads = sides.length === 2 ? sides.map(lastName).filter(Boolean) : [];
  const no = (event.match(/\bUFC\s+(\d{2,4})\b/i) || [])[1];
  const card = no ? `ufc-${no}` : words(event.includes(':') ? event.slice(0, event.indexOf(':')) : event).join('-');
  const vs = heads.length === 2 ? `${heads[0]}-vs-${heads[1]}` : '';
  const slugs = [
    vs && `official-judges-scorecards-${card}-${vs}`,
    vs && `official-scorecards-${card}-${vs}`,
    vs && `${card}-official-judges-scorecards-${heads[0]}-${heads[1]}`,
    vs && `${card}-official-scorecards-${heads[0]}-${heads[1]}`,
    `official-judges-scorecards-${card}`,
    `official-scorecards-${card}`,
    `${card}-official-judges-scorecards`,
    `${card}-official-scorecards`,
  ].filter(Boolean) as string[];
  return [...new Set(slugs)].map(s => `https://www.ufc.com/news/${s}`);
}

/** One card: find its article, read the waiting fights' images, return the rows. */
export async function readCardScorecards(event: string, fights: SpreadFight[], deps: ScorecardDeps): Promise<{ rows: SpreadRow[]; notes: string[]; article: string | null }> {
  const notes: string[] = [];
  let article: string | null = null;
  let images: ArticleImage[] = [];
  let listProblem = '';
  try {
    article = findArticle(await deps.text(SCORECARDS_LIST_URL), event);
  } catch (e) {
    listProblem = e instanceof Error ? e.message : String(e);
  }
  let articleHtml = '';
  if (article) { articleHtml = await deps.text(article); images = articleImages(articleHtml); }
  // 581: the list page can be missing, slow to link a card, or shaped
  // differently than expected; try the addresses ufc.com names these at.
  if (!images.length) {
    for (const url of guessArticles(event)) {
      if (url === article) continue;
      let got: ArticleImage[], html: string;
      try { html = await deps.text(url); got = articleImages(html); } catch { continue; }
      if (got.length) { article = url; images = got; articleHtml = html; break; }
    }
  }
  if (!article) return { rows: [], notes: [`no Official Scorecards article for ${event} on ufc.com yet${listProblem ? ` (the scorecards list: ${listProblem})` : ''}`], article };
  if (!images.length) return { rows: [], notes: [`the article has no scorecard images yet (${article})`], article };
  const rows: SpreadRow[] = [];
  // 862: corners for images that don't name them, read once from the event page.
  let corners: Array<{ red: string[]; blue: string[] }> | null = null;
  const cornersFor = async (f: SpreadFight): Promise<boolean | null> => {
    if (corners == null) {
      corners = [];
      const ev = eventLink(articleHtml);
      if (ev) { try { corners = eventCorners(await deps.text(ev)); } catch { /* left for a tap */ } }
    }
    return cornerFromEvent(corners, f);
  };
  for (const f of fights) {
    const hit = imageFor(images, f);
    if (!hit) { notes.push(`${f.fighter} vs ${f.opponent}: no scorecard in the article yet`); continue; }
    try {
      const fighterRed = hit.fighterRed ?? await cornersFor(f);
      const { px, w, h } = await deps.pixels(hit.image.url);
      const got = rowsFromCard(f, readScorecard(px, w, h), fighterRed);
      rows.push(...got.rows);
      notes.push(got.note);
    } catch (e) {
      notes.push(`${f.fighter} vs ${f.opponent}: image didn't load (${e instanceof Error ? e.message : String(e)}, ${new URL(hit.image.url).host})`);
    }
  }
  return { rows, notes, article };
}
