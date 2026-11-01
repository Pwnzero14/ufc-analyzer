// ── GLOW-UP 665 · is a UFCStats fight page final? ────────────────────────────
// On fight night the event page flags a bout as finished a minute or two before
// its fight page has caught up. In that window the fight page can show the two
// names (and even the round) with no W/L, no method and an empty or all-zero
// stats table, and every stat parsed from it reads 0. The settle must not grade
// from such a page: on Moicano vs. Nolan (Oct. 31, 2026) it did, and F8's SS,
// FP and KO legs graded against zeros.
//
// A page is FINAL when both fighters' result (W/L/D/NC) is posted, the method is
// posted, and the Totals table carries real "X of Y" values for both fighters
// that aren't all zero attempts. Zero attempts is accepted only for a fight
// that lasted under 30 seconds, where it can be true.
//
// Pure: the background's fetchFightDetails hands in the page.
/** The page's W/L/D/N letters for the two fighters, in page order. */
export function fightPageStatuses(html) {
    return [...String(html || '').matchAll(/person-status[^>]*>\s*([WLDN])/gi)].slice(0, 2).map(m => m[1].toUpperCase());
}
export function fightPageFinal(html) {
    const h = String(html || '');
    const statuses = fightPageStatuses(h);
    if (statuses.length < 2)
        return false;
    // The method sits in its own tag after the label. Read that tag, so an empty
    // one doesn't fall through to the next label ("Round:") and pass as a method.
    const strict = h.match(/Method:\s*<\/i>\s*<i[^>]*>([^<]*)<\/i>/i);
    const loose = h.match(/Method:[^<]*<\/i>\s*(?:<[^>]*>\s*)*([A-Za-z][^<\n]*)/i);
    const method = (strict ? strict[1] : loose ? loose[1] : '').trim();
    if (!method || /^(Round|Time|Referee|Details)\b/i.test(method))
        return false;
    const round = h.match(/Round:[^<]*<\/i>\s*(?:<[^>]*>\s*)*(\d+)/i);
    const time = h.match(/Time:[^<]*<\/i>\s*(?:<[^>]*>\s*)*(\d+):(\d+)/i);
    const mins = round && time ? (Number(round[1]) - 1) * 5 + Number(time[1]) + Number(time[2]) / 60 : NaN;
    // Totals: the first <tbody>, its first row, one <td> per column; each cell holds
    // the two fighters' values in <p> tags. Columns: fighter, KD, Sig.Str, Sig.Str %, Total str, TD, …
    const tbody = h.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || '';
    const row = tbody.match(/<tr[^>]*>([\s\S]*?)<\/tr>/i)?.[1] || '';
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1]);
    const val = (cell, i) => (cell || '')
        .split(/<\/p>|<br\s*\/?>/i).map(s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)[i] ?? '';
    let attempts = 0;
    for (let i = 0; i < 2; i++) {
        const sig = val(cells[2], i).match(/(\d+)\s+of\s+(\d+)/);
        const tot = val(cells[4], i).match(/(\d+)\s+of\s+(\d+)/);
        if (!sig || !tot)
            return false;
        attempts += Number(tot[2]) || 0;
    }
    return attempts > 0 || (Number.isFinite(mins) && mins < 0.5);
}
//# sourceMappingURL=fight-page.js.map