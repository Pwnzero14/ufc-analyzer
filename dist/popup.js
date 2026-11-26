import { StorageService } from './services/index.js';
import { CONFIG } from './config/index.js';
/**
 * Popup script for the UFC extension
 * Displays captured lines and provides buttons for actions
 */
// GLOW-UP 911: each book's short code and colour are the analyzer's own
// (BP_SLATE_BOOK_ABBR and BOOK_COLORS in src/analyzer.ts), so a book looks the
// same in the popup as on the board.
// 912: `url` is the page a book's Open page button opens; its lines are captured
// when that page loads (the content script runs on every book site).
const DK_TD_URL = 'https://sportsbook.draftkings.com/leagues/mma/ufc?category=fights&subcategory=fighter-props&nav_1=takedowns-landed-o-u';
const PLATFORMS = [
    { id: 'pick6', code: 'P6', label: 'Pick6', color: '#4a9eff', url: CONFIG.platforms.pick6.url },
    { id: 'underdog', code: 'UD', label: CONFIG.platforms.underdog.label, color: '#b98bff', url: CONFIG.platforms.underdog.url },
    { id: 'betr', code: 'BTR', label: CONFIG.platforms.betr.label, color: '#ff9f45', url: CONFIG.platforms.betr.url },
    { id: 'prizepicks', code: 'PP', label: CONFIG.platforms.prizepicks.label, color: '#ff7ac8', url: CONFIG.platforms.prizepicks.url },
    { id: 'draftkings_sportsbook', code: 'DK', label: 'DraftKings Sportsbook', color: '#7de0ff', url: DK_TD_URL },
];
/** The background's line refresh alarm (background.ts LINE_REFRESH_ALARM). */
const LINE_REFRESH_ALARM = 'ufc_line_refresh';
/** It is armed once the card is a week out (scheduleLineRefresh: 168 hours). */
const AUTO_FETCH_LEAD_MS = 168 * 60 * 60 * 1000;
// The stats a book's chips count and its fighter table shows (first three that
// have lines). Colours are the analyzer's --stat-* family.
const STATS = [
    { key: 'line_fp', label: 'FP', color: '#56c3ff' },
    { key: 'line_ss', label: 'SS', color: '#2cd4d0' },
    { key: 'line_ss_r1', label: 'R1 SS', color: '#2cd4d0' },
    { key: 'line_td', label: 'TD', color: '#e2a12a' },
    { key: 'line_ft', label: 'FT', color: '#927dff' },
    { key: 'line_ctrl', label: 'CTRL', color: '#ff8345' },
];
function timeAgo(ts) {
    if (!ts)
        return '';
    const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diff < 60)
        return `${diff}s ago`;
    if (diff < 3600)
        return `${Math.floor(diff / 60)}m ago`;
    if (diff < 172800)
        return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
}
function openAnalyzer() {
    chrome.tabs.create({ url: chrome.runtime.getURL('analyzer.html') });
}
function render(lines) {
    const section = document.getElementById('platforms-section');
    if (!section)
        return;
    const expanded = new Set(Array.from(section.querySelectorAll('details[open]'), (book) => book.dataset.book));
    const focusedBook = section.contains(document.activeElement)
        ? document.activeElement?.closest('[data-book]')?.dataset.book
        : undefined;
    const books = document.createDocumentFragment();
    const plates = document.createDocumentFragment();
    let captured = 0;
    let focusTarget;
    PLATFORMS.forEach((p) => {
        const data = lines[p.id];
        const fighters = data?.fighters ?? [];
        const hasData = fighters.length > 0;
        if (hasData)
            captured++;
        const plate = document.createElement('span');
        plate.className = hasData ? 'plate captured' : 'plate';
        plate.style.setProperty('--book-color', p.color);
        const plateCode = document.createElement('b');
        plateCode.textContent = p.code;
        plate.appendChild(plateCode);
        plates.appendChild(plate);
        const book = hasData ? document.createElement('details') : document.createElement('div');
        book.className = hasData ? 'book' : 'book is-empty';
        book.dataset.book = p.id;
        book.style.setProperty('--book-color', p.color);
        const row = document.createElement(hasData ? 'summary' : 'div');
        row.className = 'book-row';
        const code = document.createElement('span');
        code.className = 'code';
        code.setAttribute('aria-hidden', 'true');
        code.textContent = p.code;
        const name = document.createElement('span');
        name.className = 'book-name';
        name.textContent = p.label;
        row.append(code, name);
        book.appendChild(row);
        books.appendChild(book);
        if (!hasData) {
            const state = document.createElement('span');
            state.className = 'sr-only';
            state.textContent = 'Not captured';
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'open-page';
            open.textContent = 'Open page';
            open.setAttribute('aria-label', `Open ${p.label} in a new tab`);
            open.addEventListener('click', () => { chrome.tabs.create({ url: p.url, active: true }); });
            row.append(state, open);
            if (focusedBook === p.id)
                focusTarget = open;
            return;
        }
        const timestamp = data?.capturedAt;
        if (timestamp && Number.isFinite(timestamp) && Math.abs(timestamp) <= 8.64e15) {
            const age = document.createElement('time');
            age.className = 'age';
            age.dateTime = new Date(timestamp).toISOString();
            age.textContent = timeAgo(timestamp);
            row.appendChild(age);
        }
        const present = STATS
            .map((s) => ({ ...s, n: fighters.filter((f) => f[s.key] != null).length }))
            .filter((s) => s.n > 0);
        const stats = document.createElement('span');
        stats.className = 'stats';
        const count = document.createElement('span');
        count.className = 'fighter-count';
        count.textContent = `${fighters.length} ${fighters.length === 1 ? 'fighter' : 'fighters'}`;
        stats.appendChild(count);
        present.forEach((s) => {
            const chip = document.createElement('span');
            chip.className = 'stat-chip';
            chip.style.setProperty('--stat', s.color);
            const label = document.createElement('b');
            label.textContent = s.label;
            chip.append(label, String(s.n));
            stats.appendChild(chip);
        });
        row.appendChild(stats);
        if (book instanceof HTMLDetailsElement) {
            book.open = expanded.has(p.id);
            if (focusedBook === p.id)
                focusTarget = row;
            const cols = present.slice(0, 3);
            const list = document.createElement('div');
            list.className = 'fighter-list';
            list.style.setProperty('--cols', String(Math.max(1, cols.length)));
            const head = document.createElement('div');
            head.className = 'fighter-row fighter-columns';
            const fighterLabel = document.createElement('span');
            fighterLabel.textContent = 'Fighter';
            head.appendChild(fighterLabel);
            if (cols.length) {
                cols.forEach((s) => {
                    const h = document.createElement('span');
                    h.className = 'num';
                    h.style.setProperty('--stat', s.color);
                    h.textContent = s.label;
                    head.appendChild(h);
                });
            }
            else {
                const h = document.createElement('span');
                h.className = 'num';
                h.textContent = 'Line';
                head.appendChild(h);
            }
            list.appendChild(head);
            fighters.slice(0, 6).forEach((f) => {
                const r = document.createElement('div');
                r.className = 'fighter-row';
                const fighter = document.createElement('span');
                fighter.className = 'fighter-name';
                fighter.textContent = f.name;
                fighter.title = f.name;
                r.appendChild(fighter);
                const values = cols.length ? cols.map((s) => f[s.key]) : [f.line_fp ?? f.line_ss ?? f.line_td];
                values.forEach((v) => {
                    const cell = document.createElement('span');
                    cell.className = v == null ? 'num none' : 'num';
                    cell.textContent = v == null ? '—' : String(v);
                    r.appendChild(cell);
                });
                list.appendChild(r);
            });
            if (fighters.length > 6) {
                const more = document.createElement('button');
                more.type = 'button';
                more.className = 'more-btn';
                more.textContent = `See all ${fighters.length} in the Analyzer`;
                more.addEventListener('click', openAnalyzer);
                list.appendChild(more);
            }
            book.appendChild(list);
        }
    });
    section.replaceChildren(books);
    focusTarget?.focus({ preventScroll: true });
    const captureNumber = document.getElementById('capture-number');
    if (captureNumber)
        captureNumber.textContent = String(captured);
    const captureTotal = document.getElementById('capture-total');
    if (captureTotal)
        captureTotal.textContent = `/${PLATFORMS.length}`;
    document.getElementById('capture-slots')?.replaceChildren(plates);
    // JSON Preview
    const exportData = {
        capturedAt: new Date().toISOString(),
        pick6: lines.pick6?.fighters || [],
        underdog: lines.underdog?.fighters || [],
        betr: lines.betr?.fighters || [],
        prizepicks: lines.prizepicks?.fighters || [],
        draftkings_sportsbook: lines.draftkings_sportsbook?.fighters || [],
    };
    const preview = document.getElementById('json-preview');
    if (preview) {
        preview.textContent = JSON.stringify(exportData, null, 2);
    }
    const copyBtn = document.getElementById('copy-btn');
    if (copyBtn) {
        copyBtn.onclick = () => {
            navigator.clipboard.writeText(JSON.stringify(exportData, null, 2)).then(() => {
                copyBtn.textContent = 'Copied!';
                setTimeout(() => (copyBtn.textContent = 'Copy lines JSON'), 2000);
            });
        };
    }
}
/** 911: the card the analyzer is set to (`upcoming_ufc_card`). Between cards it
 *  still names the finished card, so a past date says "Last card". */
function renderCard(card) {
    const box = document.getElementById('card-line');
    const nameEl = document.getElementById('card-name');
    const subEl = document.getElementById('card-sub');
    const whenEl = document.getElementById('card-when');
    if (!box || !nameEl || !subEl || !whenEl)
        return;
    const c = (card && typeof card === 'object' ? card : {});
    const event = typeof c.event === 'string' ? c.event.trim() : '';
    if (!event) {
        box.hidden = true;
        return;
    }
    const split = event.match(/^(.+?):\s+(.+)$/);
    nameEl.textContent = split ? split[2] : event;
    nameEl.title = event;
    const day = new Date(cardDayMs(c.date));
    const valid = !Number.isNaN(day.getTime());
    const fights = Array.isArray(c.fighters) ? c.fighters.length : 0;
    subEl.textContent = [split ? split[1] : '', valid ? dayText(day.getTime()) : '', fights ? `${fights} fights` : '']
        .filter(Boolean).join(', ');
    subEl.hidden = !subEl.textContent;
    whenEl.hidden = !valid;
    if (valid) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        day.setHours(0, 0, 0, 0);
        const diff = Math.round((day.getTime() - today.getTime()) / 86400000);
        whenEl.dataset.when = diff < 0 ? 'past' : diff === 0 ? 'today' : 'soon';
        whenEl.textContent = diff < 0 ? 'Last card' : diff === 0 ? 'Tonight' : diff === 1 ? 'Tomorrow' : `In ${diff} days`;
    }
    box.hidden = false;
}
/** The card's date as local midnight. UFCStats sometimes writes "Apr. 4, 2026", and the
 *  period makes Date.parse fail (background.ts parseEventDateMs does the same). */
function cardDayMs(raw) {
    if (typeof raw !== 'string')
        return NaN;
    const ts = Date.parse(raw.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./gi, '$1'));
    return Number.isFinite(ts) ? ts : NaN;
}
/** "Sat Dec 5" */
function dayText(ts) {
    const d = new Date(ts);
    return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
/** "3:40 PM" today, "Thu 3:40 PM" another day. */
function clockText(ts) {
    const d = new Date(ts);
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${time}`;
}
/** 912: when the extension fetches lines on its own. Reads the background's alarm and
 *  asks whether a fetch is running; it never starts or changes one. */
async function renderAutoFetch(card) {
    const note = document.getElementById('auto-note');
    if (!note)
        return;
    let running = false;
    try {
        const status = await chrome.runtime.sendMessage({ type: 'AUTO_SCRAPE_STATUS' });
        running = Boolean(status?.inProgress);
    }
    catch { /* the background did not answer: show the schedule */ }
    let text = '';
    if (running) {
        text = 'Auto-fetch is running now.';
    }
    else {
        const alarm = await chrome.alarms.get(LINE_REFRESH_ALARM);
        const eventTs = cardDayMs((card && typeof card === 'object' ? card : {}).date);
        if (alarm) {
            const every = alarm.periodInMinutes;
            const pace = every && every % 60 === 0 ? `${every / 60} hour${every === 60 ? '' : 's'}` : `${every} minutes`;
            text = every
                ? `Auto-fetch every ${pace}, next at ${clockText(alarm.scheduledTime)}.`
                : `Last auto-fetch at ${clockText(alarm.scheduledTime)}, before the first bell.`;
        }
        else if (Number.isFinite(eventTs) && Date.now() < eventTs - AUTO_FETCH_LEAD_MS) {
            text = `Auto-fetch turns on a week out, from ${dayText(eventTs - AUTO_FETCH_LEAD_MS)}.`;
        }
    }
    note.textContent = text;
    note.dataset.state = running ? 'running' : 'idle';
    note.hidden = !text;
}
/** 911: when the laptop last pushed to the phone site (cloud-sync.ts state).
 *  A failed push records its time too, so the result decides the colour. */
function renderSync(state) {
    const pill = document.getElementById('sync-pill');
    if (!pill)
        return;
    const s = (state && typeof state === 'object' ? state : {});
    const ts = typeof s.lastPushTs === 'number' && Number.isFinite(s.lastPushTs) && s.lastPushTs > 0 ? s.lastPushTs : 0;
    if (!ts) {
        pill.hidden = true;
        return;
    }
    const ok = s.lastResult === 'ok';
    pill.dataset.state = ok ? 'ok' : 'error';
    pill.textContent = ok ? `Phone synced ${timeAgo(ts)}` : `Phone sync failed ${timeAgo(ts)}`;
    pill.title = ok ? 'Last push to the phone site' : String(s.lastResult ?? '');
    pill.hidden = false;
}
async function loadAndRender() {
    try {
        const lines = await StorageService.getLines();
        render(lines);
    }
    catch (error) {
        console.error('[UFC Popup] Error loading lines:', error);
    }
    try {
        const extra = (await chrome.storage.local.get(['upcoming_ufc_card', 'cloud_sync_state_v1']));
        renderCard(extra.upcoming_ufc_card);
        renderSync(extra.cloud_sync_state_v1);
        await renderAutoFetch(extra.upcoming_ufc_card);
    }
    catch (error) {
        console.error('[UFC Popup] Error loading card and sync state:', error);
    }
}
// ── BUTTON HANDLERS ────────────────────────────────────────────────────
document.getElementById('auto-fetch-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('auto-fetch-btn');
    const header = btn.closest('.header');
    const feedback = document.getElementById('capture-feedback');
    btn.textContent = 'Capturing...';
    btn.disabled = true;
    header?.classList.add('is-capturing');
    if (feedback)
        feedback.textContent = 'Fetching lines from books.';
    try {
        const result = await chrome.runtime.sendMessage({ type: 'AUTO_SCRAPE_LINES' });
        const count = Object.values(result?.results || {}).reduce((s, n) => s + (typeof n === 'number' ? n : 0), 0);
        await loadAndRender();
        await chrome.tabs.create({ url: chrome.runtime.getURL('analyzer.html') });
        if (feedback)
            feedback.textContent = count > 0 ? 'Capture finished.' : 'No new lines reported.';
    }
    catch (error) {
        console.error('[UFC Popup] Auto-fetch error:', error);
        if (feedback)
            feedback.textContent = 'Auto-fetch could not finish. Try again.';
    }
    finally {
        header?.classList.remove('is-capturing');
        btn.textContent = 'Auto-fetch lines';
        btn.disabled = false;
    }
});
document.getElementById('open-analyzer-btn')?.addEventListener('click', openAnalyzer);
document.getElementById('retry-pick6-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('retry-pick6-btn');
    btn.textContent = 'Scanning...';
    btn.disabled = true;
    try {
        const pick6Tabs = await chrome.tabs.query({ url: '*://pick6.draftkings.com/*' });
        const targetTab = pick6Tabs[0] || await chrome.tabs.create({ url: CONFIG.platforms.pick6.url, active: true });
        await new Promise((r) => setTimeout(r, 3500));
        await chrome.scripting.executeScript({
            target: { tabId: targetTab.id },
            files: ['dist/content.js'],
        });
        await new Promise((r) => setTimeout(r, 4000));
        await loadAndRender();
    }
    catch (error) {
        console.error('[UFC Popup] Retry error:', error);
    }
    finally {
        btn.textContent = 'Retry Pick6 scan';
        btn.disabled = false;
    }
});
document.getElementById('fetch-dk-tds-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('fetch-dk-tds-btn');
    btn.textContent = 'Opening...';
    btn.disabled = true;
    try {
        const tab = await chrome.tabs.create({ url: DK_TD_URL, active: true });
        await new Promise((r) => setTimeout(r, 3500));
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['dist/content.js'],
        });
        await new Promise((r) => setTimeout(r, 4000));
        await loadAndRender();
    }
    catch (error) {
        console.error('[UFC Popup] DK TDs fetch error:', error);
    }
    finally {
        btn.textContent = 'Fetch DK takedowns';
        btn.disabled = false;
    }
});
document.getElementById('clear-btn')?.addEventListener('click', async () => {
    try {
        await chrome.runtime.sendMessage({ type: 'CLEAR_LINES' });
        await loadAndRender();
    }
    catch (error) {
        console.error('[UFC Popup] Clear error:', error);
    }
});
// ── INITIAL LOAD ───────────────────────────────────────────────────────
loadAndRender();
setInterval(loadAndRender, 5000);
// Export for debugging
globalThis.ufc_popup = { loadAndRender };
//# sourceMappingURL=popup.js.map