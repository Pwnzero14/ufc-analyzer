// ── GLOW-UP 655 · LEAN STABILITY ────────────────────────────────────────────
// The model saves its leans once a day through fight week (ai_lean_snapshots_v1,
// one snapshot per card per day). A lean that went over on Tuesday, under on
// Thursday and over again on Saturday is a different kind of call from one that
// never moved, and it was invisible. This reads each fighter's day-by-day side on
// every stat:
//   flips   how many times the side changed between over and under (a day with
//           no lean in between doesn't count as a flip)
// and, for past cards, grades the final lean (the newest snapshot, at its line)
// by how many times it flipped, so the Archive can say whether flip-floppers hit
// worse than steady leans. Display only.
//
// Pure: the analyzer hands in the snapshots, the archive and its keys.
export const STAB_PROP_TYPES = {
    fp: ['Fantasy', 'Fantasy_PP'], ss: ['SS'], ss_r1: ['SS_R1'], td: ['TD'], ft: ['FightTime'], ctrl: ['ctrl', 'Control'],
};
/** The side changes in a day-by-day sequence (gaps with no lean are skipped). */
export function flipCount(seq) {
    let flips = 0, last = null;
    for (const d of seq) {
        if (!d.lean)
            continue;
        if (last && d.lean !== last)
            flips++;
        last = d.lean;
    }
    return flips;
}
export const stabBucket = (flips) => (flips <= 0 ? 'steady' : flips === 1 ? 'once' : 'more');
function perStat(p) {
    return p.leans && typeof p.leans === 'object'
        ? Object.entries(p.leans).filter((e) => !!e[1])
        : [[String(p.source || 'fp'), { lean: p.lean, line: p.activeLine, platform: p.activePlatform }]];
}
/** card key → "fighter|stat" → the side each day, oldest first. */
export function leanHistories(snaps, keyOf, norm) {
    const byCard = new Map();
    for (const s of (Array.isArray(snaps) ? snaps : [])) {
        const ck = keyOf(String(s?.event || ''));
        if (!ck || !Array.isArray(s?.picks))
            continue;
        (byCard.get(ck) || byCard.set(ck, []).get(ck)).push(s);
    }
    const out = new Map();
    for (const [ck, list] of byCard) {
        list.sort((a, b) => String(a.capturedAt || '').localeCompare(String(b.capturedAt || '')));
        const m = new Map();
        for (const s of list) {
            const day = String(s.capturedAt || s.eventDate || '').slice(0, 10);
            for (const p of s.picks) {
                const name = norm(String(p?.fighter || ''));
                if (!name)
                    continue;
                for (const [stat, l] of perStat(p)) {
                    if (!STAB_PROP_TYPES[stat])
                        continue;
                    const k = `${name}|${stat}`;
                    const seq = m.get(k) || [];
                    seq.push({ day, lean: l.lean === 'over' || l.lean === 'under' ? l.lean : null });
                    m.set(k, seq);
                }
            }
        }
        out.set(ck, m);
    }
    return out;
}
/** Past cards: each final lean graded at its line, split by how many times it flipped. */
export function stabilityRecord(snaps, archive, keyOf, norm) {
    var _a;
    const z = () => ({ steady: { hit: 0, miss: 0 }, once: { hit: 0, miss: 0 }, more: { hit: 0, miss: 0 } });
    const rec = { cards: 0, buckets: z(), byStat: {} };
    const res = new Map();
    for (const r of (Array.isArray(archive) ? archive : [])) {
        const v = Number(r?.result);
        if (r?.result == null || !Number.isFinite(v))
            continue;
        const k = `${keyOf(String(r.event || ''))}|${norm(String(r.fighter || ''))}|${String(r.propType || '')}`;
        if (!res.has(k))
            res.set(k, v);
    }
    if (!res.size)
        return rec;
    const hist = leanHistories(snaps, keyOf, norm);
    // The newest snapshot of each card carries the final lean and its line.
    const newest = new Map();
    for (const s of (Array.isArray(snaps) ? snaps : [])) {
        const ck = keyOf(String(s?.event || ''));
        if (!ck || !Array.isArray(s?.picks))
            continue;
        const prev = newest.get(ck);
        if (!prev || String(s.capturedAt || '') > String(prev.capturedAt || ''))
            newest.set(ck, s);
    }
    for (const [ck, s] of newest) {
        let graded = false;
        for (const p of s.picks) {
            const name = norm(String(p?.fighter || ''));
            for (const [stat, l] of perStat(p)) {
                const types = STAB_PROP_TYPES[stat];
                if (!types || (l.lean !== 'over' && l.lean !== 'under'))
                    continue;
                const line = Number(l.line);
                if (!Number.isFinite(line))
                    continue;
                const order = stat === 'fp' && /prize/i.test(String(l.platform || '')) ? ['Fantasy_PP', 'Fantasy'] : types;
                let r;
                for (const t of order) {
                    r = res.get(`${ck}|${name}|${t}`);
                    if (r != null)
                        break;
                }
                if (r == null || r === line)
                    continue;
                const hit = l.lean === 'over' ? r > line : r < line;
                const b = stabBucket(flipCount(hist.get(ck)?.get(`${name}|${stat}`) || []));
                const add = (x) => { if (hit)
                    x.hit++;
                else
                    x.miss++; };
                add(rec.buckets[b]);
                add(((_a = rec.byStat)[stat] || (_a[stat] = z()))[b]);
                graded = true;
            }
        }
        if (graded)
            rec.cards++;
    }
    return rec;
}
//# sourceMappingURL=lean-stability.js.map