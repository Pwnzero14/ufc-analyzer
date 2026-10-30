// ── GLOW-UP 631 · STRENGTH OF SCHEDULE (tapology.com) ───────────────────────
// Tapology scores every UFC fighter's last six UFC opponents on a 1-99 scale
// (each opponent gets a 1-10 tier; the six are summed and adjusted) and shows
// it on fighter profiles, event pages and its UFC rankings, whose division
// lists run deep enough to cover the roster. There is no API, and tapology.com
// sits behind a Cloudflare check that turns away plain requests, so the
// laptop's background reads every division's rankings page in a quiet
// background tab (a real browser passes the check), then the card's event page
// and profiles for anyone on the card the rankings didn't have.
// It keeps them under SOS_KEY, which reaches the phone with the snapshot.
//
// The page markup isn't documented, so the reader is deliberately tolerant and
// strict at once: a number counts only when it sits under an element marked as
// strength of schedule (class, title, label) or right under the page's own
// "Strength of Schedule" label. Anything it can't pin to one fighter is left
// out: no number is ever guessed. Display only: nothing here moves a lean.
export const SOS_KEY = 'tapology_sos_v1';
export const SOS_LIST_URL = 'https://www.tapology.com/fightcenter?group=ufc&schedule=upcoming';
/** One division's rankings; its page links to the others. Each list runs deep (60+ names). */
export const SOS_RANKINGS_URL = 'https://www.tapology.com/rankings/ufc/ultimate-fighting-championship-mens-featherweight-145-pounds';
export const SOS_MAX_RANKINGS = 16;
/** Once a day is plenty: the score only moves when someone fights. */
export const SOS_REFRESH_MS = 20 * 3600000;
export const SOS_MAX_PROFILES = 30;
export const SOS_TIERS = [
    { tier: 'elite', min: 75, label: 'ELITE', text: 'a run of contenders and champions' },
    { tier: 'strong', min: 60, label: 'STRONG', text: 'mostly ranked or rising opposition' },
    { tier: 'average', min: 40, label: 'AVERAGE', text: 'a normal UFC mix' },
    { tier: 'soft', min: 1, label: 'SOFT', text: 'mostly unranked or lower-tier opposition' },
];
export function sosTier(sos) {
    return SOS_TIERS.find((t) => sos >= t.min) || SOS_TIERS[SOS_TIERS.length - 1];
}
export function isSosStore(v) {
    const s = v;
    return !!s && s.v === 1 && typeof s.fetchedAt === 'number' && Array.isArray(s.fighters);
}
export function sosCardKey(card) {
    return card ? `${card.event || ''}|${card.date || ''}` : '';
}
/** Lower case, no accents, no quoted nickname, letters and spaces only. */
export function sosNorm(name) {
    return String(name || '')
        .replace(/["“”][^"“”]*["“”]/g, ' ')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
/** Same fighter: full name, or same last name and first initial. */
export function sosSameName(a, b) {
    const x = sosNorm(a), y = sosNorm(b);
    if (!x || !y)
        return false;
    if (x === y)
        return true;
    const xs = x.split(' '), ys = y.split(' ');
    return xs.length > 1 && ys.length > 1 && xs[xs.length - 1] === ys[ys.length - 1] && xs[0][0] === ys[0][0];
}
/** The card's Tapology event among the listed ones: UFC number, then the headliners' names. */
export function sosPickEvent(links, card) {
    const num = String(card.event || '').match(/\bUFC\s*(\d{3})\b/i)?.[1];
    const heads = (card.fighters || []).slice(0, 2).flatMap((b) => [b.f1, b.f2]).map((n) => sosNorm(n).split(' ').pop() || '').filter((n) => n.length > 2);
    let best = null;
    let bestScore = 0;
    for (const l of links) {
        let path = l.href;
        try {
            path = decodeURIComponent(l.href);
        }
        catch { /* keep it raw */ }
        const raw = `${l.text} ${path.replace(/[-_/]/g, ' ')}`;
        const hay = sosNorm(raw);
        let score = 0;
        if (num && new RegExp(`\\bufc\\s*${num}\\b`, 'i').test(raw))
            score += 3;
        for (const h of heads)
            if (new RegExp(`\\b${h}\\b`).test(hay))
                score += 1;
        if (score > bestScore) {
            bestScore = score;
            best = l;
        }
    }
    return bestScore >= 2 ? best : null;
}
/**
 * Runs inside the Tapology tab (chrome.scripting.executeScript), so it must not
 * touch anything outside itself.
 */
export function readTapologySos() {
    const FIGHTER = /\/fightcenter\/fighters\/[^/?#]+\/?$/;
    const HINT = /\bsos\b|sos[-_]|[-_]sos|schedule/i;
    const clean = (s) => s.replace(/["“”][^"“”]*["“”]/g, ' ').replace(/\s+/g, ' ').trim();
    const body = document.body;
    const ready = !!body && !/just a moment|attention required/i.test(document.title) && !!document.querySelector('a[href*="/fightcenter/"]');
    const out = { title: document.title, url: location.href, ready, label: false, events: [], rankings: [], links: [], found: [] };
    if (!ready)
        return out;
    for (const a of Array.from(document.querySelectorAll('a[href*="/fightcenter/events/"]'))) {
        const text = clean(a.textContent || '');
        if (text)
            out.events.push({ href: a.href.split(/[?#]/)[0], text: text.slice(0, 160) });
    }
    const here = location.href.split(/[?#]/)[0];
    out.rankings = [...new Set(Array.from(document.querySelectorAll('a[href*="/rankings/ufc/"]'))
            .map((a) => a.href.split(/[?#]/)[0]).filter((h) => /\/rankings\/ufc\/[^/]+\/?$/.test(h) && h !== here))];
    const anchors = Array.from(document.querySelectorAll('a[href*="/fightcenter/fighters/"]'))
        .filter((a) => FIGHTER.test(a.href.split(/[?#]/)[0]) && clean(a.textContent || '').length > 2);
    const nameOf = new Map();
    for (const a of anchors) {
        const href = a.href.split(/[?#]/)[0];
        const name = clean(a.textContent || '');
        if (name.length > (nameOf.get(href) || '').length)
            nameOf.set(href, name);
    }
    out.links = [...nameOf].map(([href, name]) => ({ href, name }));
    const own = (el) => Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent || '').join(' ');
    const labels = Array.from(document.querySelectorAll('body *')).filter((el) => /strength\s+of\s+schedule/i.test(own(el)) || /^\s*strength\s+of\s+schedule\s*$/i.test(el.innerText || ''));
    out.label = labels.length > 0;
    const hinted = (el) => {
        let cur = el;
        for (let i = 0; cur && i < 5; i++, cur = cur.parentElement) {
            for (const at of Array.from(cur.attributes))
                if (at.name !== 'href' && at.name !== 'src' && HINT.test(at.value))
                    return true;
        }
        return false;
    };
    const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    // A lone 1-99 in its own element (an SVG <text> counts).
    const numbers = Array.from(document.querySelectorAll('body *')).filter((el) => el.children.length === 0 && /^\s*\d{1,2}\s*$/.test(el.textContent || '') && Number(el.textContent) >= 1);
    let picked = numbers.filter(hinted);
    // No marked numbers: the ones in the same column as the page's label, below it.
    if (!picked.length && labels.length) {
        const lab = labels.reduce((a, b) => ((a.textContent || '').length <= (b.textContent || '').length ? a : b));
        const [lx, ly] = center(lab);
        picked = numbers.filter((el) => { const [x, y] = center(el); return Math.abs(x - lx) < 40 && y > ly - 5 && el.getBoundingClientRect().width > 0; });
    }
    const onProfile = FIGHTER.test(location.pathname);
    const onRankings = /\/rankings\//.test(location.pathname);
    const pageName = clean((document.querySelector('h1')?.textContent || '').split(/\|/)[0]);
    const vals = new Map();
    const give = (href, sos) => {
        const prev = vals.get(href);
        vals.set(href, prev === undefined || prev === sos ? sos : null); // two different numbers for one man: drop him
    };
    for (const el of picked) {
        const sos = Number((el.textContent || '').trim());
        if (onProfile && picked.length === 1) {
            give(location.href.split(/[?#]/)[0], sos);
            break;
        }
        // The nearest fighter link in the smallest block that holds one.
        let box = el.parentElement;
        let cands = [];
        for (let i = 0; box && i < 10 && !cands.length; i++, box = box.parentElement) {
            cands = Array.from(box.querySelectorAll('a[href*="/fightcenter/fighters/"]')).filter((a) => FIGHTER.test(a.href.split(/[?#]/)[0]) && nameOf.has(a.href.split(/[?#]/)[0]));
        }
        const hrefs = [...new Set(cands.map((a) => a.href.split(/[?#]/)[0]))];
        if (!hrefs.length)
            continue;
        // A rankings row is one fighter (any other name in it is his next opponent): the first link is his.
        if (onRankings) {
            give(hrefs[0], sos);
            continue;
        }
        if (hrefs.length > 2)
            continue;
        if (hrefs.length === 1) {
            give(hrefs[0], sos);
            continue;
        }
        const [x, y] = center(el);
        const d = (a) => { const [ax, ay] = center(a); return Math.hypot(ax - x, ay - y); };
        const near = cands.slice().sort((a, b) => d(a) - d(b));
        const h0 = near[0].href.split(/[?#]/)[0];
        const other = near.find((a) => a.href.split(/[?#]/)[0] !== h0);
        if (other && d(other) - d(near[0]) < 20)
            continue; // too close to call
        give(h0, sos);
    }
    // A profile with the label but no marked number: the first lone 1-99 after the label in its block.
    if (onProfile && !vals.size && labels.length) {
        for (const lab of labels) {
            const host = lab.parentElement?.parentElement || lab.parentElement;
            const text = (host?.innerText || '').replace(/\s+/g, ' ');
            const m = text.match(/strength\s+of\s+schedule\s*[:?]?\s*(\d{1,2})(?![\d-])/i);
            if (m) {
                give(location.href.split(/[?#]/)[0], Number(m[1]));
                break;
            }
        }
    }
    for (const [href, sos] of vals) {
        if (sos == null || sos < 1 || sos > 99)
            continue;
        out.found.push({ href, name: nameOf.get(href) || (onProfile ? pageName : ''), sos });
    }
    if (!out.found.length && (labels.length || picked.length)) {
        const at = labels[0] || picked[0];
        out.sample = (at.parentElement?.parentElement?.outerHTML || at.outerHTML).replace(/\s+/g, ' ').slice(0, 1500);
    }
    return out;
}
//# sourceMappingURL=tapology-sos.js.map