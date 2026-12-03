// ── CONFIGURATION ────────────────────────────────────────────────────────
// Centralized config for platforms, selectors, API endpoints, and constants

export const CONFIG = {
  platforms: {
    pick6: {
      id: 'pick6',
      label: 'Pick6 (DraftKings)',
      color: '#63b3ed',
      // 2026-06-11: `/category/46?sport=UFC` now DEAD — it redirects a logged-out
      // browser to the Pick6 homepage (World Cup), scraping 0 UFC fighters. The
      // live entry point for the current card is the bare root `/?sport=UFC` (what
      // the in-app UFC tab navigates to). The SPA loads UFC fighter cards + stat
      // tabs from there; the content script clicks through SS/TD tabs to capture.
      // DK has used /category/46, /category/129, and bare ?sport=UFC across the
      // past months — if Pick6 fetching breaks, first check what URL a logged-out
      // browser actually lands on for the current card (click the in-app UFC tab).
      url: 'https://pick6.draftkings.com/?sport=UFC',
    },
    underdog: {
      id: 'underdog',
      label: 'Underdog Fantasy',
      color: '#9b4ae8',
      url: 'https://underdogfantasy.com/pick-em/higher-lower',
    },
    betr: {
      id: 'betr',
      label: 'Betr Fantasy',
      color: '#ff6b2b',
      url: 'https://betr.app/fantasy',
    },
    prizepicks: {
      id: 'prizepicks',
      label: 'PrizePicks',
      color: '#3bcf8e',
      url: 'https://app.prizepicks.com/board',
    },
  },

  // ── DOM SELECTORS ─────────────────────────────────────────────────────
  selectors: {
    pick6: {
      cardButton: '[data-testid="cardButton"]',
      playerCard: '[class*="PlayerCard"], [class*="player"], [class*="Pick"]',
    },
    underdog: {
      overUnderCell: '[data-testid="over-under-cell"]',
      mmaIcon: '[data-testid="test-icon-mma"]',
      nameSelector: '[class*="nameAndButtons"] [class*="name"], [class*="playerName"], [class*="displayName"]',
    },
    draftkings: {
      tdLabel: 'Total Takedowns Landed O/U',
      betButton: '[class*="Bet"], [class*="Button"]',
    },
  },

  // ── API ENDPOINTS ─────────────────────────────────────────────────────
  api: {
    underdog: [
      'https://api.underdogfantasy.com/v2/over_under_lines',
      'https://api.underdogfantasy.com/v1/over_under_lines',
    ],
    ufcstats: {
      upcoming: 'http://www.ufcstats.com/statistics/events/upcoming?page=all',
      completed: 'http://www.ufcstats.com/statistics/events/completed?page=all',
      base: 'http://www.ufcstats.com',
    },
  },

  // ── POLLING & TIMING ──────────────────────────────────────────────────
  polling: {
    schedule: {
      // Days until event -> poll interval
      earlyWindow: { daysUntil: 6.5, intervalMinutes: 60 }, // Sunday
      midWindow: { daysUntil: 4, intervalMinutes: 30 },     // Monday
      wednesdayWindow: { daysUntil: 2.5, intervalMinutes: 15 }, // Wed
      lateWindow: { daysUntil: 0, intervalMinutes: 5 },     // Thu-Fri
    },
    scrape: {
      maxAttempts: 20,
      attemptIntervalMs: 1500,
      timeoutMs: 35000,
      scrollTimeoutMs: 12000,
      scrollIntervalMs: 600,
    },
    storage: {
      cacheExpireMs: 7200000, // 2 hours
      pollAlarmName: 'ufc_line_poll',
    },
  },

  // ── STAT VALIDATION ───────────────────────────────────────────────────
  validation: {
    fp: { min: 5, max: 300 },
    ss: { min: 1, max: 300 },
    td: { min: 0.5, max: 20 },
  },

  // ── HTTP HEADERS ──────────────────────────────────────────────────────
  http: {
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    defaultTimeout: 15000,
  },

  // ── LOG LEVELS ────────────────────────────────────────────────────────
  logging: {
    debug: false, // Set to true for verbose logs
    prefix: '[UFC]',
  },
} as const;

// ── EVENT SCHEDULE (always Saturday, lines drop on predictable windows) ──
export const LINE_DROP_SCHEDULE = {
  sunday: { window: 'earlyWindow', label: 'Underdog SS/TD + PrizePicks SS/TD' },
  monday: { window: 'midWindow', label: 'Underdog/PrizePicks SS/TD continued' },
  wednesday: { window: 'wednesdayWindow', label: 'Pick6 FP lines' },
  thursday: { window: 'lateWindow', label: 'Betr FP + PrizePicks FP' },
  friday: { window: 'lateWindow', label: 'Betr FP (latest), PrizePicks FP' },
};

// ── FANTASY SCORING (identical for Pick6, Underdog, and Betr) ──────────
// Source: pick6.draftkings.com/pick6-rules-and-scoring-ufc
//         help.underdogfantasy.com/en/articles/10905385-pick-em-scoring-mma
export const FANTASY_SCORING = {
  sigStrike: 0.4,      // counts as strike 0.2 + sig strike 0.2
  nonSigStrike: 0.2,
  controlTimePerSec: 0.03,
  takedown: 5,
  reversal: 5,
  knockdown: 10,
  quickWinBonus: 25,   // R1 finish in ≤60 seconds
  winBonus: {
    round1: 90,
    round2: 70,
    round3: 45,
    round4Plus: 40,
    decision: 30,
  },
} as const;

// ── PRIZEPICKS FANTASY SCORING (different from Pick6/UD/Betr) ───────────
// Source: PrizePicks app → MMA Fantasy Score Breakdown
// Notes: only sig strikes count (no non-sig, no control time, no reversals).
//        No quick-finish bonus. Submission attempts score 4 each (parsed from
//        UFCStats col 7 — the SUB. ATT column — during settlement).
export const PRIZEPICKS_SCORING = {
  sigStrike: 0.5,
  nonSigStrike: 0,
  controlTimePerSec: 0,
  takedown: 5,
  reversal: 0,
  knockdown: 10,
  submissionAttempt: 4,
  winBonus: {
    round1: 50,
    round2: 40,
    round3: 30,
    round4Plus: 20,   // 4th and 5th round wins both score 20
    decision: 10,
  },
} as const;

// ── FIGHTER NAME ALIASES ───────────────────────────────────────────────
// Platform spelling (key) → UFCStats canonical form (value). Keys are written
// in the title-cased shape analyzer's normalizeName produces; both sides are
// re-normalized by each consumer before use, so casing/spacing here is just for
// readability. Shared by analyzer.ts (normalizeName) and the settle path in
// background.ts so card-pair matching, opponent resolution, and archive
// settlement all agree on one canonical name. Add new entries when a platform
// lists a fighter in a different order/spacing than UFCStats.
export const NAME_ALIASES: Record<string, string> = {
  'Jung Young Lee':   'Jeongyeong Lee',
  'Jungyoung Lee':    'Jeongyeong Lee',
  'Su Sumudaerji':    'Su Mudaerji',
  'Sumudaerji Su':    'Su Mudaerji',
  'Sumudaerji':       'Su Mudaerji',
  // Chinese / Asian fighters where platforms (UD, Pick6) use one order/spacing
  // and UFCStats uses another. Right-hand side mirrors the UFCStats canonical
  // form on the event page.
  'Yadong Song':      'Song Yadong',
  // UFCStats writes "YiSak Lee" with an internal capital S. normalizeName
  // title-cases each word ("Yisak Lee"), so the canonical form is "Yisak Lee".
  'Yi Sak Lee':       'Yisak Lee',
  'Qileng Aori':      'Aoriqileng',
  'Aori Qileng':      'Aoriqileng',
  'Aori Aoriqileng':  'Aoriqileng',
  'Harris Carlston':  'Carlston Harris',
  // 2026-08-31 (Hooker vs. Parnasse): UD lists the full "Matthieu Letho Duclos";
  // UFCStats and the card roster use "Matthieu Duclos". Caught BEFORE it cost
  // anything — his UD FightTime 7.5 archived fine, because namesMatch is
  // surname-token based and duclos/duclos matches on both sides. The exposure is
  // resolveVsArchive, which does NOT use namesMatch: it looks up an EXACT
  // `event|normalizedName|propType` key, so a leg placed under "Matthieu Duclos"
  // would never find a row filed under "Matthieu Letho Duclos". That is the exact
  // shape of the 8 legs (Orolbai, Sumudaerji) the 2026-08-30 ledger audit could
  // not re-grade until aliases were applied.
  'Matthieu Letho Duclos': 'Matthieu Duclos',
  // 2026-09-23 (Rosas Jr. vs. Barcelos, found by a pre-card archive probe): two
  // more of the same shape on THIS board. Both directions confirmed against
  // `upcoming_ufc_card`, which is the UFCStats roster the settle path writes
  // under — the canonical spellings are "Alatengheili" and "Mickey Gall".
  //
  //   Heili Alatengheili — holds this week's ONLY archived line for him. The
  //     board roster key is the bare "Alatengheili", so the line and the row
  //     that has to grade it are already under different keys.
  //   Mikey Gall — a live-side TYPO. His 11 UFCStats result rows (UFC 273,
  //     UFC 309) are filed under the correct "Mickey Gall"; this week's 2 line
  //     rows went in under "Mikey". normalizeName cannot bridge a changed
  //     letter, so his history and his current lines are two fighters.
  //
  // Same exposure as Duclos above: the live board merges fine on surname tokens,
  // resolveVsArchive does not — it needs an EXACT event|normalizedName|propType.
  'Heili Alatengheili': 'Alatengheili',
  'Mikey Gall':         'Mickey Gall',
  // 2026-09-25 (vs. John Castaneda): Underdog, PrizePicks and DK split him into
  // two words, "Alateng Heili". Nothing mapped that form, so his UD/PP rows never
  // joined the card, and Castaneda's UD/PP rows (opponent "Alateng Heili") were
  // dropped by the stale-opponent guard as priced against someone off the card.
  'Alateng Heili':      'Alatengheili',
  'Heili Alateng':      'Alatengheili',
  // 2026-09-04 (same card, found by the pre-card audit): THREE more variants on
  // this one board, each holding the ONLY copy of that book's lines. Underdog and
  // PrizePicks carry no canonical record at all for Hooker or Naimov -- their UD/PP
  // SS and Round-1 SS live exclusively under the long spellings:
  //     Dan Hooker      -> UD r1 14.5,  PP ss 30.5 / r1 14.5
  //     Muhammad Naimov -> UD ss 24.5 / r1 11.5,  PP ss 28.5 / r1 11.5
  //     Klaudia Sygula  -> BT ss 45.5   (Betr alone spells her with the Polish L-stroke)
  // The live board is fine: namesMatch is surname-token based, so hooker/hooker and
  // naimov/naimov merge on their own. resolveVsArchive is the exposure -- it looks up
  // an EXACT `event|normalizedName|propType` key, exactly as written above for Duclos.
  'Daniel Hooker':      'Dan Hooker',
  'Muhammadjon Naimov': 'Muhammad Naimov',
  // Sygula needs an ALIAS rather than a normalizer change. Every normalizer in this
  // repo strips diacritics with `normalize('NFD').replace(/[̀-ͯ]/g,'')`,
  // which only removes COMBINING MARKS. U+0142 L-STROKE is a standalone letter that
  // NFD does not decompose, so it survives every one of them -- as do o-slash,
  // d-stroke and sharp-s. Widening that strip touches recordKey for all ~41k archive
  // rows and must be collision-measured first (the way the 2026-09-03 diacritic change
  // was: 0 collisions, 0 lossy). Not the night before a card. See
  // [[project_diacritic_name_split]].
  'Klaudia Syguła':      'Klaudia Sygula',
  // 2026-08-21: PrizePicks lists him "Sergey Spivak"; UFCStats canonical is
  // "Serghei Spivac". namesMatch is surname-token based, so Spivak/Spivac never
  // matched and the stale-opponent guard concluded PP had priced Vitor Petrino
  // against someone off the card — dropping every PrizePicks line on that fight
  // and showing "⊘ STALE PRIZEPICKS". The data was in storage the whole time.
  'Sergey Spivak':    'Serghei Spivac',
  'Sergei Spivak':    'Serghei Spivac',
  'Serghei Spivak':   'Serghei Spivac',
  'Sergey Spivac':    'Serghei Spivac',
  'Sergei Spivac':    'Serghei Spivac',
  // 2026-09-08 (Noche UFC: Silva vs. Delgado): Pick6 renders him "R. Rongzhu" and
  // the scrape reads that as a two-token name "Rong Rongzhu"; UFCStats and the
  // card use the mononym "Rongzhu". Caught by the placed-leg dry run — the
  // archive holds 60 rows under "Rongzhu" and exactly ONE under "Rong Rongzhu",
  // that one being this event's Pick6 SS row. Without the alias a leg recorded
  // under either spelling can fail to meet the row settle writes, which is the
  // ungradeable-leg shape from [[project_leg_ungradeable_pulled_line]].
  // Same person beyond doubt: same bout, opponent Rafa Garcia, line 69.5.
  'Rong Rongzhu':     'Rongzhu',
  // 2026-09-11: Underdog AND PrizePicks list him as the two-word "Rong Zhu".
  // Without this, his UD/PP rows never join the card, AND Rafa Garcia's UD/PP
  // rows are dropped by the stale-opponent guard because their opponent string
  // "Rong Zhu" shares no token with the card's "Rongzhu". Both fighters of one
  // fight missing the same books is the signature of an OPPONENT-side name
  // miss, not a scrape failure. Probe: snippets/2026-09-11_rongzhu_garcia_books_probe.js
  'Rong Zhu':         'Rongzhu',
  'Xiong Jing Nan':   'Xiong Jingnan',
  // Reverse-order variants: platforms sometimes list Chinese fighters in
  // Western order (given-family) while UFCStats uses Chinese order (family-given).
  'Kangjie Zhu':      'Zhu Kangjie',
  'Meng Ding':        'Ding Meng',
  'Mingyang Zhang':   'Zhang Mingyang',
  'Jingnan Xiong':    'Xiong Jingnan',
  // 2026-08-25 (Nurmagomedov vs. Song): UD listed her Western-order "Xiaonan Yan"
  // while UFCStats/Pick6 use "Yan Xiaonan". Surname tokens Yan vs Xiaonan never
  // matched, so her UD SS 52.5 + FT 12.5 split off into a ghost row of their own and
  // the real card row showed only the Pick6 line.
  'Xiaonan Yan':      'Yan Xiaonan',
  // Same card, same shape: UD writes "CE Liu" (normalizes to "Ce Liu"), the card is
  // "Liu Ce". Also fixes his opponent string on Levi Rodrigues Jr's UD record.
  // The self-mapping 'Liu Ce' -> 'Liu Ce' that used to sit beside this was
  // removed 2026-09-08: it did nothing, and it made THIS entry look like a chain
  // (its target was also a source key) in the alias audit.
  'Ce Liu':           'Liu Ce',
  // UFC 329: Pick6 lists her Chinese-order "Wang Cong" (family Wang) while
  // UD/PP/Betr use Western-order "Cong Wang" — the mismatch split her into a real
  // card + a ghost and broke opponent/moneyline resolution (Tracy Cortez's dog-FP
  // gate). normalizeName applies this so all platforms + settle collapse to one key.
  'Cong Wang':        'Wang Cong',
  // 2026-07-23 (Davis vs Aliev card): UD/PP truncate "Muhammad Saidov" (the
  // UFCStats card + Pick6 canonical) to "Muhammad Said". Different surname token,
  // so namesMatch can't merge them — his UD/PP/Betr lines split off the Pick6
  // card, leaving it "1 of 26 without lines". normalizeName collapses both.
  'Muhammad Said':    'Muhammad Saidov',
  // REMOVED 2026-09-07: 'Damon Jackson' -> 'Donte Johnson' merged TWO REAL,
  // DIFFERENT FIGHTERS. Damon "The Leech" Jackson is a featherweight, 23-9-1
  // with 14 UFC fights; Donte "Lockjaw" Johnson is a middleweight, 9-0-0
  // (ufcstats fighter-details/ad5cb64af10fc946). It was swept into 457c356
  // alongside the genuine Chinese reverse-order aliases with no comment, unlike
  // every other entry here.
  // The tell: "Donte Johnson" carried full backfill rows (line: null, Control in
  // SECONDS) on UFC Fight Night: Sandhagen vs. Font (2023-08-05) and Allen vs.
  // Curtis 2 (2024-04-06) — cards Damon Jackson fought and Donte Johnson,
  // who debuted much later, did not.
  // *** Removing this does NOT un-merge existing archive rows: they were WRITTEN
  // under the aliased name and still say "Donte Johnson". Those need relabelling
  // separately. *** See [[project_archive_wrong_fight_attribution]].
  'Myktybek Orolbai': 'Myktybek Orolbai Uulu',
  'Orolbai':          'Myktybek Orolbai Uulu',
  'Jose Miguel Delgado': 'Jose Delgado',
  'Jose M Delgado':   'Jose Delgado',
  'Patricio Freire':           'Patricio Pitbull',
  'Patricio Pitbull Freire':   'Patricio Pitbull',
  'Loopy Godinez':     'Lupita Godinez',
  'Paulo Henrique Costa': 'Paulo Costa',
  'Paulo Henrique Da Silva Costa': 'Paulo Costa',
  'Christopher Padilla': 'Chris Padilla',
  'Azamat Murazakov':    'Azamat Murzakanov',
  'A Murazakov':         'Azamat Murzakanov',
  'Darya Zheleznyakova': 'Daria Zhelezniakova',
  // Underdog lists this fighter's full legal name; UFCStats + the card use the short form.
  // Without the alias namesMatch fails (last names "Matos" ≠ "Oliveira") so the SS line never
  // attaches to the card fighter (and his opponent's opp-SS shows blank too).
  'Vinicius De Oliveira Prestes De Matos': 'Vinicius Oliveira',
  'Vinicius De Oliveira': 'Vinicius Oliveira',
  // 2026-08-02 (Gamrot vs Salkilld card): Underdog writes the surname as ONE word
  // ("Yadier Delvalle") while UFCStats + the card use two ("Yadier del Valle").
  // normalizeName title-cases per word, giving "Yadier Delvalle" vs "Yadier Del
  // Valle" — different token counts, so namesMatch can't bridge them and his UD
  // SS line never attached to the card fighter (row showed "No visible source
  // lines" while UD plainly listed him at 27.5).
  'Yadier Delvalle':  'Yadier Del Valle',
  // Platforms use her given name "Beatriz"; UFCStats fighter page is "Bia Mesquita".
  'Beatriz Mesquita':    'Bia Mesquita',
  // UFCStats lists these two Magomedovs by short first names (Shara / Abus); the
  // platforms + card use the full legal first names. Canonicalize so card-match,
  // the UFCStats history fetch, and settle all agree — and so the two Magomedovs on
  // the same card (Fiziev/Torres) stay distinct fighters.
  'Sharabutdin Magomedov': 'Shara Magomedov',
  'Abusupiyan Magomedov':  'Abus Magomedov',
  // 2026-08-06 (Gamrot vs Salkilld card): DK Sportsbook posts his full legal name
  // "Carlos Diego Ferreira"; UFCStats + the card use "Diego Ferreira". Three
  // tokens vs two, so namesMatch (surname-token based) can't bridge them and the
  // DK SS prop failed to attach — instead of landing on his card it spawned a
  // PHANTOM fighter row with its own PRELIM section, opponent Billy Quarantillo,
  // no record and no history. That is the tell for a missing alias on a
  // book-only line: a duplicate fight card carrying exactly one book's prop.
  'Carlos Diego Ferreira': 'Diego Ferreira',
  // 2026-09-25 (vs. Melissa Amaya): Underdog lists her under her other name,
  // "Valesca Machado"; UFCStats + the card use her fight name "Tina Black". No
  // shared token, so namesMatch can't bridge them: her UD props never attached,
  // and Amaya's UD rows (opponent "Valesca Machado") risk the stale-opponent guard.
  'Valesca Machado':     'Tina Black',
  // 2026-10-03 UFC 332 (vs. Alden Coria): PrizePicks lists his full surname
  // "Imanol Rodriguez Pillado"; UFCStats and the other books use "Imanol
  // Rodriguez". Settle matches on the last word, so his three PrizePicks lines
  // (SS, KD, R1 SS) never graded.
  'Imanol Rodriguez Pillado': 'Imanol Rodriguez',
  // 2026-10-26 (vs. Piera Rodriguez): Underdog lists her full name "Ana Talita De
  // Oliviera Alencar" (their spelling); Pick6, UFCStats and the card use "Talita
  // Alencar". namesMatch bridges the two, but merging the books keys on the exact
  // normalized name, so she showed as two fighter cards: the paired one with her
  // Pick6 line, and a phantom PRELIM card carrying her Underdog SS and TD lines.
  'Ana Talita De Oliviera Alencar': 'Talita Alencar',
  'Ana Talita De Oliveira Alencar': 'Talita Alencar',
  // 2026-11-07 (vs. Jonny Parsons): Betr lists him as "Jose Henrique" and UFCStats
  // as "Jose Henrique Nascimento De Souza"; the card and the other books use "Jose
  // Souza". His Betr SS line stuck Card week's settle as off the card.
  'Jose Henrique': 'Jose Souza',
  'Jose Henrique Nascimento De Souza': 'Jose Souza',
};

// GLOW-UP 556b — name fixes saved from the analyzer (✓ SAME FIGHTER on a name
// split, or ⋯ More > Name fixes) live in storage under this key, in the same
// shape as NAME_ALIASES, so a new spelling needs no code change or merge. Both
// the analyzer and the settle path lay them over the built-in map before use.
// Built-in entries win: a saved fix can add a spelling, never move one.
export const USER_NAME_ALIASES_KEY = 'name_aliases_user_v1';
const BUILT_IN_NAME_ALIASES: Record<string, string> = { ...NAME_ALIASES };
export function applyUserNameAliases(user: unknown): void {
  for (const k of Object.keys(NAME_ALIASES)) if (!(k in BUILT_IN_NAME_ALIASES)) delete NAME_ALIASES[k];
  if (!user || typeof user !== 'object' || Array.isArray(user)) return;
  for (const [k, v] of Object.entries(user as Record<string, unknown>)) {
    if (k && typeof v === 'string' && v && !(k in BUILT_IN_NAME_ALIASES)) NAME_ALIASES[k] = v;
  }
}

// ── MODEL VERSION ───────────────────────────────────────────────────────
// Bump on ANY change to lean scoring, tiering, correlation passes, or EV math.
// Stamped into Best Picks snapshots (analyzer.ts) and prop predictions
// (PropLinePredictorService) so the Archive can compare accuracy per version.
// Rows without the field predate stamping ≙ v1.
// v2 (2026-07-07): hit-rate shrinkage (Laplace) + backfill projection floor.
// v3 (2026-07-07): EV win prob uses the displayed-confidence pipeline (CLV
//   boost → recalibration) instead of raw conf; Parlay Lab payout-aware slip EV.
// v4 (2026-07-07): FT lean uses DK "To Start Round X" round market as a
//   finish-timing prior — blends with the stat lean and, for no-history fighters,
//   emits a market-only FT lean (bypasses the calcFTLean history<3 gate).
// v5 (2026-07-07): FT prior extended to FINAL-round lines via DK "Fight to Go the
//   Distance" market (pins P(decision)); previously those lines were stat-only.
// v6 (2026-07-07): SS/TD projections duration-adjusted by the market-implied expected
//   fight length (round ladder + distance) — scales the per-fight avg when the fight
//   is priced materially shorter/longer than the fighter's career norm.
// v7 (2026-07-07): DK "Time of Finish" 1-minute finish distribution becomes the
//   preferred source for the FT prior + expected-duration (actual within-round shape
//   instead of uniform); round ladder is the fallback.
// v8 (2026-07-17): Knockdowns (KD) lean source — PrizePicks-only prop, hit-rate-driven
//   (per-fight KD count vs line) + opponent dropped-rate corroboration. Best Picks
//   eligible only when PP offers BOTH sides (standard projection, not demon/goblin).
// v9 (2026-07-22): duration coupling in the Best Picks correlation pass. A volume
//   OVER (SS/R1 SS/TD/CTRL) opposite a finish-driven opponent (≥65% finish rate or
//   ≤7m career average) is demoted 8pts and tagged NEEDS ROUNDS. The prior rule
//   treated opposite-direction same-fight stat picks as the coherent "A outworks B"
//   shape — true when the under side is low output over a full fight, false when it
//   arrives via a finish, which suppresses BOTH fighters' volume together.
// v10 (2026-07-24): opponent-weighted R1 SS projection. calcSSR1Lean blended the
//   fighter's own R1 average with opponent-allowed 50/50; that under-reads a
//   finish-heavy fighter (R1 average deflated by their own early stoppages) against
//   a durable opponent (long avg fight time → fight goes rounds → fighter forced to
//   strike). When fighter finishRate ≥50% AND opponent avgTimeMins ≥11 AND
//   opponent-allowed > the fighter's own R1 avg, opponent-allowed is weighted 0.68.
//   UNVALIDATED pending Davis-vs-Aliev-card results — version stamped so the archive
//   can measure whether v10 improves R1 SS hit-rate.
// v11 (2026-07-24): R1 SS projection-diff recalibration + direction-consistent
//   archetype nudge. The old diff buckets scored a 4-strike R1 gap as "slightly off"
//   (0.6) with a strict `< -4` boundary, and a striker +0.4 prior could then oppose
//   the fighter's own projected direction — so a clean projected-under (Ankalaev
//   proj 14.5 vs line 18.5, Ponzinibbio proj 13.5 vs 15.5) netted inside the neutral
//   band and rendered "NO LEAN". Buckets are now inclusive with a 2-4 mid-tier, and
//   the archetype nudge applies only when it agrees with the projection sign. Result:
//   clean-signal fighters (projection and hit-rate agreeing) now produce directional
//   R1 leans; genuinely split fighters (mean-projection vs hit-rate disagreement, e.g.
//   Guskov/Erceg/Sam) stay honest toss-ups.
// v12 (2026-07-28): Prop Line Predictor SS rebuilt on RATES. The old formula blended
//   `avgSigStr` (per-FIGHT total, deflated by the fighter's own early finishes) with
//   `sapm × 15` (already a per-15-MINUTE rate), then multiplied the blend by
//   `expectedMin / avgHistMin` — applying a duration multiplier to a term that was
//   already duration-normalised. A finisher with a short average fight got scaled
//   2–2.6×: Uros Medic (22.3 avg SS, 3:59 avg fight, career max 69 SS) projected
//   101.5 against a 29.5 opener. Measured across the Ankalaev slate, prediction error
//   correlated −0.50 with average fight length. Now: per-minute rates for both terms,
//   duration applied ONCE, rate clamped to a plausible 0.5–9.0 SS/min band (a single
//   cached 235-SS row implied 15.7/min), `> 0` guards replacing `??` (which does not
//   fall through on 0 — unfetched fighters had slpm/avgSigStr of exactly 0, making the
//   projection purely the opponent's absorbed number; Rzepecki/Vagaev/Tuchalov were
//   the slate's three biggest under-predictions), and the market fight-time line
//   blended 50/50 into expected minutes. Validated against posted UD SS lines on the
//   Ankalaev slate (n=22): MAE 13.9 → 9.2, worst error 34.5 → 32.5. NOTE the learned
//   `ss_pace_modifier` values (0.70–0.90) were fit against the inflated formula and
//   are now stale — expect a residual under-bias (~−3) until the learning cycle
//   re-converges from the corrected base.
// v13 (2026-07-28): market-derived expected duration + pace-modifier renormalisation.
//   (a) New `marketExpectedFightMinutesFromLadder` builds the per-round finish
//   distribution from DK's "Fight to Start Round" ladder and "Go the Distance"
//   market — both FULL-SLATE (26/26 on the Ankalaev card), unlike the Time-of-Finish
//   histogram which is main-event-only. predictSS prefers it at 0.75 weight, then
//   the pick-em FT line, then the career estimate, so it is inert until those
//   markets post mid-fight-week.
//   (b) The learned `ss_pace_modifier` values were an artifact of the pre-v12
//   duration double-count: the learning cycle spent 14 runs pushing them DOWN to
//   damp the inflation, far enough that lightHeavyweight pinned at the 0.70 clamp
//   FLOOR (saturated). With the formula corrected they under-predicted by 3-6 SS, so
//   a one-time renormalisation rescales every class by the same factor to bring
//   `default` back to 1.0 (DEFAULT_WEIGHTS' intent), preserving relative per-class
//   learning. Gated on its own `ssPaceRenormalizedV13` marker — NOT on `version`,
//   which is a learning-run counter.
//   Validated on the Ankalaev slate vs posted UD SS lines (n=22):
//     v12                      MAE 9.2  bias -3.2
//     market duration alone    MAE 8.8  bias -6.6  (net-negative — needs (b))
//     (a)+(b) together         MAE 7.9  bias -0.1
//   Excluding the two known bad-data fighters (Rzepecki: no cached history at all;
//   Zaynukov: a single corrupt 235-SS row), n=20 → MAE 6.6.
// v14 (2026-07-28): damp the career-based duration estimate by 0.87 at source.
//   v13 shipped two halves that offset each other — the pace-modifier renormalisation
//   (×1.228 up) and market-derived duration (×0.866 down) — but the market half is
//   data-gated on DK's round markets, which post mid-fight-week. Before they open,
//   only the uplift is live, so projections ran the full ~23% hot (Medic 39.5 → 48
//   instead of the intended ~42) and would then have DROPPED ~13% the moment DK
//   opened, a pure data-availability artifact. Root cause is that the career estimate
//   over-reads duration (non-finish branch weighted against rounds × 5 with pFinish
//   capped at 0.85): measured 11.16min career vs 9.66min market on the Ankalaev slate.
//   Damping it at source puts every branch on one scale, so predictions are consistent
//   whether or not the markets have posted.
// v15 (2026-07-28): shrink the observed SS rate toward the league mean.
//   An observed SS/min is a noisy estimate of a true rate, and extreme observations
//   carry the most noise, so they regress. Measured WALK-FORWARD over 1,891 fights
//   from 325 cached fighters — rate computed from prior fights only, projected across
//   each fight's ACTUAL duration so the test isolates the rate rather than the
//   duration model:
//     prior rate    mean error (predicted - actual)
//       0-3 SS/min      -6.83   LOW rates were UNDER-predicted
//       3-4             -2.03
//       4-5             +2.51
//       5-6             +5.29
//       6+             +17.45   HIGH rates over-predicted, 72% of the time
//   Regressing actual rate on prior rate gives slope 0.49 (about half of any deviation
//   from the mean evaporates), rising with sample size — 0.28 at 3-5 prior fights,
//   0.70 at 8+ — exactly as regression to the mean predicts. Implemented as
//   empirical-Bayes shrinkage (K = 36 "phantom minutes" at the league mean), NOT the
//   raw linear fit, which over-corrects the low extreme.
//   ONE-SIDED — only rates ABOVE the mean are shrunk. Splitting mean vs median vs
//   trimmed mean shows the tails are not equally supported: the 6+ bucket is
//   +17.45/+16.20/+18.08 (robust however measured) while 0-3 is -6.83/-3.88/-5.30
//   (half the mean is outlier skew). The low-end correction is also contradicted by
//   the live market — it moved Robert Valentin, whose projection matched his posted
//   line almost exactly (22.8 vs 21.5), out to 30.4. Both variants were measured:
//                       actual results (n=1891)      live lines (n=14)
//     v14 no shrink     MAE 20.52  bias +1.61        MAE 7.7  bias +5.5
//     two-sided         MAE 19.79  bias +2.18        MAE 7.7  bias +6.6
//     ONE-SIDED         MAE 19.75  bias -0.31        MAE 7.0  bias +4.9
//   One-sided is better on both metrics and on both datasets; it keeps the whole
//   high-end fix (6+ bucket bias +17.45 -> +4.95) and leaves the weakly-evidenced low
//   end alone. This is the first model change here validated against ACTUAL RESULTS
//   rather than posted lines, which cannot separate "model is wrong" from "book
//   shaded it".
// v17 — same-fight FT correlation completed. calcPairCorrelation's FT branch
//   scored only two of the four (FT direction x volume direction) quadrants;
//   over-FT+under-volume and under-FT+under-volume returned null, i.e. were
//   scored as INDEPENDENT. They are not: FT is the fight's duration, so every
//   stat that accrues while the clock runs is coupled to it. Added
//   over-FT+under-volume = conflict (-0.14, softer than its under-FT+over-volume
//   mirror because a finish hard-caps volume while a long fight only tends to
//   raise it) and under-FT+under-volume = synergy (+0.15). Volume set also
//   widened from {ss,fp} to {ss,fp,td,ctrl}; ss_r1 and kd stay out — R1 SS is
//   capped by one round regardless of duration, and a knockdown tends to END
//   fights, so it moves opposite the rest.
// v18 — cross-book outlier guard on SS/TD lines. plausibleSs/plausibleTd bound
//   each book in isolation, so they catch absurd values but not merely WRONG
//   ones. Darren Elkins (2026-08-06) stored Pick6 SS 5 against UD 14.5 / PP 13.5
//   / BT 13.5 / DK 14.5; 5 clears the `>= 4` floor, and since the lowest line
//   wins for an OVER the line-shop selected it — a fake 9.5-point discount that
//   carried the pick to #1 TOP PICK at Δ+17.2. Raising the floor was rejected:
//   plausibleSs's own comment records a real 5.5 line, so any floor catching
//   this rejects legitimate ones. Now a value below HALF THE MEDIAN of the other
//   books is dropped, requiring 2+ books before judging anything. Bumped because
//   it changes which lines exist, hence which picks reach the archived snapshot.
//   (First cut required 3+ books and immediately let an identical bug through on
//   the same board — Louie Sutherland, Pick6 SS 5 against UD 17.5 with no third
//   book, #4 at +16% EV. Junk scrapes are always LOW, so with two books the low
//   side is the bad one; ordinary shading sits nowhere near half. Kept at 18
//   rather than bumping again: 18 was never pushed, so no released build ever
//   carried the 3-book behaviour.)
// v24 (2026-08-14): CTRL reads opponent-allowed control. It was the only lean
//   that never touched `oppHistory` — FP/SS/TD/FT/R1 SS all blend what the
//   opponent ALLOWS, while CTRL scored off the fighter's own average and
//   inferred the opponent from takedown-defence %. calcCTRLLean now blends
//   50/50 the same way SS does, and the opponent's actual over-rate at THIS
//   line supersedes the tdDef proxy rather than stacking with it.
// v25 (2026-08-14): CTRL scores the moneyline. calcCTRLLean received it and
//   never used it — only calcLean (FP) had a heavy-favourite/heavy-underdog
//   branch. Control time is more win-coupled than FP (a dog can bank fantasy
//   points while losing; he cannot bank sustained top control while losing), so
//   the price belongs in it. Thresholds/magnitudes mirror the FP block: <=-300
//   → +0.8, >=+300 → -0.7.
// v26 (2026-08-14): CTRL is duration-aware. It never called
//   durationAdjustProjection (SS and TD both do), and v24's opp-allowed average
//   was contaminated by fight LENGTH — a fighter who finishes people early
//   "allows" almost no control because his fights end, not because he is hard to
//   control. Both halves of the blend are now expressed against THIS fight's
//   expected minutes: the opponent's allowed control as a SHARE of fight time,
//   the fighter's own average through the standard helper. Each half scaled once.
// (v27–v36 were never logged here; see the git log and RESUME_CHECKPOINT.md.)
// v37 (2026-08-29): SS projection is anchored to the market. Measured over the
//   149 settled SS picks in the snapshot store, calcSSLean's projection ran
//   +6.3 significant strikes above the actual result while the POSTED LINE ran
//   +0.3 — the market is ~20x better centred, and its raw MAE (25.90) beat the
//   projection's (27.29). The projection therefore sat above the line on 68% of
//   picks, which is exactly where the 2:1 OVER volume and the 47% OVER hit rate
//   came from; UNDER, which had to overcome that same +6 handicap before it
//   could fire at all, ran 60%. One bias, not two edges.
//   The fix de-biases by the measured offset and then averages with the line.
//   NOT shrink-toward-the-line alone: scaling preserves the SIGN of the gap, so
//   it cuts volume without touching the direction skew — a sweep had it making
//   the over:under ratio WORSE (2.52 → 4.40 at k=0.5). The pairing below was the
//   only candidate to beat the line-only MAE baseline (25.61 vs 25.90) and it
//   carried the best directional hit rate (59% vs 54% today, breakeven 52.4%)
//   at a near-balanced over:under of 0.81.
//   IN-SAMPLE on n=149: the constants were chosen against the same rows they are
//   scored on, so expect worse than 59% live (Wilson lower bound ~48%). Kept as
//   round numbers rather than 6.32 to limit the overfit. Re-measure after Paris.
// v38 (2026-08-29): the SS ±0.5 tier collapses to a push. It fired a lean at a
//   flat conf 54 off a SINGLE weak factor — "slightly above line" is +0.5 on its
//   own, and so is "striker style". Over the same 149 settled SS picks, conf<=55
//   ran 21/50 = 42% (OVER 40%, UNDER 45%) against a 52.4% breakeven: losing on
//   BOTH sides, and the only cut where the two directions agreed. calcSSR1Lean
//   already collapsed this exact tier — full-fight SS now matches.
//   Stacks with v37, which independently cut the fire count 116 → 85, so SS lean
//   VOLUME will drop sharply. That is intended, but it means v37 and v38 will be
//   measured together after Paris; the 42% above was taken under PRE-v37 scoring
//   and will not carry over unchanged. TD and FT keep their ±0.5 tier — FT runs
//   68% and was never implicated.
// v39 (2026-08-29): the SS hit-rate term is duration-normalised. It asked how often
//   a fighter's PAST fights cleared THIS fight's line using raw h.sigStr, so output
//   from 25-minute main events was compared against a 3-round line as though the
//   fights were the same length. Worth ±2 — the largest term after diff — and the
//   last one still duration-blind, beside a projection that has been duration-
//   adjusted since v6 and market-anchored since v37. Each past fight is now scaled
//   by expMins/thatFightMins, bounded 0.5–1.5 so a 60-second KO is not extrapolated
//   to a full fight; the target is the 3R/5R distortion, not short-fight noise.
//   Falls back per-fight to the raw comparison when timeSecs is missing, so a db
//   without duration data behaves exactly as it did before.
//   calcTDLean carries the same un-normalised pattern and was deliberately NOT
//   changed — TD is n=6 in the archive, far too thin to justify touching.
// v40 (2026-08-30): the prop-line predictor learns against the POSTED LINE.
//   runLearningCycle computed its gradient from `result` — the stat the fighter went
//   on to produce — while the thing it outputs is a LINE. Those are different targets:
//   over 149 settled SS props the posted line sat 0.29 from the eventual result on
//   average, with a mean absolute error of 25.90, so training on the outcome spent the
//   whole gradient chasing ~26 points of variance no book is trying to price. The
//   tuning notes gave it away — v13 cites MAE 7.9, only reachable against a line.
//   Tuned on one target, learned on the other; this reconciles them.
//   effectiveDelta is now `predicted - median opening line` wherever a line was
//   archived, falling back to close, then the old RLM-blended result, then the raw
//   result — so a prop with no archived line behaves exactly as before. The relative-
//   error DENOMINATOR moves to the same scale (marketTarget), or a line-scale
//   numerator over a result-scale denominator would mis-size every weight step.
//   Paired with a read-only backtest (backtestVsPostedLines) that scores stored
//   predictions against posted openers per stat AND per book.
//   NOTE: existing per-fighter trends were EWMA'd on the OLD target and are on the
//   wrong scale. They are deliberately not reset — alpha >= 0.10 washes them out over
//   roughly 7-10 events — but read early post-v40 trend values with that in mind.
// v41 (2026-08-30): predictions are calibrated to what books actually POST.
//   Two facts, both MEASURED from the 39.9k-row archive rather than assumed, and both
//   things eyeballing would have got wrong:
//   GRID — every book posts SS, TD and R1 SS on .50, but FANTASY is book-specific:
//     Betr/Pick6 .50, Underdog .99 (366/366 rows), PrizePicks .55 (100%). A prediction
//     of 63.7 is not postable anywhere; it rounds to 63.5 / 63.99 / 63.55 by book.
//     FightTime is genuinely mixed (.50/.75/.25/.99) so the 80%-consistency gate
//     deliberately refuses to snap it.
//   OFFSET — books disagree with the model by a CONSTANT per stat, which is the
//     correctable half of the error in a way MAE spread is not. Over 10 events FP ran
//     7.8 BELOW the books and SS 4.1 ABOVE.
//   Both are recomputed from the archive at every generation, never frozen: v40 trains
//   against the line too, so the true bias shrinks event over event and this layer must
//   shrink with it. A stored constant would fight the learner.
//   Applied BEFORE the save, so the stored prediction is the calibrated one and Best
//   Picks / EV / parlay maths all read one number rather than re-deriving it.
//   PrizePicks Fantasy is NOT special-cased: its +19.2 gap is the Fantasy_PP scoring
//   basis, and a per-book offset absorbs it — the same reason v33 keeps PP out of FP
//   best-line comparisons. The headline number uses the all-book offset so that gap
//   cannot drag it.
// v42 (2026-08-30): the predictor forecasts ROUND-1 significant strikes.
//   543 archived SS_R1 rows, every single one carrying an openLine, on a clean .50
//   grid at DK / PrizePicks / Underdog — the best-labelled prop that was not being
//   predicted. (CTRL is deliberately NOT added yet: it archives under TWO propTypes
//   and only the 228 `ctrl` rows carry a line at all; the 5,780 `Control` rows are
//   result-only backfill. Revisit once a few more cards accumulate lines.)
//   predictSSR1 does NOT reuse predictSS. Round one is a fixed five minutes, so the
//   v12 rate x expected-minutes apparatus and its v14/v15 corrections do not apply;
//   the only duration term is early-finish risk INSIDE the round.
//   Constants are FITTED. Walk-forward over 3,104 samples from 478 cached fighters
//   (baseline from PRIOR fights only) shows the same regression to the mean the
//   full-fight rate has: raw bucket bias runs -8.25 on low priors to +8.87 on high,
//   a 17-point tilt. Shrinking toward the measured league mean 17.15 with K=10
//   flattens every bucket to within 1.02 and takes MAE 9.47 -> 9.01. As with v15 the
//   MAE gain is small; killing the tilt is the point, since it sits exactly where an
//   OVER would be bet.
//   R1 SS shares ss_pace_modifier and ss_trend (scaled by 0.57, the median R1 share
//   of full-fight SS over 451 paired fighter-events) rather than fitting a second
//   modifier on a fifth of the data. So it learns through the SS signal; its own
//   accuracy is tracked separately in the Predictor vs Posted Lines panel.
// v43 (2026-08-30): SS/TD get the market ties FP has had since v22, and two
//   debutants in one fight stop rendering identical rows.
//   #2 BOOK PRIOR + MARKET ANCHOR FOR SS/TD/R1 SS. computeBookPriorFP and
//     applyMarketAnchor were FP-ONLY, so SS and TD had nothing tying them to how books
//     price a given fighter — the likeliest reason FP tracks the market better (FP MAE
//     17.8 on lines averaging ~85 is proportionally far better than SS 12.6 on ~43).
//     computeBookPrior is the same median-of-posted-lines with the same >=5 sample gate;
//     `books` stays optional because only FP needs a rulebook exclusion (PrizePicks
//     scores fantasy differently), while SS and TD mean the same thing everywhere.
//     The anchor cap is a FRACTION of the fair line (0.18) rather than FP's absolute 15,
//     because TD lines average 1.3 and SS 43 — one absolute cap cannot serve both. 0.18
//     is what FP's 15 already is against its ~85 mean, so all four props share one rule.
//     `shift` comes from bookCalibration, so "fair" means the posted line adjusted by
//     how this model is measured to sit against books.
//   #4 THE DEBUT MIRROR. TD is EXCLUDED — see below. With no history a fighter gets the league prior — and because
//     the OPPONENT also has none, the "opponent allows" term is the league default too,
//     so both sides came out byte-identical (Aljarouj and Sintes: SS 47.5 / R1 SS 22.5 /
//     TD 0.5 / FP 73.5 / conf 53%). Books separate them on price. Measured on POSTED
//     OPENING LINES: favourites are priced above underdogs by SS +13.4 (n=266), FP +16.0
//     (n=94), R1 SS +4.7 (n=77), TD +0.2 (n=75). Deliberately measured on LINES, not
//     results — on results the same split reads +24.2 SS, but favourites win more and
//     winners fight longer, so the outcome gap is about double what books actually
//     price and would over-separate. HALF the gap goes to each side, so the pair's
//     midpoint stays on the league prior: it separates the two without moving the level
//     of the fight. TD is dropped: its 0.2 gap is SMALLER than the 0.5 grid TD lines are
//     posted on, so it cannot express itself and the 0.5 floor breaks the midpoint
//     symmetry the other three keep. Fires ONLY with zero history, since a record already
//     encodes their level and would be double-counted.
// v44 (2026-09-01): the v43 market-anchor shift was NEGATED for SS/TD/R1 SS.
//   bookCal.global[stat] is (predicted - posted) and applyMarketAnchorFor computes
//   `fair = postedLine + shift` against a line still on the MODEL scale, which
//   calibrateToBooks then de-biases by the same offset. Passing -S made the fair
//   reference P - S instead of P + S, so the offset was applied TWICE in the same
//   direction and the reachable band became [P - 2S - cap, P - 2S + cap]: an anchored
//   line could never finish above the posted one. Corrected to +S, which puts the
//   finished band symmetrically at [P - cap, P + cap].
//   MEASURED ON THE BOARD, not read off the code: `fair` is quoted verbatim in every
//   anchor reason and sat exactly S below the posted line on all 10 anchored rows
//   (Hooker fair 24.2 / book 27.5, Charriere 33.2 / 36.5, with S = 3.3). 8 of 9
//   SHIPPED lines sat at or below the book, and the two rows with the strongest
//   duration-normalised OVER history — Hooker 67%, Peek 100% — were pushed UNDER.
//   SCOPE: predictor path only. Best Picks leans come from calcSSLean, which never
//   reads PropPrediction, so no pick was affected. What was affected is the displayed
//   line, the Δ BOOK chips, PREDICTOR VS POSTED LINES, and runLearningCycle's target.
//   THE BUMP MATTERS AS MUCH AS THE FIX: only one board was ever generated under v43
//   (Hooker vs. Parnasse, 2026-09-01) and it never settled, so nothing learned from a
//   wrong-signed line. Bumping to 44 keeps v43-anchored rows distinguishable in the
//   archive — every diagnosis this session depended on knowing which model version
//   produced a stored line.
// ── FP THIN-HISTORY SHRINKAGE (MODEL v45) ────────────────────────────────
// MEASURED 2026-09-03 over 2019 fight pairs from the ufcstats caches: for each
// fight, the mean of that fighter's PRIOR fights was scored against the actual
// and compared against a control of simply assuming the league mean.
//
//   bucket   n     personal MAE   league MAE   meanDiff       t    significant
//   n=1      255      39.8           36.5        -3.29     -1.50      no
//   n=2      230      39.5           35.7        -3.77     -2.12      yes
//   n=1-2    485                                 -3.52     -2.46      YES (pre-registered)
//   n=3-5    537      34.9           34.3        -0.59     -0.71      no
//   n=6-9    454      35.7           35.8        +0.16     +0.24      no
//   n>=10    543      37.5           37.8        +0.34     +0.69      no
//
// Below 3 fights a fighter's own FP average is WORSE than assuming they are
// league-average. n=1 alone is NOT individually significant; what passes is the
// combined n=1-2 test, which was named BEFORE seeing the numbers. Crossover is
// n~6, so this is a smooth shrink rather than a cliff at 3.
//
// K=3 in the repo's existing idiom (raw*n + MEAN*K)/(n + K), the same shape as
// SS_RATE_SHRINK_K and R1_SS_SHRINK_K: most of the weight sits on the league
// mean at n=1-2 and fades out by n~6.
//
// *** SHARED-SCORING SCALE ONLY. *** The probe computed FP with FANTASY_SCORING
// (sig 0.4 / nonSig 0.2 / ctrl 0.03 / win bonuses 30-90), i.e. the Pick6 /
// Underdog / Betr scale. PrizePicks scores on a different, lower scale and has
// NO measured mean, so it is deliberately excluded — shrinking a PP average
// toward a P6-scale mean would be worse than not shrinking at all.
// ── NON-COMBINING LETTER FOLD ────────────────────────────────────────────
// `normalize('NFD').replace(/[̀-ͯ]/g,'')` removes COMBINING MARKS, so
// it turns "é" into "e" and leaves these completely alone — they are standalone
// letters that NFD does not decompose:
//     L-stroke  o-slash  d-stroke  h-bar  t-bar  dotless-i  eth  schwa
//     sharp-s   ae       oe        thorn
//
// Worse than not stripping: a normalizer that also filters [^a-z ] turns them
// into a SPACE. "Klaudia Sygu(L-stroke)a" became the key "klaudia sygu a", whose
// surname token is "a" — which is how a real fighter on a live card was filed as
// a GHOST on 2026-09-05, the one bucket whose recommended action is deletion.
//
// The 2026-09-03 combining-mark fix was described at the time as "completing the
// set". It closed half. See [[project_diacritic_name_split]].
const LETTER_FOLD: Record<string, string> = {
  'ł': 'l', 'Ł': 'L', 'ø': 'o', 'Ø': 'O', 'đ': 'd', 'Đ': 'D',
  'ħ': 'h', 'Ħ': 'H', 'ŧ': 't', 'Ŧ': 'T', 'ı': 'i', 'ŀ': 'l', 'Ŀ': 'L',
  'ð': 'd', 'Ð': 'D', 'ə': 'e', 'Ə': 'E',
  'ß': 'ss', 'ẞ': 'SS', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE',
  'þ': 'th', 'Þ': 'TH',
};
const LETTER_FOLD_RE = new RegExp('[' + Object.keys(LETTER_FOLD).join('') + ']', 'g');

/** Fold standalone letters NFD cannot decompose. Apply BEFORE the NFD strip so
 *  a folded letter that also carries a combining mark is handled by both. */
export function foldLetters(s: string): string {
  return s.replace(LETTER_FOLD_RE, (c) => LETTER_FOLD[c] ?? c);
}

export const FP_SHRINK_K = 3;
export const FP_LEAGUE_MEAN_SHARED = 69.4;

// PrizePicks scores on its own formula — sig strikes only at 0.5, NO non-sig, NO
// control time, NO reversals, no quick-finish bonus, and win bonuses roughly half
// the shared table — so it needs its OWN mean. v45 excluded PP rather than pull a
// PP average toward a Pick6-scale number.
//
// MEASURED 2026-09-06 with PRIZEPICKS_SCORING over the same caches, 2593 fights /
// 2254 pairs: mean 50.84, median 56.0 (0.733x the shared scale, the right order
// for that formula). The personal-vs-league pattern is INDEPENDENTLY the same
// shape as the shared scale, which is why K=3 carries over unchanged:
//     n=1    277  personal 26.7  league 22.3  diff -4.45  t 3.34  significant
//     n=2    252           24.8         22.6       -2.22  t 2.17  significant
//     n=1-2  529           25.8         22.4       -3.39  t 3.98  significant
//     n=3-5  589           23.4         22.7       -0.61  t 1.15  no
//     n=6-9  515           23.4         23.9       +0.47  t -1.01 no   <- crossover
//     n>=10  621           24.8         24.9       +0.07  t -0.20 no
// K is taken from that crossover (n~6), NOT fitted: shrunk came out BEST in every
// bucket at K = 2, 3, 4 and 6, differing by ~0.1 MAE, so the result is robust to
// the choice rather than balanced on it.
export const FP_LEAGUE_MEAN_PP = 50.8;

// v45: FP thin-history shrinkage in the LEAN engine (the predictor already
// shrinks separately — see [[project_fp_predictor_regression_to_mean]]).
// v46: that shrinkage extended to PrizePicks, against its own measured mean.
// v47: moneyline shades EVERY fighter's FP line (pair-normalised, K=25 with history,
//      50 at debut) — see PropLinePredictorService.applyMoneylineShade.
// v48: method-of-victory leans (KO / SUB) — Pick6 Knockouts / Submissions at 0.5,
//      More-only, priced by a per-pick multiplier. calcMethodLean: own KO/SUB-win
//      rate shrunk toward the league base (K=6), capped by the moneyline win prob,
//      opponent susceptibility; a lean only when p clears the multiplier's fair line.
// v49: FP moneyline shade K 25 → 30 with history (debut 50, cap 15 unchanged) — first
//      v47 card ran favourites 10 FP under underdogs vs the posted line; the replay's
//      gap crosses zero near 34. See PropLinePredictorService.FP_ML_SHADE_K_HISTORY.
// v50: Best Picks candidate selection — a fighter's raw-conf winner can be displaced
//      by a same-direction candidate whose CALIBRATED win is 2+ pts higher, when both
//      own their calibration curve (fp/ss/td/ft). Raw conf is not one scale across
//      stat families: TD raw 89 → 64%, SS raw 87 → 78% (Ricky Simon, 2026-09-24).
//  v51 (2026-09-25) Best Picks gets its OWN calibration (boardWinProb): the lean map
//      minus the board's measured overclaim (boardLeanShift, ~9 pts), re-fitted from
//      graded board snapshots. Chosen by __boardCalibGrid() over 270 picks held-out:
//      Brier 0.2471 vs 0.2549 pre-v51 and ~0.251 for a separate board curve.
//      WIN %, EV, header averages and the snapshot's displayedConfidence use it;
//      selection does not.
//      One snapshot grader (gradeSnapshotPick): CTRL / R1 SS / KD / KO / SUB were
//      graded against FANTASY rows and fed the lean map's Fantasy curve.
//  v52 (2026-09-25) FP picks against their own moneyline are demoted in calcLean's
//      v32 guard: OVER on a -120..-249 favourite (−12), UNDER on a heavy favourite
//      (−10) or favourite (−8). Board FP picks hit 43% over / 45% under on 116 graded
//      picks; the misaligned cells ran 33-43%, the aligned ones 58-78%. Snapshot
//      grader also reads the book from labels with the line glued on.
//  v53 (2026-09-25) SS OVER on a heavy underdog (>=+250) −10 in calcSSLean. Board 7/20,
//      every-fighter leans 11/33, posted line over 17/55 for heavy dogs; other roles 58-77%.
//  v54 (2026-09-25) FT UNDER −10 in calcFTLean when the fight has no -250+ favourite
//      (|own ml| < 250). FT unders with a heavy favourite 13/13, without one 4/12.
//  v55 (2026-09-25) Parlay Lab + parlay ledger leg probability = 50% + 0.25 x (lean map - 50%)
//      (parlayLegProb). On 172 settled placed-slip legs, 7 cards held out one at a time,
//      the raw lean map scored Brier 0.270 vs 0.250 for a flat 50%; the shrunk map 0.252.
//  v56 (2026-09-25) parlayLegProb prices KO / SUB legs at their own p(method) (conf / 100)
//      instead of the lean map + shrink, which read a 3% submission as ~50%. Parlay Lab's
//      off-board list no longer offers KO / SUB unders (no book posts them).
//  v57 (2026-09-27) SS OVER −10 in calcSSLean when the fighter's last UFC fight was
//      365+ days ago. SS OVER by layoff (<180 / 180-364 / 365+ days): board 64/40/38%,
//      every-fighter leans 59/50/42%; long-layoff fighters ran ~25% under their lines.
//  v58 (2026-09-27) Prop Line Predictor SS trend bounded: applied at most ±10 strikes,
//      a sample graded on the raw outcome (no archived line) moves it at most ±12 before
//      the EWMA, and the learning cycle grades a card only against that card's archive
//      rows. One card had set Ribovics to −25 (SS 55 → 29.5).
//  v59 (2026-09-29) Prop Line Predictor FP moneyline shade K 30/50 → 60 (flat, history or
//      not), cap 15 → 25. Replaying the current model on 10 cards against posted FP lines:
//      MAE 10.70 → 9.26, favourite/underdog gap −11.8 → −1.5; held out a card at a time,
//      9.45 vs 10.70 and better on 7 of 9 cards.
//  v60 (2026-09-29) Prop Line Predictor SS / R1 SS scale with the price (×(1 + m(p − 0.5)),
//      m 0.3 SS / 0.6 R1) and 5-round lines ×0.9. Replay on 10 cards vs posted lines:
//      SS MAE 9.02 → 8.55, R1 SS 3.72 → 3.27; held out a card at a time 8.78 / 3.34.
//  v62 (2026-10-12) FP: a weak FP UNDER (conf < 62 after v52) on a favourite (-120..-249)
//      flips to the OVER at conf 60. Every fighter's FP lean, 262 leans / 14 cards on the
//      10-12 backup: that cell's under hit 5/24, so the over hit 19/24; all FP leans
//      53.1% -> 58.4%, both halves of the season better. (v61 is held for GLOW-UP 528.)
//  v63 (2026-10-12) parlayLegProb centres on 56% instead of 50% (PARLAY_LEG_BASE), the
//      lean's lift capped at ±1 point (legs the map reads 70%+ hit 11/24); a leg held
//      against the lean mirrors around 56%. 275 settled placed legs / 10 cards hit 62%
//      and every-fighter with-lean reads hit 56%; v55 priced 2-leg slips that cashed 58%
//      at ~27%. Brier 0.240 vs 0.250, better on 7 of 10 cards.
//  v64 (2026-10-12) SS: a weak SS OVER (final conf < 72) on a non-favourite (ML > -120 or
//      unknown) flips to the UNDER at conf 58. Today's calcSSLean replayed on 24 past cards
//      (history cut to each card), 540 graded SS lines: SS leans 54.4% -> 63.5%, both halves
//      better, kept overs 48/77. TD: a TD OVER below 63 conf flips to the UNDER at 60
//      (TD leans 65.0% -> 68.0% at every book; overs at 63+ stay). Every stat keeps both
//      sides.
//  v65 (2026-10-19) Prop Line Predictor SS: the fighter's own output rate weighs 0.65 and
//      the opponent's absorbed rate 0.35 (was 50/50). Replayed on 10 cards against posted
//      openers, held out a card at a time: SS MAE 8.68 -> 8.39 (all books, better on 9 of
//      10 cards), DK 8.36 -> 8.15. Predicted lines only; leans and the engine unchanged.
//  v67 (2026-10-19) Rounds and Prop Line Predictor fight length (carries 550's v66 rule;
//      v66 itself went unused).
//      Rounds: a non-main-event fight is 5R when any book posts a fight-time line above 15
//      for either fighter (a 3R fight cannot pass 15 minutes), or when a Total Rounds line
//      above 3 posts. UFC 333's co-main title fight (Yan vs. Dvalishvili, FT 22.5) had been
//      run as 3R, which capped its expected minutes and every duration-adjusted read.
//      Fight length: before DK's round props post, a Total Rounds price (DK's, else
//      BetOnline's, which posts first; Generate Predictions opens BetOnline's MMA page in a
//      background tab to read it) sets the market expected minutes at the same 0.75
//      weight, from a constant-finish-rate survival curve through the posted point. Not
//      backtestable (no stored BetOnline history); fight_total_rounds_bol_v1 keeps each
//      bout's first price for grading.
//  v68 (2026-10-19) WIN % (fight cards, Best Picks, EV, snapshot displayedConfidence) is
//      the settled hit rate of the lean's stat and side, split at raw conf 72, shrunk toward
//      that stat-and-side rate and then the overall rate (K 45). Was the raw-conf bucket map
//      plus the board's flat shift. Held out a card at a time on the 10-19 backup (471 every-
//      fighter leans / 14 cards, 332 board picks / 11 cards): leans Brier 0.2492 -> 0.2422,
//      better on 10 of 14 cards; board 0.2588 -> 0.2509 (a flat 54% scored 0.2499). Picks
//      shown 65%+ claimed 70-71% and hit 57% (board) / 64% (leans); now 68% vs 65% / 67%.
//      Raw confidence beyond the 72 split added nothing held out. Pick selection, Best Picks
//      tiers and Parlay Lab leg prices (v63) are unchanged.
//  v69 (2026-10-19) Rules that switch themselves off. Each flip rule (v62 FP favourite
//      under -> over, v64 SS and TD weak over -> under) is checked on its last 10 graded
//      cards each time the analyzer loads its settled record. With 20+ legs, a rule whose
//      side hit 50% or less turns off: leans keep their own side and carry ruleShadow, the
//      rule's side is still graded, and it turns back on at 55%+. Live legs only (snapshot
//      tags since 544g). On the 10-19 backup each rule has 0-1 graded legs, so all stay on.
//  v70 (2026-10-19) Fight-time lean reads the fight's length. The lean scores both
//      fighters' chance of passing the line instead of one fighter's raw average. In a
//      5R fight, lines past 15m = P(reaches 15m) x P(gets through rounds 4-5), the second
//      from each fighter's own 5-round fights that reached round 4 (shrunk to the league's
//      78%), never from 3-round decisions. Final-round lines don't use the average. The
//      chin read is off when the opponent finished under 35% of his wins. Replay on 2026 posted FT lines: 56%
//      vs 55% overall, 5R fights 47% vs 42%, sides 164 over / 133 under (was 111 / 286).
//      engine-diag/ft-lean-555.
//  v71 (2026-10-24) 5-round line shape refit after UFC 333 (pass 591). R1 SS lines lose
//      the 0.9 five-round cut (5R bias -1.25 -> ~0) and TD lines take x0.8 in 5-round
//      fights (5R bias +0.23 -> -0.14); each held out a card at a time on the 10 cards
//      through UFC 333. SS keeps its 0.9: a bigger SS scale lost held out. Predicted
//      lines only (TD / R1 SS leans compare against them where no book line exists).
//  v72 (2026-10-26) Pick'em EV priced at what a slip pays (pass 605). A leg on Pick6,
//      Underdog, PrizePicks or Betr was priced as a -110 bet (52.4% to break even); it is
//      now one leg of your usual slip on that book (services/pickem-ev.ts): each leg needs
//      the slip's per-leg breakeven (2-pick 3x 57.7%, UD 3-pick 6x 55.0%, 5-pick 20x
//      54.9%), and UD's own multiplier scales it as in Parlay Lab. A 57% leg read ~+9%; in
//      a 2-pick at 3x it is -1%. Slip size per book from the Parlay Ledger (most played in
//      the last 50 slips, 2-pick with none). Sportsbook legs keep their posted odds; -110
//      is now only for a sportsbook side with no odds. Win % and pick selection are
//      unchanged; the EV chip, play pill grade (603), +EV filter and EV sorts move.
//  v73 (2026-10-26) Best Picks ranks price first (pass 606). MODEL order put Piera
//      Rodriguez FT OVER 12.5 (61%, Underdog only at 0.69x, EV -27% under v72) at
//      ★ TOP PICK. A row whose EV is known and below 0 now ranks after every row at 0
//      or above (or with no EV); within each group the tier / confidence / demotion
//      order is unchanged. The 8-per-column cut and the 7-pick backfill take the new
//      order, so -EV rows fill only what +EV rows leave. A -EV #1 reads -EV · NO TOP
//      PICK instead of ★ TOP PICK. Which lean a fighter shows, win % and EV unchanged.
//  v74 (2026-10-30) Scouting reads move leans (GLOW-UP 629). A scout read (FightingStats
//      matchup reports, turned into one prop read each where the report's numbers clearly
//      point one way, written into breakdowns/notes.json beside the analysts' notes) moves
//      the matching sub-lean's confidence: +SCOUT_AGREE_CONF when it leans the same way,
//      -SCOUT_AGAINST_CONF when it leans the other way. Applied after the weight-miss
//      pass, in the same restore-and-reapply way. It never flips a lean, never touches
//      its projection, and writes its reason into the lean's reasons. The YouTube
//      analysts' signals stay display only. Bumped so the Archive splits cards scored
//      with scouting from those without.
//  v75 (2026-10-31) Measured correlations in slip pricing (GLOW-UP 647). Parlay Lab's
//      copula ρ for a pair of same-fight legs came only from hand-set rules
//      (calcPairCorrelation's impact × 4). Each pair type (same fighter / opponent /
//      with FT, stat + side × stat + side) is now measured from the settled archive
//      (tetrachoric ρ by the cos-π approximation) and, once it has 20+ fights, priced
//      at (n·measured + 40·rule) / (n + 40). Slip combined %, EV and the ledger's
//      P(cash) move; single-leg leans, win % and the board are unchanged.
//  v76 (2026-10-31) The promotion board (GLOW-UP 649). A Challenger, or the 🎙 breakdown
//      leans two or more analysts agree on, that has earned it (PROMO_MIN_N calls at
//      PROMO_MIN_RATE or better, counted where it differs from the live lean for a
//      Challenger) can be promoted from the Archive, one tap, by him. A promoted source
//      moves the matching sub-lean's confidence: +PROMO_AGREE_CONF when it calls the same
//      side, -PROMO_AGAINST_CONF when it calls the other. Never flips a lean or touches a
//      projection. The 🔎 scout reads (v74) can be switched off there too. Which sources
//      are promoted is stamped on each lean snapshot (`promoted`), so the Archive can split
//      cards by it; with nothing promoted the model is v75's.
//  v77 (2026-10-31) Earned weights for the four FP brains (GLOW-UP 652). The pace,
//      market, historical and style brains' votes on an FP lean were weighted only by
//      their own confidence. Each lean snapshot now keeps their calls; graded at the FP
//      lean's line, each brain's vote is weighted by its shrunk record, (hits+15)/(n+30)
//      -> 1 + 8(p - 0.5), clamped 0.4-1.6, once it has 30 graded calls (1 before). A brain
//      under 0.85 can't cast the strong dissent that trims a lean alone. Until the brains
//      have records the leans are v76's.
//  v78 (2026-10-31) Earned nudge sizes (GLOW-UP 653). The scout reads (+4/-5) and the
//      promoted sources (+3/-4) pushed a lean by fixed amounts. Once a source has 40
//      graded calls its push is scaled by its record: p = (hits+5)/(n+10), scale =
//      (p - 0.5)/0.08 clamped 0-1.5, rounded to whole points (a 0 push is left off).
//      Challengers are counted where they differ from the live lean, as on the board.
//      Below 40 calls the sizes are v77's.
//  v79 (2026-11-03) The headline stat by its record (pass 675). FP led every fighter
//      whose FP side was placeable. An SS, TD or FT lean on FP's side now leads when its
//      v68 WIN % cell beats FP's and its stat and side have 15+ graded leans. Held out a
//      card at a time (6 cards, 102 fighters): 57.8% -> 60.8%. Best Picks unchanged.
//  v80 (2026-11-04) Promoted Challengers switch themselves off (pass 685, audit II).
//      A promoted Challenger whose calls where it differs from the live lean hit 50% or
//      less on its last 10 graded cards (20+ legs) comes out of the model by itself, and
//      goes back in at 55%; one taken out by hand stays out. A Challenger can be
//      promoted only once its WINNING survives every Challenger judged together
//      (Benjamini-Hochberg, FDR 10%). With nothing promoted the leans are v79's.
//  v81 (2026-11-06) The TD lean's own-defence term is gone (pass 698, blind spot audit).
//      calcTDLean added -0.5 when the fighter's OWN TD defence was above 75% (+0.5 below
//      50%) and called it the opponent's. Own TDD had no link to his TD line: overs 29% /
//      30% / 34% by band vs 31% on 427 lines. The opponent's real TDD stays in the
//      matchup edge. Leans move only where that 0.5 decided the side or the tier.
//  v82 (2026-11-11) A TD under can lead an FP over (pass 752, lean audit). v79 kept the
//      headline on FP's side; FP overs were the weakest headline left (7/23). A TD under
//      now leads an FP over when its WIN % cell beats FP's (15+ graded leans, a book
//      takes it). Held out a card at a time (6 cards, 125 fighters): 61.6% -> 64.8%,
//      15 headlines moved (8 -> 12 hits). Gate: THIN (no leg changes side). The FP over
//      stays on the board; Best Picks unchanged.
//  v83 (2026-11-11) Title fights are five rounds (pass 757). Only the main event counted
//      as 5R unless the books posted a fight-time line above 15; UFC 334's co-main title
//      fight (Harrison vs. Nunes) read 3R everywhere. Now a title fight on UFCStats (the
//      belt icon) is 5R, he can set any fight's rounds on its fight card (kept per card),
//      and a Total Rounds line above 3 counts for the leans as it already did for the
//      fight cards. Leans move only on a fight whose rounds change.
//  v84 (2026-11-12) Learned confidence orders the 🔒 Locks (pass 761). A model per stat
//      (R1 SS, TD, FP), trained on 40-70 thousand rebuilt past lines, gives each lean's
//      side a chance to hit. Scored on 28 real cards it had never seen (1,944 legs) it
//      only ties always-under as a side picker (60%), so no lean changes side; as a
//      confidence it sorts (80%+ hit 78%, 70-80 72%, under 60 about 54%; the board's own
//      leans, 7 cards: top third 80%, bottom 49%, against 68% and 65% by the hand-set
//      confidence). Locks now rank by it where it speaks and by the stat-and-side WIN %
//      elsewhere. Top 5 a card on those 7 cards: 30/35 against 26/35. Gate: THIN (no
//      leg changes side).
//  v85 (2026-11-12) An FP over the learned model (761) rates 65%+ under is called under
//      (pass 763). FP is the board's weakest stat (114/236 on 13 graded cards) and its
//      overs the weak half (35/81). Those overs hit 5 of 24, the under 19 of 24; FP
//      leans 114 -> 128 of 236, every graded leg 276 -> 290 of 476. The app's trees have
//      seen those cards' fights (trained through 11-07), so that record is optimistic;
//      on 28 unseen cards the model's 65%+ sides hit 65-78%. Switched like v62/v64
//      (off at 50% or less over 20 live legs). TD and R1 SS overs keep their side (3/5
//      and 0/4, too few). Gate: PASS, the new sides won the split legs 12-2 on the last
//      8 cards (19-5 on all 13).
//   86 — v85 reaches Best Picks, and Pick6 CTRL unders read as unplaceable (11-13 audit).
//      Best Picks re-runs calcLean per book for its FP rows, so the v85 check (made on the
//      board's FP lean after the other passes) never reached them: Bilal Hasan's card read
//      FP UNDER 108.5 (learned under 79%) while Best Picks listed the over. Best Picks now
//      drops an FP over the check vetoes at that book's line, and adds no FP under in its
//      place (an FP candidate holds its fight in a column; adding the unders moved other
//      fights' picks, e.g. Radtke's SS under). And statUnderBookOffered says
//      no to a CTRL under on Pick6 (More only; PrizePicks takes both), which Challengers
//      and the placement breakdown read; Best Picks already listed CTRL overs only. Gate:
//      THIN, no settled card has the learned check saved yet (UFC 334 is the first).
//   87 — pick'em payouts as the apps pay them (Abdi's screenshots, 11-13). Underdog's
//      2/3/4-picks are 3.5x / 6.5x / 12x (were 3x / 6x / 10x here), PrizePicks gets its
//      2-pick Flex (2x / 0.5x), and the apps' tax on both fighters' SS going the same way
//      is priced: on Gane SS under + Hokit SS under Underdog paid ~2.55x and PrizePicks 2x Power / 1.7x Flex,
//      while Gane over + Hokit under paid the full 3.5x / 3x (SAME_FIGHT_TAX below; his
//      ledger shows no tax on Pick6). Parlay Lab's slip EV and the Same-Fight Finder use
//      it (the finder priced every pair at 3x). And Underdog SS unders count as placeable
//      for favourites too, read from the side flag Underdog's feed records, as TD already
//      was (it took Gane's and Hokit's unders; every fighter on UFC 334 has the flag).
//   88 — Pick6 in the payout table, and the same-fight tax as measured (Abdi's 4-pick
//      screenshots, 11-13). Pick6 pays the same with or without same-fight pairs (2-pick
//      2.7x, 3-pick 5x, 4-pick 8x, 5-pick 10x, 6-pick 18x from his own Pick6 slips; the
//      4-pick read 8x in-app for every shape), so Parlay Lab gets a P6 row and Pick6 legs
//      are priced from the table. The tax: Underdog about x0.73 per same-way SS pair
//      (2-pick 3.5x to 2.55x; 4-pick 12x to 8.76x to 6.39x), PrizePicks by size, not per
//      pair (2-pick 3x to 2x; 4-pick 10x to 8.75x with one pair, 5.25x with two). Both SS
//      overs are taxed the same as both unders (the all-overs 4-picks were cut).
//   89 — an FP over on the fight's fantasy underdog is called under (pass 816). Fantasy
//      points are mostly the win (winners over 51 of 66, losers 3 of 63 on Pick6 lines),
//      and where a fighter's FP line sat 8+ under the opponent's on the same book the over
//      hit 45 of 144 on every settled Pick6 line since April (29 cards; 22%, 23%, 38% by
//      third). The live leans called that over 8 times and hit 2. Best Picks drops those
//      overs. It has a rule switch like v85. Same study: a fighter's own FP average against
//      the line predicts nothing, and a walk-forward role rule on the other FP cells only
//      moved FP 47.5% to 51%, so nothing else in FP changes.
//   90 — new senses on the round 1 SS lean (pass 818, services/senses.ts). A model that
//      reads each fighter's pace round by round and takedown attempts for and against
//      (data the fighter cache never kept, from the public UFCStats copy) checks the
//      hand-set round 1 SS lean: a lean it disagrees with becomes no lean, and where the
//      hand lean has nothing and the model gives the over under 40% or 60%+, the model
//      gives the lean. It never flips a lean. Numbers in analyzer.ts above calcSSR1Lean.
//   91 — the new-senses control model checks the control lean (pass 819). It adds control
//      given up and time spent out of anyone's control to the 818 data and reads a control
//      line as over or under. It can tell which lines go under but not which go over, so
//      it only removes: a control lean it disagrees with (cut 0.45) becomes no lean. It
//      never flips or adds one. Numbers in analyzer.ts inside calcCTRLLean.
//   92 — the new-senses takedown model checks the TD lean (pass 820), after the v64 flip.
//      A TD lean it disagrees with (cut 0.45) becomes no lean; it never calls a side
//      itself. Numbers in analyzer.ts inside calcTDLean.
//   93 — role swing (pass 825): an SS under or no-lean becomes an over when the fighter is
//      the favourite with a win chance 25+ points above the average of his last fights
//      (closing odds, src/data/odds-history.ts) and the opponent takes 4.5+ SS a minute.
//      Rule id v93-ss, with a switch. Numbers in analyzer.ts above roleSwing.
//   94 — step up (pass 826): the opposite swing. A win chance 25+ points below the average
//      of his last fights, against an opponent who takes under 4.5 SS a minute: an SS
//      no-lean becomes an under (rule id v94-ss, with a switch), an SS under gains 6
//      confidence, an over is left alone. Numbers in analyzer.ts above stepUp.
//   95 — the v93 role swing also calls the round 1 SS over (pass 827): same spot, a round 1
//      under or no-lean becomes an over. Rule id v95-r1, with a switch. Numbers in
//      analyzer.ts inside calcSSR1Lean.
//   98 — the FP style call on high lines (Abdi's hint and yes, 11-26). On a high Pick6
//      (79.5+), Underdog (89.99+) or Betr (95.5+) FP line for a -160 or shorter favourite,
//      the FP over goes to a fighter who wrestles and finishes (1.95+ TD and 3:48+ control
//      per 15 min over his last 8 fights, 60%+ of wins by finish: 32 of 41 over since
//      April, 82% walk-forward) and the under to every other favourite (over 54 of 143).
//      It re-sides an over or under only, runs after v89 and has the last word in its cell,
//      and Best Picks lists its side. Rule ids v98-over and v98-under, each with a switch.
//      Numbers in services/fp-style.ts; gate 7-2 of 9 on the 9 cards with per-stat leans.
//   99 — rule switches for rules that fire rarely (idea 4 of 11-27, Abdi's "Do all 4"). A
//      flip rule's switch judged it on its last 10 graded cards once they held 20 legs, so
//      a rule firing under twice a card could never switch off. The window now counts
//      further back, card by card, until it holds 20 legs (at most every card the rule
//      has fired on). Same 50% off and 55% back-on marks. Numbers in
//      services/rule-switch.ts; no rule had over 10 cards yet, so no lean moved (gate THIN).
//  100 — closing-odds history for hyphenated names (his pick after the v99 merges, 11-27).
//      The role swing reads (v93, v94, v95) look a fighter up in src/data/odds-history.ts,
//      keyed by the UFCStats spelling; a book spelling with a hyphen or a space where
//      UFCStats has the other (Waldo Cortes-Acosta, Kai Kara France) missed it, so those
//      reads were silent for 14 of the 1,918 names in the prop archive. A name the key
//      misses now matches on its letters alone. Numbers in services/odds-history-key.ts.
//  101 — weekly TRUST refit on Prochazka vs. Stirling (study loop 11-26, shipped 12-03 after
//      v98-v100 landed on feature). Parity worst gap 0.00002; model gate THIN (3 legs changed
//      sides, 2-1). Numbers in the TRUST model file only.
export const MODEL_VERSION = 101;

/** GLOW-UP 649: a promoted source's pull on a lean's confidence (points). */
export const PROMO_AGREE_CONF = 3;
export const PROMO_AGAINST_CONF = 4;
/** GLOW-UP 649: what a source needs before it can be promoted. */
export const PROMO_MIN_N = 40;
export const PROMO_MIN_RATE = 0.58;

/** GLOW-UP 629: a scout read's pull on a lean's confidence (points). */
export const SCOUT_AGREE_CONF = 4;
export const SCOUT_AGAINST_CONF = 5;

// MODEL v37 · SS market anchor. See the v37 note above for the measurement.
/** Strikes the raw SS projection runs above reality, removed before anchoring. */
export const SS_PROJECTION_BIAS = 6;
/** Weight on the de-biased projection vs the posted line (0.5 = plain average). */
export const SS_MARKET_ANCHOR_WEIGHT = 0.5;

// Ceiling on the FP predictor's confidence score. Exported because the
// predictions panel needs to know when a 92 is an EARNED 92 and when it is the
// clamp — on a typical card roughly a third of the board sits exactly here, and
// a gauge that renders the cap identically to a genuine top score is claiming a
// distinction the number does not make. Keep in step with the clamp in
// PropLinePredictorService.predictFantasyPoints.
export const FP_CONFIDENCE_CEILING = 92;

// ── PICK-EM PAYOUT TABLES ───────────────────────────────────────────────
// Stake-inclusive multiplier by slip size: byLegs[legCount][hitCount] → payout.
// Standard published tables — VERIFY IN-APP before big slips; promos, boosts,
// and state rules shift them. Betr is intentionally absent until its multipliers are
// confirmed in-app; adding an entry here is all it takes to light it up in Parlay Lab's
// slip EV row. Pick6 is in since 790 (MODEL v88).
// GLOW-UP 605 — also prices single pick'em legs (services/pickem-ev.ts). A Pick6 or Betr
// table added here under the key 'pick6' / 'betr' replaces the stand-in those books use.
export const PICKEM_PAYOUTS: Record<string, { label: string; byLegs: Record<number, Record<number, number>> }> = {
  ud_standard: { label: 'UD', byLegs: {
    // 785: Underdog raised these this year (Abdi, 11-13): 2-pick 3.5x, 3-pick 6.5x,
    // 4-pick 12x (his slips paid a median 3.5x, 6.5x and 12x). 5-pick not checked.
    2: { 2: 3.5 }, 3: { 3: 6.5 }, 4: { 4: 12 }, 5: { 5: 20 },
  } },
  pp_power: { label: 'PP Power', byLegs: {
    2: { 2: 3 }, 3: { 3: 5 }, 4: { 4: 10 }, 5: { 5: 20 }, 6: { 6: 37.5 },
  } },
  pp_flex: { label: 'PP Flex', byLegs: {
    2: { 2: 2, 1: 0.5 }, // 785: in-app 11-13
    3: { 3: 2.25, 2: 1.25 },
    4: { 4: 5, 3: 1.5 },
    5: { 5: 10, 4: 2, 3: 0.4 },
    6: { 6: 25, 5: 2, 4: 0.4 },
  } },
  // 790: Pick6, from his own Pick6 slips (median TO WIN ÷ stake by size) and the in-app
  // 4-pick (8x for every shape, 11-13). Pick6 shows "8x or more": boosted legs pay more.
  // No same-fight tax on Pick6.
  pick6: { label: 'P6', byLegs: {
    2: { 2: 2.7 }, 3: { 3: 5 }, 4: { 4: 8 }, 5: { 5: 10 }, 6: { 6: 18 },
  } },
};

// 785 · THE SAME-FIGHT TAX. Underdog and PrizePicks cut the all-hit payout when a slip
// holds both fighters' SS of one fight going the same way, because those legs land
// together: both SS unders hit together 47% on each app's own lines against 34% if
// unrelated. Opposite ways (one over, one under) pay in full. Measured on a 2-pick in-app
// (11-13): Underdog 2.55x of 3.5x, PrizePicks Power 2x of 3x, Flex 1.7x of 2x (its 1-of-2
// tier stayed 0.5x). Applied once per such pair to the all-hit tier. Only SS: Abdi saw it
// on both SS unders and never tested other props, so other props pay in full here; both
// SS overs are assumed taxed the same way (same reason) until checked. Bigger slips are
// assumed to take the same cut. Pick6 isn't taxed (his same-fight slips there paid like
// any other), and Betr's pick'em doesn't take the SS pair at all.
// 790 · measured on 4-picks too (his screenshots, Gane/Hokit + Harrison/Nunes SS, 11-13):
//   Underdog: x0.73 per pair, the same on a 2-pick (3.5x to 2.55x) and a 4-pick (12x to
//     8.76x with one pair, 6.39x with two): perPair.
//   PrizePicks Power: not per pair. 2-pick 3x to 2x; 4-pick 10x to 8.75x (one pair),
//     5.25x (two): bySize[legs][pairs]. Other sizes use the nearest measured size, marked
//     as assumed.
//   PrizePicks Flex: 2-pick 2x to 1.7x (the 1-of-2 tier stays 0.5x); bigger Flex slips
//     not measured: the 2-pick's cut is used and marked as assumed.
//   Both SS overs are taxed the same as both unders (the all-overs 4-picks were cut).
//   Pick6: none (8x for every shape).
export interface SameFightTaxRule { perPair?: number; measuredSizes?: number[]; bySize?: Record<number, Record<number, number>> }
export const SAME_FIGHT_TAX: Record<string, SameFightTaxRule> = {
  ud_standard: { perPair: Math.sqrt(6.39 / 12), measuredSizes: [2, 4] },
  pp_power: { bySize: { 2: { 1: 2 / 3 }, 4: { 1: 0.875, 2: 0.525 } } },
  pp_flex: { bySize: { 2: { 1: 1.7 / 2 } } }, // bigger Flex slips: not measured (assumed from the 2-pick)
};
// PASS 795 (his word, 11-13): the pick'em apps won't put a fight's Fight Time leg in a
// slip with a standard SS line from that fight; only alt SS lines go with it, and the
// analyzer carries no alt lines. Pick6 posts no FT lines, so it isn't listed.
export const FT_SS_BLOCKED_BOOKS: readonly string[] = ['underdog', 'prizepicks', 'betr'];
