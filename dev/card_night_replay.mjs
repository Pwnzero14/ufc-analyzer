// READ-ONLY. GLOW-UP 594 — replays a card-night capture.
//
//   node dev/card_night_replay.mjs <ufc-card-capture-*.json> [--images] [--bout <name>] [--quiet]
//
// The capture is what the laptop's extension saved around a card (⋯ More > 🎬 Save
// card capture, or Card week's backup step): each UFCStats event / fight page and
// each ufc.com scorecards page and image it read, a new copy only when the content
// changed (services/card-night-capture.ts). It lands in the project folder at
// captures/, so a cloud thread stages it from his laptop folder.
//
// This runs the extension's own parsers (dist/, so `npm run build` first) over every
// copy in time order and prints what each one made of it, the way the laptop saw it
// on the night:
//   event page   bouts done k/n, which bout just got a result
//   fight page   names, W/L posted, rounds posted, method / round / time
//   scorecards   which card's article the list links, the images in an article
//   images       (--images, needs the pre-installed Playwright to decode PNGs) the
//                scorecard reader's round margins and problems
// and ends with FLAGS: things that broke a card night before (a bout that loses its
// result, a result posted with no rounds, a method or round that changes after the
// first final read, a fight graded while one before it on the card isn't, a card's
// article missing, an image the reader can't read).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const file = argv.find(a => a.endsWith('.json'));
if (!file) { console.error('usage: node dev/card_night_replay.mjs <capture.json> [--images] [--bout <name>] [--quiet]'); process.exit(1); }
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const IMAGES = argv.includes('--images');
const QUIET = argv.includes('--quiet');
const BOUT = (opt('--bout') || '').toLowerCase();

const dist = p => import(pathToFileURL(path.resolve('dist', p)).href);
const { eventBoutLinks, parseLiveRounds } = await dist('services/live-pace.js');
const { parseFightDetailStats } = await dist('analyzer/parsers.js');
const { findArticle, articleImages } = await dist('services/scorecards.js');
const { readScorecard, SCORECARD_WIDTH } = await dist('services/scorecard-reader.js');

const cap = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!cap.__ufcCardCapture) { console.error(`${file} is not a card capture`); process.exit(1); }
const pages = [...cap.pages].sort((a, b) => a.at - b.at);
const t0 = pages[0]?.at;
const hhmm = at => new Date(at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
const short = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/^ufcstats\.com\//, '').slice(0, 60);
const flags = [];
const flag = (at, msg) => flags.push(`${hhmm(at)}  ${msg}`);
const say = (at, msg) => { if (!QUIET) console.log(`${hhmm(at)}  ${msg}`); };
const wantBout = names => !BOUT || names.some(n => n.toLowerCase().includes(BOUT));

console.log(`capture: ${path.basename(file)}  exported ${cap.exportedAt}`);
console.log(`cards: ${cap.cards.map(c => `${c.event} (${c.date})`).join(' | ') || '—'}`);
console.log(`pages: ${pages.length} copies of ${new Set(pages.map(p => p.url)).size} addresses${t0 ? `, ${hhmm(t0)} to ${hhmm(pages[pages.length - 1].at)}` : ''}\n`);

// ── PNG decode (only with --images) ─────────────────────────────────────────
let browser = null, page = null;
async function pixels(dataUrl) {
  if (!page) {
    const { chromium } = createRequire(import.meta.url)('playwright');
    browser = await chromium.launch();
    page = await browser.newPage();
  }
  const out = await page.evaluate(async ([src, W]) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('decode failed')); img.src = src; });
    const h = Math.round(img.height * W / img.width);
    const c = document.createElement('canvas'); c.width = W; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, h); ctx.drawImage(img, 0, 0, W, h);
    return { w: W, h, px: Array.from(ctx.getImageData(0, 0, W, h).data) };
  }, [dataUrl, SCORECARD_WIDTH]);
  return { px: Uint8ClampedArray.from(out.px), w: out.w, h: out.h };
}

// ── replay ──────────────────────────────────────────────────────────────────
const evState = new Map();     // event url -> Map(fight url -> done)
const fightState = new Map();  // fight url -> { final, rounds, method, round, time, finalAt, zeroSince }
const imgSeen = new Map();     // image url -> article it came from
for (const p of pages) {
  const u = p.url;
  if (p.type === 'html' && /event-details\//i.test(u)) {
    const bouts = eventBoutLinks(p.body);
    const prev = evState.get(u) || new Map();
    const now = new Map(bouts.map(b => [b.url, b.done]));
    const fresh = bouts.filter(b => b.done && !prev.get(b.url));
    const lost = bouts.filter(b => !b.done && prev.get(b.url));
    evState.set(u, now);
    const n = bouts.length, k = bouts.filter(b => b.done).length;
    say(p.at, `EVENT ${short(u)}  ${k}/${n} done${fresh.length ? `  + ${fresh.map(b => b.names.join(' vs ')).join(', ')}` : ''}`);
    for (const b of lost) flag(p.at, `${b.names.join(' vs ')} lost its result on the event page`);
    // Page order is main event first, so the card runs bottom up: a bout done while
    // one below it (earlier on the card) isn't is what froze Fight night's NEXT (579b).
    for (const b of fresh) {
      const i = bouts.indexOf(b);
      const behind = bouts.slice(i + 1).filter(x => !x.done);
      if (behind.length) flag(p.at, `${b.names.join(' vs ')} got a result while ${behind.map(x => x.names.join(' vs ')).join(', ')} (earlier on the card) had none`);
    }
    if (!n) flag(p.at, `event page ${short(u)} listed no bouts (layout change or a block page?)`);
    continue;
  }
  if (p.type === 'html' && /fight-details\//i.test(u)) {
    const lb = parseLiveRounds(p.body, u, p.at);
    if (!lb) { flag(p.at, `fight page ${short(u)} didn't parse (no fighter names)`); continue; }
    if (!wantBout(lb.names)) continue;
    const st = parseFightDetailStats(p.body, lb.names[0], null) || {};
    const r = lb.rounds[0].length;
    const was = fightState.get(u);
    const cur = { final: lb.final, rounds: r, method: st.method ?? null, round: st.round ?? null, time: st.timeSecs ?? null,
      finalAt: was?.finalAt ?? (lb.final ? p.at : null), zeroSince: was?.zeroSince ?? null, flaggedZero: was?.flaggedZero };
    if (lb.final && r === 0 && cur.zeroSince == null) cur.zeroSince = p.at;
    if (r > 0 && cur.zeroSince != null) {
      if (p.at - cur.zeroSince > 30 * 60_000 && !cur.flaggedZero) flag(p.at, `${lb.names.join(' vs ')}: round stats came ${Math.round((p.at - cur.zeroSince) / 60_000)} min after the W/L`);
      cur.zeroSince = null; cur.flaggedZero = true;
    }
    const ss = lb.rounds.map(rs => rs.map(x => x.ss).join('/') || '—').join(' | ');
    const tm = cur.time != null ? `${Math.floor(cur.time / 60)}:${String(cur.time % 60).padStart(2, '0')}` : '—';
    say(p.at, `FIGHT ${lb.names.join(' vs ')}  ${lb.final ? 'W/L posted' : 'no result'}  rounds ${r}  SS ${ss}  ${cur.method || '—'} R${cur.round ?? '—'} ${tm}`);
    if (was?.final && !lb.final) flag(p.at, `${lb.names.join(' vs ')}: the W/L went away again`);
    if (was?.final && lb.final && was.method && (was.method !== cur.method || was.round !== cur.round))
      flag(p.at, `${lb.names.join(' vs ')}: result changed after it was final (${was.method} R${was.round} -> ${cur.method} R${cur.round})`);
    if (was && r < was.rounds) flag(p.at, `${lb.names.join(' vs ')}: rounds posted went down (${was.rounds} -> ${r})`);
    if (lb.final && r === 0 && cur.zeroSince != null && p.at - cur.zeroSince > 30 * 60_000 && !cur.flaggedZero) {
      flag(p.at, `${lb.names.join(' vs ')}: W/L posted but no round stats for ${Math.round((p.at - cur.zeroSince) / 60_000)} min`);
      cur.flaggedZero = true;
    }
    fightState.set(u, cur);
    continue;
  }
  if (p.type === 'html' && /ufc\.com\/scorecards\b/i.test(u)) {
    for (const c of cap.cards) {
      const a = findArticle(p.body, c.event);
      say(p.at, `SCORECARDS list: ${c.event} -> ${a ? short(a) : 'not linked'}`);
    }
    continue;
  }
  if (p.type === 'html' && /scorecards/i.test(u)) {
    const imgs = articleImages(p.body);
    for (const im of imgs) imgSeen.set(im.url, u);
    say(p.at, `ARTICLE ${short(u)}  ${imgs.length} image(s)${imgs.length ? ': ' + imgs.map(im => im.red && im.blue ? `${im.red.join(' ')} vs ${im.blue.join(' ')}` : (im.heading || '?').slice(0, 30)).join(', ') : ''}`);
    if (!imgs.length) flag(p.at, `article ${short(u)} had no scorecard images`);
    continue;
  }
  if (p.type === 'image') {
    if (!IMAGES) { say(p.at, `IMAGE ${short(u)} (run with --images to read it)`); continue; }
    try {
      const { px, w, h } = await pixels(p.body);
      const read = readScorecard(px, w, h);
      const m = read.margins.map((x, i) => `R${i + 1} ${x == null ? '?' : (x > 0 ? '+' : '') + x}`).join(', ');
      say(p.at, `IMAGE ${short(u)}  ${read.rounds} rounds, red-blue: ${m}${read.problems.length ? `  problems: ${read.problems.join('; ')}` : ''}`);
      // A blank round (the fight ended before it) is null too; only ink that didn't read counts.
      const bad = read.margins.map((_, i) => i).filter(i => read.judges.some(j => j.bad?.[i] || Number.isNaN(j.red[i]) || Number.isNaN(j.blue[i])));
      const totals = read.judges.filter(j => j.totalsOk === false).length;
      if (bad.length || totals || read.problems.length) flag(p.at, `scorecard ${short(u)}: ${bad.length ? `R${bad.map(i => i + 1).join(', R')} didn't read` : totals ? `${totals} judge total(s) don't match the rounds` : 'read with problems'}${read.problems[0] ? ` (${read.problems[0]})` : ''}`);
    } catch (e) {
      flag(p.at, `scorecard ${short(u)} didn't decode: ${e.message}`);
    }
    continue;
  }
  say(p.at, `OTHER ${short(u)}`);
}
if (browser) await browser.close();

// Bouts that ended the capture with W/L posted but never any round stats.
for (const [u, s] of fightState) if (s.final && s.rounds === 0 && !s.flaggedZero) flag(s.finalAt || t0, `${short(u)}: W/L posted, round stats never appeared in the capture`);

console.log(`\nFLAGS (${flags.length})`);
for (const f of flags) console.log('  ' + f);
if (!flags.length) console.log('  none');
