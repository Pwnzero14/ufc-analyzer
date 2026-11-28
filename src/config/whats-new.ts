// GLOW-UP 556g — What's new.
// One entry per pass that changes what you see or do, newest first. The analyzer
// shows the entries a device hasn't seen yet on its first open after an update,
// and `npm run update` prints the ones the pull brought. Add the new pass's entry
// at the top in the same commit. Plain words: what changed, then where to find it.
//   open: a selector the window's OPEN button clicks (a More menu item, a tab).

export interface WhatsNewEntry {
  id: string;
  date: string;
  title: string;
  text: string;
  where?: string;
  open?: string;
}

export const WHATS_NEW: WhatsNewEntry[] = [
  {
    id: '#623', date: '2026-11-28', title: 'Card grading: the board split into rule picks and the rest',
    text: 'The morning-after card recap gave the Best Picks board one record for the card. A line under it now splits that record into the picks a flip rule made, with each rule’s share, and the rest of the board, so a card where the rules’ picks pulled the board down shows it. The brain’s season table keeps the same split card by card.',
    where: 'Morning-after card recap and card note › Records on this card',
  },
  { id: '1022', date: '2026-11-28', title: 'Tape window on the phone: TAPE beside its buttons', text: 'On the phone, a fighter\'s tape window put ALL TAPE and CLOSE on a row of their own above the title, with empty space to their left. TAPE now sits on the same row as the two buttons and the event line runs underneath, so the header is a row shorter. The event line also breaks into even lines, so the time no longer sits alone on the second.', where: 'Phone site › a fighter\'s TAPE chip on the Board' },
  { id: '1021', date: '2026-11-28', title: 'Phone header: bigger taps for DUE, NOT GRADED and MORE', text: 'On the phone, DUE, NOT GRADED and ⋯ MORE now answer a tap 44px tall, and the laptop sync pill above MORE and the P6 · UD · Card Order strip under the header answer a larger tap too, so a thumb that lands a little off still hits them. They look the same as before.', where: 'Phone site › the header at the top of every tab' },
  {
    id: '#619', date: '2026-11-28', title: 'Card grading: the picks each flip rule made',
    text: 'The morning-after card recap gave each flip rule’s record on the card, such as 1 of 3, but not which picks made it. Under each rule it now lists the leans the rule flipped on that card, each with its line and result, marks the ones that were on the Best Picks board, and lists the leans a switched-off rule would have flipped. A board miss that a rule made now says which rule, so the card note puts that lesson on the rule, not on the model’s read of the fighter. No rule, switch or pick changes.',
    where: 'Morning-after card recap and card note › Flip rules',
  },
  { id: '1020', date: '2026-11-28', title: 'Phone board: the chips under each name line up', text: 'On the phone, each chip under a fighter\'s name was only as wide as its own label, so the column had a ragged edge and the two cards of a fight didn\'t line up. The OFF FORECAST warnings, the breakdown and scout reads, TAPE, PROFILE (or MATCHUP) and DOSSIER now each fill the column, with their icons lined up down the left. The breakdown chips, like 2/2 ADESANYA and LEAN WIN −170, were 19px tall and are now 28px like PROFILE and DOSSIER, so they\'re easier to tap. The small tags at the top, like CHAOS and GOES LONG, stay as they were.', where: 'Phone site › Board › each fighter card' },
  { id: '1019', date: '2026-11-28', title: 'TD tab: matchup math and defence against wrestlers', text: 'TD HISTORY adds a MATCHUP row: the fighter\u2019s takedown attempts a fight times the share of attempts this opponent lets through (pulled toward the UFC\u2019s 38% when the sample is thin), giving the takedowns to expect against the line, green above it and red below. TD ALLOWED BY adds a VS row that splits defence into WRESTLERS (opponents who average 4+ takedown attempts a UFC fight, the top quarter) and OTHERS, so a perfect defence built on strikers who never shot shows as untested. Two track-only Challengers grade the attempts read each card: TD over when attempts say the line plus 1 or more, and TD under on 0.5 lines when attempts say under half a takedown (83% of 58 on past posted lines). No lean, line or pick changes.', where: 'Fight Board > open fight > TD' },
  {
    id: '#612', date: '2026-11-28', title: 'Flipped picks: the rule’s live record beside its reason',
    text: 'A pick a flip rule made explains itself with the record the rule was built on, such as “so the under has hit 66%”. The rule switch waits for 20 legs, so a rule could be failing for several cards while its picks still read like that. Each of those picks now carries a chip beside the reason with the rule’s record since it shipped and its Rule Scoreboard status, such as “v64 live 7/15 · FAILING”, with ⚠ when the rule is failing, switched off, or doing worse than simply taking its side. Hover it for the details. Display only: no pick changes.',
    where: 'Board lean cell, Best Picks reason line, and the fighter card’s lean panels',
  },
  { id: '1018', date: '2026-11-28', title: 'TD panels: takedowns attempted beside landed', text: 'Each fight in TD HISTORY now reads landed/attempted (3/7), and TD ALLOWED BY shows how many takedowns each past opponent shot and how many landed. A row under each header adds ACC (takedown accuracy across those fights) or DEF (the share of opponents\u2019 takedowns stopped), and SHOTS, the attempts a fight. Each fighter loads from UFCStats once more to pick up the attempts. Display only: no lean, line or pick changes.', where: 'Fight Board > open fight > TD' },
  { id: '1017', date: '2026-11-28', title: 'UFCStats loads again', text: 'UFCStats moved to https and changed its page links, so every fighter came back NO HISTORY, the SS history panels sat on Fetching from UFCStats and Best Picks stayed empty. The analyzer now fetches the new address and reads the new links, so fighter history, Best Picks, card detection and grading fill in again. Chrome may ask you to allow the extension on ufcstats.com once.', where: 'Fight Board · Generate Predictions' },
  { id: '1016', date: '2026-11-28', title: 'Fight Night Scorecard: see which reads were saved', text: 'Open the Round 2 read breakdown to see each tracked line on a card. It separates eligible lines with no saved read, lines still waiting for an official final, and lines that were never eligible. A missed read does not say why the laptop did not save it. No polling, estimates, or grading changes.', where: 'Archive > Scoreboards > Fight Night > Round 2 read breakdown' },
  { id: '1015', date: '2026-11-28', title: 'SS History: separate full distance from finishes', text: 'Open a fight, choose SS, then use Fight length to compare full-distance fights with finishes. The fighter history and strikes allowed panels switch together. Three-round, five-round and unknown schedules are shown separately when filtering. The posted line or Prep estimate, leans and other stats do not change.', where: 'Fight Board > open fight > SS > Fight length' },
  { id: '1014', date: '2026-11-28', title: 'Toasts: line icons in place of emoji', text: 'The short notes that pop up at the bottom now draw the app\'s line icons in place of the colour emoji they carried: ⚡ when lines are fetched or a card is graded, 📡 Line Watch, 📋 scorecards, 📅 a new card found, 🗓 Card week, 🧹 old backups deleted, 🎬 card capture and ⚙ a rule switching itself on or off. The first icon is gold, like the toast\'s edge.', where: 'Toasts, laptop and phone' },
  { id: '1013', date: '2026-11-28', title: 'Window headers: LINE SHOP on one line, Close easier to hit', text: 'The Line Shop window\'s title now reads LINE SHOP, the name the rest of the app uses, so it fits on one line on the phone (LINE SHOPPING DIFF took two). On the phone, the ✕ CLOSE in What\'s new, Fight night, Breakdowns, Card week, Rule tester and six other windows now takes a tap 44px tall while looking the same, so a thumb landing a little low or to the left still closes the window.', where: 'Line Shop · phone window headers' },
  {
    id: '#607', date: '2026-11-28', title: 'Card grading: the flip rules list saves on every load',
    text: 'The laptop saved each flip rule’s record for the morning-after card recap only when it re-checked the rule switches: from the Archive, after a settle, and while a card’s leans are built. A plain load between cards skipped it, so a recap could come out without its Flip rules section. The list now saves on every load and settle, the way the ready-for-your-call list does, and is rewritten only when a record changes. No rule, switch or pick changes.',
    where: 'Morning-after card recap and card note › Flip rules',
  },
  { id: '#610', date: '2026-11-28', title: 'Prep: what moved the strike estimate?', text: 'Tap the gold SS estimate in a Prep fight card to see which past fight moved it most and what the line would be without that fight. The original estimate and history stay the same. Generate fresh predictions to get the detail where enough fight history is available. No leans or confidence changes.', where: 'Fight Board > Prep > fighter SS History > EST.' },
  { id: '1012', date: '2026-11-28', title: 'Tape windows: Close the size of the controls beside it', text: 'The tape index\'s ✕ CLOSE was a 26px chip beside the tall EVENT box. It now matches the box, with the same height and rounded corners, so the two read as one row. On the phone that makes it a 48px tap, and a fighter\'s tape window gets 44px ALL TAPE and CLOSE buttons (they were 26px).', where: 'Tape index · a fighter\'s tape window on the phone' },
  { id: '1011', date: '2026-11-28', title: 'Phone windows: full-size footer buttons, no empty strip', text: 'On the phone, the buttons at the foot of Card week, Backups, Add bet and Fight night are now a full 44px tap with a larger label (they were 28px tall, 36px in Fight night), and What\'s new\'s match them. A footer with nothing to show, like Name fixes\', no longer draws an empty band with a line across the foot of the window. Fight night\'s ⚡ GRADE NOW draws a line bolt.', where: 'Phone: Card week · Backups · Add bet · Fight night · Name fixes' },
  { id: '1010', date: '2026-11-28', title: 'Tools: line icons in place of the last emoji', text: 'The last colour emoji inside windows are now drawn as line icons: Rule tester\'s ⚡ quick loads, ▶ RUN TEST, ▶ SCAN ALL PROPS and 📋 COPY FOR THE BRAIN, Card week\'s ▶ run button, Backups\' 🧹 DELETE, the tape window\'s 🔎 ALL TAPE and TAPE INDEX heading, and the Breakdowns inbox note with its 🔎 scout reads. Each icon takes its button\'s colour, like the report card\'s Copy and Download.', where: 'Rule tester · Card week · Backups · Tape · Breakdowns' },
  {
    id: '#605', date: '2026-11-28', title: 'Card grading: how each flip rule is doing',
    text: 'The flip rules change picks every card, but the morning-after card recap and the card note never mentioned them, so a rule that was failing or only riding its side showed only on the Rule Scoreboard. When the laptop reads the settled record, it now also saves each flip rule’s record the way the Rule Scoreboard grades it: how its side has hit since it shipped and the status that gives, its legs card by card, its switch and its same-side base. The recap lists them with ⚠ on any rule that is FAILING, switched off, or worse than taking its side on every posted line of its stat on its cards, and the card grading writes a Flip rules line in the card note and asks you about each flagged one. No rule, switch or pick changes.',
    where: 'Morning-after card recap and card note › Flip rules',
  },
  { id: '1009', date: '2026-11-28', title: 'Window titles: line icons in place of emoji', text: 'Fourteen windows opened under a colour emoji: What\'s new, Fight night, Line shopping diff, Breakdowns, Card week, Rule tester, Name fixes, Tape, Backups, Brain, Dossier, Head-to-head, Fighter news and the BETR screenshot reader, and the phone\'s alerts sheet did too. An iPhone draws each one as a colour picture beside the title\'s one-colour lettering. Each title now draws a line icon in its own colour, the same one its ⋯ More button draws where it has one, so a window opens under the mark of the button you pressed.', where: 'The title of each window · Phone site › Data › Phone alerts' },
  { id: '1008', date: '2026-11-28', title: 'Line Shop: the note on an empty table fits and leads somewhere', text: 'Line Shop hides gaps under 2.5 by default, so on a quiet card the table holds only a note. On the phone that note ran off the right edge, so its reset link was cut or out of sight, and in that default view reset led back to the same empty table. The note now fits the screen and stays in place when you swipe the table sideways. When smaller gaps exist it offers to show those fighters instead. With a stat or a book picked, reset still clears the filter.', where: 'Phone site › Data › Line shop · laptop ⋯ More › Line Shop' },
  {
    id: '1007', date: '2026-11-28', title: 'Fight Night: an optional final strike range',
    text: 'Open Final SS range below a live three-round matchup’s props to see a historical 80% range for each fighter with a Round 2 strike estimate. Quick finishes can land below it. It starts collapsed, stays open through refreshes if you open it, and leaves the strike count, pace, estimate and grading unchanged.',
    where: 'Fight Night › a live significant-strikes row after Round 2', open: '#fightNightBtn',
  },
  {
    id: '#600', date: '2026-11-28', title: 'Rule Scoreboard: how taking the same side did, beside each flip rule',
    text: 'A flip rule is judged against the side it replaced, so 50% on its flipped legs is its bar. That shows the flip beat the old lean, not whether the rule reads fights: a flip to the under can look on track in a run of cards where nearly every under hit. Each flip rule with 10 or more settled legs now has the SAME SIDE row the Challengers have. It shows how taking its side on every posted line of its stat did on the cards it flipped legs on, weighted like its flipped legs, and how many points better or worse its flips did. Level with it means the rule rides a side rather than reading the fight. No rule, switch or pick changes.',
    where: 'Archive › Rule Scoreboard',
    open: '.tab-btn[data-view="archive"]',
  },
  {
    id: '1006', date: '2026-11-28', title: 'Fight Night: see when Round 2 strike counts arrived',
    text: 'Below the live prop rows in a three-round fight, Fight Night now says when the laptop first received the official Round 2 strike counts, or that it is still waiting. The time stays put when the counts refresh. It is not the Round 2 bell or the phone’s last sync. Strike counts, pace, estimates and grading stay the same.',
    where: 'Fight Night › a live three-round matchup with a significant-strikes line', open: '#fightNightBtn',
  },
  { id: '1005', date: '2026-11-28', title: 'Phone Fight Night: the status line shows in full', text: 'At the foot of Fight Night on the phone, the line that says how fresh the grading is sat beside the buttons and was cut after two lines. On card day, with ⚡ GRADE NOW there too, it lost most of its words, including the warning that tells you to press GRADE NOW. The line now has its own row above the buttons, so every message shows in full.', where: 'Phone site › Live (Fight Night) › bottom of the screen' },
  { id: '1004', date: '2026-11-28', title: 'Laptop board: the line tiles fill each fighter card', text: 'On a laptop, the row of book lines along the bottom of each fighter card (P6 FP, P6 SS and so on to UD FT) stopped where the tiles ran out, so on a wide screen up to a third of the row sat empty. In a narrower window it went the other way: the last tile or two slid behind the card\'s corner and needed a sideways scroll. The tiles now share the row and line up with the box above them on both sides. In a narrower window they are a little tighter, so all eight lines show without a sideways scroll in all but the narrowest windows. The lines and numbers are the same.', where: 'Laptop › Board › each fighter card' },
  { id: '#597', date: '2026-11-28', title: 'Phone Bets: the ledger filter shows all four choices', text: 'On the phone, the ALL / HITS / MISSES / PENDING filter above your ledgers was wider than the screen. PENDING was cut off (down to PEN on most iPhones), and even on the widest phones its count was hidden. Each count now sits under its label, so all four choices fit at every phone width. The parlay ledger\'s ALL / CASHED / BUST / PENDING works the same way. The fighter search under the filter also fills the row beside COLLAPSE ALL, so on smaller phones the button no longer drops to a row of its own.', where: 'Phone site › Bets › your ledgers' },
  {
    id: '1003', date: '2026-11-28', title: 'Fight Night: a scorecard for the Round 2 estimate',
    text: 'Archive now tracks the first live Round 2 estimate and pace call at each eligible significant-strikes line. Once the official final counts are verified, see how often a read was available, how often each call picked the right side, and whether the percentages matched the results. The same fighter and line count once across books. Starts with new live reads; nothing changes in Fight Night or grading.',
    where: 'Archive › Scoreboards › Fight Night', open: '.tab-btn[data-view="archive"]',
  },
  {
    id: '#592', date: '2026-11-28', title: 'Challengers: each stat’s record next to its own base',
    text: 'A Challenger that calls more than one stat is kept or dropped as a whole, but one stat can carry it or sink it. Each such Challenger with a record now has a BY STAT row under SAME SIDE. It gives its record on each stat and side where it differs from the live lean, next to how taking that side did on every posted line of that stat on the same cards: green where it did better than that, red where it did worse. The morning-after recap’s Ready for your call line gives the same split, so the card grading can put a keep or drop to you one stat at a time. No verdict or pick changes.',
    where: 'Archive › Challengers',
    open: '.tab-btn[data-view="archive"]',
  },
  { id: '1002', date: '2026-11-28', title: 'Phone board: the OFF FORECAST chip fits on the card', text: 'On the phone, the ▼ OFF FORECAST chip was wider than the column of chips on each fighter card. At 360 and 375px wide it ran off the edge of the card and its % was cut off. On the phone it now takes two lines: ▼ OFF FORECAST on top, with the stat and its % underneath. It fits at every phone width. On a laptop it stays on one line.', where: 'Phone site › Fight Board › fighter cards' },
  { id: '1001', date: '2026-11-28', title: 'Phone Targets: every row has the same layout', text: 'On the phone, each row in FP TARGETS, R1 SS TARGETS and TD TARGETS used to wrap wherever it ran out of room. One row could drop its chance to the second line and push W · L to the right, while the rows around it kept the chance on top. Every row now has the same two lines. The pick is on top, with its chance (FP) or its gap to the predictor (R1 SS and TD) on the right. Underneath are the props or pred number, then W · L for FP, or the checks and the board\'s model chip for R1 SS and TD. All the rows are the same height, so the + beside each row is a full-height button.', where: 'Phone site › AI Best Picks › FP, R1 SS and TD Targets' },
  { id: '1000', date: '2026-11-28', title: 'Phone Best Picks: records wrap between items, and the slip tiles line up', text: 'On the phone, the record lines at the top of Trust Slips and 100% Agreed could break in the middle of an item, like 4- at the end of one line and PICK on the next. They now break only between items. In each Trust Slips book, the YOU mark on your usual slip size made that tile\'s label two lines long and pushed its numbers below the other two tiles. YOU is now a small tag under the label, and the payouts, cash chances and returns line up across all three tiles.', where: 'Phone site › AI Best Picks › Trust Slips and 100% Agreed' },
  { id: '999', date: '2026-11-28', title: 'AI Best Picks on a laptop: Trust Check fills its row, names and prices show in full', text: 'Trust Check\'s three tiles stopped partway along the strip and left the rest empty, up to 1480px on a wide screen. They now share the whole row. In 100% Agreed, a laptop about 1366px wide cut some names (Serghei Spi…, Junyong P…) to make room for the prop and book. Now the name shows in full, and the book moves under the line when space is tight. On the Lock cards at 1280px, the price after the opponent was cut (vs Yaroslav Amosov · -17…). The price always shows now, and a long opponent name is shortened instead. At 1200–1245px a long name like Ian Machado Garry fits beside the slot number too, and the line above the chips stays on one line, so the chips line up from card to card.', where: 'AI Best Picks › Trust Check, 100% Agreed and Locks · laptop window' },
  { id: '998', date: '2026-11-28', title: 'Calibration: full event names, and the cards fill the row', text: 'On a laptop or a wide screen, the event cards under the trend cut long names (UFC 333: Volkanovs…) and, from about 1440px up, stopped short of the end of the row, up to 1227px short on a 2560px screen. The eight cards now fill the row, a name can take two lines so none is cut, and the hit rate sits on the same line in every card. In a window too narrow for eight on a line they sit four to a row instead of six and two or seven and one. The Platform Line Bias Tracker\'s five book cards fill one row from about 1150px up, where four used to share a row with the fifth alone under them, and each card shows Avg Edge, Over Rate and Props as a label over its value, so the FP, SS, TD and FT bars line up from card to card.', where: 'Calibration › the event cards and the Platform Line Bias Tracker' },
  { id: '#590', date: '2026-11-28', title: 'Card grading: each ready Challenger’s same-side base', text: 'The morning-after card recap lists each tracked Challenger that is ready for your call, with its record where it differs from the live lean. Where the live model has no lean, that record is judged against a coin, so on cards where unders lost, an under idea could read LOSING when taking the under on every posted line of the same stats did about as badly. Each one in the recap, and so the Ready for your call line in the card note, now also gives its same-side base: the same bar as its SAME SIDE row in Archive › Challengers, with how many points better or worse it did. The card grading puts it beside the record when it asks you to keep, drop or promote it. No verdict or pick changes.', where: 'Morning-after card recap and card note › Ready for your call' },
  {
    id: '#589', date: '2026-11-27', title: 'Challengers: how taking the same side did, beside each record',
    text: 'A Challenger is judged against the live lean, so 50% is its bar. Where the live model has no lean, that bar is a coin: on cards where unders lost, an under idea looked far behind even when it did about as well as taking the under on everything. Each Challenger with a record (12 or more legs where it differs from the live lean) now has a SAME SIDE row. It shows how taking its side on every posted line of the same stats did on the same cards, weighted like its own legs, and how many points better or worse the idea did. No verdict or pick changes.',
    where: 'Archive › Challengers',
    open: '.tab-btn[data-view="archive"]',
  },
  { id: '997', date: '2026-11-28', title: 'Phone turned sideways: slimmer bars, more room for the page', text: 'Held sideways, the page is only about 323px tall, and the bars took a big share of it: the two-row header and the tab bar left 180px for the board at the top of the page, and the top bar and the tab bar left 216px once you scrolled. Sideways now the header is one row (name, due light, recap chip, sync pill, More), the top bar is slimmer, and the tab bar puts each icon beside its label with the count after it. That leaves 232px at the top of the page and 242px once you scroll. Each tab button takes taps across the whole bar, 44px tall. The Data sheet, alerts, search, slip pill, drawers, toasts, the slate tray, Fight Night and the More menu sit on the new bars, and the More menu shows more before it scrolls. Upright phones and tablets are unchanged.', where: 'Phone site › held sideways' },
  {
    id: '#587', date: '2026-11-27', title: 'Challengers: a tracked one says when it’s ready for your call',
    text: 'A tracked Challenger only records its calls and never changes a pick by itself, so nothing said when one had enough legs to decide on. Once one has 40 settled legs where it differs from the live lean, its card in Archive › Challengers gets a YOUR CALL row marked READY, with that record and its record by third of its cards (oldest first, green where it hit more than it missed), and its verdict starts with “Ready for your call.” The board’s summary counts the ready ones, and the morning-after card recap lists them, so the card grading asks you whether to keep, drop or promote each one. No pick changes: the call stays yours.',
    where: 'Archive › Challengers',
    open: '.tab-btn[data-view="archive"]',
  },
  { id: '995', date: '2026-11-27', title: 'Lean Over, Lean Under and sorted rows: the lean reads in one block', text: 'In a laptop window 600–1100px wide, the lean in each Lean Over and Lean Under row, and on the board when it\'s sorted, searched or filtered, was a tall column: the confidence dial on its own line, the lean badge out at the right edge, then the verdict, consensus, archive record, misses, EV and W.Avg one per line under it. It now reads as one block. In Lean Over and Lean Under the badge and chips wrap beside the dial, and on the sorted board they run along a line or two with the confidence bar under them. Each row is 80–130px shorter, so Lean Under is about 2,100px less to scroll at 800px. Fights on the board in card order are unchanged.', where: 'Lean Over, Lean Under, sorted board › laptop window 600–1100px wide' },
  {
    id: '994', date: '2026-11-27', title: 'Fight Night: a Round 2 estimate for significant strikes',
    text: 'In a three-round fight, once UFCStats posts both round counts, Fight Night can show the chance of your significant-strikes over or under as of the end of Round 2. Look for the blue R2 EST chip next to the count on desktop or below it on the phone. The count, pace meter and strikes needed stay in place. It is an estimate, not a live price, and does not change slip chances or grading.',
    where: 'Fight Night › a live significant-strikes row',
    open: '#fightNightBtn',
  },
  { id: '993b', date: '2026-11-27', title: 'Best Picks, My Bets and Archive fit a narrow laptop window', text: 'In a laptop window under about 660px wide, AI Best Picks kept its 620px column, so the right side of every pick (WIN, EV, the pin and copy buttons, and 8 PICKS in the header) was cut off and the page scrolled sideways. The column now fits the window, and the opponent line wraps instead of running into the chips beside it. The pulse tiles at the top of My Bets and Archive also ran out of room: below about 1,500px wide, a tile with a dollar value pushed the end of its sparkline, the latest card, past its edge. The sparkline now shortens to fit, and no tile is narrower than what it holds. The post-card digest\'s title wraps in a narrow window instead of being cut off.', where: 'AI Best Picks, My Bets and Archive › laptop window' },
  {
    id: '993', date: '2026-11-27', title: 'What’s New: long update IDs no longer cover the text',
    text: 'Long IDs show a compact NOTE badge. The full ID is available on hover, and numbered badges and read history work as before.',
    where: 'More menu › What’s New',
  },
  {
    id: '#579', date: '2026-11-27', title: 'Laptop: the Rule Miner’s WAITING FOR A FREE SLOT label shows in full',
    text: 'In Archive › Rule Miner, a rule that held up but has no Challenger slot yet says WAITING FOR A FREE SLOT. On the laptop the label was wider than its column, so the list cut it off at “WAITING FOR A FREE SL”. It now wraps onto two lines inside its column, in the same box.',
    where: 'Archive › Rule Miner, the ALSO HELD UP list',
    open: '.tab-btn[data-view="archive"]',
  },
  {
    id: '#575', date: '2026-11-27', title: 'Rule Miner: a rule has to stay ahead walk-forward',
    text: 'The Rule Miner adopts a rule that won on the older cards and again on the newest ones its search never saw. That is one split, and it can flatter a rule. Each run now also grades every rule walk-forward, the Rule Tester’s way (its numbers refit on the cards before each card), and shows that record under the rule next to the side alone. A new survivor is adopted only when it is ahead there too. Today five of your six adopted TD unders stay ahead; the one on the R1 SS line ties the side (70% against 70%) and says not ahead in red. Adopted rules stay until you drop one. Nothing here moves a lean.',
    where: 'Archive › Rule Miner, under each rule',
    open: '.tab-btn[data-view="archive"]',
  },
  {
    id: '#570', date: '2026-11-27', title: 'Role swing reads find hyphenated names (MODEL v100)',
    text: 'The role swing reads (the SS and round 1 SS over for a favourite after a run of tougher fights, and the SS under for a step up in opponent) compare his price now with his closing odds in his last fights. A name the books spell with a hyphen or a space where the fight records have the other, like Waldo Cortes-Acosta or Kai Kara France, used to miss those odds, so the reads stayed quiet for him. They now find them.',
    where: 'Fight Board: the reasons on an SS or R1 SS lean',
  },
  { id: '992', date: '2026-11-27', title: 'Board: the top of the page fits a narrow laptop window', text: 'In a laptop window under 901px wide, the header, the book pills, the search, the view tabs and the status chips kept their full-width rows, so the page ran 290–570px past the window\'s right edge. ⋯ More, Refresh and the grade chip were off-screen at 600–800px, the search and BETR LINES at 800–900px, AI Best Picks was cut off with Parlay Lab, My Bets, Tape and Data past it, and the status chips squeezed until PASS REVIEW and LEARNING lost their values. From 600px up, the top of the page now fits the window: the header grows to fit and wraps its buttons beside the logo, the book pills get their own scrolling row with the search and BETR LINES under them, the view tabs are two rows of four, and the status chips sit two to a row with their values. ⋯ More, Data, Sort & Trend and the other menus open inside the window.', where: 'Board › top of the page, laptop window 600–900px wide' },
  { id: '991', date: '2026-11-27', title: 'Board: fight cards fit a narrow laptop window', text: 'In a laptop window under 901px wide (half of a smaller screen), each fighter\'s card kept the full-width layout. The name got a 220px column, so every chip took its own line, only one line tile showed, and the stat tiles and lean sat under all of it: a card was 525–870px tall. From 600px up, a card now uses the half-screen layout: the name with the chips across the card, the stat tiles side by side, the lean, then all eight line tiles. Cards are 384–549px tall, and SLIM rows stay one line.', where: 'Board › laptop window 600–900px wide' },
  { id: '989', date: '2026-11-27', title: 'Phone: turned sideways, the phone layout stays', text: 'The phone layout is built for screens up to 700px wide. Turned sideways, a phone is 730–930px wide, so the site switched to the laptop\'s narrow-window layout: no tab bar at the bottom, the top bar ran off the screen, and each fighter\'s chips stacked one per line down a thin column with the lines on top of them. Sideways, the site now keeps the phone layout and scales it to fill the screen: the two fighters side by side, the tab bar, the Data sheet and Live, the same as upright and a little larger. Upright, nothing changes.', where: 'Phone › turned sideways' },
  { id: '988', date: '2026-11-27', title: 'Board: SLIM rows stay one line when you sort, search or filter', text: 'SLIM rows (987) only worked when the board was in card order. Sorted by anything else, searched, or filtered to HAS LEAN, +EV or LINE GAPS, the board lists fighters one by one instead of in fights, and those rows kept every chip with SLIM on, so they were still 117–191px tall. They\'re one line now in every order: the portrait, the name and the record, then any warnings, EV and the lean badge. Full rows and the phone are unchanged.', where: 'Board › SLIM rows when sorted, searched or filtered, 901px and wider' },
  { id: '990', date: '2026-11-27', title: 'Prep mode: the card shows at once on the laptop', text: 'Before the books post, the board builds the card from the schedule and loads each fighter\'s UFCStats record. On the laptop, saved records expire after a day, so it fetched all 28 again, 4 pages at a time, and hid every fight until both fighters\' records were back. It also waited for all 28 before showing any, so the board sat on "0/28 fighter records loaded" with no fights for minutes. The phone uses the synced copy, so it looked fine there. Now the fights show right away. Each fighter opens on their last saved record at once, so history reads straight away, and switches to the fresh one when UFCStats answers. If it never does, the saved one stays. A fighter with no saved record shows a dashed loading row until theirs lands. A UFCStats page that never answers now gives up after 15 seconds instead of stalling the rest. No leans change.', where: 'Board › prep mode, before lines post' },
  { id: '987', date: '2026-11-27', title: 'Board: SLIM rows are one line again, with every name', text: 'With SLIM turned on in the board\'s header, each fighter row is meant to shrink to one line, but on a laptop it did the opposite. The name had no room and didn\'t show at all, the record broke onto a line per character, and the chips stacked down the row, so a slim row was 370–970px tall, taller than a full one. A slim row is one line again, like the slim rows in Lean Over and Lean Under: the portrait, the name with its streak icon and the record on the left, then any warnings, EV and the lean badge on the right. Each row is about 56px, so the whole card fits in about two screens. Opening a fighter still shows its full detail. Full rows and the phone are unchanged.', where: 'Board › SLIM rows, 901px and wider' },
  {
    id: 'shadow-ss-engine-benchmark', date: '2026-11-27', title: 'Shadow Book: compare with the Probability Engine',
    text: 'If the laptop analyzer is open when an eligible SS opener is first captured, Shadow Book saves the Probability Engine read at that same book and number. The research grader compares all three reads on the same settled fights. Missed opening reads stay blank. No leans or layout changes.',
  },
  { id: '986', date: '2026-11-27', title: 'Phone: the search box spans the row and shows its whole hint', text: 'On the phone, the search box sat as a 220px pill in the middle of its row, narrower than the SLATE chip above it and the view tabs below, and its hint was cut to "Search fighters, even". A search-row style meant for the laptop was overriding the phone\'s full-width field. The box takes the whole row now, lined up with the chip and the tabs, and the hint reads in full on any phone 375px or wider (on the smallest, 320px, it ends in "…"). While you type, the ☆ save button sits at the end of the row at the box\'s height, so it lines up and is easier to tap.', where: 'Phone › search box, every view' },
  { id: '985', date: '2026-11-27', title: 'Board: long fighter names show in full', text: 'On the board, a fighter\'s name sits beside the photo on two lines at most, in a box only 108–154px wide from 1101px to about 1730px. A long name needed a third line, so its end or its streak flame was hidden: seven names were cut at 1366px (ISRAEL ADESANYA among them), three at 1440px and eight at 1541px, and MAHAMMADALI OSMANLI broke in the middle of a word. A name\'s type now follows the width of its box, down to 11px in the narrowest boxes and back to the usual size as soon as the name has room, so every name shows in full. The Lean Over and Lean Under lists do the same, so SHARA MAGOMEDOV keeps its last line in a window just over 1100px. The rest of the card keeps its layout, and the phone is unchanged.', where: 'Board › fighter names, 1101px and wider; Lean Over and Lean Under' },
  {
    id: 'shadow-book-ss', date: '2026-11-27', title: 'Shadow Book: track how round totals affect strike forecasts',
    text: 'The analyzer saves two research forecasts when it has fighter history and a two-sided round total before either fighter has a captured SS line. One uses history alone; the other adjusts for the market’s expected fight length. The first captured SS line and eventual result let us grade both on the same fights. No changes to leans, picks, or the board.',
  },
  {
    id: '#565', date: '2026-11-27', title: 'Rule Tester: does a cut hold up walk-forward?',
    text: 'A cut typed after seeing the whole season can look better than it is. For a rule with a number in it, the Rule Tester now also grades each card with the cut refit on the cards before it only, after a 6-card warm-up, and shows that record beside your cut and the side alone on the same cards. A chip says whether the edge holds out of sample, and the note gives the cut it would use now. Nothing here moves a lean.',
    where: 'More menu › Rule tester, under HOW IT NARROWS',
    open: '#ruleTestBtn',
  },
  {
    id: '#563', date: '2026-11-27', title: 'Rule switches reach rules that fire rarely (MODEL v99)',
    text: 'Each flip rule switches itself off when its side hits 50% or less, judged on its last 10 cards once they hold 20 legs. A rule that fires once or twice a card never got 20 legs inside 10 cards, so it could never switch off. The switch now counts further back, card by card, until it has 20 legs. Each rule’s row also says how many legs it still needs and about how many cards that takes at its pace. No lean changes today, since no rule has fired on more than 6 cards yet.',
    where: 'Archive › Rule Scoreboard',
  },
  {
    id: '#560', date: '2026-11-27', title: 'What’s New no longer skips a note',
    text: 'Each update’s note has a number, and parallel updates sometimes picked the same one. When that happened, a device that had shown the older note took the newer one as already read and skipped it, and npm run update didn’t list it either. Four numbers were used twice by tonight. Each device now remembers the newest note by its place in the list as well as its number, so a repeated number can’t hide a note, and npm run build warns when a new note repeats one.',
    where: 'More menu › What’s new, and npm run update',
  },
  { id: '984', date: '2026-11-27', title: 'Opened fight: the Probability Engine lines up and shows every read in full', text: 'In an opened fight, each Probability Engine row sized its read and its bar on its own. In a window from about 1263px to 1660px the bar and the read traded width row by row, so OVER and UNDER sat at a different spot on every row and away from their labels, a NO EDGE row got a long bar and a STRONG row a stub, and the ✓ could drop to a line of its own. From about 1661px to 2170px, and in a 768–900px window, the read column was too narrow and a read like STRONG ▼ UNDER with its record and ✓ was cut to STRONG ▼ U. The rows now share one set of columns, so every value sits under its label and the bar is the same length in every row. The read is as wide as the widest read and the bar gives up width first, so the read always shows in full. In the narrowest of these windows each row is two lines: stat, book, line, chance and the bar, then over, under and the read. CHANCE, OVER and UNDER sit over their numbers. Narrower cards and the phone are unchanged.', where: 'Open fight › Probability Engine, 768–900px and 1263–2170px windows' },
  { id: '983', date: '2026-11-27', title: 'Opened fight: the Fantasy Line Predictor shows every column', text: 'In an opened fight in a window from 901px to about 1170px, the Fantasy Line Predictor\'s endings table needs about 384px but gets 249–389px. It scrolled sideways inside itself with only a thin scrollbar to say so: at 1101px the needs column was cut, at 1024px PP too, and at 905px everything from UD·P6 on. The ending-that-happened table hid FP and % lines over the same way, and at 905px the fair-value cards, the likes and the decision history ran past the panel. In a narrow card each endings row is now two lines: ending, chance, SS, TD, CTRL and KD, then UD·P6, PP and the needs, with the column labels following. The ending-that-happened rows put the ending and the fight count first, then the five values, each with the prediction over what landed. The decision history puts the ending above its chips, and the cards and likes fit the panel. Wider cards and the phone are unchanged.', where: 'Open fight › Fantasy Line Predictor, 901–1170px window' },
  { id: '982', date: '2026-11-27', title: 'Archive: the bet digest shows its HIT column again', text: 'In the Archive, a card\'s digest lists its legs in two columns, MISSED and HIT. Neither column could get narrower than its header (the count, avg, med, the money, the bars and the sort buttons, all on one line) or its widest leg, so below about 1750px the two grew past the digest and HIT was cut off on the right: its sort buttons, the rides and the money at 1440px, most of the column at 1101px, nearly all of it at 905px. The columns now share the digest evenly from 1101px and sit one under the other below that. Where a column is under 820px wide, each leg takes two lines: the fighter, the line and the result, then the book, clv and when on the left, with board, the money, ⇄ and the rides or killed tag on the right. The sort buttons move under the totals, so both headers match and the groups line up. 1760px and wider is unchanged, and so is the phone.', where: 'Archive › card digest, MISSED and HIT legs, below 1760px' },
  { id: '981', date: '2026-11-27', title: 'AI Best Picks: dog pairs show their legs again', text: 'A style meant for the stack slips pushed each dog pair\'s + LOAD button outside the row\'s columns, which squeezed the legs. So below about 1300px the legs (▼ Andrusca FP 62.5 + ▲ Osmanli FP 72.5) were cut to a few letters, and at 1101px they were gone. At 905px + LOAD ran off the screen and the whole view scrolled sideways. + LOAD has its own column now. From 701px to 1279px each row is two lines: the dog, the legs, the flag and + LOAD, then the payout, the need and the picks. On the phone the legs get the full width and + LOAD sits on its own line under the row. In Calibration and Archive at 1101–1160px, the Data tab\'s longer label pushed the tabs past the bar, and at 1101px past the screen. The tabs tighten slightly there.', where: 'AI Best Picks › Dog Pairs (laptop and phone); Calibration and Archive tabs, 1101–1160px' },
  {
    id: '980', date: '2026-11-27', title: 'Pass Review: see why a prop has no play',
    text: 'Open Pass Review in the Board status row to see model disagreements and unavailable sides, waits for more data, and passes at the posted number. Each row opens the fight on that stat. If the model read a different number or did not record a reason, the drawer says so. No leans or lines change.',
    where: 'Fight Board: Pass Review in the status row (open Board controls on phone).',
  },
  { id: '979', date: '2026-11-27', title: 'Big screens: the lean badge shows its grade again', text: 'In a window 1541px or wider, each fight card puts the confidence dial beside the lean badge. That left the badge 95–120px for ▼ UNDER (TD) 65% C ↻, which needs 144px. So on every card the grade chip and ↻ were cut off, and below about 1800px the grade (C) didn\'t show at all. When the side and the confidence don\'t fit on one line, the confidence now drops under the side: ▼ UNDER (TD), then 65% C ↻ centred below. An opened card gets the same fix. Nothing changes at 1540px and below.', where: 'Board and open fight › lean badge, 1541px and wider' },
  { id: '978', date: '2026-11-27', title: 'Opened fight: the Probability Engine and Scenario Dial show every column', text: 'In an opened fight in a 901–1260px window, the Probability Engine and the Scenario Dial needed about 420px but got 250–400px. So the Probability Engine cut off over, under and the read (STRONG ▼ UNDER, NO EDGE), and the Scenario Dial cut off the side (and in the narrowest cards, ± and the over chance too). The Probability Engine puts each line on two rows there now: stat, book, line, chance and the bar, then over, under and the read. The Scenario Dial\'s columns fit their contents, so it stays on one row down to 1101px; below that it splits the same way, with the over chance, ± and the side on the second row. The column labels follow. Below about 1660px the Probability Engine\'s header said LINE · READ · EXP, which pushed CHANCE off its numbers and over the bar. It says LINE · EXP there now, since the read has its own column.', where: 'Open fight › Probability Engine and Scenario Dial, 901–1660px window' },
  {
    id: '977', date: '2026-11-27', title: 'Pick6 and PrizePicks control lines on the fight card',
    text: 'CTRL History shows each posted control line and how far it moved from the first line captured at that book. No line posted means no book row. The single Prep estimate stays available before lines arrive.',
    where: 'Fight Board: open a fighter, then CTRL History.',
  },
  {
    id: '969c', date: '2026-11-26', title: 'Two new Challengers: FP reads below v98’s high lines',
    text: 'Two Challengers now track the follow-ups to v98 on Pick6, Underdog and Betr FP lines below its high lines, both for a 60%+ favourite. A favourite who wins by finishes but doesn’t wrestle gets an under call on a mid line (Pick6 64.5+, Underdog 82.99+, Betr 87.5+): since April those went under 18 of 24, most of them upsets. Any other favourite gets an over call on any line below the high ones: those went over 39 of 65, nearly all of them wins. The middle of the season ran the other way for both, so they are graded live from this card on and move no lean. You decide once each has about 40 legs.',
    where: 'Archive › Challengers',
  },
  {
    id: '969b', date: '2026-11-26', title: 'Your own FP legs get the v98 check',
    text: 'An FP leg on a high Pick6 (79.5+), Underdog (89.99+) or Betr (95.5+) line on a −160 or shorter favourite now shows what the v98 style call says about it, whichever side you picked. A green STYLE chip means your side goes with the call and an amber one means it doesn’t, with how often the call’s side won on lines that high since April: overs on favourites who wrestle and finish 32 of 41, unders on other favourites 89 of 143. Hover or tap the chip for his takedowns, control and finishes. In Bet Check it counts like any other source, except when the model’s lean already is that call, so it never counts twice. No lean changes.',
    where: 'Parlay Lab › your slip, My Bets › Bet Check',
  },
  {
    id: '976', date: '2026-11-26', title: 'Control estimates respect fighters who rarely hold opponents',
    text: 'When a fighter consistently records little control, their own pace carries more weight than what their opponent allowed. Tap the estimate to see the sample. The 1:30 minimum and frozen tracker records are unchanged.',
    where: 'Generate in Line Predictor, then open CTRL history in Prep Mode',
  },
  { id: '975', date: '2026-11-26', title: 'Half-screen window: every view tab and header button fits', text: 'In a 901–1100px window the view tabs needed 1,044px on one row, so Tape was cut and Data (Calibration, Archive) was off the screen, and the whole page scrolled sideways to reach it. The tabs are two even rows of four there now. In the header, Refresh was cut to REFRE and More ran off the screen at 960px. They keep their full width now. To make room, the header drops the archived count and max Δ, and keeps Live and the data age. The page no longer scrolls sideways anywhere from 901px to 1100px.', where: 'Header and view tabs, 901–1100px window' },
  { id: '974', date: '2026-11-26', title: 'Half-screen window: fight cards show the lean again', text: 'In a 901–1100px window (a laptop browser at half screen, say) each fight card kept the laptop\'s five columns in a card about 395px wide. The lean badge sat past the card\'s edge where it couldn\'t be seen, the SS tile lost PRED, LINE and PTD, the line tiles didn\'t show at all, and the chips stacked one per line. Each card is one column there now: name, the stat tiles side by side, the lean with EV and W.Avg, the chips, then the line tiles. A closed card is about 590px tall instead of 820px.', where: 'Board and open fight, 901–1100px window' },
  { id: '973', date: '2026-11-26', title: 'Laptop: an opened fight fits a narrow window', text: 'In a 1101–1279px window, an opened fight\'s lean column ran off the card: the badge\'s grade chip and the archive record were cut off (at 1101px the badge\'s whole 65% C part and W.Avg too), and the SS tile cut the last digit off PRED and LINE. There the open card now puts the name beside the tiles, then the lean as one strip across the card. Form vs Line\'s lean chips were cut off below about 1340px; its columns tighten now, and on the narrowest cards the chip sits under the hit rate. In a 901–1100px window the Leans section was 496px wide in a 320–360px card, so the right side of every lean panel was cut off; it fits now.', where: 'Laptop › open fight › header, Form vs Line, lean panels' },
  { id: '972', date: '2026-11-26', title: 'Phone: Fair Value and Opponent Activity fit their column', text: 'On the phone, Fair Value Generator put its four model projections in one row, so Historical was cut in half and Style was off the panel. They sit two by two now. Opponent Activity Context\'s 4/8 style counts ran past the edge and now fit.', where: 'Phone › fighter page › Fair Value Generator, Opponent Activity Context' },
  {
    id: '971', date: '2026-11-26', title: 'Tap a control estimate to see why',
    text: 'See the number before the 1:30 minimum, whether the minimum changed it, and the fight counts behind it. Regional proxies are labeled. Older predictions may not have the original number.',
    where: 'Prep Mode fight cards and Line Predictor: tap the CTRL estimate',
  },
  {
    id: '970', date: '2026-11-26', title: 'Track control estimates against Pick6',
    text: 'The first eligible control estimate is frozen before the laptop captures a Pick6 line. Compare it with the first captured number, not a later move. Short, long and regional estimates have separate error counts.',
    where: 'Archive: below Line Predictor',
  },
  {
    id: '969', date: '2026-11-26', title: 'Model v98: high FP lines go by how the favourite wins',
    text: 'On a high Pick6 (79.5+), Underdog (89.99+) or Betr (95.5+) FP line, a −160 or shorter favourite who wrestles and finishes now gets the FP over, and any other favourite gets the under. Wrestles and finishes means 1.95+ takedowns and 3:48+ control per 15 minutes over his last 8 fights, with 60% or more of his wins by finish. Since April favourites like that went over 32 of 41 on lines that high, and the other favourites 54 of 143. On the last 9 cards it would have changed 9 FP leans, and the new sides won 7 of them. The FP lean’s first reason says which call it is, and Best Picks lists the same side. Each side has its own rule switch, so it turns itself off if it stops beating the model’s own read. Every other FP line keeps the model’s read.',
    where: 'Fighter cards (FP lean), Best Picks, Archive › Rule Scoreboard',
  },
  { id: '968', date: '2026-11-26', title: 'Board stat cards fit on a 1366px laptop', text: 'On a 1366 or 1440px wide screen, the SS card cut off its PTD figure (PTD 0.5 showed as PTD or PTD 0.), and the FP card\'s L3 trend chip ran past its edge. When there\'s no room, PTD now sits on its own line under the edge number, and the trend chip wraps inside its box.', where: 'Board › each fighter\'s FP and SS cards' },
  { id: '967', date: '2026-11-26', title: 'Lean Analysis panels scroll too', text: 'The last update let the fighter page\'s long panels scroll, but the Lean Analysis panels still stopped dead at their set height. With Full rationale open, most of the reasons were out of reach. They scroll now, like the rest.', where: 'Fighter page › Lean Analysis (FP, SS, TD…) › Full rationale' },
  { id: '966', date: '2026-11-26', title: 'Model Rivalry cards fit narrow columns', text: 'Each model card in Model Rivalry shows its side and % beside the model name. In a narrow column, on the phone or a 1200px laptop, that didn\'t fit and the card\'s right edge was cut off, on the phone through UNDER and the projection. When a card is that narrow, the side and % now sit on one line under the note, and the whole card shows.', where: 'Fighter page › Model Rivalry' },
  { id: '965', date: '2026-11-26', title: 'Fighter page: long panels scroll instead of cutting off', text: 'On the laptop, the paired panels on a fighter\'s page stop at a set height like the others, but anything past it was cut off with no way to scroll. That hid the opponent\'s half of the Matchup Analyzer and its Final Summary, the career panel\'s last rows and its View on UFCStats link, and most of Similar Opponent History. They scroll now, like the history panels. On the phone an opened panel shows in full.', where: 'Fighter page › Matchup Analyzer, Career Data, Similar Opponents, Lean Analysis, Model Rivalry' },
  { id: '964', date: '2026-11-26', title: 'Fighter page: the last emoji marks are icons', text: 'A reason that opens with the scout read, short notice or a hot or cold streak now starts with a drawn icon in that colour instead of 🔎 ⚡ 🔥 ❄️, which can show as colour emoji on an iPhone. The ⚠ KO/TKO warning under Loss methods and the View on UFCStats link draw icons too.', where: 'Fighter page › lean panels and Full rationale, Loss methods, the career panel link' },
  {
    id: '965', date: '2026-11-26', title: 'Control-time estimates in Prep Mode',
    text: 'Generate predictions to see an estimated control time in the predictor and fight cards. It uses recorded control, opponent history and matchup style. Regional evidence is marked separately; thin matchups stay blank. Estimates start at 1:30. A posted line takes priority.',
    where: 'Line Predictor and Fight Board: Prep Mode, Control Time History and Allowed',
  },
  {
    id: '964', date: '2026-11-26', title: 'See which round cleared the line',
    text: 'Strike, takedown and control-time history now show the first round that beat the comparison line. Ties and misses stay unmarked. If the total cleared but the round cannot be verified, the row says Round unknown.',
    where: 'Fight Board: expanded fighter history and opponent allowed panels',
  },
  {
    id: '963', date: '2026-11-26', title: 'Phone: the Lean Over / Under header no longer hides its count',
    text: 'Opened on the phone, the header above the Lean Over and Lean Under lists put the High / Med / Low chips in the title row, where they covered the count (the 18, or all of the 1 on a narrow phone) and pushed LEAN UNDER onto two lines. The chips now get a row of their own under the title, its count and the avg EV line, and the chips and SLIM ROWS keep their words on one line. Closed, the header still shows two lines, with +EV n of m moved down beside avg EV.',
    where: 'Phone: Lean Over or Lean Under, tap the header to open it',
  },
  {
    id: '962', date: '2026-11-26', title: 'Board headers: a drawn star and rows icon in place of ⭐ ▤',
    text: 'The Lean Over and Lean Under headers marked their top play with ⭐, a colour emoji, while the All Fighters header already drew a thin gold star. Both now draw the same star. The SLIM ROWS buttons on those headers and the COMPACT button on AI Best Picks drew ▤, a small text box. They now draw a thin rows icon.',
    where: 'The header above the Lean Over / Lean Under and All Fighters lists (on the phone, tap the header to open it) and the AI Best Picks controls',
  },
  {
    id: '961', date: '2026-11-26', title: 'Book chip on a lean: a drawn tick, slash and cycle arrow',
    text: 'The book chip in each lean panel (the one you tap to switch books, like Pick6 34.5) marked a book that takes the side with ✔ and one that doesn\'t with ⛔, and its 1/2 count ended in ⟳. ✔ can show as an emoji on an iPhone and ⛔ is a red emoji everywhere. The chip now draws a thin ringed tick, a ringed slash and a circular arrow in its own colour.',
    where: 'Open any fighter: the green book chip under each lean, above the ▲ ▼ buttons',
  },
  {
    id: '960', date: '2026-11-26', title: 'Fighter page heads: drawn icons in place of ⚡ 📊 📈 🧠 📜 📋',
    text: 'The section heads on a fighter\'s page used emoji: ⚡ Leans, 📊 Stat Head-to-Head, 📈 Career Trend, 🧠 Matchup Models & Career, 📜 Decision History and 📋 Ending Report Card. Each now draws a thin line icon in the head\'s gold: a bolt, a bar chart, a rising line, a brain, a rewind clock and a clipboard. The SIGNAL ONLY button draws the bolt too, and a grid once it reads SHOW ALL.',
    where: 'Open any fighter: the heads down the page, and the SIGNAL ONLY button above the leans',
  },
  {
    id: '959', date: '2026-11-26', title: 'Line age, fight time and countdown: a drawn clock in place of ⏱',
    text: 'Three chips still used the ⏱ character, which an iPhone can show as a colour emoji: the line-age chip on AI Best Picks (how long ago the book posted the line), the phone\'s average fight time chip under each opponent, and the countdown beside SLATE CHECK. All three now draw the same thin clock the BET NOW tag uses.',
    where: 'AI Best Picks (the 20h chip on a pick), the opponent strip under a fighter on the phone, and the SLATE chip in the status row',
  },
  {
    id: '958', date: '2026-11-26', title: 'Display button: a drawn gear in place of ⚙',
    text: 'The display-density button (Compact View, History, Focus mode) used the ⚙ character, which an iPhone can draw as a grey emoji. It now draws a thin gear, a little larger and crisper, which turns a quarter when its menu opens.',
    where: 'The ⚙ button at the right end of the control bar. On the phone, tap the books / sort row to show it',
  },
  {
    id: '957', date: '2026-11-26', title: 'Report card: drawn icons in place of 📊 📋 ⬇',
    text: 'The pre-event report card\'s head used emoji: 📊 before its title, 📋 on COPY and ⬇ on DOWNLOAD (an iPhone can draw ⬇ as a blue emoji box). They now draw thin icons: a bar chart in the title\'s gold, and a clipboard and a download arrow in the buttons\' grey.',
    where: '⋯ More › Report card: the title and the COPY and DOWNLOAD buttons',
  },
  {
    id: '956', date: '2026-11-26', title: 'Fighter page panels: drawn icons in place of 🎲 🎬 🧮 🎭',
    text: 'The model panels on an open fighter titled themselves with emoji: 🎲 PROBABILITY ENGINE, 🎬 SCENARIO DIAL, 🧮 FANTASY LINE PREDICTOR and 🎭 FIGHT THEATER with its ▶ PLAY button. They now draw thin icons in each title\'s own colour: a die, a clapperboard, a calculator, a theatre mask and a play triangle. On the phone the icon sits beside the title instead of on a line of its own, so the cards are a line shorter.',
    where: 'Open a fighter: the PROBABILITY ENGINE, SCENARIO DIAL, FANTASY LINE PREDICTOR and FIGHT THEATER titles',
  },
  {
    id: '955', date: '2026-11-26', title: 'A drawn balance scale in place of ⚖',
    text: 'Every ⚖ mark used the scale emoji, which an iPhone draws as a grey picture: the judges\' scores button beside a round leg on My Bets and the R1 JUDGES card it opens, the weigh-in and ⚖ MISS chips on the Fight Board, ⚖ MISS on AI Best Picks, and the tax marks on Parlay Lab (a pair\'s tax, SAME-FIGHT TAX on a slip). They now draw a thin balance scale in each mark\'s own colour.',
    where: 'My Bets: the button after a round leg\'s result. Also the Fight Board weigh-in chips, AI Best Picks and Parlay Lab',
  },
  {
    id: '954', date: '2026-11-26', title: 'Fight Board: a drawn warning triangle in place of ⚠',
    text: 'The Fight Board\'s warning marks used the ⚠ character, which an iPhone can turn into a yellow emoji: ⚠ corr on the Lean Over and Lean Under lists (the opponent leans the same way), ⚠ NEWS, ⚠ CHECK FIGHTER, and the AT RISK, SHAKY and ALL LINES PULLED line chips. They now draw a thin triangle in each chip\'s own colour, the same one AI Best Picks uses.',
    where: 'Fight Board: corr under the rank on Lean Over and Lean Under, and the chips on a fighter\'s card',
  },
  {
    id: '953', date: '2026-11-26', title: 'Card Day panel: drawn icons in place of ⏱ 📝 🔒 ↕ ⚡',
    text: 'The phone\'s Card Day panel marked its parts with emoji, or characters an iPhone turns into emoji: ⏱ on the title and BET NOW, 📝 on LAST CARD, 🔒 on LOCKS, ↕ on MOVED SINCE YESTERDAY and ⚡ on All picks. They now draw thin gold icons that match the words beside them: a clock, a pen on a page, a padlock, an up-down arrow and a bolt. A lock that is also BET NOW wears the same clock on its row.',
    where: 'Phone: the Card Day panel at the top of the Board in card week',
  },
  {
    id: '952', date: '2026-11-26', title: 'AI Best Picks: drawn arrows for SAME FIGHT, corr and pair',
    text: 'The pairing marks in AI Best Picks used arrow characters an iPhone can turn into blue emoji boxes: ↔ on SAME FIGHT, corr, pair and SHARED FIGHTS, ⬇ on a demoted corr pick, and ↕ on a line move in SS STACKS. They now draw thin arrows in each chip\'s colour: a two-way arrow for a linked pair, a down arrow for a pick demoted for correlation, and an up-down arrow for a moved line.',
    where: 'AI Best Picks: the chips under each pick\'s name, SHARED FIGHTS and SS STACKS',
  },
  {
    id: '951', date: '2026-11-26', title: 'Tape: a drawn play triangle in place of ▶',
    text: 'The tape\'s film marks used the ▶ character: the film count on each fighter\'s tape chip (▶27), the FILM buttons in a fighter\'s tape, and the PLAY buttons in the tape index. An iPhone can draw a bare ▶ as the grey ▶️ emoji button instead of a triangle. They now draw a solid gold play triangle, the same on every device.',
    where: 'Fight Board: the tape chip on each fighter card, the fighter\'s tape, and the tape index',
  },
  {
    id: '950', date: '2026-11-26', title: 'AI Best Picks: a drawn warning triangle in place of ⚠',
    text: 'Every caution flag in AI Best Picks used the ⚠ emoji, which shows as a yellow emoji on phones and a thin symbol elsewhere: CHECK LINE and WEAK OVER on the pick rows, NEWS, PROJ SAYS and NEEDS ROUNDS, the "need review" button and the 2+ CAVEATS filter, RETRAIN in TRUST CHECK, the base-rate alarm, the header and slip warnings, and the flags in SS STACKS and TRUST SLIPS. They now draw the same warning triangle as the board (949), in each flag\'s own colour. On the phone, CHECK LINE and "need review" keep a gap between the triangle and the words.',
    where: 'AI Best Picks: the pick rows, the header, TRUST CHECK, SS STACKS and TRUST SLIPS',
  },
  {
    id: '949', date: '2026-11-26', title: 'The SS verdict chip fits on the phone, and ⚔ ⚠ become line icons',
    text: 'On the phone the SS verdict chip (SS 1▼) shared its row with the consensus chip and was squeezed narrower than its own text, so its ⚔ spilled past the chip\'s left edge and the arrow ran off the right. It now keeps its full width and the consensus chip takes the rest of the row. The ⚔ on that chip, on Rival models dissent and on the brain chip (PROFILE, MATCHUP) when the brain has matchup notes is now a drawn pair of crossed swords. The ⚠ on the paired-props chip between two fighters (UNDER FP ×2) and on Stat split is now a drawn warning triangle. Each takes its chip\'s own colour.',
    where: 'Fight Board: the lean column and chips on each fighter card, and the chip between the two fighters',
  },
  {
    id: '948', date: '2026-11-26', title: 'Slate bar and fighter cards: the last emoji go',
    text: 'A few colour emoji were left on the Fight Board: ⭐ on the slate bar\'s top lean, 🧾 on its MY SLATE button, ⚡ on the consensus chip, 🎯 on the MODEL record chip, ❄ and ◷ on the layoff chips (1.4Y OUT, 8MO OUT), and ❄ on a leg back from a year out in AI Best Picks\' SS STACKS. Each is now a line icon in its chip\'s own colour: a gold star, a receipt, a bolt, a target (red on a blind spot, green on a strength), a snowflake and a clock.',
    where: 'Fight Board: the slate bar and the fighter-card chips. AI Best Picks: SS STACKS',
  },
  {
    id: '947', date: '2026-11-26', title: 'Quick search gets line icons',
    text: 'The quick search box (K on the laptop, the magnifier on the phone) showed a colour emoji beside every screen and action: 🛒 Line Shop, 💾 Backup, 🧹 Tidy backups, 🧪 Rule tester, 📈 Calibration, 🗂 Archive, a § for every section and a 🥊 glove for recent fighters. Each row now shows the same gold line icon as its tab or its More-menu button, so the two always match. Saved searches get a bookmark, Focus mode a target, Slate Check a tick, Prop Radar a radar and Compare two arrows. A fighter you opened recently shows their initials and headshot like the other fighter rows, and the laptop search box has a drawn magnifier in place of 🔍.',
    where: 'Quick search: press K on the laptop, or tap the magnifier on the phone',
  },
  {
    id: '946', date: '2026-11-26', title: 'Breakdown, scout and Apex marks get line icons',
    text: 'The marks for outside reads used emoji everywhere they appear: 🎙 for the YouTube breakdowns (the pick chip and LEAN chips on fighter cards, the ✓ 2/2 tag and BACKED filter in AI Best Picks, the BACKED mark and filter in Parlay Lab, the bet-check chips), 🔎 for the FightingStats scout reads, and 🏟 for the Apex venue chip. They are now thin line icons in each chip\'s own colour: a microphone, a magnifier and an arena bowl. The Archive\'s Apex Unders and promotion rows use them too.',
    where: 'Board fighter cards, AI Best Picks, Parlay Lab, Bet check and the Archive',
  },
  {
    id: '945', date: '2026-11-26', title: 'A drawn octagon for the header logo',
    text: 'The 🥊 emoji beside UFC ANALYZER was the last colour emoji in the laptop header. Its red glove looked different on every computer and sat apart from the gold text and line icons. The logo is now a drawn gold octagon, the cage outline with a fainter inner ring, in the same gold as the name. It keeps the soft glow and the little jab when you hover it.',
    where: 'Laptop: the logo at the top left',
  },
  {
    id: '944', date: '2026-11-26', title: 'Parlay Lab: line icons instead of 🎯 🎲',
    text: 'The DK SGP FINDER and SAME-FIGHT FINDER titles in Parlay Lab, and the 🎲 lift chip on each same-fight pair, used colour emoji. They now use thin line icons in the same colour as their text: a target and a die. The engine column in the season stats gets the same die.',
    where: 'Parlay Lab: the finder titles and the lift chip on each pair',
  },
  {
    id: '943', date: '2026-11-26', title: 'AI Best Picks: line icons instead of emoji',
    text: 'The strip titles in AI Best Picks (📊 STAT RECORD, 🧭 TRUST CHECK, 🔒 LOCKS, 🎟 TRUST SLIPS, 🐾 DOG PAIRS, ⛓ CORRELATED PAIRS), the 🏪 line-shop tag and BY BOOK button, and the ⏱ BET NOW / ⏳ WAIT tags used colour emoji. They now use the same thin line icons as the rest of the app, drawn in each label\'s own colour: bars, a compass, a padlock, a ticket, a paw, a chain link, a shop front, a clock and an hourglass.',
    where: 'AI Best Picks: strip titles, stack labels and the tags on each pick',
  },
  {
    id: '942', date: '2026-11-26', title: 'Initials in the Best Picks and Parlay Lab avatars too',
    text: 'The small avatars in AI Best Picks, Parlay Lab, My Slate and the predictions table fell back to a grey 🏴 flag or a 🥊 glove when the headshot did not load, the same picture for every fighter. They now show the fighter\'s initials in gold, like the board does since 941. The photo still replaces them as soon as it loads.',
    where: 'AI Best Picks, Parlay Lab, My Slate and predictions: the round avatar beside each name',
  },
  {
    id: '941', date: '2026-11-26', title: 'Fighter avatars show initials until the headshot loads',
    text: 'When a fighter\'s headshot hasn\'t loaded (offline, a slow connection, or a fighter with no UFC photo), the avatar showed the same grey 🏴 flag for everyone. The analyzer never knew the country, so it was only a placeholder. It now shows the fighter\'s initials in gold, so you can still tell the two corners apart at a glance. The photo replaces them as soon as it loads.',
    where: 'Board: the avatar beside each fighter\'s name, laptop and phone',
  },
  {
    id: '940', date: '2026-11-26', title: 'Fighter cards: line icons for streaks and the archive badge',
    text: 'The 🔥 and ❄️ after a fighter\'s name (hot or cold streak) are now thin line icons, a flame in orange and a snowflake in ice blue, sized to the name so they no longer tower over it. Hover one to see the streak. The 📊 on the archive hit-rate badge is a small line bar chart too, so the fighter card has no colour emoji left.',
    where: 'Board: each fighter card, after the name and on the archive hit-rate badge',
  },
  {
    id: '939', date: '2026-11-26', title: 'Fighter cards: drawn dots instead of 🔴 🟡 🟢',
    text: 'Two coloured emoji circles on each fighter card are now small drawn dots in the same colours: the opponent-strength dot after the record (red tough, gold solid, grey average, green soft) and the dot on the PRED FP card (how his average FP ranks on this card). On a laptop the record dot now sits on the record line instead of wrapping under it, and both dots explain themselves when you hover them.',
    where: 'Board: each fighter card, beside the record and on the PRED FP card',
  },
  {
    id: '938', date: '2026-11-26', title: 'Fighter card chips get line icons',
    text: 'The tape, PROFILE and DOSSIER chips on every fighter card still used colour emoji (🎞 📓 🪪), which look different on every computer and clash with the chip colours. They now use the same thin line icons as the top bar: a film strip, a notebook and an ID card, each drawn in its chip\'s own colour. The small 🔎 that marks a scouting report on PROFILE is a line magnifier now too.',
    where: 'Board: the chip row on each fighter card, laptop and phone',
  },
  {
    id: '937', date: '2026-11-26', title: 'Laptop 1100–1320px: search gets its own row, tabs fit',
    text: 'On a laptop window between about 1100 and 1320px wide, the five book pills, the search box, Jump to and BETR LINES shared one row, so the search box was squeezed to about 100px ("Search fight…") and Jump to was hidden. At 1101px the view tabs also ran past the bar and cut DATA in half. Now the book pills keep the first row and the search box gets a full-width second row with Jump to and BETR LINES at its end, and the tabs tighten a little so they all fit. Wider windows are unchanged.',
    where: 'Laptop: the two control bars at the top, windows 1101–1320px wide',
  },
  {
    id: '936', date: '2026-11-26', title: 'Copy a slip as a picture',
    text: 'My Slate (on AI Best Picks) and the Parlay Lab slip now have an ▣ IMAGE button next to COPY. It draws the slip as a clean dark card: the card name and date, each book in its own colour, and every leg with its side, line and stat. Then it puts the picture on the clipboard, ready to paste into Discord or your notes. It never shows stakes or payouts. If the browser will not take a picture on the clipboard, it downloads a PNG instead.',
    where: 'AI Best Picks › My Slate · Parlay Lab, next to COPY',
  },
  {
    id: '935', date: '2026-11-26', title: 'Saved searches',
    text: 'The search box takes filters like conf:70+ lean:under td:under, but it forgot them each time. Now a ☆ shows at the end of the box while you type. Click it to pin that search, up to 5. A ★ button beside the box then lists your pinned searches: click one to run it (click it again to clear) or × to unpin it. Each one is also in Ctrl+K. Esc in the box clears it. They are saved in this browser.',
    where: 'The search box at the top of the board (laptop) · Ctrl+K',
  },
  {
    id: '934', date: '2026-11-26', title: 'Phone: last two emoji in the header go',
    text: 'The phone\'s sync tag in the top corner showed a 📱 emoji ("📱 3h ago"), and the Breakdowns tile in More showed 📥 beside the count of new scouting reports. Both are now the same thin line icons as the rest of the top bar: a laptop for "data from the laptop", and an inbox tray for reports waiting.',
    where: 'Phone: the sync tag in the header; More › Breakdowns (laptop and phone)',
  },
  {
    id: '933', date: '2026-11-26', title: 'Best Picks by keyboard',
    text: 'On AI Best Picks, press ↓ and ↑ to move a gold cursor down and up the picks, across both columns. Enter opens that fighter\'s card, A adds the pick to My Slate or takes it back out (the row\'s + button), and C copies its slip line. Esc clears the cursor. The cursor stays on the same pick when the list redraws. Press ? for the full list of shortcuts.',
    where: 'AI Best Picks (press 4), on a laptop',
  },
  {
    id: '932', date: '2026-11-26', title: 'Phone: digest toolbar fits again',
    text: 'Since its buttons were spelled out (SEASON, % OF LINE, SLIM ROWS), the post-card digest toolbar no longer fit one phone row: the buttons ran into each other and ✓ read hung off the edge of the card. It now wraps onto a second row, with the copy and reset buttons kept small and ✓ read filling the rest.',
    where: 'Phone: Bets, the post-card digest',
  },
  {
    id: '931', date: '2026-11-26', title: 'Line icons in the More menu',
    text: 'The ⋯ More menu still used colour emoji for each item (📺 🗓 🎙 🧪 🛒 📊 💾 🧹 📥 🎬 and more), so it looked busy next to the top bar\'s new line icons and the phone\'s bottom bar. Every item now has a thin gold line icon of the same width, so the labels line up; Reset lines keeps a red warning icon. On the phone the tiles get the same icons, a little larger.',
    where: '⋯ More menu (laptop and phone)',
  },
  {
    id: '930', date: '2026-11-26', title: 'Research a fight before the books post',
    text: 'Prep Mode shows saved estimated openers for fantasy points, significant strikes, round-one strikes and takedowns. Open the fight to see the same line markers and over counts as a posted prop, against both fighter history and opponent allowance. EST. means a prediction, not a book line. Missing forecasts stay blank.',
    where: 'Fight Board > Prep Mode, on phone and desktop',
  },
  {
    id: '929', date: '2026-11-26', title: 'Best Picks before lines: book days no longer slip a week',
    text: 'The "usually first seen here" days on the empty Best Picks plate worked out each past card\'s fight day as the Saturday on or after its last line. A line that moved just after midnight on fight night made that the next Saturday, so a book could look 11 days early instead of 4. It now uses the card\'s saved event date when it has one, and otherwise treats the small hours of Sunday as Saturday.',
    where: 'AI Best Picks before any lines post (laptop)',
  },
  {
    id: '928', date: '2026-11-26', title: 'Line icons in the top bar and tabs',
    text: 'The top bar and the view tabs mixed emoji (⚡ 📺 📝 ✏️ 🔗 🎟 🎞 📈 📍 🕒) that drew in full colour and looked different on every computer, next to plain ↻ and ⋯ glyphs. They are now one set of thin line icons that take each button\'s colour, so AUTO-FETCH reads mint, FIGHT NIGHT and LAST CARD read gold, and the tabs dim and light with their labels. The auto-fetch spinner is a line icon too.',
    where: 'Top bar, the Betr Lines button, the view tabs and the line-archive status (laptop); the grade chip on the phone',
  },
  {
    id: '927', date: '2026-11-26', title: 'Focus mode and a fight rail on the laptop board',
    text: 'Focus mode folds what sits between the tabs and the first fight: the status strip (Prop Radar, Slate, Learning), the column header and the slate command bar, so the board starts with the fights. Turn it on in the ⚙ menu, press F, or type "focus" in Ctrl+K; the slate pill in the tab row still shows the verdict, and the browser remembers your choice. On a laptop window 1100px or wider, the board also has a fight rail down the right edge: one dot per fight in card order, each half coloured by that fighter\'s lean (green over, red under, grey none), a gold ring on fights where you hold a bet, and a bright ring on the fight you are reading. Hover a dot to see the fight and both leans; click it to jump there.',
    where: 'Board on a laptop · ⚙ menu > Focus mode, or F',
  },
  {
    id: '926', date: '2026-11-25', title: 'Best Picks before lines: when books post, and Fetch now',
    text: 'Before any book posts lines, AI Best Picks showed one grey line. It now names the card and shows the day each book\'s lines usually first show up here (for example "Underdog Sun Nov 29, 6d out"), worked out from the line archive. It also gives the auto-fetch schedule ("Auto-fetch turns on a week out, from Sat Nov 28" or "every 4 hours, next at 8:36 PM") and a Fetch lines now button on the laptop. A book whose usual day has passed shows its day in gold.',
    where: 'AI Best Picks, before lines post',
  },
  {
    id: '925', date: '2026-11-25', title: 'Digest buttons say what they do',
    text: 'The post-card digest\'s toolbar used short codes: SZN, % and SLIM. They now read SEASON, % OF LINE and SLIM ROWS, so you don\'t have to hover to learn them. The keyboard shortcuts (s, p, l) are unchanged.',
    where: 'My Bets: the post-card digest toolbar',
  },
  {
    id: '924', date: '2026-11-25', title: 'Quick search opens with Ctrl+K, and finds more',
    text: 'The quick search box (press K) now also opens with Ctrl+K, or \u2318K on a Mac, even while you are typing in the search box, and the same keys close it. A Jump to button beside the search box shows the shortcut and opens it with a click. Rule tester, Tape index, Auto-fetch lines, Refresh and Slate Check are now in it. Matching is smarter: "rule" finds Rule tester, and initials work too, so "rt" finds Rule tester and "fn" finds Fight night. The last five things you opened come back at the top when the box is empty.',
    where: 'Ctrl+K anywhere \u00b7 Jump to, beside the search box', open: '#cmdPaletteHint',
  },
  {
    id: '923', date: '2026-11-25', title: 'Cancel fight moves into a menu, with Undo',
    text: 'A red "× Cancel fight" button sat next to every fight label on the board, one slip away from hiding two fighters. Each label now has a quiet ⋯ button instead; Cancel fight is inside it, with a line saying what it does. After you cancel, the toast has an Undo button for six seconds, and the cancelled fights list still has Restore as before. The phone, which can\'t cancel fights, shows no ⋯.',
    where: 'Board: the ⋯ next to each fight label (laptop)',
  },
  {
    id: '922', date: '2026-11-25', title: 'Phone: bigger tap targets',
    text: 'On the phone, 85 tappable chips on the Board were under 24px tall: DOSSIER, PROFILE, SOS, TAPE and the 5R rounds chip. They are now 28px pills with the label centred, so they are easier to hit with a thumb. On Bets, the small ✕ remove, ＋ why and ⚖ judges buttons keep their look but now catch a tap 36px tall, so ledger rows stay the same height. The ＋ and ✕ next to each other only grew taller, so a tap meant for one never lands on the other.',
    where: 'Phone: fight cards on the Board, ledger rows on Bets',
  },
  {
    id: '921', date: '2026-11-25', title: 'Phone: content starts higher, controls fold into one row',
    text: 'On the phone, the book pills, Sort & Trend, the settings gear and the status chips (Prop Radar, Slate, Learning) took four rows above the content. They now fold behind one row under the header that sums them up, like "P6 28 · UD 28 · Card Order · Slate 36%", and turns gold while the slate has a blocker. Tap it to open the controls; tap again, or scroll down into the content, and they tuck away without moving what you are reading. The first fight on the Board now starts about 80px higher, and Picks and Parlay start about 80px higher too. The phone remembers whether you left the row open.',
    where: 'Phone, under the header on every screen',
  },
  {
    id: '920', date: '2026-11-25', title: 'Laptop fight cards fit at 1100 to 1340px',
    text: 'On a laptop window between about 1100 and 1340px wide, a closed fight card squeezed four columns side by side: the name was cut to "ADESANY…", the PRED FP and SS numbers were clipped and the lean ran past the card edge. At that width the card now uses two columns: the stat boxes sit under the name, and the lean gets its own column on the right. Names show in full and nothing is clipped. The card is a little taller. Wider windows and open fights are unchanged.',
    where: 'Board fight cards on a narrow laptop window',
  },
  {
    id: '919', date: '2026-11-25', title: 'Fit fixes: settings button, FP table, Form vs line',
    text: 'Once lines post, the settings button (the gear) no longer sits alone on its own row under the tabs on a laptop narrower than about 1640px. It now sits at the right end of the Sort & Trend row, which saves a row (two at 1200px). The FP ending table in an open fight no longer scrolls sideways at 1200px. In Form vs line, the dashed line and the newest bar\'s outline stay inside the strip instead of running 4px past it, and the phone says "tap a bar" instead of "hover".',
    where: 'Top of the board · an open fight\'s FP table and Form vs line',
  },
  {
    id: '918', date: '2026-11-25', title: 'Slate Check catches a scrape that lost the under buttons',
    text: 'A scrape can bring in every line and still lose what tells the analyzer whether an under can be placed: the Less button on Pick6, the Higher and Lower prices on Underdog, the Less side on PrizePicks KD. Slate Check now checks those too. If a flag came back empty for every fighter on a line (like Pick6 FP on all 26 fighters on 2026-07-24), it shows a blocker such as "P6 FP Less unread". If a share of fighters are missing it, it shows a warning with their names. It also warns if Pick6 FP shows a Less button on every fighter, or on none, since underdogs normally get More only. Each row can be acknowledged like the other Slate Check rows. Nothing here changes a lean.',
    where: 'Slate Check (status strip)',
  },
  {
    id: '917', date: '2026-11-25', title: 'Easier to read: no text under 10px',
    text: 'About 1,450 bits of text were set smaller than 10px, some at 7px: card labels like OPPONENT and STAND/MIN, chip counts, the digest labels and table notes. All of them are now 10px, on the laptop and the phone. On the fighter card the SS prediction\'s spread now sits under the number instead of being cut off.',
    where: 'Everywhere, most visible on the fighter cards and My Bets',
  },
  {
    id: '916', date: '2026-11-25', title: 'Calmer top bars: no repeated SLATE pill, shorter phone header',
    text: 'The SLATE pill in the tab bar said the same thing as the SLATE chip one row below it. It now hides while that chip is on screen and comes back in the pinned tab bar once you scroll past it. The column header (FIGHTER, LINES, LEAN) no longer shows over an empty view like Best Picks before lines post. On the phone, before lines post, the settings button sits at the end of the search row instead of on a row of its own, so the card starts about 50px higher.',
    where: 'Top of the board, laptop and phone',
  },
  {
    id: '915', date: '2026-11-25', title: 'Parlay Lab: clearer empty slip, one line before lines post',
    text: 'The empty slip said "Click legs on the left", but the ranked legs sit above the slip. It now says "Pick legs from Ranked Legs to build your parlay". Before the books post, the lab no longer shows two empty dashed boxes: one line says legs show up once lines post, and the DK SGP Finder moves up right under it.',
    where: 'Parlay Lab',
    open: '.tab-btn[data-view="parlaylab"]',
  },
  {
    id: '914', date: '2026-11-25', title: 'Past cards\' fighters refresh on their own',
    text: 'The analyzer only fetched a fighter\'s UFCStats page when he was on the current board, so after a card his saved copy stayed as it was before the fight until he fought again. The Dossier, Repair from Cache and the weekly fighter profiles all read that old copy, and catching up meant pasting refetchFighters in the console. Now, three minutes after the board loads on the laptop, it finds fighters from the last 60 days of settled cards whose copy is missing that fight and fetches them one at a time, up to 25 per load (never on a card day). A fighter UFCStats has nothing new for waits three days before the next try.',
    where: 'Runs on its own (laptop only)',
  },
  {
    id: '913', date: '2026-11-25', title: 'Old cards keep their board and leans',
    text: 'The analyzer saves the Best Picks board and the leans once a day, and only kept the newest 60 board saves and 80 lean saves. With five or six saves per card week, the board only went back about 11 cards (to mid-September), and anything that grades the board (Grading, Calibration, the board calibration strip) only saw those. The newest saves are still kept as before, and now every older card also keeps its closing save, the one that stood at the first bell. Board grades now build up over the season instead of rolling off after about 11 weeks. Cards already dropped before this update can\'t come back.',
    where: 'Archive \u203a Grading / Calibration',
  },
  {
    id: '912', date: '2026-11-25', title: 'Extension popup: Open page buttons and the auto-fetch schedule',
    text: 'Each book with no lines yet now has an Open page button. It opens that book\'s UFC page in a new tab, and the lines are captured as the page loads. The capture panel now says when lines fetch on their own: "Auto-fetch every 4 hours, next at 8:35 PM" in fight week, "Auto-fetch turns on a week out, from Sat Nov 28" before that, and "Auto-fetch is running now" while one runs. The card line also shows how many fights the card has, and the popup fits without scrolling until you open a book.',
    where: 'Chrome toolbar \u203a UFC Lines popup',
  },
  {
    id: '911', date: '2026-11-25', title: 'Extension popup: the analyzer look, with lit book plates',
    text: 'The toolbar popup now uses the analyzer\'s colours and type: the gold UFC LINES title, navy panels, and the same book colours and short codes as the board (P6, UD, BTR, PP, DK). The five plates at the top light up in each book\'s colour once it has lines. Above them is the card the analyzer is set to, with a chip like "In 4 days", "Tonight" or "Last card", and a pill that says when the laptop last synced the phone site (it turns red if the last push failed). Each book shows its fighter count and a chip per stat with how many lines it has, and opening a book shows its first six fighters with a column per stat.',
    where: 'Chrome toolbar \u203a UFC Lines popup',
  },
  {
    id: '910', date: '2026-11-25', title: 'Extension popup: wider, with book tiles',
    text: 'The toolbar popup (UFC LINES) could open very narrow, so book names wrapped and ran into "No lines yet". It now has a fixed width of 400px. Each book is a small tile with its colour on the edge and a status chip on the right: a dashed "No lines yet" until it captures, then a coloured chip like "22 fighters \u00b7 4m ago". The two buttons fit on one line each.',
    where: 'Chrome toolbar \u203a UFC Lines popup',
  },
  {
    id: '909', date: '2026-11-25', title: 'Phone Picks and Parlay between cards match the Board',
    text: 'Between cards, the Board showed a full plate with a sweeping radar and two buttons, but Picks and Parlay only had a small still radar and nothing to tap. They now match the Board: the same moving radar, plus Last card recap and Calibration buttons so you can jump straight to them.',
    where: 'Picks / Parlay (between cards)',
  },
  {
    id: '908', date: '2026-11-25', title: 'Phone board: verdict chips line up across a fight',
    text: 'When one fighter in a pair had an archive HIT RATE table and the other didn\'t, the second fighter\'s verdict chips (like "SS 1\u25bc \u00b7 NO HISTORY") dropped to the bottom of the card under an empty gap, right on top of DETAILS. Both fighters\' chips now sit just under their lines at the same height, and only DETAILS stays at the bottom.',
    where: 'Board \u203a fighter cards',
  },
  {
    id: '907', date: '2026-11-25', title: 'Phone post-card digest: CLOSE tile as a slim strip',
    text: 'The CLOSE tile at the bottom of the digest head (legs that were decided by the hook) used to take a full-width row as tall as the money tile, and most of it was empty. It is now a slim strip with the count and label on the left and the missed and hit split as two chips on the right.',
    where: 'Archive / My Bets \u203a Post-card digest',
  },
  {
    id: '906', date: '2026-11-25', title: 'Phone post-card digest: money by book as chips',
    text: 'In THE READ \u203a CONTEXT, money by book used to be one sentence running over four lines, with the book names and dots blurring together. It is now a small label followed by a chip for each book: a green edge means the book was up on the card, a red edge means it was down.',
    where: 'Archive / My Bets \u203a Post-card digest \u203a The read \u203a Context',
  },
  {
    id: '905', date: '2026-11-25', title: 'Phone post-card digest: column tally as stat chips',
    text: 'Under the MISSED and HIT columns, the tally for each stat ran as one long line of text spread over three lines. It is now a set of small stat chips, each showing the stat in its colour, the count, and the season record underneath. The MARGIN, A\u2013Z, STAT, FIGHT and CLV sort buttons are also taller, so they are easier to tap.',
    where: 'Archive / My Bets \u203a Post-card digest \u203a Legs, one by one',
  },
  {
    id: '904', date: '2026-11-25', title: 'Phone post-card digest: LAST CARD panel',
    text: 'The LAST CARD strip above "Legs, one by one" ran its label, card name, killer note and numbers together as loose wrapped text. It is now a small panel: the card name, the killer note, then four tiles (killed and wasted, legs, slips, money). In the leg rows, "\u21c4 both" is a proper chip instead of a bare floating arrow, and the "1 sole" token is easier to read.',
    where: 'Archive / My Bets \u203a Post-card digest',
  },
  {
    id: '903', date: '2026-11-25', title: 'Phone post-card digest: KILLERS rows line up',
    text: 'Each KILLERS row used to wrap wherever its text ran out, so the stake sat beside "1 sole" on one row and dropped to a second line on the next. Every row now has the same layout: the fighter, leg and count on top with the sole chip at the right, and the stake and would-have-won amount underneath in small type.',
    where: 'Archive / My Bets \u203a Post-card digest \u203a Killers',
  },
  {
    id: '902', date: '2026-11-25', title: 'Phone post-card digest: open SLIPS read at a glance',
    text: 'Opened, the digest\'s SLIPS, KILLERS and FACETS heads put "close" on a second line under the summary. They now stay one row with a small close chip. Each slip row\'s edge now shows how it ended (green cashed, gold one away, red bust), and on a one-away slip the busted leg sits on the left with the payout on the right.',
    where: 'Archive / My Bets \u203a Post-card digest \u203a Slips',
  },
  {
    id: '901', date: '2026-11-25', title: 'Phone post-card digest: THE READ lines tidy',
    text: 'In THE READ (HURT, WORKED, CONTEXT) the count beside each heading was set in the display face, so HURT\'s 7 looked like a bracket, and the \u25b2 won / \u25bc missed badges dropped onto their own line with a stray indent. On the phone the count is now a small numbered chip and each badge sits at the right end of its line.',
    where: 'Archive / My Bets \u203a Post-card digest \u203a The read',
  },
  {
    id: '900', date: '2026-11-25', title: 'Phone post-card digest: the card rail as tiles',
    text: 'The digest\'s row of settled cards held one long pill per card (name, record, slips, money and date on one line), wider than the screen, so you saw a cut-off sliver on the left and one card running off the right. On the phone each card is now a small tile: the event on top, the record and slips under it, then money and date. Two and a bit show at once, they snap as you swipe, the open card glows gold, and wins and losses get a green or red edge.',
    where: 'Archive \u203a Post-card digest',
  },
  {
    id: '899', date: '2026-11-25', title: 'Phone post-card digest: folded sections match',
    text: 'Folded, the digest\'s KILLERS, SLIPS and FACETS each looked different on the phone: two sat in a box with a second panel inside, SLIPS pushed its "open" onto a line of its own under an empty band, and FACETS was a bare bar. All three are now the same slim strip with a gold edge, the title, the one-line summary and an "open \u25b8" chip on the right. Opened sections look as before.',
    where: 'Archive \u203a Post-card digest',
  },
  {
    id: '898', date: '2026-11-25', title: 'Phone Archive cards: one-line titles, full summaries',
    text: 'On the phone most closed Archive cards (BASE RATE BENCHMARK, MATCHUP READS SCORECARD, \u2026) broke their titles over two lines, and the summary pill under each was cut off after one line (MODEL 59% \u00b7 ALWAYS-UN\u2026). Titles now fit on one line, the summary shows over up to two lines, and the group tag is smaller so the summary gets the room. The cards close up too.',
    where: 'Archive',
  },
  {
    id: '897', date: '2026-11-25', title: 'Phone post-card digest: each leg on two tidy lines',
    text: 'In the digest\'s LEGS, ONE BY ONE, each leg\'s pieces wrapped wherever they fell over two or three ragged lines: the book chip floated mid-row, the timing chip stretched across half the row, and killed or money tokens dropped below. On the phone each leg now reads as the name with its bet on the right, then one row of even chips (actual, book, clv, money, killed) with the timing chip at the end.',
    where: 'Archive \u203a Post-card digest \u203a Legs, one by one',
  },
  {
    id: '896', date: '2026-11-25', title: 'Phone post-card digest: tidy head and one tool row',
    text: 'On the phone the POST-CARD DIGEST title broke over two lines beside a wrapped event name, and its tool buttons left \u21ba and \u2713 read stranded on a second row. Now NEW and the title sit on one line, the event and date on the next, and every tool shares one even row with \u2713 read set apart in gold. The WITH / AGAINST tile also loses its stray dot.',
    where: 'Archive \u203a Post-card digest',
  },
  {
    id: '895', date: '2026-11-25', title: 'Phone Recalibration: each stat\'s ranges as even tiles',
    text: 'Under the Recalibration Engine table, FP, SS, TD and FT listed their confidence ranges as a ragged wrap of pills (50\u201354%: 56% (+4) \u2026). On the phone each stat is now a labelled row of even tiles, four across: the range on top, the recalibrated rate big, the shift under it, with a thin edge in the shift\'s colour.',
    where: '\u{1F4C8} Data \u203a Calibration \u203a Recalibration Engine',
  },
  {
    id: '894', date: '2026-11-24', title: 'Phone Calibration Trend: a line you can read',
    text: 'On the phone the Calibration Trend line was a thin flat strip with tiny numbers, because the desktop drawing was squeezed into the screen and drawn on a 0 to 100 scale. The phone now gets its own taller drawing: the scale fits the scores (labelled on the left), each score is readable, the latest card glows, and the first and latest cards are named under the line. Desktop is unchanged.',
    where: '\u{1F4C8} Data \u203a Calibration \u203a Calibration Trend',
  },
  {
    id: '893', date: '2026-11-24', title: 'Breakdowns: waiting FightingStats reports as one chip per fight',
    text: 'In \u{1F399} Breakdowns, the note about new FightingStats reports listed every file name in one long monospace run (UFC FN Allen vs Duncan \u2026 FightingStats Report \u00b7 UFC FN \u2026). It now names the event once and shows the first six fights as chips, then +N more.',
    where: '\u22ef More \u203a Breakdowns',
  },
  {
    id: '892', date: '2026-11-24', title: 'Phone Calibration Curve: numbers no longer run together',
    text: 'On the phone, the hit-rate numbers under the Calibration Curve bars read as one string (58%57%66%69%\u2026) and the range labels touched. Smaller numbers and labels leave a clear gap under each bar.',
    where: 'Phone \u203a Data \u203a Calibration \u203a Calibration Curve',
  },
  {
    id: '891', date: '2026-11-24', title: 'Phone fighter details: Matchup Models & Career fits its column',
    text: 'On the phone, in a fighter\u2019s DETAILS, the \u{1F9E0} MATCHUP MODELS & CAREER heading sits on two lines instead of three with an empty ruler, and the closed panels under it (SS and CTRL Matchup Analyzer, UFCStats Career Data, Lean Analysis) set their titles on two lines inside the panel instead of three running over its top edge.',
    where: 'Phone \u203a Board \u203a a fighter\u2019s DETAILS',
  },
  {
    id: '890', date: '2026-11-24', title: 'Phone fighter details: lean notes in two readable lines',
    text: 'On the phone, the notes under each line in a fighter\u2019s DETAILS (No significant strikes read \u2026, More-only \u2026) were tiny italic paragraphs that made the column very long. Each now shows two lines at a readable size, and a tap on it opens the rest. The leans part of the panel is about 300px shorter per fighter.',
    where: 'Phone \u203a Board \u203a a fighter\u2019s DETAILS',
  },
  {
    id: '889', date: '2026-11-24', title: 'Phone: top-bar notices stay off the title; hit rates always show their number',
    text: 'On the phone, a long notice in the top bar (Reopened on the Board, New data synced, Couldn\u2019t load data) gets its own row under UFC ANALYZER instead of being drawn over it. Closing or switching away from the site no longer counts as a crash, so Reopened on the Board only shows after a real one. On the Fight Board cards, each HIT RATE tile keeps its number on the right with shorter labels (FP PP, R1 SS, BODY, LEG instead of Fantasy_\u2026), and the verdict chip and NO HISTORY share one row.',
    where: 'Phone \u203a top bar, Board fighter cards',
  },
  {
    id: '888', date: '2026-11-24', title: 'Phone between cards: a radar plate instead of a blank board',
    text: 'On the phone, when no fighters are loaded for the next card, the Board shows a radar plate under All / Over / Under: it says the next card\u2019s lines haven\u2019t posted yet, that the board fills in within about 15 minutes of the laptop fetching them, and has buttons to the last card\u2019s recap (My Bets) and Calibration. Before, the Board was blank. Picks and Parlay say BETWEEN CARDS in the same style instead of one grey line.',
    where: 'Phone \u203a Board, Picks, Parlay (between cards)',
  },
  {
    id: '887', date: '2026-11-24', title: 'Phone Calibration section titles on one line',
    text: 'On the phone, the section cards in Data \u203a Calibration (Overconfidence Diagnosis, Platform Line Bias Tracker and the rest) fit their titles on one line instead of breaking over two, so the closed cards are shorter and more of the list fits on the screen.',
    where: 'Phone \u203a Data \u203a Calibration',
  },
  {
    id: '886', date: '2026-11-24', title: 'Phone Locks: who-agreed row uses the full width',
    text: 'On the phone, each lock in Picks \u203a LOCKS runs its receipt line (the rule record and who agreed, \u2713 Santos \u2717 Cerminara \u2026) under the rank as well, so the names fit on one line instead of the last one dropping onto its own. The event label above the locks also shows more of the card name.',
    where: 'Phone \u203a Picks \u203a Locks',
  },
  {
    id: '885', date: '2026-11-24', title: 'Phone Picks command card, one row shorter',
    text: 'On the phone, the command card above Best Picks drops a row: \u{1F3EA} BY BOOK now sits on the top row beside FOCUS and COMPACT instead of on a row of its own. The SHOW chips fade at the right edge, so you can tell CLEAN, FLAGGED and MY SPOTS are a swipe away.',
    where: 'Phone \u203a Picks',
  },
  {
    id: '884', date: '2026-11-24', title: 'Phone Best Picks rows: name gets the full width',
    text: 'On the phone, each Best Picks row lets the name run to the right edge, so \u2605 TOP PICK sits beside the name instead of on a line of its own. The + and \u29C9 buttons move into the empty space beside the line, and the confidence bar runs under the line at full width. Compact view is unchanged.',
    where: 'Phone \u203a Picks',
  },
  {
    id: '883', date: '2026-11-24', title: 'Phone Best Picks readouts as one chip row',
    text: 'On the phone, the readouts under Best Overs and Best Unders (tier count, average, line moves, average gap, +EV / \u2212EV) used to sit against the right edge and break over two ragged lines. They now start at the left as a row of matching chips. The 100% AGREED record also fits on one line, so its last number no longer drops onto a line of its own.',
    where: 'Phone \u203a Picks',
  },
  {
    id: '882', date: '2026-11-24', title: 'Phone Awaiting Settlement banner, tidier',
    text: 'On the phone, the Awaiting Settlement banner in My Bets puts its title, Dismiss and Settle now on one row, and the props-waiting line runs the full width under them instead of wrapping in a narrow column. In Bet Check, the last stat tile (Close) fills its row instead of sitting in half of it.',
    where: 'Phone \u203a My Bets',
  },
  {
    id: '881', date: '2026-11-24', title: 'Phone windows open as sheets',
    text: 'On the phone, Add bet, Card week, Breakdowns, Backups, Name fixes, the Betr reader, Rule tester, Dossier and Brain now open as sheets from under the status bar to the bottom edge, like What\u2019s New. The title and Close share the top row and stay put while you scroll, the board no longer shows through at the top, and Save bet / All done stay in reach at the bottom.',
    where: 'Phone \u203a Add bet, Card week, Breakdowns, Backups, Name fixes, Betr reader, Rule tester, Dossier, Brain',
  },
  {
    id: '880', date: '2026-11-24', title: 'Phone What\u2019s New as a sheet; Calibration chip readable',
    text: 'On the phone, this What\u2019s New window now opens as a sheet that runs to the bottom edge. Each entry\u2019s number sits on a small line above its title, so the text uses the full width instead of a narrow strip, and Got it / See all sit in a strip at the bottom. In Data \u203a Calibration, the lit jump chip at the top (Curve) read as an empty box. It shows gold with its label again.',
    where: 'Phone \u203a What\u2019s New, Data \u203a Calibration',
  },
  {
    id: '879', date: '2026-11-24', title: 'Phone Parlay Lab title block, shorter',
    text: 'On the phone, the Parlay Lab title block is shorter. The title shares its row with the legs-selected count, and the slip readout sits beside the subtitle instead of on a row of its own, so the ranked legs start about 30px higher.',
    where: 'Phone \u203a Parlay',
  },
  {
    id: '878', date: '2026-11-24', title: 'Phone fighter cards: full names, hit-rate tiles',
    text: 'On the phone board, long surnames no longer get cut off (\u201cPROCHAZ\u2026\u201d now reads PROCHAZKA). The flag badge is a little smaller and the name sizes itself to the card. The archive hit-rate line under each fighter (FT 0% \u00b7 SS 33% \u00b7 \u2026) is now a HIT RATE grid of small tiles, two to a row and coloured the same way, instead of a ragged wrapped sentence.',
    where: 'Phone \u203a Board \u203a fighter cards',
  },
  {
    id: '877', date: '2026-11-24', title: 'Live is a full phone screen',
    text: 'On the phone, the Live tab (\ud83d\udcfa Fight night) used to open as a floating window over a dimmed page, with the tab bar hidden. Now it fills the screen down to the tab bar, and Live lights up while it\u2019s open. Tap another tab to leave it. The title and Close share one row, the night scrolls in one piece, and Refresh / Grade now sit beside the status line in a slim strip at the bottom.',
    where: 'Phone \u203a Live',
  },
  {
    id: '876', date: '2026-11-24', title: 'Phone top bar as one deck',
    text: 'On the phone, the bars above the fights (name, due light, recap chip, More, book pills, search, sort, status chips, All/Over/Under) now share one look: the same cut-corner shape and one height per row, with no box inside a box. \u201c1 DUE\u201d stays on one line, the sync time shows in full next to the name instead of being cut off, and the book pills and status chips fade at the edge where they scroll.',
    where: 'Phone \u203a top of every tab',
  },
  {
    id: '875', date: '2026-11-24', title: 'Tape index opens on the phone again',
    text: 'On the phone, \ud83c\udf9e Tape index crashed the page ("A problem repeatedly occurred") because it drew every fighter\u2019s full table at once. Now it opens on a list of the card\u2019s bouts; tap a fighter to open their tape, and pick All fighters in the Fighter box to go back to the list. The laptop still shows every table.',
    where: 'Phone \u203a \u22ef More \u203a \ud83c\udf9e Tape index',
    open: '#tapeIndexBtn',
  },
  {
    id: '874b', date: '2026-11-23', title: 'Phone More menu closes again',
    text: 'After 874 the phone\u2019s \u22ef More menu stayed open all the time and \u22ef could not close it. Now \u22ef opens and closes it again, and tapping outside closes it.',
    where: 'Phone \u203a \u22ef More',
  },
  {
    id: '874', date: '2026-11-23', title: 'Phone More menu as tiles',
    text: 'On the phone, the \u22ef More menu now spans the screen as two columns of tiles in the same four groups (Card day, Study, Upkeep, Backups), so the whole menu fits without scrolling under the tab bar. The Card day tiles (Add bet, Fight night, Card week, Breakdowns) are taller and gold, the rest sit quieter in blue, and the \ud83d\udce5 reports count is a pill in the Breakdowns tile\u2019s corner instead of wrapping onto two lines. Looks only: same buttons, same order, nothing on the laptop changed.',
    where: 'Phone \u203a \u22ef More',
    open: '#headerOverflowBtn',
  },
  {
    id: '873', date: '2026-11-23', title: 'Older cards re-graded from their fight pages',
    text: 'Once, after this update, your laptop settles every card that has rows with a book line (April on) again from its UFCStats fight pages. Older settle code missed reversals and, before September 6, mixed up some decisions and finishes (Woodson\u2019s split decision on Aug 29 was scored as a finish, Rebecki\u2019s round-1 KO on Aug 1 as a decision). It takes a few minutes; the line under \u27f3 Repair says how many rows it corrected. Also: the sticky HIT / MISSED bar in the Post-Card Digest no longer lets the rows show through it when you scroll.',
    where: 'Data \u203a Archive',
  },
  {
    id: '866', date: '2026-11-23', title: 'Repair from Cache from the phone',
    text: 'Archive on the phone now has \u27f3 Repair on laptop. It asks your laptop to run Repair from Cache (it reads the laptop\u2019s UFCStats copies), the same way \u26a1 Generate on laptop works: Chrome must be open on the laptop, it starts on the next sync (about 2 minutes), and a line under the button says how the last run went once the result syncs back.',
    where: 'Phone: Data \u203a Archive',
  },
  {
    id: '871', date: '2026-11-23', title: 'Challenger: goes-the-distance model on Underdog full-distance lines',
    text: 'A new tracking-only Challenger, \u201cGoes-the-distance model\u201d. On Underdog\u2019s full-distance fight-time lines (14.99 in a 3-round fight, 24.99 in a 5-rounder) a model built on the round-by-round data reads both fighters and calls the distance (over) when it gives it 60%+, the finish (under) below that. On 105 such fights since April, with a copy that hadn\u2019t seen them, it was right 67 times against 58 for always picking the distance. It never moves a lean; its record builds card by card.',
    where: 'Archive > Challengers',
  },
  {
    id: '870', date: '2026-11-23', title: 'Challenger: control model sure under on PrizePicks',
    text: 'A new tracking-only Challenger, \u201cControl model sure under (PrizePicks)\u201d. When the control model gives a fighter\u2019s PrizePicks control line under a 25% chance to go over, it calls the under (PrizePicks is the only book that takes a control under). Those lines went under about 8 times in 10 on history and 34 of 45 on the 29 replay cards. It never moves a lean; it earns its own record card by card.',
    where: 'Archive > Challengers',
  },
  {
    id: '869', date: '2026-11-23', title: 'Second Opinion grades the strike model\u2019s SS unders',
    text: 'The Second Opinion panel has a fourth card, v97 Full-fight strikes. It grades the SS unders the strike model adds where the SS lean said nothing (ADDED: hit rate and a dot strip per card), so you can see card by card whether the 28 of 35 from the replay holds on real lines. Its note says holding up, slipping or not holding once 8 have settled. The top line and the panel\u2019s summary add the same record. It starts with the next card. Display only.',
    where: 'Archive > Second Opinion',
  },
  {
    id: '868', date: '2026-11-23', title: 'SS strike model calls the sure unders (model v97)',
    text: 'A new strike model reads every full-fight SS line from the same round-by-round, takedown-attempt and control data as the round 1, takedown and control checks. On its own it\u2019s a weak guide, but where it gives the over under 42% it is sharp, so it only does one thing: when the SS lean says nothing (NO LEAN) and the model is that sure, the lean becomes an SS UNDER with a \u201cStrike model\u201d reason. It never removes or flips a lean. Replayed on 30 cards with a copy that hadn\u2019t seen them: SS leans 101/169 \u2192 129/204, and the unders it added hit 28 of 35 (14 cards better, 1 worse). Also new: a tracking-only Challenger, \u201cBreakdowns against a weak FT lean\u201d, which takes the breakdowns\u2019 side when 2+ of them read the fight\u2019s length against an FT lean under 60 confidence. It never moves a lean. Run Generate Predictions to see the new SS leans.',
    where: 'Fight card > SS lean; Archive > Challengers',
  },
  {
    id: '867', date: '2026-11-21', title: 'Reason Scorecard and SS Stack Scorecard as readouts',
    text: 'On a wide window the Reason Scorecard explainer reads as one column beside its tiles, with a strip under them that splits every tracked reason by verdict: add an edge, wrong way, no extra edge, still collecting. Each reason\u2019s \u201cits way\u201d rate sits on a bar with a white tick at the side alone (green when it beats it, red when it trails), the points gap is a chip, and the folded lists open from full-width bars. The SS Stack Scorecard puts its six tiles across the panel with a white tick at what the replay promised, groups the stacks under their card with that card\u2019s tally, and shows each leg as a gauge with its line at the middle tick (a fill past it went over), plus DK\u2019s distance price on a bar with a gold tick at 60%. The phone keeps its layout. Looks only.',
    where: 'Archive > Reason Scorecard / SS Stack Scorecard (laptop)',
  },
  {
    id: '866', date: '2026-11-21', title: 'Non-significant strikes count the control he is under',
    text: 'Underdog, Pick6 and Betr pay 0.2 for every strike, significant or not. The predictor used to guess his non-significant strikes from his SS and his own control only, so a fighter pinned on the fence or held down who keeps digging short shots (Horiguchi: 17 SS but 158 total strikes while Almabayev held him 9:43) got almost nothing for it. Now the estimate comes from about 17,600 UFC fighter-fights: his SS, his control, the control his opponent should have on him, the minutes and his takedowns. On top of that, how far his own record runs above that, and how much this opponent gives up (Almabayev\u2019s opponents land 63% more than usual). It feeds the endings table, the most likely win and loss, the UD\u00b7P6 cards, the STR box in WHAT IF (its hint shows both factors) and the Scenario dial\u2019s FP legs. On 772 past UD/Pick6/Betr FP lines: right side 53.0% \u2192 54.1%, Brier .2563 \u2192 .2554, better in both halves of the season. Nights like Horiguchi\u2019s 141 still can\u2019t be called ahead from records: his decision win now shows about 43 non-sig strikes instead of 24. The board\u2019s leans don\u2019t change; FP TARGETS and the fantasy predictor\u2019s Challenger read the new numbers.',
    where: 'Fight card > a fighter > \ud83e\uddee Fantasy line predictor (WHAT IF) and \ud83c\udfb2 Scenario dial',
  },
  {
    id: '865', date: '2026-11-21', title: 'FP allowed counts reversals, fighter histories refresh after the card',
    text: 'FP ALLOWED BY in Stat Head-to-Head (and the opponent rows the archive writes) left out the other fighter\u2019s reversals, 5 points each: Horiguchi showed 71.5 against Almabayev when he scored 76.47. Reversals now count, and fighters saved before this fix load again once. A fight that just ended could also be missing from one fighter\u2019s FP HISTORY while his opponent\u2019s showed it, because a tab opened before the card kept old copies until 6 PM or later. Now a fighter loads again as soon as the card\u2019s Fight night recap is saved (every fight has a result), and the check renews every minute.',
    where: 'Open fight > FP > Stat Head-to-Head',
  },
  {
    id: '864', date: '2026-11-21', title: 'Card week opens the night of the card',
    text: 'Card week used to wait until midnight after a card before it would wrap it up. Now it counts the card as finished as soon as every fight has a result (the moment Fight night shows its NIGHT RECAP), so you can back up, settle, learn and clear the lines right after the main event. Autopilot still runs by itself the morning after.',
    where: '\u22ef More > \ud83d\uddd3 Card week',
  },
  {
    id: '863', date: '2026-11-21', title: 'Promotion Board and Rule Miner as readouts',
    text: 'On a wide window the Promotion Board explainer reads as one column beside four tiles: what is in the model, what is ready, what is on pace (hitting 58%+ but short of 40 calls) and what is below the bar. Each record sits on a full-width bar with a white tick at 50% and a gold tick at the 58% promotion line, and a source short of its 40 calls shows a chip that fills toward them. Rule Miner records get full-width bars too, the held-out bar has a white tick at the side alone, and a new EDGE chip says by how many points the rule beat it.',
    where: 'Archive > Promotion Board / Rule Miner (laptop)',
  },
  {
    id: '862', date: '2026-11-21', title: 'Round spreads grade on finishes again, CTRL box takes m:ss',
    text: 'ufc.com changed how it names its scorecard images on 11-21 (winner-def-loser instead of red-vs-blue), so a fight that ended in a finish couldn\u2019t tell which corner was which and a round spread on an earlier round sat on GRADE. The laptop now reads the corners from the card\u2019s ufc.com event page and grades it a few minutes after the scorecard goes up, as before. Fight photos ufc.com posts before a scorecard are skipped. In the fantasy predictor\u2019s WHAT IF row the CTRL box now reads minutes:seconds (0:49, 2:15); a plain number still means minutes, and the box shows the seconds it read (= 49s) so .49 can\u2019t pass for 0:49.',
    where: 'My Bets (round spread legs) \u00b7 fighter panel > \ud83e\uddee FANTASY LINE PREDICTOR > WHAT IF',
  },
  {
    id: '861', date: '2026-11-21', title: 'Round spreads take a minus on the phone',
    text: 'In Add bet, a RND SPREAD line box opened the iPhone number pad, which has no minus or plus key, so -1.5 couldn\u2019t be typed. It now opens the regular keyboard, and a \u00b1 button beside it flips the sign: type 1.5, tap \u00b1 for -1.5, tap again for +1.5.',
    where: '\uff0b Add bet > Fight result > RND SPREAD',
  },
  {
    id: '860', date: '2026-11-21', title: 'Every KO and submission round combo in Add bet',
    text: 'KO + RND and SUB + RND gain the two FanDuel round combos that were missing, R2,3,4 and R3,4,5, at the foot of the round list. Everything that was there stays as it was. A leg wins when the fighter wins by that method in any round on the list, and grades on settle like the rest.',
    where: '\uff0b Add bet > Fight result > KO + RND / SUB + RND',
  },
  {
    id: '859', date: '2026-11-21', title: 'Standings for the Rule Scoreboard and Challengers',
    text: 'On a wide window the Rule Scoreboard and Challengers now open with a STANDINGS panel: every rule or Challenger on one row, grouped by where it stands (losing, too close, early, waiting and so on), with its hit rate on a small gauge (white tick at 50%, gold tick at what it promised or was built on) and its record. Click a row to jump to its card, which lights up when it lands. Card titles that were cut off now show in full.',
    where: 'Archive > Rule Scoreboard / Challengers (laptop)',
  },
  {
    id: '858', date: '2026-11-21', title: 'Matchup Reads and Second Opinion cards read in full',
    text: 'On a wide window the Matchup Reads Scorecard and Second Opinion cards no longer cut their titles off: the tag and status sit on one line and the whole read is spelled out under them. Each record sits on its label line with the note under it at full card width, a read with no graded legs says NO GRADES YET instead of a dash, and the cards line up with their strips at the foot. The totals are now two tiles, and Matchup Reads shows a meter for how many of the 12 settled disagreements with the board its verdict has so far.',
    where: 'Archive > Matchup Reads Scorecard / Second Opinion (laptop)',
  },
  {
    id: '857b', date: '2026-11-21', title: 'Scenario Dial fits the phone again',
    text: 'On the phone in portrait, an open fight\u2019s Scenario Dial was cut off at the first fighter\u2019s column: the ending chips, round bars, R1 table and Fight Theater stopped halfway. The dial now shows whole across both columns again.',
    where: 'Phone > Board > open a fight > Scenario Dial',
  },
  {
    id: '857', date: '2026-11-21', title: 'Base Rate Benchmark and Lean Stability as readouts',
    text: 'Base Rate Benchmark: the six tiles now sit as the two tests they answer, SIDE (the model against taking the under on the same legs) and PICK (its unders against every posted line). On a wide window the stat table fills the width with a SIDE TEST and PICK TEST band over its columns, each hit rate is a big coloured number over a bar with a tick at 50%, and the edges are chips that glow when AHEAD or BEHIND. Each card row shows its side and pick edge as bars either side of zero. Lean Stability gets the same look as Model Versions: stat plates, big rates, full-width bars.',
    where: 'Archive > Base Rate Benchmark / Lean Stability (laptop)',
  },
  {
    id: '856', date: '2026-11-21', title: 'Model Versions as a leaderboard',
    text: 'The Model Versions table now fills the width. Each version sits on a plate with a pip per card it ran, the board, overs and unders hit rates are big coloured numbers over a full-width bar with a tick at 50%, and the head-to-head column is a chip: = means the same sides as the version before, \u25b2 it won the legs where they split, \u25bc it lost them. A strip above the table shows each version\u2019s board hit rate from oldest to newest, with the best (12+ legs) and the latest called out, and the model running now gets a NOW row and an empty column until its first card is graded.',
    where: 'Archive > Model Versions (laptop)',
  },
  {
    id: '855', date: '2026-11-21', title: 'Prop Archive Grading as readouts',
    text: 'The lean engine\u2019s A\u2013D curve and the Best Picks board\u2019s now sit side by side as two cards, so you can read one against the other: each grade on a plate, its hit rate as a big number, then the bar, the record and the edge. Platform x Stat Hit Rates is a grid of tiles in the same ranked order, each with the book and stat, the hit rate as a big number, the sample size, the edge and a bar. Looks only.',
    where: 'Archive > Prop Archive Grading (laptop)',
  },
  {
    id: '854', date: '2026-11-21', title: 'Per-Event Results and Platform Bias as readouts',
    text: 'Per-Event Results: each card leads with its overs share on a plate, its numbers (overs, line moves, AI\u00d7CLV, biggest move) sit in labelled tiles, and the AI lean rate has its own readout on the right with the meter under it. Platform Bias: the five books are stat tiles (the share of lines that went over, the record and the average edge), and the table lines up under its header with the edge as a number beside its bar, the over % beside its bar, and the number of records in its own column. Looks only.',
    where: 'Archive > Per-Event Results / Platform Bias (laptop)',
  },
  {
    id: '853', date: '2026-11-21', title: 'Hit Rate boards as leaderboards; accuracy tiles fill the width',
    text: 'The Fantasy, SS and TD Hit Rate lists had picked up the Best Picks row look, so the floor % was clipped inside a small medal, the top row wore a crown and the event count sat in a lit tile. Each row now reads as a leaderboard line: the floor % on a plate marked FLOOR, the name, then a bar from the floor (solid) up to what was observed (faded, with a white tick), the stat and the number of events. A long faded stretch means a short sample. AI Pick Accuracy and Board CLV tiles fill the width with the hit rate or the average CLV as a big number, the record in the corner and the over/under or beat/other splits as small tiles. Looks only.',
    where: 'Archive > Hit Rate / AI Pick Accuracy / Board CLV (laptop)',
  },
  {
    id: '852', date: '2026-11-21', title: '\u2715 removes a placed leg',
    text: 'Every leg in My Placed Ledger has a small \u2715 beside its name. Tap it, confirm, and the leg is gone: from the ledger, My Bets, your record and the money totals. Use it for a bet you cashed out or recorded by mistake (zeroing the stake left the leg showing). Works on the phone too; the laptop picks the removal up from the outbox.',
    where: 'My Bets > My Placed Ledger',
  },
  {
    id: '851', date: '2026-11-21', title: 'Predictor vs Posted Lines, as a readout',
    text: 'The three stat cards (SS, TD, FP) now lead with the line error as a big number, with the bias as a chip beside it (red when the model lines above the books, green below), the sample size in the corner and the bar against the result scatter underneath. The per-book table fills the width: each book\u2019s SS, TD and FP sit in their own tiles with a big error number and the bias next to it, and the book the model matches closest on a stat is lit green with \u2726. Looks only.',
    where: 'Archive > Predictor vs Posted Lines (laptop)',
  },
  {
    id: '850', date: '2026-11-20', title: 'Engine Backtest fixed; Engine vs DraftKings as a table',
    text: 'Engine Backtest was broken: the Backups list shared its row style, which squeezed the calibrated reads column to one word per line. It has its own layout again, now as a readout: each stat in gold, raw skill, edge and reads hit as big numbers, the details as quiet lines under them, a green edge on TRUSTED stats and the raw numbers in a dashed row below. Engine vs DraftKings lines up as a table with a header: the DK line on a plate, price, fair chance, a bar with DK\u2019s fair chance of the over (white tick) against the engine\u2019s (dot) and the gap filled in the better side\u2019s colour, then the engine\u2019s chance, the side and gap, and EV. Lines worth a look glow green. Looks only.',
    where: 'Archive > Engine Backtest / Engine vs DraftKings (laptop)',
  },
  {
    id: '849', date: '2026-11-20', title: 'Best Picks explainers fold away; Trust Check as tiles',
    text: 'The long how-it-works paragraphs under Locks, Trust Slips and 100% Agreed now fold into a small HOW THIS WORKS button. Tap it to open the explainer, set in the easy-reading face in two columns. Trust Check shows each TRUST band as its own tile: the band, its hit rate as a big number (green when it is on track with the test, red when it needs retraining, grey while it has too few legs), then the record and what the test promised, with the card bars to the side. Looks only.',
    where: 'AI Best Picks > Locks / Trust Slips / 100% Agreed / Trust Check',
  },
  {
    id: '848', date: '2026-11-20', title: 'Best Picks rows, sharper',
    text: 'Each pick in Best Overs and Best Unders now reads as one plate. The play (side, stat and line) is a lit tile in its side\u2019s colour with a big number. WIN and EV are bright numbers with quiet labels. Every tag on the row shares one height and face, each in its own colour. The reason line uses the body face with its key number lit, and the model checks (MODEL, OPPONENT, DURATION and so on) join into one green and red verdict bar. Looks only; COMPACT rows keep their own layout. Also fixed: the \u21bb mark beside EV showed raw code in its tooltip instead of the points it moved.',
    where: 'AI Best Picks > Best Overs / Best Unders (laptop)',
  },
  {
    id: '847', date: '2026-11-20', title: 'A sharper read row under each fighter',
    text: 'The tags under a fighter (breakdowns, scout, tape, brain, SOS) now share one height and face, each in its own colour, with dossier, the play and what you hold at the end of the row; the play tag glows in its side\u2019s colour. The opponent line is now a scouting bar: his name on a plate in the card\u2019s colour, then style, average fight time and takedown defence, and an ALLOWS row with what his opponents scored against him (FP when he wins, FP when he loses, strikes a fight, round 1 strikes), each as a small label over a bright number. On the shorter card of a fight the tags sit right under the stat tiles instead of below an empty band. Looks only.',
    where: 'Fight Board, Lean Over and Lean Under (laptop)',
  },
  {
    id: '846', date: '2026-11-19', title: 'Jump to any leg on your phone',
    text: 'My Parlay Ledger shows a book-colored octagon and a button for each leg in slip order. Tap a number to find its fighter by market. Switch between counts and finish margins when a final stat is available.',
    where: 'Phone > Bets > My Parlay Ledger',
  },
  {
    id: '845', date: '2026-11-19', title: 'Clearer fighter details on iPhone',
    text: 'The existing Fight Hub and two-column history panels have sharper cyan and amber accents. Line values get their own badges, and Prep Mode keeps the same matchup list when books have not posted.',
    where: 'Phone > Fight Board > Details',
  },
  {
    id: '844', date: '2026-11-19', title: 'A sharper floating Search on iPhone',
    text: 'Search keeps its gold frame and cyan labels. It adds Clear and Close controls, highlights matching text, and shows when more results are below.',
    where: 'Phone > Data > Search',
  },
  {
    id: '843', date: '2026-11-19', title: 'Data and Tools is easier to reach on iPhone',
    text: 'The Data tab opens a compact tray with tiles for Calibration and Archive, familiar tool shortcuts, and a full-width Search button just above the tab bar.',
    where: 'Phone > Data',
  },
  {
    id: '842', date: '2026-11-19', title: 'A clearer iPhone tab bar',
    text: 'The six phone tabs now use matching line icons, with a gold highlight for the current view. The tabs and their shortcuts stay in the same places.',
    where: 'Phone > Bottom tab bar',
  },
  {
    id: '841', date: '2026-11-19', title: 'Easier taps on the phone Fight Board',
    text: 'Details and More lines are easier to tell apart and have thumb-sized tap areas. The fighter cards and prop chips stay in the same spots.',
    where: 'Phone > Fight Board',
  },
  {
    id: '840', date: '2026-11-18', title: 'A sharper phone matchup card',
    text: 'A shared matchup banner and brighter fighter nameplates make each fight easier to scan. When a fighter has posted lines but no history or projections, the collapsed card folds away the blank stat tiles.',
    where: 'Phone > Fight Board',
  },
  {
    id: '839', date: '2026-11-18', title: 'Phone Fight Board is easier to scan',
    text: 'Prep Mode lists the upcoming matchups before books post. On a crowded card, each fighter shows four line chips first. Tap More lines to see the rest with their book tags and badges.',
    where: 'Phone > Fight Board',
  },
  {
    id: '838', date: '2026-11-18', title: "What's New clears the iPhone notch",
    text: "The What's New notice now sits below the iPhone status bar.",
    where: "More > What's New",
  },
  {
    id: '837', date: '2026-11-18', title: 'A new look for the extension popup',
    text: 'Open Analyzer and Auto-fetch lines are now at the top. The capture display shows how many books have lines and responds when you start a fetch. Expand a book to see its fighter preview with stat labels. Find the capture guide, export, and clear actions under Capture tools & export.',
    where: 'Browser toolbar > UFC Lines',
  },
  {
    id: '836', date: '2026-11-17', title: 'Submission threat: wrestlers take fewer takedowns',
    text: 'Your pick, tested. A wrestler (2+ takedowns per 15 minutes) facing an opponent with 2 or more submission wins went under his takedown line 66% of the time over 671 fights since 2012 (62% for wrestlers in general), and 70% when the opponent is a real submission threat who still goes for them. Those wrestlers tried about 3 takedowns where they usually try 5. On this year\u2019s posted lines it was 65% under (49 fights). Control time did not change, and the submission path did not make fights end early more than the finish rates already say, so those were left out. The \ud83d\udcd3 chip\u2019s Matchup section shows a Sub threat note, and a new Challenger (wrestler vs submission threat \u2192 TD under) keeps its live record, also on the Matchup Reads Scorecard. No lean changes side until it proves itself.',
    where: 'Fight Board \u203a \ud83d\udcd3 chip \u203a Matchup \u00b7 Archive \u203a Challengers',
  },
  {
    id: '835', date: '2026-11-17', title: 'Second Opinion record',
    text: 'The round-by-round models remove round 1 strikes, control and takedown leans they disagree with. A new card in the Archive grades both sides of that live: how the leans they kept did, and how the side they removed would have done. Each new lean read now remembers whether the model agreed, so it fills from Saturday\u2019s card on. No lean changed.',
    where: 'Archive \u203a Scoreboards \u203a Second Opinion',
  },
  {
    id: '834', date: '2026-11-17', title: 'Phone: top bar clear of the notch again',
    text: 'On the phone the top bar (ALL CLEAR, NOT GRADED, \u22ef and the laptop pill) had slid up under the clock and notch, where the iPhone ignores taps. It sits below them again and answers taps. My Bets also stops waiting on grey boxes if the Rule Scoreboard ever fails: only that section drops out.',
    where: 'Phone \u203a top bar \u00b7 Bets',
  },
  {
    id: '834', date: '2026-11-17', title: 'Matchup verdict moves the strikes lean (MODEL v96)',
    text: 'When the board leans a fighter\u2019s strikes UNDER but the matchup reads say over (a step-down spot, an opponent who took 80+ in each of his last two, or one who takes 5.5+ a minute) and no read says under, the lean now goes OVER. On this year\u2019s 29 cards those unders went over in 27 of 35 legs, and the model gate passed 10-0. No-leans and overs are left alone. The reason line says "Matchup verdict", and the rule has its own switch and row on the Rule Scoreboard and Matchup Reads Scorecard. Run Generate Predictions to apply it.',
    where: 'Fight Board \u203a SS leans \u00b7 Archive \u203a Rule Scoreboard',
  },
  {
    id: '833', date: '2026-11-17', title: 'Matchup Reads Scorecard',
    text: 'A new scorecard grades every read from the matchup round after each card settles: the role swing, step up and round 1 role swing rules on their live legs, plus the verdict, step-down and market-long Challengers on every call. Each read shows its record, a dot per card, and how it did on legs where the board leaned the other way. Once 12 such legs settle it tells you whether a read has earned a lean change. Also fixed: the Rule Scoreboard had stopped loading since pass 825 (it now shows again), and round 1 strikes leans now count toward their rule records.',
    where: 'Archive \u203a Scoreboards \u203a Matchup Reads Scorecard',
  },
  {
    id: '832', date: '2026-11-17', title: 'Matchup verdict chip on the Fight Board',
    text: 'The strikes verdict from the fighter card now shows beside the lean on the board and the phone: \u2694 SS 4\u25b2 means four tested reads say over, \u25bc means under. When the verdict and the SS lean point opposite ways the chip gets a gold edge and says vs lean, so a fight like Hooker v Ortega stands out at a glance. Click it for the matchup. It does not move the lean.',
    where: 'Fight Board \u203a lean column \u00b7 phone board',
  },
  {
    id: '831', date: '2026-11-17', title: 'Odds history refreshes every week',
    text: 'The role swing, step up and round 1 role swing reads use each fighter\u2019s closing odds in his last fights. That file stopped at October 31, so the reads went quiet for anyone who fought after it. It now runs through November 14 (815 fighters), and the weekly refit rebuilds it after each card, filling new fights from the moneylines your laptop saves. No lean rule changed.',
    where: 'Fight Board \u203a SS and R1 SS leans \u00b7 Fighter card \u203a Matchup',
  },
  {
    id: '830', date: '2026-11-17', title: 'Matchup verdict: every tested strikes read on a fight, counted',
    text: 'The fighter card\u2019s Matchup section now opens with one verdict line that counts the tested strikes reads on that fight: step-down spot, role swing, opponent taking a lot lately and open target say over; step up and hard target say under. Stacked reads did better than single ones. Since 2012 fighters went over their strike line 50% of the time with no reads, 60% with one over read, 63% with two and 74% with three or more; with one under read they went under 57%, and 64% with two. This year\u2019s posted lines ran the same way. It does not move a lean yet: two new Challengers save each verdict before the card and grade it after.',
    where: 'Fighter card \u203a Matchup \u00b7 Challengers',
  },
  {
    id: '829', date: '2026-11-17', title: 'New Challenger: the book favours a long fight',
    text: 'A tracked rule for your point that the over 2.5 rounds price matters. In a 3-round fight where the Total Rounds market gives over 2.5 a 65% chance or more, a fighter who lands 4 or more strikes a minute against an opponent who takes 4 or more is called over on strikes. There is no history of round prices to test it on (they are saved only since November 6), so it does not move a lean: Challengers grades it card by card. Fight results say it should hit about 61% if the book is right about the length.',
    where: 'Challengers',
  },
  {
    id: '828', date: '2026-11-17', title: 'Decline watch note on the fighter card',
    text: 'A new matchup note for the favourite when his opponent is 35 or older and was knocked out in one of his last two fights. Since 2012 favourites in that spot won by knockout 33% of the time (21% usually) and the fight went the distance 38% (49% usually). It is a note only: tested as a lean it gave no edge, because strikes went over 49% and the books already price the early finish into the fight-time line.',
    where: 'Fighter card \u203a Matchup notes',
  },
  {
    id: '827', date: '2026-11-17', title: 'Role swing also calls the round 1 strikes over (MODEL v95)',
    text: 'The role swing from 825 was tested on every other prop. It carries to round 1 strikes: in the same spot (the favourite, a win chance 25 or more points above his last fights, an opponent who takes 4.5 or more strikes a minute) round 1 went over 69% of 102 fights since 2012, against 49% for other favourites facing that kind of opponent, and 6 of 6 legs on this year\u2019s posted lines. So a round 1 under or no-lean there becomes an OVER, with its own off switch on the Rule Scoreboard. It did not carry to fantasy points, takedowns, control or fight length, and the step up read did nothing for round 1 or takedowns once fighters were compared at the same win chance, so none of those were built. Press Generate Predictions after updating.',
    where: 'Fight Board \u203a R1 SS lean \u00b7 Rule Scoreboard',
  },
  {
    id: '826', date: '2026-11-17', title: 'Step up: a much tougher opponent than his last few (MODEL v94)',
    text: 'The strikes lean now reads the opposite of the role swing. When a fighter\u2019s win chance is 25 or more points below the average of his last fights, and his opponent takes under 4.5 strikes a minute, a strikes line with no lean becomes an UNDER and an existing under gains a little confidence. An over is left alone, because flipping overs in this spot lost on posted lines. Fighters in that spot went over their strike line only about 40% of the time since 2012 (both before and after 2021). On this year\u2019s posted lines the board\u2019s own unders there hit 36 of 40, and the no-lean lines went under 30 of 46. The fighter card shows a Step up matchup note, and the rule has an off switch on the Rule Scoreboard. Press Generate Predictions after updating.',
    where: 'Fight Board \u203a SS lean \u00b7 Fighter card \u203a Matchup notes \u00b7 Rule Scoreboard',
  },
  {
    id: '825', date: '2026-11-16', title: 'Role swing: the favourite again after a run of tougher fights (MODEL v93)',
    text: 'The strikes lean now reads the level of competition from the closing odds. When a fighter is the favourite with a win chance 25 or more points above the average of his last fights, and his opponent takes 4.5 or more strikes a minute, an SS under or no-lean becomes an OVER. That spot went over 67% of 103 fights since 2012 (63% in 2012-2020, 69% since 2021), and 13 of 17 legs on this year\u2019s posted lines. The swing alone did nothing, and the opposite swing, a step up of 25 or more points, went over only 41%. On this card it moves Dan Hooker\u2019s strikes to the over: about 63% to win after an average of 20% against Tsarukyan, Saint Denis and Parnasse, facing an opponent who takes 6.5 a minute. The rule has an off switch on the Rule Scoreboard like the other flips. Press Generate Predictions after updating.',
    where: 'Fight Board \u203a SS lean \u00b7 Rule Scoreboard',
  },
  {
    id: '824', date: '2026-11-16', title: 'Step-down spot: a favourite against a hittable, durable opponent',
    text: 'Your Hooker read, tested. A favourite facing an opponent who takes 4.5 or more strikes a minute, has no knockout win or knockdown in his last 5 and is hard to put away went over his strike line 65% of the time (164 fights since 2012, the same in 2012-2020 and 2021 on), and still 60% when the book had already raised the line above his average. The opponent sliding, moving up in weight or being a submission man did nothing on its own. The app now spots it: the \ud83d\udcd3 chip\u2019s Matchup section opens with a Step-down spot note, the SS lean lists it in its reasons, and a new Challenger (step-down SS over) keeps its live record. Real 2026 lines held only 8 such fights, so the lean keeps its side until the Challenger proves it on posted lines.',
    where: 'Fighter cards \u203a \ud83d\udcd3 chip \u00b7 Challengers',
  },
  {
    id: '823', date: '2026-11-16', title: 'Fight map: where the fight will happen',
    text: 'The brain panel now opens with a Fight map for the bout: a bar showing how much of the fight each man should spend in control and how much stays open (on the feet or scrambling), a one-line read of whose fight it is, takedown tries each way and who is likelier to land more in round 1. It reads both fighters\u2019 last 6 UFC fights: what each usually takes and what the other usually gives up. Graded on 2021-on fights it had not seen: the control share missed by 14 points on average (16 for a flat guess), the man it gave 10 or more points more control had more 77% of the time, and the round 1 call was right 70% when it said 60% or more. Fighters with under 3 UFC fights get no map. Display only: it does not move a lean.',
    where: 'Fighter cards \u203a \ud83d\udcd3 chip',
  },
  {
    id: '822', date: '2026-11-16', title: 'Matchup notes: when two identities meet',
    text: 'The \ud83d\udcd3 chip on a fighter card now carries a \u2694 when his identity and his opponent\u2019s clash in a way that tested, and the brain panel opens with a Matchup section that says what usually happens. A fighter who gets held down against one who holds people down: the holder controlled a quarter or more of the fight 61% of the time. A hard-to-hold-down fighter against a holder: only 27%. Facing a hard-to-hit fighter, opponents landed 5 or more a minute 15% of the time; facing one who takes a lot of strikes, 52%. The \u201che always struggles with wrestlers\u201d kind of read was tested first and does not repeat, so it is not shown. Display only.',
    where: 'Fighter cards \u203a \ud83d\udcd3 chip',
  },
  {
    id: '821', date: '2026-11-16', title: 'Fighter identity in the brain',
    text: 'The brain now knows what kind of fighter each man is from the round-by-round data: fast starter, slow starter, builds late, holds people down, gets held down, hard to hold down, hard or easy to take down, hard to hit, takes a lot of strikes. Each tag reads his last 6 UFC fights and shows the numbers behind it. A tag was kept only if tagged fighters did the same thing again in their next fight, in both 2012-2020 and 2021 on; three that did not (fades late among them) were dropped. About 600 fighters get at least one, so many more fighter cards now carry the \ud83d\udcd3 chip. Display only: it does not move a lean.',
    where: 'Fighter cards \u203a \ud83d\udcd3 chip, \ud83e\udeaa Dossier',
  },
  {
    id: '820', date: '2026-11-16', title: 'Model v92: takedown leans get the same second opinion',
    text: 'The round-by-round data knows how often each fighter shoots for a takedown, how many land, and how well his opponent stops them. A third model trained on about 25 thousand past takedown lines now checks every takedown lean, the way v90 checks round 1 strikes and v91 checks control. When it disagrees, that fighter shows no takedown lean and the reason says why. It never picks a side by itself. On 29 cards it had not seen, takedown leans went from 167 of 241 (69%) to 149 of 202 (74%), the overs from 24 of 47 to 16 of 28. The leans it removed had hit 20 of 39, a coin flip. This is a smaller step than the last two because takedown leans were already the strongest on the board.',
    where: 'Fighter cards (TD lean and its reasons), Best Picks',
  },
  {
    id: '819', date: '2026-11-16', title: 'Model v91: control time leans get a second opinion',
    text: 'Control time overs were the weakest lean on the board: 21 of 51 on the last 29 cards. The round-by-round data from 818 now also keeps how much control each fighter gives up, and a second model trained on every UFC fight since 2015 reads each control line with it, along with takedown attempts and pace on both sides. It turned out to be good at spotting control lines that go under and no better than a coin at finding overs, so it only takes leans away: when it disagrees with a control lean, that fighter shows no control lean and the reason says why. It never flips a lean or adds one. On 29 cards it had not seen, control leans went from 86 of 142 (61%) to 76 of 109 (70%), the overs from 21 of 51 to 13 of 24. The 33 leans it removed had hit 10. Expect fewer control overs on the board.',
    where: 'Fighter cards (CTRL lean and its reasons), Best Picks',
  },
  {
    id: '818', date: '2026-11-15', title: 'Model v90: new senses on round 1 strikes',
    text: 'The analyzer used to know a fight’s totals and round 1 strikes. It now also reads, for every fighter, how many strikes he lands and takes in each round (who starts fast, who builds, who fades) and how often he and his opponents shoot for takedowns, not only how many land. A model trained on about 48 thousand past round 1 lines reads those and checks every round 1 SS lean. When it disagrees with the lean, the fighter gets no round 1 lean (those leans had hit 11 of 35). When the old read had nothing and the model is sure, it gives the lean and says why. It never flips a lean. Replayed on the 29 cards since April with a copy that had not seen them, round 1 SS leans went from 76 of 131 (58%) to 102 of 149 (68%), overs from 48% to 61%, better on 17 cards and worse on 3. Full-fight SS was tested the same way and the lines held, so SS is unchanged. Press Generate Predictions to pick it up.',
    where: 'Fighter cards (R1 SS lean and its reasons), Best Picks',
  },
  {
    id: '817', date: '2026-11-15', title: 'Fit and finish: narrow windows, More menu, Ranked Legs',
    text: 'Five touch-ups. On a narrow laptop window (about 1440px or less) the top bar now stays on one line and the lean column on the fight cards stays inside the card instead of being cut off. The row of line tiles on a fight card shows a gold \u203a on its right edge while there are more tiles to scroll to. The More menu is two columns in four groups: Card day, Study, Upkeep and Backups. In Parlay Lab\u2019s Ranked Legs the pick now sits next to the fighter and the confidence is a full-width bar, so the list reads like a ranking. In Best Picks the reason text no longer loses its last letters where it wraps. Looks only: nothing moved between menus and no pick changed.',
    where: 'Board, \u22ef More, Parlay Lab \u203a Ranked Legs, AI Best Picks',
  },
  {
    id: '816', date: '2026-11-15', title: 'Model v89: no FP overs on the fantasy underdog',
    text: 'A lean accuracy study of every saved lean (536 graded, 14 cards) found the stat leans are doing their job (TD unders 76%, R1 SS unders 76%, SS unders 68%, FT 64%) and fantasy points are the weak spot at 47.5%. Fantasy points are mostly the win: winners cleared their FP line 51 of 66 times, losers 3 of 63. So when a fighter\u2019s FP line sits 8 or more under the opponent\u2019s on the same book, the book has him losing, and the over there hit only 45 of 144 on every Pick6 line since April. The model called that over 8 times and hit 2. From v89 that over is called under, Best Picks never lists it, and the rule has its own row on the Rule Scoreboard with a switch that turns it off if it stops winning. Nothing else in FP changed: a fighter\u2019s own FP average against the line turned out to predict nothing, and a bigger role rule didn\u2019t hold up on cards it hadn\u2019t seen.',
    where: 'Fighter cards (FP lean), Best Picks, Archive \u203a Rule Scoreboard',
  },
  {
    id: '815', date: '2026-11-15', title: 'Archive: one row per group on the ALL tab',
    text: 'On the Archive\u2019s ALL tab the 40 section buttons used to run together in one wrapped strip. Each group (Scoreboards, Forecast, Results, My Bets, Hit Rates, Model) now has its own row behind a label in its colour, and the buttons are quieter until you point at one. Laptop only. Looks only.',
    where: 'Archive \u203a ALL',
    open: '[data-view="archive"]',
  },
  {
    id: '814', date: '2026-11-15', title: 'Empty screens say why they are empty',
    text: 'When Lean Over, Lean Under or AI Best Picks has nothing to show, and when Fight Night has no card or no bets yet, you now get a small gold-edged plate that says what is missing and when it fills, instead of one grey line. Looks and wording only.',
    where: 'Lean Over, Lean Under, AI Best Picks, \u22ef More \u203a Fight night',
  },
  {
    id: '813', date: '2026-11-15', title: 'Breakdowns: the record as tiles',
    text: 'In the Breakdowns window, the long record sentence above Breakdown Leans and Scout Reads is now four tiles: the overall record in gold, then the splits (every source agreed, model agreed, model the other way; for scout reads: backed the model, went against it, no model lean), each with its hit rate and a meter. The record by stat sits underneath as small chips. Looks only: the same numbers as before.',
    where: '\u22ef More \u203a \ud83c\udf99 Breakdowns',
    open: '#breakdownsBtn',
  },
  {
    id: '812', date: '2026-11-15', title: 'My Bets: no sideways scroll, past cards in columns, a clearer Bankroll',
    text: 'My Bets and the Archive no longer slide sideways (the page was a little wider than the screen, which left an empty strip on the right). In the Parlay Ledger the past-card rows now line up in columns: legs, date, results strip, money and record sit in the same place on every row, so you can read down a column. Bankroll has brighter tiles with bigger numbers, and the chart is taller with a faint grid, a glowing line and the latest point marked. Looks only: no bet, grade or number changed.',
    where: 'My Bets \u203a Parlay Ledger and Bankroll',
  },
  {
    id: '811', date: '2026-11-15', title: 'Phone: the fights start higher on the screen',
    text: 'On the phone, the bars above the Fight Board (title, books, search, sort, status, All / Over / Under and the slate line) are packed tighter, so the first fight starts about 95px higher. Nothing moved or changed colour; the bars and buttons are just a little shorter.',
    where: 'Phone \u203a Board',
  },
  {
    id: '810', date: '2026-11-15', title: 'Best Picks: Stack Slips as tiles, and a clearer pick readout',
    text: 'Stack Slips are now tiles like the Parlay Lab slips: the book and size on top, the EV in big numbers, the legs and any moved lines underneath, what it pays and needs, its past record, and a full-width LOAD button. In Best Overs and Best Unders the number plate on each row now names the pick (\u25b2 FT, \u25bc SS) above a brighter line, and the housekeeping chips (timing, price, line age, your record) are quiet grey so the edge and the warning chips stand out. FP Targets already matched, so it is unchanged. Looks only: no pick, price or grade changed.',
    where: 'AI Best Picks \u203a Stack Slips, Best Overs, Best Unders',
    open: '[data-view="bestpicks"]',
  },
  {
    id: '809', date: '2026-11-15', title: 'Parlay Lab\u2019s lower half in the board look',
    text: 'The bottom of Parlay Lab got the same look as the rest of the analyzer. The three suggested parlays sit side by side as slips with a big score and a LOAD button. Synergy Pairs and the Same-Fight Finder are two across instead of full-width strips. In the DK SGP Finder each fight is a console row, the open fight shows its slips as tiles with the chance to hit in big gold numbers, and the price boxes and Check your slip menus match the app. Small grey text is bigger and brighter. Looks only: no pick, price or grade changed.',
    where: 'Parlay Lab \u203a below Ranked Legs',
    open: '[data-view="parlaylab"]',
  },
  {
    id: '808', date: '2026-11-15', title: 'Card week counts a Generate you ran by hand',
    text: 'If you run \u26a1 Generate Predictions yourself, the Predictions step in 🗓 Card week now shows DONE for that card, even when UFCStats hasn\u2019t listed the next card yet. Before, the step only counted a run Card week did itself, so it stayed on READY.',
  },
  {
    id: '807', date: '2026-11-15', title: 'Pick6 purple payouts',
    text: 'When you type in what a Pick6 slip paid back (tap its money chip in the Parlay Ledger, then RETURNED), the analyzer asks whether it was a purple payout. Say yes and the slip shows it the way Pick6 does: PURPLE with the real multiplier in the slip\u2019s header, and the money chip in purple with the TO WIN struck through and what Pick6 paid (say $100 \u2192 $250). The amount Pick6 paid counts everywhere money does: the ledger\u2019s P/L, Bankroll and the Fight Night recap. The slip\u2019s TO WIN stays its normal price, so the Pick6 payouts the model learns from your slips aren\u2019t thrown off by a boost. Say no and it\u2019s saved as a regular payout.',
    where: 'Bets \u203a Parlays \u203a a Pick6 slip\u2019s money chip',
  },
  {
    id: '806', date: '2026-11-15', title: 'Draws settle, and the phone\u2019s Bets match Fight Night',
    text: 'A draw now settles your bets instead of leaving them pending. A moneyline at most books is void on a draw (stake back), but a moneyline inside a DraftKings same game parlay is DraftKings\u2019 Moneyline (3 Way), where Draw is its own outcome, so it loses and the slip loses with it. Every other bet that needs your fighter to win (decision, method, rounds, win + rounds, inside the distance) loses on a draw, and its NO side wins. Going the distance still wins. On the phone, Bets now takes Fight Night\u2019s newer grades for any leg its copy still has pending (that copy can be a few hours behind on card night), so a leg can\u2019t show \u2717 in the recap and \u25cb GRADE in Bets. Those grades aren\u2019t saved from the phone; the laptop saves its own.',
    where: 'Bets \u203a Placed / Parlays, and Fight Night',
  },
  {
    id: '805', date: '2026-11-14', title: 'Add bet: Most Takedowns Tie',
    text: 'Add bet has two new head-to-head legs for DraftKings\u2019 Tie outcome: TD TIE (Most Takedowns: Tie) and SS TIE (Most Significant Strikes: Tie). Pick either fighter in the bout (that names the fight); it wins when both fighters land the same number of takedowns (or significant strikes), 0-0 included, and settles on its own from both fighters\u2019 numbers. The ledgers show it as TIE.',
    where: 'Add bet \u203a TD TIE / SS TIE',
  },
  {
    id: '804', date: '2026-11-14', title: 'DK SGP prices wait for fight week\u2019s Friday',
    text: 'The extension no longer looks for DraftKings SGPs early in the week, when most fights have no SGP builder or fight props yet and opening DraftKings finds nothing. It starts on its own at midnight the day before the card (Friday for a Saturday card) and stops the morning after. Until then the SGP Finder\u2019s status line says when it starts, and typed prices work as before. If you see DraftKings\u2019 SGP fight props up for every fight sooner, tap DK props are up: start now on that line and it starts for this card right away.',
    where: 'Parlay Lab \u203a DK SGP Finder (status line)',
  },
  {
    id: '803', date: '2026-11-14', title: 'SGP Finder report card',
    text: 'Under Best DK SGPs, the SGP Finder now grades itself. Every slip it suggested (saved with its chance and DraftKings\u2019 price before each fight) settles against the results: hit, miss, void for a no contest, or pending. The report card shows how often the slips it called 10-20%, 20-35% and so on actually landed, a Brier score against calling every slip at the night\u2019s own hit rate, and what one unit on each DraftKings-priced slip would have returned. It fills in as tonight\u2019s fights settle, and on the phone too. One card is a small sample; it gets useful over several.',
    where: 'Parlay Lab \u203a DK SGP Finder \u203a SGP Finder report card',
  },
  {
    id: '802', date: '2026-11-14', title: 'Best DK SGPs tonight',
    text: 'The top of the SGP Finder now lists every slip DraftKings has priced, sorted by edge (the model\u2019s chance against DraftKings\u2019 price), with the legs, chance, fair odds, DK price and how many of both fighters\u2019 fights fit it. Tap a fight\u2019s name to open it below. Your own Check-your-slip combo shows there too once it has a price. The laptop also keeps a book of every suggested slip with its chance and DK price, saved up to each fight\u2019s start, so the morning after the card can grade the Finder: did the slips it called 20% land about 20%, and what would they have paid at DK\u2019s prices.',
    where: 'Parlay Lab \u203a DK SGP Finder \u203a Best DK SGPs tonight',
  },
  {
    id: '801', date: '2026-11-14', title: 'Add bet: Fight Starts Round',
    text: 'Add bet has a new fight result: FIGHT STARTS, for FanDuel\u2019s "Fight To Start Round 3" (DraftKings\u2019 "Fight to Reach Round 3"). Pick the bout and the round (R2 to R5), then YES or NO. It settles on its own: YES when that round began, so a finish in an earlier round is a NO, a stoppage between rounds is a NO, and a decision is a YES. The model\u2019s chance for it is the fight running past that round\u2019s start, and a NO counts as a bet on an early finish when the ledger checks your slips for legs that need opposite fights.',
    where: 'Add bet \u203a Fight result \u203a FIGHT STARTS',
  },
  {
    id: '800', date: '2026-11-14', title: 'DraftKings\u2019 SGP prices, filled in for you',
    text: 'The SGP Finder now fills in DraftKings\u2019 own price for each suggested slip and for the slip in Check your slip, with the edge worked out from it. The extension reads every card fight\u2019s legs from DraftKings\u2019 SGP builder, then asks DraftKings\u2019 bet slip what each slip pays, from a DraftKings tab in the background, a few seconds apart. It only asks for prices and never places a bet. A ladder rung DraftKings doesn\u2019t post moves to its nearest rung at or below it (or its lowest), and the chance is worked out again for that rung. Each price shows when it was asked; a price you type always wins, and slips DraftKings won\u2019t put together say so. Prices refresh when Parlay Lab opens (at most every 10 minutes) and every hour, and the phone shows the laptop\u2019s.',
    where: 'Parlay Lab \u203a DK SGP Finder',
  },
  {
    id: '799', date: '2026-11-13', title: 'Learning DraftKings\u2019 SGP prices',
    text: 'DraftKings prices a same-game parlay live, as legs go on the slip, and doesn\u2019t publish those prices. So the SGP Finder can price its slips without typing, the extension now learns how DraftKings\u2019 own site asks for that price: two minutes after an update (then hourly until it works) it opens one card fight\u2019s DraftKings page in a background tab, puts two legs on the slip, keeps what the page sent and got back, takes both legs off and closes the tab. While it watches, any place-bet request is refused, so nothing can be placed, and no cookies or login details are kept. The SGP Finder shows whether it has learned it yet; the next update uses it to fill in DraftKings\u2019 price on every suggested slip.',
    where: 'Parlay Lab \u203a DK SGP Finder (status line)',
  },
  {
    id: '798', date: '2026-11-13', title: 'DK SGP Finder',
    text: 'Parlay Lab now finds DraftKings same-game parlays whose legs win the same way: winner, method, total rounds, each fighter\u2019s SS ladder (35+, 40+ \u2026) and most strikes. Each fight is played out 24,000 times with both fighters in the same fights: who wins, how and in which round from DK\u2019s round-and-method prices, the minute from the length markets, and each man\u2019s strikes from his line pace, the winner\u2019s extra output and the finishing burst, with the two paces moving together. Every slip shows its chance, fair odds and how many of both fighters\u2019 own UFC fights fit it; type DraftKings\u2019 price for the edge, or build your own slip in Check your slip.',
    where: 'Parlay Lab \u203a DK SGP Finder',
  },
  {
    id: '797', date: '2026-11-13', title: 'Same-Fight Finder: both-under pairs have to make sense past R1',
    text: 'A pair with both legs under now shows only when each under would still hold over a full fight at that fighter\u2019s normal pace (strikes or takedowns per minute over the scheduled rounds, within 1.2x the line). The rest mostly cash only when the fight ends early. On past cards the pairs that pass hit 25 of 41 (61%), and 12 of 27 (44%) when the fight got past R1; the others hit about 40%, and about 22% past R1. A fight time under below 7.5 minutes counts as an early finish; an FP under passes (a decision loss keeps it under).',
    where: 'Parlay Lab \u203a Same-Fight Finder',
  },
  {
    id: '796', date: '2026-11-13', title: 'Betr unders only where Betr posts them',
    text: 'Betr posts the under on some lines only: Harrison\u2019s TD 2.5 has a Less button, Diaz\u2019s and Hokit\u2019s are More only, and tonight no Betr SS line has one. Best Picks already read Betr\u2019s side flags; the Same-Fight Finder, the board\u2019s lean book, Challengers, the placement breakdown, the line shop and the Rule Tester scan used an older check that let every Betr under through. They now use the same rules, so an under shows on a book that takes it (Gurule\u2019s SS under no longer shows Betr\u2019s 28.5).',
    where: 'Parlay Lab \u203a Same-Fight Finder \u00b7 board \u00b7 Challengers \u00b7 line shop',
  },
  {
    id: '795', date: '2026-11-13', title: 'Fight Time and SS from the same fight: alt lines only',
    text: 'Underdog, PrizePicks and Betr won\u2019t put a fight\u2019s Fight Time leg in a slip with a standard SS line from that fight; only an alt SS line goes with it, and alt lines aren\u2019t in the analyzer. The Same-Fight Finder no longer lists those pairs (on UFC 334 they filled up to five of its six rows, on Underdog and Betr), and a Parlay Lab slip holding one marks those books not on X with a \u26d4 FT + SS: ALT LINES ONLY chip, so the star goes to a book that takes the slip as built.',
    where: 'Parlay Lab \u203a Same-Fight Finder \u00b7 slip payouts',
  },
  {
    id: '794', date: '2026-11-13', title: 'Line-move chips now say what moves like that did',
    text: 'The line-move chips on the SS stacks, stack slips and dog pairs used to color a move by the number alone, so a dropped SS line read as harder for an under. Your archive says the side a line moves toward has kept winning: SS unders at a dropped line hit 66% (70% after a big drop) against 59% when the line didn\u2019t move, and SS overs at a raised line 47% against 41%. FP lines that moved either way went over about 50% against 38%, and a dropped fight-time line went over 57% against 44%. Each chip is now green when that kind of move (stat, direction, size) helped the leg\u2019s side by 4 points or more on past cards, red when it hurt by 4 or more, and grey when there\u2019s no clear effect or too few past lines; hover it for the numbers. The rates are measured fresh from the archive each time it loads. So UFC 334\u2019s under-stack legs whose Underdog lines dropped now read green.',
    where: 'AI Best Picks \u203a SS stacks \u00b7 DOG PAIRS',
  },
  {
    id: '793', date: '2026-11-13', title: 'Stack slips: the top over stack plus the best dog pair as one Pick6 4-pick',
    text: 'A new row in ▣ STACK SLIPS: the top SS over stack and the best dog pair from another fight (the favourite\u2019s FP under plus the underdog\u2019s FP over, from 🐾 DOG PAIRS, not a pair the moneyline beats) as one Pick6 4-pick at 8x. Pick6 doesn\u2019t cut same-fight pairs, so two pairs from different fights multiply: the stack\u2019s record (17 of 27, 63%) times the dog pair\u2019s chance (the underdog\u2019s no-vig win chance times 91%, the share of underdog wins where both FP legs hit). On UFC 334 that\u2019s about 63% x 39% = 25% against the 12.5% an 8x 4-pick needs. The row says it\u2019s an estimate from two small records, and + LOAD puts all four legs in Parlay Lab. The dog pairs also get 792\u2019s safety now: a fight with its lines pulled is left out, a shaky one flagged, and each leg shows its line move.',
    where: 'AI Best Picks \u203a SS stacks \u203a STACK SLIPS',
  },
  {
    id: '792', date: '2026-11-13', title: 'Stack safety for fight day: pulled lines and moved lines',
    text: 'A stack is two legs on one fight, so a scratch voids both and a line move moves both. The SS stacks (over and under) now use Line Watch: a fight where every book pulled every line for a corner is left out, so the next fight moves up, and is named under the strip (⚠ LEFT OUT, LINES PULLED); a fight where two or more books are pulling some lines stays but wears ⚠ SHAKY, and so does any stack slip that uses it. Each stack leg also shows when its line moved since it opened on that book, like ↗ 43.5→45.5, red when the move makes the side the stack needs harder and green when it makes it easier, and each stack slip names its moved legs. The stacks\u2019 records were built on the lines as posted, so a big move changes the chance.',
    where: 'AI Best Picks \u203a SS stacks',
  },
  {
    id: '791', date: '2026-11-13', title: 'Dog pairs: back an underdog through Pick6\u2019s fantasy lines',
    text: 'A new strip in Best Picks, 🐾 DOG PAIRS \u00b7 PICK6, for every underdog from +100 to +250 with Pick6 FP lines on both fighters: the favourite\u2019s FP under plus the underdog\u2019s FP over, a Pick6 2-pick at 2.7x (+170) with no same-fight tax. Pick6 is the only book with FP lines on both fighters. When the underdog won on Pick6 cards since April, the favourite\u2019s FP went over in a loss only 2 times in 116, but the underdog\u2019s own FP stayed under 9 times (fast finishes, quiet decisions), so the pair cashed in 105 of 116 underdog wins (91%): it pays like the underdog at about +144. Each row shows the two legs, that real price, the win chance it needs (about 41%) next to the moneylines\u2019 no-vig chance, and a flag: BEATS ML when his moneyline is shorter than +144 (the pair pays more for the same win), CLOSE up to +165, ML PAYS MORE past that. It also says when the breakdowns, scout reads or the model\u2019s FP leans pick the underdog, and + LOAD puts both legs in Parlay Lab. Blind, the pair hit 111 of 334 (33%), and 47 of 118 (40%) when the two FP lines were within 15 points, so use it when you think the underdog wins. Each card\u2019s pairs are saved and graded on Pick6\u2019s results.',
    where: 'AI Best Picks \u203a DOG PAIRS \u00b7 PICK6',
  },
  {
    id: '790', date: '2026-11-13', title: 'Model v88: Pick6 in Parlay Lab, and the same-fight tax as the apps really cut it',
    text: 'Parlay Lab now prices every slip on Pick6 too (the P6 row). Pick6 pays the same with or without same-fight pairs: 2.7x, 5x, 8x, 10x and 18x for 2 to 6 picks, from your own Pick6 slips (the app read 8x for every 4-pick shape). The same-fight tax is now what your screenshots showed instead of a guess. Underdog cuts about x0.73 per pair of both fighters\u2019 SS going the same way: a 2-pick 3.5x to 2.55x, a 4-pick 12x to 8.76x with one pair and 6.39x with two. PrizePicks cuts by slip size: a 2-pick 3x to 2x, a 4-pick 10x to 8.75x with one pair and 5.25x with two (the old guess said 4.44x). Both SS overs are taxed like both unders. So Parlay Lab shows where a slip pays most: the two-stack 4-pick pays 8x on Pick6 against 6.39x on Underdog and 5.25x on PrizePicks, while a 4-pick with both fights split pays 12x on Underdog. A slip size the screenshots didn\u2019t cover uses the nearest measured cut and the tax chip shows ≈. A book that won\u2019t take the slip as built (no line for a leg there, or the side isn\u2019t offered, like a Pick6 SS under on an underdog) is dimmed, marked not on P6 / UD / PP, and never starred as the best book. The Underdog 4-pick stack slip loses its ~ (6.39x is confirmed), and Pick6 legs are priced from the table.',
    where: 'Parlay Lab \u00b7 AI Best Picks \u203a SS stacks', open: '[data-view="parlaylab"]',
  },
  {
    id: '789', date: '2026-11-13', title: 'Stack slips: one tap loads the slip into Parlay Lab',
    text: 'Each row in ▣ STACK SLIPS (Best Picks \u203a SS stacks) now has a + LOAD button. It replaces Parlay Lab\u2019s slip with that row\u2019s legs, on that app\u2019s lines and sides (Pick6 for the over stacks, Underdog for the under stacks), and opens Parlay Lab, which prices it with the same-fight tax. A leg Parlay Lab has no line for on that app won\u2019t show in the slip, and the message says how many. Parlay Lab has no Pick6 payout table, so for a Pick6 stack slip its prices are Underdog\u2019s and PrizePicks\u2019: Pick6 pays what the row says (your own Pick6 slips\u2019 payout).',
    where: 'AI Best Picks \u203a SS stacks \u203a STACK SLIPS',
  },
  {
    id: '788', date: '2026-11-13', title: 'Stack slips: each SS stack as the slip you\u2019d enter',
    text: 'Under the SS stacks in Best Picks, ▣ STACK SLIPS shows the card\u2019s stacks as slips, priced at what each app pays: the top over stack as a Pick6 2-pick, the top two over stacks as a Pick6 4-pick (Pick6 doesn\u2019t cut same-fight pairs, so they pay like any other: what your own Pick6 2- and 4-picks paid), the top under stack as an Underdog 2-pick (about 2.55x after the same-fight tax) and the top two under stacks as an Underdog 4-pick (the tax on a 4-pick is assumed, marked ~). Each row shows the payout, the rate it needs and how often that slip cashed on past cards with each app\u2019s own lines: the top over stack 17 of 27 (needs about 37% at 2.7x), the top two over stacks together 5 of 27 (needs 12.5% at 8x), the top under stack 12 of 26, the top two under stacks together 5 of 26. The #2 over stack on its own was weak (6 of 27), so the 4-pick leans on the #1. These are under 30 cards each: records to weigh, not a model. Once cards are graded, each row also shows its live record from the stack log.',
    where: 'AI Best Picks \u203a SS stacks \u203a STACK SLIPS',
  },
  {
    id: '787', date: '2026-11-13', title: 'A weekly cloud copy of the line archive',
    text: 'The line archive (every line each book posted on every card, openers to closes) lived only on this laptop: the phone snapshot leaves it out because it is big. Now once a week the laptop uploads a copy to your phone site, which keeps the last 4 weekly copies, and the 3-hourly snapshot drop carries the newest one into your private snapshots repo, so a wiped Chrome profile no longer loses it and the cloud can finally test ideas that need line movement (Market Ripple). The Archive tab has a ☁ Line archive button that says when it last copied and copies now on a click. To restore, ⇪ Import line history takes the copied file. Laptop only, nothing on the board changes. Needs this update to reach the phone site before the first copy works.',
    where: 'Archive › ☁ Line archive (next to ⇪ Import line history)',
  },
  {
    id: '786', date: '2026-11-13', title: 'SS under stacks in Best Picks',
    text: 'Your SS stacks section now has a second list: ⇊ SS UNDER STACKS, the card’s best 3 fights for both fighters going under their SS lines. Both unders land together because a finish takes both: on 28 past cards both fighters went under together in 111 of 252 fights (44%), against 31% if the two had nothing to do with each other. It only lists pairs one app takes on one slip, Underdog or PrizePicks, with each app’s two lines, what it pays the pair after the same-fight tax (Underdog about 2.55x, PrizePicks 2x) and the hit rate that needs (39% and 50%). Fights are ranked by the higher of the two fighters’ finish rates over their last 8: the top three per card went both under 38 of 78 (49%). That ranking adds only a little over any fight, so most of the edge is the pair itself, and on PrizePicks at 2x only a strong pair clears. Fights where neither fighter finishes much went both under only 4 of 20 and are left out. Each card’s under stacks are saved and graded in Archive › SS Stack Scorecard, like the over stacks. And the board no longer warns “Lean ONE side” on two same-fight SS legs going the same way: the chip now says they land together.',
    where: 'AI Best Picks › SS stacks · Archive › SS Stack Scorecard',
  },
  {
    id: '785', date: '2026-11-13', title: 'Model v87: pick’em payouts as the apps pay them, and the same-fight tax',
    text: 'Four fixes from your screenshots. Underdog’s 2-, 3- and 4-picks pay 3.5x, 6.5x and 12x (the analyzer had 3x, 6x and 10x), so an Underdog leg in a 2-pick now needs about 53.5% instead of 57.7% and its EV reads higher. PrizePicks’ 2-pick Flex (2x, 0.5x for 1 of 2) is in Parlay Lab. The same-fight tax: Underdog and PrizePicks cut the payout when a slip holds both fighters’ SS in one fight going the same way, because those legs land together (Gane SS under with Hokit SS under paid about 2.55x on Underdog and 2x on PrizePicks; Gane over with Hokit under paid the full 3.5x and 3x). Parlay Lab now cuts the payout the same way and marks the slip ⚖ SAME-FIGHT TAX, and the Same-Fight Finder prices each pair at what its app really pays a 2-pick instead of 3x for everything (Pick6 at what your own 2-picks there paid, untaxed; Betr’s pick’em won’t take both fighters’ SS, so those are left out). The tax was seen on both SS unders; both SS overs and bigger slips are assumed to match, so check the app. Other props are priced at the full payout and marked ⚖? TAX NOT CHECKED when both legs go the same way, so check those in the app. And Underdog SS unders count as placeable for favourites too, not only underdogs.',
    where: 'Parlay Lab · AI Best Picks', open: '[data-view="parlaylab"]',
  },
  {
    id: '784', date: '2026-11-13', title: 'Rule Tester: test a rule on one book’s lines, or on the last 10 cards',
    text: 'Two new switches under LINES in the Rule Tester. The book switch (ALL BOOKS, P6, UD, PP, DK, BTR) keeps only the props that book posted and grades each one at that book’s own line, so you see how a rule does on the lines you can actually play (PrizePicks FP is graded on its own scale). ALL BOOKS works as before, on the archive’s preferred line. The cards switch (ALL CARDS, LAST 10 CARDS) keeps only the newest 10 settled cards, to check whether an edge still holds lately. The side alone is read on the same props, so the edge stays a fair comparison. The result line names the filter (“on P6 lines, the last 10 cards”), and SCAN ALL PROPS, COMBO, a prop loaded from THIS CARD and your saved rules all follow the switches. Example: SS under when the opponent’s TD line is 1.5 or over went 110–74 on every book, and 46–30 (61%) on Pick6 lines over the last 10 cards.',
    where: '⋯ More › Rule tester',
  },
  {
    id: '783', date: '2026-11-13', title: 'Rule Tester and Rule Miner: no card counted twice',
    text: 'Some cards reached the prop archive under two or three event names, because the books name a card after different bouts (Aug 29 was both \u201cNurmagomedov vs. Song\u201d and \u201cBilal Hasan vs Nilson Rojas\u201d; Jul 25 had three names). The Rule Tester and the Rule Miner treated each name as its own card, so about one past prop in ten was counted twice. UFC runs one card a day, so every name on one day is now one card, under the UFCStats-style name. The tester now reads 28 settled cards (it said 34) and 2,975 props (it said 3,346), and every record moves a little toward the truth. The model\u2019s leans in the archive are unchanged.',
    where: '\u22ef More \u203a Rule tester \u00b7 Rule Miner',
  },
  {
    id: '782', date: '2026-11-13', title: 'Rule Tester: scan every prop on the card at once, and test two props as a combo',
    text: 'Two buttons at the top of THIS CARD. SCAN ALL PROPS runs every prop on the card with the conditions a tap fills and lists them in one table, best edge first: the fighter, the prop, the side the archive favours (marked \u2260 model when it isn\u2019t the model\u2019s lean), the record, the hit rate against the side alone, the edge and the verdict. Tap a row to open it in the tester, then BACK TO THE SCAN. It says how many rows would show an edge by luck alone (about 1 in 7.5, since it takes the better side), so treat a row as a lead to check, not a bet, and it marks an under the book doesn\u2019t take (a Pick6 control under reads \u201cnot on P6\u201d). COMBO: turn it on and tap two props. In the same fight it pairs every past fight that had both props posted (the same fighter, or one each) and shows each leg alone, BOTH, and what both would be if they had nothing to do with each other, with a verdict: HIT TOGETHER, PULL APART or NO CLEAR LINK. A second column keeps only fights where each leg\u2019s line sat the same way it does now, and the past pairs are listed. Yousri Belgaroui SS over with Caio Borralho TD over: both hit 16% of 490 past pairs against 12% if unrelated. Borralho\u2019s own TD over with his control over: 27% against 14%. Props in different fights share nothing, so it shows A \u00d7 B.',
    where: '\u22ef More \u203a Rule tester \u203a THIS CARD',
  },
  {
    id: '781', date: '2026-11-13', title: 'Rule Tester: picked conditions fill in the fight\u2019s numbers, and what-if conditions',
    text: 'Three changes to the Rule Tester. FILLS IN: after you load a prop from THIS CARD, picking any condition fills its box with that fight\u2019s number. Every line the books posted shows as a chip with its books, so you can choose: load Yousri Belgaroui\u2019s SS and pick the opponent\u2019s TD line, and Caio Borralho\u2019s 1.5 (DK) and 2.5 (P6, UD) are both there. WHAT IF: a new group of conditions on what happened in the fight itself: the opponent\u2019s takedowns, control and strikes, his own, how long it lasted, whether he won and whether it ended early. Picking one fills in the line it\u2019s measured against, so \u201cthe opponent\u2019s takedowns in the fight 1.5 or over\u201d is \u201cif Caio gets his takedowns\u201d. A test that uses one is marked WHAT IF: it tells you how a prop did when that happened in the same fight, which is not something you can know before the fight, and the Rule Miner never uses them. OPPONENTS: past props saved as \u201cUnknown Opponent\u201d or a surname are now matched to the real opponent, so the opponent conditions reach far more of the archive (SS props with the opponent\u2019s lines: 73% to 97%).',
    where: '\u22ef More \u203a Rule tester',
  },
  {
    id: '780', date: '2026-11-13', title: 'Rule Tester: pick a fight and a prop from this card instead of typing',
    text: 'The Rule Tester now opens with THIS CARD at the top: every fight on the upcoming card as a tab, main event first. Pick a fight and both fighters show their props as chips (FP, SS, R1 SS, TD and CTRL with the line, plus the fight\u2019s FT line), each with the model\u2019s lean as \u25b2 or \u25bc. Tap a chip and it loads that bet on the side the model leans (the under when it has no lean), fills the conditions with that fighter\u2019s own numbers, and runs it. So tapping Charles Radtke\u2019s SS 33.5 \u25bc tests SS unders on lines of 33.5 or less against opponents who absorb 3 strikes a minute or fewer, like Stephen Thompson. Each condition points the way the fighter sits from the typical prop, and one is left out when it would leave fewer than 25 settled plays or narrow nothing. Everything stays editable, and Quick Load and your saved rules work as before. The conditions now read OVER and UNDER instead of \u2265 and \u2264 (the number itself counts), and the results say \u201c33.5 or under\u201d.',
    where: '\u22ef More \u203a Rule tester',
  },
  {
    id: '779', date: '2026-11-13', title: 'Model v86: Best Picks follows the FP over check, and Pick6 control unders count as unplaceable',
    text: 'Two fixes from today\u2019s audit of UFC 334. First, the v85 check (an FP over the learned model rates 65% or more under is called under) changed the fighter cards but never reached AI Best Picks, because Best Picks works out each book\u2019s FP lean on its own. So Bilal Hasan\u2019s card read FP UNDER 108.5 (the learned model gave the under 79%) while Best Picks still listed his over. Best Picks now runs the same check on every book\u2019s FP line and no longer lists an over it vetoes. The fighter card still shows the under. Second, Pick6 posts control time as over only, so a control under on Pick6 now counts as unplaceable everywhere the analyzer asks which books take an under (Challengers, the book breakdown). Best Picks already listed control overs only, and PrizePicks control unders still count.',
    where: 'AI Best Picks · Archive \u203a Challengers',
  },
  {
    id: '778', date: '2026-11-13', title: 'New Challenger: matchup control below the line \u2192 CTRL under',
    text: 'A new Challenger in the Archive tracks one idea from today\u2019s tests. It takes a fighter\u2019s control pace, scales it by how much control his opponent has given up, and stretches it over the posted fight-time line. When that comes out 0.3 minutes or more below his PrizePicks CTRL line, it calls the under. It only calls on PrizePicks, because Pick6 control lines are over only. On 155 Pick6 CTRL lines from April to October these unders hit 40 of 52 (77%), against 61% for any CTRL under, and where this read and the fighter\u2019s own pace disagreed it was right 31 times to 15, in both halves. It would have changed only 3 of the live model\u2019s CTRL picks on the last 7 cards, too few to call, so it is TRACK ONLY: it records its calls from this card on and changes no pick. Its record builds in Archive \u203a Challengers.',
    where: 'Archive \u203a Challengers',
  },
  {
    id: '777', date: '2026-11-13', title: 'Fresh data for Claude: the laptop now copies your latest snapshot to a private GitHub repo',
    text: 'Claude\u2019s cloud sessions can\u2019t reach the phone site, and the laptop link drops, so audits and tests kept running on backups a week old. Now the laptop\u2019s auto-update copies the newest phone-site snapshot (the same file as More \u203a Backup) into a private GitHub repo, Pwnzero14/ufc-snapshots, every 3 hours and right after each update. Any Claude session can then read it and work from data that is hours old, not days. The repo keeps one copy only, each new one replaces the last. Before anything goes up it is checked: if the phone-site address or sync key appears anywhere in it, or a saved setting looks like a password or key, nothing is sent. It never goes to the public analyzer repo or the brain. One step from you: on GitHub, create a new repository named ufc-snapshots, set it to Private, and leave it empty. Until it exists the laptop logs that once and carries on with updates as normal. npm run auto-update:status shows when the last copy went up.',
    where: 'Laptop auto-update (behind the scenes) · npm run auto-update:status',
  },
  {
    id: '776', date: '2026-11-13', title: 'Hedge Desk for slips one leg from cashing, and an Edge Finder in your ledger',
    text: 'Two new tools in My Bets. HEDGE DESK: when a slip in the Parlay Ledger is down to its last open leg and every other leg has landed, a desk appears at the foot of the slip. Type the price on the other side of that leg and it tells you how much to bet there so the result is the same whichever way the leg goes, what that locks in, and what riding it pays. For a winner leg on this week\u2019s card the price is filled in from DraftKings\u2019 moneyline for the opponent (marked DK); type over it if your book is better. It also says the shortest price that still locks a profit. Nothing is placed for you, and the price you type is kept in this browser only. EDGE FINDER: a new row under By Timing in the Placed Ledger that crosses two filters at once (book and side, stat and side, book and stat and side, timing and side) and lists the pairs that really stand out, best and worst, with the money on your straight bets there. It uses the same rule as the rows above, at least 15 legs and 1.5 standard errors from your overall rate, so luck does not light anything up. On your record the standouts are all unders (DraftKings unders, PrizePicks unders, Underdog SS unders, unders placed 4+ days early), and no over pair is proven worse yet, so the weakest two show dimmed. Tap a cell to see only its legs.',
    where: 'My Bets › My Parlay Ledger (Hedge Desk) · My Placed Ledger (Edge Finder)',
  },
  {
    id: '774', date: '2026-11-13', title: 'You vs the Board, You vs the Model and Same-Fight Scorecard in the board look',
    text: 'The last plain sections in My Bets. Their tiles already matched, but the tables under them were flat rows of numbers. You vs the Board and You vs the Model are now plated tables with a gold header and a rail on the row under the pointer, and every record has a small meter under it: green from 58%, gold in between, red under 50%, faint when it holds fewer than 8 results. The gap column is a green or red chip, each stat and side in You vs the Model carries its side colour as a rail, and the verdicts are cut chips. Skip Regret is a ruled plate with its fighters as tags. In the Same-Fight Scorecard the four chances are readouts with a bar, and each group is a row with a green or red rail for how it went and a small bar under the deck and engine chances. Why I Took It has its how-to as a ruled brief and a dashed slot until the first tagged bet settles. Phone layouts for all. Display only, no numbers change.',
    where: 'My Bets › You vs the Board · You vs the Model · Why I Took It · Same-Fight Scorecard',
  },
  {
    id: '773b', date: '2026-11-13', title: 'LINE FIT: how close the predicted lines land to the books',
    text: 'A LINE FIT strip in the Learning Summary shows, card by card, how far the predicted SS, TD and FP lines were from the line books opened at (the median across books). Shorter bars are closer; the number on the right is the newest card against the average of the ones before it. On the last 8 cards the newest read SS 5.0 against 6.4, TD 0.08 against 0.35 and FP 5.7 against 8.3. The Time Machine line model behind the predicted lines now retrains each week with the TRUST refit, and only replaces itself when the retrained one misses the books by no more than the current one on the newest cards. It now includes the Nov 7 card.',
    where: 'Archive › Learning Summary',
  },
  {
    id: '773', date: '2026-11-13', title: 'Three Challengers for fighters who keep going under their line',
    text: 'Some fighters keep finishing under their line even though the line already counts their averages. The Time Machine now rebuilds the line for each of a fighter\'s past UFC fights, and if he went over in at most 1 of his last 5 (or none of his last 3 or 4), three new Challengers call him under: SS, R1 SS and TD. On this year\'s 28 cards those unders hit SS 39 of 60 (65%, against 57% for any SS under), R1 SS 51 of 79 (65% against 57%) and TD 96 of 123 (78% against 69%), and they held in both halves of the year. Fighters on a run of overs showed nothing, so there is no over side. Like every Challenger they never move a lean: they are graded as cards settle and show a ⚑ CHECK when the board leans over on one of them. The table refreshes with the weekly TRUST refit.',
    where: 'Archive › Challengers',
  },
  {
    id: '772', date: '2026-11-13', title: 'Bet Check in the board look',
    text: 'Bet Check reads at a glance now. The top is a readout: the number of open legs large, and a strip with one lit cell per leg in its colour (red, gold, blue for no reads, green), so you see how the whole card stands before reading a row. The legs sit under a divider for each level (LOOK AGAIN, ONE AGAINST, NO READS, BACKED) with its count and what it means. Each row is a slim plate: the fighter, the bet with a green ▲ for an over or a red ▼ for an under, then a tally of how many sources back the leg and how many are against it as lit pips, then the chips. The chips are cut tags with a lit edge, and the MODEL chip keeps one width so the chips after it line up down the column. Phone layout too. Display only: nothing about the checks or your bets changes.',
    where: 'My Bets › Bet Check',
  },
  {
    id: '771', date: '2026-11-12', title: 'Add Bet takes Winning Round of Either Fighter, and Round and Method',
    text: 'Add Bet has two new fight bets, the ones Fanatics lists as "Winning Round of Either Fighter" and "Winning Round and Method" (either fighter). FIGHT ROUND: pick R1 to R5, and the leg wins when the fight ends inside the distance in that round, whoever wins it. FIGHT RND + METHOD: pick a round and a method, like R1 KO/TKO/DQ or R2 SUB, and the leg wins when the fight ends that way in that round, whoever wins it. Choose either one on a leg and the fighter box turns into a list of the fights on the card. Both grade themselves after the card from the settled method and round; a decision is a loss. They work in slips and same game parlays, show in My Bets and on the fight night tracker, and count toward Exposure as bets on a short fight.',
    where: 'More › ＋ Add bet › leg › FIGHT ROUND / FIGHT RND + METHOD',
  },
  {
    id: '770', date: '2026-11-12', title: 'Sharper 🎲 engine, Scenario Dial and fantasy chances',
    text: 'Three changes, each tested on past cards with the real closing odds, one card held out at a time. The 🎲 Probability Engine\'s FP rows now take the 🧮 fantasy line predictor\'s chance at each book. On 586 past FP lines that chance read better than the engine\'s own (Brier .2398 to .2333, side 59.9% to 61.6%). The engine\'s R1 SS and TD rows now follow the result: his pace in the fights he wins and the fights he loses, mixed by his win chance. R1 SS beat the base rate by 3.4% instead of 2.3% (both halves of the season), TD by 4.0% instead of 3.9%. SS stays as it was, because nothing beat it. In the 🎬 Scenario Dial, each fighter\'s wins-by-decision script now takes the predictor\'s FP chance for a decision win (on 81 past lines it read better in both halves of the season). The Engine Backtest prices FP lines the same way. The leans are unchanged. A board change was also tested: the FP side following the predictor when it gives a side 58% or more. It did not ship, because the v85 check already makes 7 of its 9 flips and the rest split 3-3.',
    where: 'Open a fight › 🎲 PROBABILITY ENGINE · 🎬 SCENARIO DIAL · Archive › Engine Backtest',
  },
  {
    id: '769', date: '2026-11-12', title: 'Fight card FP and SS tiles show the predicted lines',
    text: 'The PROJ FP and SS boxes on each fighter card ran their own older math and disagreed with Archive › Forecast › Predictions. That math averaged his number with what the opponent "allows", which is mostly what losers scored against the opponent (no win bonus), so anyone facing a fighter with a good record was cut about in half (Borralho and Belgaroui both read about 33 FP on 72.5 and 68.5 lines). A fight-length factor then shrank decision fighters in 3-round fights and blew up quick finishers in 5 rounds (Hokit 137 FP). The boxes now show the Prop Line Predictor\'s numbers, the same ones as Predictions: PRED FP, pred SS, the SS gap to the line and PTD. Before Generate Predictions has run for a card they show his plain average and say AVG. The "allows" chip under each card now splits FP by result: what opponents scored when he beat them, and what they scored when they beat him (with the number of such fights), so one low average no longer hides the two. Display only: no lean used the old numbers.',
    where: 'All Fighters › each fighter card',
  },
  {
    id: '768', date: '2026-11-12', title: 'My Placed Ledger and My Parlay Ledger in the board look',
    text: 'The two ledgers had the board shell but their working parts were still the older flat chips. The facet rails (Selection, By Book, By Stat, By Side, By Timing, Middles) are plated rows with a lit label, and every cell carries a meter of its hit rate: green or red once it sits 1.5 standard errors from your overall rate, gold when it is flat. The All / Hits / Misses / Pending switch is a cut bar. A card head is a plate with a gold rail when open and a blue one when collapsed. Each placed leg has a rail on its left edge in the colour of its result, so a run of misses reads down the column without reading the chips. A parlay slip is a plate with its leg count on a badge coloured by outcome, its money as a gold readout, and a green, red or gold rail for cashed, busted or pending. Phone layouts for both. Display only, no numbers change.',
    where: 'My Bets › My Placed Ledger · My Parlay Ledger',
  },
  {
    id: '767', date: '2026-11-12', title: 'Trust Slips, Trust Check and 100% Agreed in the board look',
    text: 'A pass over the newest sections. The three under the Locks shipped plainer than the Locks above them. Trust Slips: each book is now a ticket with a perforated stub, each leg a cut row with its number on a green or red rail for the side, a meter under every TRUST number, and the size tiles as readouts whose cash chance is a bar along the bottom, the best size lit gold. Trust Check: each TRUST band is a readout with a track. The promised rate is a white tick on it, and the real rate fills toward the tick once cards are graded, green when it holds up and red when it needs retraining. Before the first graded card the three bands show with their promised rates. 100% Agreed: the count is a gold badge with one lit cell per read, so 6 of 6 reads as more than 3 of 3 at a glance. The explainer under each section is a ruled brief, the record chip waits as a readout until the first graded card, and Trust Check has a title plate like the strips above it. Phone layouts for all three. Display only, nothing changes in what they pick.',
    where: 'Best Picks › Trust Slips · Trust Check · 100% Agreed',
  },
  {
    id: '766b', date: '2026-11-12', title: '100% Agreed drops Pick6 FP unders on underdogs',
    text: 'Pick6 has no FP under on an underdog, so the ≡ 100% AGREED list no longer shows those. An FP under moves to another book that takes it, and if none does it stays off (named on one line under the list). Other stats are unchanged.',
    where: 'Best Picks › ≡ 100% Agreed',
  },
  {
    id: '766', date: '2026-11-12', title: '100% Agreed: every prop where all the reads side with the lean',
    text: 'A new ≡ 100% AGREED section in Best Picks, under 🎟 Trust Slips. It lists every prop where all of the analyzer\'s other reads (the Challengers, the line predictor, the scout reads and the breakdowns) side with the board\'s lean, with at least two of them: the ≡ chips on the fight cards that read 2/2, 3/3 or 4/4, gathered in one place. Most reads first, then TRUST. Hover a row to see who agrees, tap it to open the fight. Each card\'s list is saved before the prelims and graded after, so the section builds its own record.',
    where: 'Best Picks › ≡ 100% Agreed (under Trust Slips)',
  },
  {
    id: '765c', date: '2026-11-12', title: 'Trust Check: is the learned confidence keeping its word?',
    text: 'A new 🧭 TRUST CHECK line sits under 🎟 Trust Slips in Best Picks. Every lean saved since 11-12 carries its TRUST, and once a card is graded each lean is checked on the line its TRUST was read at. The line shows each band (80+, 70-79, under 70) with its record so far, a small bar per card, and the hit rate the test promised on 28 unseen cards (78%, 72% and about 57%). If a band\'s last three cards fall more than 10 points short on 12 or more legs, it turns into ⚠ RETRAIN. It fills in after UFC 334 is graded. From then on, the Thursday study loop also refits TRUST on the newest fights and lines after each card and opens a pull request with the model gate\'s result, so nothing changes until you merge it.',
    where: 'Best Picks › 🧭 Trust Check (under Trust Slips)',
  },
  {
    id: '765b', date: '2026-11-12', title: 'Scratch swap: a safe leg ready when a fight looks shaky',
    text: 'When the books start pulling lines in a fight, the slips now help you fix it before lock. In 🎟 TRUST SLIPS, a fight where every book pulled every line for one corner (the ⚠ AT RISK fights) is left out, so the next leg moves up, and the strip names the fights it left out. A fight where two or more books pulled some lines keeps its leg with a ⚠ SHAKY chip, and under the list a dashed ⇄ SWAP IN row offers the best leg on that book from a fight that isn\'t shaky. In Parlay Lab, a slip leg on a pick\'em book with ⚠ AT RISK or ⚠ SHAKY gets a gold ⇄ button naming the swap: tap it and that leg is replaced by the best leg on the same book by TRUST, from a fight that isn\'t already in your slip and isn\'t at risk. Only R1 SS, TD and FP legs have TRUST, so the swap only offers those, and it never changes a lean\'s side.',
    where: 'Best Picks › 🎟 Trust Slips · Parlay Lab › your slip',
  },
  {
    id: '765', date: '2026-11-12', title: 'Trust Slips: ready pick\'em entries from the learned confidence',
    text: 'Under the 🔒 Locks in Best Picks there is now a 🎟 TRUST SLIPS strip with one card per pick\'em book (Pick6, Underdog, PrizePicks, Betr). Each card lists the legs that TRUST, the learned confidence behind the locks, rates highest on that book\'s own lines, one leg per fight so no two legs ride on the same bout. Under them are the 2-, 3- and 4-pick entries those legs make (a 2-pick is legs 1 and 2, a 3-pick legs 1 to 3), each with what it pays, how often every leg should hit, and the expected return. Gold marks the best size on that book and ·YOU marks the size you play most there. Underdog\'s own multipliers (×0.86, ×1.16) count in the payout. TRUST runs a little high at the top, so the chances use it pulled slightly toward 50%. Only R1 SS, TD and FP have TRUST (PrizePicks FP is on another scale), and a leg is always the lean\'s own side. The entries as they stood before the prelims are saved and graded after the card, so the strip\'s record (legs, and how many 2- and 3-picks cashed) starts after UFC 334. Tap a leg to open its fight. Display only: no lean changes.',
    where: 'Best Picks › 🎟 Trust Slips (under the Locks)',
  },
  {
    id: '764', date: '2026-11-12', title: 'Archive record tables you can read at a glance, and Card Week as a pipeline',
    text: 'Another pass over every screen. The Archive scoreboards under the Challengers (Promotion Board, Rule Miner, Reason Scorecard, Lean Stability, Model Versions) were still plain: rounded tiles, an explainer squeezed into a third of the panel, and tables of records with nothing to carry the eye. They now share one look. Tiles are cut readouts with the display numeral. The explainer is a ruled brief that uses the width of the panel. Tables have a plated header, a rail on the row under the pointer, and a small meter under every record: green from 58%, gold in between, red under 50%, and faint when it holds fewer than 8 results, so a weak column or a lucky row shows without reading every number. Card Week is now a pipeline: the five jobs joined by a line, green when done, gold while running, orange when one stops and needs you. The phone gets both. Display only, no numbers change.',
    where: 'Data › Archive › Scoreboards · More › Card Week',
  },
  {
    id: '763', date: '2026-11-12', title: 'FP overs the learned model doubts are now called under (model v85)',
    text: 'A full check of the leans against the shared brain on 13 graded cards (476 legs). Unders hit 66% and overs 49%, and fantasy points is the weak stat: 114 of 236, below a coin flip, with its overs at 35 of 81. The learned confidence added this morning for the Locks was only used to order them. It is right when it is sure: on 28 cards it had never seen, the sides it rated 65% or better hit 65 to 78%. So an FP over is now called under when that model gives the under 65% or more on the posted line. On the 13 cards those overs hit 5 of 24, so the under went 19 of 24, and FP leans go from 114 to 128 of 236. The fighter keeps an FP pick and most FP overs stay (57 of 236 leans). Caveat: the model in the app has already seen those 13 cards, so that record flatters it; the real test starts with UFC 334. It grades itself on the Rule Scoreboard and switches itself off if its unders hit 50% or less over 20 legs, like the v62 and v64 flips. PrizePicks FP lines and debutants are untouched, and takedown and round 1 overs keep their side (too few to judge).',
    where: 'Board › FP lean · Data › Archive › Model › Rule Scoreboard',
  },
  {
    id: '761', date: '2026-11-12', title: 'Locks are now ranked by a learned confidence',
    text: 'The hand-set confidence on a lean barely told good leans from bad ones: on the board\'s own leans over 7 cards its top third hit 68% and its bottom third 65%. So a model was trained on tens of thousands of past UFC lines to answer one question: how likely is this side to hit on this line? It does not pick sides (there it only ties always-under), but it sorts them: on 28 real cards it had never seen, the legs it rated 80%+ hit 78%, 70 to 80 hit 72%, and under 60 about 54%. The 🔒 Locks now rank by that number for R1 SS, TD and FP (shown as TRUST on the lock), and by the stat-and-side hit rate for the other stats. On the last 7 cards the top five by TRUST went 30 of 35 against 26 of 35 for the old order. No lean changes side. Expect more unders among the locks: the model rarely trusts an over.',
    where: 'Best Picks › 🔒 Locks',
  },
  {
    id: '760', date: '2026-11-12', title: 'Add Bet reads your price back, and three plain windows join the board look',
    text: 'A pass over every screen to find the ones still in the older plain look. Three were. Add Bet is rebuilt as a slip: the card and book sit in a lit bar, each leg is a cut plate with its number on a gold rail, and the side is a switch that is green for OVER or YES and red for UNDER or NO. New: once you type the stake and the total back, a readout under them shows the odds that works out to, the profit, and how often the slip has to win to break even, so a mistyped payout shows before you save. Nothing extra is stored. The More menu is now a cut panel with a gold rail on the row under the pointer and a labelled upkeep group. In the Archive, the Model calibration curve matches the Calibration tab: a taller ruled plot, a dashed frame for what the model predicted, a lit bar for what happened, the breakeven line named, and the per-stat strip drawn as cells you can read across. No change to the model.',
    where: 'Add Bet · More menu · Data › Archive › Model › Calibration',
  },
  {
    id: '758', date: '2026-11-12', title: 'Phone jump rails you can see swipe, and the Recalibration table on one screen',
    text: 'On the phone, the jump rail at the top of My Bets, the Archive and Calibration hid most of its chips behind the two action buttons with nothing to say more existed. The screen\'s own name has left the rail (the tab bar already says it), the chips are cut plates that snap as you swipe, the one you are reading is solid in its group colour and the rail slides to keep it in view, a lit chevron sits at the rail\'s edge until you reach the end, and the two action buttons are smaller. The Recalibration table in Calibration had GRADE and N cut off at the phone edge; all six columns now fit on one screen, with the raw rate under each recalibrated number. The digest\'s tool buttons also ran past the right edge on the phone, which let the whole page scroll sideways; they wrap now.',
    where: 'Phone · My Bets · Archive · Calibration',
  },
  {
    id: '757', date: '2026-11-12', title: 'The Post-Card Digest, rebuilt as a console you can navigate',
    text: 'The digest at the top of My Bets and the Archive is now one console in the fight-card look: cut corners, a neon outline in the result colour (green when the card paid, red when it lost), the six head stats as lit plates with the net number the one bold thing. A JUMP TO bar under the cards rail (THE READ, LEGS, KILLERS, SLIPS, FACETS, with counts) scrolls to any section in one tap and lights the one you are in. The sections run in reading order: the read as three plates with count pills, last card, the legs missed and hit, then killers, slips and facets, which start folded to one titled bar with their summary (tap the bar, the chip or the fold button to open them; ↺ resets the folds). Every section opens with a gold plate and a thin gold rule, killers and slips are rows, facets have a label column, the help line is a small ? tag, and the type is 11px and up throughout. Same colours, same numbers, same clicks. On the phone the tiles go two per row, the tools take their own row, the jump chips scroll sideways and everything is one column.',
    where: 'My Bets · Archive › Post-Card Digest',
  },
  {
    id: '759', date: '2026-11-12', title: 'Title fights are five rounds, and you can set a fight\'s rounds yourself',
    text: 'Only the main event used to count as five rounds unless the books had already posted a fight time over 15 minutes, so a co-main title fight like Harrison vs. Nunes read as 3 rounds in the leans, on its fight card, in the fight night tracker and in the card file the breakdowns use. Three changes. The card scrape now spots a title fight on UFCStats and marks it five rounds. The 3R / 5R chip in the middle of every fight card (except the main event) is now a button: tap it to switch that fight between 3 and 5 rounds when the card has it wrong. Your choice shows a check mark, is kept for that card, and comes back after every card refresh. And a Total Rounds line above 3 on DraftKings or BetOnline now moves the leans to five rounds, as it already did for the fight card. Hovering the chip says where the number came from: the main event, a title fight, the books, the usual three, or you. Model v83.',
    where: 'Board › fight card › 3R / 5R chip',
  },
  {
    id: '756', date: '2026-11-11', title: 'A calibration trend that means something, a clearer digest, and Breakdowns in the board look',
    text: 'Three follow-ups from the last review. First, the Calibration trend line was flat at about 50 on every card and disagreed with the score at the top of the page. It was measuring each single pick against its confidence, which lands near 50 whatever the model does. It now plots the same score the top of the page shows, worked out on every pick graded up to each card, so you can see it move (on the current record it ran 71, 77, 87, 91 and has settled around 80) and its last point matches the top score. Second, the post-card digest in the Archive read as one wall of small chips. Each block (killers, slips, facets, last card, the read, missed, hit) is now its own plate with a lit label, THE READ is three plates in red, green and blue for hurt, worked and context, the missed and hit lists have solid headers and striped rows, and on the laptop the blocks above the lists are drawn a little larger. Third, the Breakdowns window matches the board: each fight is a cut panel with the names in the display type, the analysts consensus as a solid plate, their read in its own inset and the stat signals as tags. The phone has the Breakdowns look too. Apart from the trend line, no number changed.',
    where: 'Data › Calibration › Trend · Data › Archive · More › Breakdowns',
  },
  {
    id: '755', date: '2026-11-11', title: 'Calibration, rebuilt as a console',
    text: 'After a pass over every screen, Calibration was the one still in the older rounded look, so it is rebuilt to match the board. The top is now a console: the calibration score on the same dial the fight cards use, the verdict in plain words, and three readouts (picks graded, cards, hit rate). The curve is taller and easier to read: each confidence range shows the predicted mark as a dashed frame and the actual hit rate as a lit bar, on a ruled plot with the breakeven line labelled. The per-stat strip is a row of cells, one per confidence range, instead of small dots. Diagnosis findings are alert plates with the size of the gap in large type. The trend chart now fills the panel (it was drawn small in the middle) and its guide lines sit on the same scale as the points, which they missed by a few pixels before. The recalibration table has compact rows with the change shown as a chip. The phone has the same look. No number changed.',
    where: 'Data › Calibration',
  },
  {
    id: '754', date: '2026-11-11', title: 'Add Bet takes "Either Fighter to Win in the First 60 Seconds"',
    text: 'Add Bet has a new fight bet: FIGHT GONE IN 60, the market books list as "Either Fighter to Win in the First 60 Seconds" under Gone in 60 Seconds. Choose FIGHT GONE IN 60 on a leg and the fighter box turns into a list of the fights on the card; pick the fight and the leg covers both fighters. It grades itself after the card: a KO, TKO or submission at or before 1:00 of round 1 wins, whoever lands it; anything later loses. GONE IN 60 (one named fighter to win inside 60 seconds) was already there, so a slip with one of each can now be entered. It works in slips and same game parlays, shows in My Bets and on the fight night tracker, and counts toward Exposure as a bet on a short fight.',
    where: 'More › ＋ Add bet › leg › FIGHT GONE IN 60',
  },
  {
    id: '753', date: '2026-11-11', title: 'Lean Over and Lean Under, rebuilt as a ranked rack',
    text: 'The two lean lists were the last board views in the old rounded rows. Each fighter is now a bay in the same look as the fight cards: a cut-corner panel lit green for an over or red for an under, the rank as a large number down the left edge, the hexagon photo, and the confidence dial beside the lean. New in the middle of each bay is THE PLAY: the side, the line, the stat and the book to take it at, in large type, so you can read the bet without hunting for it. The chips run in one row across the bay and the book lines sit in a strip along the bottom with the pick\'s line lit gold. SLIM ROWS is now really slim: one line per fighter (rank, name, form, the play, EV, the lean), so a whole list fits on one screen; before, the chips stacked each slim row as tall as a full one. The phone has the same look. Nothing about the leans, ranks or numbers changed.',
    where: 'Board › ▲ Lean Over / ▼ Lean Under',
  },
  {
    id: '752', date: '2026-11-11', title: 'A fighter\'s card can lead with his TD under instead of a weak FP over',
    text: 'Lean audit, 13 graded cards. The lean on a fighter\'s card was the weak spot: when it was an FP over it hit 7 of 23 on the cards that save every stat, while TD unders hit about 8 in 10. So when the model has him FP over and TD under, and TD unders like his have the better record (15+ graded, and a book takes the under), his card now leads with the TD under and says why. His FP over stays on the board and in Best Picks, nothing is dropped and no lean changes side. Tested a card at a time on 6 cards: 77 right became 81 of 125, with 15 leans moved (8 right before, 12 after). That is a small sample, so the Rule Scoreboard keeps grading it. Model v82.',
    where: 'Board › fighter card › lean',
  },
  {
    id: '751', date: '2026-11-11', title: 'Add Bet takes "To Win Fight and Total Rounds"',
    text: 'Add Bet has a new bet type under Fight result: WIN + RNDS, the sportsbook market called "To Win Fight and Total Rounds" (Fanatics) or "Winner + Total Rounds". Pick the fighter, choose WIN + RNDS, then pick the total rounds from the list: Under or Over 0.5, 1.5, 2.5, 3.5 or 4.5. The line under the leg says what it needs, for example "wins, and the fight ends before 2:30 of R1". It grades itself after the card: the fighter has to win, and the fight has to end before the half-round mark for an Under or reach it for an Over (0.5 is 2:30 of round 1, 1.5 is 2:30 of round 2, and so on; a decision counts as the full fight, so it is an Over). A loss is a miss. A draw, a no contest, or a fight that ends exactly on the half-round mark is left for you to grade ✓/✗, since books treat those differently. It works in slips and same game parlays like any other leg, shows in My Bets and on the fight night tracker, and counts toward Exposure as a bet on that fighter (an Under also as a bet on a finish). On the phone, long result labels on slip legs now wrap instead of being cut off.',
    where: 'More › ＋ Add bet › leg › WIN + RNDS',
  },
  {
    id: '750', date: '2026-11-11', title: 'Easier to read, and Best Picks, Parlay Lab and My Bets match the board',
    text: 'From a full review of every screen. Two changes. First, the dim grey used for small labels and secondary text was too faint against the dark background: it is now a lighter blue-grey everywhere, so that text is easier to read (it now meets the usual 4.5 to 1 contrast guideline; about a quarter of the text on each screen was under it). Second, AI Best Picks and Parlay Lab now wear the same look as the board: panels with cut corners and a lit rule in their own colour (green overs, red unders, gold for your parlay, violet for synergy pairs), hexagon photos, squared tags, slanted confidence bars, headings in the display face, and a coloured rail on each row by confidence. A few of the smallest labels in those two views are slightly larger. Nothing here moves or glows, so it costs no speed. The same look reaches the top of Best Picks (SS Stacks, FP Targets) and My Bets: the Pulse tiles, the Post-Card Digest, Bet Check rows with a rail in their warning colour, parlay slips and the vs Board panels. The phone gets all of it too, cut corners included. The main tabs are now angled plates, every pop-up window (What\'s New, the Tape and the rest) has cut corners with a gold rule and its title in the display face, and the Tape\'s panels match. Nothing about the picks changes.',
    where: 'Everywhere (text colour) · AI Best Picks · Parlay Lab',
  },
  {
    id: '749', date: '2026-11-11', title: 'Rule Scoreboard and Challengers, rebuilt as holo consoles',
    text: 'The Archive\'s Rule Scoreboard and Challengers cards now use the holo look from the fight cards. Each card is a cut-corner console lit in its own status colour (blue on track, gold behind, red failing; early and waiting rules sit in a softer blue, not grey). The result, the hexagon and meter, sits on its own lit glass panel so it leads each card; row labels step back so the numbers stand out (live numbers in glowing blue, the promise in gold), PROMISED is the one gold row, and the small text is brighter. Each title sits on a lit header plate, the meter\'s two marks are full-height beams (white for the side to beat, gold for the promise on a solid gold tag), the numbers are bigger, and chrome corner brackets, glass day chips and a bolder verdict finish each card. The meter also shows the zone each rule has to clear: a gold striped band from the old side (50, or v55\'s 52) up to the promise, so you can see at a glance whether the fill has passed it. Rows light up when you point at them. The hit-rate ring sits inside a lit hexagon whose light runs round it on the laptop. Titles and numbers use the fight-card display face, the meter is slanted with a lit head, and the rows, day chips and verdict are cut-corner plates. Every row, number and colour is where it was.',
    where: 'Archive › Rule Scoreboard · Challengers',
  },
  {
    id: '748', date: '2026-11-11', title: 'Fights that may be off are flagged on your picks',
    text: 'Best Picks rows and Parlay Lab slip legs now warn when a fight looks shaky, for either fighter in it. ⚠ AT RISK (red) means every book pulled one corner\'s lines, so the fight may be off. ⚠ SHAKY (gold) means two or more books pulled some lines in that fight, which often comes before a late change. One void shrinks a pick\'em slip, so check the fight before building around it. Hover the chip to see which books pulled what. It reads the same Line Watch the fighter cards already use.',
    where: 'Best Picks rows · Parlay Lab › YOUR PARLAY',
  },
  {
    id: '746', date: '2026-11-11', title: 'Place a Parlay Lab slip as a bonus bet',
    text: 'YOUR PARLAY now has a BONUS tick between the stake and TO WIN boxes, the same choice Add bet gives you. Tick it when a bonus bet pays for the slip, type the TO WIN the book shows, and hit PLACE PARLAY. The slip saves with no stake (the ledger shows it as bonus), so nothing counts as risked and the whole payout counts as profit if it cashes.',
    where: 'Parlay Lab › YOUR PARLAY',
  },
  {
    id: '745', date: '2026-11-11', title: 'Scrolling is fast again',
    text: 'The holo updates made scrolling and pointing slow, most of all with a fight open. Fixed: scrolling and moving the pointer are back to the speed they had before the holo look. The pointer glare no longer makes the browser rework a whole card on every move. The scan lines move more cheaply. The turning rings, scan lines and VS pulse now run only on fights that are on screen, not on every fight on the card. Three small things changed to pay for it: the beam between the fighters only moves on the fight you are pointing at, the flowing lines in the fight banner and panel headings and the beam between Head-to-Head halves now stand still, and Probability Engine rows with a read keep their lit edge without pulsing. The glow behind the small history and chance bars is gone; the bars keep their colour.',
    where: 'Laptop and phone › Board, and any open fight',
  },
  {
    id: '744', date: '2026-11-11', title: 'Motion on the phone, and four effects that never ran',
    text: 'The phone now moves like the laptop. On fight cards the ring round each photo turns, the VS pulses, a line of light drifts down each card, the dial\'s tick ring turns and a High-confidence card has a light running round its outline. In an open fight the panels rise into place, lean cards have their scan line and verdict sheen, Probability Engine rows with a read pulse, and the headings blink and flow. The effects that need a mouse pointer (the glare, the tilt and rows lighting up) stay laptop only. Four effects described in the last two updates were not actually running on either device, because older rules that calm the board switched them off: the VS pulse, the beam down the centre column (laptop), the sheen across a verdict, and the power-on for lean cards. The power-on could also finish before a slow-opening fight had appeared. All four now run. Nothing about the picks changes.',
    where: 'Phone and laptop › Board, and any open fight',
  },
  {
    id: '743', date: '2026-11-11', title: 'The phone gets the holo look',
    text: 'The phone now matches the laptop. Fight cards are angular panels with a lit outline in the fighter\'s colour (teal favourite, orange underdog), a hexagon photo, the name in the display face, cut-corner projection tiles with their two gauges, and the confidence dial above the lean. Open a fight and every panel is a console in its own colour: lean cards with their dial, factor pips and verdict bar, Form vs Line, the Probability Engine, the Scenario Dial with its endings bar and round columns, the Fantasy Line Predictor with its range bar, the Stat Head-to-Head with its hit-rate dial, and the rest. The phone keeps the look but not the motion, to save battery on fight night: no scan lines, pulses or power-on, and the how-it-works notes stay open because there is no pointer to hover with. Same numbers and same leans.',
    where: 'Phone › Board, and any open fight',
  },
  {
    id: '742', date: '2026-11-11', title: 'Open fight, rebuilt as holo consoles',
    text: 'The Leans view of an open fight (laptop) now matches the new fight cards. The lean cards, Form vs Line, the Probability Engine, the Scenario Dial and the Fantasy Line Predictor (with Decision History, the Ending Report Card and What If) are cut-corner consoles, each with a lit outline in its own colour: green or red for a lean, cyan for the engine, violet for the dial and gold for the predictor. Headings and key numbers use the display face, the chance bars and the Fight Theater tracks are slanted, the script buttons are angled plates, and rows light up as you point at them. A soft glare follows your pointer across each console. Lean cards with a side have a slow scan line and a sheen across the verdict, Engine rows that carry a read pulse along their edge, the Fight Theater has a screen sweep, and the predictor\'s endings table draws each ending\'s chance as a small bar. The rest of the open fight follows suit: every other panel gets cut corners, the centre column\'s matchup, common opponents and trends sit in modules, and the fight\'s tabs are angled plates. When you open a fight its consoles now rise into place one after another. On lean cards with a side the confidence ring is a larger dial with a bright cap on its arc. In the other tabs the history bars are slanted and glow, rows light up as you point at them, and titles use the display face. Three small gauges are new. The Scenario Dial opens with one bar showing how the fight ends: each fighter\'s knockouts, submissions and decisions, sized by their chance. Each lean card shows its factors as a row of pips, green for and red against, with the count. Each predictor card has a bar marking his score in a loss, his line and his score in a win along the range to his ceiling. The Scenario Dial also draws when the fight ends as columns, one per round and one for a decision, and each lean\'s verdict has a bar showing how far the projection is over (green) or under (red) the line. Lean cards and predictor cards also tilt slightly toward your pointer. The Stat Head-to-Head panels join in: each stat is a duel console, his history in cyan and what the opponent allows in orange, with a moving beam and a gold hexagon between them. The hit rate against the line is now a dial (green at 60% or more, red at 40% or less, gold between), the gold line marker glows, and the newest fight is picked out. Every remaining panel of an open fight (Fight by Fight, the Matchup Analyzers, Career Data, the Archetype Learner, the Line Movement Timeline and the rest of the Models tab) now wears the same console shell, each in its own colour. The long how-it-works notes at the foot of each panel now fold to two lines; point at one to read it in full. Same numbers and same leans: nothing about the picks changes, and the phone is untouched.',
    where: 'Board (laptop) › open a fight › LEANS',
  },
  {
    id: '741', date: '2026-11-10', title: 'Fight cards, rebuilt as holo panels',
    text: 'The fight cards on the Board (laptop) are redrawn. Each card is now an angular panel with two cut corners and a lit outline in the fighter\'s colour, teal for the favourite and orange for the underdog, and a light sweeps across it when you hover. The photo sits in a hexagon with a slowly turning ring, and the name is set in a wide display face. The projection tiles are cut-corner readouts with the projection in large gold numerals. The lean now has a confidence dial beside it: a ring that fills to the lean\'s confidence, green for an over, red for an under and gold for a push, with the number in the middle (it replaces the thin confidence bar). The signal chips sit under a lit rule, and the book lines sit in a hatched tray across the foot of the card. Between the two fighters a beam runs down the centre with VS in a pulsing ring. Two small gauges are new: under the FP projection, a bar shows where it sits between his worst and best game, and under the SS line a bar shows how far the projection is over (green) or under (red) the line. The chips are squared-off tags, the book lines are tiles that lift when you point at them, each fight has its number ghosted under the VS, and a slow scan line passes down each card. The centre column of a closed fight now shows the matchup bars (strikes per fight, strikes absorbed and finish chance, side by side) that used to appear only when a fight was open. A soft glare follows your pointer across a card, the top corner glows in the lean\'s colour, the dial has a bright cap at the end of its arc, and High-confidence cards have a light running round their outline. Cards are a little taller than before. Same numbers and same leans: nothing about the picks changes, and the phone is untouched. The motion turns off if your system asks for reduced motion.',
    where: 'Board (laptop)',
  },
  {
    id: '740', date: '2026-11-10', title: 'Locks, rebuilt as a rack of cards',
    text: 'The five locks were five full-width rows with everything bunched on the left. On the laptop each lock is now a card in a row of five: the fighter and matchup, a confidence dial that fills to the lean\'s confidence, the prop with its line in large type, and the record and recent results under it. The card\'s edge and dial are green for an over and red for an under, and the slot number sits in the corner in gold with that slot\'s record. Clicking a card still opens the fight. On narrow windows and the phone the locks stay as rows with the new look. Same picks, same numbers: it changes no lean.',
    where: 'Best Picks › Locks',
  },
  {
    id: '739', date: '2026-11-10', title: 'Shorter fighter cards on the Board',
    text: 'On the laptop, the chips under a fighter\'s name used to stack in one narrow column while the space beside them stayed empty. They now run side by side across the card, under the name and the stat tiles. Nothing was removed: every chip, pill and line is still there. A fight is about a third shorter (roughly 555px to 370px at 1400px wide), so you see more of the card per screen and an open fight\'s details start sooner. The phone is unchanged. It changes no lean.',
    where: 'Board (laptop)',
  },
  {
    id: '738', date: '2026-11-10', title: 'UI glow-up 4: fixes from a sweep of every tab',
    text: 'A check of every tab on the laptop and the phone. Parlay Lab: the lit line no longer runs through "SLIP standing by". Best Overs and Best Unders: at laptop widths the header readouts broke inside themselves ("avg" over "55%"); they stay whole now. Correlated pairs: the "both %" chip sits at the right of its row instead of dropping to a third line. Calibration: the per-stat block is padded and its rate sits next to its dots. Text that was under 8px is now 8px. On the phone: the digest\'s killer chips wrap inside the card instead of running off the right edge, the MY SLATE bar on Picks takes two lines instead of three, and the ALL / NONE buttons on the section rails are icons so more section chips fit. It changes no lean.',
    where: 'Parlay Lab, Best Picks, Calibration, My Bets digest (phone), section rails (phone)',
  },
  {
    id: '737', date: '2026-11-09', title: 'The probability engine\'s R1 SS side is now a Challenger',
    text: 'A new Challenger takes the 🎲 probability engine\'s round 1 SS side at the board\'s R1 line when the engine is confident (62%+ either way once calibrated) and grades itself each card. Tested card by card on 621 settled R1 SS lines, those calls hit 100 of 150 (66.7%) against 55.7% for always-under, in both halves of the archive. The engine\'s FP and SS sides lost the same test, so they stay display only. It only grades until you promote it: nothing on the board changes.',
    where: 'Archive › Scoreboards › Challengers',
  },
  {
    id: '736', date: '2026-11-08', title: 'Main event and co-main R1 SS unders are now tracked',
    text: 'A new Challenger takes the round 1 SS under for both fighters in the main event and the co-main and grades itself each card. On 28 cards of posted R1 SS lines, unders hit 63% in main events and 71% in co-mains against 49% on the prelims, in both halves of the archive. SS, TD, FP, fight time and control showed no such slot effect. Track only: nothing on the board changes.',
    where: 'Archive › Scoreboards › Challengers',
  },
  {
    id: '735', date: '2026-11-08', title: 'Fight night recap glow-up',
    text: 'The Night Recap in 📺 Fight night gets the HUD look: corner brackets and lit top edges on the money tiles, a hit-rate ring on LEGS, a lit divider between BEST FIGHT and COSTLIEST, glass strips for ONE AWAY and the takeaways, lit meter cells in Legs by stat and glass rows for near misses. Same rows, same order, same colours. Looks only, on laptop and phone.',
    where: '⋯ More › 📺 Fight night',
  },
  {
    id: '734', date: '2026-11-08', title: 'Predicted TD lines sit closer to the books',
    text: 'The line predictor\'s takedown number now lets the opponent\'s TD defence take more off (70%, was 50%) and drops the +15% grappler and +5% vs-striker boosts, which double-counted what a fighter\'s own takedown rate already carries. Replayed on your last 9 cards, the average miss against the posted TD line fell from 0.40 to 0.33 after book calibration. The OFF FORECAST TD chip was refit for the new numbers. Board leans don\'t read this line, so they don\'t change; run Generate Predictions to see the new TD lines.',
    where: 'Archive › Predictions (TD column, ≋ BUILD)',
  },
  {
    id: '733', date: '2026-11-08', title: 'Body and leg strike unders are now tracked',
    text: 'Two new Challengers take the under on every posted body and leg strike line (PrizePicks first, else Underdog) and grade themselves each card. On the 74 lines since June, leg went under 29 of 39 and body 21 of 35, and a lean from each fighter\'s last 6 fights did worse, so these stay track only: nothing on the board changes.',
    where: 'Archive › Scoreboards › Challengers',
  },
  {
    id: '732', date: '2026-11-08', title: 'See how each predicted line was built, and where the model reads each division',
    text: 'Predictions rows have a ≋ BUILD button (or tap any stat number): it opens a strip per stat showing each stage of the predictor, from pace × minutes through style and form, how books priced him, win chance and rounds, the Time Machine blend, the market anchor and the book calibration, with the posted line marked, so you can see which stage opens the gap. Lines fill in from your next Generate Predictions. New in Scoreboards: the Division Heat Grid, the model\'s graded leans by weight class and stat, gold where it reads a division better than usual and chrome blue where worse.',
    where: 'Archive › Predictions (≋ BUILD) · Archive › Scoreboards › Division Heat Grid',
  },
  {
    id: '731', date: '2026-11-08', title: 'Point deducted bets grade themselves',
    text: 'After the card your laptop reads the fight\'s official ufc.com scorecard (the same reader that grades round spreads) and grades POINT DEDUCTED legs from it: the Point Deductions box under the cards and each judge\'s Point Deduct. column. It works on finishes too. A tap of ✓/✗ still wins, and a card that doesn\'t read stays for your tap.',
    where: 'Placed Ledger · Parlay Ledger',
  },
  {
    id: '730', date: '2026-11-08', title: 'Card week from your phone reports back faster',
    text: 'When you tap ▶ RUN ON LAPTOP, the laptop now sends your phone a fresh copy as soon as it picks the run up and again after each step (at most every 2 minutes), instead of at the next 15-minute sync. The phone watches for it: the pill at the top says "🗓 Card week update · tap to load", and a tap reopens Card week with the new steps ticked.',
    where: '⋯ More › 🗓 Card week',
  },
  {
    id: '729', date: '2026-11-08', title: 'Fight night grades faster',
    text: 'On card night your laptop now checks UFCStats every minute (was 2) and always reads a fresh copy of the fight pages, so a quick finish grades about a minute after UFCStats posts it. A graded fight also sends your full sync to the phone right away, and the laptop picks up ⚡ GRADE NOW within a minute. The Fight night footer no longer says "no live update" while your laptop is syncing.',
    where: '📺 Fight night',
  },
  {
    id: '727b', date: '2026-11-07', title: 'BetMGM in Add bet',
    text: 'Add bet\'s book list now has BetMGM (MGM in the fight night tracker).',
    where: '⋯ More › ＋ Add bet',
    open: '#addBetBtn',
  },
  {
    id: '727', date: '2026-11-07', title: 'Point deducted bets (and Caesars) in Add bet',
    text: 'Add bet\'s Fight result list now has POINT DEDUCTED: a Yes/No bet on the referee taking a point from either fighter during the fight. Like GOES THE DISTANCE, it picks the fight, not a fighter. The settled data doesn\'t record deductions, so it stays ○ GRADE after the card and you tap it ✓ or ✗ in the Placed or Parlay Ledger. Caesars is in the book list too (CZR in the fight night tracker).',
    where: '⋯ More › ＋ Add bet',
    open: '#addBetBtn',
  },
  {
    id: '726', date: '2026-11-07', title: 'Best Picks rows line up in COMPACT',
    text: 'With ▤ COMPACT on, every row in Best Overs and Best Unders is now the same height (64px), on both sides. The #1 and #2 rows and the HIGH and MED rows had their own padding, so their names, chips and line boxes sat 2-4px off, and a chip row that wrapped made its row taller. Now the name, the chip row, the line box and WIN/EV each start at the same spot on every row; the chips sit in a two-line box ending on the name\'s line (a longer chip row scrolls inside it, nothing is dropped). Looks only: no lean, rank, line or confidence changes.',
    where: 'AI Best Picks (laptop, ▤ COMPACT on)',
  },
  {
    id: '725', date: '2026-11-07', title: 'theScore Bet in Add bet',
    text: 'Add bet\'s book list now has theScore Bet, so parlays and singles placed there save to your ledgers like any other book (shown as TSB in the fight night tracker).',
    where: '⋯ More › ＋ Add bet',
    open: '#addBetBtn',
  },
  {
    id: '724', date: '2026-11-07', title: '✨ UI glow-up 4: today\'s new features in the HUD look',
    text: 'A pass over the features added today, looks only. The base-rate alarm over Best Picks is a bracketed amber bar, and each card in it shows two thin meters: its leans and always-under on the same legs. ⚠ WEAK OVER is hatched chrome blue so it stands apart from the book tags. The Parlay Lab\'s 📚 HISTORY line has a gold label and a meter on each pair (how often both hit, with a white tick at what they\'d do if unrelated). The Fight Theater has glass tracks with glowing fill heads and lit result pills, and on the phone each row is two lines so the meters are full width (they were about 10px wide). Challenger caveats from 716 read as a SKIPS pill under the description. The phone\'s ⚡ GENERATE ON LAPTOP status line is lit by state (gold done, blue running, grey failed). The Control and PrizePicks FP scorecard has the Report Card look. No lean, rank, line or confidence changes.',
    where: 'Best Picks, Parlay Lab, 🎬 Scenario Dial, Archive › Challengers and Learning Summary, phone Predictions',
  },
  {
    id: '723', date: '2026-11-07', title: '🕰 Scorecard for the Control and PrizePicks FP projections',
    text: 'Prediction Accuracy now grades the 720 projections for Pick6 Control and PrizePicks FP after each card: how far each sat from the posted line, its miss against what happened next to the line\'s own miss (gold when the projection beat the line), and a side record (projection 10%+ under the line: how often it went under; 10%+ over: how often it went over). It fills in from tonight\'s card on. Nothing reads these projections yet; this is how we\'ll know when something should.',
    where: 'Archive › Predictions › Learning Summary › 🕰 CTRL & PP FP PROJECTIONS',
  },
  {
    id: '722', date: '2026-11-07', title: '🛡 Updates can\'t freeze the extension any more',
    text: 'On 11-07 Chrome reloaded the extension while an update was still rebuilding it, hit half-written files and froze on "Error Loading Extension", so nothing fetched, synced or ran from the phone for hours. Now an update builds in a side folder and only swaps a finished, error-free build in, the extension waits to reload until the update is done, and the old committed build no longer lands on disk mid-update. At the end `npm run update` watches the phone site for up to 5 minutes and says whether the extension came back on the new code, is waiting for ↻ UPDATE READY, or isn\'t syncing at all (then Chrome needs a Retry or a reload at chrome://extensions).',
    where: 'Laptop: npm run update (and the automatic update)',
  },
  {
    id: '721', date: '2026-11-07', title: '⚡ Generate Predictions from the phone',
    text: 'The phone\'s Predictions panel now has ⚡ GENERATE ON LAPTOP. Tap it and your laptop runs Generate Predictions on its next sync (about 2 minutes) as long as Chrome is open there: it uses the analyzer tab if one is open, or opens one in the background. The new lines reach the phone on the sync after the run (tap 📱 Sync now to hurry it), and the line under the button says how the laptop\'s last run went.',
    where: 'Phone › Archive › Predictions › ⚡ GENERATE ON LAPTOP',
  },
  {
    id: '720', date: '2026-11-07', title: '🕰 Projections for Control and PrizePicks FP',
    text: 'Generate Predictions now also projects Pick6 Control (minutes) and PrizePicks FP with the Time Machine line model, so those legs show a model number like SS and FP do. Tested forward on past cards (each card predicted only from earlier lines): Control missed the posted line by 0.94 min vs 1.20 for the average line and 1.30 for his last-5 control, PrizePicks FP by 5.6 vs 7.3 (only 100 PP lines so far, so treat it as thin). Fight Time was tested too and didn\'t beat a plain average of both fighters\' fight lengths, so it isn\'t shown. Display only: no lean, Challenger or Signal Stack reads these two yet.',
    where: 'Ledger and slip rows on Control and PrizePicks FP legs',
  },
  {
    id: '719', date: '2026-11-07', title: '🕰 Predicted lines blend in the Time Machine model',
    text: 'Generate Predictions now blends every predicted SS, R1 SS, TD and FP line 50/50 with the Time Machine line model, a model trained on the lines books posted this year that reads both fighters\' last 5, last 3 and career numbers, rounds, layoffs and the win chance. Replayed on the 9 cards since September (each card predicted by a model trained only on earlier lines), the blend missed the posted line by less than the predictor alone on every stat and in both halves: SS 6.3 → 6.0 (DK 6.2 → 5.3), R1 SS 2.8 → 2.2, TD 0.44 → 0.40, FP 8.0 → 6.9. Each line\'s reasons say what the model said. Debuts keep the old number. Run Generate Predictions to get the new lines. The leans don\'t read predicted lines, so no lean changes; the two predictor Challengers, R1 SS / TD TARGETS and the Signal Stack do.',
    where: 'Predictions panel, and the projection on Best Picks rows',
  },
  {
    id: '718', date: '2026-11-07', title: '⚠ WEAK OVER gets style caveats',
    text: 'The ⚠ WEAK OVER tag now skips the matchups where those overs hit about as often as any over. TD overs aren\'t tagged for a big underdog or a high line when the opponent gives up a lot of takedowns (1.5+ per 15 minutes), and not for a high line when he\'s the favourite. FP overs aren\'t tagged for a high line when he\'s the favourite or a grappler (those went over 42-51%), or for a KO win last time when the opponent is a finisher. Each caveat held in all three eras of past fights. With them, tagged TD overs hit 19% on your 2026 lines (was 26%) and FP overs 27% (was 37%). SS is unchanged. It changes no lean.',
    where: 'Best Picks › ⚠ WEAK OVER, and the History read on fight panels',
  },
  {
    id: '717', date: '2026-11-07', title: '🎭 Fight Theater',
    text: 'The 🎬 Scenario Dial now has a FIGHT THEATER under its round-by-round strip. Tap ▶ PLAY and each fighter\'s SS, R1 SS and TD meters fill a round at a time toward his lowest posted line, on the same corrected scale as the 🎲 panel. At the final bell the right column lights green or red with the share of that script\'s 12,000 simulated fights that cleared the line. Pick another script (a KO, a decision, the distance) and play it again to see how the props win or lose that way. It changes no lean.',
    where: 'Open a fight › 🎬 SCENARIO DIAL › 🎭 FIGHT THEATER',
  },
  {
    id: '716', date: '2026-11-07', title: 'Challengers get style caveats',
    text: 'Nine Challengers now skip the fights where the matchup works against them, the way 715 does. Each caveat was kept only if leaving those fights out raised the hit rate in all three eras of past fights (2017-20, 2021-24, 2025-26) and didn\'t lower it on your 2026 lines. Big favourite TD over skips striking favourites (they went over only 20-33%) and finisher opponents. Out-reached wrestler TD over skips grappling opponents and strong takedown defence. Keeps shooting, lands few TD over skips strong takedown defence. 3″+ shorter SS under, older FP under, low non-win FP under and layoff FP under skip favourites (the win bonus props up FP). Layoff FP under also skips opponents who absorb 4.5+ SS a minute. 6′3″+ TD under skips tall grapplers. Out-grappled FP under skips finisher opponents. They change no lean.',
    where: 'Archive › Challengers, and the Promotion Board',
  },
  {
    id: '715', date: '2026-11-07', title: 'Big favourite R1 SS over Challenger',
    text: 'A new Challenger calls round 1 SS over for a big favourite (71%+ to win, about −250 or shorter) who isn\'t a heavy grappler (under 2 takedowns per 15 and under 30 seconds of control a minute over his last 5) facing an opponent who absorbs 4+ SS a minute and isn\'t a heavy grappler himself (his takedowns can slow round 1), both over the last 5. In about 15 years of rebuilt lines these went over 50-52% in every era against 44% for everyone, and 53% vs 44% on your real 2026 lines; grappling favourites went over only 37-45%, so they\'re left out. It earns a live record from tonight\'s card and changes no lean.',
    where: 'Archive › Challengers, and the Promotion Board',
  },
  {
    id: '714', date: '2026-11-07', title: '⚠ WEAK OVER tag',
    text: 'An FP, SS or TD over now wears ⚠ WEAK OVER when the fighter is a big underdog (35% or less to win), the line sits 10%+ above his last-5 average, or he won his last fight by KO. Overs like that hit 36% on your real 2026 lines against 46% without, 38% vs 45% on past fights since 2017 (every era), and 41% vs 59% on the board\'s own overs. Hover it to see which mark applies. The lean keeps its side, confidence and rank; the Chip Scorecard grades the tag after each card. R1 SS is left out (it didn\'t hold there).',
    where: 'Best Picks rows, and the HISTORY READ box on each fight panel',
  },
  {
    id: '713', date: '2026-11-07', title: 'Correlation Atlas in the Parlay Lab',
    text: 'When your slip has two legs from the same fight, a 📚 HISTORY line now shows how often that pair both hit in the 150 past UFC fights most like this one (similar odds, weight class, rounds, height and reach gaps, and both fighters\' pace, damage taken, wrestling, control, finishing and fight length), blended with every fight with that kind of favourite, at lines the Time Machine rebuilt from real posted lines. Green means the legs move together, red means they work against each other. Example: both fighters\' SS unders hit together about 39-42% of the time in history and 48% on your 2026 lines, well above the 33% a 3x 2-pick needs; one fighter\'s SS over with the other\'s SS under hit only about 15-19%. It changes no price on the slip.',
    where: 'Parlay Lab › YOUR PARLAY (2+ legs from one fight)',
  },
  {
    id: '712', date: '2026-11-07', title: 'Six Challengers found by the Rule Forge',
    text: 'The Rule Forge tried 2,846 rules on about 15 years of rebuilt lines, found them on 2007-2020 and kept only those that won again in 2021-24, 2025-26 and on real 2026 lines. Six now run as Challengers and earn a live record: opponent 6′3″ or taller (or a 77″+ reach) SS and R1 SS under; a fighter 6′3″+ TD under; out-grappled (opponent averages 16.5+ more seconds of control per minute) TD and FP under; out-wrestled (opponent lands 1.6+ more takedowns per 15) TD and SS under; a Pick6/UD/Betr FP line of 51.5 or lower under; and a fighter who scores little FP outside the win bonus FP under. It changes no lean.',
    where: 'Archive › Challengers, and the Promotion Board',
  },
  {
    id: '711', date: '2026-11-07', title: 'Three FP Challengers from the history check',
    text: 'The Time Machine now rebuilds FP lines too (Pick6, Underdog and Betr scoring, about 14,800 past fights). Three FP unders that beat the usual FP under rate (about 64%) now run as Challengers and earn a live record: big underdogs (+250 or longer) FP under (78% in history, 77% on 2026 lines), a fighter 5+ years older FP under (70%), and a fighter back after a year or more out FP under (67%). They call on a Pick6, Underdog or Betr line only, since PrizePicks scores FP on its own scale. It changes no lean.',
    where: 'Archive › Challengers, and the Promotion Board',
  },
  {
    id: '710', date: '2026-11-07', title: 'Challengers: 7 new from the history check, 3 retired',
    text: 'The Time Machine checked every Challenger against about 14,000 rebuilt UFC lines since 2007 with real closing moneylines. Seven reads that held up now run as Challengers on every card and earn their own live record: big underdogs (+250 or longer) SS under, big favourites (-250 or shorter) TD over, a wrestler giving up 4"+ of reach TD over, a fighter who shoots 5+ takedowns per 15 but lands only 1 to 2.5 TD over, a fighter 3"+ shorter SS under and R1 SS under, and a fighter 5+ years older SS under. Three that looked like luck on that check are switched off: Wrestler unders → over, Win-streak SS unders → over and Grappler vs grappler SS unders → over. The three TD overs are edges over how often TD overs usually hit (about 34%), so they can show LOSING at even money while still saying the TD under is weaker there. It changes no lean.',
    where: 'Archive › Challengers, and the Promotion Board',
  },
  {
    id: '709', date: '2026-11-07', title: 'Base-rate alarm over Best Picks',
    text: 'On pick\'em lines the under wins most of the time, so a stat can quietly do worse than just taking the under. When a stat\'s leans did worse than "always under" on the same legs on each of the last 2 graded cards, an amber ⚠ line now sits at the top of Best Picks with both cards\' numbers (its leans, always under, and how its overs went). The two agree on every under lean, so the gap is always that stat\'s overs losing: a hint to go lighter on those overs. It needs 3+ leans on that stat on each card and clears once a card brings it level. Today it shows R1 SS (5/9 vs 6/9 on Oct 31, 7/11 vs 8/11 on Oct 24). Hover a line for the details; the full table stays in Archive › Scoreboards › Base Rate Benchmark. It changes no lean.',
    where: 'AI Best Picks, top (only while a stat trails)',
  },
  {
    id: '708', date: '2026-11-07', title: 'Sharper target strips: pairs, R1 SS, FP and SS stacks',
    text: 'Four strips under Best Picks now follow what held up on your past cards. ⛓ CORRELATED PAIRS shows only FP under + opponent FP over, and only in the two shapes that paid: the two FP lines within 10% of each other with the under on the higher line (both hit 25/44, 57%), or 10%+ apart with the under on the lower line (98/188, 52%). Other pairs hit about 28%. The SS and TD partner legs are gone, because they hit 24% and 19%, below the 33% a 3x two-pick needs. A card can show fewer pairs. ◇ R1 SS TARGETS ranks unders in 5-round fights first, with a 5R tag (unders replay 17/26 → 19/26), and any column whose record is no better than the plain rate for that stat is muted with a "no edge yet" note. Right now that is the R1 overs (11/24 against 46%). ◆ FP TARGETS no longer lists unders on big FP favourites, whose FP line is 25%+ above the opponent\'s at the same book (those went under 45%, against 59% for any FP line). ⇈ SS STACKS shows its live record from your logged cards next to the old replay numbers. It changes no lean.',
    where: 'AI Best Picks › ⛓ CORRELATED PAIRS, ◇ R1 SS TARGETS, ◆ FP TARGETS, ⇈ SS STACKS',
  },
  {
    id: '707', date: '2026-11-07', title: 'Best Picks: fight time shows once per fight',
    text: 'Fight time is one bet per fight, but both fighters carry the line, so Best Overs could list the same FT OVER twice (Petroski #1 and Kondratavicius #2). Each column now keeps only the higher-ranked row for a fight\'s fight time, and the freed spot goes to the next pick. The board itself still shows both sides.',
    where: 'AI Best Picks › Best Overs / Best Unders',
  },
  {
    id: '706', date: '2026-11-06', title: 'UI glow-up 3: scorecards on the phone, tidier Archive tables',
    text: 'A sweep over today\'s new Archive sections and the scorecards around them. On the phone, the scorecard rows (Apex Unders, FP Target, SS Stack) squeezed five laptop columns into one line, so a fighter and his line showed as a single letter; each row now reads as a small card with the detail under the name and the result on the right. On the laptop those lists hold to a readable width instead of spreading a row across the whole screen, and the Base Rate Benchmark\'s tables keep their columns together, with the SIDE and PICK EDGE tiles green or red by sign. The Challenger meters line up with their card\'s edges, the Promotion Board\'s intro lines up with its list, and the small ✓ / ✗ reason chips on Best Picks are a size bigger. It changes no lean.',
    where: 'Archive › Scoreboards (phone and laptop); Best Picks rows',
  },
  {
    id: '705', date: '2026-11-06', title: 'New Challenger: no lean → under (SS, FT, CTRL)',
    text: 'The Base Rate Benchmark showed that where the model has no lean, the under still won: on the six cards since Sep 26 those legs went under 61% for SS, 63% for fight time and 73% for control. A new Challenger tracks that from Saturday on: wherever the model has no lean on SS, FT or CTRL, it takes the under at the highest line a book takes it at (FT once a fight). R1 SS (55%) sits below the 2-pick breakeven and TD had too few legs, so they\'re left out. It is graded with the other Challengers in the Archive. It is marked TRACK ONLY on the Promotion Board: promoting a source pushes an existing lean, and these legs have none, so if it holds up, turning it into leans would be its own tested model change. It changes no lean.',
    where: 'Archive › Scoreboards › Challengers and Promotion Board',
  },
  {
    id: '704', date: '2026-11-06', title: 'Base Rate Benchmark: the model against always-under',
    text: 'On pick\'em lines the under is the default winner, so a hit rate alone says little. Archive › Scoreboards › Base Rate Benchmark grades the model against two plain bars, per stat and per card. SIDE: its leans against taking the under on the same legs. The two agree on every under lean, so only its overs can make a gap, and an over has to hit more than half the time to earn it. PICK: its under leans against every posted line\'s under on the same cards, which asks whether it chooses better unders than the pile. There\'s also how the legs it passed on went. The per-stat reads in the snapshots start on Sep 26, so it begins with six cards: the model picks clearly better unders than the lines (TD and R1 SS most), and its overs are where it gives ground (FP overs about 40%). It changes no lean.',
    where: 'Archive › Scoreboards › Base Rate Benchmark',
  },
  {
    id: '703', date: '2026-11-06', title: 'Chip Scorecard: does each Best Picks chip point the right way?',
    text: 'The Best Picks rows carry a lot of chips: ▲ HIGH LINE, 🏟 APEX, ⚠ PROJ SAYS, ⚠ NEEDS ROUNDS, THIN OVER, ⬇ corr, 🎙 and 🔎 marks, ★ TOP PICK and more, about 35 in all. Most were never graded on their own. From now on each board saves which chips its rows showed, up to the first bell, and once the card settles Archive › Scoreboards › Chip Scorecard grades every chip against the legs that didn\'t wear it on the same side and stats. Each chip says which way it should point (a warning should mark legs that hit less), and the read is KEEP when it does, BACKWARDS when it points the wrong way, SIGNAL for an info chip that turns out to tell something, NOISE after 40+ legs with no gap (a drop candidate), else WATCH or THIN. The bar is strict because so many chips are tested at once. Logging starts with Saturday\'s card, so the first grades land Sunday. It changes no lean, rank or chip.',
    where: 'Archive › Scoreboards › Chip Scorecard',
  },
  {
    id: '702', date: '2026-11-06', title: '🏟 APEX caution chip on TD, CTRL and FT unders',
    text: 'Cards at the Meta APEX (25 ft cage, 30 ft elsewhere) see more takedowns and control and longer fights. On the books\' own lines from April to October, TD unders hit 63% there against 71% on other cards, CTRL 59% against 68% and FT 48% against 58%. So on an Apex card, a TD, CTRL or FT under now wears a coral 🏟 APEX chip on the fighter and on its Best Picks row, with those numbers in the hover. It is a caution, not a rule: the model\'s own TD unders held up there (15 of 18), so the lean keeps its side. The Archive\'s new 🏟 Apex Unders section grades every flagged under against the same unders on other cards, card by card, so you can see whether the chip earns its place. The background now reads each card\'s location, used for this chip only. Saturday\'s Cortes Acosta vs. Walker card is at the Apex. It changes no lean.',
    where: 'Fighter chip row and Best Picks rows (Apex cards only); Archive › 🏟 Apex Unders',
  },
  {
    id: '701', date: '2026-11-06', title: 'UI glow-up 2: Scenario Dial on the phone, Dossier polish',
    text: 'A second sweep, mostly over what shipped today. On the phone the Scenario Dial was squeezed into each fighter\'s 162px column twice: one ending chip per line, the build list\'s chances on top of the leg names and the table cut to three columns. It now shows once across the open card, and its table lists both fighters\' lines under a name row. Lean panels on the phone show their whole read instead of a small box cut mid-line. In the Dossier, tonight\'s line sits beside the bars instead of on the newest bar\'s number, past events read "Moicano vs. Duncan" and books show full names, and the Tape keeps its numbers next to their labels. The Scenario Dial\'s round strip shows a dim dash for a round the script never reaches (it said 0.0), and the Fantasy Line Predictor\'s ending tables fit a narrow panel on the laptop. It changes no lean.',
    where: 'Open fight › 🎬 Scenario Dial; 🪪 Dossier; phone lean panels',
  },
  {
    id: '700', date: '2026-11-06', title: 'Scenario Dial: round by round, market vs record, build for this script',
    text: 'Three adds to the 🎬 Scenario Dial. ROUND BY ROUND: under the story, each fighter\'s strikes and takedowns in every round for the script you tap (a round the fight never reaches counts 0, so a KO script fades late). MARKET VS RECORD: when DK\'s method prices set the endings, a chip carries a small ▲ or ▼ when DK prices that ending 10+ points above or below what the two records say (hover for both numbers). BUILD FOR THIS SCRIPT: pick a script and it lists the best same-book 2- and 3-leg combos of posted lines that lean 60%+ the same way in it, with their joint chance in that script and across all fights (FP unders only on the favourite; no FT or CTRL). It changes no lean.',
    where: 'Open a fight › 🎬 SCENARIO DIAL',
  },
  {
    id: '699', date: '2026-11-06', title: 'Scenario Dial: YOUR BETS in every script',
    text: 'The 🎬 Scenario Dial now lists your open bets on that fight: straight bets from the Placed Ledger and every open slip from the Parlay Ledger with a leg on it. Each one shows its chance to cash across all simulated fights, then when the fight ends the way you tap (WALKER KO, DISTANCE, and so on), so you see which endings sink your card before it starts. Result bets (ML, ITD, decision, rounds, KO or SUB + round, gone in 60, goes the distance, MOST SS and MOST TD) are read straight off how each simulated fight ended. For a slip it is the chance its legs on this fight all land; legs on other fights are counted beside it, not priced. Bets the simulation can\'t grade (round spreads, typed bets) show greyed. It changes no lean.',
    where: 'Open a fight › 🎬 SCENARIO DIAL › YOUR BETS',
  },
  {
    id: '698', date: '2026-11-06', title: 'TD lean: a mislabelled reason removed',
    text: 'The takedown lean had a reason saying "Opponent has strong TD defense" (or weak) that was really reading the fighter\'s own takedown defence, and it moved the lean by half a point. His own defence has nothing to do with how many takedowns he lands: on 427 past TD lines the over hit 29-34% whatever his own defence was, the same as the 31% for all lines. That reason is gone. The opponent\'s real takedown defence still counts, as before. A few TD leans that sat right on a threshold can change side or tier. Model v81: press Generate Predictions after updating.',
    where: 'Board · TD leans',
  },
  {
    id: '697', date: '2026-11-06', title: 'New Challenger: grappler vs grappler SS',
    text: 'A Challenger from the style matchup test. When both fighters are tagged grappler and the board leans SS under, it calls the over. Of every style pairing (striker, grappler, balanced) on 13 cards, only this one held in both halves: those SS lines went over 60% and 59% of the time, against 48% and 38% for all SS lines, and the board\'s unders there went 29–34. Like every Challenger it is graded as cards settle and never moves a lean by itself. When it disagrees with the board it shows in the ⚑ CHECK chip and the ≡ stack. Moneylines are also now saved over time, so Market Ripple can be tested once a few cards are in.',
    where: 'Archive › Challengers; ⚑ CHECK and ≡ chips on fighter cards',
  },
  {
    id: '695b', date: '2026-11-06', title: 'Signal Stack: how many reads back the lean',
    text: 'Fighter cards have a new ≡ chip that counts how many of the analyzer\'s other reads side with the board\'s lean on a stat. Those reads are every Challenger, the line predictor\'s number when it sits 8%+ off the line, the scout reads and the breakdowns. "≡ TD ▼ 3/3" means three reads have something to say on his takedown under and all three agree. Each lit cell is one read: gold agrees, red disagrees. The chip is gold when every read agrees and red when none do, and +1 means another stat has reads too. Hover it for every read on every stat, plus the record so far: how the board did when a Challenger agreed with it and when one went against it. That record grows each card. Display only: it changes no lean.',
    where: 'Board · ≡ chip under a fighter\'s name',
  },
  {
    id: '695', date: '2026-11-06', title: 'Fighter Dossier: everything on one fighter in one window',
    text: 'Every fighter card has a gold 🪪 DOSSIER chip. It opens one window with what the analyzer knows about him, which used to be spread over a dozen chips and panels. At the top are six tiles: his arc from the brain, his Tapology schedule, the fight\'s KO risk, his pace fade, the model\'s record on him and your record betting on him. Below them are his last 10 fights as bars against tonight\'s line (green above, red below) for strikes and takedowns, plus control and fight minutes. Then comes every past prop line the books posted on him, graded (over–under, how far he beat or missed the line on average, his last line and what he did), and every bet you placed on him, singles and slip legs, with ✓ or ✗. His tape and the brain\'s notes finish it. Works on the laptop and the phone. Display only: it changes no lean.',
    where: 'Board · 🪪 DOSSIER chip on any fighter card',
  },
  {
    id: '694', date: '2026-11-06', title: 'Scenario Dial: real finishing bursts and DK\'s ending odds',
    text: 'The 🎬 Scenario Dial is more realistic in two ways. First, a fighter who finishes the fight now lands like it: he bursts in the round he finishes in, a KO winner shoots fewer takedowns, and a submission winner lands a few fewer strikes. Before, the dial gave KO winners about 27 strikes when real KO winners averaged 41; now it says about 35, and their takedown overs drop from 30% to 17% (real: 19%). Second, how often each script happens (KO, SUB, decision, each round) now comes from the same table as the fantasy predictor: DK\'s round and method prices when posted, else DK\'s method prices, else the fight-time line. Without them the dial called the distance 46% of the time when it really went 39%. The header says where the endings came from. Display only: it changes no lean.',
    where: 'Open a fight › 🎬 SCENARIO DIAL',
  },
  {
    id: '693', date: '2026-11-06', title: 'UI glow-up: nothing cut off',
    text: 'A sweep of the board, open fights, My Bets and the Data views on a laptop and the phone. On a laptop window around 1400px wide, an open fight\'s W.Avg, FV and EV now show in full, a closed card\'s lean badge no longer runs under its ▼, and ⚙ stays on the tab row. The Probability Engine and Scenario Dial tables fit a narrow panel, so UNDER, READ, ± and SIDE show. An open fight\'s line-tile strip no longer has a dark block at its right end. On the phone, every lean panel\'s ▲ ▼ buttons sit under the book chip instead of running off the edge, the CARDS chips in the post-card digest have their text centred, My Slate\'s ▲ sits on its title line (no empty band), the jump bar over My Bets is solid, and a long sync message in the header ends in "…". It changes no lean.',
    where: 'Board, open fights, My Bets, Data; on the phone too',
  },
  {
    id: '692', date: '2026-11-06', title: 'Add bet: same game parlays, MOST SS and MOST TD',
    text: 'Tick SAME GAME PARLAY in ＋ Add bet for a FanDuel SGP or SGP+. Legs group by fight on their own, and each fight gets a PRICE box for the price the book quoted for that game (+421 and so on). The window shows what the prices make together and on your stake; TO WIN is still what\'s saved, since the book\'s total can include a boost. In the Parlay Ledger the slip reads SGP or SGP+ and lists each game\'s legs under its price, and if every leg of one game is voided it drops at that game\'s own price. The Props list also has MOST SS (most significant strikes) and MOST TD (most takedowns): no line, the fighter just has to out-land his opponent. They grade from both fighters\' counts; a tie loses, and a slip leg that tied can be graded by hand. It changes no lean.',
    where: 'More menu › ＋ Add bet › SAME GAME PARLAY, and the stat list', open: '#addBetBtn',
  },
  {
    id: '691', date: '2026-11-06', title: 'Open fights line up again',
    text: 'Opening a fight could leave a big empty gap under one fighter: his line tiles, leans and everything below them sat far lower than his opponent\'s, by as much as several screens when one side had many more lean panels. Both fighters\' tops now take the same height, so the line tiles, LEANS — THE PLAY and the head-to-head rows start on the same line on both sides, the way closed cards already do. Laptop board only; the phone was not affected. It changes no lean.',
    where: 'Board · click a fighter to open the fight',
  },
  {
    id: '689', date: '2026-11-04', title: 'Archive: how each model version did',
    text: 'A new Model Versions table in the Archive shows each model version\'s record on the cards it ran, from its last Best Picks board before each card, split into overs and unders. When two versions both left a board on the same card, the head-to-head column counts the legs where they took opposite sides on the same fight and line, and who won them. That is the fair comparison, since cards swing far more than versions do. A gold ⚠ line appears if the newest version is losing to the one before it. Hover a row to see its cards. It changes no lean.',
    where: 'Archive · Scoreboards · Model Versions',
  },
  {
    id: '688', date: '2026-11-04', title: '◆ CHANGED: what moved since you last looked',
    text: 'Each device now remembers the leans it showed you. When you come back, a fighter whose FP, SS, R1 SS, TD, FT or CTRL lean switched side (⇄), or moved 5 or more points of confidence (▲ ▼), gets a gold ◆ CHANGED chip with the stat beside it. Hover or tap it to see each change, from what it was to what it is now, and when you last looked. The chips stay until you next open the analyzer, and the laptop and the phone each keep their own. It changes no lean.',
    where: 'Fighter cards · in the chip column, under the tape chip',
  },
  {
    id: '685', date: '2026-11-04', title: 'Challengers: WINNING has to beat luck',
    text: 'With 40-odd Challengers graded side by side, a few would look like winners by luck alone. They are now judged together: a Challenger keeps WINNING only if its lead holds up once every Challenger\'s record is counted (a 10% false-discovery rate). One that is ahead but doesn\'t clear that shows LUCKY? and can\'t be promoted on the Promotion Board yet. A promoted Challenger now also switches itself off when its last 10 cards hit 50% or less (20+ legs), the way the flip rules do, and back on at 55%. You get a ⚙ note when it happens. One you took out by hand stays out. Model v80; with nothing promoted the leans are the same as before.',
    where: 'Archive · Scoreboards · Challengers and Promotion Board',
  },
  {
    id: '684', date: '2026-11-04', title: 'Parlay Lab: what slip size has done for you',
    text: 'Once a slip in Parlay Lab has 4 or more legs, a quiet 📉 YOUR SLIP SIZES line under it shows what your 4+ leg slips and your 2-leg slips have done in the Parlay Ledger: how many cashed and what they made or lost on what you staked. It only shows while your own ledger says the 4+ leg slips lost money and did worse than 2-leg slips on both its older and newer halves, and it goes away if that stops being true. Hover it for the returns by half and your 3-leg slips. It changes nothing on the slip. The numbers refresh each time the Parlay Ledger is opened.',
    where: 'Parlay Lab · under YOUR PARLAY (phone: Parlay)',
    open: '.tab-btn[data-view="parlaylab"]',
  },
  {
    id: '683', date: '2026-11-03', title: 'Phone: the card on one screen',
    text: 'Through card week the phone\'s Board opens on a ⏱ CARD DAY panel (CARD IN 4 DAYS, TOMORROW, CARD DAY). It shows whether the last card was graded, the top 3 🔒 locks (with ✓ / ✗ as their fights finish), the lines on your leans that moved since yesterday (BETTER when the move made your side cheaper, WORSE when it made it dearer), and the leans tagged ⏱ BET NOW. A ⏱ on a lock means that lock is BET NOW too. Tap a row to open that fight. Tap the header to fold the panel to one line; it remembers. ⚡ All picks opens Picks. It uses the same locks, tags and line history as Picks and Line Movers, and moves no pick.',
    where: 'Phone · top of the Board in card week',
  },
  {
    id: '681', date: '2026-11-03', title: 'Best Picks: stat record at a glance',
    text: 'A 📊 STAT RECORD line under the locks shows how the model\'s calls did on the last 10 graded cards, by stat and side (TD ▼, SS ▼, FP ▲ …). Gold: 60% or better on 8 or more calls. Grey: under 50%, or too few calls to read. These are the records behind the WIN % on each pick. Checked on 9 past cards: board picks in a gold cell hit 62% (29 of 47) on the next card, in a grey cell 43% (15 of 35). Hover a cell for its record. It moves no pick.',
    where: 'Best Picks · under 🔒 LOCKS',
    open: '.tab-btn[data-view="bestpicks"]',
  },
  {
    id: '680', date: '2026-11-03', title: 'Top bar: was the last card graded?',
    text: 'A 📝 LAST CARD chip in the top bar says whether the last card made it into the brain. NOT GRADED (gold) means the recap is written but no Claude has turned it into the card note and lessons yet; click it on the laptop to copy "grade the card" and paste that to Claude. RECAP PENDING means the results are still settling; a click writes the recap now. ✓ GRADED (blue) shows for three days after the card is graded, then the chip goes away until the next card. The phone shows the same state. It reads the brain\'s card notes, which the laptop pulls every 15 minutes.',
    where: 'Top bar · 📝 LAST CARD',
  },
  {
    id: '679', date: '2026-11-03', title: 'New Challengers: knockout risk on FT',
    text: 'Two new Challengers read each fight\'s chance of ending by KO/TKO: what each fighter has absorbed over the last 3 years (knockdowns, KO losses and head strikes, recent fights counting most) against the other\'s KO wins and knockdowns. The weights come from every UFC fight from 2015 to mid-April and were checked only on the fights since. On FT lines of 10 minutes or more, fights under a 25% chance went over 49 of 73 times (67%, against 52% for any FT over), and fights at 32% or more went under 26 of 41 (63%, against 48%). Both held in the older and the newer half of the 27 cards. Shorter FT lines showed nothing, so they are left out. They are Challengers, so they never move a lean: they are graded as cards settle and show a ⚑ CHECK when the model\'s FT lean says the other side. With Saturday\'s lines as they stand, five 12.5-minute FT lines get an over call; the high-risk fights all sit at 7.5, so none of them fire.',
    where: 'Archive › Challengers · ⚑ CHECK on fighter cards',
  },
  {
    id: '678', date: '2026-11-03', title: 'New Challenger: Pace Fade Index on SS',
    text: 'A new Challenger reads how much of a fighter\'s striking lasts past round 1: his strikes per minute after round 1 over his round-1 rate, across his last 5 fights that reached round 3. Below 0.8 his volume dies late, and in a 3-round fight it calls his SS under. On 44 past cards those SS unders hit 47 of 67 (70%), against 59% for any SS under, and it held in both the older and the newer half. It is a Challenger, so it never moves a lean: it is graded as cards settle and shows a ⚑ CHECK on a fighter card when the model leans over. Nobody on Saturday\'s 3-round fights falls under 0.8.',
    where: 'Archive › Challengers · ⚑ CHECK on fighter cards',
  },
  {
    id: '676', date: '2026-11-03', title: 'Records read the leans from before the first bell',
    text: 'The analyzer saves its leans and the board once a day through fight week, and nothing stopped a save once the fights had begun. Now that the laptop re-renders by itself, the last three cards each got one save during or after the card, and everything that takes "the last save" (the WIN % cells, the calibration, fighter records, brain weights, rule checks, the night recap) graded that one instead of the leans you could have bet: 16 of the Moicano card\'s picks and 20 of UFC 333\'s differed. Those saves now drop out, and no new save is made once a card starts. Each save also keeps the card\'s real date and the books\' first-bell time, since the date it carried was the day it was saved. On the last 14 cards the model\'s record moves from 56.0% to 55.0% and the WIN % numbers barely move. The 🔒 Locks record already froze at 21:00 UTC on fight day; it now reads the card\'s date to find that day, so the Moicano card shows 10-31, not 11-01.',
    where: 'Archive · Calibration · Best Picks › 🔒 Locks',
  },
  {
    id: '675', date: '2026-11-03', title: 'A fighter\'s lean leads with the stat that hits (model v79)',
    text: 'Each fighter\'s main lean used to be his FP lean whenever a book took that side. Over the last 14 cards those FP leans hit 49%, while SS, TD and FT unders that got the main spot hit 80%. Now an SS, TD or FT lean on the same side leads when its stat and side have the better record (the WIN % cells) and at least 15 graded leans behind it. The side never changes, only which stat carries it, and the lean\'s first reason says why ("Leads with SS: …"). Tested a card at a time on the 6 cards that keep every stat\'s lean: 57.8% to 60.8%. Best Picks already ranks every stat, so the board itself is unchanged; the fighter cards, the LEAN OVER and LEAN UNDER lists, and the lean history move. Hit Generate Predictions once after updating.',
    where: 'Fighter cards · LEAN OVER / LEAN UNDER',
  },
  {
    id: '674', date: '2026-11-03', title: 'Grading fixes: same-surname bouts and scout reads',
    text: 'Two grading bugs from the 10-31 card are fixed. Santos vs. Santos was settled with both fighters getting the same numbers, so Yana Santos carried Luana\'s takedowns, fantasy points and win. The settle no longer matches a fighter by surname alone when two fighters on the card share it, and this update settles any card from the last three weeks with such a bout once more, from its final pages. Scout reads and breakdown leans were graded once, on fight night, and never again, so a fight read after round 2 or a half-posted page stayed wrong after the archive was put right. They now follow the archive for a week after the card. On 10-31 the scout record moves from 16–7 to 18–5.',
    where: 'Archive › Scout record, Breakdown leans',
  },
  {
    id: '673', date: '2026-11-03', title: 'Betr Sportsbook and Novig in Add bet',
    text: 'Add bet\'s book list now has Betr Sportsbook and Novig. The old Betr choice is now called Betr Fantasy, so pick\'em slips and sportsbook bets stay apart in the ledgers and in the night recap\'s by-book rows.',
    where: '⋯ More › ＋ Add bet',
    open: '#addBetBtn',
  },
  {
    id: '672', date: '2026-11-02', title: 'You vs the Board + Miss Autopsy, lit',
    text: 'The Archive\'s You vs the Board and Miss Autopsy sections get the Report Card look: glass tiles with corner brackets and a lit top edge, a faint grid behind the hit-rate chart with both lines softly glowing, lit-line labels, glass table rows, and segmented glowing bars for each miss cause. Same rows, same order, same colours, same numbers.',
    where: 'Archive › You vs the Board, Miss Autopsy',
    open: '.tab-btn[data-view="archive"]',
  },
  {
    id: '671', date: '2026-11-02', title: '🔒 Locks with receipts',
    text: 'Best Picks opens with a 🔒 LOCKS strip: the model\'s five most confident leans that a book will actually take, one per fight, with the book and line. Each lock shows its receipts: the lock record on past cards with a bar per card, that slot\'s record under its rank, the record of every past lean with the same stat, side and confidence (gold when it has won more than lost, grey when not), and the last locks on the same prop with ✓ or ✗. On 17 past cards the locks hit 55 of 85 (65%), against 55% for every lean on the board and 49% for Best Picks\' top 5 in the order shown. On fight night each lock shows its result as the fight ends. Tap a lock to open the fight. Display only: the leans are unchanged.',
    where: '⚡ AI Best Picks › 🔒 LOCKS (phone: Picks)',
    open: '.tab-btn[data-view="bestpicks"]',
  },
  {
    id: '670b', date: '2026-11-02', title: 'Scenario dial',
    text: 'Each open fight has a 🎬 SCENARIO DIAL under the 🎲 engine. Tap how the fight ends (either fighter by KO, SUB or decision, goes the distance, finished in round 1) and every posted line shows its chance of going over in that script beside its chance across all fights, with the story of that script: the round it ends, and each fighter\'s strikes, takedowns and control. It plays the fight 12,000 times with the same simulation the engine and Parlay Lab use. Control comes from the matchup (his rate against what this opponent gives up), which beat his own rate alone on 4,227 past fights. Display only: the leans are unchanged.',
    where: 'Open a fight › ALL or LEANS › 🎬 SCENARIO DIAL',
  },
  {
    id: '670', date: '2026-11-02', title: 'Prop Radar TREND view',
    text: 'The Prop Radar has a LEANS / TREND switch. TREND turns the grid into a card-wide trend map: each cell shows how many of the fighter\'s last 5 fights went over the line on the board now (4/5), green when 4 of 5 went over, red when 4 of 5 went under, lit when all 5 did. An arrow marks a fighter whose last 3 fights climbed (↗) or fell (↘) each time, by a quarter of the line or more. Hover a cell for each fight\'s number. Display only: the leans are unchanged. The switch is remembered.',
    where: 'Status strip › PROP RADAR › TREND',
  },
  {
    id: '669', date: '2026-11-02', title: 'PrizePicks keeps to UFC',
    text: 'With no UFC on the PrizePicks board, the page reader picked up whatever sport was showing and saved an NFL player (Caleb Williams, Fantasy Score 20) as a fighter. It now reads nothing when there is no MMA tab, keeps only rows on the UFC card, and the stray NFL row is cleared when the extension loads.',
    where: 'Extension popup › PrizePicks',
  },
  {
    id: '668', date: '2026-11-02', title: 'Correlated Pairs pick the best partner leg',
    text: 'Each pair now tries the underdog\'s FP over next to his SS and TD overs and keeps whichever is likelier to land with the favourite\'s FP under. The FP over cashes on a win or a finish without needing volume (Erosa KO\'d Lee in round one with 16 SS: SS 34.5 missed, FP 68.5 hit). On 427 past Pick6 fights the FP pair hit 34%, SS 25%, TD 20%; picking the best of the three beat the old SS/TD choice in both halves of the cards (top 5 per card 38-42% against 23-32%). The SS/TD chances were too high above 30% and now read lower. Each row lists the other legs\' chances, and FP rows show how often the underdog wins by finish.',
    where: 'Best Picks › ⛓ CORRELATED PAIRS',
  },
  {
    id: '667c', date: '2026-11-01', title: 'Corrections land without pressing Settle',
    text: 'For 60 hours after a card, the laptop re-reads its finished fight pages every 30 minutes and saves any fix. That only happened inside a settle, though, and once the live window closed (28 hours) nothing ran a settle on a fully graded card, so corrections waited for you to press ⚡ Settle from UFCStats. Now the re-check also runs when the extension loads or updates and on the hourly tick. On Moicano vs. Nolan this puts right Reese vs. Gall and Santos vs. Santos, which read as no contests, so the Zach Reese KO + R1 bet grades (a loss: Reese won on the cards).',
    where: '⋯ More › 📺 Fight night · My Bets › Placed Ledger',
  },
  {
    id: '667b', date: '2026-11-01', title: 'Fight night recap: WON beside PROFIT',
    text: 'TOTAL BET\'s Placed, Parlays and Combined boxes now show WON (what your winning bets paid back, stake included) above PROFIT (WON minus every graded stake), so you can see both. Moicano vs. Nolan: won $1,797.24 for a $787.41 profit.',
    where: '⋯ More › 📺 Fight night › NIGHT RECAP',
  },
  {
    id: '667', date: '2026-11-01', title: 'Fight night recap: total bet, and a fuller night in review',
    text: 'NIGHT RECAP now opens with TOTAL BET: what you put on straight bets (Placed Ledger), on slips (Parlay Ledger) and both together, each with its count, what it netted and its ROI (or what is still open). Below the record and best and worst bet it names the BEST FIGHT and the COSTLIEST one, then a few TAKEAWAYS the night\'s numbers back (the stat that carried you, the one that sank, overs against unders, how much of the profit one bet made, how many slips cashed). LEGS BY STAT shows each stat\'s record on a meter with overs and unders under it, and BY BOOK shows bets, staked and net per book. Also fixed: RE-GRADED listed the same correction two and three times (Santos DEC win, Erosa KD, Lee CTRL). Those were rows with no line on them; the settle corrected them but never saved the fix, so it found them again every 30 minutes. They save now, and each correction shows once.',
    where: '⋯ More › 📺 Fight night (once every fight has a result)',
  },
  {
    id: '666', date: '2026-10-31', title: 'Fantasy predictor: strikes get their own box',
    text: 'Underdog, Pick6 and Betr pay 0.2 for every strike landed and 0.2 more for each significant one, so the strikes that aren\'t significant count too. The predictor already scored them, but out of sight: in WHAT IF they rode along with SS at a fixed ratio. Now WHAT IF has its own STR box (all strikes landed, SS included) and a REV box (reversals, 5 each), and under the UD·P6 number it shows the sum term by term: 0.2 × STR + 0.2 × SS + 0.03 × control seconds + 5 × TD + 5 × REV + 10 × KD + the win bonus. STR starts at his own estimate and follows SS and CTRL until you type your own. The estimate (and every ending in the predictor) now comes from his own fights: so many non-significant strikes per SS plus so many per minute of control, since ground and pound and clinch work pile them up. PrizePicks keeps its own scoring (significant strikes only, no control).',
    where: 'A fighter\'s DETAILS › Fantasy line predictor › WHAT IF',
  },
  {
    id: '664', date: '2026-10-31', title: 'Why I took it: tag your bets, see which reasons win',
    text: 'Every bet can now say why you took it: MODEL, BREAKDOWN, SCOUT, LINE VALUE, FADE, GUT or HEDGE (pick more than one if it fits). Tap ＋ WHY beside a leg in the Placed Ledger or on a slip in the Parlay Ledger, or use the new WHY chips in ＋ Add bet. A slip\'s tags count for each of its legs. A new My Bets section, Why I Took It, grades each reason once its bets settle: how often its legs hit against your own overall hit rate (not 50%), with a verdict once a reason has 12 settled legs, plus what the bets carrying it made. To keep it honest, only tags set while a bet is still open count. A tag added after the result is shown with a * and kept out of the record, so tag before the fight. Works on the phone too; a tag set there reaches the laptop on its next sync.',
    where: 'My Bets › Placed Ledger and Parlay Ledger (＋ WHY) · ＋ Add bet · My Bets › Why I Took It',
    open: '[data-view="mybets"]',
  },
  {
    id: '665', date: '2026-10-31', title: 'Live grading fix: no more grading a fight before UFCStats finishes posting it',
    text: 'On Moicano vs. Nolan, F8 (Lebosnoyani vs. Hasanov) graded against zeros: both fighters\' SS read 0 (overs missed, unders hit), Lebosnoyani\'s KO win read 0 and so did his FP. UFCStats flags a fight as finished on the event page a minute or two before the fight\'s own page has its result and stats, and the grading read the page in that gap; once a stat was written it was never re-read. Now a fight is graded only when its page is final (both results, the method and real stats), so it may land a couple of minutes later, but right. On the card just fought (60 hours), every finished fight is re-read against its final page every 30 minutes and any wrong number is put right, slips included; those corrections show in 📺 Fight night as RE-GRADED. Straight bets in the Placed Ledger graded in the last 48 hours follow the correction too.',
    where: '⋯ More › 📺 Fight night (RE-GRADED) · My Bets › Placed Ledger',
    open: '#fightNightBtn',
  },
  {
    id: '663', date: '2026-10-31', title: 'Age, reach and height',
    text: 'The analyzer now reads each fighter\'s date of birth, height, reach and listed weight from his UFCStats page (nothing read them before). His age sits on the record line under his name (amber from 35); hover it for his height, reach and weight and how they compare with tonight\'s opponent. The 🧪 Rule tester gets six new fields: his age, the opponent\'s age, the age gap, the reach gap, the height gap and his weight class, each as of the card being tested, so you can check a rule like "SS overs on fighters 35 and up" or "the longer reach goes over" on every settled card. The Rule Miner searches them too. Fighters cached before today fill in over the next few hours (the laptop reads their pages again in small batches, never on card day). Display and testing only: nothing changes a lean.',
    where: 'The board (record line under each name) · ⋯ More › 🧪 Rule tester (Him / His opponent / Matchup) · Archive › Rule Miner',
    open: '#ruleTestBtn',
  },
  {
    id: '662', date: '2026-10-31', title: 'UI pass 2',
    text: 'A second polish pass. The chips under each fighter\'s name on the board now share one look (the same font, height and corners, lined up on the left, a little space between them) and sit side by side when they fit, so the column is shorter. Checkboxes, dropdown menus and scrollbars draw dark with a gold tick instead of the white system style (Add bet\'s "Bonus bet" was a white square). The × CLOSE buttons in Add bet and Name fixes stay on one line. Engine Backtest\'s intro reads as one paragraph beside its RUN button. In Calibration the top card lines up with the sections under it and uses the same navy glass. Empty sections (Same-Fight Scorecard, Bankroll before a card settles) show a proper empty panel instead of plain text.',
    where: 'The board\'s fighter cards · Add bet · Calibration · Archive',
  },
  {
    id: '661', date: '2026-10-31', title: 'UI fine-tuning pass',
    text: 'A pass over every view, window and Archive section at laptop and phone width. Fixed: the active ⚡ AI BEST PICKS tab (its label was gold on gold), buttons that drew in a plain system font (⚖ MISS, Best Picks + and ⧉, the parlay ledger\'s money / void / remove), fonts that never loaded (Parlay Lab names, similar-opponent names, Card Exposure names), the Archive page scrolling sideways on the laptop, Best Picks chips running under the line box and off the window, main-event names cut off on the board, the PROJ FP card\'s L3 chip cut in half, text under 7px, two faint text spots, the Predictions section\'s muddy olive fill, the 🧪 Rule tester\'s conditions running off the phone screen, and the fight-time labels in FORM VS LINE running into each other on the phone (they read in minutes there now).',
    where: 'Everywhere: Best Picks, the board, My Bets, Parlay Lab, Archive, 🧪 Rule tester',
  },
  {
    id: '660', date: '2026-10-31', title: 'Reason Scorecard: which reasons actually work',
    text: 'Every lean comes with reasons ("Hit rate: 5/6 fights cleared this line", "Opponent line defense", "KO/TKO stoppage vulnerability"), but nothing tracked whether they call anything. From now on the laptop keeps each lean\'s reasons for every card (frozen at the first bell) and grades them once the card settles: a reason that pushed toward the over is right when the result went over its line, and it has to beat simply betting that side on the same props. A new Archive section lists the reasons that add an edge, the ones that point the wrong way, and the ones that add nothing; the same reason with different numbers counts as one. Once a reason has a verdict, its record shows as a small badge on that reason line in a fighter\'s details (✓ 62% · 48). It starts collecting now, so the first verdicts come after two or three settled cards. Display only for now: a reason that keeps losing is a candidate to turn down in the model later.',
    where: 'Archive › Reason Scorecard · fighter DETAILS reason lines',
    open: '[data-view="archive"]',
  },
  {
    id: '659', date: '2026-10-31', title: '🧪 Rule tester and Miner: fighter facts',
    text: 'Rules could only look at lines before. Now a condition can also be a fact about the fighter or his opponent coming into the fight: days since his last fight, his UFC fights, his streak, whether he won or was KO\'d last time, whether his last fight ended early, his average fight length, how often his fights end early, strikes landed and absorbed per minute, takedowns per 15 minutes, plus the matchup (UFC experience gap, opposite stances). Each one is worked out from his fights before that card only, so a test on a past card never sees what came next. Yes/no facts pick YES or NO instead of a number. The Rule Miner searches them too, so it can turn up rules like "SS under after a KO loss"; anything it finds still has to hold up on the newest cards and earn its place as a Challenger.',
    where: '⋯ More › 🧪 Rule tester (WHEN: Him / His opponent / Matchup) · Archive › Rule Miner',
    open: '#ruleTestBtn',
  },
  {
    id: '658', date: '2026-10-31', title: '📺 Fight night grades faster and reads easier',
    text: 'A fight now grades about 2 minutes after UFCStats posts its result, not up to 5: the laptop\'s 2-minute check sees the result and grades right then, and the phone hears it on the same update. ⚡ GRADE NOW checks at once (from the phone, the laptop does it on its next sync). The window reads TONIGHT with the first bell until a fight starts, then LIVE, then FINAL. Up top: the fight on now or up next with its walkout and countdown, your next fight when it\'s a later one, and LAST GRADED: the last fight you had action on, its legs ✓ / ✗, the slips it cashed or busted and what it did to the night. Rows that just graded flash once. During the card the fights come first, the finished ones fold under DONE, live slips are in the order their next leg fights (F5 ~6:40 PM → F12), and busted slips fold away. An update on the laptop no longer stops the live grading.',
    where: '⋯ More › 📺 Fight night · the 📺 chip on card day',
    open: '#fightNightBtn',
  },
  {
    id: '656', date: '2026-10-31', title: 'Why this lean: the confidence, step by step',
    text: 'Open a fighter\'s details and the Lean Analysis panel now ends with a CONFIDENCE BUILD: one bar per step, from the core read through the confidence memory, the four FP brains, the moneyline check, a missed weight, the scout reads and anything promoted, to the model\'s confidence, then the line-movement boost and the calibration to the number the board shows. Green steps raised it, red ones cut it, and steps that did nothing are left out, so you can see at a glance when one source is carrying a pick. Hover a step for what it is.',
    where: 'Fighter card › DETAILS › Lean Analysis',
  },
  {
    id: '655', date: '2026-10-31', title: 'Lean stability: leans that kept changing sides',
    text: 'The model saves its leans every day of fight week, and some flip: over on Tuesday, under on Thursday, over again on Saturday. A fighter whose lean changed sides this week now shows ↻ FLIPPED with the stat and how many times (hover for the day-by-day sides). A new Archive section grades every past card\'s final leans by how many times they flipped (steady, once, twice or more) and says whether flip-floppers hit worse, once there are enough of them. Display only.',
    where: 'Fighter cards › ↻ FLIPPED · Archive › Lean Stability',
    open: '[data-view="archive"]',
  },
  {
    id: '654', date: '2026-10-31', title: '🧪 Rule tester, rebuilt as a console',
    text: 'The Rule tester has the analyzer\'s HUD look now. You pick the bet with switches (FP, SS, R1 SS, TD, FT, CTRL · ▲ OVER / ▼ UNDER · the model ANY / WITH IT / AGAINST / NO LEAN), and conditions sit in numbered slots with ≥ / ≤ toggles; any change re-runs the test. The result is a readout: a ring with the rule\'s hit rate against the side alone, the EDGE in points, and a verdict against the side, not just against 50%, so a rule that hits 59% when the side alone already hits 59% now says NO EXTRA EDGE instead of BEATS 50%. Each condition shows how many plays it leaves, HOW IT NARROWS lays the steps out with the hit rate after each, the RUNNING RECORD charts the rule card by card against the side, and the plays filter to HITS or MISSES. ★ SAVE keeps a rule on this device for one-tap reloads.',
    where: '⋯ More › 🧪 Rule tester',
    open: '#ruleTestBtn',
  },
  {
    id: '653', date: '2026-10-31', title: 'Nudges sized by their record (model v78)',
    text: 'The scout reads and anything you promote used to push a lean by fixed amounts (+4/−5 and +3/−4), whether the source was hitting 68% or just 58%. Once a source has 40 graded calls, its push now follows its record: about the same at the 58% bar, up to half again as hard at 65% and better, and fading to nothing as it slides toward 50%, so a source that stops working quiets itself before you take it out. The Promotion Board shows each source\'s push now. Under 40 calls, nothing changes.',
    where: 'Archive › Promotion Board · lean reasons',
    open: '[data-view="archive"]',
  },
  {
    id: '652', date: '2026-10-31', title: 'The four FP brains earn their say (model v77)',
    text: 'Every FP lean is checked by four brains, pace, market, historical and style, whose votes trim or bump its confidence. They used to count the same however they had done. From tonight each lean snapshot keeps their calls, and once a brain has 30 graded calls its vote counts by its record: a brain hitting 55% counts 1.4 times, one at 45% only 0.6 times, and a brain under 0.85 can no longer trim a lean on its own as a strong dissenter. Each brain\'s record and weight show in the fighter card\'s model rivalry panel. Until they have records, nothing changes.',
    where: 'Fighter card › model rivalry panel',
  },
  {
    id: '651', date: '2026-10-31', title: 'Rule Miner: rules found for you, tested on cards they never saw',
    text: 'The 🧪 Rule tester tests the rules you think of; the Rule Miner looks for them. Once a day your laptop searches every settled card for FP, SS and TD rules with one or two conditions (the tester\'s fields, or the model leaning the other way). A rule has to win on the older cards (40+ plays, 55%+, 6 points over just betting the side) and then win again on the newest quarter of the cards, which the search never saw. The best that hold up become Challengers (up to 6): they log live calls from the next card and have to earn a PROMOTE on the Promotion Board like any other. DROP stops one for good, and RUN NOW mines again.',
    where: 'Archive › Rule Miner (next to the Promotion Board)',
    open: '[data-view="archive"]',
  },
  {
    id: '650', date: '2026-10-31', title: 'New Challenger: blind spots → the other side',
    text: 'The 🎯 chip shows where the model keeps missing on a fighter, like 🎯 MODEL 0–4 FT. A new Challenger turns that into calls: when the model leans on an FP, SS or TD where it has hit 35% or less on that fighter over 4 or more leans, it calls the other side. Like every Challenger it only logs and grades its calls (Archive › Challengers); it moves nothing unless it earns a PROMOTE on the Promotion Board.',
    where: 'Archive › Challengers · Promotion Board',
    open: '[data-view="archive"]',
  },
  {
    id: '649', date: '2026-10-31', title: 'Promotion Board (model v76)',
    text: 'A new Archive section lists every source that could move the leans, with the record that decides it: each ⚑ Challenger (counted where it differs from the live lean), the 🎙 breakdown leans two or more analysts agree on, and the 🔎 scout reads already in the model. Once a source has 40 graded calls at 58% or better it shows READY and a PROMOTE button. Promoted, it adds 3 confidence when it calls the lean\'s side and takes 4 when it calls the other, with a reason on the lean, and never flips a lean. TAKE OUT undoes it, and the scout reads can be switched off the same way. Nothing moves until you promote it, and each lean snapshot records what was promoted so the Archive can compare.',
    where: 'Archive › Promotion Board (next to Challengers)',
    open: '[data-view="archive"]',
  },
  {
    id: '648', date: '2026-10-31', title: '🧪 Rule tester',
    text: 'Test a rule before it goes in the playbook, on every settled card in your archive, straight away. Pick a stat and a side, then add up to three conditions on what was known before the fight (this prop\'s line, how it moved from open to close, his other lines, his opponent\'s lines, the fight\'s FT line), and optionally what the model leaned and how sure it was. You get the rule\'s record, the side\'s record with no conditions (what it has to beat), a verdict once there are 15 plays, the record card by card, and the newest plays. 📋 COPY FOR THE BRAIN puts a one-line result with the numbers on your clipboard, ready for Rules/. Four example rules are one tap away.',
    where: '⋯ More › 🧪 Rule tester',
    open: '#ruleTestBtn',
  },
  {
    id: '647', date: '2026-10-31', title: 'Parlay Lab measures how legs move together (model v75)',
    text: 'Parlay Lab already priced same-fight legs as moving together, using hand-set rules for how strongly (say, a fighter\'s SS over and his FP over). It now measures each pair type from your archive: every settled fight\'s lines and results, for the same fighter\'s two props, one prop from each fighter, and any prop with the fight time. Once a pair type has 20 or more fights, the slip is priced on a blend of the measurement and the rule, leaning more on the measurement the more fights it has. A slip that uses one shows 📏 MEASURED (hover for each pair: the measured number, how many fights, what the rule said and what it was priced at). The combined %, EV and the ledgers\' chance to cash use it. Single legs, win % and the board don\'t change.',
    where: 'Parlay Lab › slip strip 📏',
    open: '[data-view="parlaylab"]',
  },
  {
    id: '646', date: '2026-10-31', title: 'Bet early or late?',
    text: 'A new Archive section compares each line\'s opening number with its closing number on every prop the model leaned on, by book and stat. EARLY means the line kept moving toward the model\'s side after it posted, so taking it when it goes up got the better number. LATE means it moved away, so waiting paid. NO EDGE means moves went both ways. A call needs 8 lines that moved and a gap of 1.5 standard errors. Each cell also shows the average move, and on hover how many legs the timing actually decided (cashed at the open but not the close, and the reverse). It reads the opening lines your archive already keeps, so it has numbers from every past card.',
    where: 'Archive › Bet Early or Late (next to Board CLV)',
    open: '[data-view="archive"]',
  },
  {
    id: '645', date: '2026-10-31', title: 'The model\'s record on each fighter',
    text: 'Fighter cards have a new 🎯 chip: how the model\'s leans on him have done in past cards, graded at the line it used. Red means a blind spot (a stat it has hit 35% or less of the time over 4 or more leans, like 🎯 MODEL 1–4 SS), so weigh that lean lightly. Green means a stat it reads well (75% or better, like 🎯 MODEL 4–0 FT). Otherwise it shows his overall record. Hover for every stat, how many cards, and whether his 📓 brain note has lines on him. It doesn\'t change any lean.',
    where: 'Fighter cards › 🎯 chip under 📓',
  },
  {
    id: '644', date: '2026-10-31', title: 'You vs the Model',
    text: 'A new section under My Bets puts every placed leg you\'ve settled next to the model\'s own lean on the same fighter and stat, not only the board\'s shortlist. Each leg is WITH the model, AGAINST it (your override) or where it had NO LEAN. On an AGAINST leg only one side can cash, so your hit rate there is the head-to-head: by stat and over/under, it says TRUST YOURSELF or LEAN ON THE MODEL once your record clears 1.5 standard errors from 50%, and NOT CLEAR YET until then. The model\'s record on the same cards sits beside it as a baseline, and the books are split at the bottom.',
    where: 'My Bets › You vs the Model',
    open: '[data-view="mybets"]',
  },
  {
    id: '643', date: '2026-10-31', title: 'Official weigh-ins from UFC.com',
    text: 'From two days before a card, the laptop reads UFC.com\'s Official Weigh-In Results every 20 minutes. A miss UFC.com marks now goes straight into the model\'s missed-weight adjustment, with how much he missed by, so it no longer waits for a headline to name him: the ⚖ MISS chip on his card says UFC and the pounds over (hover for his weight and the limit), and Best Picks and Bet Check flag him the same way. A fighter UFC.com shows on weight gets a small ⚖ 145.5 ✓, and loses any news miss flag that was wrong. A miss you set by hand still wins.',
    where: 'Fighter cards › lean cell ⚖ · Best Picks ⚖ MISS · Bet Check',
  },
  {
    id: '642', date: '2026-10-31', title: 'Scouting inbox: add the FightingStats reports in one step',
    text: 'Drop the week\'s FightingStats matchup PDFs into the FIghtingStats folder as usual. The laptop now notices them within a minute, and the 🎙 Breakdowns window (and its ⋯ More item, with a 📥 count) says how many are new. Tell Claude "add the scouting" and the new add-scouting skill does the whole job: each fighter\'s scouting note in the brain in its own words, a one-line read per fight in the card note, and the 🔎 scout reads that move the leans, then it marks the reports as read so the count clears.',
    where: '🎙 Breakdowns · ⋯ More › 🎙 Breakdowns 📥',
  },
  {
    id: '641', date: '2026-10-31', title: 'The brain on every fighter card',
    text: 'Fighter cards now show what the shared brain knows about him: a 📓 chip with his arc (IMPROVING in green, DECLINING in red, PLATEAUING in gold, or SCOUTED when he only has a scouting report), a 🔎 when there\'s a FightingStats report and how many brain notes name him. Tap it for the 📓 BRAIN window: his arc and why, his scouting (profile, form, UFC numbers, how he wins, risks, keys for this fight) and every line in the brain\'s lessons and card notes that mentions him. The laptop now pulls the brain every 15 minutes with its auto-update, so the cards follow what the Claude sessions write. Display only: the 🔎 scout reads are still what reaches the model.',
    where: 'Fighter cards › 📓 chip',
  },
  {
    id: '640', date: '2026-10-31', title: '+ My Slate on targets and correlated pairs',
    text: 'Every row in ◆ FP TARGETS, ◇ R1 SS TARGETS and ◈ TD TARGETS, and every ⛓ CORRELATED PAIR, now has a + on its right, like the Best Picks rows. It adds that leg to My Slate at the book and line the strip shows (a pair adds both legs, on the same book), and you mark it ○ PLACE in the tray as usual. The + turns to ✓ while the leg is in My Slate (click it again to take it back out) and to ● once it is placed. A leg you already added from a Best Picks row or a fighter card at the same book stays one entry. Clicking the rest of the row still opens the fighter card.',
    where: 'AI Best Picks › ◆ FP / ◇ R1 SS / ◈ TD TARGETS and ⛓ CORRELATED PAIRS',
    open: '[data-view="bestpicks"]',
  },
  {
    id: '639', date: '2026-10-31', title: 'Card recap for the brain',
    text: 'The morning after a card, once results have settled, the laptop writes one recap beside the project: breakdowns/recap/<date>-<card>.md (and a .json copy). It grades every lean by where it came from: the Best Picks board as last saved, every stat lean the model had, the 🔎 scout reads (split by whether each backed or went against the model), the 🎙 breakdown leans, each ⚑ Challenger on the card (and how it did where the live lean disagreed), and your own legs with what you staked and got back. Then the biggest board misses, surest first, each with the model\'s note and what the scout reads, breakdowns and checks said about it. It\'s rewritten as more results land, for three days. Tell Claude "grade the card" and it turns the recap into the brain\'s card note and dated lessons. The 🎙 Breakdowns window and an empty Bet Check say where the file is, with ↻ to write it again.',
    where: 'Project folder › breakdowns/recap · 🎙 Breakdowns · My Bets',
  },
  {
    id: '638', date: '2026-10-31', title: 'Scout record: did the scouting help?',
    text: 'The 🔎 scout reads now keep a record. Like the 🎙 breakdown leans, they lock at the line each is graded at when the line refresh stops before the first fight, with the model\'s read of the same prop, and grade from the results after the card. The 🎙 Breakdowns window has a 🔎 SCOUT READS list: each read, its line and book, what it did to the model (backed its side, +4, or went against it, −5, with the model\'s confidence without and with it) and the result. Above it, the record across cards split those same ways: when a read backed the model, how that shared side did; when it went against the model, how the read\'s side did (over 50% means taking confidence off was right); and reads that met no model lean. The 🔎 marks on Best Picks and the fighter cards now say the record too.',
    where: '🎙 Breakdowns › 🔎 SCOUT READS · 🔎 marks',
  },
  {
    id: '637', date: '2026-10-31', title: 'Bet Check: every open leg, and what each source says about it now',
    text: 'My Bets now opens with Bet Check. Every leg you still hold on the card (straight bets and slip legs, one row each, with how many slips hold it) shows what each source says about it now: the model\'s read on that stat beside what it was when you placed it (or, for bets placed before today, the Best Picks board that day), the 🔎 scout read, the 🎙 breakdowns (two or more analysts to count), the ⚑ checks (playbook, line predictor, tape, SOS), the move in your book\'s line since you took it, and a missed weight or injury news. A leg with two or more sources now pointing the other way is red (LOOK AGAIN) and sorts first; one against or a warning is amber; backed with nothing against is green. Hover any chip for the detail. New bets now record the model\'s read when you place them. Display only: it changes no bet and no lean.',
    where: 'My Bets › Bet Check',
    open: '[data-view="mybets"]',
  },
  {
    id: '636', date: '2026-10-31', title: 'Even fight cards',
    text: 'On the laptop board the two cards in each matchup now line up: both cards are the same height, the book line tiles sit on the same bottom row, the PROJ FP and SS boxes and the lean sit at the same height beside the name, and the avatar sits next to the name. Long chips (like the tape STAND/MIN chip) wrap inside the name column instead of running into PROJ FP. Nothing was hidden, moved out of order or recoloured.',
    where: 'Fight board (laptop)',
  },
  {
    id: '635', date: '2026-10-31', title: 'Tape and SOS checks: four new Challengers',
    text: 'The 🎞 tape index and Tapology SOS now feed four Challengers, graded live in the Archive before any of them can change a pick. TAPE STAND: when the tape\'s standing model (time on the feet from both men\'s control, standing pace, ground strikes from his own control) comes out 7%+ below his plain pace, SS under (39% of those lines went over on past fights, against 43%). TD OPP-ADJUSTED: when his plain takedown pace clears the TD line but, scaled for how easy his past opponents were to take down, it doesn\'t, TD under (25 of 31 went under, against 64% for plain-pace overs). Two more start untested: SS and TD unders for a soft-schedule fighter (SOS under 40) against a strong one (60+), and SS unders when both fighters lean SS over but the fight time leans under. Each shows on the fighter\'s ⚑ CHECK chip when it disagrees with the lean.',
    where: 'Archive › Challengers · ⚑ CHECK chip',
    open: '[data-view="archive"]',
  },
  {
    id: '635b', date: '2026-10-31', title: '🎞 Tape index matches FightingStats',
    text: 'The Tape index now matches fightingstats.com: the event title with its date and venue up top and the EVENT box on the right; the controls on two rows; the site\'s FILTER list (UFC stats only, Taken down, Landed a takedown, Knocked down, Scored a knockdown, Controlled 2:00+ by opp); its full COLUMN > VALUE list (each stat for the fighter or against him, standing time, standing strikes a minute, each round\'s sig-strike differential, takedowns); SIG DIFF R1-R5 and a PLAY column; and the opponent column stays put while you scroll sideways.',
    where: 'View tabs › 🎞 Tape', open: '#tapeTabBtn',
  },
  {
    id: '634', date: '2026-10-30', title: '🎞 Tape index in the FightingStats look',
    text: 'The Tape index window now looks like the FightingStats site: near-black panels with gold labels, each fight in its own panel under a big condensed RED vs BLUE heading, and every stat split into For and Opp columns under a gold group header (Sig landed, Sig att., Total att., Stand time, Stand SS/min, Knockdowns, Round margin; or TD, Control, Sub att, Reversals, Ground sig, Fight time on Grappling). Results show W or L over the method. Tap a group header to sort by it.',
    where: 'View tabs › 🎞 Tape', open: '#tapeTabBtn',
  },
  {
    id: '633', date: '2026-10-30', title: '🎞 Tape gets its own tab',
    text: 'The tape index now has its own 🎞 Tape tab next to My Bets, so the whole card\'s tape (every bout of every fighter, Striking or Grappling, fighter, filter, W or L, column > value, opponent search, sortable columns, ▶ film) is one click from the board. ⋯ More › 🎞 Tape index still opens it too.',
    where: 'View tabs › 🎞 Tape', open: '#tapeTabBtn',
  },
  {
    id: '632', date: '2026-10-30', title: '🎞 Tape index: the whole card\'s tape in one window',
    text: 'The FightingStats tape index now has its own window, with the same controls as the site: Striking or Grappling numbers, pick a fighter (or all of them, fight by fight), filter the bouts (UFC with stats, last 5 UFC, with film, finishes, decisions), W or L, "column > value" (say Stand SS/min over 5) and an opponent or event search. Tap a column header to sort each fighter\'s bouts by it. Every bout has its ▶ film link where there is one. Open it from ⋯ More › 🎞 Tape index, or 🔎 ALL TAPE in a fighter\'s TAPE window. Display only.',
    where: '⋯ More › 🎞 Tape index', open: '#tapeIndexBtn',
  },
  {
    id: '631', date: '2026-10-30', title: 'Strength of schedule from Tapology on every fighter card',
    text: 'Fighter cards now show Tapology\'s strength of schedule: a 1-99 score for how good his last six UFC opponents were. The chip shows the number and a tier: ELITE (75+, gold), STRONG (60-74, blue), AVERAGE (40-59) and SOFT (under 40, dashed). Hover it to see his opponent\'s score too; tap it to open his Tapology page. Once a day the laptop reads Tapology\'s UFC rankings for every division (they run 60+ deep) in a quiet background tab, since Tapology blocks plain requests, then fills anyone on the card still missing from the event page or his profile. If Tapology doesn\'t give a number for a fighter, he simply gets no chip: nothing is guessed. Display only: it doesn\'t move a lean. Reload the extension once so it can reach tapology.com.',
    where: 'Fighter cards › SOS chip',
  },
  {
    id: '630', date: '2026-10-30', title: 'Tape: every bout from the FightingStats tape index, with film',
    text: 'The laptop now reads fightingstats.com\'s tape index for the card a few times a day: every career bout of every fighter, with the UFCStats numbers per fight, FightingStats\' standing numbers (sig strikes per standing minute, for and against, and how much of the fight was on the feet) and a ▶ film link to Fight Pass or YouTube where there is one. Each fighter card gets a 🎞 chip with his last five UFC fights: standing strikes landed and taken a minute, and the share of time standing. Tap it for the 🎞 TAPE window: both corners side by side (standing rates, takedowns, control, sub attempts, knockdowns, round-one margin), a rough read of this fight on tape (how much of it should be standing and each man\'s standing strikes a round, next to his SS and R1 SS lines), and every bout with ▶ film. Display only: it doesn\'t move a lean.',
    where: 'Fighter cards › 🎞 chip · 🎞 TAPE window',
  },
  {
    id: '629', date: '2026-10-30', title: 'Scouting reads move the leans (model v74)',
    text: 'The FightingStats matchup reports are now part of the model. Each report is turned into prop reads where its numbers clearly point one way (say SS UNDER for a wrestler who lands under two strikes a minute), kept with the card\'s breakdown notes on the laptop. When a read leans the same way as the model\'s lean on that stat, the lean\'s confidence goes up 4; when it leans the other way, down 5. It never flips a lean or moves a projection, and the lean\'s reasons say what it did (🔎 FightingStats reads OVER too … +4 conf). Best Picks rows show a 🔎 ✓ or 🔎 ✗ beside the 🎙 mark, fighter cards show 🔎 chips (solid when the model agrees, dashed when it has no lean), and the 🎙 Breakdowns window lists each fight\'s reads. The YouTube analysts\' calls still don\'t move anything. The model version is now 74, so the Archive compares cards scored with scouting against cards without.',
    where: 'AI Best Picks › 🔎 marks · fighter cards › 🔎 chips · 🎙 Breakdowns',
    open: '.tab-btn[data-view="bestpicks"]',
  },
  {
    id: '628', date: '2026-10-30', title: 'R1 SS and TD targets',
    text: 'Best Picks has two new strips under ◆ FP TARGETS. ◇ R1 SS TARGETS and ◈ TD TARGETS list the posted lines that sit furthest from the line predictor\'s own number (Generate Predictions), the best three overs and the best three unders each, on sides the book takes. A takedown line counts when the two are 0.75 of a takedown or more apart, a round-one strikes line when they are 15% of the line and 1.5 strikes apart. Each row shows the line and book, the predictor\'s number, the gap, the board\'s own lean on that stat, and for TD overs a ⚑ when a TD-under check applies. Each strip also replays the same rule on every past card with stored predictions and settled lines, so its header shows how its overs and unders did on your cards, next to how often any line of that stat went over. Those fighters\' cards get a ◇ R1 or ◈ TD chip with the rank. Targets to check, not picks: nothing here moves a lean.',
    where: 'AI Best Picks › ◇ R1 SS TARGETS and ◈ TD TARGETS · the chips on fighter cards',
    open: '.tab-btn[data-view="bestpicks"]',
  },
  {
    id: '627', date: '2026-10-30', title: 'Accuracy checks: line predictor vs the TD and SS lines, a fantasy-predictor FP challenger, thin overs',
    text: 'Three new Challengers, graded live in the Archive before any of them can change a pick. When the line predictor\'s TD number sits 0.75+ takedowns above a posted line, the over went 34 of 56 on 10 past cards (TD overs usually hit about 30%), and the board only leaned over on 11 of them. When its SS number lands within 15% of a posted line, the under went 65%. Both show on the fighter\'s ⚑ CHECK chip when they disagree with the lean. The third calls the 🧮 fantasy line predictor\'s side at the board\'s FP line when it gives it 58%+. Separately, FP, SS and TD overs below 62 confidence (46% on the last 14 cards, against 59% at 62+) get a ◌ THIN OVER tag in Best Picks and stay out of suggested parlays. They keep their side.',
    where: 'Archive › Challengers · Best Picks',
    open: '[data-view="archive"]',
  },
  {
    id: '626b', date: '2026-10-30', title: 'Fantasy predictor: decision-win scores follow the record, numbers match their colours',
    text: 'Each ending\'s FP in the 🧮 FANTASY LINE PREDICTOR table is now the middle of its simulated fights at that book, so it sits over the line exactly when its % does (a red 31% no longer sits next to a number above the line). A decision win\'s number also moves toward what this fight\'s full-length decision wins scored at that book: his own decision wins and the winners in the opponent\'s decision losses, newer fights counting more. On 124 past decision wins the number shown missed by 16.6 FP a fight before and 14.0 now, better on both halves of the backtest. The 📜 DECISION HISTORY note shows the projection before and after, and what those fights averaged.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR',
  },
  {
    id: '626', date: '2026-10-30', title: 'Fantasy predictor: decision wins weigh their record at the line, realistic fight length, % over colours',
    text: 'Two accuracy fixes to the 🧮 FANTASY LINE PREDICTOR from a sweep of 610 past fantasy lines. When DK hasn\'t posted its round markets, the fight length used to come from both fighters\' past fight times, which ran long (it called 53% of wins finishes when 64% were). It now leans on DK\'s distance price, or else the Underdog / PrizePicks / Betr fight-time line, and the top line says · length: FT line or · length: DK distance when it does. That took the side the predictor favours from 51% to 55% right on past lines, both halves. And when DK\'s method prices are missing, a finisher now owns more of the finishes and a decision fighter\'s wins go to decisions more often (decision fighters\' wins were shown clearing the line 83% of the time; 65% did). A decision win\'s % over now also weighs how often this fight\'s full-length decision wins cleared that exact line (his own decision wins and the opponent\'s decision losses, newer fights counting more); the 📜 DECISION HISTORY strip shows the chance before and after. Each ending\'s FP in the UD·P6 and PP columns is now green or red by its chance of clearing that book\'s line, with the % under it (40-60% stays plain), so a decision win sitting a point over the line but clearing it only 31% of the time reads red.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR',
  },
  {
    id: '625', date: '2026-10-30', title: 'Fantasy predictor: decision wins follow the fighters\' history',
    text: 'The 🧮 FANTASY LINE PREDICTOR\'s decision-win row is now pulled toward how this fight\'s decision wins have actually gone: his own decision wins plus what this opponent gave up in his decision losses, with newer fights counting more (half weight every 2 years). A new 📜 DECISION HISTORY strip under the endings table lists those fights, newest first, with each one\'s SS and fantasy score coloured over or under the posted line, and how many cleared each book\'s line. The decision-loss side is shown there too but does not move the loss row (that read worse on past lines). On 384 past fights, decision-win SS were off by 24.2 a fight (26.5 before) and FP by 14.6 (16.4).',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR › 📜 DECISION HISTORY',
  },
  {
    id: '624', date: '2026-10-30', title: 'Fantasy predictor: realistic later-round finishes, DK round betting, an ending report card',
    text: 'Five fixes to the 🧮 FANTASY LINE PREDICTOR. A finishing win now runs hot only in the round it ends, so a round 3 knockout no longer shows more strikes than a full decision (on 384 past fights, round 2-3 finishing wins were 15-27 FP too high; now 2-8). Control is capped by the most this matchup has shown as a share of the minutes fought too, so a round 2 finish can\'t carry 7 minutes of control. Every ending gets at least 200 simulated fights, so a 1% ending\'s % over no longer jumps around. The laptop now pulls DraftKings\' Round and Method betting (who wins, how, in which round), and when DK has the fight every ending\'s chance comes straight from it; the top line says · DK rounds. And under the endings table, 📋 ENDING REPORT CARD shows how each ending\'s numbers did on past fights, predicted against what landed. Separately, ⛓ CORRELATED PAIRS now keeps both legs on the same book at lines that book posts, so every pair can go on one slip. Display only.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR',
  },
  {
    id: '623', date: '2026-10-30', title: 'Fantasy predictor: endings from DK\'s method of victory, realistic control',
    text: 'The laptop now pulls DraftKings\' Method of Victory prices (each fighter by KO/TKO, submission or decision), and the 🧮 FANTASY LINE PREDICTOR takes who wins and how straight from them when DK has the fight, instead of his record. The top line says · DK method when it does. MOST LIKELY WIN and MOST LIKELY LOSS now pick the likeliest METHOD across every round (with its likeliest round), so a fight DK prices at -400 to finish no longer shows a decision as the most likely ending just because the finishes are spread over five rounds. Hover either card for the full split. Control in any one ending is also capped at what has actually happened: the most control he has ever had in a fight, or the most this opponent has ever given up, whichever is higher. So a 15-minute decision can no longer show 13 minutes of control for a fighter whose best is 5 against an opponent who has never given up more than 7. Display only.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR',
  },
  {
    id: '622', date: '2026-10-30', title: 'Fantasy predictor: control from the matchup',
    text: 'The 🧮 FANTASY LINE PREDICTOR no longer takes control time from the CTRL line. It uses the fighter\'s own control per minute in his past fights, scaled by how much control this opponent has given up per minute (a fighter who gets held down a lot gives more, a fighter who never does gives less). The top line shows it, for example CTRL matchup 1.4 min/round (line 3.5). On 610 past FP lines this beat the CTRL line on both halves of the backtest, partly because pick\'em CTRL lines run high. Blending his SS or TD history into those lines, or using his own win-vs-loss split, was tested too and did not help, so SS and TD still come from their lines. Display only.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR',
  },
  {
    id: '621', date: '2026-10-30', title: 'Fantasy predictor: wins that go under, losses that go over',
    text: 'Every ending in the 🧮 FANTASY LINE PREDICTOR now has its own chance to clear the posted FP line, not just its average, so a slow decision win can show as mostly under and a busy decision loss as sometimes over. The last column reads, for example, 23% 83 SS · +3 TD: 23% of fights that end that way clear the line, and the average needs 83 SS or 3 more takedowns. IN A WIN and IN A LOSS now say how many of his wins go under and how many losses go over, and MOST LIKELY WIN / LOSS show their chance too. On 610 past FP lines wins went under 22% of the time (decision wins 39%) and losses over 3% (PrizePicks 11%), and the new spread matched those within a few points. Finishing wins also score at a burst pace now, which made the whole-line read better on both halves of the backtest, so lines from his props and FP TARGETS shift up a little for finishers. Display only.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR',
  },
  {
    id: '620', date: '2026-10-30', title: 'Correlated pairs: favourite FP under + opponent TD/SS over',
    text: 'Best Picks has a new ⛓ CORRELATED PAIRS strip under FP TARGETS: the favourite\'s FP under (or the pick\'em fighter the book put the under on) paired with the opponent\'s TD or SS over, at the lowest over line a book takes. Each pair shows the favourite\'s record under his FP line in fights where the opponent cleared that line, the opponent\'s record on it, DK\'s price when DK posts the same line, and a chance for both legs. On 290 settled fights the favourite\'s FP under hit 75% when the underdog\'s TD over hit against 49% when it missed, so the pair lands more often than two separate legs, but both legs hit only about 21% (TD) to 26% (SS) overall, and a 2-pick at 2.7x needs about 37%. Career TD rates did not pick which TD overs hit, so trust a DK price over a record. Display only.',
    where: 'AI Best Picks › ⛓ CORRELATED PAIRS',
  },
  {
    id: '619b', date: '2026-10-30', title: 'FP targets get a scorecard, and every ending says what it needs',
    text: 'The 🧮 FANTASY LINE PREDICTOR table has a new NEEDS column: for every ending, what it takes to clear the posted FP line at its other stats, for example 74 SS or +3 TD, ✓ when it already clears, or ✗ out of reach. WHAT IF shows the same for the numbers you type. Every posted FP line on the card is now saved before the fights with the chance his props gave it, and the Archive\'s new FP Target Scorecard grades them once the card settles: target unders and overs, any line called 58%+, favourite unders (the under books actually offer), against how often FP lines go under anyway.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR › NEEDS · Archive › FP Target Scorecard',
  },
  {
    id: '619', date: '2026-10-30', title: 'Fantasy line predictor',
    text: 'Every fight now has a 🧮 FANTASY LINE PREDICTOR under the probability engine. It takes the fighter\'s own posted SS, TD and CTRL lines (DK first, with its price when DK shows both sides), spreads them over the fight-length markets, and scores every way the fight can end: win or loss, by KO/TKO, submission or decision, round by round, with more output in his wins than his losses. Underdog, Pick6 and Betr share one score and PrizePicks gets its own (sig strikes only at 0.5, sub attempts, its own win bonuses), so each gets its own line from his props, line in a win, line in a loss and ceiling, against the posted FP line. Tap any ending, or use WHAT IF to type your own (say over his SS line, 3 takedowns and a round 2 KO), and see what each book would score it. Best Picks also gets a ◆ FP TARGETS strip, like the SS stacks: the three overs and three unders on the card where the posted FP line sits furthest from what his props imply, with a ◆ FP chip on those fighters\' cards. Graded on 749 past FP lines: the in-a-win and in-a-loss numbers land within about 3 points of what fighters scored, but target calls hit about 55%, close to how often FP lines go under anyway, so treat them as targets to check, not picks. Display only: nothing here moves a pick.',
    where: 'Open a fight › 🧮 FANTASY LINE PREDICTOR (under 🎲 PROBABILITY ENGINE) · Best Picks › ◆ FP TARGETS',
  },
  {
    id: '561', date: '2026-10-29', title: 'Fan intel on every fighter',
    text: 'Fighter rows now carry the weekly study loop\'s read. A gold arc chip (↗ RISING, ▲ PEAK, → PLATEAU, ↘ FADING) gives Claude\'s read of where the fighter\'s career is heading, and blue tags come from the fighter encyclopedia (WRESTLER, KO POWER, SUB THREAT, CHIN?, GOES LONG, ENDS EARLY, 5R record, NEVER FINISHED, 3-SKID). A gold ⚑ CHECK chip means a playbook check disagrees with one of the fighter\'s leans. The leans don\'t change, and each check grades itself in the Archive\'s Challengers, including a new one for TD overs that run into a playbook check. Hover any chip to see why it\'s there. The study loop updates these every Thursday.',
    where: 'Open a fight › chips under the fighter\'s name',
  },
  {
    id: '617', date: '2026-10-27', title: 'Picks the model and your breakdowns agree on',
    text: 'Best Picks has a 🎙 BACKED chip: tap it to see only the picks two or more of your breakdowns lean the same way on, with none going the other way. Those rows also carry a gold 🎙 ✓ 2/3 mark (a single breakdown agreeing keeps the green ✓). Parlay Lab gets the same 🎙 BACKED chip, a 🎙 beside each backed leg, and one more suggested slip, 🎙 MODEL + BREAKDOWNS, built only from legs where the model and the breakdowns agree (when one of the top three already is, it gets the 🎙 BACKED tag instead). The chips\' tooltips show how breakdown leans the model agreed with have done so far. Display only: nothing here moves a pick.',
    where: 'Best Picks › SHOW › 🎙 BACKED · Parlay Lab › 🎙 BACKED and the suggested slips',
    open: '.tab-btn[data-view="bestpicks"]',
  },
  {
    id: '616', date: '2026-10-27', title: 'Breakdown leans, with a record',
    text: 'A call that two or more of your breakdowns make, with none going the other way, is now a breakdown lean: a gold 🎙 LEAN badge on the fighter\'s card (🎙 LEAN TD ▲ 1.5), and the same for a winner two or more of them pick (🎙 LEAN WIN −118). Before the card each lean shows the line posted now (Underdog first, then PrizePicks, Pick6, Betr, DK). When the line refresh stops before the first fight, the laptop locks them at those lines along with the model\'s own read of each prop. After the card they\'re graded from the results like your bets, the badge turns ✓ or ✗, and the record builds card by card at the top of 🎙 Breakdowns: overall, when every breakdown agreed, when the model agreed or read it the other way, and by stat. They\'re tracked only; they don\'t change the model. Also: new notes now reach the laptop within 2 minutes.',
    where: 'The 🎙 LEAN badges on fighter cards · ⋯ More › 🎙 Breakdowns › BREAKDOWN LEANS (phone: Data › Tools)',
  },
  {
    id: '615', date: '2026-10-27', title: 'Breakdowns: what the YouTube analysts say, fight by fight',
    text: 'Paste a YouTube breakdown of the card (a full-card show or a stream) into 🎙 Breakdowns, on the laptop or the phone. The laptop reads the video\'s captions by itself: it opens the video muted in a background tab for a minute or two (longer if ads play), saves the transcript beside the project, and closes the tab. Then tell Claude "summarize the breakdowns", and the notes come back per fight: each channel\'s pick and method, where they agree and split, a short read, and stat calls (TD ▲, FT ▼…) with how many channels back each one. They show on the fighter\'s card (🎙 2/2 SMITH, with his calls), on Best Picks rows (🎙 ✓ when the analysts lean the same way, 🎙 ✗ when they lean the other way), and in the window. They don\'t move the model: the calls are kept per card so they can be graded against results first. This week\'s notes from Lucrative James and DFS by the Numbers are already in.',
    where: '⋯ More › 🎙 Breakdowns · Phone: Data › Tools › 🎙 Breakdowns · the 🎙 chips on fighter cards and Best Picks',
  },
  {
    id: '614', date: '2026-10-27', title: 'Fight night on your phone, as it happens',
    text: 'On fight night your phone now follows your bets fight by fight. Up next: the next fight you hold a leg on, with the legs ("Up next: Moicano vs Duncan. You have 2 bets in it"). In or Gone: a leg the official round count already decided before the fight ends ("In: Moicano TD OVER 1.5. 2 takedowns after R2"; "Gone: Rodriguez SS UNDER 46.5"), including R1 strikes legs once round 1 posts. Each fight\'s results once graded, with the numbers and your straight-bet money (skipped when every leg was already called live). One leg left on a slip that\'s still alive, with what it pays. Cashed and busted slips come through as before. Each buzzes once; if the laptop was off and catches up mid-card, finished fights are kept quietly. Don\'t want the play-by-play? Switch off Fight night live in the alerts sheet and you\'ll only hear about slips.',
    where: 'Phone: Data › Tools › 🔔 Phone alerts (Fight night live switch)',
  },
  {
    id: '613', date: '2026-10-27', title: 'A tighter board on the phone',
    text: 'Each fight takes about 30% less scrolling on the phone. The MATCHUP bars and L5 TRENDS fold into one scan row under VS (SS per fight, strikes absorbed, finish rate, and each side\'s rising / falling count); tap it for the full block. The projection boxes keep their number and the line gap, and the step-by-step math waits for DETAILS. A tile two books share reads P6 DK over SS 61.5. In Best Picks the pick comes first: the line box reads ▲ TD · 3.5 · UD, ahead of WIN and EV. No text on the Board or Picks screens is smaller than 10px now, and the dim grey labels (records, "vs", sort buttons) read at about twice the contrast.',
    where: 'Phone: the Board and Picks screens',
  },
  {
    id: '612', date: '2026-10-26', title: 'Alerts on your phone',
    text: 'Your phone can now buzz without the app open. It does that for three things: a Line Watch alert on a bet you hold when it\'s bad news (the line pulled, money moving to the other side, or the line moving past your number), every book pulling a fighter\'s lines (with your bets in that fight named), and a slip cashing or busting on fight night. Turn it on from Data › Tools › 🔔 Phone alerts, or the button at the top of Line Watch. On iPhone it works from the Home Screen app. Tap an alert to open Line Watch or the fight night tracker. The laptop sends them, so it works while the analyzer is closed; Send a test alert checks it end to end.',
    where: 'Phone: Data › Tools › 🔔 Phone alerts; the top of the LINE WATCH panel',
  },
  {
    id: '611', date: '2026-10-26', title: 'Line Watch: pulled lines, flipped odds, big moves',
    text: 'After every line fetch the laptop compares each book with the last fetch and flags what changed: a line a book took down (and when it comes back), every line on a fighter pulled at once (check the fight is still on), DraftKings odds that flipped between + and − at the same number, a big price move on a side, Underdog making one side cheaper, and lines that moved a long way. It lives in the new LINE WATCH chip over the board, with a chip on the fighter\'s card, a pop-up when new alerts arrive, and a What\'s due row when one touches a bet you hold ("Money\'s against you", "You hold TD OVER 1.5 on UD"). It runs whether the analyzer is open or not and reaches the phone with the next sync; it stops 10 minutes before the first fight, when books start pulling lines as fights begin. Also: a stray card that UFCStats spells differently now asks "Same fighter as …?" with a one-tap fix.',
    where: 'The LINE WATCH chip over the board; chips on fighter cards; What\'s due',
  },
  {
    id: '610', date: '2026-10-26', title: 'One Alencar card',
    text: 'Underdog lists Talita Alencar as "Ana Talita De Oliviera Alencar", so she showed up twice: on her fight with Piera Rodriguez with her Pick6 line, and again as a separate prelim card with her Underdog lines. Both names now point at Talita Alencar, so it\'s one card with all her lines, and her placed SS over grades the same as before.',
    where: 'The board (Alencar vs Rodriguez)',
  },
  {
    id: '609', date: '2026-10-26', title: 'Auto-update no longer gets stuck',
    text: 'The laptop\'s auto-update skipped every update when any file in the project folder had changed. Claude Code on the laptop changes one of them (.claude/settings.local.json) each time you approve a command, so 608 sat waiting for two and a half hours. Now changed files don\'t stop it: git refuses a pull that would overwrite your changes, so your work stays safe either way, and changed build files are put back because the update rebuilds them. If something you changed really is in the way, npm run auto-update:status names the file. And after a restart, if Chrome isn\'t running, the laptop starts it once (minimized), since the extension runs inside Chrome. Close it yourself later and it stays closed until the next restart.',
    where: 'The laptop: npm run auto-update:status',
  },
  {
    id: '608', date: '2026-10-26', title: 'Each fighter\'s best play on the board',
    text: 'The play pill on each fighter\'s row used to show the headline lean whatever its price, so Petr Yan\'s pill read ▲ FP at -14% while his ▼ TD 2.5 sat at +22% in Best Picks. Now, when another of the fighter\'s own leans prices at least 5 EV points better and above breakeven, the pill shows that one, marked with a gold ★, and its + adds that play to My Slate. The lean cell on the right still shows the headline read, and hovering the ★ pill says which read it replaced and why. The +EV filter on the board counts a fighter with a ★ play. Picks, win % and EV don\'t change.',
    where: 'The board: the play pill next to each fighter\'s name',
  },
  {
    id: '607', date: '2026-10-26', title: 'The laptop updates itself',
    text: 'After a merge you no longer run npm run update. Once auto-update is on, the laptop checks GitHub every minute and runs the update itself when there is something new: it pulls, rebuilds the phone site, and the extension reloads within 30 seconds (it used to check every 2 minutes) once nobody is using the laptop. A merge lands in about 2 minutes, with the screen locked or someone else signed in on the laptop, as long as your account stays signed in and the laptop is awake. It never overwrites files you changed in the project folder: it skips and says why. Turn it on once with npm run auto-update:on; npm run auto-update:status shows the last check and update, and npm run auto-update:off removes it.',
    where: 'The project folder on the laptop: npm run auto-update:on',
  },
  {
    id: '606', date: '2026-10-26', title: 'Best Picks puts value first',
    text: 'Best Picks used to rank by confidence alone, so a 61% pick at -27% EV (Piera Rodriguez\'s Underdog-only fight time over at 0.69x) could be the #1 TOP PICK. Now a pick below breakeven ranks after every pick that clears it; the rest of the order is the same as before. When nothing in a column clears breakeven, its first row says -EV · NO TOP PICK in red instead of ★ TOP PICK. The other sorts (EV, CONF%, Δ, MOVE) are unchanged, and a -EV row they put first gets the same red badge. Model v73.',
    where: 'Best Picks, MODEL order (the default)',
  },
  {
    id: '605', date: '2026-10-26', title: 'EV prices pick\'em legs like a slip',
    text: 'EV used to price every Pick6, Underdog, PrizePicks and Betr leg as a -110 bet, which needs 52.4% to break even. A pick\'em leg is paid through the slip, so it needs more: 57.7% in a 2-pick at 3x, 55.0% in Underdog\'s 3-pick at 6x. Each leg is now priced as one leg of the slip you play most on that book (read from your Parlay Ledger), and an Underdog leg\'s own multiplier (0.83x, 1.08x) moves it the way it moves the slip. EV numbers drop, usually by 4 to 10 points, so fewer play pills say PLAY; WIN % and the picks themselves don\'t change. The price chip on each Best Picks row says what its EV used: UD 3-pick, @ -118 for a DraftKings price, or ≈ for an estimate. Pick6 and Betr show ≈ until your slips there say what they pay. The breakeven line in the hit-rate panels moved to your usual slip too. Model v72.',
    where: 'Best Picks EV and price chips, the play pill, an open fighter\'s Payout EV',
  },
  {
    id: '602', date: '2026-10-25', title: 'History rows keep their bar and number',
    text: 'In the stat head-to-head, a narrow panel (say with the Claude side panel open) used to drop every history row\'s bar and number. Now those rows go onto two lines: the opponent and year on top, the bar, number and result underneath, like on the phone. At full width the bar is wider, and very long opponent names end in "…" (hover the row for the full fight). The "Allowed by" panels no longer scroll sideways.',
    where: 'Open any fighter on the board, Stat Head-to-Head',
  },
  {
    id: '601', date: '2026-10-25', title: 'The open fighter card is crisp, not foggy',
    text: 'The leans, the probability panel, the stat head-to-head and the career trend lost their glow: no halos on the history bars or their numbers, the line is a solid gold tick, and the stat panels are a solid dark fill with a blue stripe on a fighter\'s own numbers and an orange one on what the opponent allows. Section headers are a gold label with a thin rule, panels no longer slide in one by one, and a faint grid sits behind the card. Same panels and numbers as before.',
    where: 'Open any fighter on the board',
  },
  {
    id: '600', date: '2026-10-25', title: 'Each card\'s round odds are kept',
    text: 'DraftKings\' and BetOnline\'s Total Rounds odds used to be replaced by the next fetch or dropped a few weeks later. Now the laptop keeps each bout\'s first and latest price from both books, per card (UFC 333\'s are saved on the first start after this update). After a few cards that lets the 5-round strike lines be checked against what the books priced the fight length at. Also fixed: the card-night recording from 594 never saved anything, because it couldn\'t read UFCStats\' date format. It records from this card on. Nothing on the board changes.',
  },
  {
    id: '599', date: '2026-10-25', title: 'Predictions rebuild themselves after a model update',
    text: 'When an update brings a new model (like v71 tonight), the analyzer reruns Generate Predictions by itself the first time it opens, once the board has loaded. A toast says so. It does this once per model and card, never on the phone, and never within 12 hours of a card, so the night\'s lines and leans stay as they were. A card with no predictions yet is still made by Card week.',
  },
  {
    id: '596', date: '2026-10-25', title: 'Type the judges\' scores for a round spread',
    text: 'Every RND SPREAD leg in the Placed and Parlay Ledgers has a ⚖ button. When ufc.com\'s scorecard for that round didn\'t read, or read wrong, tap ⚖, pick the fighter\'s score on each of the three cards (10-9, 9-10, 10-8, 8-10 or 10-10) and SAVE. It shows the total and whether the leg covers before you save, and grades every slip with that leg the same way the scorecard reader would. On the phone it goes to the laptop, which grades it within a few minutes.',
    where: 'Archive > Placed / Parlay Ledger, the ⚖ next to a round spread leg',
  },
  {
    id: '594', date: '2026-10-25', title: 'Card nights are recorded for fixing later',
    text: 'From the day before a card to the morning after, the laptop keeps a copy of each UFCStats event and fight page and each ufc.com scorecards page and image it reads (a new copy only when the page changed, kept 10 days). Card week\'s backup step saves them to Downloads/ufc_project_v2/captures, or do it any time from ⋯ More > 🎬 Save card capture. When something goes wrong on a card night, a fix can be tested against exactly what your laptop saw instead of a guess. Nothing on the board changes.',
    where: '⋯ More > 🎬 Save card capture',
  },
  {
    id: '591', date: '2026-10-24', title: 'Predicted R1 strike and takedown lines fit 5-round fights better',
    text: 'Retested on the last 10 cards through UFC 333. Predicted R1 strike lines in 5-round fights ran about 1.3 low and now sit on the books (miss 2.8 -> 2.3). Predicted takedown lines in 5-round fights ran high and now take 0.8x (miss 0.59 -> 0.36). Full-fight strike lines are unchanged: a bigger 5-round bump made the other fights worse. Run Generate Predictions to see it.',
    where: 'Archive > Prop Line Predictions',
  },
  {
    id: '590', date: '2026-10-24', title: 'Generate builds the next card once a card is over',
    text: 'The app keeps a card as the current one until about 4 AM the morning after, so the live settle and Fight night can finish it. Generate Predictions used to follow that and rebuild the card that just ended. Now, once UFCStats has a result for every bout, Generate builds the next card on UFCStats (no book lines needed). The rest of the app moves over the next morning as before.',
    where: 'Archive > Prop Line Predictions',
  },
  {
    id: '589', date: '2026-10-24', title: 'Phone sync no longer loses a snapshot',
    text: 'When two syncs overlapped (Sync now, a reload and the timed sync on a card night), the phone site could be left pointing at a copy whose pieces had been deleted, so it kept showing older numbers. The laptop now sends one sync at a time, and the phone site never deletes a copy that is still arriving.',
  },
  {
    id: '588', date: '2026-10-24', title: 'Voided legs pay out exactly',
    text: 'A slip with a voided leg now works out what the book paid from each kept leg\'s own odds. Your UFC 333 DK 5-leg now shows the $50.70 DraftKings paid (Yan +120 × Dawson +130), with nothing to type. ＋ Add bet has an optional ODDS box on each leg of a slip for this.',
    where: '⋯ More > ＋ Add bet',
  },
  {
    id: '587', date: '2026-10-24', title: 'Void round legs, one money total',
    text: 'A round bet whose round never started (an earlier finish) is now voided by itself, as the book does: a slip drops that leg and settles on the rest (⊘ on the leg). Until you record what the book paid, the slip\'s return is an estimate; tap its $ chip and enter the RETURNED amount. A slip with a missed leg also counts as lost right away in the digest and ledgers, even if a leg still waits on a hand grade, so the digest and Fight night show the same money.',
    where: 'Parlay Ledger and Fight night',
  },
  {
    id: '586', date: '2026-10-24', title: '5-round scorecards read',
    text: 'Round spreads on 5-round fights (main events like Yan vs Dvalishvili) now grade from the ufc.com scorecard. The reader was counting letters of the judge\'s name as extra rounds and giving up.',
  },
  {
    id: '585', date: '2026-10-24', title: 'Scorecards always read fresh',
    text: 'The laptop was reading an old saved copy of ufc.com\'s scorecards page, from before later fights were added, so Merab\'s R1 spread kept waiting. It now fetches the page fresh every time.',
  },
  {
    id: '584', date: '2026-10-24', title: 'Sync now grades round spreads too',
    text: 'Tapping 📱 Sync now on the phone, or reloading the laptop, now also reads ufc.com\'s scorecards for any round spread still waiting, so it grades right then instead of at the next check.',
    where: 'Phone: 📱 Sync now',
  },
  {
    id: '583', date: '2026-10-24', title: 'Round spreads grade minutes after the fight',
    text: 'On card night the laptop now checks ufc.com\'s scorecards on every live settle (about every 5 minutes), so a round spread grades soon after its fight\'s scorecard goes up, and it reads them once more when the card is over. A scorecard with a hand-corrected point deduction (Dawson vs Aliev R1) no longer throws out the whole card: the other rounds still grade.',
    where: 'Placed Ledger / Parlay Ledger',
  },
  {
    id: '582', date: '2026-10-24', title: 'Round bets use the round the fight really ended in',
    text: 'UFC 333 wrote Kavanagh vs Temirov as ending in round 3 when it was a 4:28 round-1 TKO, so the R1 spreads on that fight waited on judges\' scores that don\'t exist. Round bets now go by the fight\'s finish time when it puts the end in an earlier round, and a settle always rewrites how a fight ended with the newest read from UFCStats. Temirov\'s R1 spreads now grade (Kavanagh won inside R1), and a leg on a round that never started shows as void.',
    where: 'Archive › Placed Ledger / Parlay Ledger',
  },
  {
    id: '581', date: '2026-10-24', title: 'Round spreads find their scorecards',
    text: 'A round spread (like R1 SPREAD -1.5) that went to the judges grades from ufc.com\'s Official Scorecards. The laptop now also looks for the scorecards article at the addresses ufc.com usually gives it, so it no longer depends on one list page. ⚡ Settle from UFCStats now reads the scorecards right away too, and a toast says what it found for each fight (scores read, or why not yet). Hover a ○ GRADE to see what the leg is waiting on; you can still tap it to grade by hand.',
    where: 'Archive › ⚡ Settle from UFCStats',
  },
  {
    id: '580', date: '2026-10-24', title: 'Fight night, amplified',
    text: 'The 📺 Fight night window does more on card night. Your laptop now checks the fight that\'s on every 2 minutes (was 5) and the phone asks for news every 30 seconds while the window is open. Each live slip shows its chance to cash from here. A strike or takedown leg on the fight in progress shows what it still needs per round, with a meter that turns gold when it\'s on pace. Each fight still to come has a WANT line (who you need to win, finish or distance, whose numbers over or under) and flags bets that pull against each other, plus an estimated walkout time. A slip down to its last leg gets ⇄ HEDGE: type the other side\'s price and it tells you what to bet to lock a result either way. NIGHT P/L charts your net after each fight, and once every fight has a result a NIGHT RECAP shows your record, best and worst bet, slips lost by one leg and near misses (also saved for the weekly study).',
    where: 'More menu › 📺 Fight night',
  },
  {
    id: '578', date: '2026-10-24', title: 'Updates without the click',
    text: 'After `npm run update`, your laptop reloads the extension by itself once nobody is using it (no typing or mouse for 2 minutes, or the screen locked), and an open analyzer comes back where it was. If you\'re at the laptop with the analyzer open, it leaves that to the ↻ UPDATE READY button as before. On the phone, ⋯ More › ↻ Reload laptop asks for the reload right away; it lands on the laptop\'s next sync, within about 2 minutes. The phone\'s My Parlay Ledger also has each slip\'s ⊘ void and ✕ remove buttons now, so a slip saved twice by mistake can be deleted there.',
    where: 'Phone: More menu › ↻ Reload laptop', open: '#reloadLaptopBtn',
  },
  {
    id: '579', date: '2026-10-24', title: 'Live tracking keeps going on early cards',
    text: 'On a card that starts early in the day (UFC 333 in Abu Dhabi began at 10 AM ET), the laptop switched to next week\'s card as soon as UFCStats moved this one to its completed page, which stopped the 5-minute live grading after the first fights. The card that is on now stays the card until 4 AM the next morning. ⚡ Settle from UFCStats now also sends the 📺 Fight night tracker to the phone right away. A fight nobody had lines on now counts as over once a later fight is, so NEXT moves on instead of sticking on it.',
    where: 'More menu › 📺 Fight night',
  },
  {
    id: '557h', date: '2026-10-24', title: 'Fight goes the distance in Add bet',
    text: 'Add bet has a GOES THE DISTANCE bet in the Fight result group, for a book\'s "Will the fight go the distance?". Pick it and the name box turns into a list of the card\'s fights, so the leg is on the fight, not on a fighter winning. YES hits when the fight goes to the judges, whoever wins, a draw included; NO hits on a finish. FIGHT U-DEC and FIGHT S/M-DEC pick the fight the same way. A fighter winning by decision ("by Points") is still DEC.',
    where: 'More menu › ＋ Add bet › stat: GOES THE DISTANCE', open: '#addBetBtn',
  },
  {
    id: '577', date: '2026-10-24', title: 'Compare drawer, steadier board, faster phone',
    text: 'Hold any fighter\'s row on the board and tap ⇄ COMPARE to pin that fighter. Pin a second one, from any fight, and the Compare drawer opens at the foot of the board: the two side by side, prop by prop (FP, SS, R1 SS, TD, CTRL, FT, KD), each with the line, the model\'s side and confidence, the last five fights\' average against the line, and how many of them went over. Gold outlines the stronger lean a book takes on each prop, and the top line counts them. ⇄ SWAP flips the sides, ▾ or Esc folds the drawer to a bar, ✕ clears it, and tapping a cell opens that fight on that stat. The pins stay until you clear them. The drawer lives on the board views, not in Best Picks or Parlay Lab, which keep their slip trays there. When lines or odds move, the board now redraws only the fights that changed: an open fight stays open where you were reading it, with no jump, and the page stalls for about 0.2 s instead of 0.4 to 1.6 s. The phone site shows the board about four times sooner. Every open, it was redoing the laptop\'s archive upkeep (a full pass of the 9 MB archive for each fighter on the card) and then throwing the result away; now only the laptop does it, so nothing on the phone reads differently.',
    where: 'Fight Board: hold a row, then ⇄ COMPARE · phone site',
  },
  {
    id: '576', date: '2026-10-24', title: 'Prop Radar, quick view and one book control',
    text: 'PROP RADAR is the new first chip above the board. It opens the whole card on one screen: a row per fighter, a cell per prop (FP, SS, R1, TD, CTRL, FT, KD), each with the model\'s side (▲ over, ▼ under) and its confidence. Cells at 72 or more are gold and 80 or more are lit gold; a dashed cell is a side no book takes; a gold dot is a prop you already bet. Tap a cell to open that fight on that stat\'s tab, or a name to open it on LEANS. Hold any fighter\'s row on the board, in Best Picks or in Parlay Lab for half a second to get a quick view: his lean, every prop\'s line against his last five fights, and your bets on him, without opening the fight. Each book pill now has a ⋯ menu that makes it the active book, hides it from the board, shows only it, or brings every book back. A hidden pill says HIDDEN; tap it to bring it back as the active book. The Sources 5/5 button is gone, since the pills do its job.',
    where: 'Fight Board: PROP RADAR chip · hold a row · ⋯ on the book pills',
  },
  {
    id: '575', date: '2026-10-24', title: 'Archive tabs',
    text: 'The Archive\'s groups are now tabs across the top of the jump rail: ALL · SCOREBOARDS · FORECAST · RESULTS · MY BETS · HIT RATES · MODEL. A tab shows only its own sections, so each group is a short page instead of one 25,000px scroll, and the Archive draws about twice as fast on a light tab. The row under the tabs lists that group\'s sections to jump to, and ⊞ ALL / ⊟ NONE open or fold just those. ALL shows every section on one page, as before. The Archive remembers your tab. A pulse tile, a search result or a link to a section on another tab opens that tab for you. Rule Scoreboard, Challengers, SS Stack Scorecard, Engine Backtest and Miss Autopsy, which sat under "Other", are now the Scoreboards group.',
    where: 'Data > Archive', open: '[data-view="archive"]',
  },
  {
    id: '574', date: '2026-10-24', title: 'Status strip and What\'s due',
    text: 'The four panels stacked above the board (Slate check, Learning, Line movers, My positions) are now one row of chips, so the first fight is on your first screen (it started about 1,100px lower on the laptop). Each chip shows the panel\'s headline, like NOT READY · 64% · 1 blocker or 59 movers · 22 steam; tap it and the full panel opens over the board, tap it again or press Esc to close. A Slate check blocker keeps its chip lit gold. In the top bar, the new What\'s due light says ALL CLEAR, or how many things need you: a Slate check blocker, the last card\'s wrap-up still to run, or an update waiting. Tap it for the list, each with its button. On the phone the chips scroll sideways and a panel opens as a sheet above the tab bar.',
    where: 'Fight Board: chips above the first fight · top bar: What\'s due',
  },
  {
    id: '573', date: '2026-10-23', title: 'Archive, My Bets and the phone open faster',
    text: 'The Archive and 🎟 My Bets open about three times faster: the Placed ledger was looking up each leg\'s card date by reading all 52,000 archive rows once per leg, and the page measured itself twice before drawing. On the laptop the Archive also keeps its rows in memory between opens and reads them again only after a settle or fetch changes them. Every page load also used to re-file the past fight results of everyone on the card by reading the whole 9 MB archive about 2,600 times and writing it back almost as often, even when nothing had changed, which kept the laptop busy in the background for a long while after each open. Now it is one read per fighter and a write only when a result actually changes. The phone site now shows its saved copy straight away and checks for newer data after. If newer data is there and you haven\'t touched the screen yet, it switches to it on its own; once you have, the pill offers ↻ Fresh data · tap to load. The pill also stops saying "✓ Sent" every time you open the site when nothing was sent. Nothing looks different.',
    where: 'Data > Archive · 🎟 My Bets · phone site', open: '[data-view="mybets"]',
  },
  {
    id: '572', date: '2026-10-23', title: 'Fight Hub: tabs inside an open fight',
    text: 'An open fight now has a bar across its top that stays in view while you scroll through it: the two fighters, ‹ and › to step to the fight before or after, and tabs for ALL · LEANS · FP · SS · TD · CTRL · FT · KD · TRENDS · MODELS. A tab shows only that part of the fight (SS shows the SS and round 1 leans and both fighters\' SS histories), so you don\'t scroll past 30 panels to reach one stat. ALL shows everything, as before. The tab you pick stays picked as you step from fight to fight and next time you open the analyzer. Closed fights look the same.',
    where: 'Fight Board: open any fight',
  },
  {
    id: '570', date: '2026-10-23', title: 'Faster ways around the analyzer',
    text: 'An open fight now has ‹ PREV and NEXT › above and below it: one tap closes it, opens the next fight on the card and puts it at the top (← / → on the laptop, swipe sideways on the phone). Your bets have their own 🎟 My Bets tab: Card Exposure, both ledgers, Bankroll and your season breakdowns, without going through Archive (Archive still has them too). Press K (or 🔍 Search in the phone\'s Data sheet, or hold the Board tab) to find a fighter, a screen, an Archive section or an action like Add bet. The ⋯ More menu lists the card-week actions first and the upkeep ones under a divider. On the phone, Over and Under moved to chips at the top of the board, and the tab bar is now Board · Picks · Parlay · Bets · Live · Data, where Live opens the fight night tracker.',
    where: 'Tab row: 🎟 My Bets · press K to search', open: '[data-view="mybets"]',
  },
  {
    id: '571', date: '2026-10-23', title: 'Rule Scoreboard and Challengers glow-up',
    text: 'Both boards in the Archive get the Report Card look: a faint grid, lit top edges and corner brackets on each card, the big hit rate inside a segmented ring that fills to the number, a taller segmented meter with a 0 to 100 scale and a gold diamond on the promise, lit labels on each row, glass card chips and a glass verdict bar in the status colour. A second layer adds depth: a grid floor under each board, a glass header plate and a bevelled frame on each card, an orbit ring with tick marks around the hit-rate ring, and the meter set in a recessed channel. Same rows, same order, same colours; only the look changed.',
    where: 'Archive > Rule Scoreboard and Challengers',
  },
  {
    id: '569', date: '2026-10-23', title: 'Ledgers keep every bet',
    text: 'Placing a slip from the Parlay Lab used to keep only the newest 30 slips on a card, so your 31st slip on UFC 333 quietly deleted the three oldest Underdog slips ($175 staked). That cap is gone, and so is a hidden 20-card limit on both ledgers that would have started deleting your oldest cards. Nothing else changes.',
    where: 'Archive > Parlays',
  },
  {
    id: '566', date: '2026-10-23', title: 'Live pace in the fight night tracker',
    text: 'On card night your laptop now reads the round stats UFCStats posts while a fight is still going (round 1 shows up during round 2) for the fight on now and the next one, if you hold a leg on them. Those are the official counts, so a recount can\'t fool it. Each leg on that fight gets a gold LIVE chip. After round 1, an SS leg shows its count and the chance it lands: on your past cards it was right 89% of the time when it said 80% or more, or 20% or less. A leg already past its line on the official count shows ✓ or ✗ straight away, and a leg down to 25% or less gets a HEDGE? tag. Grading still waits for the result.',
    where: 'Top bar on card day: 📺 FIGHT NIGHT', open: '#fightNightBtn',
  },
  {
    id: '565', date: '2026-10-23', title: 'Snappier clicking around',
    text: 'Switching tabs and opening fights is quicker. Each tab switch used to restyle the whole page three to five times over, and every row it drew set off another restyle across the page; now it restyles once. Nothing you can see looks different.',
  },
  {
    id: '564', date: '2026-10-23', title: 'OFF FORECAST chip',
    text: 'Generate Predictions now also works out where DraftKings should open each fighter\'s SS and TD lines, from the price, the rounds and how much UFC history they have. When a book posts a line 15% or more above that, the fighter\'s row gets a gold ▼ OFF FORECAST chip. On your past cards lines like that went under 69% of the time on SS and 75% on TD. Hover it to see the forecast and which books are high. It is a check on the board: the leans don\'t use it. Run Generate Predictions once after updating so the forecasts exist.',
    where: 'Fighter rows on the board, next to the other chips',
  },
  {
    id: '563', date: '2026-10-23', title: 'Same-fight finder in Parlay Lab',
    text: 'Parlay Lab now scans every fight on the card for pairs you can put on one app, one leg on each fighter, and prices each one by how often that kind of pair landed on your past cards on that app. Each pair shows that rate and how many past pairs it comes from, the value at the standard 2-pick 3x, the fair payout, and the 🎲 engine\'s check (gold when the engine also has the two landing together much more often than unrelated legs). It shows the best pair per fight. Tap one to add both legs to your slip.',
    where: 'Parlay Lab › 🎲 Same-Fight Finder (under Synergy Pairs)', open: '[data-view="parlaylab"]',
  },
  {
    id: '562', date: '2026-10-23', title: 'Card exposure map',
    text: 'A new Card Exposure section reads every open bet on the card, straight bets and slips from every book, and shows what each fight has to do for your money to come back: go long or end early, and which fighter has to win. Gold marks the side most of your money needs. It also warns when one outcome carries 40% or more of the card, when a slip needs a fight to go long and end early at once, and when two bets need exactly the same outcomes even though the legs are different.',
    where: 'Archive › Card Exposure (just above My Placed Ledger)',
  },
  {
    id: '557e', date: '2026-10-23', title: 'Round spreads grade from the scorecards',
    text: 'After a card, your laptop opens the card\'s Official Scorecards page on ufc.com, reads each judge\'s score for the round your RND SPREAD bet is on, and grades the leg: the fighter\'s three-judge total for that round minus the opponent\'s, plus your spread. It checks the cards against the result and the totals before it trusts a number, and leaves a leg for your ○ tap if a card is missing, a point was taken or it can\'t tell which corner is which. It keeps trying for five days after the card, since ufc.com posts the scorecards a while after the fights.',
    where: 'Archive › My Placed Ledger and My Parlay Ledger',
  },
  {
    id: '557g', date: '2026-10-23', title: 'Decision label, round spreads on finishes',
    text: 'A ROUND bet on Decision now just says Decision, in Add bet and in the ledgers (bets you already saved too). Round spreads grade themselves when the round ends in a finish: the fighter who finished it wins the leg whatever the spread. If the round never starts, the leg says the book voids it. A round that goes to the judges still waits for your ○ tap, until the scorecard reader lands.',
  },
  {
    id: '557f', date: '2026-10-23', title: 'Add bet fixed, Kalshi added',
    text: 'Add bet no longer freezes, and the top bar, view tabs and Slate Check no longer go blank after you close a window. The board now stays put behind a window, which sits on solid navy, so typing stays quick. Kalshi is in Add bet\'s book list.',
    where: 'More menu › ＋ Add bet › Book', open: '#addBetBtn',
  },
  {
    id: '557d', date: '2026-10-23', title: 'Smoother windows',
    text: 'Typing and moving around in Add bet (and every other window) no longer lags. The blurred board behind a window had to be redrawn on every keystroke; now the board hides while a window is open and the window sits on plain navy glass. Close it and the board is back where you left it.',
  },
  {
    id: '557c', date: '2026-10-23', title: 'R4, R5 or DEC in alt rounds',
    text: 'ALT ROUND has an R4, R5 or DEC option. It hits when the fighter wins in round 4, round 5 or by decision.',
    where: 'More menu › ＋ Add bet › stat: ALT ROUND', open: '#addBetBtn',
  },
  {
    id: '557b', date: '2026-10-23', title: 'Fight-result bets in Add bet',
    text: 'Add bet\'s stat list has a Fight result group: moneyline (ML), ITD, U-DEC and S/M-DEC wins, ROUND (exact round or decision), ALT ROUND (R1 or R2, R3 or DEC and the like), KO + RND and SUB + RND for method and round combos, GONE IN 60, and FIGHT U-DEC / FIGHT S/M-DEC for how the fight ends either way. Each takes ✓ YES or ✗ NO and a round list where it needs one. They grade on settle, in both ledgers and the fight night tracker. A round point spread (RND SPREAD) and OTHER, typed as the book words it, are graded by you: tap the leg\'s ○ in the ledger for ✓, again for ✗. Cards settled before this update have no result rows to grade from, so add these for upcoming cards.',
    where: 'More menu › ＋ Add bet › stat: Fight result', open: '#addBetBtn',
  },
  {
    id: '560', date: '2026-10-23', title: 'History read on every lean',
    text: 'The SS, TD, FT and FP panels on a fight card now show a History read. It starts from how often that stat\'s posted lines went over since March when none of the signals applied, then moves the number by each playbook signal that applies to this fighter (a -250 fight, a 3-fight win streak, 5 rounds, a year out, a line cut, the highest line posted and so on), each by what it was worth on settled lines. A gold AGREES or blue QUESTIONS THIS LEAN tag says whether it backs the model. It\'s a check on the lean, not a pick: tested as a pick on its own, it tied the model.',
    where: 'Open a fight › SS, TD, FT and FP panels',
  },
  {
    id: '558', date: '2026-10-23', title: 'High-line unders',
    text: 'When books post different SS, R1 SS or TD lines for a fighter, the under on the highest one hit 64% since March (70% when Pick6 was the high book). Best Picks unders now show a gold ▲ HIGH LINE tag when they are on that line, or a blue ▲ tag naming the book that posts higher. The Line Shop marks the highest SS and TD line with a gold ▲. A new Challenger, Under on the highest line, grades the idea on every card before it can change a pick.',
    where: 'Best Picks tags · Line Shop · Archive › Challengers',
  },
  {
    id: '557', date: '2026-10-21', title: 'DEC legs in Add bet, and a lighter window',
    text: 'Add bet has a DEC stat: the fighter wins by decision (FanDuel\'s "by Points"). Leave the line blank for 0.5; it grades on settle and in the fight night tracker like KO and SUB. A fight going the distance either way is still FT over. The window also opens on the click, and the board\'s glow pauses behind any open window, so typing in it stays smooth.',
    where: 'More menu › ＋ Add bet › stat: DEC', open: '#addBetBtn',
  },
  {
    id: '556l', date: '2026-10-20', title: 'Opens where you left off',
    text: 'After a reload, ↻ UPDATE READY or the phone\'s ↻ Fresh data, the analyzer goes back to the tab you were on, with the same fights open and the same spot on screen. Each device keeps its own. If you scroll before it gets there, your scroll wins.',
  },
  {
    id: '556k', date: '2026-10-20', title: 'Fight-day lines',
    text: 'Lines kept fetching by themselves only until midnight before a card. Now they refresh every 30 minutes on card day until 10 minutes before the first fight, so late moves, scratches and the closing line come in without Auto-fetch. The first fight\'s time comes from Underdog and PrizePicks, and the Slate Check countdown uses it.',
    where: 'Slate Check: ⏱ countdown (hover for the first fight\'s time)',
  },
  {
    id: '556j', date: '2026-10-20', title: 'Backup tidy-up',
    text: 'After Card week saves its backup, the old ones in Downloads are deleted. It keeps the newest of each kind, the last two days, and the last one before each card. The window shows what stays and why.',
    where: 'More menu › 🧹 Tidy backups', open: '#backupTidyBtn',
  },
  {
    id: '556i', date: '2026-10-20', title: 'Sync now on the phone',
    text: 'Tap the 📱 pill at the top of the phone site. If your laptop already sent newer data it loads; if not, the laptop sends a fresh copy on its next check, about 3 minutes, and the pill says when it is ready.',
    where: 'Phone: the 📱 pill in the top bar',
  },
  {
    id: '556h', date: '2026-10-20', title: 'Fight night tracker',
    text: 'Your bets on the card in fight order, each ✓ or ✗ as its fight grades, slips shown alive, cashed or busted, and the night\'s money. Results now grade all card day: the 5-minute check used to stop at 8 AM, before a US card started. On the phone it follows the card within about 5 minutes.',
    where: 'Top bar on card day: 📺 FIGHT NIGHT · More menu › 📺 Fight night', open: '#fightNightBtn',
  },
  {
    id: '556g', date: '2026-10-20', title: "What's new",
    text: 'After an update, this window lists what it brought, once per device. Every past entry stays in the More menu.',
    where: "More menu › 📝 What's new",
  },
  {
    id: '556f', date: '2026-10-20', title: 'Card week on autopilot',
    text: 'The morning after a card, your laptop runs Card week by itself while Chrome is open, and tells you when you next open the analyzer. If a step needs you, the Card week window opens itself. On the phone, ▶ RUN ON LAPTOP starts it.',
    where: 'More menu › 🗓\uFE0F Card week (Autopilot switch)', open: '#cardWeekBtn',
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
