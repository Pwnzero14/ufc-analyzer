# UFC Analyzer: guide for coding agents (Codex and others)

Read this whole file before changing anything. `CLAUDE.md` holds the same project rules for Claude sessions; where the two differ, the stricter one wins.

## What this is

A Chrome extension (Manifest V3) that collects UFC fighter prop lines from the books and pick'em apps (Pick6, Underdog, PrizePicks, Betr, DraftKings Sportsbook), pulls fighter history from UFCStats, and shows leans (over/under calls), Best Picks, a Parlay Lab and bet ledgers. The same analyzer also runs as a phone site (`web/`), fed by snapshots synced from the owner's laptop.

- Owner: Abdi. One user; this is his betting tool, not a product.
- Base branch: `feature/sleek-theme-v1`. Every change goes through a PR into it. Never push to it directly.
- His laptop runs an auto-update that pulls the base branch, builds, reloads the extension and syncs the phone site.

## Hard rules

1. **This repo is public.** Never put any of these in code, comments, commits, PR text, What's New or test fixtures: bet results, stakes, payouts, slips, ledgers, bankroll figures, brain notes, API keys, tokens, the phone-site URL or the sync key. Use made-up example numbers.
2. **Merge only when Abdi says "merge".** Open the PR and wait.
3. **One change per PR**, with a What's New entry (`src/config/whats-new.ts`, newest first, next free id) and a short description of what changed and how it was checked.
4. **Describe first, build on yes.** For a new feature, describe what it is, why it helps and how big it is, then wait. A "no" is final: don't build it or reword it into a yes. "Stop" means stop and wait.
5. **No scheduled jobs or background automation** of your own.
6. **Never propose Kelly or fractional-Kelly stake sizing.** Report edges and risks, not bet sizes.
7. **DraftKings:** price slips only. Never call anything that places a bet, and never store cookies, headers, tokens or login data. Don't look up DK same-game parlays before the Friday of fight week, unless he presses the start button.
8. **Model changes need the gate** (see below). A change to lean scoring, tiers, correlation passes or EV math bumps `MODEL_VERSION` in `src/config/index.ts`.
9. **Roadmap entries** in the brain need his approval before anyone builds them, and are never deleted.

## Private context (ask Abdi for access; never copy it into this repo)

- `Pwnzero14/ufc-brain`: Obsidian vault and shared memory. Before working on leans, lines, the model or fighter reads, read `Home.md`, its `CLAUDE.md`, `Rules/`, `Playbook/How we read fights.md` and the latest entries of `Lessons/Lessons.md`. Write lasting lessons back there, following its `CLAUDE.md`, and push right away.
  - Ideas go in `Roadmap/Future Research Queue.md` (needs a test) or `Roadmap/Future Feature Backlog.md` (ready to build). Each entry has a name, description, purpose, target props, difficulty, accuracy impact, data sources and status.
  - `Fighters/`, `Tags/`, `Playbook/` and `Model/` are rebuilt by `tools/build.py` from `source/`. Edit the source files and rebuild; never hand-edit the rebuilt folders.
- `Pwnzero14/ufc-snapshots`: the laptop drops a full backup every 3 hours. `gunzip -c snapshot.json.gz > backup.json` gives the same file as the app's ⋯ More › Backup, and `meta.json` › `exportedAt` gives its age. It holds his ledgers: keep it in a scratch folder outside this repo, read-only.
- After each merge, once the laptop shows the update, suggest the next 2 or 3 features and log any new one in the brain's `Roadmap/`.

## Layout

- `src/analyzer.ts`: the analyzer page, over 50,000 lines. Search for the feature you're touching and add code next to related code. Sections are marked with pass numbers in comments (`// ── 807 · ...`).
- `src/background.ts`: service worker (line fetching, settling, scorecards, DK pricing, alarms).
- `src/services/`: graders and builders (`outcome-bets.ts`, `fight-night.ts`, `card-recap.ts`, `model-gate.ts`, `pickem-ev.ts`, ...).
- `src/config/index.ts`: constants, `MODEL_VERSION` with a history comment per version, payout tables.
- `src/config/whats-new.ts`: What's New entries.
- `analyzer.html`: markup and all CSS. Later rules override earlier ones, and many use `#cardContainer` (id) specificity.
- `web/`: phone site (`phone-shim.js` stands in for `chrome.*` and syncs edits back as field-level ops).
- `dev/`: preview server, model gate, rechecks. `scripts/`: build, guard, snapshot drop.
- `.claude/skills/*/SKILL.md`: written workflows any agent can follow:
  - `ufc-lean-audit`: house rules for picks.
  - `grade-card`: card grading.
  - `add-scouting`: scouting reports.
  - `ufc-breakdowns`: breakdown notes.
  Read `ufc-lean-audit` before touching lean or pick code.
- `RESUME_*.md`, `ENHANCEMENTS.md` and similar files at the root are old session notes; treat them as history, not current truth.

## Build and check (before every commit)

```
npm ci
npx tsc --noEmit -p .        # type-check
node scripts/guard-invariants.js
npm run build                # runs clean + guard, then compiles to dist/
```

- His laptop compiles with TypeScript 5.9.3 and real `@types/chrome`, which is stricter than a stubbed setup. **Never pass a typed callback to `chrome.storage.local.get`.** Wrap it: `new Promise<Record<string, any>>(res => chrome.storage.local.get([...], res))`, or use the `storageGet` helper. A typed callback once broke his update.
- Don't commit a `dist/` you built locally unless the change needs it; the laptop builds it.
- **Preview:** `node dev/preview-server.js --backup <backup.json>` serves the analyzer on http://localhost:8123 and the phone site on `/phone`, both with a stubbed `chrome.*`.
  - Set `localStorage.whats_new_seen_v1` to the newest What's New id first, or the popup covers the page.
  - Check UI changes at phone width (390px) as well as desktop.

## Model changes and the gate

1. Build the old and new leans for the last settled cards: two versions' saved lean snapshots, or `--old-file` / `--new-file` lean files for a candidate.
2. Run `npm run build`, then `npm run gate -- <backup.json> --md` (add `--old-file a.json --new-file b.json` for a candidate).
3. Paste the gate block into the PR. **FAIL means don't ship.** THIN means too few legs changed sides to judge: say so.
4. New flip rules follow the existing pattern: undo first and apply last in the post-pass, add a row to the Rule Scoreboard, and add a rule switch (see `v85` / `v89` in `src/analyzer.ts`).
5. Check a rule on cards it wasn't built from (walk-forward) and by thirds of the season. In-sample tables here have overstated results by about 6 points.

Findings so far (details in the brain's `Lessons/` and `Rules/`):
- Stat unders are the strongest leans: TD, R1 SS and SS unders hit about 68-76%.
- FP (fantasy point) leans are close to a coin flip. FP is mostly the win (winners clear about 77%, losers about 5%), and a fighter's own FP average against the line predicts nothing.
- Only the title main event is 5 rounds. Never infer 5 rounds from card position.

## Domain traps (learned the hard way)

- **Placeability:** a dog's FP under is blocked on Pick6 and Betr, but available on Underdog and PrizePicks (`PICKEM_UNDER_FORBIDDEN_PLATFORMS`). Betr lists only some dogs. Missing DraftKings lines are normal: DK posts props progressively.
- **Combo props:** a PrizePicks or Underdog line that roughly equals both fighters' lines added together is a combo leak.
- **Same-fight correlation:** at most one FP pick per fight. Fight time (FT) is shared, so opposite-direction FT picks on one fight contradict each other. A volume over against a finish-driven opponent needs rounds.
- **Draws:** a 2-way moneyline is void. A DraftKings same-game-parlay moneyline is 3-way, so a draw loses it. Bets that need a winner lose on a draw.
- **Pick6 purple payouts** are stored as RETURNED. TO WIN stays the slip's normal price, so payout learning isn't skewed.
- **Phone vs laptop:** on the phone, Bets reads the last full sync while Fight Night reads the laptop's newer live summary.
- **Name matching:** UFCStats spellings differ from the books' ("Cong Wang" vs "Wang Cong"). Check the alias tables before assuming a scraper is broken.

## Writing style for anything Abdi reads

Plain words, short sentences, numbers with their sample size ("45 of 144"). Say what was checked and what wasn't. No hype.
