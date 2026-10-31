// GLOW-UP 643 — the official weigh-ins, read from UFC.com.
//
// The day before a card, UFC.com posts an "Official Weigh-In Results" article
// (www.ufc.com/news/official-weigh-results-ufc-fight-night-moicano-vs-nolan).
// Each bout is one line, "Featherweight Bout: Francis Marshall (148)* vs Dakota
// Hope (145.5)", and a miss carries an asterisk with a footnote under the card:
// "*Marshall weighed in above the featherweight limit of 146 pounds." Before
// the scales the article is already up with empty "()" weights.
//
// The laptop reads it every 20 minutes from 60 hours before the card
// (background.ts weighInsPass) and keeps what it found in WEIGH_INS_KEY. The
// analyzer feeds each official miss into the model's missed-weight adjustment
// (_weightMissSignals), the same one the news check and the manual flag use,
// and clears a news flag on a fighter UFC.com shows on weight.
//
// A miss is only what UFC.com marks as one (the asterisk, or a footnote that
// names him). The pounds over come from the footnote ("5.5 pounds above"), or
// his weight minus the limit it names, or minus the division's limit (+1 for a
// non-title bout).

export const WEIGH_INS_KEY = 'weigh_ins_v1';
/** Look this long before the card's date (its midnight). */
export const WEIGH_INS_FROM_MS = 60 * 3_600_000;
/** And stop this long after it. */
export const WEIGH_INS_UNTIL_MS = 36 * 3_600_000;
/** Between tries while the article or any weight is missing. */
export const WEIGH_INS_RETRY_MS = 20 * 60_000;
/** Between tries once every weight is in (late changes, a bout called off). */
export const WEIGH_INS_DONE_RETRY_MS = 2 * 3_600_000;
export const WEIGH_INS_NEWS_URL = 'https://www.ufc.com/news';

export interface WeighSide { name: string; lbs: number | null; star: boolean }
export interface WeighBout { a: WeighSide; b: WeighSide; cls: string | null; title: boolean; catchLbs: number | null }
export interface WeighFighter {
  name: string;
  opp: string;
  /** His official weight, null until he's on the scale. */
  lbs: number | null;
  /** The most he could weigh for this bout, when it's known. */
  limit: number | null;
  missed: boolean;
  /** Pounds over the limit, when it can be worked out. */
  over: number | null;
  /** The division as UFC.com names it ("Women's Strawweight"), or null. */
  cls: string | null;
  /** The footnote that names him, in UFC.com's words, trimmed. */
  note: string | null;
  /** The footnote says the bout is off. */
  off: boolean;
}
export interface WeighIns {
  v: 1;
  event: string;
  url: string;
  at: number;
  /** Every fighter on the article has a weight. */
  done: boolean;
  fighters: WeighFighter[];
  misses: number;
  sig: string;
}

// ── Reading the article ───────────────────────────────────────────────────

const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const ENT: Record<string, string> = { amp: '&', nbsp: ' ', rsquo: '’', lsquo: '‘', quot: '"', apos: "'", ndash: '–', mdash: '—', '#039': "'", '#39': "'", '#8217': '’', '#8211': '–', '#8212': '—' };
const decode = (s: string): string => s.replace(/&(#?\w+);/g, (m, k: string) => ENT[k.toLowerCase()] ?? m);

/** The article as lines of text: one per heading, paragraph or list item. */
export function articleLines(html: string): string[] {
  const body = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    // Old articles run every bout into one paragraph: "…(186)Charles Oliveira (154) VS…"
    .replace(/(\(\s*\d{2,3}(?:\.\d+)?\s*\*?\s*\))(?=\*?[A-Z])/g, '$1\n')
    .replace(/<\/?(?:h[1-6]|p|li|br|div|tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decode(body).split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const W = '(\\d{2,3}(?:\\.\\d+)?)';
// "[Main Event - ][Lightweight Bout: ]Name (156)[*] vs Name (155.5)[*]"; the weight can be empty "()"
// and the star can sit inside the brackets ("(159*)").
const BOUT_RE = new RegExp(
  `^(?:(?:co-?\\s*main|main)\\s+event\\s*[-–—:]?\\s*)?` +
  `(?:(.*?(?:bout|championship|title(?:\\s+(?:bout|fight))?))\\s*:\\s*)?` +
  `(.+?)\\s*\\(\\s*${W}?\\s*(?:lbs?\\.?)?\\s*(\\*?)\\s*\\)\\s*(\\*?)` +
  `\\s+vs\\.?\\s+` +
  `(.+?)\\s*\\(\\s*${W}?\\s*(?:lbs?\\.?)?\\s*(\\*?)\\s*\\)\\s*(\\*?)\\s*$`, 'i');

const LIMITS: Array<[RegExp, number]> = [
  [/light\s*heavy/i, 205], [/heavy/i, 265], [/middle/i, 185], [/welter/i, 170],
  [/light/i, 155], [/feather/i, 145], [/bantam/i, 135], [/fly/i, 125], [/straw/i, 115],
];

/** The division's limit for the bout: +1 lb on a non-title bout; a catchweight's agreed number. */
export function boutLimit(cls: string | null, title: boolean, catchLbs: number | null): number | null {
  if (catchLbs != null) return catchLbs;
  if (!cls) return null;
  const hit = LIMITS.find(([re]) => re.test(cls));
  return hit ? hit[1] + (title ? 0 : 1) : null;
}

const num = (s: string | undefined): number | null => {
  const v = s ? Number(s) : NaN;
  return Number.isFinite(v) && v >= 100 && v <= 300 ? v : null;
};

/** One line, as a bout, or null when it isn't one. */
export function parseBoutLine(line: string): WeighBout | null {
  if (line.length > 220) return null;
  const m = line.replace(/ /g, ' ').match(BOUT_RE);
  if (!m) return null;
  const clean = (s: string): string => s.replace(/^[\s*–—-]+|[\s*–—-]+$/g, '').replace(/\s+/g, ' ').trim();
  // "Islam Makhachev (c)": the champion's mark isn't part of the name.
  const person = (s: string): string => clean(s.replace(/\((?:c|ic|champ|champion)\)/gi, ' '));
  const aName = person(m[2]), bName = person(m[6]);
  if (!aName || !bName || /\d/.test(aName + bName) || aName.split(' ').length > 6 || bName.split(' ').length > 6) return null;
  const rawCls = m[1] ? clean(m[1]) : '';
  const title = /championship|title/i.test(rawCls);
  const catchM = rawCls.match(/catch\s*weight\D{0,4}(\d{3}(?:\.\d+)?)/i);
  const cls = rawCls
    ? clean(rawCls.replace(/\((?:[^)]*)\)/g, ' ').replace(/\b(?:bout|championship|title|fight|undisputed|interim)\b/gi, ' ')) || null
    : null;
  return {
    a: { name: aName, lbs: num(m[3]), star: !!(m[4] || m[5]) },
    b: { name: bName, lbs: num(m[7]), star: !!(m[8] || m[9]) },
    cls, title, catchLbs: catchM ? num(catchM[1]) : null,
  };
}

const nameWords = (s: string): string[] => fold(s).toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 1);

/** Does this footnote name him: his full name, or his surname. */
function footnoteNames(note: string, name: string): boolean {
  const hay = ` ${nameWords(note).join(' ')} `;
  const ws = nameWords(name);
  if (!ws.length) return false;
  if (hay.includes(` ${ws.join(' ')} `)) return true;
  const last = ws[ws.length - 1];
  return last.length > 2 && hay.includes(` ${last} `);
}

/** The whole article: its bouts and each fighter's result. */
export function parseWeighIns(html: string): { bouts: WeighBout[]; fighters: WeighFighter[]; notes: string[] } {
  const lines = articleLines(html);
  const bouts: WeighBout[] = [];
  const seen = new Set<string>();
  let first = -1;
  lines.forEach((l, i) => {
    const b = parseBoutLine(l);
    if (!b) return;
    if (first < 0) first = i;
    const k = `${b.a.name}|${b.b.name}`.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    bouts.push(b);
  });
  // Footnotes, under the bouts: "*Marshall weighed in above the featherweight
  // limit of 146 pounds…". Lines above the first bout (the intro) never count.
  const notes = first < 0 ? [] : lines.slice(first + 1).filter(l => !parseBoutLine(l) && l.length < 600
    && (/^\*/.test(l) || /weigh(?:ed)?[-\s]?in\s+(?:at\s+[\d.]+\s*(?:pounds?|lbs?)?,?\s*)?(?:[\d.]+\s*(?:pounds?|lbs?)\.?\s+)?(?:above|over|heavy)/i.test(l)));
  const fighters: WeighFighter[] = [];
  for (const b of bouts) {
    for (const [me, them] of [[b.a, b.b], [b.b, b.a]] as const) {
      const note = notes.find(n => footnoteNames(n, me.name) && !footnoteNames(n, them.name))
        ?? notes.find(n => footnoteNames(n, me.name)) ?? null;
      const missNote = !!note && /above|over|heavy|missed/i.test(note) && footnoteNames(note.split(/\.\s/)[0], me.name);
      const missed = me.star || missNote;
      const byNote = note ? note.match(/(\d+(?:\.\d+)?)\s*(?:pounds?|lbs?)\.?\s+(?:above|over|heavy)/i) : null;
      const limitNote = note ? note.match(/limit\s+of\s+(\d{3}(?:\.\d+)?)/i) : null;
      const limit = (limitNote ? num(limitNote[1]) : null) ?? boutLimit(b.cls, b.title, b.catchLbs);
      let over: number | null = null;
      if (missed) {
        const v = byNote ? Number(byNote[1]) : NaN;
        if (Number.isFinite(v) && v > 0 && v < 30) over = v;
        else if (me.lbs != null && limit != null && me.lbs > limit) over = Math.round((me.lbs - limit) * 10) / 10;
      }
      fighters.push({
        name: me.name, opp: them.name, lbs: me.lbs, limit, missed, over, cls: b.cls,
        note: note ? note.replace(/^\*+\s*/, '').slice(0, 220) : null,
        off: !!note && /cancel|scrapped|called off|will not (?:take place|go ahead)|has been (?:removed|pulled)/i.test(note),
      });
    }
  }
  return { bouts, fighters, notes };
}

// ── Finding it ────────────────────────────────────────────────────────────

const slug = (s: string): string => fold(s).toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The card's headliners from its name ("UFC Fight Night: Moicano vs. Nolan"). */
export function eventHeads(event: string): { card: string; heads: string[] } {
  const colon = event.indexOf(':');
  const title = colon >= 0 ? event.slice(colon + 1) : event;
  const sides = title.split(/\s+vs\.?\s+/i).map(s => s.trim()).filter(Boolean);
  const no = (event.match(/\bUFC\s+(\d{2,4})\b/i) || [])[1];
  const card = no ? `ufc-${no}` : slug(colon >= 0 ? event.slice(0, colon) : event.replace(/\s*:.*$/, '')) || 'ufc-fight-night';
  return { card, heads: sides.length === 2 ? sides.map(slug) : [] };
}

/** The addresses UFC.com has used for a card's weigh-in article, most likely first. */
export function weighInUrls(event: string): string[] {
  const { card, heads } = eventHeads(event);
  const vs = heads.length === 2 ? `${heads[0]}-vs-${heads[1]}` : '';
  const slugs = [
    vs && `official-weigh-results-${card}-${vs}`,
    vs && `official-weigh-in-results-${card}-${vs}`,
    vs && `${card}-official-weigh-results-${heads[0]}-${heads[1]}`,
    vs && `${card}-official-weigh-in-results-${vs}`,
    vs && `${card}-weigh-in-results-${vs}`,
    `official-weigh-results-${card}`,
  ].filter(Boolean) as string[];
  return [...new Set(slugs)].map(s => `https://www.ufc.com/news/${s}`);
}

/** The weigh-in article for the card among the links on UFC.com's news page. */
export function findWeighInLink(newsHtml: string, event: string): string | null {
  const { card, heads } = eventHeads(event);
  for (const m of newsHtml.matchAll(/href="([^"]*weigh[^"]*)"/gi)) {
    const href = m[1].toLowerCase();
    if (!/\/news\//.test(href) || !/result/.test(href)) continue;
    const hits = heads.filter(h => href.includes(h)).length;
    if (hits === 2 || (hits === 1 && href.includes(card))) return new URL(m[1], 'https://www.ufc.com').href;
  }
  return null;
}

/** The read the analyzer keeps. */
export function buildWeighIns(event: string, url: string, fighters: WeighFighter[], now = Date.now()): WeighIns {
  const done = fighters.length > 0 && fighters.every(f => f.lbs != null);
  const misses = fighters.filter(f => f.missed).length;
  const sig = fighters.map(f => `${f.name}:${f.lbs ?? ''}:${f.missed ? 1 : 0}:${f.over ?? ''}:${f.off ? 1 : 0}`).join('|');
  return { v: 1, event, url, at: now, done, fighters, misses, sig };
}

/** Same card: the same headliners in the event names. */
export function sameCard(a: string, b: string): boolean {
  const x = eventHeads(a).heads, y = eventHeads(b).heads;
  return x.length === 2 && y.length === 2 && [...x].sort().join('|') === [...y].sort().join('|');
}

// ── Matching a board fighter ──────────────────────────────────────────────

const flat = (s: string): string => fold(s).toLowerCase().replace(/[^a-z]/g, '');

/** His official result: by full name (spaces, accents and apostrophes don't
 *  count), then surname and first initial, then as his opponent's opponent. */
export function weighInFor(state: WeighIns | null | undefined, name: string, opp?: string | null): WeighFighter | null {
  const list = state?.fighters || [];
  if (!list.length || !name) return null;
  const me = flat(name);
  const exact = list.find(f => flat(f.name) === me);
  if (exact) return exact;
  const ws = nameWords(name);
  const last = ws[ws.length - 1] || '', init = (ws[0] || '')[0] || '';
  const loose = list.filter(f => {
    const fw = nameWords(f.name);
    return fw[fw.length - 1] === last && (fw[0] || '')[0] === init;
  });
  if (loose.length === 1) return loose[0];
  if (opp) {
    const o = flat(opp);
    const viaOpp = list.filter(f => flat(f.opp) === o);
    if (viaOpp.length === 1) return viaOpp[0];
  }
  return null;
}

/** "148 lb, 2 lb over the featherweight limit of 146" for a tooltip. */
export function weighInText(f: WeighFighter): string {
  const lbs = (v: number): string => (v % 1 === 0 ? String(v) : v.toFixed(1));
  if (f.lbs == null) return f.missed ? 'missed weight (UFC.com)' : 'not on the scale yet';
  const cls = f.cls ? f.cls.toLowerCase().replace(/^women[’']?s\s+/, "women's ") : '';
  const lim = f.limit != null ? `the ${cls ? `${cls} ` : ''}limit of ${lbs(f.limit)}` : 'the limit';
  if (f.missed) return `${lbs(f.lbs)} lb, ${f.over != null ? `${lbs(f.over)} lb ` : ''}over ${lim}${f.off ? '. The bout is off' : ''}`;
  return `${lbs(f.lbs)} lb, on weight${f.limit != null ? ` (${lim})` : ''}`;
}
