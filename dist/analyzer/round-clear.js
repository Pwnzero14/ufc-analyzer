export function readRoundSplits(table, side) {
    if (!table)
        return undefined;
    const splits = [];
    let pending = null;
    for (const [, row] of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const heading = row.replace(/<[^>]*>/g, ' ').trim().match(/^Round\s+([1-5])$/i);
        if (heading) {
            pending = Number(heading[1]);
            continue;
        }
        const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)];
        if (!cells.length)
            continue;
        const index = pending == null ? splits.length : pending - 1;
        if (index < splits.length || index > 4)
            return undefined;
        while (splits.length < index)
            splits.push(null);
        pending = null;
        const val = (i) => [...(cells[i]?.[1] ?? '').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)][side]?.[1]?.replace(/<[^>]*>/g, '').trim() ?? '';
        const landed = (s) => { const m = s.match(/^(\d+)\s+of\s+\d+$/i); return m ? Number(m[1]) : null; };
        const clock = val(9).match(/^(\d+):([0-5]\d)$/);
        const seconds = clock ? Number(clock[1]) * 60 + Number(clock[2]) : null;
        splits.push({ ss: landed(val(2)), td: landed(val(5)), ctrl: seconds != null && seconds <= 300 ? seconds : null });
    }
    return splits.length ? splits : undefined;
}
export function clearedRound(h, market, total, line) {
    if (line == null || !Number.isFinite(line) || line <= 0 || !Number.isFinite(total) || total <= line)
        return '';
    const unknown = 'Round unknown';
    const n = h.round;
    if (!n || !Number.isInteger(n) || n < 1 || n > 5 || (h.splits?.length ?? 0) > n)
        return unknown;
    const values = Array.from({ length: n }, (_, i) => h.splits ? h.splits[i]?.[market] : !i && market === 'ss' ? h.sigStrR1 : null);
    const known = values.reduce((a, v) => a + (v ?? 0), 0);
    if (values.some(v => v != null && (!Number.isInteger(v) || v < 0)) || known > total || (values.every(v => v != null) && known !== total))
        return unknown;
    let cumulative = 0;
    for (let i = 0; i < n; i++) {
        if (i === n - 1)
            return 'Cleared R' + n;
        const v = values[i];
        if (v == null)
            return unknown;
        cumulative += v;
        if (cumulative > line)
            return 'Cleared R' + (i + 1);
    }
    return unknown;
}
//# sourceMappingURL=round-clear.js.map