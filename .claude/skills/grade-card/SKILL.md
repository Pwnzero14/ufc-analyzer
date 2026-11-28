---
name: grade-card
description: Grade a finished UFC card into the shared brain (GLOW-UP 639). Use when the user says "grade the card", "do the card review", "write up last night's card", or asks how the model, scout reads, breakdowns, Challengers or his bets did on the last card.
---

# Grade the card

The morning after a card, once results settle, the laptop writes a recap beside the
project: `breakdowns/recap/<date>-<card>.md` and a `.json` copy with the same data
(services/card-recap.ts). It grades every lean by source:
- the Best Picks board
- every stat lean the model had
- the 🔎 scout reads, split by whether each one backed the model or went against it
- the 🎙 breakdown leans
- each ⚑ Challenger
- his own legs

It also lists the tracked Challengers that are ready for his call, counted over all cards so far, each with its same-side base (and its split by stat when it calls more than one).

It also lists each flip rule (the Rule Scoreboard's rules, such as v64 TD) with its side's record since it shipped, its status, its legs on this card and card by card, its switch and its same-side base, and marks with ⚠ any rule that needs a look.

It also lists the biggest board misses, each with what every source said about it.
This skill turns that recap into the brain's card note and lessons.

## Where things are

- The recap lives in the project folder on his laptop (Downloads/ufc_project_v2/breakdowns/recap/). From a cloud session linked to the laptop, that is `$HOME/mnt/ufc_project_v2/breakdowns/recap` in device_bash.
  - Read the newest `.md`.
  - Open the `.json` when you need a row the Markdown leaves out.
  - If the file is missing, the analyzer's 🎙 Breakdowns window has a ↻ button that writes it again.
- With no laptop (the Thursday study loop grades any card still ungraded this way): run `npm run build`, then `node dev/fetch-snapshot.mjs`, then `node dev/recap-from-snapshot.mjs <that backup> /mnt/project-files/recaps`.
  - It writes the same `.md` and `.json` from the phone-site snapshot, with the same builder and the same pre-card cut.
  - It says PARTIAL when some fighters have no result yet. Results settle on the laptop only (⋯ More > 🗓 Card week).
  - It exits 2 when nothing has settled, so there is nothing to grade yet.
- The brain is the private repo `Pwnzero14/ufc-brain`. Follow its `CLAUDE.md`: pull first, commit small, push right away.

## Steps

1. Pull the brain. Read `Home.md`, `CLAUDE.md`, `Rules/`, `Playbook/How we read fights.md`, and the card's note in `Cards/`. Create the note if it's missing; `Cards/UFC 333.md` shows the shape.
2. Read the recap. Check that it's complete: if fewer than all fighters have settled, say which ones are missing and grade what's there.
3. Write the card note:
   - In the frontmatter, set `graded:` to today's date. If the recap was PARTIAL, leave `graded:` unset, add `partial: <today>, X of Y settled`, and say which fighters are missing, so a later pass finishes it.
   - Add one line with the model's record ("Model leans X/Y (Z%)"), and the board's record if it's different.
     - Under the board's record the recap splits it into the picks a flip rule made (with each rule's share) and the rest of the board. Give both beside the board's record, so a card where the rules' picks dragged the board down shows it.
   - Add the **scout reads**: grade each one listed in the card note against the recap, and give the record split by effect. Say plainly whether the +4/−5 helped on this card. Since MODEL v74 these reads move leans, so this record decides whether they keep doing it.
   - Check the scout grades with the brain's grader, which uses the archive's main posted line (DK, then UD, PP, Pick6, Betr): get a backup (`node dev/fetch-snapshot.mjs` prints its path; on the laptop the newest `ufc-storage-backup-*.json` in Downloads works too), then in the brain run `python3 tools/scout_grade.py <backup> "Cards/<card>.md"` (`python` or `py` on Windows). Where its grade differs from the recap's, say which line each used.
   - Then run `python3 tools/scout_grade.py <backup> --by-type` and replace the **Running record** line under "Scout read record by type" in the brain's `Roadmap/Future Research Queue.md` with the new totals and each type's record against its base rate, dated today. If a type that moves leans sits below its base rate over 40 or more reads, tell him; the model only changes on his OK. The backup holds his ledgers: keep it out of both repos.
   - Add the **breakdown leans** and **Challengers** records, with one line each. A Challenger that has lost is worth flagging.
   - If the recap lists **⚑ Ready for your call**, add a **Ready for your call** line to the card note for each Challenger in it. These are tracked Challengers with 40+ settled legs where they differ from the live lean. Give each one's record, its record by third and its status (WINNING, LUCKY?, TOO CLOSE or LOSING). Where the line gives its same-side base (how taking its side on every posted line of its stats on its cards did), put that beside the record with how many points better or worse it did: on legs where the live model has no lean, it is a fairer bar than 50%. The status still compares it with the live lean, so leave that as the recap gives it. Where it also gives the split by stat, add that too, and say which stats did better or worse than their own base, so he can keep or drop one stat instead of the whole idea. Then ask him in your reply whether to keep tracking it, drop it or promote it. If the recap says the count came before this card's results, say so. Don't drop a Challenger or change the model without his OK.
   - If the recap lists **⚑ Flip rules**, add a **Flip rules** line to the card note. Give each rule that had legs on this card its record here, then its record since it shipped and its status as the recap gives it (ON TRACK, BEHIND, FAILING, EARLY or SWITCHED OFF). Name every rule marked ⚠ with its numbers and why: FAILING (its side hit 50% or less, no better than the side it replaced), switched off, or worse than its same-side base (taking its side on every posted line of its stat on its cards did better, so it changes picks without picking better legs). Then ask him in your reply whether to keep it, change it or roll it back. A rule that waits for its first leg needs no line. If the recap says the count came before this card's results, say so. Don't change, switch or roll back a rule without his OK.
     - Under each rule the recap lists the leans it flipped on this card, each graded on the rule's side at the line it was read at: "on the board" marks a Best Picks pick, and "would have flipped it" marks a switched-off rule's lean that stayed on the other side. Name them in the Flip rules line (fighter, stat, side, line, result), and give the card's totals from the recap's "On this card" line.
     - A board pick the recap marks as flipped by a rule (under **Biggest board misses**, and "flipped by" in the board list) was the rule's call. Grade its miss against the rule, with the rule's record and status, and write any lesson from it about the rule, not about the model misreading that fighter.
   - Grade the **brain reads**, if the card note has a "Brain reads before the card" section (locked on card week, before the first fight). Grade each call against the recap: an SS verdict against that fighter's main strikes line, a CTRL read against his control line (or, with no line, whether he controlled a quarter of the fight), and the round 1 and control calls against who actually landed or controlled more. Give one record per kind of call, and say how the calls that disagreed with the board did. Never rewrite the locked calls after the card.
   - Under **Lessons**, write two to five lessons, each tied to a miss or a pattern in the recap, with its numbers. Write facts in your own words. A lesson isn't a rule.
4. Add one dated line to `Lessons/Lessons.md` that links the card, in the same style as the lines above it.
5. Arcs: when the card changed a fighter's story (a first KO loss, a big win, a layoff), update `source/arcs.json` or `source/fighters.json` and rebuild (`python3 tools/build.py source .`). Don't hand-edit `Fighters/`.
6. Only propose a new rule in `Rules/` or the playbook when the numbers across cards back it, not one card. Otherwise, park it as a trend to watch in the card note.
7. Commit and push the brain. Tell him the headline (model, board, scout, his legs), the one or two lessons that matter, any Challenger ready for his call, and any flip rule marked ⚠ with the board picks it made on this card. Ask before changing any model code.

## House rules

- The analyzer repo is public. Never copy recap numbers, bets or ledger figures into it. They go in the brain only.
- His money lines in the recap ("staked $X, back $Y") only count returns he recorded. Say so if you quote them.
- Grade from the recap and the archive, not from memory of what the leans were.
