// GLOW-UP 1085/1089/1090 · the command-deck gauge the ledgers share (phone Parlays and Placed, laptop Parlays).
// Two rings around a core: the outer one (gold) and an inner one whose class the
// caller picks. Shares are 0..1; `innerRev` runs the inner ring backwards (the
// Parlays ROI ring when ROI is negative). Pure markup; the ledger CSS draws it.
export function deckGaugeSvg(outer, inner, innerCls, innerRev = false) {
    const arc = (r, share, cls, rev = false) => {
        const c = 2 * Math.PI * r;
        const s = Math.max(0, Math.min(1, share));
        return `<circle cx="110" cy="110" r="${r}" class="${cls}" style="--c:${c.toFixed(1)}" stroke-dasharray="${(s * c).toFixed(1)} ${c.toFixed(1)}" transform="${rev ? 'translate(220 0) scale(-1 1) ' : ''}rotate(-90 110 110)"/>`;
    };
    const ticks = Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2, long = i % 5 === 0;
        const r1 = 104, r2 = long ? 97 : 100;
        return `<line x1="${(110 + r1 * Math.sin(a)).toFixed(1)}" y1="${(110 - r1 * Math.cos(a)).toFixed(1)}" x2="${(110 + r2 * Math.sin(a)).toFixed(1)}" y2="${(110 - r2 * Math.cos(a)).toFixed(1)}"${long ? ' class="lg"' : ''}/>`;
    }).join('');
    return `<svg viewBox="0 0 220 220" aria-hidden="true"><g class="plh-ticks">${ticks}</g>
            <circle cx="110" cy="110" r="90" class="plh-trk"/>${arc(90, outer, 'plh-arc-cash')}
            <circle cx="110" cy="110" r="78" class="plh-trk thin"/>${arc(78, inner, innerCls, innerRev)}
            <circle cx="110" cy="110" r="66" class="plh-core-bg"/></svg>`;
}
//# sourceMappingURL=deck-gauge.js.map