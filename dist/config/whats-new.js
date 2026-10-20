// GLOW-UP 556g — What's new.
// One entry per pass that changes what you see or do, newest first. The analyzer
// shows the entries a device hasn't seen yet on its first open after an update,
// and `npm run update` prints the ones the pull brought. Add the new pass's entry
// at the top in the same commit. Plain words: what changed, then where to find it.
//   open: a selector the window's OPEN button clicks (a More menu item, a tab).
export const WHATS_NEW = [
    {
        id: '556g', date: '2026-10-20', title: "What's new",
        text: 'After an update, this window lists what it brought, once per device. Every past entry stays in the More menu.',
        where: "More menu › 📝 What's new",
    },
    {
        id: '556f', date: '2026-10-20', title: 'Card week on autopilot',
        text: 'The morning after a card, your laptop runs Card week by itself while Chrome is open, and tells you when you next open the analyzer. If a step needs you, the Card week window opens itself. On the phone, ▶ RUN ON LAPTOP starts it.',
        where: 'More menu › 🗓 Card week (Autopilot switch)', open: '#cardWeekBtn',
    },
    {
        id: '556e', date: '2026-10-20', title: 'Weekly study reads your phone data',
        text: 'The Thursday study loop pulls your latest synced data from the phone site by itself, so you no longer upload a backup after each card.',
    },
    {
        id: '556d', date: '2026-10-20', title: 'More phone taps save',
        text: 'Scratches, Ready-check ACKs, name fixes and GRADE / VOID / FIX ALL on stuck rows tapped on the phone now reach your laptop on its next sync.',
    },
    {
        id: '556c', date: '2026-10-20', title: 'npm run update',
        text: 'One command after a merge: it pulls, rebuilds and redeploys the phone site. Then the gold ↻ UPDATE READY button in the top bar reloads the extension and reopens the analyzer.',
        where: 'Terminal: npm run update · top bar: ↻ UPDATE READY',
    },
    {
        id: '556b', date: '2026-10-20', title: 'Name fixes',
        text: 'Point a book\'s spelling at the card name yourself, with no code change. Settle uses your fixes too. The Ready check\'s name-split row has a 🔗 FIX NAMES button.',
        where: 'More menu › 🔗 Name fixes', open: '#nameFixBtn',
    },
    {
        id: '556', date: '2026-10-20', title: 'Add bet',
        text: 'Save a bet placed on a book\'s own site straight into your ledgers: one leg goes to My Placed Ledger, two or more to My Parlay Ledger. Works on the phone too.',
        where: 'More menu › ＋ Add bet', open: '#addBetBtn',
    },
    {
        id: '555f', date: '2026-10-20', title: 'Two SS over Challengers',
        text: 'Challengers that call SS over against the model\'s unders on 3-fight win streaks and in 5-round fights. They are graded beside the live leans and don\'t change your picks.',
        where: 'Archive › Challengers', open: '.tab-btn[data-view="archive"]',
    },
    {
        id: '555e', date: '2026-10-19', title: 'Lopsided-fight SS under Challenger',
        text: 'A Challenger that calls SS under where the model leans over in fights with a -250 or shorter favourite. Graded beside the live leans; picks unchanged.',
        where: 'Archive › Challengers', open: '.tab-btn[data-view="archive"]',
    },
    {
        id: '555d', date: '2026-10-19', title: 'Wrestler FP over Challenger',
        text: 'A Challenger that calls FP over where the model leans under on wrestlers. Graded beside the live leans; picks unchanged.',
        where: 'Archive › Challengers', open: '.tab-btn[data-view="archive"]',
    },
    {
        id: '555', date: '2026-10-19', title: 'Smarter 5-round fight time lean',
        text: 'A 5-round FT line now leans on reaching 15 minutes and on each fighter\'s own 5-round fights, instead of average fight time. Model v70.',
    },
];
/** On a device's first open with this list, everything up to here counts as seen,
 *  so it shows only what arrived with or after the list itself. */
export const WHATS_NEW_FIRST_BASE = '556e';
//# sourceMappingURL=whats-new.js.map