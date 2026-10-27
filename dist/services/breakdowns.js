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
// The notes don't move a lean. Their stat signals are what each analyst's read
// implies for the props, kept with the card so they can be graded against
// results before they ever earn a say in the model.
import { fnNormName } from './fight-night.js';
import { lwSameFighter } from './line-watch.js';
import { cardWeekKey, cardEventName } from './card-week.js';
export const BD_LINKS_KEY = 'breakdown_links_v1';
export const BD_STATUS_KEY = 'breakdown_status_v1';
export const BD_NOTES_KEY = 'breakdown_notes_v1';
/** Where Claude writes the notes, inside the project (= extension) folder. */
export const BD_NOTES_FILE = 'breakdowns/notes.json';
/** chrome.downloads paths, relative to Downloads (the project lives in Downloads/ufc_project_v2). */
export const BD_DOWNLOAD_DIR = 'ufc_project_v2/breakdowns';
/** A failed capture is tried again after this long, at most BD_MAX_TRIES times in all. */
export const BD_RETRY_MS = 30 * 60000;
export const BD_MAX_TRIES = 3;
/** Cards of notes kept (newest first). */
export const BD_KEEP_CARDS = 12;
/** The upcoming card as the breakdowns file it: the same key the fight night tracker uses. */
export function bdCardOf(raw) {
    let c = raw;
    if (typeof raw === 'string') {
        try {
            c = JSON.parse(raw);
        }
        catch {
            return null;
        }
    }
    if (!c || !c.event)
        return null;
    const event = cardEventName(c.event, c.fighters);
    const bouts = (c.fighters || []).filter(f => f && f.f1 && f.f2).map(f => ({ f1: f.f1, f2: f.f2, rounds: f.scheduledRounds === 5 ? 5 : 3 }));
    return { event, date: String(c.date || ''), key: cardWeekKey(event), bouts };
}
export const BD_STATS = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl', 'kd'];
export const BD_STAT_LABEL = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ft: 'FT', ctrl: 'CTRL', kd: 'KD' };
/** The 11-character video id in any YouTube link (watch, youtu.be, live, shorts, embed), or a bare id. */
export function youtubeId(input) {
    const s = String(input || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s))
        return s;
    let u;
    try {
        u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    }
    catch {
        return null;
    }
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
    let id = null;
    if (host === 'youtu.be')
        id = u.pathname.split('/')[1] || null;
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        id = u.searchParams.get('v');
        if (!id) {
            const m = u.pathname.match(/^\/(?:live|shorts|embed|v)\/([^/?#]+)/);
            id = m ? m[1] : null;
        }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
export const bdWatchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
/** The card's links, newest first. */
export function bdLinksFor(raw, cardKey) {
    const all = raw && typeof raw === 'object' ? raw[cardKey] : null;
    if (!all || typeof all !== 'object')
        return [];
    return Object.values(all).filter(l => l && typeof l.id === 'string').sort((a, b) => (b.at || 0) - (a.at || 0));
}
/** Adds a link to the card (a no-op when it's already there). */
export function bdAddLink(raw, cardKey, link) {
    const all = raw && typeof raw === 'object' ? { ...raw } : {};
    const card = { ...(all[cardKey] || {}) };
    if (!card[link.id])
        card[link.id] = link;
    all[cardKey] = card;
    return all;
}
export function bdRemoveLink(raw, cardKey, id) {
    const all = raw && typeof raw === 'object' ? { ...raw } : {};
    const card = { ...(all[cardKey] || {}) };
    delete card[id];
    if (Object.keys(card).length)
        all[cardKey] = card;
    else
        delete all[cardKey];
    return all;
}
/** Links still waiting for a transcript: never tried, or failed a while ago with tries left. */
export function bdPending(links, status, now, cards) {
    const st = (status && typeof status === 'object' ? status : {});
    const out = [];
    for (const [card, items] of Object.entries((links && typeof links === 'object' ? links : {}))) {
        if (cards && !cards.includes(card))
            continue;
        for (const link of Object.values(items || {})) {
            if (!link || !link.id)
                continue;
            const s = st[link.id];
            if (!s) {
                out.push({ card, link });
                continue;
            }
            if (s.state === 'saved')
                continue;
            // A capture cut off by a reload is left 'working'; after the retry wait it counts as failed.
            if (s.tries >= BD_MAX_TRIES || now - s.at < BD_RETRY_MS)
                continue;
            out.push({ card, link });
        }
    }
    return out.sort((a, b) => a.link.at - b.link.at);
}
const isStr = (v) => typeof v === 'string' && v.length > 0;
/** True for a notes file in the shape the skill writes. */
export function isBdNotes(v) {
    const d = v;
    if (!d || d.v !== 1 || !d.card || !isStr(d.card.key) || !isStr(d.card.event) || !isStr(d.at))
        return false;
    if (!Array.isArray(d.sources) || !Array.isArray(d.fights))
        return false;
    return d.fights.every(f => f && isStr(f.f1) && isStr(f.f2) && Array.isArray(f.picks) && Array.isArray(f.signals)
        && f.signals.every(s => s && BD_STATS.includes(s.stat) && (s.dir === 'over' || s.dir === 'under' || s.dir === 'split') && Number.isFinite(s.n) && Number.isFinite(s.of)));
}
/** Problems in a notes file, in plain words (empty when it's fine). For the skill's check script. */
export function bdNotesProblems(v) {
    const out = [];
    const d = v;
    if (!d || typeof d !== 'object')
        return ['not a JSON object'];
    if (d.v !== 1)
        out.push('v must be 1');
    if (!d.card || !isStr(d.card.key) || !isStr(d.card.event))
        out.push('card needs event and key');
    if (!isStr(d.at) || !Number.isFinite(Date.parse(d.at)))
        out.push('at must be an ISO time');
    if (!Array.isArray(d.sources) || !d.sources.length)
        out.push('sources is empty');
    const srcIds = new Set((d.sources || []).map(s => s && s.id));
    (d.fights || []).forEach((f, i) => {
        const where = `fight ${i + 1} (${f?.f1 || '?'} vs ${f?.f2 || '?'})`;
        if (!f || !isStr(f.f1) || !isStr(f.f2)) {
            out.push(`${where}: f1 and f2 are required`);
            return;
        }
        if (!Array.isArray(f.picks))
            out.push(`${where}: picks must be a list`);
        for (const p of f.picks || [])
            if (!srcIds.has(p.src))
                out.push(`${where}: pick from unknown source "${p.src}"`);
        if (!Array.isArray(f.signals)) {
            out.push(`${where}: signals must be a list`);
            return;
        }
        for (const s of f.signals) {
            if (!BD_STATS.includes(s.stat))
                out.push(`${where}: unknown stat "${s.stat}"`);
            if (s.dir !== 'over' && s.dir !== 'under' && s.dir !== 'split')
                out.push(`${where}: dir must be over, under or split`);
            if (!(s.n >= 0 && s.of >= 1 && s.n <= s.of))
                out.push(`${where}: n/of must be counts with n ≤ of`);
            if (s.fighter != null && fnNormName(s.fighter) !== fnNormName(f.f1) && fnNormName(s.fighter) !== fnNormName(f.f2))
                out.push(`${where}: signal names ${s.fighter}, who isn't in this fight`);
            if (s.stat === 'ft' && s.fighter != null)
                out.push(`${where}: an FT signal is the fight's, so fighter must be null`);
        }
    });
    if (!out.length && !isBdNotes(d))
        out.push('shape check failed');
    return out;
}
/** Keeps the new notes for their card (newest BD_KEEP_CARDS cards). `changed` false when they're already in. */
export function bdMergeNotes(stored, doc, now = Date.now()) {
    const cur = (stored && typeof stored === 'object' ? stored : {});
    const had = cur[doc.card.key];
    if (had && had.at === doc.at)
        return { notes: cur, changed: false };
    const next = { ...cur, [doc.card.key]: { ...doc, importedAt: now } };
    const keep = Object.entries(next).sort((a, b) => (b[1].importedAt || 0) - (a[1].importedAt || 0)).slice(0, BD_KEEP_CARDS);
    return { notes: Object.fromEntries(keep), changed: true };
}
/** The notes' sources joined to the card's links (by 'notes'), so the window lists them. Null when nothing's new. */
export function bdSourceLinks(raw, doc, now) {
    let out = null;
    for (const s of doc.sources) {
        const id = s.video ? youtubeId(s.video) : null;
        if (!id)
            continue;
        if (bdLinksFor(out ?? raw, doc.card.key).some(l => l.id === id))
            continue;
        out = bdAddLink(out ?? raw, doc.card.key, { id, url: bdWatchUrl(id), at: now, by: 'notes', event: doc.card.event });
    }
    return out;
}
const same = (a, b) => {
    const x = fnNormName(a), y = fnNormName(b);
    return !!x && !!y && (x === y || lwSameFighter(x, y));
};
/** The notes' fight for a fighter on the card. */
export function bdFightFor(doc, name) {
    if (!doc)
        return null;
    return doc.fights.find(f => same(f.f1, name) || same(f.f2, name)) || null;
}
/** A fighter's signals in his fight, then the fight's own (fight time). */
export function bdSignalsFor(doc, name) {
    const f = bdFightFor(doc, name);
    if (!f)
        return [];
    return [...f.signals.filter(s => s.fighter != null && same(s.fighter, name)), ...f.signals.filter(s => s.fighter == null)];
}
/**
 * What the breakdowns say about one pick: the fighter's signal on that stat (the
 * fight's for fight time), against the pick's side. Null when they say nothing.
 */
export function bdPickVerdict(doc, name, stat, dir) {
    const f = bdFightFor(doc, name);
    if (!f || f.status === 'off')
        return null;
    const s = f.signals.find(x => x.stat === stat && (stat === 'ft' ? x.fighter == null : x.fighter != null && same(x.fighter, name)));
    if (!s)
        return null;
    if (s.dir === 'split')
        return { tone: 'split', n: s.n, of: s.of, why: s.why, signal: s };
    return { tone: s.dir === dir ? 'agree' : 'against', n: s.n, of: s.of, why: s.why, signal: s };
}
const pad = (n) => String(n).padStart(2, '0');
export function bdClock(secs) {
    const s = Math.max(0, Math.floor(secs));
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}
/** YouTube's json3 caption events → timestamped paragraphs of about `size` characters. */
export function bdParagraphs(events, size = 900) {
    const out = [];
    let cur = '', st = 0;
    for (const ev of events || []) {
        if (!ev || !Array.isArray(ev.segs))
            continue;
        const t = ev.segs.map(s => s?.utf8 || '').join('').replace(/\n/g, ' ').replace(/\[(?:music|applause|laughter)\]/gi, '').trim();
        if (!t)
            continue;
        if (!cur) {
            st = Math.floor((ev.tStartMs || 0) / 1000);
            cur = t;
            continue;
        }
        cur += ' ' + t;
        if (cur.length > size) {
            out.push(`[${bdClock(st)}] ${cur.replace(/\s+/g, ' ')}`);
            cur = '';
        }
    }
    if (cur)
        out.push(`[${bdClock(st)}] ${cur.replace(/\s+/g, ' ')}`);
    return out.join('\n');
}
/** The saved transcript file: a short header Claude reads first, then the text. */
export function bdTranscriptFile(id, meta, card, body, savedAt) {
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
//# sourceMappingURL=breakdowns.js.map