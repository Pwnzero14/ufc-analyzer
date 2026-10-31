---
name: add-scouting
description: Add the week's FightingStats matchup reports to the shared brain and turn them into the analyzer's scout reads (GLOW-UP 642). Use when the user says "add the scouting", "add the FightingStats reports", drops new report PDFs in, or the analyzer's 📥 inbox shows new reports.
---

# Add the scouting

Each week Abdi saves the free FightingStats Patreon matchup reports (PDFs, one per fight) into
`FIghtingStats/` in the project folder. The laptop lists them in `breakdowns/scouting-inbox.json`,
and the analyzer's 🎙 Breakdowns window shows how many are new. This skill does the whole job and
marks them as read.

## Where things are

- **Laptop project folder** (Downloads/ufc_project_v2), `$HOME/mnt/ufc_project_v2` in device_bash:
  - `FIghtingStats/*.pdf`: the reports.
  - `breakdowns/scouting-inbox.json`: the auto-update's listing of the PDFs.
  - `breakdowns/scouting-done.json`: the ones already read. This skill writes it.
  - `breakdowns/card.json`: the card, with the exact spellings.
  - `breakdowns/notes.json`: where the scout reads go.
- **The brain:** the private repo `Pwnzero14/ufc-brain`. Follow its `CLAUDE.md`: pull first, commit small, push right away.
- **This repo's `scripts/scouting-digest.py`:** prints the parts of one report worth reading (brief, betting snapshot, injury and style dossiers) from its `pdftotext -layout` text.

## Steps

1. **Find the new reports.** They're the files in `scouting-inbox.json` that aren't in `scouting-done.json` (or are newer). Stage those PDFs into the workspace with device_stage_files.
2. **Extract.** For each report, run `pdftotext -layout <pdf> <txt>`, then `python3 scripts/scouting-digest.py <txt>`. Read the whole digest. Open the full text when a section was cut short.
3. **Write one scouting note per fighter** in the brain at `source/scouting/<Fighter>.md`:
   - **Name:** use the exact name from `source/fighters.json` when he's in it, otherwise the card's spelling.
   - **First line:** `**FightingStats report, <card date> card (as of <report date>)**, against <Opponent>.`
   - **Then bullets:** Profile, Form, UFC numbers, How he wins, Risks, Keys here (with the market and its date).
   - **In your own words**, built from the numbers. Never paste report text.
   - **Check odds and lines against the live board.** If one looks wrong (a report once had Gall −900 when it should have been the other way round), say so in the note and use the live price.
4. **Rebuild and check:** `python3 tools/build.py source .`. Then check `git diff` touches only the intended notes, plus `app.json`, which the analyzer's 📓 chips read.
5. **Write the card note.** In `Cards/<card>.md`, under "FightingStats matchup reports", add one line per fight with both fighters' wikilinks. Keep it hand-written: no rebuild touches `Cards/`.
6. **Write the scout reads** into `breakdowns/notes.json` (the ufc-breakdowns skill has the shape):
   - Set `scoutSource: { id: "fs", name: "FightingStats", asOf: "<report date>" }`.
   - Give each fight a `scout` list: one read per prop, only where the numbers clearly point one way. Each read is `{ fighter, stat, dir, why }`: `fighter` is null for `ft`, `stat` is one of fp/ss/ss_r1/td/ft/ctrl, `dir` is over or under, and `why` is under 15 words, with the number.
   - These move the model (+4 when the model already leans the same way, −5 when it leans the other way), so leave a prop out when the report's numbers don't settle it.
   - Keep the analysts' `sources`, `picks` and `signals` as they are, and set a new `at`.
   - **Writing it back:** stage the laptop's current file first and edit that copy. Then write it back with device_commit_files, using a staged file name you haven't used before, and the device file's current `mtimeMs` as `expectedMtimeMs` (from device_list_dir). A reused staged name can write back an older file.
   - Check it on the laptop with `node scripts/bd-check.mjs breakdowns/notes.json`.
7. **List the reads in the brain.** In the card note, add them under "Scout reads in the model (v74)", so they're graded after the card.
8. **Mark the reports as read.** Write `breakdowns/scouting-done.json` as `{ "v": 1, "card": "<card key>", "at": "<ISO>", "files": [{ "name": "<pdf>", "mtime": <mtime from the inbox> }, …] }`. Merge it with the files already listed there. The 📥 count clears within a few minutes.
9. **Commit and push the brain.** Tell Abdi how many fighters and reads went in, and anything that looked off (odds, missing pages, a fight that's off).

## House rules

- This repo is public. Report content, scouting notes and scout reads go in the brain and the gitignored `breakdowns/` folder only, never in this repo.
- A scout read needs a number behind it. "He's the better fighter" isn't a read.
- One read per prop. If two numbers point opposite ways, leave the prop out.
