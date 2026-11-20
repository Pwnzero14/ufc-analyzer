import { StorageService } from './services/index.js';
import { CONFIG } from './config/index.js';
/**
 * Popup script for the UFC extension
 * Displays captured lines and provides buttons for actions
 */
const PLATFORMS = [
    { id: 'pick6', label: 'Pick6', color: CONFIG.platforms.pick6.color },
    { id: 'underdog', label: CONFIG.platforms.underdog.label, color: CONFIG.platforms.underdog.color },
    { id: 'betr', label: CONFIG.platforms.betr.label, color: CONFIG.platforms.betr.color },
    { id: 'prizepicks', label: CONFIG.platforms.prizepicks.label, color: CONFIG.platforms.prizepicks.color },
    { id: 'draftkings_sportsbook', label: 'DraftKings Sportsbook', color: '#f59e0b' },
];
function timeAgo(ts) {
    if (!ts)
        return '';
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60)
        return `${diff}s ago`;
    if (diff < 3600)
        return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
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
    const slots = document.createDocumentFragment();
    let captured = 0;
    let focusTarget;
    PLATFORMS.forEach((p) => {
        const data = lines[p.id];
        const fighters = data?.fighters ?? [];
        const hasData = fighters.length > 0;
        if (hasData)
            captured++;
        const slot = document.createElement('span');
        slot.classList.toggle('captured', hasData);
        slots.appendChild(slot);
        const row = document.createElement(hasData ? 'summary' : 'div');
        row.className = 'book-row';
        const name = document.createElement('span');
        name.className = 'book-name';
        name.textContent = p.label;
        const status = document.createElement('span');
        status.className = 'status';
        if (hasData) {
            const count = document.createElement('strong');
            count.textContent = `${fighters.length} ${fighters.length === 1 ? 'fighter' : 'fighters'}`;
            status.appendChild(count);
            const timestamp = data?.capturedAt;
            if (timestamp && Number.isFinite(timestamp) && Math.abs(timestamp) <= 8.64e15) {
                const age = document.createElement('time');
                age.dateTime = new Date(timestamp).toISOString();
                age.textContent = timeAgo(timestamp);
                status.appendChild(age);
            }
        }
        else {
            status.textContent = 'No lines yet';
        }
        row.append(name, status);
        const book = hasData ? document.createElement('details') : document.createElement('div');
        book.className = 'book';
        book.dataset.book = p.id;
        book.style.setProperty('--book-color', hasData ? p.color : 'var(--muted)');
        book.appendChild(row);
        books.appendChild(book);
        if (book instanceof HTMLDetailsElement) {
            book.open = expanded.has(p.id);
            if (focusedBook === p.id)
                focusTarget = row;
            const list = document.createElement('div');
            list.className = 'fighter-list';
            const columns = document.createElement('div');
            columns.className = 'fighter-row fighter-columns';
            const fighterLabel = document.createElement('span');
            fighterLabel.textContent = 'Fighter';
            const lineLabel = document.createElement('span');
            lineLabel.textContent = 'Line';
            columns.append(fighterLabel, lineLabel);
            list.appendChild(columns);
            fighters.slice(0, 6).forEach((f) => {
                const r = document.createElement('div');
                r.className = 'fighter-row';
                const fighter = document.createElement('span');
                fighter.textContent = f.name;
                const value = document.createElement('span');
                value.className = 'fighter-value';
                const stat = document.createElement('span');
                stat.className = 'fighter-stat';
                if (f.line_fp != null)
                    stat.textContent = 'Fantasy pts';
                else if (f.line_ss != null)
                    stat.textContent = 'Sig. strikes';
                else if (f.line_td != null)
                    stat.textContent = 'Takedowns';
                const line = document.createElement('span');
                line.className = 'fighter-line';
                line.textContent = String(f.line_fp ?? f.line_ss ?? f.line_td ?? '—');
                value.append(stat, line);
                r.append(fighter, value);
                list.appendChild(r);
            });
            if (fighters.length > 6) {
                const more = document.createElement('div');
                more.className = 'fighter-more';
                more.textContent = `+${fighters.length - 6} more in Analyzer`;
                list.appendChild(more);
            }
            book.appendChild(list);
        }
    });
    section.replaceChildren(books);
    focusTarget?.focus({ preventScroll: true });
    const captureNumber = document.getElementById('capture-number');
    if (captureNumber)
        captureNumber.textContent = String(captured).padStart(2, '0');
    const captureTotal = document.getElementById('capture-total');
    if (captureTotal)
        captureTotal.textContent = ` / ${String(PLATFORMS.length).padStart(2, '0')}`;
    document.getElementById('capture-slots')?.replaceChildren(slots);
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
async function loadAndRender() {
    try {
        const lines = await StorageService.getLines();
        render(lines);
    }
    catch (error) {
        console.error('[UFC Popup] Error loading lines:', error);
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
document.getElementById('open-analyzer-btn')?.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('analyzer.html') });
});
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
        const url = 'https://sportsbook.draftkings.com/leagues/mma/ufc?category=fights&subcategory=fighter-props&nav_1=takedowns-landed-o-u';
        const tab = await chrome.tabs.create({ url, active: true });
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
        btn.textContent = 'Fetch DK Sportsbook TDs';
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