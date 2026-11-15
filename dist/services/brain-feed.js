// ── GLOW-UP 641 · THE BRAIN ON THE FIGHTER CARD ─────────────────────────────
// The shared brain (the private ufc-brain vault the Claude sessions write to) sits
// inside the project folder on the laptop. Its build writes app.json: for each
// fighter with something to say, his arc, his scouting (FightingStats reports in
// the brain's own words) and the lines in Lessons/ and Cards/ that name him. The
// laptop's auto-update pulls the brain every 15 minutes; the background reads the
// file into BRAIN_KEY when its signature changes (the phone gets it with the
// snapshot), and fighter cards show a 📓 chip that opens it. Display only.
export const BRAIN_KEY = 'brain_app_v1';
/** Inside the extension (= project) folder. */
export const BRAIN_FILE = 'ufc-brain/app.json';
export function isBrainFeed(v) {
    const b = v;
    return !!b && b.v === 1 && typeof b.sig === 'string' && !!b.fighters && typeof b.fighters === 'object';
}
/** A fighter's entry, by the app's name matcher (the brain spells names the encyclopedia's way). */
export function brainFor(feed, name, same) {
    if (!feed)
        return null;
    if (feed.fighters[name])
        return { name, e: feed.fighters[name] };
    for (const [n, e] of Object.entries(feed.fighters))
        if (same(n, name))
            return { name: n, e };
    return null;
}
/** The scouting's bullets as [label, text] pairs (label empty when a bullet has none). */
export function brainBullets(md) {
    const lines = String(md || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const head = lines.length && !lines[0].startsWith('- ') ? lines.shift() : '';
    const items = lines.filter(l => l.startsWith('- ')).map((l) => {
        const m = /^- \*\*([^*]+?):?\*\*:?\s*(.*)$/.exec(l);
        return m ? [m[1].replace(/:$/, ''), m[2]] : ['', l.slice(2)];
    });
    return { head: head.replace(/\*\*/g, ''), items };
}
/** The arc's tone for the chip colour. */
export function brainArcTone(arc) {
    const a = String(arc || '').toLowerCase();
    if (!a)
        return 'none';
    if (/improv|rising|breakout|peak|hot|up/.test(a))
        return 'up';
    if (/declin|fading|skid|slump|down|cold|wear/.test(a))
        return 'down';
    return 'flat';
}
// ── 680 · LAST CARD GRADED chip (audit S3) ──────────────────────────────────
// The morning after a card the laptop writes its recap (639), and "grade the card"
// (the grade-card skill, or the Sunday task when the laptop is on) turns it into the
// brain's card note with `graded:` set. The brain's build lists each card note's date
// and graded day in app.json, so the top bar can say whether the last card got there.
const DAY = 86400000;
/** The brain's note for the card fought on `day` (YYYY-MM-DD), a day either way. */
export function brainCardFor(feed, day) {
    const t = Date.parse(`${day}T12:00:00Z`);
    if (!feed || !Array.isArray(feed.cards) || !Number.isFinite(t))
        return null;
    let best = null, gap = Infinity;
    for (const c of feed.cards) {
        const d = Math.abs(Date.parse(`${c?.date}T12:00:00Z`) - t);
        if (Number.isFinite(d) && d <= DAY && d < gap) {
            best = c;
            gap = d;
        }
    }
    return best;
}
/** What the chip says about the last finished card, or null to hide it: no brain
 *  feed with card notes on this device, no finished card in the last 8 days, or a
 *  card graded more than 3 days ago. `recap` is card_recap_v1 when it is this card's. */
export function gradeChipFor(feed, card, recap, now = Date.now()) {
    if (!feed || !Array.isArray(feed.cards) || !card || !Number.isFinite(card.ts) || now - card.ts > 8 * DAY)
        return null;
    const note = brainCardFor(feed, card.day);
    if (note?.graded) {
        const g = Date.parse(`${note.graded}T12:00:00Z`);
        if (Number.isFinite(g) && now - g > 3 * DAY)
            return null;
        return { state: 'graded', text: `✓ GRADED ${note.graded.slice(5)}`, tip: `${card.event} is graded in the brain (Cards/${note.name}, ${note.graded}): its lessons, fighter reads and scout-read grades are in.` };
    }
    const sunday = 'The Sunday task (1:17 PM New York time) grades it when the laptop is on.';
    if (!recap?.at) {
        return { state: 'waiting', text: 'RECAP PENDING', tip: `${card.event} has no recap yet: the laptop writes it once the results settle, then it can be graded. ${sunday}` };
    }
    const settled = recap.settled != null && recap.fighters && recap.settled <= recap.fighters ? ` (${recap.settled} of ${recap.fighters} fighters settled)` : '';
    return { state: 'todo', text: 'NOT GRADED', tip: `${card.event} is not graded yet. Its recap is in ${recap.file || 'breakdowns/recap/'}${settled}. Tell Claude "grade the card" to turn it into the brain's card note and lessons. ${sunday}` };
}
//# sourceMappingURL=brain-feed.js.map