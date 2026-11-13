# UFC Analyzer

## Shared brain

Every Claude working on this repo shares one memory: the private repo `Pwnzero14/ufc-brain`, an Obsidian vault. On Abdi's laptop it sits at `ufc-brain/` inside this folder (excluded from this repo's git).

- Before any work on leans, lines, the model or fighter reads: get the brain (`git -C ufc-brain pull` on the laptop; in a cloud session attach `Pwnzero14/ufc-brain` and clone it), then read its `Home.md`, `CLAUDE.md`, `Rules/` and `Playbook/How we read fights.md`.
- When you learn something lasting (a lesson after a card, a rule backed by numbers, a fighter read), write it into the brain following its `CLAUDE.md`, then commit and push right away so the other account sees it.
- This repo is public. Never copy brain notes, betting results, keys or ledgers into it.

## Fresh data

The laptop's auto-update copies the newest phone-site snapshot into the private repo `Pwnzero14/ufc-snapshots` every 3 hours and after each update (`scripts/snapshot-drop.mjs`). In a cloud session that needs his current board, ledgers or leans: attach it (read), clone it, `gunzip -c snapshot.json.gz > backup.json` (the same file as ⋯ More > Backup), and check `exportedAt` in `meta.json` for its age. Since pass 787 it also holds `line-archive.json.gz`, the weekly copy of the line archive (`line_history_archive_v1`, every line each book posted per card, which the snapshot leaves out): `gunzip -c line-archive.json.gz > line-archive.json`; `meta.json` › `arch` says when it was copied. Keep the backup in the session scratchpad: it holds his ledgers, so it never goes into this repo, the brain, a PR or a published page.

## Model changes

A pass that bumps `MODEL_VERSION` (pick logic) runs the model gate first and pastes its block into the PR: build the old and new leans for the last settled cards (two versions' saved snapshots, or leans files for a candidate), then `npm run build` and `npm run gate -- --md` (or `--old-file`/`--new-file`). FAIL means don't ship. THIN means too few legs changed sides to judge, so say so in the PR.
