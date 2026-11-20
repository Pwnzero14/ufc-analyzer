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
export function ssVerdict(notes) {
    const over = notes.filter(n => n.stat === 'SS' && n.side === 'over').map(n => n.title);
    const under = notes.filter(n => n.stat === 'SS' && n.side === 'under').map(n => n.title);
    if (!over.length && !under.length)
        return null;
    const list = (a) => a.map(t => t.toLowerCase()).join(', ');
    if (over.length && under.length)
        return { side: 'split', over, under, text: `The strikes reads disagree: ${list(over)} say over, ${list(under)} say under. No verdict.` };
    if (over.length) {
        const rec = over.length >= 3 ? '74% of the time (19 fights' : over.length === 2 ? '63% of the time (106 fights' : '60% of the time (422 fights';
        return { side: 'over', over, under, text: `Strikes OVER: ${over.length} read${over.length === 1 ? ' says' : 's say'} over (${list(over)}) and none say under. Fighters with ${over.length >= 3 ? 'three or more over reads' : over.length === 2 ? 'two over reads' : 'one over read'} and no under read went over their strike line ${rec} since 2012; 50% with no reads).` };
    }
    const rec = under.length >= 2 ? '64% of the time (272 fights' : '57% of the time (1,565 fights';
    return { side: 'under', over, under, text: `Strikes UNDER: ${under.length} read${under.length === 1 ? ' says' : 's say'} under (${list(under)}) and none say over. Fighters with ${under.length >= 2 ? 'two under reads' : 'one under read'} and no over read went under their strike line ${rec} since 2012; 50% with no reads).` };
}
export function matchupNotes(me, opp, oppName) {
    const mine = new Set((me?.identity ?? []).map(([t]) => t));
    const his = new Set((opp?.identity ?? []).map(([t]) => t));
    const out = [];
    const HOLD = 'holds people down', HELD = 'gets held down', SLIP = 'hard to hold down';
    if (mine.has(HELD) && his.has(HOLD))
        out.push({ stat: 'CTRL', title: 'Bad matchup on the mat', text: `He gets held down and ${oppName} holds people down. In fights like this the holder controlled a quarter or more of the fight 61% of the time (345 fights), against 45% for holders in general.` });
    if (mine.has(HOLD) && his.has(HELD))
        out.push({ stat: 'CTRL', title: 'Good matchup on the mat', text: `He holds people down and ${oppName} gets held down. In fights like this the holder controlled a quarter or more of the fight 61% of the time (345 fights), against 45% for holders in general.` });
    if (mine.has(SLIP) && his.has(HOLD))
        out.push({ stat: 'CTRL', title: 'Hard to hold', text: `${oppName} holds people down, but he is hard to hold down. In fights like this the holder got a quarter or more of the fight only 27% of the time (165 fights), against 45% for holders in general.` });
    if (mine.has(HOLD) && his.has(SLIP))
        out.push({ stat: 'CTRL', title: 'Control may stall', text: `He holds people down, but ${oppName} is hard to hold down. In fights like this the holder got a quarter or more of the fight only 27% of the time (165 fights), against 45% for holders in general.` });
    if (his.has('hard to hit'))
        out.push({ stat: 'SS', side: 'under', title: 'Hard target', text: `${oppName} is hard to hit. Opponents landed 5 or more strikes a minute on fighters like him 15% of the time (1,338 fights), against 25% in all fights.` });
    if (his.has('takes a lot of strikes'))
        out.push({ stat: 'SS', side: 'over', title: 'Open target', text: `${oppName} takes a lot of strikes. Opponents landed 5 or more a minute on fighters like him 52% of the time (443 fights), against 25% in all fights.` });
    return out;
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