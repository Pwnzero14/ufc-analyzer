# UFC Analyzer

## Shared brain

Every Claude working on this repo shares one memory: the private repo `Pwnzero14/ufc-brain`, an Obsidian vault. On Abdi's laptop it sits at `ufc-brain/` inside this folder (excluded from this repo's git).

- Before any work on leans, lines, the model or fighter reads: get the brain (`git -C ufc-brain pull` on the laptop; in a cloud session attach `Pwnzero14/ufc-brain` and clone it), then read its `Home.md`, `CLAUDE.md`, `Rules/` and `Playbook/How we read fights.md`.
- When you learn something lasting (a lesson after a card, a rule backed by numbers, a fighter read), write it into the brain following its `CLAUDE.md`, then commit and push right away so the other account sees it.
- This repo is public. Never copy brain notes, betting results, keys or ledgers into it.

## Model changes

A pass that bumps `MODEL_VERSION` (pick logic) runs the model gate first and pastes its block into the PR: build the old and new leans for the last settled cards (two versions' saved snapshots, or leans files for a candidate), then `npm run build` and `npm run gate -- --md` (or `--old-file`/`--new-file`). FAIL means don't ship. THIN means too few legs changed sides to judge, so say so in the PR.
