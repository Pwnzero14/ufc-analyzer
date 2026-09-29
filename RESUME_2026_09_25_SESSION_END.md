# RESUME — 2026-09-25 (Fri, 01:40) · first cloud session

Adds to `RESUME_2026_09_24_NIGHT.md` (still the main handoff — its Friday/Saturday/
Sunday plan, the Vieira FP OVER "do not place", and the Sunday trace removal all stand).

## STATE
- **GLOW-UP 460 shipped** (096e2f6) → merged `--no-ff` into `feature/sleek-theme-v1`
  (ff54527) and `master` (44cc120). **Next GLOW-UP: 461.** MODEL_VERSION still **50**
  (display-only).
- **Not yet seen live:** the 01:37 reload still showed the old board (Pick6/Underdog,
  ▲ ▲ BEST OVERS, DRAFTKINGS_SPORTSBOOK) → the local extension folder had not pulled.
  `git pull` on master (or feature), then ↻ in chrome://extensions.

## GLOW-UP 460 — Best Picks, five levels
- L1 book chip wears its book colour (`--bk`); "refined glass" (~21702) `!important`
  had greyed every chip — another dead rule.
- L2 book chip reads P6 / UD / BTR / DK (`BP_SLATE_BOOK_ABBR`), full name in tooltip. (TS)
- L3 column titles: one ▲/▼ (the text glyph + a ::before at ~16986 doubled it).
- L4 line readouts `min-width: 66px` → the boxes stack as a column.
- L5 archive chips: DRAFTKINGS_SPORTSBOOK→DK, PICK6→P6, Fantasy→FP. (TS)
- Measured (fixture, 1707px): fully hidden rail chips 3 → 1; headers 42/42; first rows
  level. At 1440px the column tops were 20px apart (archive line wrapped) → now level.
- **Known open:** `⚠ CHECK LINE` still clipped ~15px on TD rows. Offered `⚠ LINE`;
  user hasn't decided.

## CLOUD SESSIONS — set up so each one starts ready
- **SessionStart hook** (`.claude/hooks/session-start.sh`, registered in
  `.claude/settings.json`): cloud-only, runs `PUPPETEER_SKIP_DOWNLOAD=1 npm install`,
  so `npm run build` works from the first turn. Local sessions skip it.
- **Best Picks preview without the user's data** — `dev/bp-fixture/`:
  `node dev/preview-server.js &` then `node dev/bp-fixture/shot.js out.png [level.css] [width]`.
  It loads the real `analyzer.html`, swaps in fixture rows built like the row builder
  (~11551) from the 09-25 board, screenshots, and prints the alignment guard (header
  heights, first-row tops, row heights, rail chips fully hidden). Pass a CSS file to
  preview a level before writing it. `PROBE='<js>'` prints any computed value.
  Keep `fixture.js` in step with the builder when row markup changes.
- The layout numbers are real (the browser isn't hidden). Data-driven work (audit,
  settle, calibration) still needs a backup from the user.
- The cloud session pushes to its own `claude/*` branch; merge to feature/master only
  when the user asks.
