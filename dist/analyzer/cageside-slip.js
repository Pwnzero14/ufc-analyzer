const books = {
    pick6: ['Pick6', '#ff9a55', 'pick6'], underdog: ['Underdog', '#ffe348', 'underdog'],
    prizepicks: ['PrizePicks', '#b989ff', 'prizepicks'], betr: ['Betr Picks', '#c292ff', 'betr-picks'],
    betr_sportsbook: ['Betr Sportsbook', '#c292ff', 'betr-sportsbook'],
    draftkings_sportsbook: ['DraftKings Sportsbook', '#95e154', 'dk'], draftkings: ['DraftKings Sportsbook', '#95e154', 'dk'],
    fanatics: ['Fanatics', '#ff715f', 'fanatics'], kalshi: ['Kalshi', '#38dda2', 'kalshi'],
    thescore: ['theScore Bet', '#76aaff', 'thescore'], betmgm: ['BetMGM', '#e8c16e', 'betmgm'],
};
const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => String(Math.round(n * 100) / 100);
const signed = (n) => (n > 0 ? '+' : '') + fmt(n);
const names = { hit: 'Hit', miss: 'Miss', pending: 'Pending', void: 'Void' };
const rail = 'M75 10H102L134 31V60L102 82H48L16 60V31L48 10Z';
function dial(legs, graded) {
    const step = 100 / legs.length, gap = Math.min(2.2, step / 5);
    const segments = legs.map((l, i) => '<path d="' + rail + '" pathLength="100" fill="none" stroke="' + (l.outcome === 'pending' ? '#4c5568' : 'currentColor') + '" stroke-width="4" stroke-linejoin="round" stroke-dasharray="' + (step - gap) + ' ' + (100 - step + gap) + '" stroke-dashoffset="' + (-i * step - gap / 2) + '"/>').join('');
    return '<svg class="cs-dial" viewBox="0 0 150 104" role="img" aria-label="' + graded + ' of ' + legs.length + ' legs graded"><path d="M7 88L37 77H112L143 88L114 99H37Z" fill="#141d25" stroke="currentColor" opacity=".45"/><path d="M16 39L49 16H102L134 39V67L102 89H48L16 67Z" fill="#151924" stroke="#708095"/><path d="' + rail + '" fill="#222c3d"/><path d="M20 33L49 13H102L128 31Q94 25 65 42Q38 59 20 52Z" fill="#dae6ff" opacity=".19"/>' + segments + '<text x="75" y="55" text-anchor="middle" fill="#f4f6fa" font-size="31" font-weight="700">' + graded + '<tspan fill="#c8d3e1" font-size="20">/' + legs.length + '</tspan></text><text x="75" y="69" text-anchor="middle" fill="#d4dfeb" font-size="9" letter-spacing="1.4">GRADED</text></svg>';
}
export function cagesideSlip(book, label, legs, voided) {
    if (!legs.length)
        return '';
    const [title, ink, mark] = Object.prototype.hasOwnProperty.call(books, book) ? books[book] : [label || book || 'Slip', '#b6d4e5', ''];
    const totals = { hit: 0, miss: 0, pending: 0, void: 0 };
    const groups = new Map();
    legs.forEach((l, i) => { totals[l.outcome]++; const key = l.stat || l.label; const a = groups.get(key) || []; a.push(i); groups.set(key, a); });
    const n = legs.length, graded = n - totals.pending;
    const rowNumber = (i) => String(i + 1).padStart(2, '0');
    const buttons = legs.map((l, i) => '<button type="button" data-cs-jump="' + i + '" data-state="' + l.outcome + '" aria-pressed="false" aria-label="Leg ' + (i + 1) + ', ' + esc(l.fighter) + ', ' + names[l.outcome] + '"><b>' + rowNumber(i) + '</b><small>' + names[l.outcome] + '</small></button>').join('');
    const actual = (l) => l.numerical && (l.outcome === 'hit' || l.outcome === 'miss') && Number.isFinite(l.actual) ? l.actual : null;
    const charts = (indices) => {
        const numeric = indices.map(i => legs[i]).filter(l => l.numerical && l.line !== null && Number.isFinite(l.line));
        const values = numeric.flatMap(l => [l.line, actual(l) ?? 0]);
        const min = Math.min(0, ...values), max = Math.max(1, ...values) * 1.1, limit = Math.max(1, ...numeric.map(l => actual(l) === null ? 0 : Math.abs(actual(l) - l.line))) * 1.1;
        const axis = (x) => (x - min) / (max - min) * 100;
        const axisKey = numeric.length ? '<small class="cs-axis cs-count">Scale: ' + fmt(min) + ' to ' + fmt(max) + ' · tick: line · diamond: final</small><small class="cs-axis cs-margin">Margin: ' + signed(-limit) + ' to ' + signed(limit) + ' · zero: picked line</small>' : '';
        return axisKey + indices.map(i => {
            const l = legs[i], val = actual(l), line = l.line, numericLine = l.numerical && line !== null && Number.isFinite(line);
            const margin = val !== null && numericLine ? (val - line) * (l.dir === 'UNDER' ? -1 : 1) : null;
            const plot = (m) => {
                if (!numericLine)
                    return '';
                const x = m ? 50 : axis(line), y = m ? 50 + (margin ?? 0) / limit * 50 : axis(val ?? line);
                const lo = m ? Math.min(x, y) : l.dir === 'UNDER' ? 0 : x, hi = m ? Math.max(x, y) : l.dir === 'UNDER' ? x : 100;
                return '<span aria-hidden="true" class="cs-track ' + (m ? 'cs-margin' : 'cs-count') + '"><i style="left:' + lo + '%;right:' + (100 - hi) + '%"></i><b style="left:' + x + '%"></b>' + (val !== null ? '<em style="left:' + y + '%"></em>' : '') + '</span>';
            };
            return '<div class="cs-row" data-cs-row="' + i + '" tabindex="-1"><div class="cs-line"><small>' + rowNumber(i) + '</small><strong>' + esc(l.fighter) + '</strong><span>' + esc(numericLine ? l.dir + ' ' + fmt(line) : l.pick || l.label) + '</span></div>' + plot(false) + plot(true) + '<div class="cs-foot"><span>' + (val !== null ? 'Final <b>' + fmt(val) + '</b>' : '') + (margin !== null ? ' · Margin <b>' + signed(margin) + '</b>' : '') + '</span><b data-state="' + l.outcome + '">' + names[l.outcome] + '</b></div><button type="button" class="cs-return" data-cs-back="' + i + '">Back to legs</button></div>';
        }).join('');
    };
    const sections = Array.from(groups.values(), indices => { const first = legs[indices[0]]; return '<section class="cs-market' + (first.stat === 'td' ? ' cs-takedowns' : '') + '"><h4>' + esc(first.stat === 'ss' ? 'Significant strikes' : first.stat === 'td' ? 'Takedowns' : first.label || first.stat || 'Other') + '<small>' + indices.filter(i => legs[i].outcome !== 'pending').length + '/' + indices.length + ' graded</small></h4>' + charts(indices) + '</section>'; }).join('');
    return '<cageside-slip style="--cs-ink:' + ink + '"><div class="cs-head"><div>' + (mark ? '<img alt="" class="' + (mark.startsWith('betr-') ? 'cs-wide' : '') + '" src="/book-marks/' + mark + (mark.startsWith('betr-') ? '.svg' : '.jpg') + '">' : '') + '<strong>' + esc(title) + '</strong></div>' + dial(legs, graded) + '</div><div class="cs-stage">' + (voided ? 'Voided slip' : graded === n ? 'Grading complete' : graded ? 'In progress' : 'Pending') + '<span>' + n + ' ' + (n === 1 ? 'leg' : 'legs') + '</span></div><div class="cs-summary">' + ['hit', 'miss', 'pending', 'void'].filter(k => k !== 'void' || totals.void).map(k => '<span data-state="' + k + '">' + totals[k] + ' ' + ({ hit: totals.hit === 1 ? 'hit' : 'hits', miss: totals.miss === 1 ? 'miss' : 'misses', pending: 'pending', void: 'void' }[k]) + '</span>').join('') + '</div><div class="cs-rail" role="group" aria-label="Jump to a leg">' + buttons + '</div>' + (legs.some(l => l.numerical && l.line !== null) ? '<div class="cs-modes" role="group" aria-label="Chart scale"><button type="button" data-cs-mode="count" aria-pressed="true">Counts</button><button type="button" data-cs-mode="margin" aria-pressed="false">Finish margins</button></div>' : '') + sections + '</cageside-slip>';
}
export function handleCagesideClick(e) {
    const b = (e.target instanceof Element ? e.target : null)?.closest('cageside-slip button');
    const card = b?.closest('cageside-slip');
    if (!b || !card)
        return;
    if (b.dataset.csMode) {
        card.classList.toggle('cs-margin-view', b.dataset.csMode === 'margin');
        card.querySelectorAll('[data-cs-mode]').forEach(el => el.setAttribute('aria-pressed', String(el === b)));
        return;
    }
    const index = b.dataset.csJump ?? b.dataset.csBack;
    if (index === undefined || !/^\d+$/.test(index))
        return;
    const back = b.hasAttribute('data-cs-back');
    const target = card.querySelector(back ? '[data-cs-jump="' + index + '"]' : '[data-cs-row="' + index + '"]');
    if (!target)
        return;
    card.querySelectorAll('[data-cs-jump]').forEach(el => el.setAttribute('aria-pressed', String(el.getAttribute('data-cs-jump') === index)));
    card.querySelectorAll('[data-cs-row]').forEach(el => el.toggleAttribute('data-focused', el.getAttribute('data-cs-row') === index));
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: back ? 'nearest' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
//# sourceMappingURL=cageside-slip.js.map