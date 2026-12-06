import { StorageService, PropArchiveService, } from './services/index.js';
import { CONFIG, NAME_ALIASES, USER_NAME_ALIASES_KEY, applyUserNameAliases, foldLetters } from './config/index.js';
import { ufcstatsFetchText } from './services/ufcstats-fetch.js';
import { parsePhysicals } from './services/fighter-facts.js';
import { fightPageFinal, fightPageRows } from './services/fight-page.js';
import { BOUT_HISTORY_KEY } from './services/bout-cancellations.js';
import { initCloudSync, onPhoneMessage, pushLive, sendPhoneAlerts, pushBreakdowns, requestPhonePush, copyLineArchive, lineArchiveCopyStatus } from './services/cloud-sync.js';
import { PHONE_ALERTS_KEY, PHONE_ALERT_PREFS_KEY, phoneAlertsState, pendingLegs, lineWatchPushes, capPushes, fightNightAlerts, liveAlertsOn } from './services/phone-alerts.js';
import { ROUNDS_OVERRIDE_KEY, isTitleRow, applyRoundsOverrides } from './services/rounds-override.js';
import { BD_LINKS_KEY, BD_STATUS_KEY, BD_NOTES_KEY, BD_NOTES_FILE, BD_DOWNLOAD_DIR, bdCardOf, bdPending, bdAskedAgain, bdParagraphs, bdTranscriptFile, bdWatchUrl, isBdNotes, bdNotesProblems, bdMergeNotes, bdSourceLinks } from './services/breakdowns.js';
import { BD_LEANS_KEY, bdLeansWithLines, bdLockLeans, bdGradeLeans, bdGradeNeed, SC_LEANS_KEY, scoutLeansWithLines } from './services/breakdowns.js';
import { TAPE_KEY, TAPE_URL, TAPE_REFRESH_MS, parseTapeIndex, isTapeCard } from './services/tape-index.js';
import { SOS_KEY, SOS_LIST_URL, SOS_RANKINGS_URL, SOS_MAX_RANKINGS, SOS_REFRESH_MS, SOS_MAX_PROFILES, isSosStore, sosCardKey, sosSameName, sosPickEvent, readTapologySos } from './services/tapology-sos.js';
import { CTRL_TRACK, trackControl } from './services/control-tracker.js';
import { createShadowSsWatcher, isShadowSsChange } from './services/shadow-book-tracker.js';
import { buildFightNight, FIGHT_NIGHT_KEYS, FIGHT_NIGHT_RECAP_KEY } from './services/fight-night.js';
import { FN_ESTIMATE_SCORE_KEY, estimateNeedsFinal, fnEstimateStore, freezeEstimateReads, settleEstimateFight, trackEstimateLines } from './services/fight-night-estimate-score.js';
import { methodCode } from './services/outcome-bets.js';
import { fnNormName } from './services/fight-night.js';
import { LIVE_ROUNDS_KEY, eventBoutLinks, firstOfficialR2At, parseLiveRounds } from './services/live-pace.js';
import { capturePage } from './services/card-night-capture.js';
import { syncRoundTotalsArchive, watchRoundTotals } from './services/round-totals-archive.js';
import { syncFightOddsArchive, watchFightOdds } from './services/fight-odds-archive.js';
import { makePrefightSaver, PREFIGHT_RECEIPTS_KEY } from './services/prefight-snapshot.js';
import { SCORECARDS_KEY, SCORECARDS_RETRY_MS, SCORECARDS_LIVE_RETRY_MS, SCORECARDS_CARD_NIGHT_MS, SCORECARDS_GIVE_UP_MS, spreadFights, readCardScorecards, scorecardPixels } from './services/scorecards.js';
import { FIGHT_STARTS_KEY, CARD_START_KEY, CARD_STARTED_KEY, FIRST_BELL_LEAD_MS, LAST_REFRESH_MARGIN_MS, startsFromUnderdog, startsFromPrizePicks, mergeFightStarts, cardFirstBell, forCard } from './services/card-start.js';
import { CARD_WEEK_KEY, CARD_WEEK_AUTOPILOT_KEY, CARD_WEEK_AUTO_KEY, pickCardWeekCards, cardWeekStepsLeft, cardWeekKey } from './services/card-week.js';
import { CARD_TITLE_HISTORY_KEY, cardTitleLookup, matchesCardIdentity } from './services/card-title-history.js';
import { localDay, preCardSnaps } from './services/snap-cutoff.js';
import { RECAP_KEY, RECAP_DIR, buildRecap, recapSig, recapMarkdown, recapFileBase } from './services/card-recap.js';
import { CHAL_READY_KEY } from './services/challenger-ready.js';
import { RULE_BOARD_KEY } from './services/rule-board.js';
import { BRAIN_KEY, BRAIN_FILE, isBrainFeed } from './services/brain-feed.js';
import { SCOUT_INBOX_KEY, SCOUT_INBOX_FILE, SCOUT_DONE_FILE, buildInbox, inboxSig } from './services/scouting-inbox.js';
import { WEIGH_INS_KEY, WEIGH_INS_FROM_MS, WEIGH_INS_UNTIL_MS, WEIGH_INS_RETRY_MS, WEIGH_INS_DONE_RETRY_MS, WEIGH_INS_NEWS_URL, parseWeighIns, weighInUrls, findWeighInLink, buildWeighIns, sameCard } from './services/weigh-ins.js';
import { calcFPForPlatform, archiveFP } from './analyzer/fantasy-scoring.js';
import { LINE_WATCH_KEY, LINE_WATCH_LINE_KEYS, lwCardFrom, buildObservations, stepLineWatch, describeLineWatchEvent } from './services/line-watch.js';
// ── IN-MEMORY STORE ────────────────────────────────────────────────────
const store = { pick6: null, underdog: null, betr: null, prizepicks: null, draftkings_sportsbook: null };
const BEST_FIGHT_ODDS_URL = 'https://www.bestfightodds.com/';
const UFC_LONDON_CUTOFF_ISO = '2026-03-01T00:00:00.000Z';
let archiveEventOverride = null;
function toIsoDate(raw) {
    if (!raw)
        return new Date().toISOString();
    const ts = Date.parse(raw);
    if (Number.isFinite(ts))
        return new Date(ts).toISOString();
    return new Date().toISOString();
}
function isAtOrAfterUfcLondon(rawDate) {
    const eventTs = Date.parse(rawDate || '');
    const londonTs = Date.parse(UFC_LONDON_CUTOFF_ISO);
    if (!Number.isFinite(eventTs) || !Number.isFinite(londonTs))
        return false;
    return eventTs >= londonTs;
}
function normalizeOddsName(name) {
    if (typeof name !== 'string')
        return null;
    let n = name.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').trim();
    if (!n)
        return null;
    n = n.replace(/\./g, '').replace(/-/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ');
    n = n
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
        .trim();
    // BestFightOdds renders single-word fighter names (Sumudaerji, Aoriqileng, etc.)
    // as "Name Name" in their markup. De-dupe so the analyzer's NAME_ALIASES map
    // (keyed on the single-word form) resolves to the canonical name.
    const parts = n.split(' ');
    if (parts.length === 2 && parts[0] === parts[1] && parts[0].length >= 4) {
        n = parts[0];
    }
    return n || null;
}
function parseBestFightOddsMoneylines(html) {
    const out = {};
    const rowRe = /<tr[^>]*>\s*<th[^>]*>\s*<a[^>]*href="\/fighters\/[^"]+"[^>]*>\s*<span[^>]*>([^<]+)<\/span>[\s\S]*?<\/a>\s*<\/th>([\s\S]*?)<\/tr>/gi;
    let match;
    while ((match = rowRe.exec(html))) {
        const fighterName = normalizeOddsName(match[1]);
        if (!fighterName)
            continue;
        // Match only the current-odds spans (id="oID...") to avoid stale/non-ML values
        const odds = [...match[2].matchAll(/id="oID[^"]*">([+-]\d{2,4})</g)]
            .map((m) => Number(m[1]))
            .filter((v) => Number.isFinite(v));
        if (!odds.length) {
            // Fallback: any odds-shaped value in the row
            const fallback = [...match[2].matchAll(/>([+-]\d{2,4})</g)]
                .map((m) => Number(m[1]))
                .filter((v) => Number.isFinite(v));
            if (!fallback.length)
                continue;
            odds.push(...fallback);
        }
        // Use median instead of mean — more robust when some books haven't moved their line yet
        const sorted = [...odds].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        const median = sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
        out[fighterName] = median;
    }
    return out;
}
async function refreshFightOddsFromBestFightOdds(reason) {
    try {
        const res = await fetch(BEST_FIGHT_ODDS_URL, {
            signal: AbortSignal.timeout(20000),
            headers: {
                accept: 'text/html',
            },
        });
        if (!res.ok) {
            throw new Error(`BestFightOdds HTTP ${res.status}`);
        }
        const html = await res.text();
        const oddsByName = parseBestFightOddsMoneylines(html);
        const count = Object.keys(oddsByName).length;
        if (!count) {
            console.warn(`[UFC Odds] No moneyline odds parsed (${reason})`);
            return 0;
        }
        // Re-overlay DK moneylines — DK is the authoritative live book, BFO is
        // only the wide-coverage base. Without this the refresh wiped DK values.
        try {
            const dkRes = await chrome.storage.local.get('fight_odds_dk_v1');
            const dk = dkRes['fight_odds_dk_v1'] || {};
            Object.assign(oddsByName, dk);
        }
        catch { /* BFO-only fallback */ }
        await StorageService.setFightOddsMoneyline(oddsByName);
        console.log(`[UFC Odds] Stored ${count} moneyline odds (${reason}, DK overlay applied)`);
        notifyAnalyzerTabs({ type: 'ODDS_UPDATED', count, reason });
        return count;
    }
    catch (error) {
        console.error(`[UFC Odds] Failed to refresh moneyline odds (${reason}):`, error);
        return 0;
    }
}
// ── INITIALIZE BETR LINES FROM MANUAL INPUT ────────────────────────────
// Event: UFC 327 — April 11, 2026
// IMPORTANT: update BETR_EVENT_DATE below whenever you update the fighter list.
// If the event date is in the past, this function refuses to seed and wipes any
// leftover stale Betr data — that's how RESET LINES survives a Chrome restart.
const BETR_EVENT_DATE = '2026-04-18';
async function initializeBetrLines() {
    // Staleness gate: if the seed's event has already happened, don't re-seed.
    // Wipe any existing Betr storage so the next analyzer load starts clean.
    const seedEventMs = new Date(`${BETR_EVENT_DATE}T23:59:59`).getTime();
    if (Number.isFinite(seedEventMs) && Date.now() > seedEventMs) {
        try {
            // lines_betr is NO LONGER the legacy seed — it is the auto-fetched Betr board
            // (fetchBetrFromBackground), so clearing it here would delete a live book on every
            // service-worker start. Only the seed bookkeeping keys go.
            await new Promise((res) => chrome.storage.local.remove(['betr_seed_hash', 'betr_event_date'], () => res()));
            const persisted = await new Promise((res) => chrome.storage.local.get(['lines_betr', 'lines_betr_manual_v1'], res));
            const auto = persisted?.lines_betr?.fighters || [];
            const manual = persisted?.lines_betr_manual_v1?.fighters || [];
            // Auto wins when it has rows; the manual store is the OUTAGE FALLBACK, which is
            // the whole reason it still exists (console snippet + screenshot reader) after
            // Betr became a fetched book.
            if (auto.length) {
                store.betr = { fighters: auto, capturedAt: persisted.lines_betr.capturedAt || Date.now() };
                console.log(`[UFC] Betr: restored ${auto.length} auto-fetched rows.`);
            }
            else if (manual.length) {
                store.betr = { fighters: manual, capturedAt: persisted.lines_betr_manual_v1.capturedAt || Date.now() };
                console.log(`[UFC] Betr: no auto rows — fell back to ${manual.length} manual rows.`);
            }
            else {
                store.betr = { fighters: [], capturedAt: Date.now() };
            }
        }
        catch (error) {
            console.error('[UFC] Failed to clear stale Betr lines:', error);
        }
        return;
    }
    // Skip the hardcoded seed if user already has manual Betr data.
    // The seed was for an earlier workflow; user now enters lines via screenshots.
    try {
        const existing = await new Promise((res) => chrome.storage.local.get(['lines_betr_manual_v1'], res));
        const manualCount = existing?.lines_betr_manual_v1?.fighters?.length || 0;
        if (manualCount > 0) {
            const manual = existing.lines_betr_manual_v1;
            store.betr = { fighters: manual.fighters, capturedAt: manual.capturedAt || Date.now() };
            console.log(`[UFC] Betr seed skipped — user has ${manualCount} manual rows. Preserved.`);
            return;
        }
    }
    catch (error) {
        console.error('[UFC] Failed to check manual Betr data:', error);
    }
    const betrFighters = [
        // SS + FP
        { name: 'C. Radtke', opponent: 'F. Prado', line_ss: 32.5, line_fp: 81.5, line_td: null },
        { name: 'K. Gastelum', opponent: 'V. Luque', line_ss: 50.5, line_fp: 89.5, line_td: null },
        { name: 'V. Luque', opponent: 'K. Gastelum', line_ss: 40.5, line_fp: 50.5, line_td: null },
        { name: 'M. Gamrot', opponent: 'E. Ribovics', line_ss: 45.5, line_fp: 85.5, line_td: null },
        { name: 'A. Pico', opponent: 'P. Pitbull', line_ss: 41.5, line_fp: 90.5, line_td: null },
        { name: 'P. Pitbull', opponent: 'A. Pico', line_ss: 30.5, line_fp: 50.5, line_td: null },
        { name: 'A. Murzakanov', opponent: 'P. Costa', line_ss: 50.5, line_fp: 87.5, line_td: null },
        // SS only
        { name: 'F. Prado', opponent: 'C. Radtke', line_ss: 32.5, line_fp: null, line_td: null },
        { name: 'T. Suarez', opponent: 'L. Godinez', line_ss: 30.5, line_fp: null, line_td: null },
        { name: 'L. Godinez', opponent: 'T. Suarez', line_ss: 28.5, line_fp: null, line_td: null },
        { name: 'E. Ribovics', opponent: 'M. Gamrot', line_ss: 53.5, line_fp: null, line_td: null },
        { name: 'K. Holland', opponent: 'R. Brown', line_ss: 50.5, line_fp: null, line_td: null },
        { name: 'R. Brown', opponent: 'K. Holland', line_ss: 50.5, line_fp: null, line_td: null },
        { name: 'C. Swanson', opponent: 'N. Landwehr', line_ss: 64.5, line_fp: null, line_td: null },
        { name: 'N. Landwehr', opponent: 'C. Swanson', line_ss: 63.5, line_fp: null, line_td: null },
        { name: 'D. Reyes', opponent: 'J. Walker', line_ss: 25.5, line_fp: null, line_td: null },
        { name: 'J. Walker', opponent: 'D. Reyes', line_ss: 20.5, line_fp: null, line_td: null },
        { name: 'J. Hokit', opponent: 'C. Blaydes', line_ss: 26.5, line_fp: null, line_td: null },
        { name: 'C. Blaydes', opponent: 'J. Hokit', line_ss: 25.5, line_fp: null, line_td: null },
        { name: 'P. Costa', opponent: 'A. Murzakanov', line_ss: 52.5, line_fp: null, line_td: null },
        { name: 'C. Ulberg', opponent: 'J. Procházka', line_ss: 59.5, line_fp: null, line_td: null },
        { name: 'J. Procházka', opponent: 'C. Ulberg', line_ss: 57.5, line_fp: null, line_td: null },
    ];
    store.betr = {
        fighters: betrFighters,
        capturedAt: Date.now(),
    };
    // Deterministic fingerprint of the seed — only changes when the hardcoded
    // fighter list is updated for a new event.  The analyzer uses this to detect
    // stale betr baselines in lines_open_v1 and clear them.
    const betrSeedHash = betrFighters.map(f => f.name).sort().join('|');
    // Persist to Chrome storage — write lines + seed hash + event date atomically
    // so the analyzer never sees a new hash with old data or vice-versa.
    try {
        await new Promise((res) => chrome.storage.local.set({ betr_seed_hash: betrSeedHash, betr_event_date: BETR_EVENT_DATE }, () => res()));
        await StorageService.setLines('betr', betrFighters);
        await archivePlatformPropLines('betr', betrFighters);
        console.log('[UFC] Initialized and persisted Betr lines:', betrFighters.length, 'fighters, event:', BETR_EVENT_DATE, 'seedHash:', betrSeedHash.substring(0, 40));
    }
    catch (error) {
        console.error('[UFC] Failed to persist Betr lines:', error);
    }
}
// ── INCOMING LINES FROM CONTENT SCRIPT ────────────────────────────────
// Content script sends LINES_CAPTURED messages with scraped fighter data
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'SHADOW_ENGINE_SS') {
        if (sender.id !== chrome.runtime.id || sender.url?.split(/[?#]/)[0] !== chrome.runtime.getURL('analyzer.html') ||
            !Array.isArray(request.reads)) {
            sendResponse({ saved: 0 });
            return;
        }
        void queueShadowSs.recordEngine(request.reads).then(saved => sendResponse({ saved }));
        return true;
    }
    console.log(`[UFC BG] Message received from ${sender.url?.substring(0, 80) || 'unknown'}: type=${request.type}`);
    // 730 — a Card week step finished on a run the phone or autopilot started: send
    // the snapshot to the phone now (at most every 2 minutes) instead of at the next
    // 15-minute push, so the phone's Card week window sees each step.
    if (request.type === 'PHONE_PUSH') {
        void requestPhonePush(String(request.why || 'page'));
        sendResponse({ ok: true });
        return;
    }
    // 787 — the Archive tab's line archive cloud copy: its status, or ☁ COPY NOW.
    if (request.type === 'LINE_ARCHIVE_COPY') {
        void (request.now ? copyLineArchive(true) : lineArchiveCopyStatus()).then((st) => sendResponse({ ok: true, status: st })).catch(() => sendResponse({ ok: false }));
        return true;
    }
    // 799 — learn DK's SGP price request now (the SGP Finder's link), or read its status.
    if (request.type === 'DK_SGP_PROBE') {
        if (request.status) {
            void chrome.storage.local.get([DK_SGP_PROBE_KEY]).then((r) => sendResponse({ ok: true, probe: r[DK_SGP_PROBE_KEY] ?? null }));
            return true;
        }
        void dkSgpProbe('asked', !!request.force).then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, note: String(e) }));
        return true;
    }
    // 800 — the SGP Finder's DraftKings legs and prices.
    if (request.type === 'DK_SGP_START_NOW') {
        // 804: he saw DK's SGP fight props up for every fight; start this card's window now.
        void (async () => {
            const card = (await StorageService.getUpcomingCard().catch(() => null));
            const prev = (await chrome.storage.local.get([DK_SGP_WINDOW_KEY]))[DK_SGP_WINDOW_KEY];
            await chrome.storage.local.set({ [DK_SGP_WINDOW_KEY]: { ...(prev || {}), earlyCard: card?.event || null } });
            sendResponse({ ok: true, window: await dkSgpWindow() });
        })().catch((e) => sendResponse({ ok: false, note: String(e) }));
        return true;
    }
    if (request.type === 'DK_SGP_CATALOG') {
        void dkSgpCatalog(!!request.force).then(async (c) => { const w = await dkSgpWindow(); sendResponse({ ok: !!c, catalog: w.open ? c : null, window: w }); }).catch((e) => sendResponse({ ok: false, note: String(e) }));
        return true;
    }
    if (request.type === 'DK_SGP_PRICE') {
        const sets = (Array.isArray(request.sets) ? request.sets : []).filter((x) => Array.isArray(x)).slice(0, 200);
        if (request.wanted)
            void chrome.storage.local.set({ [DK_SGP_WANTED_KEY]: { at: Date.now(), sets: sets.slice(0, DK_SGP_MAX_SETS) } });
        void dkSgpPriceSets(sets, String(request.why || 'finder'), !!request.force).then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, note: String(e) }));
        return true;
    }
    // 639 — write the last card's recap now (the Breakdowns window's ↻ link).
    if (request.type === 'RECAP_RUN') {
        void recapPass(true);
        sendResponse({ ok: true });
        return;
    }
    // 643 — read UFC.com's official weigh-ins now (⋯ in the analyzer, or a new card).
    if (request.type === 'WEIGH_INS_RUN') {
        void weighInsPass(true).then((r) => sendResponse({ ok: true, note: r })).catch(() => sendResponse({ ok: false }));
        return true;
    }
    // 630 — the TAPE window asks for the card's tape now (at most every 20 minutes).
    if (request.type === 'TAPE_RUN') {
        void refreshTapeIndex('window', true);
        sendResponse({ ok: true });
        return;
    }
    // 615 — the Breakdowns window: read the notes file and any waiting transcripts now
    // (RETRY first clears a failed link's tries).
    if (request.type === 'BD_RUN') {
        void (async () => {
            const id = typeof request.retry === 'string' ? request.retry : '';
            if (id) {
                const raw = await chrome.storage.local.get([BD_STATUS_KEY]);
                const all = { ...(raw[BD_STATUS_KEY] || {}) };
                if (all[id]) {
                    delete all[id];
                    await chrome.storage.local.set({ [BD_STATUS_KEY]: all });
                }
            }
            await runBreakdowns(id ? 'retry' : 'window');
        })();
        sendResponse({ ok: true });
        return;
    }
    if (request.type === 'LINES_CAPTURED') {
        console.log(`[UFC BG] LINES_CAPTURED for platform="${request.platform}" with ${request.data?.fighters?.length || 0} fighters`);
        handleLinesCaptured(request.platform, request.data).catch((e) => {
            console.error('[UFC] Message handler error:', e);
        });
    }
    else if (request.type === 'BOL_TOTALS_CAPTURED') {
        // 551c — BetOnline Total Rounds O/U from the content script (any BetOnline MMA page).
        const fights = Array.isArray(request.data?.fights) ? request.data.fights : [];
        if (fights.length)
            storeBolTotals(fights).catch((e) => console.error('[UFC] BetOnline totals store error:', e));
    }
    else if (request.type === 'FETCH_BOL_TOTALS') {
        // 551c — Generate Predictions asks for fresh totals: open BetOnline in a background
        // tab, read the card's Total Rounds prices, close it.
        fetchBetOnlineTotals(String(request.eventName || ''), Array.isArray(request.pairs) ? request.pairs : [])
            .then((r) => sendResponse(r))
            .catch((e) => {
            console.error('[UFC] BetOnline fetch error:', e);
            sendResponse({ ok: false, count: 0, matched: 0, error: String(e?.message || e) });
        });
        return true;
    }
    else if (request.type === 'BET_HANDLE_CAPTURED') {
        const entries = request.data;
        if (Array.isArray(entries) && entries.length >= 2) {
            const map = {};
            for (const e of entries) {
                const nm = normalizeOddsName(e.name);
                if (nm && Number.isFinite(e.pct))
                    map[nm] = e.pct;
            }
            if (Object.keys(map).length >= 2) {
                chrome.storage.local.get(['fight_bethandle_dk_v1'], (res) => {
                    const existing = res['fight_bethandle_dk_v1'] || {};
                    const merged = { ...existing, ...map };
                    chrome.storage.local.set({ 'fight_bethandle_dk_v1': merged }, () => {
                        console.log('[UFC] Stored DK bet-handle (merged):', merged);
                    });
                });
            }
        }
    }
    else if (request.type === 'PICK6_CRAWL_DEBUG') {
        // Diagnostic record for the analyzer header (method-of-victory rollout, 2026-09-17).
        // Keep the last 8 stage records (strip / ko / sub / end) — the end-of-pass
        // record used to overwrite the per-pass ones, hiding what each tab saw.
        chrome.storage.local.get(['pick6_crawl_debug_v1'], (res) => {
            const prev = Array.isArray(res?.pick6_crawl_debug_v1) ? res.pick6_crawl_debug_v1 : (res?.pick6_crawl_debug_v1 ? [res.pick6_crawl_debug_v1] : []);
            const next = [...prev, request.data].filter(Boolean).slice(-8);
            chrome.storage.local.set({ pick6_crawl_debug_v1: next }, () => { });
        });
    }
    else if (request.type === 'PICK6_PICK_GROUP_DETECTED') {
        // Cache the pickGroup so auto-fetch can construct working URLs (the bare /category/N URLs
        // redirect to the DK homepage without pickGroup). Updates only if changed to avoid noise.
        const pg = String(request.pickGroup || '').trim();
        if (pg && /^\d+$/.test(pg)) {
            // Store the URL that actually WORKED alongside the pickGroup, stamped with
            // the card it belongs to. Both additions fix a real failure:
            //
            // 1. No event stamp meant the pickGroup outlived its card. 151702 belonged
            //    to Gamrot vs Salkilld (2026-08-08) and was still being injected on
            //    2026-08-11 for UFC 330, pointing DK at a finished event — every
            //    auto-fetch landed on "SOMETHING WENT WRONG" and Pick6 read `no data`.
            // 2. No stored URL meant auto-fetch rebuilt one from a hardcoded category
            //    and sport param, both of which DK rotates. By 08-11 `category/129` and
            //    `sport=MMA` were BOTH stale; the live board was the bare `?sport=UFC`.
            //    Replaying the URL the content script was actually on removes that
            //    guesswork permanently.
            chrome.storage.local.get(['pick6_active_pick_group', 'upcoming_ufc_card'], (res) => {
                const cardRaw = res?.upcoming_ufc_card;
                const card = typeof cardRaw === 'string' ? (() => { try {
                    return JSON.parse(cardRaw);
                }
                catch {
                    return null;
                } })() : cardRaw;
                const ev = String(card?.event || '').trim();
                const url = String(request.url || '').trim();
                chrome.storage.local.set({
                    pick6_active_pick_group: pg,
                    pick6_active_url: url,
                    pick6_pick_group_event: ev,
                }, () => {
                    console.log(`[UFC] Cached Pick6 pickGroup=${pg} for "${ev || 'unknown event'}" from ${url}`);
                });
            });
        }
    }
    else if (request.type === 'GET_LINES') {
        sendResponse(store);
    }
    else if (request.type === 'CLEAR_LINES') {
        // 552c: answer once the stores are empty, so Card week can reload right after.
        handleClearLines(Array.isArray(request.platforms) ? request.platforms.map(String) : undefined).then(() => sendResponse({ ok: true })).catch((e) => {
            console.error('[UFC] Clear handler error:', e);
            sendResponse({ ok: false });
        });
        return true;
    }
    else if (request.type === 'CLEAR_BETR_LINES') {
        handleClearBetrLines().then(() => sendResponse({ ok: true })).catch((e) => {
            console.error('[UFC] Clear Betr error:', e);
            sendResponse({ ok: false });
        });
        return true;
    }
    else if (request.type === 'AUTO_SCRAPE_LINES') {
        autoScrapeAllPlatforms().then(async (result) => {
            await fetchDKBetHandles('auto-fetch-button');
            sendResponse(result);
        }).catch((e) => {
            console.error('[UFC] Auto-scrape error:', e);
            sendResponse({ status: 'error', error: e.message });
        });
        return true; // indicates we'll respond asynchronously
    }
    else if (request.type === 'AUTO_SCRAPE_STATUS') {
        sendResponse({ inProgress: autoScrapeInProgress });
    }
    else if (request.type === 'GET_UPCOMING_CARD') {
        fetchUpcomingUFCCard(Boolean(request.forceRefresh), { skipFinished: Boolean(request.skipFinished) })
            .then((card) => sendResponse({ card }))
            .catch((e) => {
            console.error('[UFC] GET_UPCOMING_CARD error:', e);
            sendResponse({ card: null });
        });
        return true;
    }
    else if (request.type === 'FIND_CARD_FOR_FIGHTERS') {
        findCardForFighters(Array.isArray(request.names) ? request.names : [])
            .then((card) => sendResponse({ card }))
            .catch(() => sendResponse({ card: null }));
        return true;
    }
    else if (request.type === 'ADD_BETR_LINES') {
        // Manually add Betr lines
        if (request.fighters && Array.isArray(request.fighters)) {
            store.betr = {
                fighters: request.fighters,
                capturedAt: Date.now(),
            };
            StorageService.setLines('betr', request.fighters)
                .then(() => archivePlatformPropLines('betr', request.fighters))
                .then(() => sendResponse({ ok: true, count: request.fighters.length }))
                .catch((e) => {
                console.error('[UFC] ADD_BETR_LINES persist error:', e);
                sendResponse({ ok: false, error: String(e) });
            });
            return true;
        }
        else {
            sendResponse({ ok: false, error: 'Invalid fighters format' });
        }
    }
    else if (request.type === 'REFRESH_FIGHT_ODDS') {
        refreshFightOddsFromBestFightOdds('manual')
            .then((count) => sendResponse({ ok: true, count }))
            .catch((e) => {
            console.error('[UFC] REFRESH_FIGHT_ODDS error:', e);
            sendResponse({ ok: false, error: String(e) });
        });
        return true;
    }
    else if (request.type === 'SET_ROUND_SPREAD') {
        setRoundSpreadByHand(String(request.fighter || ''), Number(request.round), Number(request.margin))
            .then((ok) => { void updatePendingBadge(); sendResponse({ ok }); })
            .catch((e) => sendResponse({ ok: false, error: String(e) }));
        return true;
    }
    else if (request.type === 'RESOLVE_STUCK') {
        resolveStuckRows(Array.isArray(request.items) ? request.items : [])
            .then((fixed) => {
            if (fixed > 0)
                notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: fixed });
            void updatePendingBadge();
            sendResponse({ ok: true, fixed });
        })
            .catch((e) => sendResponse({ ok: false, error: String(e) }));
        return true;
    }
    else if (request.type === 'GRADE_ARCHIVE') {
        // includeZeroResults: re-settle records that were previously stored as 0 (likely a bad parse)
        // recentOnly defaults true — only walk the most-recent card. Send allEvents:true for a full sweep.
        fetchAndSettleFromUFCStats({ forceEventName: request.forceEventName, includeZeroResults: true, recentOnly: request.allEvents !== true })
            .then(async (result) => {
            if (result.settled > 0) {
                const bf = await PropArchiveService.backfillUnresolvedFromKnownOutcomes({ minHoursBetweenRuns: 0 });
                result.settled += bf.changed;
            }
            // Refresh analyzer tabs when anything changed — settled results OR purged ghosts.
            if (result.settled > 0 || (result.purged ?? 0) > 0) {
                notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: result.settled });
            }
            void updatePendingBadge();
            void roundSpreadScorecards().catch(() => { });
            void pushFightNight(); // 579: a hand settle reaches the phone's tracker too
            sendResponse({ ok: true, ...result });
        })
            .catch(e => {
            // 1114: keep the cause where the phone snapshot can show it.
            const error = String(e?.message || e);
            void chrome.storage.local.set({ settle_last_error_v1: { at: Date.now(), error, stack: String(e?.stack || '').slice(0, 1500) } }).catch(() => { });
            sendResponse({ ok: false, error });
        });
        return true;
    }
    else if (request.type === 'GRADE_LIVE') {
        // 658: ⚡ GRADE NOW in the Fight night window: UFCStats now, not at the next tick.
        void (async () => {
            const restored = await ensureLiveWatch('grade now');
            await liveReadThenGrade(true);
            const a = await chrome.alarms.get(LIVE_SETTLE_ALARM);
            sendResponse({ ok: true, restored, next: a?.scheduledTime ?? null });
        })().catch(e => sendResponse({ ok: false, error: String(e) }));
        return true;
    }
    else if (request.type === 'SCORECARDS_NOW') {
        // 557e: read ufc.com's scorecards for waiting round spread legs right away.
        roundSpreadScorecards(true)
            .then(r => sendResponse({ ok: true, ...r }))
            .catch(e => sendResponse({ ok: false, error: String(e) }));
        return true;
    }
    else if (request.type === 'FORCE_BACKFILL') {
        PropArchiveService.backfillUnresolvedFromKnownOutcomes({ minHoursBetweenRuns: 0 })
            .then(result => {
            if (result.changed > 0)
                notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: result.changed });
            void updatePendingBadge();
            sendResponse({ ok: true, ...result });
        })
            .catch(e => sendResponse({ ok: false, error: String(e) }));
        return true;
    }
    else if (request.type === 'DELETE_ARCHIVE_EVENT') {
        const eventName = String(request.eventName || '').trim();
        if (!eventName) {
            sendResponse({ ok: false, deleted: 0 });
            return false;
        }
        (async () => {
            try {
                const key = 'prop_archive_v1';
                const payload = await new Promise((res) => chrome.storage.local.get([key], r => res(r || {})));
                const rows = Array.isArray(payload[key]) ? payload[key] : [];
                const normTarget = eventName.toLowerCase().replace(/[^a-z0-9]/g, '');
                const kept = rows.filter(r => {
                    const ev = String(r?.event || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                    return ev !== normTarget;
                });
                const deleted = rows.length - kept.length;
                await new Promise((res) => chrome.storage.local.set({ [key]: kept }, () => res()));
                sendResponse({ ok: true, deleted });
            }
            catch (e) {
                sendResponse({ ok: false, deleted: 0, error: String(e) });
            }
        })();
        return true;
    }
    else if (request.type === 'CLEANUP_ORPHAN_CARD_ROWS') {
        // Remove archive rows whose fighter is NOT on the current UFC card.
        // Scoped to the current event only. Saves a backup before deleting.
        // Options:
        //   dryRun=true → return what would be deleted without touching storage
        //   platform='pick6' → restrict to one platform (optional)
        const dryRun = Boolean(request.dryRun);
        const platformFilter = request.platform ? String(request.platform).toLowerCase() : null;
        (async () => {
            try {
                const card = await fetchUpcomingUFCCard(false);
                if (!card || !Array.isArray(card.fighters) || card.fighters.length === 0) {
                    sendResponse({ ok: false, error: 'No upcoming UFC card available' });
                    return;
                }
                const cardNames = new Set();
                for (const bout of card.fighters) {
                    const a = normalizeFighterName(bout.f1);
                    const b = normalizeFighterName(bout.f2);
                    if (a)
                        cardNames.add(a);
                    if (b)
                        cardNames.add(b);
                }
                const normEvent = card.event.toLowerCase().replace(/[^a-z0-9]/g, '');
                const key = 'prop_archive_v1';
                const payload = await new Promise((res) => chrome.storage.local.get([key], r => res(r || {})));
                const rows = Array.isArray(payload[key]) ? payload[key] : [];
                const orphans = [];
                const kept = [];
                for (const r of rows) {
                    const ev = String(r?.event || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                    if (ev !== normEvent) {
                        kept.push(r);
                        continue;
                    }
                    if (platformFilter && String(r?.platform || '').toLowerCase() !== platformFilter) {
                        kept.push(r);
                        continue;
                    }
                    const fname = normalizeFighterName(r?.fighter);
                    if (fname && cardNames.has(fname)) {
                        kept.push(r);
                        continue;
                    }
                    orphans.push(r);
                }
                const orphanNames = Array.from(new Set(orphans.map(o => String(o?.fighter || '')))).sort();
                if (dryRun) {
                    sendResponse({ ok: true, dryRun: true, wouldDelete: orphans.length, fighters: orphanNames, event: card.event });
                    return;
                }
                // Backup before delete (respecting line data is irreplaceable).
                const backupKey = `prop_archive_orphan_backup_${Date.now()}`;
                await new Promise((res) => chrome.storage.local.set({ [backupKey]: orphans }, () => res()));
                await new Promise((res) => chrome.storage.local.set({ [key]: kept }, () => res()));
                sendResponse({ ok: true, deleted: orphans.length, fighters: orphanNames, event: card.event, backupKey });
            }
            catch (e) {
                sendResponse({ ok: false, error: String(e) });
            }
        })();
        return true;
    }
    return false;
});
// Identity key for "is this the same fighter": card membership, the roster gate,
// pairing, mergeFighters' map key, and dedup all run through it.
//
// Diacritics are STRIPPED, matching analyzer.ts normalizeName and background's
// own _baseNorm. Books disagree on accents for ONE fighter — on the 2026-09
// Paris card Betr posted "Morgan Charrière" while pick6/underdog/prizepicks
// posted "Morgan Charriere" — and without the strip mergeFighters keys those as
// TWO entries, so the Betr line never lands on his row and shows up as a ghost
// fighter instead. Every call site wants same-fighter semantics, so the strip is
// uniformly correct here rather than a trade-off, and nothing persists this key,
// so there is no migration: the merged store is rebuilt from the line stores on
// each fetch. See [[project_diacritic_name_split]].
//
// NOT normalized here, deliberately: periods, hyphens and apostrophes. analyzer's
// normalizeName also drops those ("St-Pierre" -> "St Pierre", "O'Malley" ->
// "OMalley"), so the two still diverge on punctuation. No live defect has been
// traced to that divergence, and widening this key is a behaviour change across
// all 19 call sites — leave it until something actually breaks on it.
function normalizeFighterName(name) {
    if (typeof name !== 'string')
        return null;
    // foldLetters first — NFD leaves standalone letters (L-stroke, o-slash,
    // sharp-s, ...) untouched. See [[project_diacritic_name_split]].
    return foldLetters(name).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
}
function sanitizeOpponentName(raw, selfName) {
    if (typeof raw !== 'string')
        return null;
    let val = raw.replace(/^\s*vs\.?\s*/i, '').replace(/\s+/g, ' ').trim();
    val = val.replace(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b.*$/i, '').trim();
    val = val.replace(/\b\d{1,2}:\d{2}\s*(?:am|pm)\b.*$/i, '').trim();
    val = val.replace(/\b(?:edt|est|cdt|cst|mdt|mst|pdt|pst|utc)\b.*$/i, '').trim();
    val = val.replace(/[^A-Za-z'\-\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!val || val.split(' ').length < 2)
        return null;
    if (selfName && val.toLowerCase() === selfName.toLowerCase())
        return null;
    return val;
}
function normalizeFightTimeLineToMinutes(raw) {
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0)
        return null;
    // All sportsbooks post fight-time props already in MINUTES ("Fight Time (Mins)",
    // e.g. 4.5, 14.99, 24.99), so the value is used as-is. Do NOT rescale.
    //
    // The previous ×5 "rounds→minutes" heuristic (value <= 5 && half-integer → value*5)
    // wrongly inflated legit sub-5-minute lines: a fast finisher's real 4.5-min line
    // became 4.5×5 = 22.5 (observed: Terrance McKinney FT UNDER, UFC 329). A minutes
    // value and a rounds value collide exactly in the ≤5 half-integer range, so the
    // value alone can't disambiguate — the prop NAME is the only reliable signal, and
    // rounds-denominated props ("Total Rounds") are no longer funneled into line_ft.
    return value;
}
function normalizeFighterFightTimeLine(fighter) {
    const normalized = normalizeFightTimeLineToMinutes(fighter?.line_ft);
    if (normalized == null || fighter?.line_ft === normalized)
        return fighter;
    return { ...fighter, line_ft: normalized };
}
function parseOddsValue(raw) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
        // 0 means "no payout" — Underdog API returns 0 (or omits) the multiplier
        // for sides that aren't offered. Treat as null so the caller doesn't think
        // the side is available. Real odds are either |american| >= 100 or
        // multipliers > 0 (typically 0.4x–2.5x range).
        if (raw === 0)
            return null;
        return raw;
    }
    if (typeof raw !== 'string')
        return null;
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned)
        return null;
    const m = cleaned.match(/[+-]?\d+(?:\.\d+)?/);
    if (!m)
        return null;
    const value = Number(m[0]);
    if (!Number.isFinite(value) || value === 0)
        return null;
    return value;
}
function readOddsField(obj, keys) {
    if (!obj || typeof obj !== 'object')
        return null;
    for (const key of keys) {
        const value = parseOddsValue(obj[key]);
        if (value != null)
            return value;
    }
    return null;
}
function extractUnderdogSideOdds(line) {
    const overDirect = readOddsField(line, [
        'over_odds',
        'higher_odds',
        'over_payout_multiplier',
        'higher_payout_multiplier',
        'over_multiplier',
        'higher_multiplier',
    ]);
    const underDirect = readOddsField(line, [
        'under_odds',
        'lower_odds',
        'under_payout_multiplier',
        'lower_payout_multiplier',
        'under_multiplier',
        'lower_multiplier',
    ]);
    let overOdds = overDirect;
    let underOdds = underDirect;
    const outcomeBuckets = [
        line?.options,
        line?.choices,
        line?.outcomes,
        line?.selections,
        line?.pick_options,
        line?.selection_options,
        line?.over_under?.options,
        line?.over_under?.outcomes,
    ];
    for (const bucket of outcomeBuckets) {
        if (!Array.isArray(bucket))
            continue;
        for (const entry of bucket) {
            if (!entry || typeof entry !== 'object')
                continue;
            const sideText = String(entry.side
                || entry.choice
                || entry.pick
                || entry.selection
                || entry.outcome
                || entry.name
                || entry.label
                || entry.title
                || '').toLowerCase();
            const value = readOddsField(entry, [
                'odds',
                'american_odds',
                'payout_multiplier',
                'multiplier',
                'decimal_odds',
                'payout',
                'price',
            ]);
            if (value == null)
                continue;
            if (overOdds == null && /(higher|over)/.test(sideText))
                overOdds = value;
            if (underOdds == null && /(lower|under)/.test(sideText))
                underOdds = value;
        }
    }
    if (overOdds == null || underOdds == null) {
        for (const [key, raw] of Object.entries(line || {})) {
            if (typeof raw === 'object')
                continue;
            const value = parseOddsValue(raw);
            if (value == null)
                continue;
            const lowerKey = key.toLowerCase();
            const looksLikeOdds = /(odds|multiplier|price|payout)/.test(lowerKey);
            if (!looksLikeOdds)
                continue;
            if (overOdds == null && /(higher|over)/.test(lowerKey))
                overOdds = value;
            if (underOdds == null && /(lower|under)/.test(lowerKey))
                underOdds = value;
        }
    }
    return { overOdds, underOdds };
}
// ── UFC STATS RESULT SETTLER ──────────────────────────────────────────────
// Fetches actual fight results from ufcstats.com and settles archived prop lines.
const POST_EVENT_SETTLE_ALARM = 'ufc_post_event_settle';
const LIVE_SETTLE_ALARM = 'ufc_live_settle';
// GLOW-UP 556h: the live settle covers the card's whole day. The card's "start"
// is the UFCStats date, which has no time, so it is local midnight; the old 8
// hours ended at 8 AM, before a US card's first fight. It now runs until the
// post-event pass 28 hours in, so fights grade as UFCStats posts them all night.
const LIVE_SETTLE_HOURS = 28;
// GLOW-UP 580a: between the 5-minute live settles, a lighter tick every 2 minutes
// reads only the fight on now (UFCStats' posted rounds) and sends the tracker to
// the phone when it changed. It runs while the live settle does.
// 729: every minute now (one event page and a fight page or two), so a quick
// finish grades about a minute after UFCStats posts it.
const LIVE_PACE_ALARM = 'ufc_live_pace';
const LIVE_PACE_MIN = 1;
/** 729: (re)arms the pace tick, also when an older 2-minute one is still set. */
function armLivePace(delayMin = LIVE_PACE_MIN) {
    chrome.alarms.get(LIVE_PACE_ALARM, (a) => { if (!a || a.periodInMinutes !== LIVE_PACE_MIN)
        chrome.alarms.create(LIVE_PACE_ALARM, { delayInMinutes: delayMin, periodInMinutes: LIVE_PACE_MIN }); });
}
const LINE_REFRESH_ALARM = 'ufc_line_refresh';
function parseCtrlTime(ctrl) {
    const m = ctrl.match(/^(\d+):(\d{2})$/);
    if (!m)
        return 0;
    return parseInt(m[1]) * 60 + parseInt(m[2]);
}
function computeFP(stats) {
    // Delegates to the SAME scorer the analyzer uses. This function reimplemented
    // it and drifted: it never awarded quickWinBonus, so every sub-60-second round-1
    // finish settled 25 points light, and its finish test (`includes('ko')`) and the
    // shared one (`/DEC/i`) disagreed on which methods count.
    let fp = calcFPForPlatform('pick6', stats.sigStrikes, stats.totalStrikes, stats.ctrlSecs, stats.timeSecs, stats.kd, stats.td, stats.rev, null, stats.won, stats.method, stats.round);
    return archiveFP(fp);
}
// PrizePicks-specific FP: only sig strikes, no non-sig/control/reversal,
// submission attempts score 4pts each, lower win bonuses, no quick-finish bonus.
function computeFP_PP(stats) {
    // Same delegation as computeFP — this copy had the identical divergent finish
    // test. PrizePicks has no quick-finish bonus, which calcFPForPlatform already
    // knows, so the platform key is the only difference between the two calls.
    let fp = calcFPForPlatform('prizepicks', stats.sigStrikes, null, null, null, stats.kd, stats.td, null, stats.sub, stats.won, stats.method, stats.round);
    return archiveFP(fp);
}
// GLOW-UP 557: "wins by decision" (a DEC leg from ＋ Add bet): 1 for a decision
// win, 0 for anything else, a draw included. NaN for a winner whose fight page
// method didn't read, so the leg waits rather than grading a decision win as a miss.
function decResult(f) {
    if (!f.won)
        return 0;
    const m = String(f.method || '').trim();
    return !m ? NaN : /DEC/i.test(m) ? 1 : 0;
}
// GLOW-UP 557b: the rows outcome bets grade from (services/outcome-bets.ts).
// WIN 1 won, 0 lost, 0.5 draw or no contest; MTH the method code (no row when
// the method didn't read); RND the round it ended in.
function outcomeRows(f) {
    const win = f.res === 'W' ? 1 : f.res === 'L' ? 0 : f.res === 'D' || f.res === 'N' ? 0.5 : NaN;
    const rnd = f.roundRead ?? f.round;
    return [['WIN', win], ['MTH', methodCode(f.method)], ['RND', rnd > 0 ? rnd : NaN]];
}
// The two existing readers can finish at the same time. Serialize the scorecard
// writes so a final page and a first forecast cannot overwrite one another.
let _estimateScoreWrite = Promise.resolve();
function updateEstimateScore(apply) {
    _estimateScoreWrite = _estimateScoreWrite.then(async () => {
        const raw = await chrome.storage.local.get([FN_ESTIMATE_SCORE_KEY]);
        const store = fnEstimateStore(raw[FN_ESTIMATE_SCORE_KEY]);
        if (apply(store))
            await chrome.storage.local.set({ [FN_ESTIMATE_SCORE_KEY]: store });
    }).catch(e => { console.warn('[Fight Night] estimate scorecard could not save:', e); });
    return _estimateScoreWrite;
}
async function fetchFightDetails(url) {
    try {
        const html = await ufcstatsFetchText(url, { signal: AbortSignal.timeout(12000) });
        if (!html)
            return [];
        // Fighter names: first two fighter-details links on the page
        const nameMatches = [...html.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+?)\s*<\/a>/gi)];
        const names = nameMatches.slice(0, 2).map(m => m[1].trim()).filter(Boolean);
        if (names.length < 2)
            return [];
        // W/L status: first two person-status elements
        const statusMatches = [...html.matchAll(/person-status[^>]*>\s*([WLDN])/gi)];
        const statuses = statusMatches.slice(0, 2).map(m => m[1].toUpperCase());
        // Method and round — UFCStats structure: <i>Label: </i>value</i>
        // e.g. "Round: </i> 3 </i>" — value is plain text after the label's closing tag
        // ── EXCEPT METHOD, WHICH IS TAG-WRAPPED. Verified against live markup: ──
        //   <i class="b-fight-details__label">  Method:  </i>
        //   <i style="font-style: normal"> KO/TKO </i>      <- value in its OWN tag
        // Round and Time really are bare text; Method is not, and never has been. The
        // old pattern demanded [A-Za-z] immediately after the label's </i>, hit the
        // '<' of that wrapper, and returned null on EVERY fight this parser has read.
        // `method` has therefore always been ''.
        //
        // Invisible for finishes, wrong for decisions. With method empty,
        // winBonusForPlatform skips its /DEC/i branch and falls through to the ROUND
        // table — correct for a KO/TKO or SUB, and pays a round-3 FINISH bonus to a
        // fight that actually went to the cards:
        //     FANTASY_SCORING   round3 45 vs decision 30  ->  +15
        //     PRIZEPICKS        round3 30 vs decision 10  ->  +20
        // Measured on Hooker/Parnasse: 34 archive rows wrong, all six decision
        // WINNERS (losers score no bonus either way, finishers get the right one),
        // deltas of exactly 15 and 20, and SEVEN graded picks flipped MISS -> HIT.
        // Donchenko's FP read 96.8 against a true 81.83.
        //
        // `(?:<[^>]*>\s*)*` matches zero tags too, so applying it to all three is
        // strictly safer than leaving Round/Time on the stricter pattern.
        const methodM = html.match(/Method:[^<]*<\/i>\s*(?:<[^>]*>\s*)*([A-Za-z][^<\n]*)/i);
        const roundM = html.match(/Round:[^<]*<\/i>\s*(?:<[^>]*>\s*)*(\d+)/i);
        const timeM = html.match(/Time:[^<]*<\/i>\s*(?:<[^>]*>\s*)*(\d+):(\d+)/i);
        // Fallback is EMPTY, not 'Decision'. A miss here used to mint a decision out
        // of nothing, and the scorer pays a decision (30) where a round-1 finish pays
        // 90 + 25 — so an unreadable method quietly cost 85 points and looked like a
        // real score. Empty leaves the round to decide, which is the honest read: a
        // fight that ended in round 1 or 2 cannot have gone to the cards.
        const method = methodM ? methodM[1].trim() : '';
        const round = roundM ? parseInt(roundM[1]) : 3;
        // 582: the round it ended in only when the page says it. The 3 above stays
        // for the scorers, but as an RND row it graded a round-1 TKO (Kavanagh vs
        // Temirov, UFC 333) as if it reached round 3.
        const roundRead = roundM ? round : NaN;
        // Total fight time in minutes: completed rounds + time in last round
        const lastRoundMins = timeM ? (parseInt(timeM[1]) + parseInt(timeM[2]) / 60) : 5;
        const fightTimeMins = Math.round(((round - 1) * 5 + lastRoundMins) * 100) / 100;
        // PASS 1113: each table found by what it is (services/fight-page.ts). Reading
        // them as <tbody> 0/1/2 broke when UFCStats gave each round its own header
        // <tbody>: every round 1 strike settled as 0 and body/leg read round 1 totals.
        // Each row holds both fighters; each <td> separates their values with <p> tags.
        const rows = fightPageRows(html);
        const tdCells = (row) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1]);
        const cells = tdCells(rows.totals);
        // Per-round Totals, round 1 (same column layout as Totals).
        const r1Cells = tdCells(rows.r1);
        // Sig Strikes: cols [fighter, Sig.Str "X of Y", Sig.Str%, Head, Body, Leg, Distance, Clinch, Ground].
        // Body/Leg landed counts back the platforms' "ss body" / "ss leg" props, which Totals doesn't expose.
        const sigCells = tdCells(rows.sig);
        // UFCStats separates per-fighter values using <p> tags (not <br>).
        // Split on </p> or <br>, strip tags, drop empties, return value at idx.
        const cellVal = (cellHtml, idx) => {
            const parts = cellHtml
                .split(/<\/p>|<br\s*\/?>/i)
                .map(s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim())
                .filter(s => s.length > 0);
            return parts[idx] ?? '';
        };
        // ── GLOW-UP 665 · use a bout only once its page is FINAL ─────────────────
        // On fight night the event page flags a bout as won before its fight page
        // has caught up: for a minute or two the page can show the names (and even
        // the round) with no W/L, no method and an empty or all-zero stats table.
        // Every stat parsed as 0 then, the settle wrote those zeros, and the rule
        // that never overwrites a resolved row froze them: on Moicano vs. Nolan F8
        // (Lebosnoyani vs. Hasanov) both fighters' SS read 0, Lebosnoyani's KO win
        // read 0 (his W wasn't posted yet) and so did his FP. 658 made it likelier
        // by grading as soon as the event page flagged the bout. services/fight-page.ts
        // decides: both results, the method, and real Totals (not all zero attempts).
        const final = fightPageFinal(html);
        if (final) {
            const at = Date.now();
            await updateEstimateScore(s => settleEstimateFight(s, url, html, at));
        }
        const result = [];
        // cols: [fighter-link, KD, Sig.Str "X of Y", Sig.Str%, Total "X of Y", TD "X of Y", TD%, Sub, Rev, Ctrl]
        for (let i = 0; i < 2; i++) {
            if (!names[i])
                continue;
            const kd = parseInt(cellVal(cells[1] ?? '', i)) || 0;
            const ssM = cellVal(cells[2] ?? '', i).match(/(\d+)\s+of\s+\d+/);
            const ss = ssM ? parseInt(ssM[1]) : 0;
            const ssR1M = cellVal(r1Cells[2] ?? '', i).match(/(\d+)\s+of\s+\d+/);
            // 1113: NaN, not 0, when the round 1 row can't be read: applyResult skips a
            // non-number, so the line waits for a good read instead of settling as 0.
            const ssR1 = ssR1M ? parseInt(ssR1M[1]) : NaN;
            const totM = cellVal(cells[4] ?? '', i).match(/(\d+)\s+of\s+\d+/);
            const totalStr = totM ? parseInt(totM[1]) : 0;
            const tdM = cellVal(cells[5] ?? '', i).match(/(\d+)\s+of\s+\d+/);
            const td = tdM ? parseInt(tdM[1]) : 0;
            const sub = parseInt(cellVal(cells[7] ?? '', i)) || 0;
            const rev = parseInt(cellVal(cells[8] ?? '', i)) || 0;
            const ctrl = parseCtrlTime(cellVal(cells[9] ?? '', i) || '0:00');
            const bodyM = cellVal(sigCells[4] ?? '', i).match(/(\d+)\s+of\s+\d+/);
            const ssBody = bodyM ? parseInt(bodyM[1]) : NaN;
            const legM = cellVal(sigCells[5] ?? '', i).match(/(\d+)\s+of\s+\d+/);
            const ssLeg = legM ? parseInt(legM[1]) : NaN;
            result.push({ name: names[i], won: statuses[i] === 'W', res: statuses[i] || '', ss, ssR1, totalStr, td, kd, rev, sub, ctrlSecs: ctrl, method, round, roundRead, fightTimeMins, ssBody, ssLeg, final });
        }
        return result;
    }
    catch {
        return [];
    }
}
let _settleInProgress = false;
async function fetchAndSettleFromUFCStats(opts) {
    if (_settleInProgress) {
        console.log('[UFC Settle] Already running — skipping concurrent call');
        // 552c: say so, so a caller that needs the grades (Card week) waits and asks again.
        return { settled: 0, skipped: 0, errors: [], busy: true };
    }
    _settleInProgress = true;
    try {
        return await _fetchAndSettleFromUFCStats(opts);
    }
    finally {
        _settleInProgress = false;
    }
}
async function _fetchAndSettleFromUFCStats(opts) {
    let settled = 0, skipped = 0;
    // 665: rows a recent-card re-check changed (see applyResult).
    const fixes = [];
    const walkedCards = [];
    let _purgedGhosts = 0;
    let _shadowFixed = 0;
    const errors = [];
    // Inline normalizers matching PropArchiveService logic
    // Diacritics are STRIPPED here, matching analyzer.ts's normalizeName. Platforms
    // disagree on accents for the same fighter \u2014 on the Paris card Betr posted
    // "Morgan Charri\u00E8re" while pick6/underdog/prizepicks all posted "Morgan
    // Charriere" \u2014 and the archive stores the RAW platform spelling
    // (background.ts's own line archiver writes f.name unmodified). UFCStats parses
    // the plain form, so without this strip _normName("Morgan Charri\u00E8re") never
    // equals _normName("Morgan Charriere") and applyResult skips the accented row:
    // it stays result-less forever and any leg placed on it is ungradeable.
    // Confirmed live 2026-09-03 \u2014 'Far\u00E9s Ziam' and 'Morgan Charri\u00E8re' each sit in
    // the archive in BOTH spellings. Alias entries would fix one name at a time;
    // this fixes the class. Two people differing only by an accent would be a
    // genuine collision, but that is already the bet analyzer.ts makes.
    // NOTE deliberately NOT applied to PropArchiveService.normalizeName: that one
    // feeds recordKey, so stripping there changes row IDENTITY and can merge or
    // split existing rows. That is a migration with a backup, not a one-liner.
    const _baseNorm = (s) => foldLetters(s.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')).normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/\./g, '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    // Alias-aware name normalizer. Archive rows carry platform spellings (e.g.
    // "Yadong Song") while UFCStats parses the canonical form ("Song Yadong");
    // without this bridge those siblings never match and settle leaves orphans.
    // Re-normalize both sides of the shared NAME_ALIASES map so lookups agree
    // regardless of how the map's keys/values are cased in config.
    // 556b: name fixes saved from the analyzer count here too.
    try {
        applyUserNameAliases((await chrome.storage.local.get(USER_NAME_ALIASES_KEY))[USER_NAME_ALIASES_KEY]);
    }
    catch { /* built-in map only */ }
    const _aliasLC = {};
    for (const [k, v] of Object.entries(NAME_ALIASES))
        _aliasLC[_baseNorm(k)] = _baseNorm(v);
    const _normName = (s) => { const base = _baseNorm(s); return _aliasLC[base] || base; };
    const _normEvent = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    // ── Shadow rows: one card, two raw event names ───────────────────────────
    // The archive stores the RAW event string, and the same card can arrive under
    // two of them — UFC 330 sat as both "UFC 330: Makhachev vs. Machado Garry" and
    // "UFC Fight Night: Ian Machado Garry vs Islam Makhachev". _normEvent only
    // lowercases, so those never match and a settle reaches exactly one spelling.
    // The other keeps whatever it was first written with, forever.
    //
    // That is invisible until something reads the archive by a LOOSER key: the
    // analyzer's eventDedupeKey pairs the two headline surnames, so both rows match
    // there and `allRows.find` returns whichever sits earlier — the stale twin can
    // win. On UFC 330 that graded Ribovics' FP against 57.2 while the settled row
    // said 97.17, and Turner's against 43.8 while his said 128.8.
    //
    // Mirrors analyzer.ts eventDedupeKey exactly. Keep them in step.
    const _evDupeKey = (name) => {
        const m = name.match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
        if (!m)
            return name.toLowerCase().trim();
        const a = m[1].trim().split(/\s+/).pop().toLowerCase();
        const b = m[2].trim().split(/\s+/).pop().toLowerCase();
        return [a, b].sort().join('|');
    };
    // Same headline pair AND same calendar day. The date is what keeps a rematch
    // ("Makhachev vs Garry 2") from being treated as the same card as the first
    // fight — the surname pair alone would collide.
    const _dayOf = (d) => {
        const ts = Date.parse(d);
        return Number.isFinite(ts) ? new Date(ts).toISOString().slice(0, 10) : '';
    };
    const _dupeResKey = (fighter, event, propType, date) => `${_normName(String(fighter || ''))}|${_evDupeKey(String(event || ''))}|${_normProp(String(propType || ''))}|${_dayOf(String(date || ''))}`;
    const _normProp = (v) => {
        if (/^ss[\s_]*body$/i.test(v))
            return 'ss_body';
        if (/^ss[\s_]*leg$/i.test(v))
            return 'ss_leg';
        if (/^ss$/i.test(v))
            return 'ss';
        if (/^td$/i.test(v))
            return 'td';
        if (/^fantasy$/i.test(v) || /^fp$/i.test(v))
            return 'fantasy';
        if (/^control$/i.test(v))
            return 'control';
        if (/^ft$/i.test(v) || /^fight\s*time$/i.test(v) || /^fighttime$/i.test(v))
            return 'fighttime';
        return v.toLowerCase();
    };
    try {
        // Load archive once. All modifications happen in-memory; write once at the end.
        const raw = await new Promise((res) => chrome.storage.local.get(['prop_archive_v1'], res));
        const archive = Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
        const unresolved = archive.filter(r => {
            if (!Number.isFinite(Number(r.line)) || Number(r.line) <= 0)
                return false;
            if (!Number.isFinite(Number(r.result)))
                return true; // truly unresolved
            if (opts?.includeZeroResults && Number(r.result) === 0)
                return true; // likely bad parse
            return false;
        });
        if (unresolved.length > 0 && unresolved.length <= 100) {
            const sample = unresolved.slice(0, 20);
            console.log('[UFC Settle] Unresolved sample:', sample.map(r => `${r.fighter}|${r.event}|${r.propType}|line=${r.line}`).join('\n  '));
        }
        // A FORCED event is a repair request, so it must survive an empty unresolved set.
        // Everything below is driven off the unresolved set, and that set requires a
        // line-bearing row — so a fully-settled card could never be reprocessed, which made
        // the result-only row fix unreachable for any past event. Forcing the name is the
        // deliberate, opt-in way to re-walk one card and fill stats whose line was pulled
        // before it was ever archived.
        // ── GLOW-UP 665 · a recent card is re-checked even when fully graded ──────
        // Rows written from a half-posted fight page before 665 (every stat 0) never
        // came back to the settle: it only walks cards with unresolved rows, and it
        // never overwrote a resolved stat. A recent card (RECENT_MS) is now walked
        // even with nothing unresolved (at most every 30 minutes), and on it every row
        // takes the final page's value; each change is logged in SETTLE_FIXES_KEY.
        // 60 hours from the card's date (midnight UTC): through the Sunday evening after a Saturday card.
        const RECHECK_MS = 30 * 60000, RECENT_MS = 60 * 3600000;
        const recheckRaw = (await chrome.storage.local.get(SETTLE_RECHECK_KEY))[SETTLE_RECHECK_KEY];
        const recheck = {};
        for (const [k, v] of Object.entries(recheckRaw || {}))
            if (Date.now() - v < RECENT_MS)
                recheck[k] = v;
        const evNewest = new Map();
        for (const r of archive) {
            const ev = String(r.event || ''), t = Date.parse(String(r.date || ''));
            if (ev && Number.isFinite(t) && t > (evNewest.get(ev) ?? -Infinity))
                evNewest.set(ev, t);
        }
        const recentEvents = new Set([...evNewest].filter(([, t]) => Date.now() - t < RECENT_MS && t < Date.now() + 12 * 3600000).map(([ev]) => ev));
        const recheckEvents = [...recentEvents].filter(ev => !unresolved.some(r => r.event === ev) && Date.now() - (recheck[ev] || 0) >= RECHECK_MS);
        for (const ev of recheckEvents)
            recheck[ev] = Date.now();
        await chrome.storage.local.set({ [SETTLE_RECHECK_KEY]: recheck });
        const recentNorm = new Set([...recentEvents].map(_normEvent));
        if (!unresolved.length && !opts?.forceEventName && !recheckEvents.length) {
            console.log('[UFC Settle] No unresolved records — archive is up to date');
            return { settled: 0, skipped: 0, errors: [] };
        }
        // Record every (fighter|event|prop)→result we resolve this run. Used at write time to
        // re-apply onto a FRESH archive read, so a concurrent storage write (e.g. startup
        // line-archiving) can't clobber the settle — and the settle can't clobber it either.
        const titles = cardTitleLookup((await chrome.storage.local.get(CARD_TITLE_HISTORY_KEY))[CARD_TITLE_HISTORY_KEY]);
        const revisedRow = (r) => titles(r.event, Date.parse(r.date));
        const _resKey = (r) => `${_normName(String(r.fighter || ''))}|${_normEvent(String(r.event || ''))}|${_normProp(String(r.propType || ''))}${revisedRow(r) ? `|${_normName(r.opponent || '')}` : ''}`;
        const resolvedKeys = new Map();
        // Results from THIS run, keyed loosely enough to reach a twin row filed under
        // the other event name for the same card on the same day.
        const resolvedDupe = new Map();
        // For each event we successfully matched + parsed on UFCStats, record the roster of fighter
        // surnames that actually fought. Any unresolved row under a graded event whose fighter is NOT
        // in that roster is a foreign ghost (e.g. UFC 329 Max/Conor lines archived under a finished
        // card) that can never settle — purge it in the final write so it stops re-haunting the count.
        const eventRosterSurnames = new Map(); // normEvent -> name tokens present on the card
        // ── GLOW-UP 536 · the ghost purge deleted a whole live card ─────────────
        // The roster used to be built from the fights this run PARSED. During the live
        // window UFCStats only links the bouts that have finished, so the 5-minute live
        // settle on UFC 332 saw two or three fights, called every other fighter on the
        // card a "foreign ghost" and deleted their unresolved line rows. With nothing
        // left unresolved the later passes reported "archive is up to date", the card
        // never graded and the post-card digest stayed on the week before. A single
        // fight page that timed out did the same thing to that bout's two fighters.
        //
        // Two rules now: the roster comes from the EVENT PAGE's full bout list (every
        // fighter booked on the card, fought yet or not), and nothing is purged unless
        // every bout on that list parsed. Names are compared by every alias-folded
        // token, because "Cong Wang" (DK, PrizePicks) and UFCStats' "Wang Cong" share
        // no last word and her rows were ghosts by the old test even on a full card.
        const _nameTokens = (s) => {
            const out = new Set();
            for (const v of [_baseNorm(String(s || '')), _normName(String(s || ''))]) {
                for (const t of v.split(' '))
                    if (t.length >= 3)
                        out.add(t);
            }
            return [...out];
        };
        const _rosterTokens = (names) => {
            const out = new Set();
            for (const n of names)
                for (const t of _nameTokens(n))
                    out.add(t);
            return out;
        };
        // Every fighter booked on an event page, in bout pairs. Same row parse the
        // upcoming-card reader uses.
        const _eventPageBouts = (html) => {
            const bouts = [];
            for (const rowM of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
                const row = rowM[1];
                if (row.includes('<th'))
                    continue;
                const links = [...row.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+?)\s*<\/a>/gi)].map(m => m[1].trim());
                if (links.length >= 2 && links[0] && links[1] && links[0] !== '--' && links[1] !== '--')
                    bouts.push([links[0], links[1]]);
            }
            return bouts;
        };
        // GLOW-UP 2026-09-13 — SETTLE CANONICALISES A MIS-DERIVED CARD NAME.
        // The scraper archived Noche's props under a PRELIM's headline ("UFC Fight
        // Night: Brandon Moreno vs Joseph Morales") while the placed ledger and
        // UFCStats both call it "Noche UFC: Silva vs. Delgado". Settle already
        // matches the two by roster, so it is the one place that KNOWS they are the
        // same card — and it was writing results back under the wrong name, leaving
        // the ledger unable to grade. This maps normalised-scrape-name -> canonical
        // UFCStats name; the fallback fills it, applyResult writes under the canonical
        // name, and the write loop renames the persisted rows. Every settle re-heals
        // it, so the startup re-archive churn that reverts a one-off manual rename
        // cannot win.
        const eventCanonical = new Map(); // normScrapeName -> canonical event name
        // Bulk apply: set result on matching archive records in-memory (no per-call read-modify-write).
        // Returns number of records updated.
        /**
         * Record a computed result that had NO archive row to land in.
         *
         * applyResult only ever UPDATES rows, so a stat is only ever gradeable if a
         * line-bearing row survived to settle time. When a book takes a line down between
         * the user placing it and the card running, that row was never written — and the
         * settle path silently discards a result it had already computed.
         *
         * Live case: Xiong Jingnan's Underdog R1 SS 25.5 (placed, then pulled by UD before
         * any archive pass). She finished round one with 16 significant strikes, so the leg
         * was a clear hit, but it sat PENDING forever in both the Placed and Parlay ledgers
         * while every other R1 SS leg on the card graded normally. A silent hole in the CLV
         * record, not just a cosmetic badge.
         *
         * The row carries no line and no platform, which is deliberate:
         *  · resolveVsArchive keys on fighter+event+propType and ignores platform, so the
         *    ledger finds it. This is the same shape as the UFCStats CTRL backfill rows.
         *  · every line-based analytic requires a finite `line` (computeMarketFpShift, the
         *    FP-bias measurements, CLV), so a line-less row cannot pollute them.
         */
        // Rows CREATED this run. The write below re-reads a fresh archive and re-applies
        // resolvedKeys onto it — a race guard that only ever UPDATES existing rows. Newly
        // pushed rows live solely in the stale in-memory copy and would be silently dropped
        // (observed: ~150 result-only rows created, "Wrote 39882 records", total unchanged).
        const createdRows = [];
        // ── GLOW-UP 442 · the settle path stops writing a DISPLAY date ───────────
        // `date` arrives straight off the UFCStats events-list regex above, which
        // captures the page's human spelling — "August 29, 2026". It was then
        // written into the archive verbatim. MEASURED on a live store: 1,155 of
        // 45,257 rows (2.6%) carry one, and they are recent cards, not old backfill
        // (September 19 is UFC 331).
        //
        // Date.parse copes, so nothing that reads a TIMESTAMP ever noticed. What
        // breaks is every STRING key built from it: `String(r.date).slice(0, 10)`
        // yields "August 29," — that is the per-fight key in perFightHitRates and
        // the `platform|propType|fighter|date` key in dedupeBiasRows, which is
        // deliberately date-based precisely so a duplicate event SPELLING cannot
        // defeat it. Two rows for one fight, one ISO and one display, are two
        // fights to both of them.
        //
        // Fixed at the write site so no future row is malformed. The 1,155 already
        // stored are a separate, backup-first repair — a write path fix does not
        // reach them.
        const _isoDate = (raw) => {
            const ts = Date.parse(String(raw || ''));
            return Number.isFinite(ts) ? new Date(ts).toISOString() : String(raw || '');
        };
        function ensureResultRow(name, opponent, event, propType, result, rawDate) {
            const date = _isoDate(rawDate);
            if (!Number.isFinite(result))
                return 0;
            const nEvent = _normEvent(event);
            const nProp = _normProp(propType);
            const nName = _normName(name);
            if (!nName)
                return 0;
            // Guard against duplicating on every re-settle.
            for (const row of archive) {
                if (_normName(String(row.fighter || "")) !== nName)
                    continue;
                if (_normEvent(String(row.event || "")) !== nEvent)
                    continue;
                if (_normProp(String(row.propType || "")) !== nProp)
                    continue;
                if (revisedRow(row) && (!_normName(opponent) || _normName(row.opponent || '') !== _normName(opponent)))
                    continue;
                return 0;
            }
            const row = {
                fighter: name,
                opponent,
                event,
                date,
                propType: propType,
                result,
            };
            archive.push(row);
            resolvedKeys.set(_resKey(row), result);
            createdRows.push(row);
            return 1;
        }
        function applyResult(names, event, propType, result, refresh = false, opponent = '') {
            if (!Number.isFinite(result))
                return 0;
            const nEvent = _normEvent(event);
            const nProp = _normProp(propType);
            const nNames = new Set(names.map(_normName).filter(Boolean));
            const revision = titles(event, evNewest.get(event) ?? NaN);
            let count = 0;
            for (const row of archive) {
                if (!nNames.has(_normName(String(row.fighter || ''))))
                    continue;
                const rowRevision = revisedRow(row);
                if (_normEvent(String(row.event || '')) !== nEvent && (!revision || rowRevision !== revision))
                    continue;
                if (_normProp(String(row.propType || '')) !== nProp)
                    continue;
                if (rowRevision && (!_normName(opponent) || _normName(row.opponent || '') !== _normName(opponent)))
                    continue;
                // 582: how the fight ended (WIN, MTH, RND) always takes the newest read,
                // so a row written from a half-posted fight page is put right on the
                // next settle instead of standing.
                const outcome = nProp === _normProp('WIN') || nProp === _normProp('MTH') || nProp === _normProp('RND');
                const stored = Number(row.result);
                // 665: on a recent card (RECENT_MS) every row follows the final page.
                if (Number.isFinite(stored) && !opts?.includeZeroResults && !(outcome && stored !== result) && !(refresh && Math.abs(stored - result) > 1e-6))
                    continue; // already resolved
                if (Number.isFinite(stored) && Math.abs(stored - result) > 1e-6 && !outcome && !fixes.some(x => x.fighter === String(row.fighter) && x.prop === propType)) {
                    fixes.push({ fighter: String(row.fighter || ''), prop: propType, from: stored, to: result });
                }
                row.result = result;
                resolvedKeys.set(_resKey(row), result);
                if (!rowRevision)
                    resolvedDupe.set(_dupeResKey(String(row.fighter || ''), String(row.event || ''), nProp, String(row.date || '')), result);
                count++;
            }
            return count;
        }
        let eventNames = [...new Set([...unresolved.map(r => r.event), ...recheckEvents])];
        // Same reason: with nothing unresolved there are no event names to walk, so pull the
        // forced card out of the archive itself.
        if (opts?.forceEventName) {
            const want = opts.forceEventName.toLowerCase();
            for (const ev of new Set(archive.map(r => String(r.event || '')))) {
                if (ev && ev.toLowerCase().includes(want) && !eventNames.includes(ev))
                    eventNames.push(ev);
            }
        }
        console.log(`[UFC Settle] ${unresolved.length} unresolved records across ${eventNames.length} event(s): ${eventNames.join(' | ')}`);
        // recentOnly: by default only settle the most-recent card. Past events are already in the
        // archive — re-walking a dozen of them on every SETTLE NOW re-fetches their UFCStats pages
        // for nothing. Keep every event whose newest unresolved record is within 3 days of the
        // newest overall (groups a card with its dual-name twin, e.g. "Freedom 250" + "Topuria vs
        // Gaethje", which share a date). forceEventName always overrides this.
        if (opts?.recentOnly && !opts?.forceEventName && eventNames.length > 1) {
            const nowTs = Date.now();
            const futureGrace = 12 * 60 * 60 * 1000; // event-day timing slack
            const newestOf = (ev) => {
                const ds = unresolved.filter(r => r.event === ev).map(r => Date.parse(String(r.date))).filter(Number.isFinite);
                return ds.length ? Math.max(...ds) : 0;
            };
            const perEvent = new Map(eventNames.map(ev => [ev, newestOf(ev)]));
            // Anchor on the most recent event that has ALREADY HAPPENED. Future cards (e.g. this week's
            // not-yet-fought Kape vs. Horiguchi, whose pending lines now carry the newest date) can't be
            // settled on UFCStats and must not become the anchor — otherwise the real graded card with
            // its ghosts gets skipped. Drop future events from the settle scope entirely.
            const pastEntries = [...perEvent.entries()].filter(([, ts]) => ts > 0 && ts <= nowTs + futureGrace);
            if (pastEntries.length) {
                const globalNewest = Math.max(...pastEntries.map(([, ts]) => ts));
                const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
                const kept = eventNames.filter(ev => {
                    const ts = perEvent.get(ev) ?? 0;
                    return ts > 0 && ts <= nowTs + futureGrace && globalNewest - ts <= WINDOW_MS;
                });
                if (kept.length && kept.length < eventNames.length) {
                    console.log(`[UFC Settle] recentOnly: limiting to ${kept.length} of ${eventNames.length} event(s): ${kept.join(' | ')}`);
                    eventNames = kept;
                }
            }
        }
        // Fetch completed events list from UFCStats
        const listHtml = await ufcstatsFetchText('http://www.ufcstats.com/statistics/events/completed?page=all', {
            signal: AbortSignal.timeout(15000),
        });
        if (!listHtml)
            throw new Error('UFCStats list fetch failed (challenge or network)');
        const completedEvents = [];
        for (const rowM of [...listHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]) {
            const row = rowM[1];
            if (row.includes('<th'))
                continue;
            const linkM = row.match(/href="(http[^"]*event-details\/[a-f0-9]+)"/i);
            const nameM = row.match(/event-details\/[a-f0-9]+[^>]*>\s*([^<]+?)\s*<\/a>/i);
            const dateM = row.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d+,\s+\d{4}/i);
            if (linkM && nameM)
                completedEvents.push({ name: nameM[1].trim(), url: linkM[1], date: dateM ? dateM[0] : '' });
        }
        console.log(`[UFC Settle] Found ${completedEvents.length} completed UFC events on UFCStats`);
        const normalizeEv = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
        // Extract last names from "UFC Fight Night: A vs B" → Set{lastA, lastB}
        function eventSurnames(name) {
            const m = name.match(/:\s*(.+?)\s+vs\.?\s+(.+)/i);
            if (!m)
                return new Set();
            const a = m[1].trim().split(/\s+/).pop().toLowerCase();
            const b = m[2].trim().split(/\s+/).pop().toLowerCase();
            return new Set([a, b]);
        }
        const matchedEventCache = [];
        const unmatchedEvents = [];
        for (const archiveEvent of eventNames) {
            if (opts?.forceEventName && !archiveEvent.toLowerCase().includes(opts.forceEventName.toLowerCase()))
                continue;
            const revision = titles(archiveEvent, evNewest.get(archiveEvent) ?? NaN);
            if (revision && cardWeekKey(archiveEvent) !== cardWeekKey(revision.title) &&
                eventNames.some(ev => cardWeekKey(ev) === cardWeekKey(revision.title) && titles(ev, evNewest.get(ev) ?? NaN) === revision))
                continue;
            // Match archive event name to completed event — try exact, then surname-set match
            const norm = normalizeEv(archiveEvent);
            const archiveSurnames = eventSurnames(archiveEvent);
            const match = completedEvents.find(ev => {
                if (revision)
                    return matchesCardIdentity(revision, ev.url, ev.date)
                        && (!!revision.eventId || titles(ev.name, Date.parse(revision.day)) === revision);
                const n = normalizeEv(ev.name);
                if (n === norm)
                    return true;
                // Partial tail match (handles minor spelling differences)
                const tail = norm.slice(-24);
                if (tail.length >= 10 && (n.includes(tail) || tail.includes(n.slice(-24))))
                    return true;
                // Surname-set match: order-independent (e.g. "Murphy vs Evloev" ↔ "Evloev vs Murphy")
                if (archiveSurnames.size >= 2) {
                    const evSurnames = eventSurnames(ev.name);
                    if (evSurnames.size >= 2 && [...archiveSurnames].every(s => evSurnames.has(s)))
                        return true;
                }
                return false;
            });
            if (!match) {
                console.log(`[UFC Settle] No completed UFCStats event matched: "${archiveEvent}" — will retry via fighter lookup`);
                if (!revision)
                    unmatchedEvents.push(archiveEvent); // No fighter-only fallback after a lineup change.
                continue;
            }
            console.log(`[UFC Settle] Matched "${archiveEvent}" → "${match.name}"`);
            // Fetch event page to get individual fight URLs
            const evHtml = await ufcstatsFetchText(match.url, { signal: AbortSignal.timeout(12000) });
            if (!evHtml) {
                errors.push(`Event page error: ${match.name}`);
                continue;
            }
            const fightUrls = [...new Set([...evHtml.matchAll(/href="(http[^"]*fight-details\/[a-f0-9]+)"/gi)].map(m => m[1]))];
            console.log(`[UFC Settle] ${fightUrls.length} fights found for ${match.name}`);
            // Build a name alias map: last name → full UFCStats name, for fuzzy matching abbreviated archive names
            const allFightResults = [];
            // Opponent pairing: fetchFightDetails returns the two fighters of ONE bout, so the
            // pairing is only knowable here — allFightResults is flat by the time we settle.
            const oppByName = new Map();
            let fullBouts = 0;
            for (const fightUrl of fightUrls) {
                const fightResults = await fetchFightDetails(fightUrl);
                // 665: a bout whose page is still posting waits for the next settle (2-5 minutes).
                if (fightResults.length === 2 && !fightResults[0].final) {
                    console.log(`[UFC Settle] ${fightResults[0].name} vs ${fightResults[1].name}: fight page not final yet (result or stats still posting), waiting`);
                    await new Promise(r => setTimeout(r, 250));
                    continue;
                }
                if (fightResults.length === 2) {
                    fullBouts++;
                    oppByName.set(fightResults[0].name, fightResults[1].name);
                    oppByName.set(fightResults[1].name, fightResults[0].name);
                }
                allFightResults.push(...fightResults);
                await new Promise(r => setTimeout(r, 250));
            }
            // Booked bouts vs. bouts graded. Short means the card is still running
            // (or a fight page failed): settle what's there, purge nothing.
            const bookedBouts = _eventPageBouts(evHtml);
            const cardComplete = bookedBouts.length > 0 && fullBouts >= bookedBouts.length;
            if (cardComplete && fullBouts === bookedBouts.length && fightUrls.length === fullBouts) {
                const scored = [...oppByName].filter(([f, o]) => f.localeCompare(o) < 0).map(([f1, f2]) => ({ f1, f2 }));
                await StorageService.confirmCardBouts({
                    event: match.name, date: match.date, url: match.url, fighters: bookedBouts.map(([f1, f2]) => ({ f1, f2 })),
                }, scored).catch(() => { }); // Results can still settle if the bout history write fails.
            }
            const bookedRoster = _rosterTokens(bookedBouts.flat());
            console.log(`[UFC Settle] Parsed ${allFightResults.length} fighter results from ${fightUrls.length} fights (${fullBouts}/${bookedBouts.length} booked bouts graded${cardComplete ? '' : ' — card not complete, ghost purge off'})`);
            matchedEventCache.push({ date: match.date, name: match.name, results: allFightResults, complete: cardComplete, roster: bookedRoster });
            walkedCards.push({ events: new Set([_normEvent(archiveEvent)]), card: match.name, complete: cardComplete, results: allFightResults });
            // Record this event's booked roster so foreign unresolved rows can be purged,
            // but only once every booked bout has a result.
            if (cardComplete && bookedRoster.size)
                eventRosterSurnames.set(_normEvent(archiveEvent), bookedRoster);
            // Map last-name → full name so "M Aswell" can match "Michael Aswell Jr"
            const lastNameMap = new Map();
            for (const f of allFightResults) {
                if (!f.name)
                    continue;
                const last = f.name.trim().split(/\s+/).pop().toLowerCase();
                lastNameMap.set(last, f.name);
            }
            // Map archive-side last-name → archive fighter names for this event. Catches the case where
            // archive holds the long form ("Cameron Rowston", "Wesley Schultz") but UFCStats uses the
            // short form ("Cam Rowston", "Wes Schultz"). The analyzer canonicalizes live via fuzzy merge,
            // but archive rows written before that canonicalization keep the original platform spelling.
            const archiveLastNameMap = new Map();
            for (const r of unresolved) {
                if (r.event !== archiveEvent)
                    continue;
                const an = String(r.fighter || '').trim();
                if (!an)
                    continue;
                const last = an.split(/\s+/).pop().toLowerCase();
                if (!last)
                    continue;
                let bucket = archiveLastNameMap.get(last);
                if (!bucket) {
                    bucket = new Set();
                    archiveLastNameMap.set(last, bucket);
                }
                bucket.add(an);
            }
            for (const f of allFightResults) {
                if (!f.name)
                    continue;
                const fp = computeFP({ sigStrikes: f.ss, totalStrikes: f.totalStr, td: f.td, kd: f.kd, rev: f.rev, ctrlSecs: f.ctrlSecs, timeSecs: Math.round(f.fightTimeMins * 60), won: f.won, method: f.method, round: f.round });
                const fpPP = computeFP_PP({ sigStrikes: f.ss, td: f.td, kd: f.kd, sub: f.sub, won: f.won, method: f.method, round: f.round });
                // Try exact name first, then abbreviated first-initial match (e.g. "M Aswell" → "Michael Aswell Jr")
                const namesToTry = new Set([f.name]);
                const parts = f.name.trim().split(/\s+/);
                if (parts.length >= 2) {
                    // "Michael Aswell Jr" → also try matching archive records whose last name matches
                    namesToTry.add(`${parts[0][0]} ${parts.slice(1).join(' ')}`); // "M Aswell Jr"
                    namesToTry.add(`${parts[0][0]} ${parts[parts.length - 1]}`); // "M Aswell"
                }
                if (parts.length >= 3) {
                    // "Lance Gibson Jr." → archive may store as "Lance Jr" (first + suffix, no middle)
                    namesToTry.add(`${parts[0]} ${parts[parts.length - 1]}`); // "Lance Jr."
                }
                // Reverse direction: archive may hold a longer first-name variant than UFCStats.
                // Pull every unresolved-archive name on this card whose last name matches.
                // 674: never across a shared surname. Santos vs. Santos (10-31) pulled both
                // archive Santoses into each corner, so Yana's rows took Luana's numbers.
                const lastForArchive = parts[parts.length - 1]?.toLowerCase();
                if (lastForArchive) {
                    const archiveNames = archiveLastNameMap.get(lastForArchive);
                    if (archiveNames)
                        for (const an of archiveNames) {
                            if (surnameArchiveNameFits(an, f.name, allFightResults.map(x => x.name || ''), _normName))
                                namesToTry.add(an);
                        }
                }
                const nameVariants = [f.name, ...Array.from(namesToTry)];
                // Pick6 'ctrl' lines are in minutes; UFCStats provides ctrlSecs.
                const ctrlMins = Math.round((f.ctrlSecs / 60) * 100) / 100;
                // Method of victory (MODEL v48): 1 when the fighter WON by that method, else 0,
                // so an OVER 0.5 grades exactly like any other count prop.
                const koRes = f.won && /KO|TKO/i.test(String(f.method || '')) ? 1 : 0;
                const subRes = f.won && /SUB/i.test(String(f.method || '')) ? 1 : 0;
                const STATS = [
                    ['SS', f.ss], ['SS_R1', f.ssR1], ['ss_body', f.ssBody], ['ss_leg', f.ssLeg],
                    ['TD', f.td], ['KD', f.kd], ['Fantasy', fp], ['Fantasy_PP', fpPP],
                    ['FightTime', f.fightTimeMins], ['ctrl', ctrlMins],
                    ['KO', koRes], ['SUB', subRes], ['DEC', decResult(f)],
                    ...outcomeRows(f),
                ];
                let n = 0;
                let created = 0;
                for (const [prop, value] of STATS) {
                    const filled = applyResult(nameVariants, archiveEvent, prop, value, recentEvents.has(archiveEvent), oppByName.get(f.name));
                    n += filled;
                    // Nothing to update means no line for this stat was ever archived. Keep the
                    // computed result anyway so a placed leg on a since-pulled line can still grade.
                    if (filled === 0 || revision)
                        created += ensureResultRow(f.name, oppByName.get(f.name) || "", revision?.title ?? archiveEvent, prop, value, match.date);
                }
                if (n > 0 || created > 0) {
                    console.log(`[UFC Settle] ${f.name}: SS=${f.ss} SS_R1=${f.ssR1} TD=${f.td} FP=${fp.toFixed(1)} FP_PP=${fpPP.toFixed(1)} FT=${f.fightTimeMins.toFixed(2)}min CTRL=${ctrlMins}min (${f.won ? 'W' : 'L'} R${f.round})${created ? ` [+${created} result-only]` : ''}`);
                    settled++;
                }
            }
        }
        // Fallback: for unmatched events (e.g. stored as "Fight Night: A vs B" sub-fight),
        // find the closest-dated completed UFCStats event and settle the two fighters from it.
        if (unmatchedEvents.length > 0) {
            const fetchedEventCache = new Map();
            // Pre-populate from this run's matched events (may be empty if main card already settled)
            for (const cached of matchedEventCache) {
                const key = cached.results.map(r => r.name).sort().join('|');
                fetchedEventCache.set(key, cached);
            }
            for (const archiveEvent of unmatchedEvents) {
                const surnames = eventSurnames(archiveEvent);
                if (surnames.size < 2) {
                    errors.push(`No match: ${archiveEvent}`);
                    skipped++;
                    continue;
                }
                // First try already-fetched event caches
                let matchedEntry = null;
                for (const entry of fetchedEventCache.values()) {
                    const lastNames = new Set(entry.results.map(r => r.name?.trim().split(/\s+/).pop()?.toLowerCase()).filter(Boolean));
                    if ([...surnames].every(s => lastNames.has(s))) {
                        matchedEntry = entry;
                        break;
                    }
                }
                // If not found, find the closest-dated completed event by the archive record dates
                if (!matchedEntry) {
                    const recordDates = unresolved
                        .filter(r => r.event === archiveEvent && Number.isFinite(Date.parse(r.date)))
                        .map(r => Date.parse(r.date));
                    const recordDate = recordDates.length ? Math.max(...recordDates) : Date.now();
                    // Sort completed events by proximity to the archive record date and try each
                    const candidates = [...completedEvents]
                        .map(ev => ({ ev, diff: Math.abs(new Date(ev.date).getTime() - recordDate) }))
                        .sort((a, b) => a.diff - b.diff)
                        .slice(0, 5); // try up to 5 nearest events
                    for (const { ev } of candidates) {
                        if (matchedEntry)
                            break;
                        const cacheKey = ev.url;
                        let entry = fetchedEventCache.get(cacheKey);
                        if (!entry) {
                            try {
                                const evHtml = await ufcstatsFetchText(ev.url, { signal: AbortSignal.timeout(12000) });
                                if (!evHtml)
                                    continue;
                                const fightUrls = [...new Set([...evHtml.matchAll(/href="(http[^"]*fight-details\/[a-f0-9]+)"/gi)].map(m => m[1]))];
                                const results = [];
                                let fullBouts = 0;
                                for (const fightUrl of fightUrls) {
                                    const fr = (await fetchFightDetails(fightUrl)).filter(x => x.final); // 665
                                    if (fr.length === 2)
                                        fullBouts++;
                                    results.push(...fr);
                                    await new Promise(r => setTimeout(r, 250));
                                }
                                const booked = _eventPageBouts(evHtml);
                                entry = { date: ev.date, name: ev.name, results,
                                    complete: booked.length > 0 && fullBouts >= booked.length, roster: _rosterTokens(booked.flat()) };
                                fetchedEventCache.set(cacheKey, entry);
                                console.log(`[UFC Settle] Fallback fetched event "${ev.name}" (${results.length} fighters)`);
                            }
                            catch {
                                continue;
                            }
                        }
                        const lastNames = new Set(entry.results.map(r => r.name?.trim().split(/\s+/).pop()?.toLowerCase()).filter(Boolean));
                        if ([...surnames].every(s => lastNames.has(s)))
                            matchedEntry = entry;
                    }
                }
                if (!matchedEntry) {
                    console.log(`[UFC Settle] No completed UFCStats event matched: "${archiveEvent}"`);
                    errors.push(`No match: ${archiveEvent}`);
                    skipped++;
                    continue;
                }
                console.log(`[UFC Settle] Fallback matched "${archiveEvent}" via fighter surname lookup`);
                // Canonicalise: settle has authoritatively matched this scrape name to a real
                // UFCStats event. Record the mapping, rename the in-memory archive rows now so
                // applyResult writes under the canonical name (and its resolvedKeys are keyed
                // there), and the write loop will rename the persisted rows to match.
                const canonicalEvent = (matchedEntry.name && matchedEntry.name.trim()) ? matchedEntry.name.trim() : archiveEvent;
                const settleEvent = canonicalEvent;
                const doCanon = _normEvent(canonicalEvent) !== _normEvent(archiveEvent);
                if (doCanon) {
                    eventCanonical.set(_normEvent(archiveEvent), canonicalEvent);
                    console.log(`[UFC Settle] Canonicalising "${archiveEvent}" -> "${canonicalEvent}"`);
                }
                // Build last-name → UFCStats result lookup for the matched card
                const cardLastNameMap = new Map();
                for (const f of matchedEntry.results) {
                    if (!f.name)
                        continue;
                    const last = f.name.trim().split(/\s+/).pop().toLowerCase();
                    cardLastNameMap.set(last, f);
                }
                // Same GLOW-UP 536 rule as the main path: booked roster, complete cards only.
                if (matchedEntry.complete && matchedEntry.roster?.size)
                    eventRosterSurnames.set(_normEvent(settleEvent), matchedEntry.roster);
                walkedCards.push({ events: new Set([_normEvent(archiveEvent), _normEvent(settleEvent)]), card: matchedEntry.name || settleEvent, complete: !!matchedEntry.complete, results: matchedEntry.results });
                // Iterate fighters actually stored in the archive under this sub-event,
                // look them up in the card results by last name, then settle.
                const archiveFighters = [...new Set(unresolved.filter(r => r.event === archiveEvent).map(r => r.fighter))];
                console.log(`[UFC Settle] Fallback: ${archiveFighters.length} fighters stored under "${archiveEvent}"`);
                // Rename AFTER the fighter count (unresolved references these row objects, so
                // renaming first made the count read 0). Now applyResult(settleEvent) matches
                // the renamed rows and keys resolvedKeys under the canonical name.
                if (doCanon) {
                    for (const row of archive) {
                        if (_normEvent(String(row.event || '')) === _normEvent(archiveEvent))
                            row.event = canonicalEvent;
                    }
                }
                const cardNames = matchedEntry.results.map(x => x.name || '');
                for (const archiveName of archiveFighters) {
                    const last = archiveName.trim().split(/\s+/).pop()?.toLowerCase();
                    // 674: two fighters on the card share the surname (Santos vs. Santos): take
                    // the one whose name fits, never just the last one parsed.
                    const sameLast = last ? matchedEntry.results.filter(x => x.name && x.name.trim().split(/\s+/).pop().toLowerCase() === last) : [];
                    const f = sameLast.length > 1
                        ? sameLast.find(x => surnameArchiveNameFits(archiveName, x.name, cardNames, _normName))
                        : (last ? cardLastNameMap.get(last) : undefined);
                    if (!f) {
                        console.log(`[UFC Settle] Fallback: no card result for archive name "${archiveName}" (last="${last}")`);
                        skipped++;
                        continue;
                    }
                    const fp = computeFP({ sigStrikes: f.ss, totalStrikes: f.totalStr, td: f.td, kd: f.kd, rev: f.rev, ctrlSecs: f.ctrlSecs, timeSecs: Math.round(f.fightTimeMins * 60), won: f.won, method: f.method, round: f.round });
                    const fpPP = computeFP_PP({ sigStrikes: f.ss, td: f.td, kd: f.kd, sub: f.sub, won: f.won, method: f.method, round: f.round });
                    const ctrlMins = Math.round((f.ctrlSecs / 60) * 100) / 100;
                    const n = applyResult([archiveName], settleEvent, 'SS', f.ss)
                        + applyResult([archiveName], settleEvent, 'SS_R1', f.ssR1)
                        + applyResult([archiveName], settleEvent, 'ss_body', f.ssBody)
                        + applyResult([archiveName], settleEvent, 'ss_leg', f.ssLeg)
                        + applyResult([archiveName], settleEvent, 'TD', f.td)
                        + applyResult([archiveName], settleEvent, 'KD', f.kd)
                        + applyResult([archiveName], settleEvent, 'Fantasy', fp)
                        + applyResult([archiveName], settleEvent, 'Fantasy_PP', fpPP)
                        + applyResult([archiveName], settleEvent, 'FightTime', f.fightTimeMins)
                        + applyResult([archiveName], settleEvent, 'ctrl', ctrlMins)
                        + applyResult([archiveName], settleEvent, 'KO', f.won && /KO|TKO/i.test(String(f.method || '')) ? 1 : 0)
                        + applyResult([archiveName], settleEvent, 'SUB', f.won && /SUB/i.test(String(f.method || '')) ? 1 : 0)
                        + applyResult([archiveName], settleEvent, 'DEC', decResult(f))
                        + outcomeRows(f).reduce((t, [prop, v]) => t + applyResult([archiveName], settleEvent, prop, v), 0);
                    if (n > 0) {
                        console.log(`[UFC Settle] Fallback settled ${archiveName} (→${f.name}) under "${settleEvent}"`);
                        settled++;
                    }
                }
            }
        }
        // Single write for all modifications. Re-read the archive FRESH immediately before writing
        // and re-apply our resolved results onto it, rather than writing the snapshot we read at the
        // top. During startup, line-restoration archives new rows concurrently; writing the stale
        // snapshot back would clobber those additions (and a concurrent write would clobber our
        // results — which silently dropped a whole settle run on 2026-06-15). Merging by key is safe
        // in both directions.
        if (settled > 0 || eventRosterSurnames.size > 0) {
            // Run the read-modify-write under PropArchiveService's write lock so it can't race with
            // auto-scrape addProps (whose stale snapshot was restoring purged ghosts every cycle).
            let reapplied = 0;
            let keptLen = 0;
            await PropArchiveService.mutate((freshArchive) => {
                const kept = [];
                for (const row of freshArchive) {
                    // Canonicalise the persisted event name first, so the resolvedKeys re-apply
                    // (keyed on the canonical name) matches and the row lands under the real card.
                    if (eventCanonical.size) {
                        const canon = eventCanonical.get(_normEvent(String(row.event || '')));
                        if (canon && String(row.event) !== canon)
                            row.event = canon;
                    }
                    const lineOk = Number.isFinite(Number(row.line)) && Number(row.line) > 0;
                    const hasResult = Number.isFinite(Number(row.result));
                    // Purge foreign ghosts: an unresolved row under an event we just graded, whose fighter
                    // isn't on that event's UFCStats roster, can never settle (e.g. UFC 329 Max/Conor lines
                    // archived under the finished Freedom 250 card). Drop it.
                    if (lineOk && !hasResult && !revisedRow(row)) {
                        const roster = eventRosterSurnames.get(_normEvent(String(row.event || '')));
                        if (roster && roster.size >= 2 && !_nameTokens(String(row.fighter || '')).some(t => roster.has(t))) {
                            _purgedGhosts++;
                            continue; // drop
                        }
                    }
                    // Re-apply this run's resolved results (touch unresolved rows, plus zero-results on re-settle).
                    if (lineOk && (!hasResult || (opts?.includeZeroResults && Number(row.result) === 0))) {
                        const r = resolvedKeys.get(_resKey(row));
                        if (r !== undefined) {
                            row.result = r;
                            reapplied++;
                        }
                    }
                    else if (hasResult && recentNorm.has(_normEvent(String(row.event || '')))
                        && resolvedKeys.has(_resKey(row))
                        && Math.abs(Number(row.result) - resolvedKeys.get(_resKey(row))) > 0.005) {
                        // 665: on a recent card (RECENT_MS) a resolved row follows this run's
                        // final read (a stat written from a half-posted page is put right).
                        // 667: result-only rows too (no line: KD, CTRL, DEC, KO, SUB for fighters
                        // with no line on them). 665 fixed them in memory but this write skipped
                        // rows without a line, so the fix never landed and every 30-minute
                        // re-check logged the same correction again (RE-GRADED showed Santos DEC,
                        // Erosa KD, Lee CTRL two and three times on Moicano vs. Nolan).
                        row.result = resolvedKeys.get(_resKey(row));
                        reapplied++;
                    }
                    else if (lineOk && hasResult && !revisedRow(row)) {
                        // A row that ALREADY holds a result is normally left alone — that is what
                        // keeps a re-settle from churning the archive. The one exception is a
                        // shadow row: same fighter, same prop, same DAY, same headline pairing,
                        // but filed under the other event spelling and carrying a value this run
                        // just superseded. Its number is stale by construction, and because the
                        // ledger's looser key can pick it over the settled row, leaving it is
                        // what produced the mis-grades. Narrow on purpose: an exact-key match
                        // was already handled above, and a same-value twin is left untouched so
                        // the counter only reports real corrections.
                        // Compared with a TOLERANCE, not !==. An exact comparison counted a
                        // pure rounding difference as a correction, which is how this branch
                        // came to report 38 "shadow rows corrected" that were only float
                        // noise fighting Repair from Cache. The tolerance matches the one
                        // healArchiveFromCache uses, so the two agree on what "same" means.
                        const d = resolvedDupe.get(_dupeResKey(String(row.fighter || ''), String(row.event || ''), String(row.propType || ''), String(row.date || '')));
                        if (d !== undefined && Math.abs(Number(row.result) - d) > 0.005) {
                            console.log(`[UFC Settle] shadow row corrected: ${row.fighter} ${row.propType} @ "${row.event}" ${row.result} -> ${d}`);
                            row.result = d;
                            _shadowFixed++;
                        }
                    }
                    kept.push(row);
                }
                // Carry across the result-only rows created this run. The loop above can only
                // update rows that exist in the fresh read, so without this the whole point of
                // ensureResultRow is lost at the storage boundary. Re-checked against the fresh
                // copy rather than trusted blindly: another writer may have added them already.
                if (createdRows.length) {
                    const seen = new Set(kept.map(_resKey));
                    let added = 0;
                    for (const nr of createdRows) {
                        const k = _resKey(nr);
                        if (seen.has(k))
                            continue;
                        seen.add(k);
                        kept.push(nr);
                        added++;
                    }
                    if (added)
                        console.log(`[UFC Settle] added ${added} result-only row(s) at write time`);
                }
                keptLen = kept.length;
                return kept;
            });
            console.log(`[UFC Settle] Wrote ${keptLen} records to storage (re-applied ${reapplied} results, corrected ${_shadowFixed} shadow row(s), purged ${_purgedGhosts} foreign ghost(s)) [locked]`);
            // Post-write verification — confirms values actually landed in storage
            const _verify = await new Promise((res) => chrome.storage.local.get(['prop_archive_v1'], res));
            const _written = Array.isArray(_verify.prop_archive_v1) ? _verify.prop_archive_v1 : [];
            const _postUnresolved = _written.filter((r) => Number.isFinite(Number(r.line)) && Number(r.line) > 0 && !Number.isFinite(Number(r.result)));
            console.log(`[UFC Settle] Post-write verify: ${_written.length} total, ${_postUnresolved.length} still unresolved`);
            if (_postUnresolved.length > 0) {
                console.log('[UFC Settle] Post-write still unresolved (first 8):\n  ' +
                    _postUnresolved.slice(0, 8).map((r) => `fighter="${r.fighter}" event="${r.event}" prop="${r.propType}" line=${r.line} result=${JSON.stringify(r.result)}`).join('\n  '));
            }
        }
    }
    catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        errors.push(msg);
        console.error('[UFC Settle] Error:', e);
    }
    let stuckCount = 0;
    if (walkedCards.length) {
        try {
            stuckCount = await explainStuckRows(walkedCards, _normName, _normEvent, _normProp, (n) => [...new Set([_baseNorm(n), _normName(n)].flatMap(v => v.split(' ')).filter(t => t.length >= 3))]);
        }
        catch (e) {
            console.error('[UFC Settle] stuck-row check failed:', e);
        }
    }
    // After settlement, check if all records are now resolved — if so, clear Betr lines
    // since the event is over and manually-entered Betr lines are no longer needed.
    if (settled > 0 || _purgedGhosts > 0) {
        try {
            const postRaw = await new Promise((res) => chrome.storage.local.get(['prop_archive_v1'], res));
            const postArchive = Array.isArray(postRaw.prop_archive_v1) ? postRaw.prop_archive_v1 : [];
            const stillUnresolved = postArchive.filter((r) => Number.isFinite(Number(r.line)) && Number(r.line) > 0 && !Number.isFinite(Number(r.result))).length;
            if (stillUnresolved === 0) {
                await handleClearBetrLines();
            }
        }
        catch (e) {
            console.error('[UFC Settle] Post-settle Betr cleanup check failed:', e);
        }
    }
    // 665: every row a re-check changed, kept for the Fight night window and audits.
    if (fixes.length) {
        console.log(`[UFC Settle] corrected ${fixes.length} row(s) from the final fight pages: ${fixes.map(f => `${f.fighter} ${f.prop} ${f.from}→${f.to}`).join(', ')}`);
        try {
            const prev = (await chrome.storage.local.get(SETTLE_FIXES_KEY))[SETTLE_FIXES_KEY];
            const now = Date.now();
            // 667: one entry per fighter and stat; a newer correction replaces the older one.
            const same = (a, b) => a && a.fighter === b.fighter && a.prop === b.prop;
            const older = (Array.isArray(prev?.fixes) ? prev.fixes : []).filter((o) => !fixes.some(f => same(o, f)));
            await chrome.storage.local.set({ [SETTLE_FIXES_KEY]: { v: 1, at: now, fixes: [...fixes.map(f => ({ ...f, at: now })), ...older].slice(0, 120) } });
        }
        catch { /* the log is a convenience */ }
    }
    console.log(`[UFC Settle] Done — settled=${settled}, purged=${_purgedGhosts}, skipped=${skipped}, errors=${errors.length}`);
    return { settled, skipped, errors, purged: _purgedGhosts, stuck: stuckCount };
}
// ── GLOW-UP 544b · settle explains the rows it couldn't grade ────────────
// A card used to stay "awaiting settlement" with nothing but a count (Allen vs.
// Duncan, 10-10: five rows, cause never found). After every settle, each row
// still unresolved on a card this run walked gets a reason and a one-click fix,
// stored in settle_stuck_v1 for the Archive's pending banner:
//   name       UFCStats has a fighter whose name is close (shared name part, or
//              a surname one or two letters off) and a number for this stat:
//              offer to grade the row with it.
//   off_card   the card is complete and nobody on it is close: the bout fell
//              off or the fighter was swapped. Offer a void at the line, the
//              same thing the banner's DISMISS does, for just these rows.
//   running    the card isn't complete on UFCStats yet. Nothing to do.
const SETTLE_STUCK_KEY = 'settle_stuck_v1';
// 665: when each recent card was last re-checked, and the rows those re-checks corrected.
const SETTLE_RECHECK_KEY = 'settle_recheck_v1';
const SETTLE_FIXES_KEY = 'settle_fixes_v1';
// ── GLOW-UP 667c · the re-check keeps running after the live window ─────
// 665's 30-minute re-check of a recent card only ran inside a settle, and after
// the live alarm stops (28 hours from the card's date) nothing settles a card with
// nothing unresolved. Corrections that 667 now saves (Reese vs. Gall and Santos
// vs. Santos read as no contests, so a $50 KO + R1 bet sat open) waited for a hand
// SETTLE. Now a card in its 60-hour window gets a settle when the extension loads
// or updates and on the hourly card-week tick, once its re-check is 30 minutes old.
async function recheckRecentCard(why) {
    try {
        const raw = await chrome.storage.local.get(['upcoming_ufc_card', 'last_completed_ufc_card', SETTLE_RECHECK_KEY]);
        const now = Date.now();
        const recent = [raw['upcoming_ufc_card'], raw['last_completed_ufc_card']].some((c) => {
            const t = c?.date ? parseEventDateMs(String(c.date)) : NaN;
            return Number.isFinite(t) && t <= now && now - t < 60 * 3600000;
        });
        if (!recent)
            return;
        const last = Math.max(0, ...Object.values((raw[SETTLE_RECHECK_KEY] || {})).map(Number).filter(Number.isFinite));
        if (now - last < 30 * 60000)
            return;
        console.log(`[UFC Settle] re-checking the recent card (${why})`);
        await runSettle();
        void pushFightNight();
    }
    catch (e) {
        console.warn('[UFC Settle] recent-card re-check failed:', e);
    }
}
// 674: may an archive name be graded with this UFCStats fighter's numbers? Reached
// only by surname (the archive keeps a book's spelling: "Cam Rowston", "Ana Talita
// de Oliviera Alencar"). Not when the name is another fighter's on the card, and when
// two fighters on the card share the surname only if the first names fit.
function surnameArchiveNameFits(archiveName, ufcName, cardNames, norm) {
    const an = norm(archiveName), un = norm(ufcName);
    if (!an || !un)
        return false;
    if (an === un)
        return true;
    const others = cardNames.map(norm).filter(n => n && n !== un);
    if (others.includes(an))
        return false;
    const last = (n) => n.split(' ').pop() || '';
    const sharers = others.filter(n => last(n) === last(un));
    if (!sharers.length)
        return true;
    const firstFits = (a, b) => {
        const af = a.split(' ')[0], bf = b.split(' ')[0];
        return !!af && !!bf && (af === bf || (af.length >= 3 && bf.startsWith(af)) || (bf.length >= 3 && af.startsWith(bf)));
    };
    return firstFits(an, un) && !sharers.some(o => firstFits(an, o));
}
// ── GLOW-UP 674 · cards settled before the shared-surname fix ──────────────
// Santos vs. Santos (10-31) was settled with each corner's numbers written into
// both Santoses' rows, and the card is past 667c's 60-hour re-check, so nothing
// would put it right. Once, after the update: every card in the last 21 days with
// a bout between two fighters who share a surname is settled again from its final
// pages (the Archive's forced GRADE, every row follows the page).
const SURNAME_REPAIR_KEY = 'surname_repair_674';
async function repairSharedSurnameCards() {
    try {
        if ((await chrome.storage.local.get([SURNAME_REPAIR_KEY]))[SURNAME_REPAIR_KEY])
            return;
        const raw = await chrome.storage.local.get(['prop_archive_v1']);
        const archive = Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
        const now = Date.now(), since = now - 21 * 86400000;
        const last = (n) => n.split(' ').pop() || '';
        const events = new Set();
        for (const r of archive) {
            const t = Date.parse(String(r?.date || ''));
            if (!Number.isFinite(t) || t < since || t > now)
                continue;
            const a = fnNormName(r.fighter), b = fnNormName(r.opponent);
            if (a && b && a !== b && last(a).length >= 3 && last(a) === last(b))
                events.add(String(r.event || ''));
        }
        for (const ev of events) {
            if (!ev)
                continue;
            console.log(`[UFC Settle] 674: settling "${ev}" again (a bout between two fighters who share a surname)`);
            const res = await fetchAndSettleFromUFCStats({ forceEventName: ev, includeZeroResults: true, recentOnly: true });
            if (res.busy)
                return; // a settle is running: try again on the next start
        }
        // The re-grade window (bdLeansPass) re-reads the archive on its next pass.
        await chrome.storage.local.set({ [SURNAME_REPAIR_KEY]: { at: now, events: [...events] } });
        await chrome.storage.local.remove('bd_regraded_at_v1');
    }
    catch (e) {
        console.warn('[UFC Settle] 674 surname repair failed:', e);
    }
}
// ── 867 · cards graded by older settle code ──────────────────────────────
// Before 865 the settle missed reversals, and before 09-06 it misread decisions
// and finishes (Woodson's split decision scored as a round-3 finish, Rebecki's
// round-1 KO as a decision). Repair from Cache can't reach those rows: it only
// rescores fights in a fighter's cached history, and for most of them the cache
// was saved before the fight or never. Once, after the update: every card that
// has rows with a book line is settled again from its fight pages (the forced
// GRADE, every row follows the page). The result goes to phone_repair_v1, which
// the line under Archive's repair button shows on both screens.
const LINED_REPAIR_KEY = 'lined_cards_repair_867';
async function repairLinedCards() {
    try {
        if ((await chrome.storage.local.get([LINED_REPAIR_KEY]))[LINED_REPAIR_KEY])
            return;
        const read = async () => {
            const raw = await chrome.storage.local.get(['prop_archive_v1']);
            return Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
        };
        const rowKey = (r) => [r.fighter, r.event, r.propType, r.platform, r.line, r.date].map(v => String(v ?? '')).join('|');
        const before = await read();
        const was = new Map();
        const events = new Set();
        for (const r of before) {
            if (!r || !Number.isFinite(Number(r.result)))
                continue;
            was.set(rowKey(r), Number(r.result));
            if (r.platform && r.event)
                events.add(String(r.event));
        }
        if (!events.size) {
            await chrome.storage.local.set({ [LINED_REPAIR_KEY]: { at: Date.now(), events: [] } });
            return;
        }
        const put = (state, msg) => chrome.storage.local.set({ phone_repair_v1: { at: Date.now(), state, msg } });
        await put('running', `Re-grading ${events.size} cards with book lines from their UFCStats fight pages...`);
        const failed = [];
        for (const ev of events) {
            console.log(`[UFC Settle] 867: settling "${ev}" again from its fight pages`);
            let res = null;
            for (let tries = 0; tries < 4; tries++) {
                res = await fetchAndSettleFromUFCStats({ forceEventName: ev, includeZeroResults: true, recentOnly: true });
                if (!res.busy)
                    break;
                await new Promise(r => setTimeout(r, 30000)); // a settle is running: wait for it
            }
            if (!res || res.busy || res.errors.some(e => /event page error|no match/i.test(e)))
                failed.push(ev);
        }
        const after = await read();
        let changed = 0, fp = 0;
        for (const r of after) {
            const old = was.get(rowKey(r));
            if (old == null || !Number.isFinite(Number(r.result)) || Math.abs(old - Number(r.result)) <= 1e-6)
                continue;
            changed++;
            if (String(r.propType || '').toLowerCase() === 'fantasy')
                fp++;
        }
        await chrome.storage.local.set({ [LINED_REPAIR_KEY]: { at: Date.now(), events: [...events], changed, fp, failed } });
        await chrome.storage.local.remove('bd_regraded_at_v1'); // the re-grade window re-reads the archive
        await put(failed.length > events.size / 2 ? 'failed' : 'done', `Re-graded ${events.size - failed.length} of ${events.size} cards with book lines: ${changed} rows corrected (${fp} fantasy).${failed.length ? ` ${failed.length} card(s) could not be read.` : ''}`);
        void requestPhonePush('lined cards repair');
    }
    catch (e) {
        console.warn('[UFC Settle] 867 lined-cards repair failed:', e);
    }
}
function stuckRowId(r) {
    return [r.fighter, r.event, r.propType, r.platform, r.line, r.date].map(v => String(v ?? '')).join('|');
}
function _editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++)
        d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++) {
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
    return d[a.length][b.length];
}
async function explainStuckRows(cards, normName, normEvent, normProp, nameTokens) {
    const raw = await new Promise((res) => chrome.storage.local.get(['prop_archive_v1'], res));
    const archive = Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
    const out = [];
    for (const r of archive) {
        if (!(Number(r.line) > 0) || Number.isFinite(Number(r.result)))
            continue;
        const c = cards.find(x => x.events.has(normEvent(String(r.event || ''))));
        if (!c)
            continue;
        const base = { id: stuckRowId(r), fighter: String(r.fighter || ''), event: String(r.event || ''), propType: String(r.propType || ''), platform: String(r.platform || ''), line: Number(r.line), card: c.card };
        // Closest UFCStats fighter: most shared name parts, else a near-miss surname.
        const mine = nameTokens(base.fighter);
        const myLast = normName(base.fighter).split(' ').pop() || '';
        let best = null, bestScore = 0;
        for (const f of c.results) {
            if (!f.name)
                continue;
            const theirs = new Set(nameTokens(f.name));
            const theirLast = normName(f.name).split(' ').pop() || '';
            // A shared surname counts double; a shared first name alone ("Jose") is not
            // enough to call it the same fighter.
            let score = mine.filter(t => theirs.has(t)).reduce((n, t) => n + (t === myLast || t === theirLast ? 2 : 1), 0);
            if (score < 2 && myLast.length >= 5 && theirLast.length >= 5 && _editDistance(myLast, theirLast) <= 2)
                score = 2;
            if (score > bestScore) {
                best = f;
                bestScore = score;
            }
        }
        if (best && bestScore >= 2) {
            const fp = computeFP({ sigStrikes: best.ss, totalStrikes: best.totalStr, td: best.td, kd: best.kd, rev: best.rev, ctrlSecs: best.ctrlSecs, timeSecs: Math.round(best.fightTimeMins * 60), won: best.won, method: best.method, round: best.round });
            const fpPP = computeFP_PP({ sigStrikes: best.ss, td: best.td, kd: best.kd, sub: best.sub, won: best.won, method: best.method, round: best.round });
            const vals = {
                ss: best.ss, ss_r1: best.ssR1, ss_body: best.ssBody, ss_leg: best.ssLeg, td: best.td, kd: best.kd,
                fantasy: fp, fantasy_pp: fpPP, fighttime: best.fightTimeMins, ctrl: Math.round((best.ctrlSecs / 60) * 100) / 100,
                control: Math.round((best.ctrlSecs / 60) * 100) / 100,
                ko: best.won && /KO|TKO/i.test(String(best.method || '')) ? 1 : 0,
                sub: best.won && /SUB/i.test(String(best.method || '')) ? 1 : 0,
            };
            const v = vals[normProp(base.propType)];
            if (Number.isFinite(v)) {
                out.push({ ...base, kind: 'name', ufcName: best.name, value: Math.round(v * 100) / 100 });
                continue;
            }
        }
        out.push({ ...base, kind: c.complete ? 'off_card' : 'running' });
    }
    await new Promise((res) => chrome.storage.local.set({ [SETTLE_STUCK_KEY]: { at: Date.now(), rows: out } }, () => res()));
    if (out.length)
        console.log('[UFC Settle] Stuck rows explained:\n  ' + out.map(x => `${x.fighter} ${x.propType} ${x.line} (${x.platform}) → ${x.kind}${x.ufcName ? ` "${x.ufcName}" = ${x.value}` : ''}`).join('\n  '));
    return out.length;
}
// Apply the fixes the Archive banner offers for stuck rows: grade with the
// UFCStats number, or void at the line (flagged dismissed, like DISMISS).
async function resolveStuckRows(items) {
    const byId = new Map(items.map(i => [i.id, i]));
    let fixed = 0;
    await PropArchiveService.mutate((rows) => {
        for (const r of rows) {
            if (!(Number(r.line) > 0) || Number.isFinite(Number(r.result)))
                continue;
            const it = byId.get(stuckRowId(r));
            if (!it)
                continue;
            if (it.action === 'grade' && Number.isFinite(Number(it.value))) {
                r.result = Number(it.value);
                fixed++;
            }
            else if (it.action === 'void') {
                r.result = Number(r.line);
                r.dismissed = true;
                fixed++;
            }
        }
        return rows;
    });
    const st = await new Promise((res) => chrome.storage.local.get([SETTLE_STUCK_KEY], res));
    const prev = st[SETTLE_STUCK_KEY];
    if (prev?.rows) {
        prev.rows = prev.rows.filter((x) => !byId.has(x.id));
        await new Promise((res) => chrome.storage.local.set({ [SETTLE_STUCK_KEY]: prev }, () => res()));
    }
    return fixed;
}
function toArchivePropTypeFromLineKey(lineKey, platform) {
    const key = lineKey.toLowerCase();
    if (key === 'line_fp') {
        return platform === 'prizepicks' ? 'Fantasy_PP' : 'Fantasy';
    }
    if (key === 'line_ss')
        return 'SS';
    if (key === 'line_ss_r1')
        return 'SS_R1';
    if (key === 'line_td')
        return 'TD';
    if (key === 'line_kd')
        return 'KD';
    // Method of victory (MODEL v48): yes/no props, settled as 1 / 0.
    if (key === 'line_ko')
        return 'KO';
    if (key === 'line_sub')
        return 'SUB';
    if (key.includes('control'))
        return 'Control';
    if (key.includes('fighttime') || key.includes('fight_time'))
        return 'FightTime';
    return key.replace(/^line_/, '').replace(/_/g, ' ');
}
function getRosterNameSet() {
    const out = new Set();
    const pools = [store.pick6?.fighters, store.underdog?.fighters, store.betr?.fighters, store.prizepicks?.fighters];
    for (const fighters of pools) {
        for (const f of fighters || []) {
            const n = normalizeFighterName(f?.name);
            if (n)
                out.add(n);
        }
    }
    return out;
}
async function getCancelledFighterNames() {
    try {
        const data = await new Promise(res => chrome.storage.local.get(['cancelled_fighters'], res));
        const cf = data['cancelled_fighters'];
        if (cf && typeof cf === 'object' && Array.isArray(cf.names)) {
            return new Set(cf.names.map((n) => n.toLowerCase()));
        }
    }
    catch { /* non-fatal */ }
    return new Set();
}
async function archivePlatformPropLines(platform, fighters) {
    if (!fighters?.length)
        return;
    const card = await fetchUpcomingUFCCard(false);
    if (!card || !isAtOrAfterUfcLondon(card.date))
        return;
    // Card-membership authority. Platforms post far-future marquee bouts (e.g. next month's
    // UFC 329 Max Holloway vs Conor McGregor) and keep finished-event lines up; archiving any
    // fighter NOT on the current UFCStats card creates unsettleable ghosts that regenerate on
    // every fetch. Build a surname-tolerant set from the card and gate on it.
    const cardNames = new Set();
    const cardSurnames = new Set();
    const surnameOf = (n) => String(n || '').trim().toLowerCase().replace(/[^a-z\s']/g, '').split(/\s+/).filter(Boolean).pop() || '';
    for (const bout of card.fighters || []) {
        for (const nm of [bout?.f1, bout?.f2]) {
            const norm = String(nm || '').trim().toLowerCase();
            if (!norm)
                continue;
            cardNames.add(norm);
            const last = surnameOf(norm);
            if (last.length >= 3)
                cardSurnames.add(last);
        }
    }
    const onCard = (n) => {
        const norm = String(n || '').trim().toLowerCase();
        if (!norm)
            return false;
        if (cardNames.has(norm))
            return true;
        const last = surnameOf(norm);
        return last.length >= 3 && cardSurnames.has(last);
    };
    // Early bail: if the card is known and NOT ONE fighter in this batch is on it, the whole
    // batch is a foreign event (future marquee or stale finished card) — skip before the
    // event-name rewrite below can mislabel legit rows.
    if (cardNames.size > 0 && !fighters.some(f => onCard(f?.name) || onCard(f?.opponent))) {
        console.log(`[UFC Archive] Skipping ${fighters.length}-fighter ${platform} batch — none on current card "${card.event}" (foreign/future event)`);
        return;
    }
    const inferredEvent = inferEventFromSlate(fighters) || inferEventFromStoreSlate();
    const overlap = countCardOverlap(card, fighters);
    if (inferredEvent)
        archiveEventOverride = inferredEvent;
    let archiveEventName;
    if (overlap >= 4) {
        archiveEventName = card.event;
    }
    else {
        const fallback = inferredEvent || archiveEventOverride || null;
        if (!fallback) {
            console.warn(`[UFC Archive] Skipping — card mismatch (overlap=${overlap}) and no inferred event (card=${card.event})`);
            return;
        }
        archiveEventName = fallback;
    }
    // Ghost-event guard. inferEventFromSlate picks the highest-count pair in the slate,
    // which can be a far-future marquee bout (e.g. next month's "Conor McGregor vs Max
    // Holloway") when stray high-coverage ghost lines outvote the real card. Using that
    // name mislabels this card's rows AND makes the rewrite below flip correct rows to the
    // ghost name — regenerating unsettleable records on every fetch (the bug that stamped
    // the whole Kape/Horiguchi card under "Conor McGregor vs Max Holloway"). The fetched
    // UFCStats card is authoritative: if the chosen event names fighters who are NOT on it,
    // discard it and use card.event. Fully-foreign batches are already dropped by the
    // early-bail above, so anything reaching here has at least one on-card fighter.
    if (archiveEventName !== card.event) {
        const evSurnames = (() => {
            const m = archiveEventName.match(/:\s*(.+?)\s+vs\.?\s+(.+)$/i);
            if (!m)
                return new Set();
            return new Set([m[1], m[2]].map(s => surnameOf(s)).filter(s => s.length >= 3));
        })();
        const onCardEvent = evSurnames.size >= 2 && [...evSurnames].every(s => cardSurnames.has(s));
        if (!onCardEvent) {
            console.warn(`[UFC Archive] Off-card event "${archiveEventName}" (not on card "${card.event}") — using card.event instead`);
            archiveEventName = card.event;
            archiveEventOverride = null;
        }
    }
    if (archiveEventName !== card.event) {
        // The card pointer has moved on (e.g. to next week's event) but these lines are for a
        // different, inferred event. If that inferred event already has SETTLED rows, it's over —
        // re-archiving now would stamp its lines with the NEW card's date (toIsoDate(card.date)),
        // spawning fresh result:NaN rows that the settler resolves and the next fetch recreates
        // (the "back to 29" oscillation). Skip: its pre-fight lines are already archived.
        if (await eventHasSettledRows(archiveEventName)) {
            console.log(`[UFC Archive] Skipping re-archive — "${archiveEventName}" is already settled/over (card has moved to "${card.event}")`);
            return;
        }
        console.warn(`[UFC Archive] Card mismatch detected (overlap=${overlap}), using inferred event: ${archiveEventName}`);
        await rewriteRecentArchiveEventName(card.event, archiveEventName);
    }
    const roster = getRosterNameSet();
    const cancelled = await getCancelledFighterNames();
    const records = [];
    const dateIso = toIsoDate(card.date);
    for (const f of fighters) {
        const fighter = String(f?.name || '').trim();
        if (!fighter)
            continue;
        const fighterKey = normalizeFighterName(fighter);
        const opponent = sanitizeOpponentName(f?.opponent, fighter) || String(f?.opponent || '').trim() || 'Unknown Opponent';
        const opponentKey = normalizeFighterName(opponent);
        // Skip cancelled fighters
        if (fighterKey && cancelled.has(fighterKey))
            continue;
        // Card-membership gate: only archive fighters actually on the current card (or whose
        // opponent is) — drops far-future/foreign fighters mixed into a batch.
        if (cardNames.size > 0 && !onCard(fighter) && !onCard(opponent))
            continue;
        const isRostered = fighterKey ? roster.has(fighterKey) : false;
        const isOpponentRostered = opponentKey ? roster.has(opponentKey) : false;
        if (!isRostered && !isOpponentRostered)
            continue;
        for (const [key, rawVal] of Object.entries(f)) {
            if (!key.startsWith('line_'))
                continue;
            const line = Number(rawVal);
            if (!Number.isFinite(line) || line <= 0)
                continue;
            const rec = {
                fighter,
                opponent,
                event: archiveEventName,
                date: dateIso,
                platform,
                propType: toArchivePropTypeFromLineKey(key, platform),
                line,
                result: Number.NaN,
            };
            // PASS 747: keep Underdog's per-side multipliers with the line (ss, td, ft).
            if (platform === 'underdog') {
                const stat = key.slice(5); // line_ss -> ss
                const om = Number(f[`ud_${stat}_over_mult`]);
                const um = Number(f[`ud_${stat}_under_mult`]);
                if (Number.isFinite(om) && om > 0)
                    rec.overMult = om;
                if (Number.isFinite(um) && um > 0)
                    rec.underMult = um;
            }
            // PASS 762 (Price Truth): keep DraftKings' price on each side with the line
            // (ss, ss_r1, td, ft; DraftKings posts no control prop). American odds, so anything inside ±100 is not a price.
            if (platform === 'draftkings_sportsbook') {
                const stat = key.slice(5); // line_ss -> ss
                const oo = Number(f[`${stat}_over_odds`]);
                const uo = Number(f[`${stat}_under_odds`]);
                if (Number.isFinite(oo) && Math.abs(oo) >= 100)
                    rec.overOdds = oo;
                if (Number.isFinite(uo) && Math.abs(uo) >= 100)
                    rec.underOdds = uo;
            }
            records.push(rec);
        }
    }
    if (!records.length)
        return;
    await PropArchiveService.addProps(records);
    console.log(`[UFC Archive] Archived ${records.length} ${platform} prop lines for ${archiveEventName}`);
}
// True if the archive already holds at least one settled (finite-result) row for this event —
// i.e. the event has happened and been graded. Used to block pointless post-event re-archiving.
async function eventHasSettledRows(event) {
    try {
        const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const target = norm(event);
        if (!target)
            return false;
        const payload = await new Promise((resolve) => chrome.storage.local.get(['prop_archive_v1'], (r) => resolve(r || {})));
        const rows = Array.isArray(payload.prop_archive_v1) ? payload.prop_archive_v1 : [];
        return rows.some(r => norm(r?.event) === target && Number.isFinite(Number(r?.result)));
    }
    catch {
        return false;
    }
}
async function rewriteRecentArchiveEventName(fromEvent, toEvent) {
    try {
        if (!fromEvent || !toEvent || fromEvent === toEvent)
            return;
        const key = 'prop_archive_v1';
        const payload = await new Promise((resolve) => {
            chrome.storage.local.get([key], (result) => resolve(result || {}));
        });
        const rows = Array.isArray(payload[key]) ? payload[key] : [];
        if (!rows.length)
            return;
        const now = Date.now();
        const twoWeeksMs = 14 * 24 * 60 * 60 * 1000;
        let changed = 0;
        const updated = rows.map((r) => {
            if (!r || typeof r !== 'object')
                return r;
            const ev = String(r.event || '').trim();
            const ts = Date.parse(String(r.date || ''));
            if (ev === fromEvent && Number.isFinite(ts) && Math.abs(now - ts) <= twoWeeksMs) {
                changed += 1;
                return { ...r, event: toEvent };
            }
            return r;
        });
        if (changed > 0) {
            await new Promise((resolve, reject) => {
                chrome.storage.local.set({ [key]: updated }, () => {
                    const err = chrome.runtime?.lastError;
                    if (err)
                        reject(new Error(err.message));
                    else
                        resolve();
                });
            });
            console.log(`[UFC Archive] Rewrote ${changed} recent archive rows from "${fromEvent}" to "${toEvent}"`);
        }
    }
    catch (e) {
        console.warn('[UFC Archive] Failed to rewrite stale event names:', e);
    }
}
function countCardOverlap(card, fighters) {
    const names = new Set();
    for (const f of fighters || []) {
        const n1 = normalizeFighterName(f?.name);
        const n2 = normalizeFighterName(String(f?.opponent || ''));
        if (n1)
            names.add(n1);
        if (n2)
            names.add(n2);
    }
    let score = 0;
    for (const bout of card.fighters || []) {
        const a = normalizeFighterName(bout.f1);
        const b = normalizeFighterName(bout.f2);
        if (a && names.has(a))
            score++;
        if (b && names.has(b))
            score++;
    }
    return score;
}
// 669: a fighter row belongs to the card when its name or its opponent is one of
// the card's fighters. Used to keep non-UFC PrizePicks rows (an NFL player's
// Fantasy Score once got in) out of stored lines.
function isOnCard(card, fighter) {
    const names = new Set();
    for (const bout of card.fighters || []) {
        const a = normalizeFighterName(bout.f1);
        const b = normalizeFighterName(bout.f2);
        if (a)
            names.add(a);
        if (b)
            names.add(b);
    }
    const n1 = normalizeFighterName(fighter?.name);
    const n2 = normalizeFighterName(String(fighter?.opponent || ''));
    return (!!n1 && names.has(n1)) || (!!n2 && names.has(n2));
}
function inferEventFromSlate(fighters) {
    const pairCounts = new Map();
    for (const f of fighters || []) {
        const aRaw = String(f?.name || '').trim();
        const bRaw = sanitizeOpponentName(f?.opponent, aRaw) || String(f?.opponent || '').trim();
        const a = normalizeFighterName(aRaw);
        const b = normalizeFighterName(bRaw);
        if (!a || !b || a === b)
            continue;
        const names = [aRaw, bRaw].sort((x, y) => x.localeCompare(y));
        const key = `${normalizeFighterName(names[0])}|${normalizeFighterName(names[1])}`;
        const existing = pairCounts.get(key);
        if (existing) {
            existing.count += 1;
        }
        else {
            pairCounts.set(key, { a: names[0], b: names[1], count: 1 });
        }
    }
    let best = null;
    for (const v of pairCounts.values()) {
        if (!best || v.count > best.count)
            best = v;
    }
    if (!best || best.count < 2)
        return null;
    return `UFC Fight Night: ${best.a} vs ${best.b}`;
}
function inferEventFromStoreSlate() {
    const all = [];
    for (const key of ['pick6', 'underdog', 'prizepicks', 'betr', 'draftkings_sportsbook']) {
        const rows = store[key]?.fighters || [];
        for (const r of rows)
            all.push(r);
    }
    return inferEventFromSlate(all);
}
function mergeFighters(existing = [], incoming = []) {
    const map = new Map();
    const push = (fighter) => {
        fighter = normalizeFighterFightTimeLine(fighter || {});
        const key = normalizeFighterName(fighter?.name);
        if (!key)
            return;
        if (!map.has(key)) {
            map.set(key, { ...fighter });
        }
        else {
            const prev = map.get(key);
            // Merge only non-null properties to avoid nulls overwriting existing values
            const merged = { ...prev };
            if (fighter.line_fp != null)
                merged.line_fp = fighter.line_fp;
            if (fighter.line_ss != null)
                merged.line_ss = fighter.line_ss;
            if (fighter.line_ss_r1 != null)
                merged.line_ss_r1 = fighter.line_ss_r1;
            if (fighter.line_ss_body != null)
                merged.line_ss_body = fighter.line_ss_body;
            if (fighter.line_ss_leg != null)
                merged.line_ss_leg = fighter.line_ss_leg;
            if (fighter.line_td != null)
                merged.line_td = fighter.line_td;
            if (fighter.line_kd != null)
                merged.line_kd = fighter.line_kd;
            if (fighter.kd_under_available != null)
                merged.kd_under_available = fighter.kd_under_available;
            if (fighter.line_ft != null) {
                const ftLine = normalizeFightTimeLineToMinutes(fighter.line_ft);
                if (ftLine != null)
                    merged.line_ft = ftLine;
            }
            if (fighter.line_ctrl != null)
                merged.line_ctrl = fighter.line_ctrl;
            if (fighter.ctrl_under_available != null)
                merged.ctrl_under_available = fighter.ctrl_under_available;
            // Pick6 method of victory (2026-09-17): line + per-pick multiplier + Less flag.
            if (fighter.line_ko != null)
                merged.line_ko = fighter.line_ko;
            if (fighter.ko_mult != null)
                merged.ko_mult = fighter.ko_mult;
            if (fighter.line_sub != null)
                merged.line_sub = fighter.line_sub;
            if (fighter.sub_mult != null)
                merged.sub_mult = fighter.sub_mult;
            if (fighter.ko_under_available != null)
                merged.ko_under_available = fighter.ko_under_available;
            if (fighter.sub_under_available != null)
                merged.sub_under_available = fighter.sub_under_available;
            if (fighter.ss_under_available != null)
                merged.ss_under_available = fighter.ss_under_available;
            if (fighter.td_under_available != null)
                merged.td_under_available = fighter.td_under_available;
            if (fighter.fp_under_available != null)
                merged.fp_under_available = fighter.fp_under_available;
            if (fighter.ss_over_odds != null)
                merged.ss_over_odds = fighter.ss_over_odds;
            if (fighter.ss_under_odds != null)
                merged.ss_under_odds = fighter.ss_under_odds;
            if (fighter.ss_r1_over_odds != null)
                merged.ss_r1_over_odds = fighter.ss_r1_over_odds;
            if (fighter.ss_r1_under_odds != null)
                merged.ss_r1_under_odds = fighter.ss_r1_under_odds;
            if (fighter.td_over_odds != null)
                merged.td_over_odds = fighter.td_over_odds;
            if (fighter.td_under_odds != null)
                merged.td_under_odds = fighter.td_under_odds;
            if (fighter.ft_over_odds != null)
                merged.ft_over_odds = fighter.ft_over_odds;
            if (fighter.ft_under_odds != null)
                merged.ft_under_odds = fighter.ft_under_odds;
            if (fighter.ctrl_over_odds != null)
                merged.ctrl_over_odds = fighter.ctrl_over_odds;
            if (fighter.ctrl_under_odds != null)
                merged.ctrl_under_odds = fighter.ctrl_under_odds;
            if (fighter.ud_ss_over_avail != null)
                merged.ud_ss_over_avail = fighter.ud_ss_over_avail;
            if (fighter.ud_ss_under_avail != null)
                merged.ud_ss_under_avail = fighter.ud_ss_under_avail;
            if (fighter.ud_td_over_avail != null)
                merged.ud_td_over_avail = fighter.ud_td_over_avail;
            if (fighter.ud_td_under_avail != null)
                merged.ud_td_under_avail = fighter.ud_td_under_avail;
            if (fighter.ud_ft_over_avail != null)
                merged.ud_ft_over_avail = fighter.ud_ft_over_avail;
            if (fighter.ud_ft_under_avail != null)
                merged.ud_ft_under_avail = fighter.ud_ft_under_avail;
            if (fighter.ud_ss_over_mult != null)
                merged.ud_ss_over_mult = fighter.ud_ss_over_mult;
            if (fighter.ud_ss_under_mult != null)
                merged.ud_ss_under_mult = fighter.ud_ss_under_mult;
            if (fighter.ud_td_over_mult != null)
                merged.ud_td_over_mult = fighter.ud_td_over_mult;
            if (fighter.ud_td_under_mult != null)
                merged.ud_td_under_mult = fighter.ud_td_under_mult;
            if (fighter.ud_ft_over_mult != null)
                merged.ud_ft_over_mult = fighter.ud_ft_over_mult;
            if (fighter.ud_ft_under_mult != null)
                merged.ud_ft_under_mult = fighter.ud_ft_under_mult;
            // Betr side availability, from the API's own allowedOptions — NOT inferred from
            // icons. mergeFighters is an ALLOWLIST: a field missing from here is silently
            // dropped on every merge after the first insert.
            if (fighter.betr_fp_over_avail != null)
                merged.betr_fp_over_avail = fighter.betr_fp_over_avail;
            if (fighter.betr_fp_under_avail != null)
                merged.betr_fp_under_avail = fighter.betr_fp_under_avail;
            if (fighter.betr_ss_over_avail != null)
                merged.betr_ss_over_avail = fighter.betr_ss_over_avail;
            if (fighter.betr_ss_under_avail != null)
                merged.betr_ss_under_avail = fighter.betr_ss_under_avail;
            if (fighter.betr_td_over_avail != null)
                merged.betr_td_over_avail = fighter.betr_td_over_avail;
            if (fighter.betr_td_under_avail != null)
                merged.betr_td_under_avail = fighter.betr_td_under_avail;
            if (fighter.betr_ft_over_avail != null)
                merged.betr_ft_over_avail = fighter.betr_ft_over_avail;
            if (fighter.betr_ft_under_avail != null)
                merged.betr_ft_under_avail = fighter.betr_ft_under_avail;
            const cleanOpponent = sanitizeOpponentName(fighter.opponent, fighter.name);
            if (cleanOpponent != null)
                merged.opponent = cleanOpponent;
            map.set(key, merged);
        }
    };
    if (CONFIG.logging.debug) {
        console.log(`[UFC] mergeFighters - existing: ${existing.length}, incoming: ${incoming.length}`);
    }
    existing.forEach(push);
    incoming.forEach(push);
    const result = Array.from(map.values());
    if (CONFIG.logging.debug) {
        console.log(`[UFC] mergeFighters - merged: ${result.length}`);
    }
    return result;
}
function countNameOverlap(existing, incoming) {
    const existingNames = new Set();
    for (const f of existing || []) {
        const n = normalizeFighterName(f?.name);
        if (n)
            existingNames.add(n);
    }
    let overlap = 0;
    for (const f of incoming || []) {
        const n = normalizeFighterName(f?.name);
        if (n && existingNames.has(n))
            overlap += 1;
    }
    return overlap;
}
function shouldReplaceSlate(existing, incoming) {
    if (!existing.length || incoming.length < 8)
        return false;
    const overlap = countNameOverlap(existing, incoming);
    const incomingOverlapRatio = overlap / Math.max(1, incoming.length);
    const existingOverlapRatio = overlap / Math.max(1, existing.length);
    // If overlap is low in both directions, this is likely a new event slate.
    return incomingOverlapRatio < 0.35 && existingOverlapRatio < 0.45;
}
function mergeOrReplaceFighters(existing, incoming, platform) {
    const normalizedIncoming = mergeFighters([], incoming);
    if (!existing.length)
        return normalizedIncoming;
    if (shouldReplaceSlate(existing, normalizedIncoming)) {
        console.warn(`[UFC] ${platform}: detected likely new slate, replacing ${existing.length} stale fighters with ${normalizedIncoming.length} incoming fighters`);
        return normalizedIncoming;
    }
    return mergeFighters(existing, normalizedIncoming);
}
/**
 * Serialises capture handling. handleLinesCapturedInner is read-modify-write
 * (`await getLines()` … merge … `set`), and scrapePick6UrlsConcurrently opens
 * SEVERAL Pick6 tabs at once — each running its own crawl with its own
 * accumulator. Their payloads arrive concurrently, both read the same `existing`
 * snapshot, and the second write clobbers the first's contribution.
 *
 * Symptom (2026-07-31): TD and CTRL never coexisted. One fetch stored
 * TD 8 / CTRL 0, the next TD 0 / CTRL 13 — whichever tab wrote last won, because
 * TD comes from one tab's crawl and CTRL from another's. Both were captured and
 * both were sent; only one survived the store.
 *
 * Chaining every call through one promise makes each capture read the previous
 * one's committed result, so payloads accumulate instead of racing.
 */
let _linesCaptureChain = Promise.resolve();
function handleLinesCaptured(platform, data) {
    _linesCaptureChain = _linesCaptureChain
        .catch(() => { })
        .then(() => handleLinesCapturedInner(platform, data));
    return _linesCaptureChain;
}
async function handleLinesCapturedInner(platform, data) {
    try {
        if (!data?.fighters || !Array.isArray(data.fighters))
            return;
        // Get current stored data from chrome.storage (source of truth)
        const platformKey = platform;
        const allStored = await StorageService.getLines();
        const stored = allStored[platformKey];
        const existing = stored?.fighters || [];
        // An empty scrape must never wipe good data. The PrizePicks board content-script DOM
        // crawl now returns 0 (the real lines come via the MAIN-world API path in autoScrape),
        // so its empty LINES_CAPTURED would otherwise clobber the freshly-stored fighters.
        if (existing.length > 0 && data.fighters.length === 0)
            return;
        // 669: the PrizePicks DOM crawl (no fullBoard) can't tell sports apart, so keep
        // only rows on the UFC card; with no card known, drop it (the MAIN-world API
        // path, which filters by league, is the real PrizePicks source).
        if (platform === 'prizepicks' && data.fullBoard !== true && data.fighters.length > 0) {
            let card = null;
            try {
                card = await fetchUpcomingUFCCard(false);
            }
            catch {
                card = null;
            }
            const before = data.fighters.length;
            const kept = card?.fighters?.length ? data.fighters.filter((f) => isOnCard(card, f)) : [];
            if (kept.length < before)
                console.warn(`[UFC] prizepicks: dropped ${before - kept.length} DOM-crawl rows not on the UFC card`);
            if (!kept.length)
                return;
            data = { ...data, fighters: kept };
        }
        // Contamination guard: if a scrape returns fighters with zero overlap against the
        // current UFC card AND we already have data, the capture is from a non-UFC page
        // (e.g. a Pick6 category URL that redirected to the DK Fantasy home). Without this
        // guard, shouldReplaceSlate sees the low overlap and wipes the existing good data.
        if (existing.length > 0 && data.fighters.length > 0) {
            try {
                const card = await fetchUpcomingUFCCard(false);
                if (card && Array.isArray(card.fighters) && card.fighters.length > 0) {
                    const overlap = countCardOverlap(card, data.fighters);
                    if (overlap === 0) {
                        console.warn(`[UFC] ${platform}: rejected capture of ${data.fighters.length} fighters — zero UFC card overlap (likely redirect contamination)`);
                        return;
                    }
                }
            }
            catch {
                // Card fetch failure shouldn't block capture — fall through to merge.
            }
        }
        let mergedFighters = mergeOrReplaceFighters(existing, data.fighters, platform);
        // Removals, but ONLY when the caller can honestly claim this payload is the whole
        // board. PrizePicks reaches us through the MAIN-world executeScript path, which
        // fetches the full projections API from the page origin — the same single authoritative
        // snapshot fetchPrizePicksFromBackground assumed. That background fetch is 403d by
        // DataDome from the service worker, so the reconcile added there on 2026-08-21 has been
        // DEAD IN PRODUCTION: every PP line ever taken down survived forever (yesterday's DWCS
        // card was still on the board a day later, and was being re-archived every pass).
        // Opt-in rather than by-platform: the PP DOM crawl also sends platform=prizepicks and
        // may be partial, and reconciling a partial payload would clear real lines.
        if (data.fullBoard === true) {
            reconcileRemovals(mergedFighters, data.fighters, platform);
            mergedFighters = mergedFighters.filter(hasAnyReconcilableLine);
        }
        console.log(`[UFC] Merged ${platform}: existing ${existing.length}, incoming ${data.fighters.length}, merged ${mergedFighters.length}`);
        mergedFighters.forEach(f => {
            if (f.line_ss && f.line_td) {
                console.log(`[UFC] Fighter ${f.name} has SS: ${f.line_ss}, TD: ${f.line_td} | ss_under_avail=${f.ss_under_available ?? 'null'} td_under_avail=${f.td_under_available ?? 'null'}`);
            }
        });
        // Update both in-memory store and persistent storage
        store[platformKey] = {
            fighters: mergedFighters,
            capturedAt: Date.now(),
        };
        await StorageService.setLines(platformKey, mergedFighters);
        await archivePlatformPropLines(platformKey, mergedFighters);
        // Notify analyzer tabs to refresh with the new data
        notifyAnalyzerTabs({ type: 'LINES_UPDATED', platform, count: mergedFighters.length });
    }
    catch (error) {
        console.error(`[UFC] Error handling ${platform} lines:`, error);
    }
}
async function handleClearLines(platforms) {
    // 552c: Card week names the books still holding the finished card, so a book
    // that already posted the next card keeps it. No list clears all four.
    const all = ['pick6', 'underdog', 'prizepicks', 'draftkings_sportsbook'];
    const which = platforms ? all.filter(p => platforms.includes(p)) : [...all];
    // Betr lines are manually entered — preserve them across clears.
    // They are cleared separately after settlement via handleClearBetrLines().
    for (const p of which)
        store[p] = null;
    autoScrapeInProgress = false; // allow a fresh auto-fetch immediately after clear
    await StorageService.clearLines(which.map(p => `lines_${p}`));
}
/** Clear Betr lines only — called after event settlement. */
async function handleClearBetrLines() {
    store.betr = null;
    try {
        await new Promise((res, rej) => chrome.storage.local.remove(['lines_betr', 'lines_betr_manual_v1'], () => {
            const err = chrome.runtime?.lastError;
            if (err)
                rej(new Error(err.message));
            else
                res();
        }));
        console.log('[UFC] Cleared Betr lines (post-event)');
    }
    catch (e) {
        console.error('[UFC] Failed to clear Betr lines:', e);
    }
}
const STARTUP_MIGRATION_KEY = 'startup_migration_version';
const STARTUP_MIGRATION_VERSION = '2026-04-02-moicano-duncan-v3';
async function getStorageRecord(keys) {
    return await new Promise((resolve) => {
        chrome.storage.local.get(keys, (result) => resolve(result || {}));
    });
}
async function setStorageRecord(values) {
    await new Promise((resolve, reject) => {
        chrome.storage.local.set(values, () => {
            const err = chrome.runtime?.lastError;
            if (err)
                reject(new Error(err.message));
            else
                resolve();
        });
    });
}
async function removeStorageKeys(keys) {
    await new Promise((resolve, reject) => {
        chrome.storage.local.remove(keys, () => {
            const err = chrome.runtime?.lastError;
            if (err)
                reject(new Error(err.message));
            else
                resolve();
        });
    });
}
// 588: leg prices for slips saved before ＋ Add bet took them, read off the
// book's slip, so a slip with voided legs works out what the book paid. Each
// fix runs once its slip is found; ids in ledger_fixes_v1 are skipped.
const LEDGER_FIXES_KEY = 'ledger_fixes_v1';
const LEDGER_FIXES = [
    // UFC 333 DK R3 spreads (Yan, Kavanagh, Pico, Rowston, Dawson): three legs
    // voided on R1 finishes; DK paid $50.70 on Yan +120 and Dawson +130.
    { id: '588-ufc333-dk-r3', event: 'ufc 333: volkanovski vs. evloev', slip: '1792736844988_oupxt', odds: [120, -105, -110, 135, 130] },
];
async function applyLedgerFixes() {
    const rec = await getStorageRecord([LEDGER_FIXES_KEY, 'parlay_placed_v1']);
    const done = new Set(Array.isArray(rec[LEDGER_FIXES_KEY]) ? rec[LEDGER_FIXES_KEY] : []);
    const todo = LEDGER_FIXES.filter(f => !done.has(f.id));
    if (!todo.length)
        return;
    const book = rec['parlay_placed_v1'] && typeof rec['parlay_placed_v1'] === 'object' ? rec['parlay_placed_v1'] : {};
    let changed = false;
    for (const f of todo) {
        const slip = (book[f.event] || []).find(p => p.id === f.slip);
        if (slip?.legs?.length === f.odds.length) {
            slip.legs.forEach((l, i) => { if (l.odds == null) {
                l.odds = f.odds[i];
                changed = true;
            } });
            done.add(f.id);
        }
    }
    await setStorageRecord({ ...(changed ? { parlay_placed_v1: book } : {}), [LEDGER_FIXES_KEY]: [...done] });
}
// 1110: removes slips with no legs (stubs a phone change to an already-removed
// slip used to leave behind, e.g. {id, sameFight: []}); they crashed My Bets.
async function dropLeglessSlips() {
    const rec = await getStorageRecord(['parlay_placed_v1']);
    const book = rec['parlay_placed_v1'];
    if (!book || typeof book !== 'object' || Array.isArray(book))
        return;
    const next = {};
    let dropped = 0;
    for (const [ev, list] of Object.entries(book)) {
        if (!Array.isArray(list)) {
            next[ev] = list;
            continue;
        }
        const keep = list.filter(p => p && typeof p === 'object' && Array.isArray(p.legs));
        dropped += list.length - keep.length;
        if (keep.length)
            next[ev] = keep;
    }
    if (!dropped)
        return;
    await setStorageRecord({ parlay_placed_v1: next });
    console.log(`[UFC] removed ${dropped} empty slip record(s) from the Parlay Ledger`);
}
async function runStartupMigrationIfNeeded() {
    const record = await getStorageRecord([STARTUP_MIGRATION_KEY]);
    const applied = String(record[STARTUP_MIGRATION_KEY] || '');
    if (applied === STARTUP_MIGRATION_VERSION)
        return;
    await StorageService.clearLines();
    await removeStorageKeys(['upcoming_ufc_card']);
    await setStorageRecord({ [STARTUP_MIGRATION_KEY]: STARTUP_MIGRATION_VERSION });
    console.log(`[UFC] Applied startup cache migration: ${STARTUP_MIGRATION_VERSION}`);
}
// ── AUTO-BACKUP ON STARTUP ────────────────────────────────────────────
// Silently saves a full chrome.storage.local snapshot to Downloads once
// per 24 hours. Prevents catastrophic data loss from Opera Remove+Re-add.
const AUTO_BACKUP_THROTTLE_KEY = '__autoBackupLastTs';
const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours
const AUTO_BACKUP_MIN_ARCHIVE = 10; // skip if archive has fewer than this many records
async function autoBackupOnStartup() {
    try {
        const allData = await new Promise((res) => chrome.storage.local.get(null, res));
        // Skip if storage is trivially small (post-wipe state)
        const archive = Array.isArray(allData.prop_archive_v1) ? allData.prop_archive_v1 : [];
        if (archive.length < AUTO_BACKUP_MIN_ARCHIVE) {
            console.log(`[UFC Auto-Backup] Skipped — only ${archive.length} archive records (min ${AUTO_BACKUP_MIN_ARCHIVE})`);
            return;
        }
        // Throttle: once per 24h
        const lastTs = typeof allData[AUTO_BACKUP_THROTTLE_KEY] === 'number' ? allData[AUTO_BACKUP_THROTTLE_KEY] : 0;
        if (Date.now() - lastTs < AUTO_BACKUP_INTERVAL_MS) {
            const hoursAgo = ((Date.now() - lastTs) / 3600000).toFixed(1);
            console.log(`[UFC Auto-Backup] Skipped — last backup was ${hoursAgo}h ago`);
            return;
        }
        // Build backup payload (same format as the manual 💾 Backup button)
        const { [AUTO_BACKUP_THROTTLE_KEY]: _omit, ...storageWithoutThrottle } = allData;
        const payload = JSON.stringify({
            __ufcBackup: true,
            version: 1,
            exportedAt: new Date().toISOString(),
            autoBackup: true,
            keyCount: Object.keys(storageWithoutThrottle).length,
            archiveCount: archive.length,
            storage: storageWithoutThrottle,
        });
        // Convert to data URL for chrome.downloads
        const dataUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(payload);
        const dateStr = new Date().toISOString().slice(0, 10); // 2026-04-16
        const filename = `ufc-auto-backup-${archive.length}rec-${dateStr}.json`;
        await new Promise((resolve, reject) => {
            chrome.downloads.download({ url: dataUrl, filename, conflictAction: 'overwrite', saveAs: false }, (downloadId) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                }
                else {
                    resolve();
                }
            });
        });
        // Record timestamp so we don't re-backup within 24h
        await setStorageRecord({ [AUTO_BACKUP_THROTTLE_KEY]: Date.now() });
        console.log(`[UFC Auto-Backup] Saved ${filename} (${archive.length} archive records, ${Object.keys(storageWithoutThrottle).length} keys)`);
    }
    catch (e) {
        console.error('[UFC Auto-Backup] Failed:', e);
    }
}
// ── RESTORE PERSISTED DATA ON STARTUP ──────────────────────────────────
(async () => {
    try {
        await runStartupMigrationIfNeeded();
        await applyLedgerFixes().catch(e => console.warn('[UFC] ledger fixes:', e));
        await dropLeglessSlips().catch(e => console.warn('[UFC] empty slips:', e));
        const lines = await StorageService.getLines();
        const normalizePersistedPlatform = async (platform) => {
            const payload = lines[platform];
            if (!payload?.fighters?.length)
                return;
            let changed = false;
            const normalizedFighters = payload.fighters.map((fighter) => {
                const normalized = normalizeFighterFightTimeLine(fighter);
                if (normalized !== fighter)
                    changed = true;
                return normalized;
            });
            if (!changed)
                return;
            lines[platform] = { ...payload, fighters: normalizedFighters };
            await StorageService.setLines(platform, normalizedFighters);
            console.log(`[UFC] Normalized persisted FT lines to minutes for ${platform}`);
        };
        await normalizePersistedPlatform('pick6');
        await normalizePersistedPlatform('underdog');
        await normalizePersistedPlatform('prizepicks');
        await normalizePersistedPlatform('draftkings_sportsbook');
        // 669: purge stored PrizePicks rows that aren't on the UFC card (an NFL
        // player's Fantasy Score got saved by the old DOM crawl). A real UFC row
        // dropped here comes back on the next league-filtered API pass.
        try {
            const pp = lines.prizepicks;
            if (pp?.fighters?.length) {
                const card = await fetchUpcomingUFCCard(false);
                if (card?.fighters?.length) {
                    const kept = pp.fighters.filter((f) => isOnCard(card, f));
                    if (kept.length < pp.fighters.length) {
                        console.log(`[UFC] Purged ${pp.fighters.length - kept.length} stored PrizePicks rows not on the UFC card`);
                        lines.prizepicks = { ...pp, fighters: kept };
                        await StorageService.setLines('prizepicks', kept);
                    }
                }
            }
        }
        catch (e) {
            console.warn('[UFC] PrizePicks non-UFC purge:', e);
        }
        if (lines.pick6)
            store.pick6 = lines.pick6;
        if (lines.underdog)
            store.underdog = lines.underdog;
        if (lines.prizepicks)
            store.prizepicks = lines.prizepicks;
        if (lines.draftkings_sportsbook)
            store.draftkings_sportsbook = lines.draftkings_sportsbook;
        console.log('[UFC] Restored persisted lines on startup');
        // Always seed hardcoded Betr lines on startup — this ensures the latest
        // hardcoded data is authoritative and clears stale opening-line baselines.
        // Manual user adjustments persist in lines_betr_manual_v1 and are applied
        // on top by the analyzer via applyBetrManualOverrides.
        await initializeBetrLines();
        await refreshFightOddsFromBestFightOdds('startup');
        void refreshDKMoneylinesFromApi('startup');
        void refreshDKFighterPropsFromApi('startup');
        void refreshDKRoundStartFromApi('startup');
        void refreshDKDistanceFromApi('startup');
        void refreshDKMethodOfVictoryFromApi('startup');
        void refreshDKRoundMethodFromApi('startup');
        void refreshDKTimeOfFinishFromApi('startup');
        // DK bet-handle fetch is manual-only (Auto-Fetch button) to avoid tab spam
        // ── Startup catch-up settle ─────────────────────────────────────────
        // If the browser was closed during the event, alarms never fired.
        // On startup: if an event is currently in progress (or ended < 28h ago)
        // and we still have unresolved archive records, settle immediately and
        // reschedule the live alarm so polling continues.
        try {
            const raw = await new Promise((res) => chrome.storage.local.get(['upcoming_ufc_card', 'prop_archive_v1'], res));
            const card = raw.upcoming_ufc_card;
            const archive = Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
            const unresolved = archive.filter(r => Number.isFinite(Number(r.line)) && Number(r.line) > 0 && !Number.isFinite(Number(r.result)));
            const nowTs = Date.now();
            if (card?.date && unresolved.length > 0) {
                const eventTs = parseEventDateMs(card.date);
                const liveEndTs = eventTs + LIVE_SETTLE_HOURS * 60 * 60 * 1000; // 556h: the card's whole day
                const settleEndTs = eventTs + 28 * 60 * 60 * 1000; // 28h after event start
                if (Number.isFinite(eventTs) && nowTs >= eventTs && nowTs < settleEndTs) {
                    console.log(`[UFC Settle] Startup catch-up: event "${card.event}" in window, ${unresolved.length} unresolved — settling now`);
                    // Immediate settle
                    runSettle().catch(e => console.error('[UFC Settle] Startup settle error:', e));
                    // Re-schedule live alarm if still within the live window
                    if (nowTs < liveEndTs) {
                        chrome.alarms.get(LIVE_SETTLE_ALARM, (existing) => {
                            if (!existing) {
                                chrome.alarms.create(LIVE_SETTLE_ALARM, { delayInMinutes: 5, periodInMinutes: 5 });
                                console.log('[UFC Settle] Live alarm rescheduled after startup catch-up');
                            }
                        });
                    }
                }
            }
            // 556k — Chrome can drop alarms on a restart; put the line refresh back (a no-op when it is there).
            if (card?.date && isCardDateUsable(card.date))
                void scheduleLineRefresh(card);
            // ── Stale pending outcomes auto-detect ─────────────────────────────────
            // Unresolved records from events older than the 28h live window — these
            // were never caught by the window-based catch-up above. Auto-settle once
            // and badge the icon so the user can see there are pending outcomes.
            const staleUnresolved = archive.filter((r) => Number.isFinite(Number(r.line)) && Number(r.line) > 0 &&
                !Number.isFinite(Number(r.result)) &&
                Date.parse(r.date) < nowTs - 28 * 60 * 60 * 1000);
            void updatePendingBadge();
            if (staleUnresolved.length > 0) {
                const staleEvents = [...new Set(staleUnresolved.map((r) => String(r.event)))];
                console.log(`[UFC Settle] ${staleUnresolved.length} stale unresolved props across [${staleEvents.join(', ')}] — auto-settling`);
                runSettle().catch(e => console.error('[UFC Settle] Stale auto-settle error:', e));
            }
        }
        catch (e) {
            console.error('[UFC Settle] Startup catch-up error:', e);
        }
        // Auto-backup runs last — after all data is restored and settled
        await autoBackupOnStartup();
    }
    catch (error) {
        console.error('[UFC] Failed to restore lines:', error);
    }
})();
// ── AUTO-SCRAPE ORCHESTRATION ──────────────────────────────────────────
// Opens tabs for each platform, triggers scraping, closes tabs
// NO HARDCODED PICK6 CATEGORY URL. There used to be one here, rotated by hand
// between category/46, /47 and /129 as DK moved things — and it went stale
// silently every time. On 2026-08-11 the constant read `category/129?sport=MMA`
// while the live board was plainly `?sport=UFC`: wrong category AND wrong sport
// param, so every auto-fetch hit "SOMETHING WENT WRONG" and Pick6 read `no data`
// for days. The replacement is `pick6_active_url` — the URL the content script
// was actually on when it saw a pickGroup, stamped with its event. Replay beats
// reconstruction; do not reintroduce a hand-maintained URL constant here.
const AUTO_SCRAPE_URLS = {
    pick6: [
        // The DEFAULT only. Verified live 2026-08-11: `?sport=UFC` renders the full UFC
        // board (fight chips + Significant Strikes / Takedowns tabs) with no category
        // and no pickGroup, and the scraper clicks stat tabs from there.
        //
        // Superseded at fetch time by `pick6_active_url` whenever one is cached for the
        // CURRENT card — see the replay block below. That is deliberate: the 2026-05-15
        // note here used to claim UFC lived at category/129?sport=MMA, and by 08-11 both
        // halves of that were wrong. A URL DK can rotate does not belong in source.
        CONFIG.platforms.pick6.url,
    ],
    underdog: [
        // Prioritize stat-specific pages first so SS/TD capture completes quickly.
        'https://app.underdogfantasy.com/pick-em/higher-lower/all/MMA?filter_id=8cbf8104-618b-435d-a5c5-ba71d8912a20&filter_type=PickemStat',
        'https://app.underdogfantasy.com/pick-em/higher-lower/all/MMA?filter_id=17cfbc8d-3c16-46b8-abc9-4ca34e546be4&filter_type=PickemStat',
        CONFIG.platforms.underdog.url,
        'https://app.underdogfantasy.com/pick-em/higher-lower/all/MMA',
    ],
    prizepicks: [
        'https://app.prizepicks.com/board',
    ],
    draftkings_sportsbook: [
        // Moneylines FIRST (category=fight-odds, no subcategory → preferML branch).
        // 2026-06-12: MLs were never scraped — this page was missing, so the odds
        // store only ever held (stale) BestFightOdds medians.
        'https://sportsbook.draftkings.com/leagues/mma/ufc?category=fight-odds',
        // SS/TD fighter props are NO LONGER HTML-scraped here — the ?nav_1= tab routing
        // kept breaking (2026-05-15, then again ~07-09 → "DK no data"). They now come from
        // the sportscontent JSON API via refreshDKFighterPropsFromApi (cat 1707 / sub
        // 19390 SS O/U + 19392 TD O/U), same robust path as the round/distance/ToF markets.
    ],
};
let autoScrapeInProgress = false;
function getUnderdogStatCoverage(fighters) {
    let fpCount = 0, ssCount = 0, tdCount = 0, ctrlCount = 0, allThreeCount = 0;
    for (const f of fighters) {
        if (f.line_fp != null)
            fpCount++;
        if (f.line_ss != null)
            ssCount++;
        if (f.line_td != null)
            tdCount++;
        if (f.line_ctrl != null)
            ctrlCount++;
        if (f.line_fp != null && f.line_ss != null && f.line_td != null)
            allThreeCount++;
    }
    return { total: fighters.length, fpCount, ssCount, tdCount, ctrlCount, allThreeCount };
}
function hasEnoughUnderdogStatCoverage(coverage, expectedFighters = 20) {
    // Require meaningful card breadth + cross-stat overlap before ending auto-fetch.
    const minTotal = Math.max(12, Math.floor(expectedFighters * 0.7));
    const minByStat = Math.max(6, Math.floor(minTotal * 0.45));
    const minAllThree = Math.max(4, Math.floor(minTotal * 0.3));
    return (coverage.total >= minTotal
        && coverage.fpCount >= minByStat
        && coverage.ssCount >= minByStat
        && coverage.tdCount >= minByStat
        && coverage.allThreeCount >= minAllThree);
}
async function shouldAttemptPick6Scrape() {
    // Pick6 now posts MMA FP/SS/TD reliably enough to always try during auto-fetch.
    return true;
}
function hasEnoughPick6StatCoverage(coverage, expectedFighters = 20) {
    const minTotal = Math.max(10, Math.floor(expectedFighters * 0.55));
    const minByStat = Math.max(4, Math.floor(minTotal * 0.35));
    const minAllThree = Math.max(2, Math.floor(minTotal * 0.16));
    return (coverage.total >= minTotal
        && coverage.fpCount >= minByStat
        && coverage.ssCount >= minByStat
        && coverage.tdCount >= minByStat
        && coverage.allThreeCount >= minAllThree);
}
function hasEnoughPrizePicksStatCoverage(coverage, expectedFighters = 20) {
    const minTotal = Math.max(8, Math.floor(expectedFighters * 0.45));
    const minByStat = Math.max(4, Math.floor(minTotal * 0.35));
    // PrizePicks boards can be thinner; require at least one of SS/TD with broad fighter coverage.
    return (coverage.total >= minTotal
        && coverage.fpCount >= minByStat
        && (coverage.ssCount >= minByStat || coverage.tdCount >= minByStat));
}
function parseUnderdogApiFighters(data) {
    const fighters = {};
    const linesRaw = data?.over_under_lines || {};
    const lines = Array.isArray(linesRaw) ? linesRaw : Object.values(linesRaw);
    const appearancesRaw = data?.appearances || {};
    const playersRaw = data?.players || {};
    const matchups = data?.over_under || data?.over_unders || data?.over_under_appearances || {};
    const appearancesArr = Array.isArray(appearancesRaw) ? appearancesRaw : Object.values(appearancesRaw);
    const playersArr = Array.isArray(playersRaw) ? playersRaw : Object.values(playersRaw);
    const appearanceById = new Map(appearancesArr
        .filter((a) => a?.id)
        .map((a) => [String(a.id), a]));
    const playerById = new Map(playersArr
        .filter((p) => p?.id)
        .map((p) => [String(p.id), p]));
    // Which class of line (standard 1x/1x vs priced alternate) each fighter currently
    // holds per stat - see the SS/TD/FT branch below. Keyed `name|stat`.
    const lineClassByKey = new Map();
    const appearancesByMatchId = new Map();
    for (const app of appearancesArr) {
        if (!app?.match_id || !app?.player_id)
            continue;
        const key = String(app.match_id);
        const bucket = appearancesByMatchId.get(key) || [];
        bucket.push(app);
        appearancesByMatchId.set(key, bucket);
    }
    for (const line of lines) {
        if (!line)
            continue;
        if (line.status && line.status !== 'active')
            continue;
        const statValue = parseFloat(String(line.stat_value ?? line.line_score ?? ''));
        if (!Number.isFinite(statValue) || statValue < 0)
            continue;
        const title = String(line.title
            || line.stat
            || line.stat_type
            || line.display_stat
            || line.over_under?.appearance_stat?.display_stat
            || line.over_under?.title
            || '').toLowerCase();
        // "(Combo)" props sum both fighters' totals — not an individual line. Skip so the
        // combined value can't clobber the real per-fighter stat (see PrizePicks parser).
        if (title.includes('combo'))
            continue;
        let lineType = null;
        // Body/Leg strike props get their own buckets (checked first; their titles don't
        // match the generic significant-strikes substring, but order keeps intent explicit).
        if (title.includes('strike') && title.includes('body'))
            lineType = 'ss_body';
        else if (title.includes('strike') && title.includes('leg'))
            lineType = 'ss_leg';
        else if (title.includes('significant strike') || title === 'significant strikes') {
            // Round-1-only variants (e.g. "Sig Strikes Rd 1", "Round 1 Significant Strikes")
            // get their own bucket so their (much lower) value can't overwrite the
            // total-fight SS line. Detect round-specificity before the generic branch.
            lineType = /\bround\b|\brd\.?\s*\d|\br\d\b/i.test(title) ? 'ss_r1' : 'ss';
        }
        // "Takedown Attempts" is a DIFFERENT prop from takedowns landed (attempts run 3.5-6.5
        // vs landed 0.5-2.5) — deliberately not fetched; without the guard it clobbered
        // line_td and spawned bogus TD unders (UFC 329: Basharat/Cortez/Saint-Denis).
        else if (title.includes('takedown') && !title.includes('def') && !title.includes('attempt'))
            lineType = 'td';
        else if (title.includes('fight time') || title.includes('fighttime') || title.includes('fight lasts') || title.includes('fight duration'))
            lineType = 'ft';
        else if (title.includes('fantasy') || title.includes(' pts') || title === 'fantasy points' || title === '')
            lineType = 'fp';
        if (!lineType)
            continue;
        const appearanceId = line.appearance_id
            || line.over_under?.appearance_stat?.appearance_id
            || line.over_under?.appearance_id
            || null;
        const app = appearanceId ? appearanceById.get(String(appearanceId)) || {} : {};
        const player = app?.player_id ? playerById.get(String(app.player_id)) || {} : {};
        const sport = String(player?.sport_id
            || app?.sport
            || app?.sport_id
            || app?.league
            || app?.league_name
            || '').toLowerCase();
        if (sport && !/ufc|mma/.test(sport))
            continue;
        const derivedName = `${player?.first_name || ''} ${player?.last_name || ''}`.trim();
        const name = (player?.full_name || player?.name || derivedName || '').trim();
        if (!name)
            continue;
        let opponent = null;
        const matchupId = app.over_under_id || line.over_under_id || line.over_under?.id;
        const mu = matchupId ? matchups[matchupId] : null;
        if (mu) {
            const ids = mu.over_under_appearance_ids || mu.appearance_ids || [];
            const otherAppId = Array.isArray(ids)
                ? ids.find((id) => String(id) !== String(appearanceId || ''))
                : null;
            if (otherAppId && appearanceById.has(String(otherAppId))) {
                const otherApp = appearanceById.get(String(otherAppId));
                const otherPlayer = otherApp?.player_id ? playerById.get(String(otherApp.player_id)) || {} : {};
                const otherName = `${otherPlayer?.first_name || ''} ${otherPlayer?.last_name || ''}`.trim();
                opponent = (otherPlayer?.full_name || otherPlayer?.name || otherName || null);
            }
        }
        else if (app?.match_id) {
            // v1 fallback: infer opponent from other appearance in same match.
            const peerApps = appearancesByMatchId.get(String(app.match_id)) || [];
            const otherApp = peerApps.find((a) => String(a?.id) !== String(app?.id || '')) || null;
            if (otherApp?.player_id) {
                const otherPlayer = playerById.get(String(otherApp.player_id)) || {};
                const otherName = `${otherPlayer?.first_name || ''} ${otherPlayer?.last_name || ''}`.trim();
                opponent = (otherPlayer?.full_name || otherPlayer?.name || otherName || null);
            }
        }
        if (!fighters[name]) {
            fighters[name] = {
                name,
                line_fp: null,
                line_ss: null,
                line_ss_r1: null,
                line_ss_body: null,
                line_ss_leg: null,
                line_td: null,
                line_ft: null,
                opponent: opponent || null,
                ss_over_odds: null,
                ss_under_odds: null,
                td_over_odds: null,
                td_under_odds: null,
                ft_over_odds: null,
                ft_under_odds: null,
                ud_ss_over_avail: null,
                ud_ss_under_avail: null,
                ud_td_over_avail: null,
                ud_td_under_avail: null,
                ud_ft_over_avail: null,
                ud_ft_under_avail: null,
                // Underdog's own per-side payout multipliers (1 = standard, else priced),
                // kept apart from *_over_odds because DK's American odds overwrite those.
                ud_ss_over_mult: null,
                ud_ss_under_mult: null,
                ud_td_over_mult: null,
                ud_td_under_mult: null,
                ud_ft_over_mult: null,
                ud_ft_under_mult: null,
            };
        }
        const normalizedStatValue = lineType === 'ft' ? normalizeFightTimeLineToMinutes(statValue) : statValue;
        const sideOdds = extractUnderdogSideOdds(line);
        const existing = fighters[name][`line_${lineType}`];
        if ((lineType === 'ss' || lineType === 'td' || lineType === 'ft') && normalizedStatValue != null) {
            // UD posts ALTERNATE lines beside the standard one - a round / a few strikes
            // lower or higher, PRICED (e.g. 0.83x / 1.13x) where the standard line pays
            // 1x / 1x - as separate over_under_lines entries. The FT slot was
            // last-write-wins, so whichever alt came last in the payload replaced the
            // standard line (UFC 331, 2026-09-17 16:42: four fighters' FT fell exactly one
            // round at once, Steveson to a 2.5-minute "line" at 0.83 / 1.13, while Betr
            // and PP never moved). SS/TD kept the HIGHEST value - which protects the
            // total-fight line from a per-round duplicate but would hand the slot to a
            // higher priced alt just the same. One rule for all three:
            //   1. a standard line always beats a priced one;
            //   2. inside a class, SS/TD keep the highest (the round-variant guard),
            //      FT keeps the first.
            // A skipped entry writes NOTHING - its odds and side flags belong to the
            // line that was not taken (the old SS/TD path fell through and let a skipped
            // duplicate's odds overwrite the kept line's).
            const isStandard = (o) => (o.overOdds == null || o.overOdds === 1) && (o.underOdds == null || o.underOdds === 1);
            const ck = `${name}|${lineType}`;
            const prev = lineClassByKey.get(ck);
            const cls = isStandard(sideOdds) ? 'standard' : 'priced';
            const take = existing == null
                || (prev === 'priced' && cls === 'standard')
                || (prev === cls && lineType !== 'ft' && normalizedStatValue > existing);
            if (!take) {
                if (opponent)
                    fighters[name].opponent = opponent;
                continue;
            }
            fighters[name][`line_${lineType}`] = normalizedStatValue;
            lineClassByKey.set(ck, cls);
        }
        else {
            fighters[name][`line_${lineType}`] = normalizedStatValue;
        }
        // UD pick-em is one-sided for many props (only Higher button shows when the
        // Lower side isn't offered). Track which side UD actually surfaced so the
        // analyzer's Best Picks filter can drop UD-tagged candidates whose side
        // isn't tappable. true = UD offered this side, false = UD has the line but
        // didn't offer this side, null = no UD line for this stat at all.
        if (lineType === 'ss') {
            if (sideOdds.overOdds != null)
                fighters[name].ss_over_odds = sideOdds.overOdds;
            if (sideOdds.underOdds != null)
                fighters[name].ss_under_odds = sideOdds.underOdds;
            fighters[name].ud_ss_over_avail = sideOdds.overOdds != null;
            fighters[name].ud_ss_under_avail = sideOdds.underOdds != null;
            fighters[name].ud_ss_over_mult = sideOdds.overOdds;
            fighters[name].ud_ss_under_mult = sideOdds.underOdds;
        }
        else if (lineType === 'td') {
            if (sideOdds.overOdds != null)
                fighters[name].td_over_odds = sideOdds.overOdds;
            if (sideOdds.underOdds != null)
                fighters[name].td_under_odds = sideOdds.underOdds;
            fighters[name].ud_td_over_avail = sideOdds.overOdds != null;
            fighters[name].ud_td_under_avail = sideOdds.underOdds != null;
            fighters[name].ud_td_over_mult = sideOdds.overOdds;
            fighters[name].ud_td_under_mult = sideOdds.underOdds;
        }
        else if (lineType === 'ft') {
            if (sideOdds.overOdds != null)
                fighters[name].ft_over_odds = sideOdds.overOdds;
            if (sideOdds.underOdds != null)
                fighters[name].ft_under_odds = sideOdds.underOdds;
            fighters[name].ud_ft_over_avail = sideOdds.overOdds != null;
            fighters[name].ud_ft_under_avail = sideOdds.underOdds != null;
            fighters[name].ud_ft_over_mult = sideOdds.overOdds;
            fighters[name].ud_ft_under_mult = sideOdds.underOdds;
        }
        if (opponent)
            fighters[name].opponent = opponent;
    }
    return Object.values(fighters).filter((f) => f.line_fp != null || f.line_ss != null || f.line_ss_r1 != null || f.line_ss_body != null || f.line_ss_leg != null || f.line_td != null || f.line_ft != null);
}
async function fetchUnderdogFromBackground() {
    const endpoints = CONFIG.api.underdog || [];
    let mergedFighters = store.underdog?.fighters || [];
    // Every fighter record parsed from ANY endpoint this pass. UD's board is a single
    // authoritative snapshot per endpoint, so the union of a pass is the full set of
    // lines UD still offers — anything stored outside it has been taken down.
    const freshThisPass = [];
    const starts = []; // 556k
    for (const url of endpoints) {
        let parsedAny = false;
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const timeoutMs = 18000 + (attempt - 1) * 6000;
                const res = await fetch(url, { credentials: 'include', signal: AbortSignal.timeout(timeoutMs) });
                if (!res.ok)
                    continue;
                const data = await res.json();
                starts.push(...startsFromUnderdog(data));
                const fighters = parseUnderdogApiFighters(data);
                if (!fighters.length)
                    continue;
                freshThisPass.push(...fighters);
                mergedFighters = mergeOrReplaceFighters(mergedFighters, fighters, 'underdog');
                const coverage = getUnderdogStatCoverage(mergedFighters);
                console.log(`[UFC Auto-Scrape] underdog API endpoint: ${url} (try ${attempt}) → fighters=${coverage.total}, fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount}, all3=${coverage.allThreeCount}`);
                parsedAny = true;
                break;
            }
            catch (e) {
                console.warn(`[UFC Auto-Scrape] underdog API failed for endpoint (try ${attempt}):`, url, e);
                await new Promise((r) => setTimeout(r, 450 * attempt));
            }
        }
        if (!parsedAny) {
            console.warn('[UFC Auto-Scrape] underdog API gave no usable fighters for endpoint:', url);
        }
    }
    await noteFightStarts('ud', starts);
    // Reconcile ONCE, against the union of the whole pass — never per endpoint, or a
    // v1 payload that is a subset of v2 would clear what v2 had just confirmed.
    if (freshThisPass.length) {
        reconcileRemovals(mergedFighters, freshThisPass, 'underdog');
        mergedFighters = mergedFighters.filter(hasAnyReconcilableLine);
    }
    // A pass that parsed NOTHING must not rewrite the store. It used to: mergedFighters
    // still held the previous contents, so a total fetch failure re-stamped capturedAt and
    // re-ran archivePlatformPropLines — which is how PrizePicks displayed "4m old" while
    // holding the previous day's DWCS card, and how those dead rows kept being re-archived
    // into prop_archive_v1 on every pass. Keeping the old capturedAt reports the staleness
    // honestly; the stored lines are untouched either way.
    if (mergedFighters.length && freshThisPass.length) {
        store.underdog = { fighters: mergedFighters, capturedAt: Date.now() };
        await StorageService.setLines('underdog', mergedFighters);
        await archivePlatformPropLines('underdog', mergedFighters);
        notifyAnalyzerTabs({ type: 'LINES_UPDATED', platform: 'underdog', count: mergedFighters.length });
    }
    return getUnderdogStatCoverage(mergedFighters);
}
function parsePrizePicksApiFighters(data) {
    const fighters = {};
    const projections = Array.isArray(data?.data) ? data.data : [];
    const included = Array.isArray(data?.included) ? data.included : [];
    const playerById = new Map();
    const leagueById = new Map();
    for (const inc of included) {
        if (!inc?.id)
            continue;
        if (inc.type === 'new_player' || inc.type === 'player') {
            playerById.set(String(inc.id), inc);
        }
        else if (inc.type === 'league') {
            const leagueName = String(inc?.attributes?.name
                || inc?.attributes?.display_name
                || inc?.attributes?.abbreviation
                || '').trim();
            leagueById.set(String(inc.id), leagueName);
        }
    }
    const upsert = (name, type, value, opponent = null) => {
        if (!fighters[name])
            fighters[name] = { name, line_fp: null, line_ss: null, line_ss_r1: null, line_ss_body: null, line_ss_leg: null, line_td: null, line_ft: null, line_ctrl: null, line_kd: null, kd_under_available: null, opponent };
        const normalized = type === 'ft' ? normalizeFightTimeLineToMinutes(value) : value;
        // For SS and TD, keep the highest value seen — standard total-fight lines are always
        // greater than any round-specific duplicate that may slip through. (ss_r1 is its own
        // bucket and isn't subject to this dedup.)
        const existing = fighters[name][`line_${type}`];
        if ((type === 'ss' || type === 'td') && normalized != null && existing != null && normalized < existing) {
            // skip — existing value is higher (more likely to be the correct total-fight line)
        }
        else {
            fighters[name][`line_${type}`] = normalized;
        }
        if (opponent && !fighters[name].opponent)
            fighters[name].opponent = opponent;
    };
    for (const p of projections) {
        if (!p || p.type !== 'projection')
            continue;
        const attrs = p.attributes || {};
        // Keep only MMA/UFC projections from the board payload.
        const leagueRelId = p.relationships?.league?.data?.id ? String(p.relationships.league.data.id) : '';
        const leagueName = String(leagueById.get(leagueRelId) || '').toLowerCase();
        if (!/\bmma\b|\bufc\b/.test(leagueName))
            continue;
        const oddsType = String(attrs.odds_type || attrs.projection_type || '').toLowerCase();
        const isStandard = !oddsType || oddsType === 'standard';
        const stat = String(attrs.stat_type || '').toLowerCase();
        const isKd = stat.includes('knockdown');
        // Only keep standard base lines — skip demon (boosted) and goblin (easier) variants.
        // EXCEPT Knockdowns: PP posts many KD cards as demons (More-only, non-standard payout)
        // and only some fighters get the standard both-sides card. We capture ALL KD lines so
        // the card can display them, and record odds_type as the both-sides signal —
        // standard = More+Less offered, demon/goblin = More-only (Best Picks gates on it).
        if (!isStandard && !isKd)
            continue;
        // PrizePicks "(Combo)" props sum BOTH fighters' totals into one line (e.g.
        // "Significant Strikes (Combo)" ≈ fighterA SS + fighterB SS), so they're not an
        // individual fighter's line. Without this skip the combo's higher value matches
        // `includes('significant strike')` and clobbers the real per-fighter SS line via
        // upsert (observed: Bo Nickal SS captured as 49.5 = 28.5 + Daukaus 20.5).
        if (stat.includes('combo'))
            continue;
        const isRound1 = /\brd\s*1\b|\bround\s*1\b|\br1\b|\b1st\s*round\b/.test(stat);
        let lineType = null;
        // Body/Leg strike props get their own buckets (checked before the generic SS branch).
        if (stat.includes('strike') && stat.includes('body'))
            lineType = 'ss_body';
        else if (stat.includes('strike') && stat.includes('leg'))
            lineType = 'ss_leg';
        else if (stat.includes('significant strike'))
            lineType = isRound1 ? 'ss_r1' : 'ss';
        // Guard vs "Takedown Attempts" (different prop; not fetched — see UD parser note).
        else if (stat.includes('takedown') && !stat.includes('attempt'))
            lineType = 'td';
        // NOTE: 'rounds'/'total rounds' is a DISTINCT prop denominated in ROUNDS, not the
        // minutes-based "Fight Time (Mins)" line the FT model wants. It used to map here too
        // and would clobber the real Fight Time line via upsert (observed: Conor McGregor's
        // real 24.99-min line overwritten by his "Total Rounds" 2.5 → 12.5). Excluded so the
        // minutes-denominated line always wins.
        else if (stat.includes('fight time') || stat.includes('fighttime') || stat.includes('fight duration'))
            lineType = 'ft';
        // 545b: Control Time. PP posts it with both More and Less (Pick6 is More-only), but
        // it was never parsed, so no PP CTRL line reached the analyzer or the archive.
        else if (stat.includes('control'))
            lineType = 'ctrl';
        else if (isKd)
            lineType = 'kd';
        else if (stat.includes('fantasy score') || stat.includes('fantasy points'))
            lineType = 'fp';
        if (!lineType)
            continue;
        let line = parseFloat(String(attrs.line_score ?? ''));
        if (!Number.isFinite(line) || line < 0)
            continue;
        // Control is stored in minutes (like Pick6); a seconds-denominated line is converted.
        if (lineType === 'ctrl' && (stat.includes('sec') || line > 25))
            line = line / 60;
        if (lineType === 'ctrl' && line > 25)
            continue;
        // Knockdown lines are tightly bounded (0.5, occasionally 1.5) — reject anything else.
        if (lineType === 'kd' && line >= 5)
            continue;
        const playerRelId = p.relationships?.new_player?.data?.id
            || p.relationships?.player?.data?.id
            || null;
        const player = playerRelId ? playerById.get(String(playerRelId)) : null;
        // `attrs.description` is the OPPONENT (see below), never this fighter — using
        // it as a name fallback files the line under the wrong fighter entirely. Fall
        // back to display_name instead, which is the same person.
        const rawName = String(player?.attributes?.name
            || player?.attributes?.display_name
            || '').trim();
        // Skip team/game descriptors and keep likely fighter names only.
        const name = rawName.replace(/\s*-\s*[A-Z]$/i, '').trim();
        if (!name || name.split(' ').length < 2 || /\d/.test(name))
            continue;
        // PrizePicks carries the opponent on the PROJECTION as `description`, not on
        // the player record — `new_player.attributes` has no `opponent` field at all,
        // which is why the old read returned null on 18 of 18 rows and left PrizePicks
        // invisible to the v21 stale-opponent guard.
        //
        // Verified against the live payload 2026-08-07: the Jessie Rosas Significant
        // Strikes projection (line_score 26.5) carries description "Miles Johns", and
        // PP's own board renders that card as "Jessie Rosas vs Miles Johns · 26.5".
        // PP models each fighter as their own one-person "team" (team: "Jessie Rosas",
        // event_type: "team"), so description is the opposing side = the opponent.
        //
        // Same 2-word / no-digit guard as before: a malformed or team-style descriptor
        // yields null, and the stale-opponent guard fails open on null.
        const opponentRaw = String(attrs.description || player?.attributes?.opponent || '').trim();
        const opponent = opponentRaw && opponentRaw.split(/\s+/).length >= 2 && !/\d/.test(opponentRaw)
            ? opponentRaw
            : null;
        if (lineType === 'kd') {
            // A fighter can have BOTH a standard KD card (More+Less) and demon/goblin variants.
            // The standard card's line wins; the flag records whether Less exists at all.
            const cur = fighters[name];
            if (!cur || cur.line_kd == null || (isStandard && cur.kd_under_available !== true)) {
                upsert(name, 'kd', line, opponent);
                fighters[name].kd_under_available = isStandard;
            }
        }
        else {
            upsert(name, lineType, line, opponent);
        }
    }
    return Object.values(fighters).filter((f) => f.line_fp != null || f.line_ss != null || f.line_ss_r1 != null || f.line_ss_body != null || f.line_ss_leg != null || f.line_td != null || f.line_ft != null || f.line_ctrl != null || f.line_kd != null);
}
/**
 * Reconcile REMOVALS for a platform whose scrape is a single authoritative snapshot.
 *
 * mergeFighters merges "only non-null properties to avoid nulls overwriting existing
 * values". That is correct for a platform scraped in PIECES — DK posts props
 * progressively, and Pick6 runs several tabs whose payloads each carry a subset (the
 * 2026-07-31 bug where TD and CTRL never coexisted). Under that rule a line can be
 * added or changed but NEVER removed.
 *
 * PrizePicks and Underdog are not scraped in pieces: one API call returns the whole
 * board, and UD's parser additionally drops any line whose status is not 'active'. So
 * when either takes a line down, the stored copy outlives it forever. Observed
 * 2026-08-21 on PP — a Fantasy line of 63.55 posted against Marquel Mederos, then
 * corrected onto Mason Jones. The analyzer kept Mederos at 63.55 through repeated
 * auto-fetches and went on generating a lean ("UNDER FP 63.55 @ PrizePicks") against a
 * line that no longer existed anywhere. UD carried the identical latent defect and was
 * brought onto this path 2026-08-25.
 *
 * ONLY these two. pick6 and draftkings_sportsbook are scraped in pieces and MUST keep
 * the merge-don't-clear rule.
 *
 * Guarded so a broken scrape cannot wipe real data: a stat is only reconciled if the
 * fresh payload returned at least one line for it. If PP's FP parse comes back empty
 * — the failure mode this whole merge-don't-clear rule exists to protect against —
 * nothing is cleared.
 */
const RECONCILABLE_LINE_FIELDS = [
    ['line_fp', ['fp_under_available']],
    ['line_ss', ['ss_under_available', 'ss_over_odds', 'ss_under_odds', 'ud_ss_over_avail', 'ud_ss_under_avail', 'ud_ss_over_mult', 'ud_ss_under_mult']],
    ['line_ss_r1', []],
    ['line_ss_body', []],
    ['line_ss_leg', []],
    ['line_td', ['td_under_available', 'td_over_odds', 'td_under_odds', 'ud_td_over_avail', 'ud_td_under_avail', 'ud_td_over_mult', 'ud_td_under_mult']],
    ['line_ft', ['ft_over_odds', 'ft_under_odds', 'ud_ft_over_avail', 'ud_ft_under_avail', 'ud_ft_over_mult', 'ud_ft_under_mult']],
    ['line_kd', ['kd_under_available']],
    ['line_ctrl', ['ctrl_under_available']],
];
/** Does this record still carry any line at all? Both parsers filter on exactly this
 *  before returning, so it is the standing invariant for a stored record. Reconcile is
 *  the only thing that can break it — nulling a fighter's last line leaves an empty
 *  shell that still counts toward the platform's line badge. */
function hasAnyReconcilableLine(f) {
    return RECONCILABLE_LINE_FIELDS.some(([field]) => f?.[field] != null);
}
function reconcileRemovals(merged, incoming, platform) {
    // UNION, not last-wins. Both reconciled platforms poll SEVERAL endpoints per pass
    // (UD v2 then v1; PP per_page=250 then default paging), and a later endpoint can
    // legitimately return a subset. Folding duplicates so a non-null from ANY endpoint
    // survives is what stops endpoint 2 from clearing what endpoint 1 just confirmed.
    const freshByName = new Map();
    for (const f of incoming || []) {
        const k = normalizeFighterName(f?.name);
        if (!k)
            continue;
        const prev = freshByName.get(k);
        if (!prev) {
            freshByName.set(k, { ...f });
            continue;
        }
        for (const [field] of RECONCILABLE_LINE_FIELDS) {
            if (prev[field] == null && f[field] != null)
                prev[field] = f[field];
        }
    }
    // Only stats the fresh payload actually speaks to are eligible.
    const covered = new Set();
    for (const [field] of RECONCILABLE_LINE_FIELDS) {
        if ((incoming || []).some((f) => f?.[field] != null))
            covered.add(field);
    }
    if (!covered.size)
        return 0;
    let cleared = 0;
    for (const f of merged || []) {
        const k = normalizeFighterName(f?.name);
        const fresh = k ? freshByName.get(k) : null;
        for (const [field, companions] of RECONCILABLE_LINE_FIELDS) {
            if (!covered.has(field))
                continue;
            if (f[field] == null)
                continue;
            if (fresh && fresh[field] != null)
                continue; // still on the board
            f[field] = null;
            // Everything derived FROM that line goes with it — side-availability flags and
            // per-side odds alike. Underdog is the reason this is a list: it carries
            // ud_<stat>_over/under_avail plus <stat>_over/under_odds, and a stale avail flag
            // keeps a dead line tappable in Best Picks even after the line itself is gone.
            for (const c of companions)
                f[c] = null;
            cleared++;
        }
    }
    if (cleared) {
        console.warn(`[UFC] ${platform}: cleared ${cleared} line(s) the board no longer offers`);
    }
    return cleared;
}
/**
 * Betr Picks — GraphQL, no auth needed for the public board.
 *
 * Contract learned from the live schema + the user's own DFS notifier, which has
 * been polling this endpoint in production:
 *  • UFC events arrive as TeamVersusEvent → teams → players. (IndividualVersusEvent
 *    exists in the schema but UFC does not use it — querying that shape returns an
 *    empty list with no error.)
 *  • ASK ONLY FOR FIELDS WE READ. Betr declares much of its schema non-null, so one
 *    null record bubbles up and nulls the WHOLE response — on 2026-08-27 a team with
 *    a null id killed their board for three hours. Every field below is consumed.
 *  • Origin/Referer must be set; the endpoint is picky about unattributed callers.
 *  • `errors` alongside `data` is a PARTIAL board and is worth keeping. Only a null
 *    `data` is a failed poll.
 *  • Betr 401s under heavy polling — this runs once per auto-fetch, never in a loop.
 */
const BETR_GRAPHQL_ENDPOINT = 'https://api.fantasy.betr.app/graphql';
const BETR_LEAGUE_QUERY = `query LeagueUpcomingEvents($league: League!) {
  getUpcomingEventsV2(league: $league) {
    id name date status
    ... on TeamVersusEvent {
      teams {
        players {
          id firstName lastName
          projections {
            marketStatus type label key value nonRegularValue
            allowedOptions { outcome }
          }
        }
      }
    }
  }
}`;
/** Projection types whose REAL line is nonRegularValue rather than value. Mirrors the
 *  app's own getPickInfo: nonRegularProjectionTypes.includes(type) ? nonRegularValue :
 *  value. Boosted/anchor/nuke/free-pick props are priced on the non-regular field, so
 *  reading `value` there posts a line the book is not offering. */
const BETR_NON_REGULAR_TYPES = new Set(['BOOSTED', 'ANCHOR', 'NUKE', 'FREE_PICK', 'SPECIAL_INCREASED', 'SPECIAL_DECREASED']);
function parseBetrGraphQLFighters(data) {
    const out = {};
    const events = Array.isArray(data?.getUpcomingEventsV2) ? data.getUpcomingEventsV2 : [];
    for (const ev of events) {
        if (ev?.status === 'FINISHED')
            continue;
        for (const team of ev?.teams || []) {
            for (const p of team?.players || []) {
                const name = `${p?.firstName || ''} ${p?.lastName || ''}`.trim();
                if (!name)
                    continue;
                if (!out[name]) {
                    out[name] = {
                        name, opponent: null,
                        line_fp: null, line_ss: null, line_td: null, line_ft: null,
                        betr_fp_over_avail: null, betr_fp_under_avail: null,
                        betr_ss_over_avail: null, betr_ss_under_avail: null,
                        betr_td_over_avail: null, betr_td_under_avail: null,
                        betr_ft_over_avail: null, betr_ft_under_avail: null,
                    };
                }
                const rec = out[name];
                for (const pr of p?.projections || []) {
                    if (pr?.marketStatus && pr.marketStatus !== 'OPENED')
                        continue;
                    const outcomes = (pr?.allowedOptions || []).map((o) => String(o?.outcome || '').toUpperCase());
                    const over = outcomes.includes('MORE');
                    const under = outcomes.includes('LESS');
                    const raw = BETR_NON_REGULAR_TYPES.has(String(pr?.type || '').toUpperCase())
                        ? pr?.nonRegularValue
                        : pr?.value;
                    const v = Number(raw);
                    if (!Number.isFinite(v) || v <= 0)
                        continue;
                    switch (String(pr?.key || '').toUpperCase()) {
                        case 'FANTASY_POINTS':
                            rec.line_fp = v;
                            rec.betr_fp_over_avail = over;
                            rec.betr_fp_under_avail = under;
                            break;
                        case 'SIG_STRIKES':
                            rec.line_ss = v;
                            rec.betr_ss_over_avail = over;
                            rec.betr_ss_under_avail = under;
                            break;
                        case 'TAKEDOWNS':
                            rec.line_td = v;
                            rec.betr_td_over_avail = over;
                            rec.betr_td_under_avail = under;
                            break;
                        case 'FIGHT_TIME':
                            rec.line_ft = v;
                            rec.betr_ft_over_avail = over;
                            rec.betr_ft_under_avail = under;
                            break;
                        default: break; // DECISION_WIN / FINISHES / KNOCKOUTS etc. are not analyzer stats
                    }
                }
            }
        }
        // Opponent from the other side of the same event — Betr has no opponent field.
        const names = [];
        for (const team of ev?.teams || [])
            for (const p of team?.players || []) {
                const n = `${p?.firstName || ''} ${p?.lastName || ''}`.trim();
                if (n)
                    names.push(n);
            }
        if (names.length === 2) {
            if (out[names[0]])
                out[names[0]].opponent = names[1];
            if (out[names[1]])
                out[names[1]].opponent = names[0];
        }
    }
    return Object.values(out).filter((f) => f.line_fp != null || f.line_ss != null || f.line_td != null || f.line_ft != null);
}
/**
 * Betr's GraphQL API began answering 401 on 2026-09-10. It authenticates with an
 * `Authorization` header carrying a RAW JWT — no `Bearer ` prefix — plus
 * `Channel: WEB`. Confirmed against the real request the page makes.
 *
 * `credentials: 'include'` does NOT work here and was tested first: the session
 * is a bearer token held by the page, not a cookie the worker can send. Both
 * present as an identical 401 from outside, which is why that was measured
 * rather than assumed (snippets/2026-09-10_betr_auth_probe.js).
 *
 * RULES THIS FUNCTION KEEPS, because it handles a credential for a funded
 * betting account:
 *  · the token is NEVER written to chrome.storage, and never returned to any
 *    caller that persists it. It lives in a local for the duration of one fetch.
 *  · it is NEVER logged. Only its expiry and whether one was found are logged.
 *  · it is re-read on EVERY fetch rather than cached, so an expired or rotated
 *    token self-heals on the next run instead of pinning a dead session.
 *
 * Scans for a JWT-SHAPED value rather than a known key name. Betr can rename
 * their storage key without warning and a hardcoded name would fail silently —
 * which is exactly the class of bug this whole investigation started as.
 */
async function readBetrAuthToken() {
    let tabs = [];
    try {
        tabs = await chrome.tabs.query({ url: 'https://picks.betr.app/*' });
    }
    catch (e) {
        return { token: null, reason: `tab query failed: ${String(e)}` };
    }
    let tab = tabs.find((t) => typeof t.id === 'number');
    // OPEN OUR OWN TAB IF THERE IS NONE. The first cut required the user to keep
    // picks.betr.app open, which is unworkable: AUTO-FETCH itself opens and closes
    // tabs for Pick6 and DraftKings, so the user's Betr tab can be gone by the
    // time this runs — which is exactly what happened on the first live test.
    //
    // Opened in the BACKGROUND (active:false) so it never steals focus mid-scrape,
    // and closed in a finally so it cannot leak a tab on any error path. Same
    // pattern the other platforms already use.
    let openedTabId = null;
    if (!tab?.id) {
        try {
            const created = await chrome.tabs.create({ url: 'https://picks.betr.app/picks/home/UFC', active: false });
            if (typeof created.id !== 'number') {
                return { token: null, reason: 'could not open a picks.betr.app tab' };
            }
            openedTabId = created.id;
            tab = created;
            // The token is written by the app's own bootstrap, so the page has to get
            // far enough to run it. Poll for the tab to finish loading rather than
            // sleeping a fixed amount, which is either too short or wasted time.
            const deadline = Date.now() + 12000;
            for (;;) {
                if (Date.now() > deadline)
                    break;
                await new Promise((r) => setTimeout(r, 400));
                try {
                    const t = await chrome.tabs.get(openedTabId);
                    if (t.status === 'complete')
                        break;
                }
                catch {
                    break;
                }
            }
            // Even at 'complete' the auth bootstrap can land a beat later.
            await new Promise((r) => setTimeout(r, 800));
        }
        catch (e) {
            return { token: null, reason: `could not open a picks.betr.app tab: ${String(e)}` };
        }
    }
    try {
        return await readBetrTokenFromTab(tab.id);
    }
    finally {
        if (openedTabId !== null) {
            try {
                await chrome.tabs.remove(openedTabId);
            }
            catch { /* already gone */ }
        }
    }
}
/** The injection half, split out so the tab-lifecycle wrapper above can use a
 *  finally and still return the result. */
async function readBetrTokenFromTab(tabId) {
    let injected = [];
    try {
        injected = await chrome.scripting.executeScript({
            target: { tabId },
            // ISOLATED (the default) still sees the page's localStorage, because
            // storage is per-ORIGIN and not per-world. No need for MAIN, which would
            // expose the page's JS to us and us to it for no benefit.
            func: () => {
                const JWT = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
                const found = [];
                const consider = (v, depth) => {
                    if (found.length > 8 || depth > 4)
                        return;
                    if (typeof v === 'string') {
                        if (JWT.test(v)) {
                            found.push(v);
                            return;
                        }
                        if (v.startsWith('{') || v.startsWith('[')) {
                            try {
                                consider(JSON.parse(v), depth + 1);
                            }
                            catch { /* not JSON */ }
                        }
                        return;
                    }
                    if (v && typeof v === 'object') {
                        for (const inner of Object.values(v))
                            consider(inner, depth + 1);
                    }
                };
                for (const store of [localStorage, sessionStorage]) {
                    for (let i = 0; i < store.length; i++) {
                        const k = store.key(i);
                        if (!k)
                            continue;
                        consider(store.getItem(k), 0);
                    }
                }
                if (!found.length)
                    return null;
                // Prefer the token with the LATEST expiry: an app can hold both an
                // access and a refresh token, and the short-lived one is the API's.
                // Ties and unparseable payloads fall back to first-found.
                let best = found[0], bestExp = -1;
                for (const t of found) {
                    try {
                        const payload = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
                        const exp = Number(payload?.exp);
                        if (Number.isFinite(exp) && exp > bestExp) {
                            best = t;
                            bestExp = exp;
                        }
                    }
                    catch { /* opaque payload — keep first-found */ }
                }
                return best;
            },
        });
    }
    catch (e) {
        return { token: null, reason: `injection failed: ${String(e)}` };
    }
    const token = injected?.[0]?.result ?? null;
    if (!token)
        return { token: null, reason: 'no JWT found in that tab — are you logged in to Betr?' };
    // Expiry is checked HERE so an expired session produces an actionable message
    // instead of another anonymous 401 — the failure mode that started this.
    try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        const exp = Number(payload?.exp);
        if (Number.isFinite(exp) && exp * 1000 < Date.now()) {
            return { token: null, reason: `token expired ${new Date(exp * 1000).toISOString()} — reload picks.betr.app` };
        }
        if (Number.isFinite(exp)) {
            const mins = Math.round((exp * 1000 - Date.now()) / 60000);
            return { token, reason: `valid, expires in ~${mins}m` };
        }
    }
    catch { /* opaque payload — use it and let the API decide */ }
    return { token, reason: 'valid (opaque payload)' };
}
async function fetchBetrFromBackground() {
    let mergedFighters = store.betr?.fighters || [];
    let fresh = [];
    let partial = false;
    // Read fresh every pass — see readBetrAuthToken. Never cached, never stored.
    const auth = await readBetrAuthToken();
    if (!auth.token) {
        console.warn(`[UFC Auto-Scrape] betr: NOT AUTHENTICATED — ${auth.reason}`);
        console.warn('[UFC Auto-Scrape] betr: open picks.betr.app in a tab and re-run AUTO-FETCH. '
            + 'The manual store (lines_betr_manual_v1) stays the fallback until then.');
        return getUnderdogStatCoverage(mergedFighters);
    }
    console.log(`[UFC Auto-Scrape] betr: auth token found — ${auth.reason}`);
    try {
        const res = await fetch(BETR_GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                // RAW JWT, no 'Bearer ' prefix — that is what the page sends, verified
                // against the live request. Prefixing it produces another 401.
                Authorization: auth.token,
                Channel: 'WEB',
                Origin: 'https://picks.betr.app',
                Referer: 'https://picks.betr.app/',
            },
            body: JSON.stringify({ query: BETR_LEAGUE_QUERY, variables: { league: 'UFC' } }),
            signal: AbortSignal.timeout(15000),
        });
        const body = await res.json();
        if (!body?.data) {
            // 401 here means the token was present but rejected: rotated, revoked, or
            // scoped to something else. Say so, because the bare status is what made
            // this take a full session to diagnose the first time.
            if (res.status === 401) {
                console.warn('[UFC Auto-Scrape] betr: 401 WITH a token — it was rejected. '
                    + 'Log out and back in on picks.betr.app, then re-run AUTO-FETCH.');
            }
            else {
                console.warn('[UFC Auto-Scrape] betr: no data —', body?.errors?.[0]?.message || res.status);
            }
            return getUnderdogStatCoverage(mergedFighters);
        }
        if (body.errors?.length) {
            partial = true;
            console.warn(`[UFC Auto-Scrape] betr: PARTIAL board — ${String(body.errors[0]?.message).slice(0, 140)}`);
        }
        fresh = parseBetrGraphQLFighters(body.data);
        console.log(`[UFC Auto-Scrape] betr GraphQL -> ${fresh.length} fighters`);
    }
    catch (e) {
        console.warn('[UFC Auto-Scrape] betr fetch failed:', e);
        return getUnderdogStatCoverage(mergedFighters);
    }
    if (!fresh.length)
        return getUnderdogStatCoverage(mergedFighters);
    mergedFighters = mergeOrReplaceFighters(mergedFighters, fresh, 'betr');
    // Betr's board is one query for the whole league, so absence is a genuine take-down —
    // same treatment as UD/PP. NOT on a partial board: a bubbled null there means the
    // response is missing records that still exist, and reconciling would delete them.
    if (!partial) {
        reconcileRemovals(mergedFighters, fresh, 'betr');
        mergedFighters = mergedFighters.filter(hasAnyReconcilableLine);
    }
    if (mergedFighters.length) {
        store.betr = { fighters: mergedFighters, capturedAt: Date.now() };
        await StorageService.setLines('betr', mergedFighters);
        await archivePlatformPropLines('betr', mergedFighters);
        notifyAnalyzerTabs({ type: 'LINES_UPDATED', platform: 'betr', count: mergedFighters.length });
    }
    return getUnderdogStatCoverage(mergedFighters);
}
async function fetchPrizePicksFromBackground() {
    const endpoints = [
        'https://api.prizepicks.com/projections?per_page=250&single_stat=false',
        'https://api.prizepicks.com/projections?single_stat=false',
    ];
    let mergedFighters = store.prizepicks?.fighters || [];
    const freshThisPass = [];
    for (const url of endpoints) {
        try {
            const res = await fetch(url, {
                signal: AbortSignal.timeout(15000),
                headers: {
                    accept: 'application/json',
                },
            });
            if (!res.ok)
                continue;
            const data = await res.json();
            await noteFightStarts('pp', startsFromPrizePicks(data));
            const fighters = parsePrizePicksApiFighters(data);
            if (!fighters.length)
                continue;
            freshThisPass.push(...fighters);
            mergedFighters = mergeOrReplaceFighters(mergedFighters, fighters, 'prizepicks');
            const coverage = getUnderdogStatCoverage(mergedFighters);
            console.log(`[UFC Auto-Scrape] prizepicks API endpoint: ${url} -> fighters=${coverage.total}, fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount}, all3=${coverage.allThreeCount}`);
        }
        catch (e) {
            console.warn('[UFC Auto-Scrape] prizepicks API failed for endpoint:', url, e);
        }
    }
    // PP's board is a single authoritative snapshot, so anything it no longer carries
    // has genuinely been taken down — not merely un-scraped this pass. Reconciled once
    // against the union of the pass: this used to run INSIDE the endpoint loop, where
    // the second (default-paged) endpoint returning a subset of the first would clear
    // real lines. Never observed only because the UFC board stayed under one page.
    if (freshThisPass.length) {
        reconcileRemovals(mergedFighters, freshThisPass, 'prizepicks');
        mergedFighters = mergedFighters.filter(hasAnyReconcilableLine);
    }
    // A pass that parsed NOTHING must not rewrite the store. It used to: mergedFighters
    // still held the previous contents, so a total fetch failure re-stamped capturedAt and
    // re-ran archivePlatformPropLines — which is how PrizePicks displayed "4m old" while
    // holding the previous day's DWCS card, and how those dead rows kept being re-archived
    // into prop_archive_v1 on every pass. Keeping the old capturedAt reports the staleness
    // honestly; the stored lines are untouched either way.
    if (mergedFighters.length && freshThisPass.length) {
        store.prizepicks = { fighters: mergedFighters, capturedAt: Date.now() };
        await StorageService.setLines('prizepicks', mergedFighters);
        await archivePlatformPropLines('prizepicks', mergedFighters);
        notifyAnalyzerTabs({ type: 'LINES_UPDATED', platform: 'prizepicks', count: mergedFighters.length });
    }
    return getUnderdogStatCoverage(mergedFighters);
}
async function waitForPlatformCapture(platform, baselineCount, baselineCapturedAt, timeoutMs, pollMs = 1000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
        const count = store[platform]?.fighters?.length || 0;
        const capturedAt = store[platform]?.capturedAt || 0;
        // Count may stay flat across SS/TD tabs; capturedAt change still means new payload merged.
        if (count > baselineCount || capturedAt > baselineCapturedAt)
            return count;
        await new Promise((r) => setTimeout(r, pollMs));
    }
    return store[platform]?.fighters?.length || 0;
}
// ── 551c · BetOnline Total Rounds ─────────────────────────────────────
// One entry per bout (both names normalised), keeping the first price seen as `open`
// so the predictor's use of it can be graded later. Bouts not seen for 21 days drop
// off. Writes are chained so the content script's capture and a Generate fetch on the
// same tab can't overwrite each other.
let bolStoreChain = Promise.resolve();
function storeBolTotals(fights) {
    const run = bolStoreChain.then(() => new Promise((resolve) => {
        chrome.storage.local.get(['fight_total_rounds_bol_v1'], (res) => {
            const prev = res['fight_total_rounds_bol_v1']?.fights || {};
            const now = Date.now();
            const next = {};
            for (const [k, v] of Object.entries(prev))
                if (now - Number(v?.lastSeen || 0) < 21 * 86400000)
                    next[k] = v;
            let changed = 0;
            for (const f of fights) {
                const f1 = normalizeOddsName(f?.f1), f2 = normalizeOddsName(f?.f2);
                const line = Number(f?.line), over = Number(f?.over), under = Number(f?.under);
                if (!f1 || !f2 || !(line > 0 && line <= 5) || !Number.isFinite(over) || !Number.isFinite(under))
                    continue;
                const key = [f1, f2].sort().join('|');
                const old = next[key];
                if (!old || old.line !== line || old.over !== over || old.under !== under)
                    changed++;
                next[key] = {
                    f1, f2, line, over, under,
                    ml1: Number.isFinite(Number(f?.ml1)) ? Number(f.ml1) : null,
                    ml2: Number.isFinite(Number(f?.ml2)) ? Number(f.ml2) : null,
                    firstSeen: old?.firstSeen ?? now, lastSeen: now,
                    open: old?.open ?? { line, over, under },
                };
            }
            chrome.storage.local.set({ 'fight_total_rounds_bol_v1': { capturedAt: now, fights: next } }, () => {
                console.log(`[UFC] Stored BetOnline round totals: ${fights.length} bouts, ${changed} new or moved`);
                resolve(changed);
            });
        });
    }));
    bolStoreChain = run.catch(() => undefined);
    return run;
}
const BOL_MMA_URL = 'https://www.betonline.ag/sportsbook/martial-arts/mma';
// Opens the card's BetOnline page (ufc-NNN for numbered cards, else the MMA list and
// the UFC event links on it) in one background tab, reads each page with the content
// script's own scraper once its rows stop growing, and stops when half the card's
// bouts have a total. The tab always closes.
async function fetchBetOnlineTotals(eventName, pairs) {
    const last = (n) => (normalizeOddsName(String(n || '')) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(' ').pop() || '';
    const want = pairs.map((p) => [last(p.f1), last(p.f2)]).filter(([a, b]) => a && b);
    const found = new Map();
    const matched = () => want.filter(([a, b]) => [...found.values()].some((f) => {
        const x = [last(f.f1), last(f.f2)];
        return x.includes(a) && x.includes(b);
    })).length;
    const num = eventName.match(/\bUFC\s*(\d{3})\b/i)?.[1];
    const queue = [...(num ? [`${BOL_MMA_URL}/ufc-${num}`] : []), BOL_MMA_URL];
    const tried = new Set();
    const deadline = Date.now() + 45000;
    let tabId = null;
    let followed = 0;
    try {
        while (queue.length && Date.now() < deadline) {
            const url = queue.shift();
            if (tried.has(url))
                continue;
            tried.add(url);
            if (tabId == null) {
                const tab = await chrome.tabs.create({ url, active: false });
                tabId = tab.id ?? null;
                if (tabId == null)
                    break;
            }
            else {
                await chrome.tabs.update(tabId, { url });
            }
            await waitForTabLoad(tabId, 20000);
            // The odds rows render after load; read until the row count holds.
            let links = [];
            let prevRows = -1;
            for (let i = 0; i < 10 && Date.now() < deadline; i++) {
                await new Promise((r) => setTimeout(r, 1500));
                const res = await chrome.scripting.executeScript({
                    target: { tabId },
                    func: () => {
                        const g = globalThis;
                        if (typeof g.scrapeBetOnlineTotals !== 'function')
                            return null;
                        return {
                            rows: document.querySelectorAll('a.event-row-container').length,
                            fights: g.scrapeBetOnlineTotals(document),
                            links: Array.from(document.querySelectorAll('a[href*="/sportsbook/martial-arts/mma/"]'))
                                .map((a) => a.href.split(/[?#]/)[0]),
                        };
                    },
                }).catch(() => null);
                const out = res?.[0]?.result;
                if (!out)
                    continue;
                links = out.links || [];
                for (const f of out.fights || [])
                    found.set([last(f.f1), last(f.f2)].sort().join('|'), f);
                if (out.rows > 0 && out.rows === prevRows)
                    break;
                if (out.rows === 0 && i >= 5)
                    break;
                prevRows = out.rows;
            }
            if (want.length && matched() >= Math.ceil(want.length / 2))
                break;
            for (const l of links) {
                if (followed < 3 && /\/martial-arts\/mma\/ufc[^/]*$/i.test(l) && !tried.has(l) && !queue.includes(l)) {
                    queue.push(l);
                    followed++;
                }
            }
        }
    }
    finally {
        if (tabId != null)
            chrome.tabs.remove(tabId).catch(() => { });
    }
    const fights = [...found.values()];
    if (fights.length)
        await storeBolTotals(fights);
    console.log(`[UFC] BetOnline fetch: ${fights.length} totals, ${matched()}/${want.length} card bouts (${[...tried].join(', ')})`);
    return { ok: fights.length > 0, count: fights.length, matched: matched() };
}
async function waitForTabLoad(tabId, timeoutMs) {
    // Fast-path: if tab already reached complete before listener registration, return immediately.
    try {
        const tab = await chrome.tabs.get(tabId);
        if (tab?.status === 'complete')
            return;
    }
    catch {
        // Fall through to listener+timeout strategy.
    }
    await new Promise((resolve) => {
        const listener = (updatedTabId, info) => {
            if (updatedTabId === tabId && info.status === 'complete') {
                chrome.tabs.onUpdated.removeListener(listener);
                resolve();
            }
        };
        chrome.tabs.onUpdated.addListener(listener);
        setTimeout(() => {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
        }, timeoutMs);
    });
}
async function scrapePick6UrlsConcurrently(urls, expectedFighters, attemptLog) {
    const baselineCount = store.pick6?.fighters?.length || 0;
    const baselineCapturedAt = store.pick6?.capturedAt || 0;
    const tabs = [];
    const globalStart = Date.now();
    try {
        console.log(`[UFC Auto-Scrape] Pick6 concurrent scrape START at T=0`);
        const createdTabs = await Promise.all(urls.map(async (url, idx) => {
            const urlStart = Date.now();
            // Pick6 must open active so Chrome doesn't throttle rAF — React's view
            // updates after stat-tab clicks rely on rAF and don't fire reliably in
            // background tabs (CTRL/TD/SS captures all fail in inactive tabs). The
            // tab auto-closes in the finally block when the scrape ends, returning
            // focus to whatever tab was active before.
            const tab = await chrome.tabs.create({ url, active: true });
            const tabId = tab.id ?? null;
            const createElapsed = Date.now() - urlStart;
            if (tabId != null) {
                tabs.push(tabId);
                console.log(`[UFC Auto-Scrape] Pick6 tab ${idx + 1} created at T+${createElapsed}ms: ${url}`);
            }
            if (tabId != null) {
                const loadStart = Date.now();
                await waitForTabLoad(tabId, 3500);
                const loadElapsed = Date.now() - loadStart;
                console.log(`[UFC Auto-Scrape] Pick6 tab ${idx + 1} loaded at T+${Date.now() - globalStart}ms (load took ${loadElapsed}ms)`);
                const settleDelayMs = url.includes('category/') ? 450 : 250;
                await new Promise((r) => setTimeout(r, settleDelayMs));
                console.log(`[UFC Auto-Scrape] Pick6 tab ${idx + 1} settled at T+${Date.now() - globalStart}ms`);
            }
            return { url, tabId };
        }));
        for (const entry of createdTabs) {
            attemptLog.push({ method: 'tab', url: entry.url, count: 0 });
        }
        console.log(`[UFC Auto-Scrape] All Pick6 tabs created/loaded. Starting capture wait at T+${Date.now() - globalStart}ms`);
        const started = Date.now();
        let lastChangeAt = 0;
        let lastSeenCapturedAt = baselineCapturedAt;
        let lastSeenCount = baselineCount;
        let bestCount = baselineCount;
        let loopCount = 0;
        // Cap raised 12s → 18s so the 15s CTRL backstop above can actually be reached.
        // This is only an upper bound: every real exit is driven by the coverage /
        // quiet-time checks below, which now fire SOONER than before on cards without
        // a CTRL market.
        while (Date.now() - started < 18000) {
            loopCount++;
            const count = store.pick6?.fighters?.length || 0;
            const capturedAt = store.pick6?.capturedAt || 0;
            const coverage = getUnderdogStatCoverage(store.pick6?.fighters || []);
            if (count > bestCount) {
                bestCount = count;
                console.log(`[UFC Auto-Scrape] Pick6 data received at T+${Date.now() - globalStart}ms: ${count} fighters (fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount})`);
            }
            if (count > lastSeenCount || capturedAt > lastSeenCapturedAt) {
                lastSeenCount = count;
                lastSeenCapturedAt = capturedAt;
                lastChangeAt = Date.now();
            }
            const elapsedMs = Date.now() - started;
            // CTRL is the LAST tab the content script clicks (Time → Control Time). If we've
            // captured FP/SS/TD but not yet CTRL, give the scraper extra time to finish that pass
            // before closing tabs. Some events don't offer CTRL on Pick6 — cap the extra wait so
            // we don't hang forever on those.
            // CTRL runs LAST (Time → Control Time pill) and lands on EXISTING fighters, so
            // it always arrives well after FP/SS/TD. Under auto-fetch several Pick6 tabs
            // open at once and contend for rAF, pushing that pass past the old flat 9s
            // grace — CTRL landed 0 on every fetch while a manual visit captured 13/28.
            //
            // A flat, longer timeout would tax every card that has no CTRL market. Instead
            // key off whether payloads are still ARRIVING: with the interim-send fix
            // (e894dfe) each stat pass now pushes its own payload, so continued traffic
            // means the crawl is still working and CTRL may yet land. Going quiet for
            // 2.5s once the other stats are complete means nothing further is coming.
            // Net effect: FASTER than before on CTRL-less cards (exits ~2.5s after the
            // last payload rather than burning the full 9s), and patient when CTRL is
            // genuinely en route. The absolute cap is the backstop.
            const ctrlSeen = coverage.ctrlCount > 0;
            const otherStatsDone = hasEnoughPick6StatCoverage(coverage, expectedFighters);
            // Must be LONGER than the CTRL click sequence, or we exit mid-pass. The content
            // script clicks Time (1000ms wait) then the Control Time pill (1200ms) and only
            // then scrapes — over 2.5s of silence by design. A 2.5s window cut the tab off
            // during exactly that gap, which is why CTRL went to 0 after the first attempt
            // at this heuristic. 6s clears the sequence with margin.
            const quietSinceLastPayload = lastChangeAt > 0 && (Date.now() - lastChangeAt >= 6000);
            const ctrlGraceMet = ctrlSeen
                || (otherStatsDone && quietSinceLastPayload)
                // 15s -> 20s on 2026-09-17: the Knockouts and Submissions passes (two
                // more tab clicks) now run before the Time -> Control Time sequence.
                || elapsedMs >= 20000;
            if (hasEnoughPick6StatCoverage(coverage, expectedFighters) && ctrlGraceMet) {
                console.log(`[UFC Auto-Scrape] pick6 concurrent coverage complete at T+${Date.now() - globalStart}ms: fighters=${coverage.total}, fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount}, ctrl=${coverage.ctrlCount}, all3=${coverage.allThreeCount}`);
                break;
            }
            const receivedAnyPayload = count > baselineCount || capturedAt > baselineCapturedAt;
            const quietLongEnough = receivedAnyPayload && lastChangeAt > 0 && (Date.now() - lastChangeAt >= 1500);
            // Only early-exit if we have multi-stat coverage — never on SS-only data
            const hasMultiStatCoverage = coverage.fpCount >= 4 || coverage.tdCount >= 4;
            const enoughDataEarly = hasMultiStatCoverage && count >= 9 && elapsedMs >= 3000 && ctrlGraceMet;
            const quietExitAllowed = elapsedMs >= 4000 && count >= 7 && hasMultiStatCoverage && ctrlGraceMet;
            if ((quietLongEnough && quietExitAllowed) || enoughDataEarly) {
                console.log(`[UFC Auto-Scrape] pick6 concurrent scrape settled at T+${Date.now() - globalStart}ms (${loopCount} loops): fighters=${coverage.total}, fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount}, ctrl=${coverage.ctrlCount}, all3=${coverage.allThreeCount} (${enoughDataEarly ? 'early exit' : 'quiet time'})`);
                break;
            }
            await new Promise((r) => setTimeout(r, 220));
        }
        const finalCount = store.pick6?.fighters?.length || bestCount;
        for (const entry of attemptLog) {
            if (entry.method === 'tab')
                entry.count = finalCount;
        }
        return finalCount;
    }
    finally {
        await Promise.all(tabs.map(async (tabId) => {
            try {
                await chrome.tabs.remove(tabId);
            }
            catch {
                // already closed
            }
        }));
    }
}
async function scrapePick6ActiveFallback(urls, baselineCount, baselineCapturedAt, attemptLog) {
    for (const url of urls) {
        let tabId = null;
        try {
            const tab = await chrome.tabs.create({ url, active: true });
            tabId = tab.id ?? null;
            if (tabId == null)
                continue;
            await waitForTabLoad(tabId, 18000);
            await new Promise((r) => setTimeout(r, 2200));
            // Force reinjection in case auto content-script injection missed this tab lifecycle.
            try {
                await chrome.scripting.executeScript({
                    target: { tabId },
                    files: ['dist/content.js'],
                });
            }
            catch {
                // If reinjection fails, continue and rely on existing injected script.
            }
            const count = await waitForPlatformCapture('pick6', baselineCount, baselineCapturedAt, 20000, 900);
            attemptLog.push({ method: 'tab', url: `${url} [active-fallback]`, count });
            if (count > 0)
                return count;
        }
        catch (error) {
            attemptLog.push({ method: 'tab', url: `${url} [active-fallback]`, count: 0 });
            console.error('[UFC Auto-Scrape] Pick6 active fallback failed:', url, error);
        }
        finally {
            if (tabId != null) {
                try {
                    await chrome.tabs.remove(tabId);
                }
                catch {
                    // already closed
                }
            }
        }
    }
    return store.pick6?.fighters?.length || 0;
}
// DK Sportsbook eventgroup JSON API — the same data the site renders, as
// structured {fighter, oddsAmerican} pairs. UFC event group is 9034.
const DK_EVENTGROUP_URLS = [
    // DK sportscontent API — verified live 2026-06-12 (HTTP 200, flat shape:
    // events/markets/selections arrays). The legacy v5 eventgroups endpoint
    // now returns 403.
    'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034',
    'https://sportsbook.draftkings.com/sites/US-SB/api/v5/eventgroups/9034?format=json',
];
async function refreshDKMoneylinesFromApi(reason) {
    for (const url of DK_EVENTGROUP_URLS) {
        try {
            const res = await fetch(url, {
                signal: AbortSignal.timeout(15000),
                headers: { accept: 'application/json' },
            });
            if (!res.ok) {
                console.warn(`[UFC Odds] DK API HTTP ${res.status} (${reason})`);
                continue;
            }
            const data = await res.json();
            const out = {};
            // Shape A (sportscontent, current): flat markets[] + selections[].
            // Moneyline markets are matched by exact name; selections carry the
            // fighter in participants[0].name / label and odds in displayOdds.american.
            const markets = Array.isArray(data?.markets) ? data.markets : [];
            const selections = Array.isArray(data?.selections) ? data.selections : [];
            if (markets.length && selections.length) {
                const mlMarketIds = new Set(markets
                    .filter((m) => /^moneyline$/i.test(String(m?.name || '').trim()))
                    .map((m) => m?.id));
                const countries = {};
                const trueProbs = {};
                for (const sel of selections) {
                    if (!mlMarketIds.has(sel?.marketId))
                        continue;
                    const nm = normalizeOddsName(sel?.participants?.[0]?.name || sel?.label);
                    const oddsStr = String(sel?.displayOdds?.american ?? sel?.oddsAmerican ?? '').replace(/\u2212/g, '-');
                    const odds = parseInt(oddsStr, 10);
                    if (nm && Number.isFinite(odds) && odds !== 0)
                        out[nm] = odds;
                    // Bonus payloads in the same selections (found 2026-06-12):
                    // representing-country code + DK's own vig-free odds.
                    if (nm) {
                        const cc = String(sel?.participants?.[0]?.countryCode || '').trim().toUpperCase();
                        if (/^[A-Z]{2,3}$/.test(cc))
                            countries[nm] = cc;
                        const tOdds = Number(sel?.trueOdds);
                        if (Number.isFinite(tOdds) && tOdds > 1)
                            trueProbs[nm] = parseFloat((1 / tOdds).toFixed(4));
                    }
                }
                if (Object.keys(countries).length >= 2) {
                    chrome.storage.local.set({ 'fighter_countries_dk_v1': countries });
                }
                if (Object.keys(trueProbs).length >= 2) {
                    chrome.storage.local.set({ 'fight_trueprob_dk_v1': trueProbs });
                }
                // GLOW-UP 518 — Total Rounds O/U ("O 1.5 −160 / U 1.5 +124") rides in the
                // same Fight Lines payload as the moneyline. Over N.5 rounds = the fight
                // is still going N.5 × 5 minutes in, so each line is one more point on the
                // fight-length curve the probability engine builds. Stored per fighter
                // (both fighters of a bout share it) as { "1.5": { over, under } } in
                // AMERICAN odds; the analyzer de-vigs.
                try {
                    const evFighters = {};
                    for (const ev of (Array.isArray(data?.events) ? data.events : [])) {
                        const names = (Array.isArray(ev?.participants) ? ev.participants : []).map((pp) => normalizeOddsName(pp?.name)).filter(Boolean);
                        if (ev?.id && names.length >= 2)
                            evFighters[String(ev.id)] = names;
                    }
                    const totMk = {};
                    for (const m of markets) {
                        const nm = String(m?.name || '').trim();
                        if (/total\s*rounds?/i.test(nm) || (/^total$/i.test(nm) && !/strike|takedown/i.test(nm)))
                            totMk[String(m.id)] = String(m.eventId || '');
                    }
                    const totals = {};
                    for (const sel of selections) {
                        const ev = totMk[String(sel?.marketId || '')];
                        if (ev == null)
                            continue;
                        const lab = String(sel?.label || sel?.outcomeType || '');
                        const side = /^o(ver)?\b/i.test(lab) ? 'over' : /^u(nder)?\b/i.test(lab) ? 'under' : null;
                        const pts = Number(sel?.points ?? (lab.match(/(\d+(?:\.\d+)?)/)?.[1] ?? NaN));
                        const am = parseInt(String(sel?.displayOdds?.american ?? '').replace(/\u2212/g, '-'), 10);
                        if (!side || !Number.isFinite(pts) || !(pts > 0) || !Number.isFinite(am) || am === 0)
                            continue;
                        for (const nm of (evFighters[ev] || [])) {
                            const key = String(pts);
                            totals[nm] = totals[nm] || {};
                            totals[nm][key] = totals[nm][key] || { over: null, under: null };
                            totals[nm][key][side] = am;
                        }
                    }
                    if (Object.keys(totals).length >= 2)
                        chrome.storage.local.set({ 'fight_total_rounds_dk_v1': totals });
                }
                catch { /* optional market */ }
            }
            // Shape B (legacy v5 eventGroup) — kept for fallback compatibility
            if (Object.keys(out).length < 2) {
                const cats = data?.eventGroup?.offerCategories || [];
                for (const cat of cats) {
                    for (const d of (cat?.offerSubcategoryDescriptors || [])) {
                        for (const row of (d?.offerSubcategory?.offers || [])) {
                            for (const offer of (Array.isArray(row) ? row : [])) {
                                if (!/moneyline/i.test(String(offer?.label || '')))
                                    continue;
                                for (const oc of (offer?.outcomes || [])) {
                                    const nm = normalizeOddsName(oc?.participant || oc?.label);
                                    const odds = Number(String(oc?.oddsAmerican ?? '').replace(/\u2212/g, '-'));
                                    if (nm && Number.isFinite(odds) && odds !== 0)
                                        out[nm] = odds;
                                }
                            }
                        }
                    }
                }
            }
            const n = Object.keys(out).length;
            if (n >= 2) {
                await mergeDKMoneylines(out);
                console.log(`[UFC Odds] DK API moneylines: ${n} fighters (${reason})`);
                return n;
            }
            console.warn(`[UFC Odds] DK API returned ${n} moneylines — structure changed? (${reason})`);
        }
        catch (e) {
            console.warn(`[UFC Odds] DK API ML fetch failed (${reason}):`, e);
        }
    }
    return 0;
}
// Merge DK-scraped moneylines on top of existing BFO odds (DK is live and liquid).
// DK values are ALSO persisted under fight_odds_dk_v1 so the periodic BFO
// refresh (which rebuilds the main store) can re-overlay them — DK always wins.
async function mergeDKMoneylines(dkOdds) {
    try {
        // Normalize DK names to the same key format BFO entries use, so the
        // analyzer's direct map lookup hits without the fuzzy fallback.
        const dkNorm = {};
        const JUNK = /\b(decision|submission|ko|tko|to win|wins by|fighter [ab]|round|points|draw|over|under|total)\b/i;
        for (const [n, v] of Object.entries(dkOdds)) {
            const key = normalizeOddsName(n);
            if (key && !JUNK.test(key) && Number.isFinite(v))
                dkNorm[key] = v;
        }
        if (!Object.keys(dkNorm).length)
            return;
        const res = await chrome.storage.local.get(['fight_odds_moneyline', 'fight_odds_dk_v1']);
        const existingDk = res['fight_odds_dk_v1'] || {};
        // A real scrape (2+ fighters) replaces the DK store — keeps it scoped to
        // the current card instead of accumulating stale names forever.
        const dkAll = Object.keys(dkNorm).length >= 2 ? dkNorm : { ...existingDk, ...dkNorm };
        await chrome.storage.local.set({ 'fight_odds_dk_v1': dkAll });
        const existing = res['fight_odds_moneyline'] || {};
        const merged = { ...existing, ...dkAll };
        await StorageService.setFightOddsMoneyline(merged);
        notifyAnalyzerTabs({ type: 'ODDS_UPDATED', count: Object.keys(merged).length, reason: 'dk-sportsbook' });
    }
    catch (e) {
        console.error('[UFC Odds] Failed to merge DK moneylines:', e);
    }
}
// DK "To Start Round X" round-props market (category 677 / subcategory 5800 —
// stable market-type IDs, so this URL is event-agnostic like the ML feed).
// "Fight to Start Round N": Yes = fight reaches round N, No = ends before it.
// De-vigging these gives a market-implied finish-timing distribution, which the
// FT lean uses as a prior — especially for fighters with no UFCStats history.
// Stored as { [normName]: { "2": {yes,no}, "3": {...}, ... } } in AMERICAN odds;
// both fighters of a bout share the fight-level values. The analyzer de-vigs.
const DK_ROUND_START_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/677/subcategories/5800';
async function refreshDKRoundStartFromApi(reason) {
    try {
        const res = await fetch(DK_ROUND_START_URL, {
            signal: AbortSignal.timeout(15000),
            headers: { accept: 'application/json' },
        });
        if (!res.ok) {
            console.warn(`[UFC Odds] DK round-start HTTP ${res.status} (${reason})`);
            return 0;
        }
        const data = await res.json();
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        const events = Array.isArray(data?.events) ? data.events : [];
        if (!markets.length || !selections.length || !events.length) {
            console.warn(`[UFC Odds] DK round-start empty payload (${reason})`);
            return 0;
        }
        // eventId → [normName, normName]
        const eventFighters = {};
        for (const ev of events) {
            const parts = Array.isArray(ev?.participants) ? ev.participants : [];
            const names = parts.map((p) => normalizeOddsName(p?.name)).filter(Boolean);
            if (ev?.id && names.length >= 2)
                eventFighters[String(ev.id)] = names;
        }
        // marketId → { round, eventId } for "Fight to Start Round N"
        const marketInfo = {};
        for (const m of markets) {
            const mm = String(m?.name || '').match(/start\s+round\s+(\d)/i);
            if (!mm)
                continue;
            marketInfo[String(m.id)] = { round: parseInt(mm[1], 10), eventId: String(m.eventId || '') };
        }
        // Yes/No american odds per marketId (DK renders negatives with U+2212).
        const yesNoByMarket = {};
        for (const sel of selections) {
            const mid = String(sel?.marketId || '');
            if (!marketInfo[mid])
                continue;
            // DK renders negatives with U+2212 (0x2212), not an ASCII hyphen — detect by
            // code point so the source stays plain-ASCII and encoding can't break it.
            const raw = String(sel?.displayOdds?.american ?? '').trim();
            const neg = raw.charCodeAt(0) === 0x2212 || raw.charCodeAt(0) === 0x2d;
            const digits = raw.replace(/[^0-9]/g, '');
            const american = digits ? (neg ? -parseInt(digits, 10) : parseInt(digits, 10)) : NaN;
            if (!Number.isFinite(american))
                continue;
            const outcome = String(sel?.outcomeType || sel?.label || '').toLowerCase();
            if (!yesNoByMarket[mid])
                yesNoByMarket[mid] = { yes: null, no: null };
            if (outcome === 'yes')
                yesNoByMarket[mid].yes = american;
            else if (outcome === 'no')
                yesNoByMarket[mid].no = american;
        }
        // Attach each round market's Yes/No to BOTH fighters of its event.
        const out = {};
        for (const [mid, info] of Object.entries(marketInfo)) {
            const odds = yesNoByMarket[mid];
            const fighters = eventFighters[info.eventId];
            if (!odds || !fighters || (odds.yes == null && odds.no == null))
                continue;
            for (const nm of fighters) {
                if (!out[nm])
                    out[nm] = {};
                out[nm][String(info.round)] = odds;
            }
        }
        const n = Object.keys(out).length;
        if (n >= 2) {
            await chrome.storage.local.set({ fight_round_start_dk_v1: out });
            console.log(`[UFC Odds] DK round-start: ${n} fighters across ${Object.keys(marketInfo).length} markets (${reason})`);
            return n;
        }
        console.warn(`[UFC Odds] DK round-start parsed ${n} fighters — structure changed? (${reason})`);
        return 0;
    }
    catch (e) {
        console.warn(`[UFC Odds] DK round-start fetch failed (${reason}):`, e);
        return 0;
    }
}
// DK fighter SS/TD O/U props via the sportscontent JSON API (category 1707 — Fighter Props).
// Subcategories: 19390 = "Significant Strikes O/U" (per-fighter total), 19392 = "Takedowns
// Landed O/U". These replaced the fragile HTML tab-scrape (DK reshuffled its ?nav_1= routing
// so the old ?category=fights&subcategory=fighter-props pages loaded the default view → "DK no
// data"). Markets are per-fighter, named "{Fighter} Total Significant Strikes O/U"; the line is
// in the selection label ("Over 42.5"), odds in displayOdds.american (U+2212 minus). NOTE we use
// 19390 (per-fighter O/U), NOT 19389 "Total Significant Strikes" which is the both-fighters combo.
const DK_SS_OU_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/1707/subcategories/19390';
const DK_TD_OU_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/1707/subcategories/19392';
// "Round 1 Significant Strikes O/U" (added by DK ~2026-07-09) — same per-fighter market
// shape, name = "{Fighter} Round 1 Significant Strikes O/U".
const DK_SS_R1_OU_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/1707/subcategories/20060';
// DK renders negatives with U+2212 (0x2212), not an ASCII hyphen — parse by code point.
function parseDkAmerican(raw) {
    const s = String(raw ?? '').trim();
    if (!s)
        return null;
    const neg = s.charCodeAt(0) === 0x2212 || s.charCodeAt(0) === 0x2d;
    const digits = s.replace(/[^0-9]/g, '');
    if (!digits)
        return null;
    const v = parseInt(digits, 10);
    return Number.isFinite(v) && v !== 0 ? (neg ? -v : v) : null;
}
async function refreshDKFighterPropsFromApi(reason) {
    // Fetch one O/U subcategory → { byName: { rawFighter: {line, over, under, eventId} }, eventParts }
    const fetchStat = async (url, kind, inBounds) => {
        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
            if (!res.ok) {
                console.warn(`[UFC Odds] DK ${kind} O/U HTTP ${res.status} (${reason})`);
                return null;
            }
            const data = await res.json();
            const markets = Array.isArray(data?.markets) ? data.markets : [];
            const selections = Array.isArray(data?.selections) ? data.selections : [];
            const events = Array.isArray(data?.events) ? data.events : [];
            if (!markets.length || !selections.length)
                return null;
            // eventId → [rawName, rawName] (for opponent pairing)
            const eventParts = {};
            for (const ev of events) {
                const names = (Array.isArray(ev?.participants) ? ev.participants : [])
                    .map((p) => String(p?.name || '').trim()).filter(Boolean);
                if (ev?.id && names.length >= 2)
                    eventParts[String(ev.id)] = names;
            }
            // marketId → { fighter, eventId }. Market name = "{Fighter} [Total ]<Stat> O/U".
            const suffix = kind === 'ss'
                ? /\s*(?:total\s+)?significant\s+strikes?\s+o\/u\s*$/i
                : kind === 'ss_r1'
                    ? /\s*round\s*1\s+significant\s+strikes?\s+o\/u\s*$/i
                    : /\s*(?:total\s+)?takedowns?\s+landed\s+o\/u\s*$/i;
            const mkt = {};
            for (const m of markets) {
                const nm = String(m?.name || '');
                // "{Fighter} Round 1 Significant Strikes O/U" also matches the full-fight SS
                // suffix (leaving "{Fighter} Round 1" as the name). Distinct subcategories keep
                // them apart today, but if DK ever co-mingles markets, an unguarded parse would
                // clobber full-fight SS lines with R1 values — reject round-scoped names outright.
                if (kind !== 'ss_r1' && /\bround\s*\d/i.test(nm))
                    continue;
                if (!suffix.test(nm))
                    continue;
                const fighter = nm.replace(suffix, '').trim();
                if (fighter.length < 3)
                    continue;
                mkt[String(m.id)] = { fighter, eventId: String(m.eventId || '') };
            }
            // marketId → { line, over, under } from Over/Under selections (line lives in the label).
            const legs = {};
            for (const sel of selections) {
                const mid = String(sel?.marketId || '');
                if (!mkt[mid])
                    continue;
                const lm = String(sel?.label || '').match(/([\d.]+)/);
                const line = lm ? parseFloat(lm[1]) : NaN;
                const american = parseDkAmerican(sel?.displayOdds?.american);
                const side = String(sel?.outcomeType || sel?.label || '').toLowerCase();
                if (!legs[mid])
                    legs[mid] = { line: null, over: null, under: null };
                if (Number.isFinite(line))
                    legs[mid].line = line;
                if (side.startsWith('over'))
                    legs[mid].over = american;
                else if (side.startsWith('under'))
                    legs[mid].under = american;
            }
            const byName = {};
            for (const [mid, info] of Object.entries(mkt)) {
                const l = legs[mid];
                if (!l || l.line == null || !inBounds(l.line))
                    continue;
                byName[info.fighter] = { line: l.line, over: l.over, under: l.under, eventId: info.eventId };
            }
            return { byName, eventParts };
        }
        catch (e) {
            console.warn(`[UFC Odds] DK ${kind} O/U fetch failed (${reason}):`, e);
            return null;
        }
    };
    try {
        const ss = await fetchStat(DK_SS_OU_URL, 'ss', (n) => n >= 4 && n < 220);
        const td = await fetchStat(DK_TD_OU_URL, 'td', (n) => n >= 0 && n < 20);
        const r1 = await fetchStat(DK_SS_R1_OU_URL, 'ss_r1', (n) => n >= 2 && n < 80);
        if (!ss && !td && !r1) {
            console.warn(`[UFC Odds] DK fighter props: all feeds empty (${reason})`);
            return 0;
        }
        const eventParts = { ...(r1?.eventParts || {}), ...(td?.eventParts || {}), ...(ss?.eventParts || {}) };
        const fighters = {};
        const ensure = (name, eventId) => {
            if (!fighters[name]) {
                let opponent = '';
                if (eventId && eventParts[eventId]) {
                    opponent = eventParts[eventId].find((n) => n.trim().toLowerCase() !== name.trim().toLowerCase()) || '';
                }
                fighters[name] = {
                    name, opponent,
                    line_fp: null, line_ss: null, line_ss_r1: null, line_td: null, line_ft: null,
                    ss_over_odds: null, ss_under_odds: null, ss_r1_over_odds: null, ss_r1_under_odds: null,
                    td_over_odds: null, td_under_odds: null,
                    ft_over_odds: null, ft_under_odds: null,
                };
            }
            return fighters[name];
        };
        for (const [name, v] of Object.entries(ss?.byName || {})) {
            const f = ensure(name, v.eventId);
            f.line_ss = v.line;
            f.ss_over_odds = v.over;
            f.ss_under_odds = v.under;
        }
        for (const [name, v] of Object.entries(td?.byName || {})) {
            const f = ensure(name, v.eventId);
            f.line_td = v.line;
            f.td_over_odds = v.over;
            f.td_under_odds = v.under;
        }
        for (const [name, v] of Object.entries(r1?.byName || {})) {
            const f = ensure(name, v.eventId);
            f.line_ss_r1 = v.line;
            f.ss_r1_over_odds = v.over;
            f.ss_r1_under_odds = v.under;
        }
        const arr = Object.values(fighters);
        if (arr.length >= 2) {
            await handleLinesCaptured('draftkings_sportsbook', { fighters: arr });
            const n = store.draftkings_sportsbook?.fighters?.length || arr.length;
            console.log(`[UFC Odds] DK fighter props (JSON): ${arr.length} fighters — SS ${Object.keys(ss?.byName || {}).length}, TD ${Object.keys(td?.byName || {}).length}, R1 SS ${Object.keys(r1?.byName || {}).length} (${reason})`);
            return n;
        }
        console.warn(`[UFC Odds] DK fighter props parsed ${arr.length} fighters — structure changed? (${reason})`);
        return 0;
    }
    catch (e) {
        console.warn(`[UFC Odds] DK fighter props fetch failed (${reason}):`, e);
        return 0;
    }
}
// DK "Time of Finish" market (category 556 / subcategory 7096) — the full finish-time
// distribution in 1-minute buckets ("Round N - Fight to Be Won Between MM:00 - MM:59").
// Gives the ACTUAL within-round finish shape (vs the round ladder's uniform assumption),
// which sharpens fight-time unders. Stored as { [normName]: [{ start, odds }] } where
// start = minutes-into-fight of the bucket and odds are American. Decision/no-finish is
// NOT in this market — the finish/decision split comes from fight_distance_dk_v1.
const DK_TIME_OF_FINISH_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/556/subcategories/7096';
async function refreshDKTimeOfFinishFromApi(reason) {
    try {
        const res = await fetch(DK_TIME_OF_FINISH_URL, {
            signal: AbortSignal.timeout(15000),
            headers: { accept: 'application/json' },
        });
        if (!res.ok) {
            console.warn(`[UFC Odds] DK time-of-finish HTTP ${res.status} (${reason})`);
            return 0;
        }
        const data = await res.json();
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        const events = Array.isArray(data?.events) ? data.events : [];
        if (!markets.length || !selections.length || !events.length) {
            console.warn(`[UFC Odds] DK time-of-finish empty payload (${reason})`);
            return 0;
        }
        const eventFighters = {};
        for (const ev of events) {
            const parts = Array.isArray(ev?.participants) ? ev.participants : [];
            const names = parts.map((p) => normalizeOddsName(p?.name)).filter(Boolean);
            if (ev?.id && names.length >= 2)
                eventFighters[String(ev.id)] = names;
        }
        const marketEvent = {};
        for (const m of markets)
            marketEvent[String(m.id)] = String(m.eventId || '');
        // Parse "Round R - Fight to Be Won Between MM:00 - ..." → minutes-into-fight bucket.
        const bucketsByMarket = {};
        for (const sel of selections) {
            const mid = String(sel?.marketId || '');
            if (!marketEvent[mid])
                continue;
            const mm = String(sel?.label || '').match(/Round\s+(\d).*?Between\s+(\d{1,2}):00/i);
            if (!mm)
                continue;
            const round = parseInt(mm[1], 10), startMin = parseInt(mm[2], 10);
            if (!Number.isFinite(round) || !Number.isFinite(startMin))
                continue;
            const start = (round - 1) * 5 + startMin;
            const raw = String(sel?.displayOdds?.american ?? '').trim();
            const neg = raw.charCodeAt(0) === 0x2212 || raw.charCodeAt(0) === 0x2d;
            const digits = raw.replace(/[^0-9]/g, '');
            const odds = digits ? (neg ? -parseInt(digits, 10) : parseInt(digits, 10)) : NaN;
            if (!Number.isFinite(odds))
                continue;
            if (!bucketsByMarket[mid])
                bucketsByMarket[mid] = [];
            bucketsByMarket[mid].push({ start, odds });
        }
        const out = {};
        for (const [mid, eventId] of Object.entries(marketEvent)) {
            const buckets = bucketsByMarket[mid];
            const fighters = eventFighters[eventId];
            if (!buckets || !buckets.length || !fighters)
                continue;
            buckets.sort((a, b) => a.start - b.start);
            for (const nm of fighters)
                out[nm] = buckets;
        }
        const n = Object.keys(out).length;
        if (n >= 2) {
            await chrome.storage.local.set({ fight_time_of_finish_dk_v1: out });
            console.log(`[UFC Odds] DK time-of-finish: ${n} fighters (${reason})`);
            return n;
        }
        console.warn(`[UFC Odds] DK time-of-finish parsed ${n} fighters — structure changed? (${reason})`);
        return 0;
    }
    catch (e) {
        console.warn(`[UFC Odds] DK time-of-finish fetch failed (${reason}):`, e);
        return 0;
    }
}
// GLOW-UP 623 — DK "Method of Victory" (category 726 / subcategory 18911): three
// markets per fight named "KO/TKO/DQ", "Submission" and "Decision", each with one
// selection per fighter. Stored as { [normName]: { ko, sub, dec } } in AMERICAN odds,
// so the fantasy predictor can take who wins and how straight from the market.
const DK_MOV_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/726/subcategories/18911';
async function refreshDKMethodOfVictoryFromApi(reason) {
    try {
        const res = await fetch(DK_MOV_URL, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
        if (!res.ok) {
            console.warn(`[UFC Odds] DK method of victory HTTP ${res.status} (${reason})`);
            return 0;
        }
        const data = await res.json();
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        if (!markets.length || !selections.length) {
            console.warn(`[UFC Odds] DK method of victory empty payload (${reason})`);
            return 0;
        }
        const methodOf = {};
        for (const m of markets) {
            const nm = String(m?.name || m?.marketType?.name || '').trim().toLowerCase();
            const k = /^ko/.test(nm) ? 'ko' : /^sub/.test(nm) ? 'sub' : /^dec/.test(nm) ? 'dec' : null;
            if (k && m?.id != null)
                methodOf[String(m.id)] = k;
        }
        const out = {};
        for (const sel of selections) {
            const k = methodOf[String(sel?.marketId || '')];
            if (!k)
                continue;
            const who = normalizeOddsName(sel?.participants?.[0]?.name ?? sel?.label);
            if (!who)
                continue;
            const raw = String(sel?.displayOdds?.american ?? '').trim();
            const neg = raw.charCodeAt(0) === 0x2212 || raw.charCodeAt(0) === 0x2d;
            const digits = raw.replace(/[^0-9]/g, '');
            const american = digits ? (neg ? -parseInt(digits, 10) : parseInt(digits, 10)) : NaN;
            if (!Number.isFinite(american))
                continue;
            (out[who] ?? (out[who] = { ko: null, sub: null, dec: null }))[k] = american;
        }
        const n = Object.keys(out).length;
        if (n >= 2) {
            await chrome.storage.local.set({ fight_mov_dk_v1: out });
            console.log(`[UFC Odds] DK method of victory: ${n} fighters (${reason})`);
            return n;
        }
        console.warn(`[UFC Odds] DK method of victory parsed ${n} fighters — structure changed? (${reason})`);
        return 0;
    }
    catch (e) {
        console.warn(`[UFC Odds] DK method of victory fetch failed (${reason}):`, e);
        return 0;
    }
}
// GLOW-UP 624 — DK "Round and Method of Victory" (category 558 / subcategory
// 5735): one market per fight, a selection per fighter × KO/TKO/DQ or
// Submission × round ("<Fighter> to Win by Submission in Round 2"), plus one
// "To Go the Distance" selection (outcomeType Tie, no participants). Stored as
// { [normName]: { ko: [R1..], sub: [R1..], dist } } in AMERICAN odds; both
// fighters of a fight share `dist`. The fantasy predictor takes every ending's
// chance from it.
const DK_ROUND_MOV_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/558/subcategories/5735';
async function refreshDKRoundMethodFromApi(reason) {
    var _a;
    try {
        const res = await fetch(DK_ROUND_MOV_URL, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
        if (!res.ok) {
            console.warn(`[UFC Odds] DK round and method HTTP ${res.status} (${reason})`);
            return null;
        }
        const data = await res.json();
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        if (!selections.length) {
            console.warn(`[UFC Odds] DK round and method empty payload (${reason})`);
            return null;
        }
        const capturedAt = Date.now();
        const americanOf = (sel) => {
            const raw = String(sel?.displayOdds?.american ?? '').trim();
            const neg = raw.charCodeAt(0) === 0x2212 || raw.charCodeAt(0) === 0x2d;
            const digits = raw.replace(/[^0-9]/g, '');
            return digits ? (neg ? -parseInt(digits, 10) : parseInt(digits, 10)) : NaN;
        };
        const byMarket = Object.create(null);
        for (const sel of selections) {
            const mk = String(sel?.marketId ?? '');
            const american = americanOf(sel);
            if (!mk || !Number.isFinite(american))
                continue;
            const g = (byMarket[mk] ?? (byMarket[mk] = { fighters: Object.create(null), dist: null }));
            const label = String(sel?.label ?? '');
            if (sel?.outcomeType === 'Tie' || /go the distance/i.test(label)) {
                g.dist = american;
                continue;
            }
            const m = label.match(/^(.*?)\s+to win by\s+(ko|tko|sub)[^]*?\bround\s+(\d)/i);
            if (!m)
                continue;
            const who = normalizeOddsName(sel?.participants?.[0]?.name ?? m[1]);
            const round = parseInt(m[3], 10);
            if (!who || !(round >= 1 && round <= 5))
                continue;
            const row = ((_a = g.fighters)[who] ?? (_a[who] = { ko: [], sub: [] }));
            (/^sub/i.test(m[2]) ? row.sub : row.ko)[round - 1] = american;
        }
        const out = {};
        for (const g of Object.values(byMarket)) {
            for (const [who, row] of Object.entries(g.fighters)) {
                row.ko = Array.from({ length: row.ko.length }, (_, i) => row.ko[i] ?? null);
                row.sub = Array.from({ length: row.sub.length }, (_, i) => row.sub[i] ?? null);
                out[who] = { ...row, dist: g.dist };
            }
        }
        const n = Object.keys(out).length;
        if (n >= 2) {
            await chrome.storage.local.set({ fight_round_mov_dk_v1: out });
            console.log(`[UFC Odds] DK round and method: ${n} fighters (${reason})`);
            // The export keeps both prices from the same DK market and can date an
            // unchanged successful fetch. No new odds cache or sync payload is needed.
            return { capturedAt, markets: Object.values(byMarket) };
        }
        console.warn(`[UFC Odds] DK round and method parsed ${n} fighters — structure changed? (${reason})`);
        return null;
    }
    catch (e) {
        console.warn(`[UFC Odds] DK round and method fetch failed (${reason}):`, e);
        return null;
    }
}
const savePrefightAfterRefresh = makePrefightSaver({
    read: keys => chrome.storage.local.get(keys),
    keys: () => chrome.storage.local.getKeys?.() ?? Promise.resolve([]),
    priorDownload: async (id) => (await chrome.downloads.search({ id })).some(item => item.state === 'in_progress' || (item.state === 'complete' && item.exists)),
    download: async (filename, snapshot) => {
        const url = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(snapshot, null, 2));
        const id = await chrome.downloads.download({ url, filename, conflictAction: 'overwrite', saveAs: false });
        const [item] = await chrome.downloads.search({ id });
        if (!item || item.state === 'interrupted')
            throw new Error('Chrome did not save the snapshot');
        const { bouts, sameBookSS, draftKings } = snapshot.coverage;
        const notify = () => notifyAnalyzerTabs({
            type: 'PREFIGHT_SNAPSHOT_SAVED',
            stage: snapshot.stage, bouts, sameBookSS, draftKings,
        });
        if (item.state === 'complete')
            notify();
        else {
            const done = (change) => {
                if (change.id !== id || !change.state?.current || change.state.current === 'in_progress')
                    return;
                chrome.downloads.onChanged.removeListener(done);
                if (change.state.current === 'complete')
                    notify();
            };
            chrome.downloads.onChanged.addListener(done);
            // The data URL can finish between search and registering the listener.
            const [latest] = await chrome.downloads.search({ id });
            if (latest && latest.state !== 'in_progress' && chrome.downloads.onChanged.hasListener(done)) {
                done({ id, state: { current: latest.state } });
            }
        }
        return id;
    },
    remember: receipts => chrome.storage.local.set({ [PREFIGHT_RECEIPTS_KEY]: receipts }),
});
// DK "Fight to Go the Distance" market (category 556 / subcategory 17644 — stable
// market-type IDs, event-agnostic). Yes = decision (goes the distance), No = finish.
// De-vigging Yes gives P(decision), which lets the FT prior price lines in the FINAL
// scheduled round (splitting the last-round mass into finishes vs the decision spike).
// Stored as { [normName]: { yes, no } } in AMERICAN odds; both fighters share it.
const DK_DISTANCE_URL = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/556/subcategories/17644';
async function refreshDKDistanceFromApi(reason) {
    try {
        const res = await fetch(DK_DISTANCE_URL, {
            signal: AbortSignal.timeout(15000),
            headers: { accept: 'application/json' },
        });
        if (!res.ok) {
            console.warn(`[UFC Odds] DK distance HTTP ${res.status} (${reason})`);
            return 0;
        }
        const data = await res.json();
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        const events = Array.isArray(data?.events) ? data.events : [];
        if (!markets.length || !selections.length || !events.length) {
            console.warn(`[UFC Odds] DK distance empty payload (${reason})`);
            return 0;
        }
        const eventFighters = {};
        for (const ev of events) {
            const parts = Array.isArray(ev?.participants) ? ev.participants : [];
            const names = parts.map((p) => normalizeOddsName(p?.name)).filter(Boolean);
            if (ev?.id && names.length >= 2)
                eventFighters[String(ev.id)] = names;
        }
        // marketId → eventId for "Fight to Go the Distance"
        const marketEvent = {};
        for (const m of markets) {
            if (!/go\s+the\s+distance/i.test(String(m?.name || '')))
                continue;
            marketEvent[String(m.id)] = String(m.eventId || '');
        }
        const yesNoByMarket = {};
        for (const sel of selections) {
            const mid = String(sel?.marketId || '');
            if (!marketEvent[mid])
                continue;
            const raw = String(sel?.displayOdds?.american ?? '').trim();
            const neg = raw.charCodeAt(0) === 0x2212 || raw.charCodeAt(0) === 0x2d;
            const digits = raw.replace(/[^0-9]/g, '');
            const american = digits ? (neg ? -parseInt(digits, 10) : parseInt(digits, 10)) : NaN;
            if (!Number.isFinite(american))
                continue;
            const outcome = String(sel?.outcomeType || sel?.label || '').toLowerCase();
            if (!yesNoByMarket[mid])
                yesNoByMarket[mid] = { yes: null, no: null };
            if (outcome === 'yes')
                yesNoByMarket[mid].yes = american;
            else if (outcome === 'no')
                yesNoByMarket[mid].no = american;
        }
        const out = {};
        for (const [mid, eventId] of Object.entries(marketEvent)) {
            const odds = yesNoByMarket[mid];
            const fighters = eventFighters[eventId];
            if (!odds || !fighters || (odds.yes == null && odds.no == null))
                continue;
            for (const nm of fighters)
                out[nm] = odds;
        }
        const n = Object.keys(out).length;
        if (n >= 2) {
            await chrome.storage.local.set({ fight_distance_dk_v1: out });
            console.log(`[UFC Odds] DK distance: ${n} fighters (${reason})`);
            return n;
        }
        console.warn(`[UFC Odds] DK distance parsed ${n} fighters — structure changed? (${reason})`);
        return 0;
    }
    catch (e) {
        console.warn(`[UFC Odds] DK distance fetch failed (${reason}):`, e);
        return 0;
    }
}
async function fetchDKBetHandles(reason) {
    const apiUrl = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034';
    try {
        // Build a set of fighters on the upcoming card so we only scrape those events.
        const cardNames = new Set();
        try {
            const card = await fetchUpcomingUFCCard(false);
            if (card?.fighters) {
                for (const f of card.fighters) {
                    const n1 = normalizeOddsName(f.f1);
                    const n2 = normalizeOddsName(f.f2);
                    if (n1)
                        cardNames.add(n1.toLowerCase());
                    if (n2)
                        cardNames.add(n2.toLowerCase());
                    const s1 = f.f1.trim().split(/\s+/).pop()?.toLowerCase();
                    const s2 = f.f2.trim().split(/\s+/).pop()?.toLowerCase();
                    if (s1)
                        cardNames.add(s1);
                    if (s2)
                        cardNames.add(s2);
                }
            }
        }
        catch { /* proceed unfiltered if card lookup fails */ }
        // No platform-store fallback: Pick6/UD/PP can post early lines for future
        // events (e.g. Conor/Max next month) which would leak non-card fights.
        const res = await fetch(apiUrl, {
            signal: AbortSignal.timeout(15000),
            headers: { accept: 'application/json' },
        });
        if (!res.ok) {
            console.warn(`[UFC BetHandle] DK API HTTP ${res.status} (${reason})`);
            return 0;
        }
        const data = await res.json();
        const events = Array.isArray(data?.events) ? data.events : [];
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        // Build event URLs from moneyline markets (one per fight).
        const mlMarketIds = new Set(markets
            .filter((m) => /^moneyline$/i.test(String(m?.name || '').trim()))
            .map((m) => m?.id));
        const eventFighters = {};
        for (const sel of selections) {
            if (!mlMarketIds.has(sel?.marketId))
                continue;
            const mkt = markets.find((m) => m?.id === sel?.marketId);
            const eid = String(mkt?.eventId || sel?.eventId || '');
            if (!eid)
                continue;
            const nm = String(sel?.participants?.[0]?.name || sel?.label || '').trim();
            if (nm) {
                if (!eventFighters[eid])
                    eventFighters[eid] = [];
                eventFighters[eid].push(nm);
            }
        }
        // Filter to only events with fighters on the upcoming card.
        const matchesCard = (names) => {
            if (cardNames.size === 0)
                return true;
            return names.some((n) => {
                const norm = normalizeOddsName(n)?.toLowerCase();
                if (norm && cardNames.has(norm))
                    return true;
                const surname = n.trim().split(/\s+/).pop()?.toLowerCase();
                return !!(surname && surname.length >= 3 && cardNames.has(surname));
            });
        };
        const eventUrls = [];
        let skipped = 0;
        for (const [eid, fighters] of Object.entries(eventFighters)) {
            if (!matchesCard(fighters)) {
                skipped++;
                continue;
            }
            const slug = fighters
                .slice(0, 2)
                .join('-vs-')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || 'fight';
            eventUrls.push({
                url: `https://sportsbook.draftkings.com/event/${slug}/${eid}`,
                eventId: eid,
            });
        }
        if (eventUrls.length === 0) {
            console.warn(`[UFC BetHandle] No matching events found in DK API (skipped ${skipped} non-card events) (${reason})`);
            return 0;
        }
        console.log(`[UFC BetHandle] Discovered ${eventUrls.length} event pages, skipped ${skipped} non-card (${reason})`);
        // Scrape event pages in batches of 3 to avoid overwhelming Chrome.
        const allHandles = {};
        const BATCH = 3;
        for (let i = 0; i < eventUrls.length; i += BATCH) {
            const batch = eventUrls.slice(i, i + BATCH);
            const tabs = [];
            for (const { url } of batch) {
                try {
                    const tab = await chrome.tabs.create({ url, active: false });
                    if (tab.id != null)
                        tabs.push(tab.id);
                }
                catch { /* skip */ }
            }
            // Wait for pages to render the bet-handle widget.
            for (const tabId of tabs) {
                try {
                    await waitForTabLoad(tabId, 12000);
                }
                catch { /* timeout ok */ }
            }
            await new Promise((r) => setTimeout(r, 2500));
            // Inject scraper directly — more reliable than waiting for content script.
            for (const tabId of tabs) {
                try {
                    const [result] = await chrome.scripting.executeScript({
                        target: { tabId },
                        func: () => {
                            const out = [];
                            const widgets = document.querySelectorAll('[data-testid="bet-breakdown"]');
                            if (widgets.length === 0) {
                                const fallback = Array.from(document.querySelectorAll('*')).find((n) => (n.textContent || '').trim().toLowerCase() === '% of bets placed');
                                if (fallback) {
                                    let box = fallback;
                                    for (let j = 0; j < 5 && box?.parentElement; j++)
                                        box = box.parentElement;
                                    if (box) {
                                        const names = box.querySelectorAll('.cb-bet-breakdown__team-name');
                                        const pcts = box.querySelectorAll('.cb-bet-breakdown__team-percentage');
                                        for (let j = 0; j < names.length && j < pcts.length; j++) {
                                            const name = (names[j].textContent || '').trim();
                                            const pct = parseInt((pcts[j].textContent || '').replace('%', ''), 10);
                                            if (name && Number.isFinite(pct))
                                                out.push({ name, pct });
                                        }
                                    }
                                }
                                return out;
                            }
                            widgets.forEach((w) => {
                                const names = w.querySelectorAll('.cb-bet-breakdown__team-name');
                                const pcts = w.querySelectorAll('.cb-bet-breakdown__team-percentage');
                                for (let j = 0; j < names.length && j < pcts.length; j++) {
                                    const name = (names[j].textContent || '').trim();
                                    const pct = parseInt((pcts[j].textContent || '').replace('%', ''), 10);
                                    if (name && Number.isFinite(pct))
                                        out.push({ name, pct });
                                }
                            });
                            return out;
                        },
                    });
                    const entries = result?.result;
                    if (Array.isArray(entries)) {
                        for (const e of entries) {
                            const nm = normalizeOddsName(e.name);
                            if (nm && Number.isFinite(e.pct))
                                allHandles[nm] = e.pct;
                        }
                    }
                }
                catch (e) {
                    console.warn(`[UFC BetHandle] Scrape failed for tab ${tabId}:`, e);
                }
            }
            // Close tabs.
            for (const tabId of tabs) {
                try {
                    await chrome.tabs.remove(tabId);
                }
                catch { /* already closed */ }
            }
        }
        const count = Object.keys(allHandles).length;
        if (count >= 2) {
            await chrome.storage.local.set({ 'fight_bethandle_dk_v1': allHandles });
            console.log(`[UFC BetHandle] Stored ${count} fighters (${reason}):`, allHandles);
            notifyAnalyzerTabs({ type: 'BET_HANDLE_UPDATED', count });
        }
        else {
            console.warn(`[UFC BetHandle] Only ${count} entries — widget may not be available yet (${reason})`);
        }
        return count;
    }
    catch (e) {
        console.warn(`[UFC BetHandle] fetch failed (${reason}):`, e);
        return 0;
    }
}
async function autoScrapeAllPlatforms() {
    if (autoScrapeInProgress) {
        return { status: 'already_running' };
    }
    autoScrapeInProgress = true;
    const autoScrapeStart = Date.now();
    console.log(`[UFC Auto-Scrape] AUTO-SCRAPE STARTED at T=0`);
    const results = {};
    const attempts = {};
    let expectedUnderdogFighters = 20;
    let snapshotCard = null;
    try {
        // Betr is now auto-fetched like the other books. It needs no browser tab (pure
        // GraphQL), so it runs outside orderedPlatforms rather than through the tab
        // machinery. The manual store survives as the outage fallback.
        const betrFetch = fetchBetrFromBackground().catch((e) => {
            console.warn('[UFC Auto-Scrape] betr threw:', e);
            return null;
        });
        try {
            const card = await fetchUpcomingUFCCard();
            if (card?.fighters?.length) {
                snapshotCard = card;
                expectedUnderdogFighters = Math.max(12, card.fighters.length * 2);
            }
        }
        catch {
            // Keep default expectation if card lookup fails.
        }
        await betrFetch;
        const orderedPlatforms = ['underdog', 'pick6', 'prizepicks', 'draftkings_sportsbook'];
        // Run all platforms in parallel
        await Promise.all(orderedPlatforms.map(async (platform) => {
            // Clear this platform individually right before fetching so stale data doesn't leak,
            // while leaving all OTHER platforms' stored lines intact so the analyzer always
            // has the most complete combined view available. EXCEPTION: Underdog fetches via an
            // authenticated API and merges onto existing lines (fetchUnderdogFromBackground), so
            // clearing it first means a transient/rate-limited/401 miss blanks UD entirely
            // ("UD no data"). Skip the pre-clear for UD: a failed fetch then keeps last-good
            // lines, while a successful fetch still merges/replaces them.
            if (platform !== 'underdog') {
                store[platform] = null;
                try {
                    await chrome.storage.local.remove([`lines_${platform}`]);
                }
                catch { /* ok */ }
            }
            let urls = AUTO_SCRAPE_URLS[platform];
            // Pick6 /category/N URLs redirect to the homepage without pickGroup. Inject the
            // cached pickGroup (set by content script when user visits a working URL) so the
            // tabs land on the per-event view that has Time→Control Time tabs.
            if (platform === 'pick6') {
                try {
                    const cached = await new Promise((res) => chrome.storage.local.get(['pick6_active_pick_group', 'pick6_active_url', 'pick6_pick_group_event', 'upcoming_ufc_card'], (r) => res(r || {})));
                    const cardRaw = cached.upcoming_ufc_card;
                    const card = typeof cardRaw === 'string' ? (() => { try {
                        return JSON.parse(cardRaw);
                    }
                    catch {
                        return null;
                    } })() : cardRaw;
                    const curEvent = String(card?.event || '').trim();
                    const capturedEvent = String(cached.pick6_pick_group_event || '').trim();
                    const storedUrl = String(cached.pick6_active_url || '').trim();
                    const sameCard = !!curEvent && !!capturedEvent && curEvent === capturedEvent;
                    if (sameCard && /^https:\/\/pick6\.draftkings\.com\//i.test(storedUrl)) {
                        // Replay the exact URL the content script was last on for THIS card.
                        // Beats reconstructing one: DK rotates the category id and the sport
                        // param, and on 2026-08-11 both hardcoded values were stale while the
                        // live board was simply `?sport=UFC`.
                        urls = [storedUrl];
                        // 2026-09-17: a cached /category/ page (Knockouts, Submissions) carries a
                        // tab strip WITHOUT Takedowns / Time. Open the plain board alongside it
                        // so TD / CTRL keep landing; the concurrent crawl merges both tabs.
                        if (/\/category\//i.test(storedUrl))
                            urls.push(CONFIG.platforms.pick6.url);
                        console.log(`[UFC Auto-Scrape] Pick6 replaying known-good URL for "${curEvent}": ${urls.join(' + ')}`);
                    }
                    else if (capturedEvent && !sameCard) {
                        // The cache belongs to a DIFFERENT (usually finished) card. Injecting it
                        // sends DK to a dead event and the scrape returns nothing at all, which
                        // is how Pick6 sat at `no data` for three days. Fall back to the plain
                        // configured URL, which is a live board rather than a dead one.
                        console.warn(`[UFC Auto-Scrape] Pick6 cache is for "${capturedEvent}" but the card is "${curEvent}" — ignoring it and using ${urls.join(', ')}. Open the Pick6 UFC board once to refresh.`);
                    }
                    else {
                        const pg = cached.pick6_active_pick_group;
                        if (pg && /^\d+$/.test(String(pg))) {
                            // The injection used to require the URL to ALREADY contain /category/,
                            // but CONFIG.platforms.pick6.url is the bare `?sport=UFC` homepage — so
                            // Legacy cache, written before the URL+event stamp existed. It cannot
                            // say which card the pickGroup belongs to, so it does the least harmful
                            // thing and leaves the configured URL alone. Rebuilding one from a
                            // hardcoded category + sport param is precisely what produced the dead
                            // `category/129?sport=MMA` request — both values had rotated.
                            console.warn(`[UFC Auto-Scrape] Pick6 has an untagged pickGroup=${pg} (pre-upgrade cache) — using ${urls.join(', ')} unchanged. Open the Pick6 UFC board once to re-cache it against this card.`);
                        }
                        else {
                            console.warn(`[UFC Auto-Scrape] Pick6 has no cached URL for this card — using ${urls.join(', ')}. Open the Pick6 UFC board once to cache a known-good URL.`);
                        }
                    }
                }
                catch (e) {
                    console.error('[UFC Auto-Scrape] Pick6 pickGroup lookup failed:', e);
                }
            }
            let bestCount = 0;
            attempts[platform] = [];
            // Underdog is most reliable through API; only fall back to tabs if API returns no fighters.
            if (platform === 'underdog') {
                const api = await fetchUnderdogFromBackground();
                attempts[platform].push({ method: 'api', url: `CONFIG.api.underdog (fp=${api.fpCount}, ss=${api.ssCount}, td=${api.tdCount}, all3=${api.allThreeCount})`, count: api.total });
                if (api.total > bestCount)
                    bestCount = api.total;
                const hasGoodBreadth = api.total >= Math.max(12, Math.floor(expectedUnderdogFighters * 0.55));
                const hasEnoughCoverage = hasEnoughUnderdogStatCoverage(api, expectedUnderdogFighters);
                if (api.total > 0 && (hasEnoughCoverage || hasGoodBreadth)) {
                    results[platform] = bestCount;
                    return;
                }
            }
            // PrizePicks is more reliable through API than UI chips in background tabs.
            if (platform === 'prizepicks') {
                const api = await fetchPrizePicksFromBackground();
                attempts[platform].push({ method: 'api', url: `api.prizepicks.com/projections (fp=${api.fpCount}, ss=${api.ssCount}, td=${api.tdCount}, all3=${api.allThreeCount})`, count: api.total });
                if (api.total > bestCount)
                    bestCount = api.total;
                if (api.total > 0) {
                    results[platform] = bestCount;
                    return;
                }
            }
            if (platform === 'pick6') {
                const shouldAttempt = await shouldAttemptPick6Scrape();
                if (!shouldAttempt) {
                    attempts[platform].push({ method: 'skip', url: 'pick6 skipped: props likely not posted yet', count: 0 });
                    results[platform] = 0;
                    return;
                }
            }
            const uniqueUrlsAll = Array.from(new Set(urls));
            const uniqueUrls = platform === 'underdog' ? uniqueUrlsAll.slice(0, 2) : uniqueUrlsAll;
            if (platform === 'pick6') {
                const pick6Start = Date.now();
                try {
                    console.log(`[UFC Auto-Scrape] Starting Pick6 concurrent fetch at T+${pick6Start - (autoScrapeStart || pick6Start)}ms`);
                    bestCount = await scrapePick6UrlsConcurrently(uniqueUrls, expectedUnderdogFighters, attempts[platform]);
                    if (bestCount === 0) {
                        console.warn('[UFC Auto-Scrape] Pick6 concurrent scrape returned 0 fighters. Running active-tab fallback...');
                        const baselineCount = store.pick6?.fighters?.length || 0;
                        const baselineCapturedAt = store.pick6?.capturedAt || 0;
                        bestCount = await scrapePick6ActiveFallback(uniqueUrls, baselineCount, baselineCapturedAt, attempts[platform]);
                    }
                    const pick6Elapsed = Date.now() - pick6Start;
                    console.log(`[UFC Auto-Scrape] pick6 concurrent result: ${bestCount} fighters (took ${pick6Elapsed}ms)`);
                }
                catch (error) {
                    uniqueUrls.forEach((url) => attempts[platform].push({ method: 'tab', url, count: 0 }));
                    console.error('[UFC Auto-Scrape] Error scraping pick6 concurrently:', error);
                }
                results[platform] = bestCount;
                return;
            }
            for (const url of uniqueUrls) {
                if (platform === 'underdog') {
                    const currentCoverage = getUnderdogStatCoverage(store.underdog?.fighters || []);
                    if (hasEnoughUnderdogStatCoverage(currentCoverage, expectedUnderdogFighters)) {
                        console.log(`[UFC Auto-Scrape] underdog coverage complete early: fighters=${currentCoverage.total}, fp=${currentCoverage.fpCount}, ss=${currentCoverage.ssCount}, td=${currentCoverage.tdCount}, all3=${currentCoverage.allThreeCount}`);
                        break;
                    }
                }
                else if (platform === 'prizepicks') {
                    const ppCoverage = getUnderdogStatCoverage(store.prizepicks?.fighters || []);
                    if (hasEnoughPrizePicksStatCoverage(ppCoverage, expectedUnderdogFighters)) {
                        console.log(`[UFC Auto-Scrape] prizepicks coverage complete early: fighters=${ppCoverage.total}, fp=${ppCoverage.fpCount}, ss=${ppCoverage.ssCount}, td=${ppCoverage.tdCount}, all3=${ppCoverage.allThreeCount}`);
                        break;
                    }
                }
                let tabId = null;
                try {
                    const baselineCount = store[platform]?.fighters?.length || 0;
                    const baselineCapturedAt = store[platform]?.capturedAt || 0;
                    const tab = await chrome.tabs.create({ url, active: false });
                    tabId = tab.id ?? null;
                    if (tabId != null) {
                        const loadTimeoutMs = platform === 'underdog' ? 9000 : platform === 'draftkings_sportsbook' ? 12000 : 15000;
                        await waitForTabLoad(tabId, loadTimeoutMs);
                    }
                    const settleDelayMs = platform === 'underdog' ? 900 : platform === 'draftkings_sportsbook' ? 1200 : 1500;
                    await new Promise((r) => setTimeout(r, settleDelayMs));
                    let count = 0;
                    if (platform === 'draftkings_sportsbook' && tabId != null) {
                        try {
                            const injected = await chrome.scripting.executeScript({
                                target: { tabId },
                                func: async () => {
                                    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
                                    const out = {};
                                    const href = (window.location.href || '').toLowerCase();
                                    // ML page: explicit fight-odds param OR the bare leagues page (DK may strip
                                    // unknown params on redirect). Props pages have subcategory/nav_1.
                                    const preferML = (href.includes('category=fight-odds') || (!href.includes('subcategory=') && !href.includes('nav_1='))) && !href.includes('subcategory=');
                                    const preferSS = href.includes('subcategory=significant-strikes-o-u');
                                    const preferTD = href.includes('subcategory=takedowns-landed-o-u');
                                    const preferFT = href.includes('subcategory=fight-time-o-u') || href.includes('subcategory=fight-time');
                                    const ensure = (name) => {
                                        if (!out[name]) {
                                            out[name] = {
                                                name,
                                                line_fp: null,
                                                line_ss: null,
                                                line_td: null,
                                                line_ft: null,
                                                ss_over_odds: null,
                                                ss_under_odds: null,
                                                td_over_odds: null,
                                                td_under_odds: null,
                                                ft_over_odds: null,
                                                ft_under_odds: null,
                                            };
                                        }
                                        return out[name];
                                    };
                                    for (let i = 0; i < 4; i++) {
                                        window.scrollTo(0, document.body.scrollHeight);
                                        await sleep(350);
                                    }
                                    window.scrollTo(0, 0);
                                    await sleep(400);
                                    const pageText = document.body?.innerText || '';
                                    const allEls = Array.from(document.querySelectorAll('span, td, div, p, button, li'));
                                    allEls.forEach((el) => {
                                        if (el.children.length > 0)
                                            return;
                                        const text = ((el.innerText || el.textContent || '') + '').trim();
                                        if (!text)
                                            return;
                                        const ssMatch = text.match(/^(.+?)\s+(?:Total\s+)?Significant\s+Strikes?(?:\s+Landed)?(?:\s+O\/U)?$/i);
                                        const tdMatch = text.match(/^(.+?)\s+(?:Total\s+)?Takedowns?(?:\s+Landed)?(?:\s+O\/U)?$/i);
                                        const ftMatch = text.match(/^(.+?)\s+Fight\s+Time(?:\s*\(Mins?\))?(?:\s+O\/U)?$/i);
                                        if (!ssMatch && !tdMatch && !ftMatch)
                                            return;
                                        const name = (ssMatch ? ssMatch[1] : tdMatch ? tdMatch[1] : ftMatch[1]).trim();
                                        if (!name || name.length < 3)
                                            return;
                                        let container = el;
                                        for (let j = 0; j < 15; j++) {
                                            if (!container.parentElement)
                                                break;
                                            container = container.parentElement;
                                            const t = container.innerText || '';
                                            const over = t.match(/Over\s+([\d.]+)\s*([+-]?\d{2,4})?/i);
                                            if (!over)
                                                continue;
                                            const line = parseFloat(over[1]);
                                            const overOdds = over[2] ? parseInt(over[2], 10) : null;
                                            const under = t.match(/Under\s+[\d.]+\s*([+-]?\d{2,4})?/i);
                                            const underOdds = under && under[1] ? parseInt(under[1], 10) : null;
                                            if (ssMatch && Number.isFinite(line) && line > 0 && line < 200) {
                                                const f = ensure(name);
                                                f.line_ss = line;
                                                if (overOdds != null)
                                                    f.ss_over_odds = overOdds;
                                                if (underOdds != null)
                                                    f.ss_under_odds = underOdds;
                                                break;
                                            }
                                            if (tdMatch && Number.isFinite(line) && line >= 0 && line < 20) {
                                                const f = ensure(name);
                                                f.line_td = line;
                                                if (overOdds != null)
                                                    f.td_over_odds = overOdds;
                                                if (underOdds != null)
                                                    f.td_under_odds = underOdds;
                                                break;
                                            }
                                            if (ftMatch && Number.isFinite(line) && line > 0 && line <= 30) {
                                                const f = ensure(name);
                                                f.line_ft = line;
                                                if (overOdds != null)
                                                    f.ft_over_odds = overOdds;
                                                if (underOdds != null)
                                                    f.ft_under_odds = underOdds;
                                                break;
                                            }
                                        }
                                    });
                                    // ── Subcategory-aware element scraper ─────────────────
                                    // On DK subcategory pages (?subcategory=significant-strikes-o-u),
                                    // the prop label is a section header at the top, NOT paired with
                                    // each fighter name. So Pass 1 (which expects "Name Sig Strikes"
                                    // in one element) finds nothing. This pass finds fighter-name
                                    // elements directly and walks up to grab Over/Under values.
                                    if (!Object.keys(out).length && (preferSS || preferTD || preferFT)) {
                                        const propJunk = /strikes|takedown|fight\s*time|over|under|more|less|odds|pick|parlay|sgp|boost|promo/i;
                                        const nameEls = allEls.filter((el) => {
                                            if (el.children.length > 0)
                                                return false;
                                            const t = ((el.innerText || el.textContent || '') + '').trim();
                                            if (!t || t.length < 4 || t.length > 40)
                                                return false;
                                            if (!/^[A-Z]/.test(t))
                                                return false;
                                            if (propJunk.test(t))
                                                return false;
                                            if (/^\d|^[+-]\d/.test(t))
                                                return false;
                                            // Must look like a person's name: at least two words, letters/spaces/hyphens/apostrophes
                                            if (!/^[A-Za-z][A-Za-z'\-]+\s+[A-Za-z][A-Za-z'\-]+/.test(t))
                                                return false;
                                            return true;
                                        });
                                        for (const el of nameEls) {
                                            const name = ((el.innerText || el.textContent || '') + '').trim();
                                            let container = el;
                                            for (let j = 0; j < 15; j++) {
                                                if (!container.parentElement)
                                                    break;
                                                container = container.parentElement;
                                                const t = container.innerText || '';
                                                const over = t.match(/Over\s+([\d.]+)\s*([+-]?\d{2,4})?/i);
                                                if (!over)
                                                    continue;
                                                const line = parseFloat(over[1]);
                                                const overOdds = over[2] ? parseInt(over[2], 10) : null;
                                                const under = t.match(/Under\s+[\d.]+\s*([+-]?\d{2,4})?/i);
                                                const underOdds = under && under[1] ? parseInt(under[1], 10) : null;
                                                if (preferSS && Number.isFinite(line) && line >= 4 && line < 220) {
                                                    const f = ensure(name);
                                                    f.line_ss = line;
                                                    if (overOdds != null)
                                                        f.ss_over_odds = overOdds;
                                                    if (underOdds != null)
                                                        f.ss_under_odds = underOdds;
                                                    break;
                                                }
                                                if (preferTD && Number.isFinite(line) && line >= 0 && line < 20) {
                                                    const f = ensure(name);
                                                    f.line_td = line;
                                                    if (overOdds != null)
                                                        f.td_over_odds = overOdds;
                                                    if (underOdds != null)
                                                        f.td_under_odds = underOdds;
                                                    break;
                                                }
                                                if (preferFT && Number.isFinite(line) && line > 0 && line <= 30) {
                                                    const f = ensure(name);
                                                    f.line_ft = line;
                                                    if (overOdds != null)
                                                        f.ft_over_odds = overOdds;
                                                    if (underOdds != null)
                                                        f.ft_under_odds = underOdds;
                                                    break;
                                                }
                                                break;
                                            }
                                        }
                                    }
                                    if (!Object.keys(out).length && pageText) {
                                        const ssRegex = /([A-Z][a-zA-Z\s'\-]{2,40})\s+(?:Total\s+)?Significant\s+Strikes?(?:\s+Landed)?(?:\s+O\/U)?[\s\S]{0,220}?Over\s+([\d.]+)\s*([+-]?\d{2,4})?[\s\S]{0,150}?Under\s+[\d.]+\s*([+-]?\d{2,4})?/gi;
                                        const tdRegex = /([A-Z][a-zA-Z\s'\-]{2,40})\s+(?:Total\s+)?Takedowns?(?:\s+Landed)?(?:\s+O\/U)?[\s\S]{0,220}?Over\s+([\d.]+)\s*([+-]?\d{2,4})?[\s\S]{0,150}?Under\s+[\d.]+\s*([+-]?\d{2,4})?/gi;
                                        const ftRegex = /([A-Z][a-zA-Z\s'\-]{2,40})\s+Fight\s+Time(?:\s*\(Mins?\))?(?:\s+O\/U)?[\s\S]{0,220}?Over\s+([\d.]+)\s*([+-]?\d{2,4})?[\s\S]{0,150}?Under\s+[\d.]+\s*([+-]?\d{2,4})?/gi;
                                        let m;
                                        while ((m = ssRegex.exec(pageText)) !== null) {
                                            const name = m[1].trim();
                                            const line = parseFloat(m[2]);
                                            if (!name || !Number.isFinite(line) || line < 4 || line >= 220)
                                                continue;
                                            const f = ensure(name);
                                            f.line_ss = line;
                                            if (m[3])
                                                f.ss_over_odds = parseInt(m[3], 10);
                                            if (m[4])
                                                f.ss_under_odds = parseInt(m[4], 10);
                                        }
                                        while ((m = tdRegex.exec(pageText)) !== null) {
                                            const name = m[1].trim();
                                            const line = parseFloat(m[2]);
                                            if (!name || !Number.isFinite(line) || line < 0 || line >= 20)
                                                continue;
                                            const f = ensure(name);
                                            f.line_td = line;
                                            if (m[3])
                                                f.td_over_odds = parseInt(m[3], 10);
                                            if (m[4])
                                                f.td_under_odds = parseInt(m[4], 10);
                                        }
                                        while ((m = ftRegex.exec(pageText)) !== null) {
                                            const name = m[1].trim();
                                            const line = parseFloat(m[2]);
                                            if (!name || !Number.isFinite(line) || line <= 0 || line > 30)
                                                continue;
                                            const f = ensure(name);
                                            f.line_ft = line;
                                            if (m[3])
                                                f.ft_over_odds = parseInt(m[3], 10);
                                            if (m[4])
                                                f.ft_under_odds = parseInt(m[4], 10);
                                        }
                                        // Subcategory-aware generic text fallback with junk-name filtering.
                                        if (!Object.keys(out).length && (preferSS || preferTD || preferFT)) {
                                            const propJunkText = /strikes|takedown|fight\s*time|significant|parlay|boost|sgp|promo|category|subcategory|ufc|mma|over|under|more|less/i;
                                            const genericRegex = /([A-Z][a-zA-Z'\-]+\s+[A-Z][a-zA-Z'\-]+(?:\s+[A-Z][a-zA-Z'\-]+)?)[\s\S]{0,120}?Over\s+([\d.]+)\s*([+-]?\d{2,4})?[\s\S]{0,120}?Under\s+[\d.]+\s*([+-]?\d{2,4})?/g;
                                            while ((m = genericRegex.exec(pageText)) !== null) {
                                                const name = m[1].trim();
                                                const line = parseFloat(m[2]);
                                                if (!name || !Number.isFinite(line))
                                                    continue;
                                                if (propJunkText.test(name))
                                                    continue;
                                                const f = ensure(name);
                                                if (preferSS && line >= 4 && line < 220) {
                                                    f.line_ss = line;
                                                    if (m[3])
                                                        f.ss_over_odds = parseInt(m[3], 10);
                                                    if (m[4])
                                                        f.ss_under_odds = parseInt(m[4], 10);
                                                }
                                                else if (preferTD && line >= 0 && line < 20) {
                                                    f.line_td = line;
                                                    if (m[3])
                                                        f.td_over_odds = parseInt(m[3], 10);
                                                    if (m[4])
                                                        f.td_under_odds = parseInt(m[4], 10);
                                                }
                                                else if (preferFT && line > 0 && line <= 30) {
                                                    f.line_ft = line;
                                                    if (m[3])
                                                        f.ft_over_odds = parseInt(m[3], 10);
                                                    if (m[4])
                                                        f.ft_under_odds = parseInt(m[4], 10);
                                                }
                                            }
                                        }
                                    }
                                    // ── Fight-odds page: scrape moneylines ─────────────────
                                    const moneylines = {};
                                    if (preferML) {
                                        // Element-based: look for name elements paired with adjacent odds
                                        const nameEls = Array.from(document.querySelectorAll('[class*="event-cell__name-text"], [class*="participant-name"], [class*="event-cell__name"]'));
                                        for (const el of nameEls) {
                                            const name = (el.innerText || el.textContent || '').trim();
                                            if (!name || name.length < 4 || !/^[A-Z]/.test(name))
                                                continue;
                                            // Walk up to find sibling/parent odds button
                                            const parent = el.closest('[class*="event-cell"], [class*="participant"]') || el.parentElement;
                                            if (!parent)
                                                continue;
                                            const oddsEl = parent.querySelector('[class*="sportsbook-odds"], [class*="american"], button[aria-label*="odds"]');
                                            if (!oddsEl)
                                                continue;
                                            // DK renders negatives with U+2212 (−), not ASCII hyphen
                                            const oddsText = (oddsEl.innerText || oddsEl.textContent || '').replace(/\u2212/g, '-').replace(/\s/g, '');
                                            const oddsMatch = oddsText.match(/^([+-]\d{2,4})$/);
                                            if (oddsMatch) {
                                                moneylines[name] = parseInt(oddsMatch[1], 10);
                                            }
                                        }
                                        // NOTE: the line-scanning text fallback was removed 2026-06-12.
                                        // It mis-paired odds across DK's method-market columns (Gaethje
                                        // got Topuria's -525, Pereira/Gane both positive). Moneylines now
                                        // come from the DK eventgroup JSON API (see
                                        // refreshDKMoneylinesFromApi) — structurally paired, no guessing.
                                    }
                                    return {
                                        fighters: Object.values(out).filter((f) => f.line_ss != null || f.line_td != null || f.line_ft != null),
                                        moneylines,
                                        debug: {
                                            pageTextLen: pageText.length,
                                            hasSS: /Significant\s+Strikes/i.test(pageText),
                                            hasTD: /Takedowns?/i.test(pageText),
                                            hasFT: /Fight\s+Time/i.test(pageText),
                                            preferML,
                                            preferSS,
                                            preferTD,
                                            preferFT,
                                            mlCount: Object.keys(moneylines).length,
                                        },
                                    };
                                },
                            });
                            const payload = injected?.[0]?.result;
                            const directFighters = Array.isArray(payload?.fighters) ? payload.fighters : [];
                            console.log(`[UFC Auto-Scrape] DraftKings direct scrape debug:`, payload?.debug || {});
                            // Merge any DK fight-odds moneylines into the shared odds store
                            const dkMLs = payload?.moneylines;
                            if (dkMLs && Object.keys(dkMLs).length > 0) {
                                await mergeDKMoneylines(dkMLs);
                                console.log(`[UFC Auto-Scrape] DraftKings moneylines merged: ${Object.keys(dkMLs).length} fighters`);
                            }
                            if (directFighters.length > 0) {
                                await handleLinesCaptured('draftkings_sportsbook', { fighters: directFighters });
                                count = store.draftkings_sportsbook?.fighters?.length || directFighters.length;
                            }
                        }
                        catch (e) {
                            console.warn('[UFC Auto-Scrape] DraftKings direct scrape injection failed:', e);
                        }
                    }
                    if (platform === 'prizepicks' && tabId != null) {
                        // PrizePicks put /projections behind DataDome bot protection (~2026-06): a
                        // cookieless background fetch — and even an isolated-world content-script fetch —
                        // gets 403 (geo.captcha-delivery interstitial). DataDome instruments fetch ONLY in
                        // the page's MAIN world, so run the request there via executeScript(world:'MAIN').
                        // The board tab holds the clearance, so the same request returns 200 (~20k
                        // projections, ~185 UFC). Filter to the UFC subset in-page to keep the returned
                        // payload small, then parse with the canonical parser here.
                        try {
                            const [res] = await chrome.scripting.executeScript({
                                target: { tabId },
                                world: 'MAIN',
                                func: async () => {
                                    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
                                    const urls = [
                                        'https://api.prizepicks.com/projections?per_page=1000&single_stat=false',
                                        'https://api.prizepicks.com/projections?single_stat=false',
                                    ];
                                    // The board may still be resolving DataDome when this runs — retry on 403.
                                    for (let attempt = 1; attempt <= 6; attempt++) {
                                        let challenged = false;
                                        for (const url of urls) {
                                            try {
                                                const r = await fetch(url, { headers: { accept: 'application/json' } });
                                                if (r.status === 403 || r.status === 429) {
                                                    challenged = true;
                                                    break;
                                                }
                                                if (!r.ok)
                                                    continue;
                                                const data = await r.json();
                                                const leagues = {};
                                                for (const inc of (data.included || [])) {
                                                    if (inc && inc.type === 'league') {
                                                        leagues[String(inc.id)] = String((inc.attributes && (inc.attributes.name || inc.attributes.display_name || inc.attributes.abbreviation)) || '').toLowerCase();
                                                    }
                                                }
                                                const ufcProj = (data.data || []).filter((p) => {
                                                    const lid = p && p.relationships && p.relationships.league && p.relationships.league.data ? String(p.relationships.league.data.id) : '';
                                                    return /\bmma\b|\bufc\b/.test(leagues[lid] || '');
                                                });
                                                if (!ufcProj.length)
                                                    continue;
                                                const playerIds = new Set();
                                                for (const p of ufcProj) {
                                                    const rel = p.relationships || {};
                                                    const pid = (rel.new_player && rel.new_player.data && rel.new_player.data.id) || (rel.player && rel.player.data && rel.player.data.id);
                                                    if (pid)
                                                        playerIds.add(String(pid));
                                                }
                                                const included = (data.included || []).filter((i) => i && (i.type === 'league' || ((i.type === 'new_player' || i.type === 'player') && playerIds.has(String(i.id)))));
                                                return { status: 200, payload: { data: ufcProj, included } };
                                            }
                                            catch { /* network — retry */ }
                                        }
                                        if (challenged && attempt < 6)
                                            await sleep(2500);
                                        else if (!challenged)
                                            break;
                                    }
                                    return { status: 403, payload: null };
                                },
                            });
                            const out = res?.result;
                            if (out?.status === 200 && out.payload) {
                                await noteFightStarts('pp', startsFromPrizePicks(out.payload));
                                const fighters = parsePrizePicksApiFighters(out.payload);
                                console.log(`[UFC Auto-Scrape] prizepicks MAIN-world API: ${out.payload.data?.length || 0} UFC projections -> ${fighters.length} fighters`);
                                if (fighters.length > 0) {
                                    // fullBoard: this payload IS the entire PrizePicks board for MMA/UFC —
                                    // one API response, already league-filtered above — so absence from it is
                                    // a genuine take-down and may be reconciled away.
                                    await handleLinesCaptured('prizepicks', { fighters, fullBoard: true });
                                    count = store.prizepicks?.fighters?.length || fighters.length;
                                }
                            }
                            else {
                                console.warn(`[UFC Auto-Scrape] prizepicks MAIN-world API failed (status=${out?.status ?? 'n/a'}) — DataDome not cleared in time`);
                            }
                        }
                        catch (e) {
                            console.warn('[UFC Auto-Scrape] prizepicks MAIN-world executeScript failed:', e);
                        }
                    }
                    if (count === 0) {
                        // The DK moneyline page (fight-odds) has NO fighter props by design — it exists
                        // for odds / bet-handle, and its executeScript already merged the moneylines into
                        // the odds store. Without this skip, count stays 0 and we burn the full 30s
                        // capture timeout waiting for a LINES_CAPTURED that never comes — that single wait
                        // was ~30s of a ~57s scrape (the biggest delay by far).
                        const isDkMoneylinePage = platform === 'draftkings_sportsbook' && /fight-odds/.test(url);
                        if (!isDkMoneylinePage) {
                            // DK prop pages already capture via executeScript (count>0), so this wait is a
                            // rarely-hit fallback; 8s is plenty for the content-script path, vs 30s before.
                            const timeoutMs = platform === 'underdog' ? 7000 : platform === 'draftkings_sportsbook' ? 8000 : 30000;
                            count = await waitForPlatformCapture(platform, baselineCount, baselineCapturedAt, timeoutMs, 1000);
                        }
                    }
                    attempts[platform].push({ method: 'tab', url, count });
                    if (count > bestCount)
                        bestCount = count;
                    console.log(`[UFC Auto-Scrape] ${platform} via ${url}: ${count} fighters`);
                    if (platform === 'underdog') {
                        const coverage = getUnderdogStatCoverage(store.underdog?.fighters || []);
                        console.log(`[UFC Auto-Scrape] underdog coverage after tab: fighters=${coverage.total}, fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount}, all3=${coverage.allThreeCount}`);
                        if (hasEnoughUnderdogStatCoverage(coverage, expectedUnderdogFighters)) {
                            break;
                        }
                    }
                    else if (platform === 'prizepicks') {
                        const coverage = getUnderdogStatCoverage(store.prizepicks?.fighters || []);
                        console.log(`[UFC Auto-Scrape] prizepicks coverage after tab: fighters=${coverage.total}, fp=${coverage.fpCount}, ss=${coverage.ssCount}, td=${coverage.tdCount}, all3=${coverage.allThreeCount}`);
                        if (hasEnoughPrizePicksStatCoverage(coverage, expectedUnderdogFighters)) {
                            break;
                        }
                    }
                }
                catch (error) {
                    attempts[platform].push({ method: 'tab', url, count: 0 });
                    console.error(`[UFC Auto-Scrape] Error scraping ${platform} via URL:`, url, error);
                }
                finally {
                    if (tabId != null) {
                        try {
                            await chrome.tabs.remove(tabId);
                        }
                        catch {
                            // already closed
                        }
                    }
                }
            }
            results[platform] = bestCount;
        }));
    }
    finally {
        const totalElapsed = Date.now() - autoScrapeStart;
        console.log(`[UFC Auto-Scrape] AUTO-SCRAPE COMPLETE in ${totalElapsed}ms. Results: ${Object.entries(results).map(([p, c]) => `${p}=${c}`).join(', ')}`);
        autoScrapeInProgress = false;
        await refreshFightOddsFromBestFightOdds('auto-scrape');
        await refreshDKMoneylinesFromApi('auto-scrape');
        await refreshDKFighterPropsFromApi('auto-scrape');
        await refreshDKRoundStartFromApi('auto-scrape');
        await refreshDKDistanceFromApi('auto-scrape');
        await refreshDKMethodOfVictoryFromApi('auto-scrape');
        const dkRoundMethod = await refreshDKRoundMethodFromApi('auto-scrape');
        const snapshot = snapshotCard && savePrefightAfterRefresh(snapshotCard, dkRoundMethod, autoScrapeStart)
            .catch(e => console.warn('[UFC Snapshot] Local download failed:', e));
        await refreshDKTimeOfFinishFromApi('auto-scrape');
        // DK bet-handle fetch is manual-only (Auto-Fetch button) to avoid tab spam
        // GLOW-UP 611: every book is fresh now, so compare with the last fetch.
        await runLineWatch();
        await snapshot;
    }
    return { status: 'done', results, attempts };
}
// ── GLOW-UP 612 · phone alerts ───────────────────────────────────────────
// Line Watch alerts on bets you hold and fights that look off, and slips that
// cash or bust on fight night, sent to the phones that turned alerts on (rules
// in services/phone-alerts.ts). An alert is marked sent only once the Worker
// took it, so a failed send is retried on the next pass while it's under 6 hours old.
async function alertPhoneForLineWatch(events, lwCard) {
    try {
        const raw = await chrome.storage.local.get([...FIGHT_NIGHT_KEYS, PHONE_ALERTS_KEY]);
        const kept = (raw[PHONE_ALERTS_KEY] || {});
        const st = phoneAlertsState(raw[PHONE_ALERTS_KEY], lwCard);
        const fn = buildFightNight(raw);
        // The tracker follows the card you bet on; its legs count only when it's this card.
        const legs = fn && lwCard.startsWith(`${fn.key}|`) ? pendingLegs(fn) : [];
        const sent = new Set(st.lw);
        const due = lineWatchPushes(events.filter(e => !sent.has(e.id)), legs);
        // Everything looked at is settled either way: sent, or not worth a buzz.
        const looked = events.filter(e => !sent.has(e.id)).map(e => e.id);
        if (due.length && !(await sendPhoneAlerts(capPushes(due))))
            return;
        st.lw = [...st.lw, ...looked].slice(-400);
        await chrome.storage.local.set({ [PHONE_ALERTS_KEY]: { ...kept, ...st } });
    }
    catch (e) {
        console.warn('[Phone alerts] Line Watch alerts failed:', e);
    }
}
// 614: fight night, live: the fight up next, legs called on the count, a fight's
// results, one leg left; with 612's slips cashed or busted in the same batch.
async function alertPhoneForFightNight(fn) {
    try {
        const raw = await chrome.storage.local.get([PHONE_ALERTS_KEY, PHONE_ALERT_PREFS_KEY]);
        // The fight night marks keep their own card: the tracker's, not Line Watch's.
        const kept = (raw[PHONE_ALERTS_KEY] || { v: 1, card: '', lw: [] });
        const { msgs, mark, changed } = fightNightAlerts(fn, kept, { live: liveAlertsOn(raw[PHONE_ALERT_PREFS_KEY]) });
        if (!changed)
            return;
        if (msgs.length) {
            if (!(await sendPhoneAlerts(capPushes(msgs, '/#fight-night'))))
                return;
            console.log(`[Phone alerts] fight night: ${msgs.map(m => m.title).join(' · ')}`);
        }
        await chrome.storage.local.set({ [PHONE_ALERTS_KEY]: { ...kept, ...mark } });
    }
    catch (e) {
        console.warn('[Phone alerts] fight night alerts failed:', e);
    }
}
// ── GLOW-UP 611 · Line Watch ─────────────────────────────────────────────
// After each full fetch: lines a book pulled (or put back), DK prices that flipped
// + / − or steamed, Underdog's cheaper side swapping, and big line moves. Rules in
// services/line-watch.ts; the result lives in line_watch_v1, which syncs to the
// phone. Stops with the line refresh, 10 minutes before the first fight, because
// from then on the books take lines down as each fight starts.
let ctrlTrackerQueue = Promise.resolve();
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || (!changes.lines_pick6 && !changes.prop_predictions_v1))
        return;
    const changed = changes.prop_predictions_v1;
    const boards = (changed?.newValue ?? []);
    const old = (changed?.oldValue ?? []);
    const fresh = boards.filter(b => !old.some(o => o.event === b.event && o.generatedAt === b.generatedAt));
    ctrlTrackerQueue = ctrlTrackerQueue.then(async () => {
        const s = await chrome.storage.local.get([CTRL_TRACK, 'upcoming_ufc_card', 'lines_pick6', LINE_WATCH_KEY, ...(fresh.length ? ['line_history_archive_v1'] : [])]);
        const rows = (s[CTRL_TRACK] ?? {});
        const now = Date.now();
        let dirty = false;
        // On clear or replacement the outgoing capture can be the earliest evidence.
        for (const payload of [changes.lines_pick6?.oldValue, changes.lines_pick6?.newValue, s.lines_pick6]) {
            if (payload)
                dirty = trackControl(rows, s.upcoming_ufc_card, payload, undefined, s[LINE_WATCH_KEY], now) || dirty;
        }
        const archive = s.line_history_archive_v1;
        for (const board of fresh) {
            const seen = new Set();
            for (const c of Object.values(archive?.cards ?? {}))
                if (cardWeekKey(c.label) === cardWeekKey(board.event)) {
                    for (const [k, books] of Object.entries(c.series))
                        if (k.endsWith('|ctrl') && books.p6?.length)
                            seen.add(fnNormName(k.slice(0, -5)));
                }
            dirty = trackControl(rows, s.upcoming_ufc_card, undefined, board, s[LINE_WATCH_KEY], now, seen) || dirty;
        }
        if (dirty)
            await chrome.storage.local.set({ [CTRL_TRACK]: rows });
    }).catch(err => console.warn('[control opener tracker]', err));
});
const queueShadowSs = createShadowSsWatcher((card) => lineRefreshStopTs(card, parseEventDateMs(card.date)));
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && isShadowSsChange(changes))
        void queueShadowSs(changes);
});
chrome.runtime.onStartup.addListener(() => void queueShadowSs());
chrome.runtime.onInstalled.addListener(() => void queueShadowSs());
async function runLineWatch() {
    try {
        const raw = await chrome.storage.local.get([...LINE_WATCH_LINE_KEYS, 'upcoming_ufc_card', LINE_WATCH_KEY, USER_NAME_ALIASES_KEY]);
        const card = lwCardFrom(raw.upcoming_ufc_card);
        if (!card)
            return;
        const stored = raw.upcoming_ufc_card;
        const eventTs = stored?.date ? parseEventDateMs(stored.date) : NaN;
        if (stored && Number.isFinite(eventTs) && Date.now() >= await lineRefreshStopTs(stored, eventTs))
            return;
        try {
            applyUserNameAliases(raw[USER_NAME_ALIASES_KEY]);
        }
        catch { /* built-in map only */ }
        const obs = buildObservations(raw, card);
        if (!obs.length)
            return;
        const { state, fresh } = stepLineWatch(raw[LINE_WATCH_KEY], obs, card, Date.now());
        await chrome.storage.local.set({ [LINE_WATCH_KEY]: state });
        if (fresh.length) {
            console.log(`[UFC Line Watch] ${fresh.length} new: ${fresh.map(describeLineWatchEvent).join(' · ')}`);
            notifyAnalyzerTabs({ type: 'LINE_WATCH', count: fresh.length });
            await alertPhoneForLineWatch(state.events, card.key);
        }
        else {
            console.log(`[UFC Line Watch] pass ${state.runs}: ${obs.length} lines, nothing new${state.thin.length ? ` (thin feeds skipped: ${state.thin.join(', ')})` : ''}`);
        }
    }
    catch (e) {
        console.warn('[UFC Line Watch] pass failed:', e);
    }
}
// Map a UFCStats "Weight class" cell string to our internal WeightClass enum.
// Returns null for catchweight/openweight/unknown — those fall through to `default` calibration.
function parseWeightClass(raw) {
    const s = raw.toLowerCase().replace(/[^a-z'\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s)
        return null;
    const isWomen = /\bwomen/.test(s) || /\bw\s+(?:straw|fly|bantam|feather)weight\b/.test(s);
    if (isWomen) {
        if (/strawweight/.test(s))
            return 'womenStrawweight';
        if (/flyweight/.test(s))
            return 'womenFlyweight';
        if (/featherweight/.test(s))
            return 'womenFeatherweight';
        if (/bantamweight/.test(s))
            return 'womenBantamweight';
        return null;
    }
    if (/light\s*heavyweight/.test(s))
        return 'lightHeavyweight';
    if (/heavyweight/.test(s))
        return 'heavyweight';
    if (/middleweight/.test(s))
        return 'middleweight';
    if (/welterweight/.test(s))
        return 'welterweight';
    if (/lightweight/.test(s))
        return 'lightweight';
    if (/featherweight/.test(s))
        return 'featherweight';
    if (/bantamweight/.test(s))
        return 'bantamweight';
    if (/flyweight/.test(s))
        return 'flyweight';
    return null;
}
function parseEventDateMs(raw) {
    if (!raw)
        return NaN;
    // UFCStats uses "Apr. 4, 2026" — the period makes Date.parse return NaN in V8.
    const normalized = raw.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\./gi, '$1');
    const ts = Date.parse(normalized);
    return Number.isFinite(ts) ? ts : NaN;
}
function isCardDateUsable(raw) {
    const ts = parseEventDateMs(raw);
    if (!Number.isFinite(ts))
        return false;
    const now = Date.now();
    // parseEventDateMs returns midnight of event day; UFC fights start ~10 PM event day
    // and end ~1-2 AM the next morning. 30h grace keeps the card usable through fight
    // night and into the morning after, when result absorption typically runs.
    return ts >= now - 30 * 60 * 60 * 1000;
}
async function fetchUpcomingUFCCard(forceRefresh = false, opts = {}) {
    const hit = await StorageService.getUpcomingCard();
    // 579: a cached LATER card while the last completed one is still in its card
    // day is the swap below gone wrong (an older build made it): look again.
    let liveBehind = false;
    if (hit && parseEventDateMs(hit.date) > Date.now()) {
        const last = (await chrome.storage.local.get(['last_completed_ufc_card'])).last_completed_ufc_card;
        const lastTs = last?.date ? parseEventDateMs(last.date) : NaN;
        liveBehind = Number.isFinite(lastTs) && lastTs <= Date.now() && Date.now() < lastTs + LIVE_SETTLE_HOURS * 60 * 60 * 1000;
    }
    if (!forceRefresh && !liveBehind && hit && hit.fetchedAt && Date.now() - hit.fetchedAt < 2 * 60 * 60 * 1000 && isCardDateUsable(hit.date)) {
        return hit;
    }
    try {
        const html = await ufcstatsFetchText(CONFIG.api.ufcstats.upcoming);
        if (!html)
            throw new Error('UFCStats upcoming fetch failed (challenge or network)');
        const events = [];
        const rows = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
        for (const rowM of rows) {
            const row = rowM[1];
            if (row.includes('<th'))
                continue;
            const linkM = row.match(/href="(http[^"]*event-details\/[a-f0-9]+)"/i);
            const nameM = row.match(/event-details\/[a-f0-9]+[^>]*>\s*([^<]+)\s*<\/a>/i);
            const dateM = row.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d+,\s+\d{4}/i);
            if (!linkM || !nameM || !dateM)
                continue;
            const ts = parseEventDateMs(dateM[0]);
            if (!Number.isFinite(ts))
                continue;
            events.push({ name: nameM[1].trim(), date: dateM[0], url: linkM[1], ts });
        }
        if (!events.length)
            return null;
        const now = Date.now();
        // Include events within the past 36h so a card that UFCStats moved to the completed
        // page early (e.g. the day before the event) still wins over a distant future card.
        const futureish = events.filter((e) => e.ts >= now - 36 * 60 * 60 * 1000);
        const pool = futureish.length ? futureish : events;
        pool.sort((a, b) => a.ts - b.ts);
        let nextEvent = pool[0];
        let _completedEvents = null;
        const loadCompletedEvents = async () => {
            if (_completedEvents)
                return _completedEvents;
            _completedEvents = [];
            try {
                const compHtml = await ufcstatsFetchText(CONFIG.api.ufcstats.completed);
                if (compHtml) {
                    for (const rowM of compHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
                        const row = rowM[1];
                        if (row.includes('<th'))
                            continue;
                        const linkM = row.match(/href="(http[^"]*event-details\/[a-f0-9]+)"/i);
                        const nameM = row.match(/event-details\/[a-f0-9]+[^>]*>\s*([^<]+)\s*<\/a>/i);
                        const dateM = row.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d+,\s+\d{4}/i);
                        if (!linkM || !nameM || !dateM)
                            continue;
                        const ts = parseEventDateMs(dateM[0]);
                        if (!Number.isFinite(ts))
                            continue;
                        _completedEvents.push({ name: nameM[1].trim(), date: dateM[0], url: linkM[1], ts });
                    }
                }
            }
            catch (e) {
                console.warn('[UFC Card] completed page fetch failed:', e);
            }
            return _completedEvents;
        };
        // If the nearest event is still >7 days away, check the completed page for a card
        // that is within ±3 days of today (UFCStats sometimes moves cards to completed early).
        const sevenDays = 7 * 24 * 60 * 60 * 1000;
        const threeDays = 3 * 24 * 60 * 60 * 1000;
        if (!nextEvent || nextEvent.ts - now > sevenDays) {
            // Look for an event close to today on the completed page
            const closeEnough = (await loadCompletedEvents())
                .filter((e) => Math.abs(e.ts - now) < threeDays)
                .sort((a, b) => Math.abs(a.ts - now) - Math.abs(b.ts - now));
            if (closeEnough.length) {
                console.log(`[UFC Card] Upcoming page had no close event; using completed page: ${closeEnough[0].name}`);
                nextEvent = closeEnough[0];
            }
        }
        // ── GLOW-UP 579 · the card that is on now stays the card ──────────────
        // UFCStats moves a card to its completed page once the first results post.
        // From then the upcoming page's first row is next week's card, and the 7-day
        // check above only falls back when that card is over 7 days off. For a US
        // night card it is (midnight to midnight plus the hours since), but UFC 333 in
        // Abu Dhabi started at 10 AM ET: by fight 3 next Saturday was 6.5 days away,
        // the card swapped mid-card, schedulePostEventAlarm moved the live settle to
        // next week, and the 📺 Fight night tracker froze at 2 of 14. Through its
        // card day (the live settle's window) the card that has started wins.
        const liveWindowMs = LIVE_SETTLE_HOURS * 60 * 60 * 1000;
        const onNow = (await loadCompletedEvents())
            .filter((e) => e.ts <= now && now < e.ts + liveWindowMs)
            .sort((a, b) => b.ts - a.ts)[0];
        if (onNow && (!nextEvent || nextEvent.ts > onNow.ts)) {
            console.log(`[UFC Card] "${onNow.name}" is on today; keeping it over "${nextEvent?.name ?? 'nothing'}"`);
            nextEvent = onNow;
        }
        // ── GLOW-UP 590 · Generate Predictions skips a card that is over ─────────
        // The card-day hold above (and the 7-day fallback) keep a card until 4 AM
        // the next morning, so Generate Predictions rebuilt UFC 333 the evening it
        // ended instead of Moicano vs. Nolan. Generate asks with skipFinished: once
        // UFCStats has a result for every bout, the next card on the upcoming page
        // wins. That answer is NOT stored and moves no alarm, so the live settle,
        // scorecards and 📺 Fight night stay on the finished card through its day.
        let transient = false;
        const held = nextEvent;
        if (opts.skipFinished && held && held.ts <= now) {
            const html = await ufcstatsFetchText(held.url);
            const bouts = html ? eventBoutLinks(html) : [];
            const later = events.filter((e) => e.ts > held.ts).sort((a, b) => a.ts - b.ts)[0];
            if (bouts.length && bouts.every((b) => b.done) && later) {
                console.log(`[UFC Card] "${held.name}" is over; using "${later.name}" for predictions`);
                nextEvent = later;
                transient = true;
            }
        }
        // ── Cache the most recently completed event. ──────────────────────────
        // *** THIS USED TO FILTER `events`, WHICH IS THE UPCOMING LIST. *** UFCStats
        // drops an event from the upcoming page once it is complete, so at exactly
        // the moment of the flip — the only moment this matters — the card that just
        // finished was already gone and `recentPast` was empty. setLastCompletedCard
        // was therefore never reached, and the stored value froze: after the
        // 2026-09-05 Paris card it still read "Hernandez vs. Rodrigues" from Aug 22,
        // two events stale, while upcoming_ufc_card had moved on to Noche UFC.
        //
        // It only ever fired in the narrow window where UFCStats still lists a
        // just-passed card as upcoming (the same quirk the 36h grace above exists
        // for), which is why the field looked like it worked.
        //
        // Consequences of it being stale are not cosmetic: the post-event cache
        // staleness check keys off these two records to decide a fighter has fought
        // since their UFCStats copy was cached, and the settle heal path can be
        // widened to trust it. Both are inert while this is wrong.
        // See [[project_settle_heal_orphan_window]].
        const fourteenDays = 14 * 24 * 60 * 60 * 1000;
        const pastFromUpcoming = events.filter((e) => e.ts < now && e.ts >= now - fourteenDays);
        // Prefer the completed page; fall back to the upcoming list for the window
        // where UFCStats has not moved the card across yet.
        const pastFromCompleted = (await loadCompletedEvents())
            .filter((e) => e.ts < now && e.ts >= now - fourteenDays);
        const recentPast = (pastFromCompleted.length ? pastFromCompleted : pastFromUpcoming)
            .sort((a, b) => b.ts - a.ts);
        if (recentPast.length) {
            const lastEvent = recentPast[0];
            try {
                const lastHtml = await ufcstatsFetchText(lastEvent.url);
                if (lastHtml) {
                    const lastFighters = [];
                    const lastRows = [...lastHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
                    for (const rowM of lastRows) {
                        const row = rowM[1];
                        if (row.includes('<th'))
                            continue;
                        const nameLinks = [...row.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+)\s*<\/a>/gi)];
                        if (nameLinks.length < 2)
                            continue;
                        const f1 = nameLinks[0][1].trim();
                        const f2 = nameLinks[1][1].trim();
                        if (!f1 || !f2 || f1 === '--' || f2 === '--')
                            continue;
                        lastFighters.push({ f1, f2 });
                    }
                    if (lastFighters.length) {
                        await StorageService.setLastCompletedCard({
                            event: lastEvent.name, date: lastEvent.date, url: lastEvent.url,
                            fighters: lastFighters, fetchedAt: Date.now(),
                        });
                    }
                }
            }
            catch { /* non-fatal */ }
        }
        const evHtml = await ufcstatsFetchText(nextEvent.url);
        if (!evHtml)
            throw new Error('UFCStats event page fetch failed (challenge or network)');
        // GLOW-UP 702 — where the card is. UFCStats writes it as
        // `<i class="b-list__box-item-title">Location:</i> Las Vegas, Nevada, USA </li>`,
        // and the old `/Location:\s*([^<]+)/` stopped at that `</i>`, so it never
        // matched: `location` has been empty on every card, and the model's venue
        // factors (altitude, cage size; resolveVenueFactor) have never run. Turning them
        // on moves leans (a MODEL_VERSION change, waiting on his OK), so the place goes
        // in its own field, `place`, which only the 🏟 APEX caution chip reads.
        const placeLi = evHtml.match(/Location:([\s\S]{0,400}?)<\/li>/i);
        const place = (placeLi?.[1] ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() || undefined;
        const location = undefined;
        if (place)
            console.log(`[UFC Card] Location: ${place}`);
        const fighters = [];
        const fightRows = [...evHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
        for (const rowM of fightRows) {
            const row = rowM[1];
            if (row.includes('<th'))
                continue;
            const nameLinks = [...row.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+)\s*<\/a>/gi)];
            if (nameLinks.length < 2)
                continue;
            const f1 = nameLinks[0][1].trim();
            const f2 = nameLinks[1][1].trim();
            if (!f1 || !f2 || f1 === '--' || f2 === '--')
                continue;
            // Extract scheduled rounds and weight class from the td cells.
            // UFCStats event page columns: W/L • Fighter • KD • STR • TD • SUB • Weight class • Method • Round • Time
            const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c => c[1]);
            let scheduledRounds = 3;
            let weightClass = null;
            for (const cell of cells) {
                const clean = cell.replace(/<[^>]+>/g, '').trim();
                if (!weightClass) {
                    const wc = parseWeightClass(clean);
                    if (wc)
                        weightClass = wc;
                }
                if (clean === '5')
                    scheduledRounds = 5;
            }
            // 757: a title fight is five rounds wherever it sits on the card.
            const title = isTitleRow(row);
            if (title)
                scheduledRounds = 5;
            fighters.push({ f1, f2, scheduledRounds, weightClass: weightClass ?? undefined, ...(title ? { roundsBy: 'title' } : {}) });
        }
        // UFCStats upcoming event pages don't expose the scheduled-round count in a
        // parseable cell, so the loop above leaves every fight at 3R (confirmed via a
        // storage dump: the main event itself came back as scheduledRounds:3). The
        // event NAME, however, reliably encodes the headliner
        // ("UFC Fight Night: Kape vs. Horiguchi"). Match those surnames to the scraped
        // fight and promote it to 5R so downstream round logic (badges, projection
        // normalization, predictor) has a real main-event signal instead of guessing
        // by array position.
        const headlinerMatch = (nextEvent.name || '').match(/:\s*(.+?)\s+vs\.?\s+(.+)$/i);
        if (headlinerMatch) {
            const surname = (s) => s.trim().toLowerCase().split(/\s+/).pop() || '';
            const h1 = surname(headlinerMatch[1]);
            const h2 = surname(headlinerMatch[2]);
            const nameHas = (full, sn) => {
                if (!sn)
                    return false;
                const parts = full.trim().toLowerCase().split(/\s+/);
                return parts[parts.length - 1] === sn || parts.includes(sn);
            };
            const mainEvent = fighters.find((f) => (nameHas(f.f1, h1) || nameHas(f.f2, h1)) && (nameHas(f.f1, h2) || nameHas(f.f2, h2)));
            if (mainEvent)
                mainEvent.scheduledRounds = 5;
        }
        let card = {
            event: nextEvent.name,
            date: nextEvent.date,
            url: nextEvent.url,
            fighters,
            fetchedAt: Date.now(),
            location,
            place,
        };
        // 757: his own rounds choices for this card survive the scrape.
        try {
            const ov = (await chrome.storage.local.get([ROUNDS_OVERRIDE_KEY]))[ROUNDS_OVERRIDE_KEY];
            card = applyRoundsOverrides(card, ov);
        }
        catch { /* no storage: keep the scrape */ }
        if (transient)
            return card;
        await StorageService.setUpcomingCard(card);
        schedulePostEventAlarm(card);
        return card;
    }
    catch (e) {
        console.error('[UFC] fetchUpcomingUFCCard failed:', e);
        return null;
    }
}
// ── FIND CARD FOR LOADED FIGHTERS ────────────────────────────────────────
// Searches both UFCStats upcoming and completed events for one whose fighters
// overlap with the provided names array. Used by report card when cached card
// doesn't match the event whose lines are currently loaded.
async function findCardForFighters(names) {
    const nameSet = new Set(names.map(n => n.toLowerCase().replace(/[^a-z ]/g, '')));
    const parseFighters = (html) => {
        const result = [];
        for (const rowM of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
            const row = rowM[1];
            if (row.includes('<th'))
                continue;
            const links = [...row.matchAll(/fighter-details\/[a-f0-9]+[^>]*>\s*([^<]+)\s*<\/a>/gi)];
            if (links.length < 2)
                continue;
            const f1 = links[0][1].trim();
            const f2 = links[1][1].trim();
            if (!f1 || !f2 || f1 === '--' || f2 === '--')
                continue;
            result.push({ f1, f2 });
        }
        return result;
    };
    const parseEventList = (html) => {
        const evts = [];
        for (const rowM of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
            const row = rowM[1];
            if (row.includes('<th'))
                continue;
            const linkM = row.match(/href="(http[^"]*event-details\/[a-f0-9]+)"/i);
            const nameM = row.match(/event-details\/[a-f0-9]+[^>]*>\s*([^<]+)\s*<\/a>/i);
            const dateM = row.match(/(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d+,\s+\d{4}/i);
            if (!linkM || !nameM || !dateM)
                continue;
            const ts = parseEventDateMs(dateM[0]);
            if (!Number.isFinite(ts))
                continue;
            evts.push({ name: nameM[1].trim(), date: dateM[0], url: linkM[1], ts });
        }
        return evts;
    };
    const overlaps = (fighters) => {
        let count = 0;
        for (const { f1, f2 } of fighters) {
            if (nameSet.has(f1.toLowerCase().replace(/[^a-z ]/g, '')) ||
                nameSet.has(f2.toLowerCase().replace(/[^a-z ]/g, '')))
                count++;
        }
        return count >= Math.ceil(fighters.length * 0.4);
    };
    try {
        const sources = [
            'http://www.ufcstats.com/statistics/events/upcoming?page=all',
            'http://www.ufcstats.com/statistics/events/completed?page=1',
        ];
        for (const src of sources) {
            const html = await ufcstatsFetchText(src);
            if (!html)
                continue;
            const evts = parseEventList(html);
            // Check most recent events first (completed page is reverse-chronological)
            const sorted = evts.slice().sort((a, b) => Math.abs(Date.now() - a.ts) - Math.abs(Date.now() - b.ts));
            for (const evt of sorted.slice(0, 8)) {
                try {
                    const evHtml = await ufcstatsFetchText(evt.url);
                    if (!evHtml)
                        continue;
                    const fighters = parseFighters(evHtml);
                    if (fighters.length >= 6 && overlaps(fighters)) {
                        const card = {
                            event: evt.name, date: evt.date, url: evt.url,
                            fighters, fetchedAt: Date.now(),
                        };
                        await StorageService.setLastCompletedCard(card);
                        return card;
                    }
                }
                catch { /* skip */ }
            }
        }
    }
    catch (e) {
        console.error('[UFC] findCardForFighters failed:', e);
    }
    return null;
}
// ── POST-EVENT ALARM ────────────────────────────────────────────────────
function schedulePostEventAlarm(card) {
    const eventTs = parseEventDateMs(card.date);
    if (!Number.isFinite(eventTs))
        return;
    // Don't schedule alarms for events more than 14 days away — the card detector
    // sometimes picks up a future event (e.g. Della Maddalena vs Prates) when the
    // sportsbooks post lines early. We only want alarms for the truly next event.
    const msUntilEvent = eventTs - Date.now();
    if (msUntilEvent > 14 * 24 * 60 * 60 * 1000) {
        console.log(`[UFC Settle] Skipping alarm — "${card.event}" is more than 14 days away`);
        return;
    }
    const now = Date.now();
    // ── Live settle: poll UFCStats every 5 min through the card's day ──
    // UFCStats posts each fight as it completes, so this grades fights in real time.
    const liveEndTs = eventTs + LIVE_SETTLE_HOURS * 60 * 60 * 1000; // 556h: was 8h, which ended at 8 AM
    if (now < liveEndTs) {
        // Start polling at event time (or immediately if event already started)
        const liveStartTs = Math.max(now + 60000, eventTs); // at least 1 min from now
        chrome.alarms.create(LIVE_SETTLE_ALARM, { when: liveStartTs, periodInMinutes: 5 });
        console.log(`[UFC Settle] Live alarm scheduled from ${new Date(liveStartTs).toISOString()} every 5 min for "${card.event}"`);
    }
    else {
        // Event window already passed — attempt settle immediately (non-blocking)
        console.log(`[UFC Settle] Event "${card.event}" already past, attempting settle now`);
        fetchAndSettleFromUFCStats().then(({ settled }) => {
            if (settled > 0)
                notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled });
        }).catch(() => { });
    }
    // ── Post-event settle: one final pass 28h after event start ──
    // Ensures any stats UFCStats posts late (corrections, slow events) get captured.
    const alarmTs = eventTs + 28 * 60 * 60 * 1000;
    if (alarmTs > now) {
        chrome.alarms.create(POST_EVENT_SETTLE_ALARM, { when: alarmTs });
        console.log(`[UFC Settle] Post-event alarm set for ${new Date(alarmTs).toISOString()} ("${card.event}")`);
    }
    // ── Line refresh alarm: auto-scrape lines on fight week and fight day ──
    void scheduleLineRefresh(card);
}
// ── 556k FIGHT-DAY LINES ─────────────────────────────────────────────
// The refresh used to stop at the card day's midnight (UFCStats dates a card to
// the day), so on fight day nothing fetched lines unless he pressed Auto-fetch:
// Saturday's moves, late scratches and the closing line the ENTRY → CLOSE check
// grades against all came from Friday night. Now it runs every 30 minutes on card
// day until 10 minutes before the first fight (the books' own start times), and
// stops sooner once a fight on the card has graded. With no start time from any
// book it stops at noon, the old midnight stop's safe side for US cards.
const CARD_DAY_REFRESH_MIN = 30;
const NO_BELL_STOP_MS = 12 * 60 * 60 * 1000;
/** Fold one fetch's start times in and keep the upcoming card's first bell current. */
async function noteFightStarts(src, seen) {
    if (!seen.length)
        return;
    try {
        const raw = await new Promise((res) => chrome.storage.local.get([FIGHT_STARTS_KEY, CARD_START_KEY, 'upcoming_ufc_card'], res));
        const starts = mergeFightStarts(raw[FIGHT_STARTS_KEY], seen, src);
        const card = raw.upcoming_ufc_card;
        const bell = card ? cardFirstBell(card, starts) : null;
        const prev = raw[CARD_START_KEY];
        const write = { [FIGHT_STARTS_KEY]: starts };
        const moved = !!bell && (!prev || prev.at !== bell.at || prev.event !== bell.event || prev.date !== bell.date);
        if (moved)
            write[CARD_START_KEY] = bell;
        await new Promise((res) => chrome.storage.local.set(write, () => res()));
        if (moved && card && bell) {
            console.log(`[UFC Lines] First bell for "${card.event}": ${new Date(bell.at).toISOString()} (${bell.src}, ${bell.fighter})`);
            void scheduleLineRefresh(card);
        }
    }
    catch (e) {
        console.warn('[UFC Lines] Could not save fight start times:', e);
    }
}
/** When the line refresh stops for this card: just before its first bell, or now once a fight has graded. */
async function lineRefreshStopTs(card, eventTs) {
    const raw = await new Promise((res) => chrome.storage.local.get([CARD_START_KEY, CARD_STARTED_KEY], res));
    const started = forCard(raw[CARD_STARTED_KEY], card);
    if (started)
        return Math.min(started.at, eventTs + NO_BELL_STOP_MS);
    const bell = forCard(raw[CARD_START_KEY], card);
    return bell ? bell.at - FIRST_BELL_LEAD_MS : eventTs + NO_BELL_STOP_MS;
}
async function scheduleLineRefresh(card) {
    const eventTs = parseEventDateMs(card.date);
    if (!Number.isFinite(eventTs))
        return;
    const now = Date.now();
    const stopTs = await lineRefreshStopTs(card, eventTs);
    if (now >= stopTs) {
        chrome.alarms.clear(LINE_REFRESH_ALARM);
        return;
    }
    // Fight day: every 30 min. The day before (<24h to the card's date): every 45.
    // Thu/Fri (1-3 days out): every 90. Earlier fight week (3-7 days): every 4h.
    const hoursUntilEvent = (eventTs - now) / (60 * 60 * 1000);
    let periodMin = null;
    if (hoursUntilEvent <= 0)
        periodMin = CARD_DAY_REFRESH_MIN;
    else if (hoursUntilEvent <= 24)
        periodMin = 45;
    else if (hoursUntilEvent <= 72)
        periodMin = 90;
    else if (hoursUntilEvent <= 168)
        periodMin = 240;
    if (periodMin == null)
        return;
    const existing = await new Promise((res) => chrome.alarms.get(LINE_REFRESH_ALARM, res));
    if (stopTs - now <= periodMin * 60 * 1000) {
        // The last fetch goes in just before the stop, not up to a whole period early.
        const when = stopTs - LAST_REFRESH_MARGIN_MS;
        if (when <= now + 30 * 1000) {
            chrome.alarms.clear(LINE_REFRESH_ALARM);
            return;
        }
        if (existing && existing.periodInMinutes == null && Math.abs(existing.scheduledTime - when) < 1000)
            return;
        chrome.alarms.create(LINE_REFRESH_ALARM, { when });
        console.log(`[UFC Lines] Last line refresh before the card at ${new Date(when).toISOString()}`);
        return;
    }
    // Re-scheduling at the same pace would push the next fetch back a whole period.
    if (existing?.periodInMinutes === periodMin)
        return;
    chrome.alarms.create(LINE_REFRESH_ALARM, { delayInMinutes: periodMin, periodInMinutes: periodMin });
    console.log(`[UFC Lines] Line refresh alarm set every ${periodMin} min (${Math.round(hoursUntilEvent)}h until the card's day, stops ${new Date(stopTs).toISOString()})`);
}
// Update the extension icon badge with the count of past-event unresolved props.
// Badge is amber with count when pending, cleared when all settled.
async function updatePendingBadge() {
    try {
        const raw = await new Promise((res) => chrome.storage.local.get(['prop_archive_v1'], res));
        const archive = Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
        const nowTs = Date.now();
        const pendingCount = archive.filter(r => Number.isFinite(Number(r.line)) && Number(r.line) > 0 &&
            !Number.isFinite(Number(r.result)) &&
            Date.parse(r.date) < nowTs).length;
        chrome.action.setBadgeText({ text: pendingCount > 0 ? String(pendingCount) : '' });
        if (pendingCount > 0) {
            chrome.action.setBadgeBackgroundColor({ color: '#e8a838' });
        }
    }
    catch (e) {
        console.warn('[UFC Badge] Failed to update badge:', e);
    }
}
async function runSettle() {
    const res = await fetchAndSettleFromUFCStats();
    if (res.busy)
        return { busy: true, settled: 0 };
    const { settled, errors } = res;
    if (settled > 0) {
        console.log(`[UFC Settle] Settled ${settled} record(s)`);
        notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled });
    }
    if (errors.length)
        console.log(`[UFC Settle] Errors: ${errors.join(', ')}`);
    // Backfill propagates results to any related unresolved rows
    const { changed } = await PropArchiveService.backfillUnresolvedFromKnownOutcomes({ minHoursBetweenRuns: 0 });
    if (changed > 0) {
        console.log(`[UFC Settle] Backfill: ${changed} additional records resolved`);
        notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: changed });
    }
    void updatePendingBadge();
    return { settled: settled + changed };
}
// Fire when the scheduled post-event or live alarm triggers
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === DK_SGP_PROBE_SOON_ALARM) {
        void dkSgpHourly().catch(() => { });
        return;
    } // 800: the pricer, not the probe
    if (alarm.name === CARD_WEEK_AUTO_ALARM) {
        void dkSgpHourly().catch(() => { }); // 800
        cardWeekAutoCheck('auto').catch(e => console.warn('[Card week] autopilot check failed:', e));
        void recheckRecentCard('hourly'); // 667c
        roundSpreadScorecards().catch(e => console.warn('[Scorecards] check failed:', e));
        return;
    }
    if (alarm.name === LINE_REFRESH_ALARM) {
        console.log('[UFC Lines] Auto-refresh alarm fired — scraping all platforms...');
        // Stop refreshing once the card's first fight is near (556k: was the card day's midnight)
        chrome.storage.local.get(['upcoming_ufc_card'], async (res) => {
            const card = res?.upcoming_ufc_card;
            const eventTs = card?.date ? parseEventDateMs(card.date) : NaN;
            if (card && Number.isFinite(eventTs)) {
                if (Date.now() >= await lineRefreshStopTs(card, eventTs)) {
                    chrome.alarms.clear(LINE_REFRESH_ALARM);
                    console.log('[UFC Lines] Card about to start — line refresh alarm cleared');
                    return;
                }
                await scheduleLineRefresh(card); // the fight-day pace starts at midnight
            }
            autoScrapeAllPlatforms().catch(e => console.error('[UFC Lines] Auto-refresh error:', e));
        });
        return;
    }
    if (alarm.name === LIVE_PACE_ALARM) {
        chrome.alarms.get(LIVE_SETTLE_ALARM, (live) => {
            if (!live) {
                chrome.alarms.clear(LIVE_PACE_ALARM);
                return;
            }
            void liveReadThenGrade(); // 658: a fight that just ended grades now
        });
        return;
    }
    if (alarm.name === LIVE_SETTLE_ALARM) {
        console.log('[UFC Settle] Live alarm fired — checking UFCStats for new results...');
        // Stop the live alarm once we're past the live window (556h: the card's whole day)
        const raw = chrome.storage.local.get(['upcoming_ufc_card'], (res) => {
            const card = res?.upcoming_ufc_card;
            const eventTs = card?.date ? parseEventDateMs(card.date) : NaN;
            if (Number.isFinite(eventTs) && Date.now() > eventTs + LIVE_SETTLE_HOURS * 60 * 60 * 1000) {
                chrome.alarms.clear(LIVE_SETTLE_ALARM);
                chrome.alarms.clear(LIVE_PACE_ALARM);
                console.log('[UFC Settle] Live alarm window ended — alarm cleared');
            }
            else {
                armLivePace();
            }
        });
        void raw; // suppress unused var
        runSettle()
            .then(r => { if (r.settled > 0)
            void requestPhonePush('live settle'); }) // 729
            .catch(e => console.error('[UFC Settle] Live settle error:', e))
            .finally(() => { void liveReadThenGrade(); void roundSpreadScorecards().catch(() => { }); });
        return;
    }
    if (alarm.name === POST_EVENT_SETTLE_ALARM) {
        console.log('[UFC Settle] Post-event alarm fired — final settle pass from UFCStats...');
        // Cancel live alarm — post-event alarm takes over
        chrome.alarms.clear(LIVE_SETTLE_ALARM);
        chrome.alarms.clear(LIVE_PACE_ALARM);
        // 583: and one last read of the scorecards once the card is over, whatever the wait.
        runSettle().catch(e => console.error('[UFC Settle] Post-event settle error:', e)).finally(() => { void pushFightNight(); void roundSpreadScorecards(true).catch(() => { }); });
    }
});
// ── GLOW-UP 566 · live pace: the rounds UFCStats has posted so far ─────────
// On each live tick, after the settle, the card's UFCStats event page says which
// bouts have a result. The two lowest without one (the fight on now and the one
// after it) are read when you hold a leg on them, and their posted rounds go to
// live_rounds_v1 (services/live-pace.ts) for the fight night tracker. Written
// only when a round changed, so a quiet tick doesn't trigger a phone sync.
let _liveReadBusy = false;
const _liveGradeTries = new Map();
const _estimateFinalTriedAt = new Map();
let _estimateFinalCard = 0;
/** 658: true when a fight you hold a leg on just got its result on UFCStats (its
 *  page went final, or the event page lists it while its legs are ungraded), so
 *  the caller grades now rather than at the next 5-minute settle. */
async function readLiveRounds() {
    // 580a: the 2-minute tick and the live settle can land together; one read at a time.
    if (_liveReadBusy)
        return false;
    _liveReadBusy = true;
    let fresh = false;
    try {
        const raw = await chrome.storage.local.get([...FIGHT_NIGHT_KEYS, USER_NAME_ALIASES_KEY, FN_ESTIMATE_SCORE_KEY]);
        try {
            applyUserNameAliases(raw[USER_NAME_ALIASES_KEY]);
        }
        catch { /* built-in map only */ }
        const st = buildFightNight(raw);
        const card = raw.upcoming_ufc_card;
        if (!st?.live || !card?.url || !/ufcstats\.com\/event-details\//i.test(card.url))
            return false;
        const held = st.bouts.filter(b => !b.done && b.legs.some(l => l.outcome === 'pending')).map(b => [fnNormName(b.f1), fnNormName(b.f2)]);
        const estimateStore = fnEstimateStore(raw[FN_ESTIMATE_SCORE_KEY]);
        const sameCardDate = card.date === st.date;
        if (!held.length && !(sameCardDate && estimateNeedsFinal(estimateStore, st.ts)))
            return false;
        if (_estimateFinalCard !== st.ts) {
            _estimateFinalCard = st.ts;
            _estimateFinalTriedAt.clear();
        }
        const evHtml = await ufcstatsFetchText(card.url, { signal: AbortSignal.timeout(12000) });
        if (!evHtml)
            return false;
        const prev = raw[LIVE_ROUNDS_KEY];
        const same = prev?.v === 1 && prev.key === st.key;
        const bouts = same ? { ...prev.bouts } : {};
        let changed = !same;
        // 658: a bout you hold a leg on that the event page lists with a result while
        // its legs are still ungraded: grade now. Twice per bout at most, so a leg that
        // can't grade (no archive row for it) doesn't turn every tick into a settle.
        const links = eventBoutLinks(evHtml);
        if (sameCardDate)
            await updateEstimateScore(s => trackEstimateLines(s, st, links));
        let estimateOnlyReads = 0;
        for (const x of links) {
            if (!x.done)
                continue;
            const [p, q] = x.names.map(fnNormName);
            const n = _liveGradeTries.get(x.url) || 0;
            const needsGrade = n < 2 && held.some(([a, b]) => (a === p && b === q) || (a === q && b === p));
            // Normal settlement may already have graded the leg. A tracked scorecard
            // row still needs a verified final page to tell a miss from an exclusion.
            if (!needsGrade) {
                const now = Date.now();
                if (!sameCardDate || estimateOnlyReads >= 2 || !estimateNeedsFinal(estimateStore, st.ts, x.url) ||
                    now - (_estimateFinalTriedAt.get(x.url) || 0) < 6 * 60000)
                    continue;
                _estimateFinalTriedAt.set(x.url, now);
                estimateOnlyReads++;
            }
            // 665: the event page flags a bout before its fight page is final; grading
            // then wrote zeros. Only a final page counts (the 5-minute settle waits too).
            const page = await ufcstatsFetchText(x.url, { signal: AbortSignal.timeout(12000) }).catch(() => null);
            if (!page || !fightPageFinal(page)) {
                console.log(`[Live pace] ${x.names.join(' vs ')}: result flagged, fight page not final yet`);
                continue;
            }
            const at = Date.now();
            await updateEstimateScore(s => settleEstimateFight(s, x.url, page, at));
            if (needsGrade) {
                _liveGradeTries.set(x.url, n + 1);
                fresh = true;
            }
        }
        for (const l of links.filter(x => !x.done).slice(-2)) {
            const [a, b] = l.names.map(fnNormName);
            if (!held.some(([x, y]) => (x === a && y === b) || (x === b && y === a)))
                continue;
            const html = await ufcstatsFetchText(l.url, { signal: AbortSignal.timeout(12000) });
            const lb = html ? parseLiveRounds(html, l.url, Date.now()) : null;
            if (!lb)
                continue;
            if (lb.final && html)
                await updateEstimateScore(s => settleEstimateFight(s, l.url, html, lb.at));
            else if (sameCardDate && lb.rounds.some(side => side.length === 2))
                await updateEstimateScore(s => freezeEstimateReads(s, st, lb));
            const was = bouts[l.url];
            const firstR2At = firstOfficialR2At(lb, was);
            if (firstR2At !== undefined)
                lb.firstR2At = firstR2At;
            if (!was || was.firstR2At !== lb.firstR2At || was.final !== lb.final || JSON.stringify(was.rounds) !== JSON.stringify(lb.rounds)) {
                bouts[l.url] = lb;
                changed = true;
            }
            if (lb.final && !was?.final)
                fresh = true;
            console.log(`[Live pace] ${l.names.join(' vs ')}: ${lb.rounds[0].length} round(s) posted${lb.final ? ', final' : ''}`);
        }
        if (changed)
            await chrome.storage.local.set({ [LIVE_ROUNDS_KEY]: { v: 1, key: st.key, at: Date.now(), bouts } });
    }
    catch (e) {
        console.warn('[Live pace] read failed:', e instanceof Error ? e.message : String(e));
    }
    finally {
        _liveReadBusy = false;
    }
    return fresh;
}
// ── GLOW-UP 658 · grade a fight as soon as its result posts ─────────────
// The live settle grades every 5 minutes; the 2-minute pace tick only read the
// rounds. Now, when that read sees a new result on UFCStats (a fight just ended),
// it grades right then, so a fight's legs and slips settle about 2 minutes after
// the result posts instead of up to 5, and the phone hears it on the same push.
let _liveGradeAt = 0;
async function liveReadThenGrade(force = false) {
    const fresh = await readLiveRounds().catch(() => false);
    // One extra settle per new result; a burst of ticks (or GRADE NOW taps) can't stack them.
    if ((fresh || force) && Date.now() - _liveGradeAt > 45000) {
        _liveGradeAt = Date.now();
        if (fresh)
            console.log('[Live pace] a fight has its result on UFCStats; grading now');
        // 729: the 5-minute settle often lands on the same minute. Its read may have
        // come before the result posted, so wait for it and grade again rather than
        // skip ("already running") and leave the fight for the next 5-minute pass.
        let r = await runSettle().catch(e => { console.error('[UFC Settle] Live grade error:', e); return null; });
        for (let i = 0; r?.busy && i < 6; i++) {
            await new Promise(res => setTimeout(res, 10000));
            r = await runSettle().catch(e => { console.error('[UFC Settle] Live grade error:', e); return null; });
        }
        if (force)
            await readLiveRounds().catch(() => false);
        // 729: a fight just graded: the phone's full copy (ledgers, slips) follows now,
        // not at the next 15-minute push.
        if ((r?.settled ?? 0) > 0) {
            await pushFightNight(true);
            void requestPhonePush('live grade');
            return;
        }
    }
    await pushFightNight(force);
}
// ── GLOW-UP 658 · the live check comes back after an update ─────────────
// Every merge reloads the extension (578 / 607), and a reload drops Chrome's
// alarms. The phone sync's alarm is put back when the service worker starts; the
// live settle's was only put back by the startup catch-up, which needs archive
// rows with no result, and a row's stored NaN reads back as null, which it counts
// as a result. So an update on card day could stop the grading until the next
// card fetch. This puts the live settle, the 2-minute tick and the post-card pass
// back whenever the service worker starts and with the 30-second update watch,
// while the card is in its live window.
async function ensureLiveWatch(why) {
    try {
        const card = (await chrome.storage.local.get(['upcoming_ufc_card'])).upcoming_ufc_card;
        const eventTs = card?.date ? parseEventDateMs(card.date) : NaN;
        const now = Date.now();
        if (!card || !Number.isFinite(eventTs) || now < eventTs || now >= eventTs + LIVE_SETTLE_HOURS * 3600000)
            return false;
        let back = false;
        if (!(await chrome.alarms.get(LIVE_SETTLE_ALARM))) {
            chrome.alarms.create(LIVE_SETTLE_ALARM, { delayInMinutes: 1, periodInMinutes: 5 });
            back = true;
        }
        const pace = await chrome.alarms.get(LIVE_PACE_ALARM);
        if (!pace || pace.periodInMinutes !== LIVE_PACE_MIN)
            chrome.alarms.create(LIVE_PACE_ALARM, { delayInMinutes: LIVE_PACE_MIN, periodInMinutes: LIVE_PACE_MIN });
        const post = eventTs + 28 * 3600000;
        if (post > now && !(await chrome.alarms.get(POST_EVENT_SETTLE_ALARM)))
            chrome.alarms.create(POST_EVENT_SETTLE_ALARM, { when: post });
        if (back)
            console.log(`[UFC Settle] live grading was off (${why}); back on for "${card.event}"`);
        return back;
    }
    catch {
        return false;
    }
}
// ── GLOW-UP 556h · fight night tracker summary for the phone ─────────────
// After each live settle, the same summary the analyzer's 📺 Fight night window
// shows goes to the phone site (cloud-sync pushLive: only when it changed, or
// every 10 minutes), so the phone's tracker keeps up without a full download.
async function pushFightNight(force = false) {
    try {
        const raw = await chrome.storage.local.get([...FIGHT_NIGHT_KEYS, USER_NAME_ALIASES_KEY, CARD_STARTED_KEY]);
        try {
            applyUserNameAliases(raw[USER_NAME_ALIASES_KEY]);
        }
        catch { /* built-in map only */ }
        const state = buildFightNight(raw);
        // 556k — the card's first graded fight ends the fight-day line refresh, whatever the start times said.
        const up = raw.upcoming_ufc_card;
        if (state?.live && state.done > 0 && up?.date === state.date && !forCard(raw[CARD_STARTED_KEY], up)) {
            const mark = { event: up.event, date: up.date, at: Date.now() };
            await chrome.storage.local.set({ [CARD_STARTED_KEY]: mark });
            chrome.alarms.clear(LINE_REFRESH_ALARM);
            console.log(`[UFC Lines] "${up.event}" has a graded fight — line refresh stopped`);
        }
        if (state?.live)
            await pushLive(state, force);
        // 612 / 614: the phone hears what changed: slips settled, the fight up next, legs called live.
        if (state)
            await alertPhoneForFightNight(state);
        // 580f: a finished card's recap stays for the weekly study (near misses, best and worst bets).
        if (state?.recap) {
            const prev = ((await chrome.storage.local.get([FIGHT_NIGHT_RECAP_KEY]))[FIGHT_NIGHT_RECAP_KEY] || {});
            const entry = { event: state.event, date: state.date, ...state.recap };
            const was = prev[state.key];
            if (!was || JSON.stringify({ ...was, at: 0 }) !== JSON.stringify({ ...entry, at: 0 })) {
                const next = { ...prev, [state.key]: { ...entry, at: Date.now() } };
                const keep = Object.entries(next).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 12);
                await chrome.storage.local.set({ [FIGHT_NIGHT_RECAP_KEY]: Object.fromEntries(keep) });
            }
        }
    }
    catch (e) {
        console.warn('[UFC Settle] fight night summary failed:', e);
    }
}
// ── GLOW-UP 557e · round spreads from ufc.com's Official Scorecards ──────
// A round spread leg whose round went to the judges waits on each judge's
// score for that round. After the card's settle, this reads ufc.com's Official
// Scorecards for every fight that has such a leg and writes RSD<round> rows
// (services/scorecards.ts). It runs after each live and post-card settle, on
// SETTLE, and on the hourly card-week tick, but only while a leg is waiting,
// at most every 30 minutes per card, and not past 5 days after the card.
// What each try found sits in scorecards_v1; SCORECARDS_NOW runs it at once
// and answers with the same notes.
let _scorecardsRun = null;
let _scorecardsForced = false;
function roundSpreadScorecards(force = false) {
    // 581: a forced run asked for while a timed one is going (Settle starts
    // both) waits for it and then runs, rather than taking its skipped answer.
    if (_scorecardsRun && force && !_scorecardsForced)
        return _scorecardsRun.catch(() => null).then(() => roundSpreadScorecards(true));
    if (!_scorecardsRun) {
        _scorecardsForced = force;
        _scorecardsRun = readRoundSpreadScorecards(force).finally(() => { _scorecardsRun = null; });
    }
    return _scorecardsRun;
}
async function readRoundSpreadScorecards(force) {
    const raw = await chrome.storage.local.get(['best_picks_placed_v1', 'parlay_placed_v1', 'prop_archive_v1', SCORECARDS_KEY, USER_NAME_ALIASES_KEY]);
    try {
        applyUserNameAliases(raw[USER_NAME_ALIASES_KEY]);
    }
    catch { /* built-in map only */ }
    const archive = Array.isArray(raw.prop_archive_v1) ? raw.prop_archive_v1 : [];
    const byEvent = spreadFights(raw.best_picks_placed_v1, raw.parlay_placed_v1, archive);
    if (!byEvent.size)
        return { wrote: 0, notes: ['no round spread or point deducted leg is waiting on the scorecards'] };
    const now = Date.now();
    const state = { ...(raw[SCORECARDS_KEY] || {}) };
    const text = async (url) => {
        // 585: no-store, or Chrome hands back the copy from the first read (UFC 333's
        // article before Merab's card was added) for hours.
        const res = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store', headers: { 'Accept': 'text/html' } });
        if (!res.ok)
            throw new Error(`${new URL(url).pathname} answered ${res.status}`);
        const body = await res.text();
        void capturePage(url, body); // 594: card-night copy
        return body;
    };
    const rows = [];
    const notes = [];
    for (const [event, fights] of byEvent) {
        const prev = state[event];
        const cardTs = Date.parse(fights[0].date);
        if (!force && Number.isFinite(cardTs) && now - cardTs > SCORECARDS_GIVE_UP_MS)
            continue;
        // 583: on card night every live settle (5 min) looks, so a spread grades
        // within minutes of its fight's scorecard going up; later, every 30 min.
        const gap = Number.isFinite(cardTs) && now - cardTs < SCORECARDS_CARD_NIGHT_MS ? SCORECARDS_LIVE_RETRY_MS : SCORECARDS_RETRY_MS;
        if (!force && prev && now - prev.at < gap)
            continue;
        let got;
        try {
            got = await readCardScorecards(event, fights, { text, pixels: scorecardPixels });
        }
        catch (e) {
            got = { rows: [], notes: [`${event}: ${e instanceof Error ? e.message : String(e)}`], article: null };
        }
        rows.push(...got.rows);
        notes.push(...got.notes);
        state[event] = { at: now, tries: (prev?.tries || 0) + 1, ...(got.article ? { article: got.article } : {}), notes: got.notes };
        console.log(`[Scorecards] ${event}: ${got.notes.join(' | ')}`);
    }
    for (const [k, v] of Object.entries(state))
        if (now - (v?.at || 0) > 30 * 86400000)
            delete state[k];
    await chrome.storage.local.set({ [SCORECARDS_KEY]: state });
    let wrote = 0;
    if (rows.length) {
        await PropArchiveService.mutate((fresh) => {
            const have = new Set(fresh.filter(r => String(r.propType || '').startsWith('RSD') || r.propType === 'PTD')
                .map(r => `${fnNormName(r.fighter)}|${String(r.event || '').toLowerCase()}|${r.propType}`));
            for (const r of rows) {
                const k = `${fnNormName(r.fighter)}|${r.event.toLowerCase()}|${r.propType}`;
                if (have.has(k))
                    continue;
                have.add(k);
                fresh.push({ fighter: r.fighter, opponent: r.opponent, event: r.event, date: r.date, propType: r.propType, result: r.result });
                wrote++;
            }
            return fresh;
        });
        if (wrote)
            notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: wrote });
    }
    return { wrote, notes };
}
/** 596: the judges' scores for one round, typed in from ⚖ on a round spread leg
 *  (laptop or phone): writes the fighter's RSD<round> row (his three-judge total
 *  minus the opponent's) and the opponent's mirror, replacing any the scorecard
 *  reader wrote, on the fight his newest RND row belongs to. */
async function setRoundSpreadByHand(fighter, round, margin) {
    if (!fighter || !(round >= 1 && round <= 5) || !Number.isFinite(margin) || Math.abs(margin) > 15)
        return false;
    const raw = await chrome.storage.local.get([USER_NAME_ALIASES_KEY]);
    try {
        applyUserNameAliases(raw[USER_NAME_ALIASES_KEY]);
    }
    catch { /* built-in map only */ }
    const who = fnNormName(fighter);
    let ok = false;
    await PropArchiveService.mutate((fresh) => {
        const now = Date.now();
        const rnd = fresh
            .filter(r => r.propType === 'RND' && fnNormName(r.fighter) === who && now - Date.parse(String(r.date || '')) < 21 * 86400000)
            .sort((a, b) => Date.parse(String(b.date)) - Date.parse(String(a.date)))[0];
        if (!rnd)
            return fresh;
        const ev = String(rnd.event || '').toLowerCase();
        const opp = String(rnd.opponent || '');
        const pt = `RSD${round}`;
        const mine = (r, name) => r.propType === pt && String(r.event || '').toLowerCase() === ev && fnNormName(r.fighter) === fnNormName(name);
        const kept = fresh.filter(r => !mine(r, rnd.fighter) && !(opp && mine(r, opp)));
        kept.push({ fighter: rnd.fighter, opponent: opp, event: rnd.event, date: rnd.date, propType: pt, result: margin });
        if (opp)
            kept.push({ fighter: opp, opponent: rnd.fighter, event: rnd.event, date: rnd.date, propType: pt, result: -margin });
        ok = true;
        return kept;
    });
    if (ok)
        notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: 1 });
    return ok;
}
// ── NOTIFY ANALYZER TABS ───────────────────────────────────────────────
function notifyAnalyzerTabs(msg) {
    const analyzerUrl = chrome.runtime.getURL('analyzer.html');
    chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
            if (!tab.url)
                return;
            if (tab.url === analyzerUrl || tab.url.startsWith(analyzerUrl)) {
                chrome.tabs.sendMessage(tab.id, msg).catch(() => { });
            }
        });
    });
}
// Export for testing
globalThis.ufc_data = {
    store,
};
// GLOW-UP 532: mirror storage to the phone website (inert until web/setup.mjs runs).
initCloudSync();
// GLOW-UP 556d: GRADE / VOID / FIX ALL tapped on the phone's stuck rows.
onPhoneMessage(async (msg) => {
    // 556f: ▶ RUN ON LAPTOP tapped in the phone's Card week window.
    if (msg.type === 'RUN_CARD_WEEK') {
        await cardWeekAutoCheck('phone');
        return;
    }
    // 721: ⚡ GENERATE ON LAPTOP tapped in the phone's Predictions panel.
    if (msg.type === 'RUN_PREDICTIONS') {
        await runPredictionsForPhone();
        return;
    }
    if (msg.type === 'REPAIR_CACHE') {
        await repairCacheForPhone();
        return;
    }
    // 658: ⚡ GRADE NOW in the phone's Fight night window.
    if (msg.type === 'GRADE_LIVE') {
        await ensureLiveWatch('phone');
        await liveReadThenGrade(true);
        return;
    }
    // 584: 📱 Sync now on the phone also reads waiting round spreads' scorecards
    // first, so the snapshot it brings back has them graded.
    if (msg.type === 'PUSH_NOW') {
        await roundSpreadScorecards(true).catch(() => null);
        return;
    }
    // 578: ↻ Reload laptop. From an alarm, so this pull records the request as
    // done before the reload ends the service worker.
    if (msg.type === 'RELOAD_EXTENSION') {
        void chrome.alarms.create(UPDATE_RELOAD_ALARM, { delayInMinutes: 0.5 });
        return;
    }
    // 596: ⚖ judges' scores typed in on the phone.
    if (msg.type === 'SET_ROUND_SPREAD') {
        const ok = await setRoundSpreadByHand(String(msg['fighter'] || ''), Number(msg['round']), Number(msg['margin']));
        void updatePendingBadge();
        console.log(`[Phone sync] round spread from the phone: ${String(msg['fighter'])} R${String(msg['round'])} ${String(msg['margin'])} ${ok ? 'saved' : 'not matched'}`);
        return;
    }
    if (msg.type !== 'RESOLVE_STUCK')
        return;
    const fixed = await resolveStuckRows(Array.isArray(msg['items']) ? msg['items'] : []);
    if (fixed > 0)
        notifyAnalyzerTabs({ type: 'ARCHIVE_SETTLED', settled: fixed });
    void updatePendingBadge();
    console.log(`[Phone sync] fixed ${fixed} stuck row(s) from the phone`);
});
// ── GLOW-UP 556f · Card week on autopilot ───────────────────────────────────
// Hourly, 8 AM to 11 PM: if the finished card (the same pick the analyzer's Card
// week window makes) still has steps left, hand the run to an analyzer tab, or
// open one in the background, since Generate Predictions runs in the page. The
// tab records what happened in card_week_auto_v1. After a try it waits 3h when
// results or the next card weren't up, 12h when a step needs him, and gives up
// on a card after 6 tries (Card week still works by hand). A run asked for from
// the phone skips the hours, the waits and the off switch.
const CARD_WEEK_AUTO_ALARM = 'card_week_auto';
const CW_AUTO_WAIT_MS = {
    run: 45 * 60000, wait: 3 * 3600000, stop: 12 * 3600000, done: 0,
};
const CW_AUTO_MAX_TRIES = 6;
async function cardWeekAutoCheck(by) {
    const raw = await chrome.storage.local.get(['upcoming_ufc_card', 'last_completed_ufc_card', CARD_WEEK_KEY, CARD_WEEK_AUTOPILOT_KEY, CARD_WEEK_AUTO_KEY]);
    const status = (raw[CARD_WEEK_AUTO_KEY] || {});
    const { finished } = pickCardWeekCards(raw['upcoming_ufc_card'], raw['last_completed_ufc_card']);
    if (by === 'auto') {
        if (raw[CARD_WEEK_AUTOPILOT_KEY]?.on === false)
            return;
        const hour = new Date().getHours();
        if (hour < 8 || hour >= 23)
            return;
        if (!finished || !cardWeekStepsLeft(raw[CARD_WEEK_KEY], finished).length)
            return;
        if (status.key === finished.key) {
            if ((status.tries || 0) >= CW_AUTO_MAX_TRIES)
                return;
            if (status.at && Date.now() - status.at < CW_AUTO_WAIT_MS[status.outcome || 'done'])
                return;
        }
    }
    const same = !!finished && status.key === finished.key;
    const tries = (same ? status.tries || 0 : 0) + (by === 'auto' ? 1 : 0);
    await chrome.storage.local.set({ [CARD_WEEK_AUTO_KEY]: { ...(same ? status : {}), key: finished?.key, event: finished?.event, at: Date.now(), outcome: 'run', msg: '', by, tries } });
    // 730: tell the phone at once that the laptop has it.
    if (by === 'phone')
        void requestPhonePush('card week started');
    const url = chrome.runtime.getURL('analyzer.html');
    const tabs = (await chrome.tabs.query({})).filter(t => t.id != null && !t.discarded && !!t.url && t.url.startsWith(url));
    for (const tab of tabs) {
        try {
            await chrome.tabs.sendMessage(tab.id, { type: 'CARD_WEEK_AUTO', by });
            console.log(`[Card week] autopilot (${by}) handed to the open analyzer tab`);
            return;
        }
        catch { /* that tab isn't listening (still loading, or asleep); try the next */ }
    }
    await chrome.tabs.create({ url: `${url}?cardweek=auto&by=${by}`, active: false });
    console.log(`[Card week] autopilot (${by}) opened an analyzer tab to run it`);
}
// 721: Generate Predictions asked for from the phone. It runs in the page, so it is
// handed to an open analyzer tab, or one is opened in the background to run it. The
// tab writes its progress to phone_gen_pred_v1, which syncs back to the phone.
async function runPredictionsForPhone() {
    await chrome.storage.local.set({ phone_gen_pred_v1: { at: Date.now(), state: 'queued', msg: 'The laptop got the request and is opening the analyzer.' } });
    const url = chrome.runtime.getURL('analyzer.html');
    const tabs = (await chrome.tabs.query({})).filter(t => t.id != null && !t.discarded && !!t.url && t.url.startsWith(url));
    for (const tab of tabs) {
        try {
            await chrome.tabs.sendMessage(tab.id, { type: 'GEN_PREDICTIONS' });
            console.log('[Predictions] phone run handed to the open analyzer tab');
            return;
        }
        catch { /* not listening; try the next */ }
    }
    await chrome.tabs.create({ url: `${url}?genpred=phone`, active: false });
    console.log('[Predictions] opened an analyzer tab to run the phone\'s Generate Predictions');
}
// 866: Archive's ⟳ Repair from Cache asked for from the phone. Like 721, it runs in
// the page: handed to an open analyzer tab, or one opened in the background.
async function repairCacheForPhone() {
    await chrome.storage.local.set({ phone_repair_v1: { at: Date.now(), state: 'queued', msg: 'The laptop got the request and is opening the analyzer.' } });
    const url = chrome.runtime.getURL('analyzer.html');
    const tabs = (await chrome.tabs.query({})).filter(t => t.id != null && !t.discarded && !!t.url && t.url.startsWith(url));
    for (const tab of tabs) {
        try {
            await chrome.tabs.sendMessage(tab.id, { type: 'REPAIR_FROM_CACHE' });
            console.log('[Repair] phone run handed to the open analyzer tab');
            return;
        }
        catch { /* not listening; try the next */ }
    }
    await chrome.tabs.create({ url: `${url}?repair=phone`, active: false });
    console.log('[Repair] opened an analyzer tab to run the phone\'s Repair from Cache');
}
// Created once; re-creating it on every service-worker start would keep pushing
// the first run back.
chrome.alarms.get(CARD_WEEK_AUTO_ALARM).then((a) => {
    if (!a)
        chrome.alarms.create(CARD_WEEK_AUTO_ALARM, { delayInMinutes: 5, periodInMinutes: 60 });
}).catch(() => { });
// ── GLOW-UP 615 · Breakdowns: transcripts of the YouTube breakdowns ─────────
// Each link he adds (BD_LINKS_KEY, from the analyzer or the phone's outbox) gets
// its English captions read here: the video opens muted in a background tab, the
// player is asked for its caption track (YouTube's caption files need a token only
// its own player makes), the response is kept as it arrives, and the tab closes.
// The text goes beside the project as breakdowns/transcripts/<video>.txt, with the
// card's roster in breakdowns/card.json, for a Claude session to summarize into
// breakdowns/notes.json, which this then reads into BD_NOTES_KEY. Rules and file
// formats in services/breakdowns.ts.
const BD_ALARM = 'breakdowns';
let _bdBusy = false;
let _bdTimer = null;
/**
 * Runs inside the YouTube tab (MAIN world), so it must be self-contained. Starts
 * the read and returns at once; the result lands on window.__ufcBd, which the
 * background polls (a single call held open for minutes of ads could outlive the
 * service worker).
 */
function bdStartGrab(id) {
    const box = window;
    if (box.__ufcBd && !box.__ufcBd.done)
        return 'running';
    box.__ufcBd = { done: false };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const caps = [];
    const w = window;
    const of = w.fetch;
    w.fetch = async function (...a) {
        const res = await of.apply(this, a);
        try {
            const u = String(a[0]?.url || a[0]);
            if (u.includes('/api/timedtext'))
                void res.clone().text().then((t) => caps.push({ u, t }));
        }
        catch { /* not ours */ }
        return res;
    };
    const X = XMLHttpRequest.prototype;
    const oo = X.open, os = X.send;
    X.open = function (m, u, ...r) { this.__bdu = String(u); return oo.call(this, m, u, ...r); };
    X.send = function (...a) {
        if (String(this.__bdu || '').includes('/api/timedtext'))
            this.addEventListener('load', () => caps.push({ u: String(this.__bdu), t: this.responseText }));
        return os.apply(this, a);
    };
    const run = async () => {
        let p = null;
        for (let i = 0; i < 60; i++) {
            p = document.getElementById('movie_player');
            if (p?.loadModule && p.getPlayerResponse?.()?.videoDetails)
                break;
            await sleep(500);
        }
        if (!p?.loadModule)
            return { ok: false, err: 'The YouTube player didn’t load' };
        const pr = (p.getPlayerResponse?.() || window.ytInitialPlayerResponse || {});
        const vd = pr.videoDetails || {};
        const tracks = pr.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
        const en = tracks.find((t) => t.languageCode === 'en' && t.kind !== 'asr') || tracks.find((t) => /^en/.test(t.languageCode) && t.kind !== 'asr') || tracks.find((t) => /^en/.test(t.languageCode));
        const meta = {
            title: String(vd.title || ''), channel: String(vd.author || ''), secs: Number(vd.lengthSeconds) || 0,
            published: String(pr.microformat?.playerMicroformatRenderer?.publishDate || '').slice(0, 10),
            captions: en ? (en.name?.simpleText || en.languageCode) : '',
        };
        if (vd.videoId && vd.videoId !== id)
            return { ok: false, err: 'YouTube opened a different video', meta };
        if (!en)
            return { ok: false, err: tracks.length ? 'No English captions on this video' : 'This video has no captions', meta };
        const wasMuted = !!p.isMuted?.();
        try {
            p.mute?.();
            p.playVideo?.();
        }
        catch { /* the ad or the video may not start yet */ }
        // Ads carry their own captions, so they're waited out (muted). A long ad
        // break can run several minutes.
        const t0 = Date.now();
        while (document.querySelector('.ad-showing') && Date.now() - t0 < 360000) {
            document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button')?.click();
            try {
                p.playVideo?.();
            }
            catch { /* keep waiting */ }
            await sleep(1500);
        }
        const vid = (u) => (u.match(/[?&]v=([^&]+)/) || [])[1] || '';
        const mine = () => caps.find((c) => vid(c.u) === id && c.t && c.t.length > 50);
        for (let attempt = 0; attempt < 3 && !mine(); attempt++) {
            try {
                p.unloadModule?.('captions');
            }
            catch { /* not loaded yet */ }
            await sleep(800);
            try {
                p.loadModule('captions');
                p.setOption?.('captions', 'track', { languageCode: en.languageCode });
            }
            catch { /* try again */ }
            for (let i = 0; i < 24 && !mine(); i++)
                await sleep(500);
        }
        try {
            p.pauseVideo?.();
            if (!wasMuted)
                p.unMute?.();
        }
        catch { /* the tab closes next */ }
        const got = mine();
        if (!got)
            return { ok: false, err: document.querySelector('.ad-showing') ? 'Ads were still playing after 6 minutes' : 'YouTube didn’t send the captions', meta };
        try {
            const events = (JSON.parse(got.t).events || []);
            // Only the start time and the words: the raw file is ~20x bigger.
            const segs = events.filter((e) => Array.isArray(e.segs)).map((e) => [e.tStartMs || 0, e.segs.map((x) => x.utf8 || '').join('')]);
            return { ok: true, meta, segs };
        }
        catch {
            return { ok: false, err: 'The captions came back unreadable', meta };
        }
    };
    void run().then((r) => { box.__ufcBd = { done: true, ...r }; }, (e) => { box.__ufcBd = { done: true, ok: false, err: String(e) }; });
    return 'started';
}
function bdPollGrab() {
    return window.__ufcBd ?? null;
}
async function bdWaitTab(tabId, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        const t = await chrome.tabs.get(tabId).catch(() => null);
        if (!t)
            throw new Error('The YouTube tab closed');
        if (t.status === 'complete')
            return;
        await new Promise((r) => setTimeout(r, 500));
    }
}
/** Saves text beside the project (Downloads/ufc_project_v2/…), replacing the old copy. */
async function bdSaveFile(path, text, mime = 'text/plain') {
    // A service worker can't make blob: URLs; a data: URL carries the text instead.
    const url = `data:${mime};charset=utf-8,${encodeURIComponent(text)}`;
    const dl = await chrome.downloads.download({ url, filename: path, conflictAction: 'overwrite', saveAs: false });
    // Keep Chrome's download list tidy: the file stays, the row goes.
    setTimeout(() => { void chrome.downloads.erase({ id: dl }).catch(() => { }); }, 15000);
}
async function bdSetStatus(id, patch) {
    const raw = await chrome.storage.local.get([BD_STATUS_KEY]);
    const all = { ...(raw[BD_STATUS_KEY] || {}) };
    all[id] = { ...(all[id] || { tries: 0 }), ...patch, at: Date.now() };
    // Keep the newest 60.
    const keep = Object.entries(all).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 60);
    await chrome.storage.local.set({ [BD_STATUS_KEY]: Object.fromEntries(keep) });
    notifyAnalyzerTabs({ type: 'BREAKDOWNS' });
    bdPhoneSoon();
}
async function bdCapture(cardKey, link, card) {
    const prev = ((await chrome.storage.local.get([BD_STATUS_KEY]))[BD_STATUS_KEY] || {});
    // 618: a link asked for again (re-added, or RETRY on the phone) starts its tries over.
    const p0 = prev[link.id];
    const tries = (!p0 || p0.state === 'saved' || bdAskedAgain(link, p0) ? 0 : p0.tries || 0) + 1;
    await bdSetStatus(link.id, { state: 'working', tries, err: undefined });
    let tabId;
    try {
        const tab = await chrome.tabs.create({ url: `${bdWatchUrl(link.id)}&ufcbd=1`, active: false });
        tabId = tab.id;
        if (tabId == null)
            throw new Error('Chrome didn’t open the tab');
        await bdWaitTab(tabId, 45000);
        await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: bdStartGrab, args: [link.id] });
        let out = null;
        for (const end = Date.now() + 8 * 60000; Date.now() < end;) {
            await new Promise((r) => setTimeout(r, 3000));
            const [res] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: bdPollGrab });
            out = (res?.result ?? null);
            if (out?.done)
                break;
        }
        if (!out?.done)
            throw new Error('Timed out waiting for the captions');
        if (!out.ok || !out.segs)
            throw new Error(out.err || 'No captions came back');
        const meta = (out.meta || {});
        const body = bdParagraphs(out.segs.map(([t, x]) => ({ tStartMs: t, segs: [{ utf8: x }] })));
        if (body.length < 500)
            throw new Error('The captions were almost empty');
        const fileCard = card && card.key === cardKey ? card : { event: link.event || cardKey, key: cardKey };
        const file = `${BD_DOWNLOAD_DIR}/transcripts/${link.id}.txt`;
        await bdSaveFile(file, bdTranscriptFile(link.id, meta, fileCard, body, Date.now()));
        if (card && card.key === cardKey)
            await bdSaveFile(`${BD_DOWNLOAD_DIR}/card.json`, JSON.stringify({ ...card, savedAt: new Date().toISOString() }, null, 1), 'application/json');
        await bdSetStatus(link.id, { state: 'saved', tries, title: meta.title, channel: meta.channel, published: meta.published, secs: meta.secs, captions: meta.captions, chars: body.length, file: `breakdowns/transcripts/${link.id}.txt`, err: undefined });
        console.log(`[Breakdowns] saved ${link.id} (${meta.channel || '?'}: ${meta.title || '?'}), ${body.length} chars`);
        return true;
    }
    catch (e) {
        const err = e instanceof Error ? e.message : String(e);
        console.warn(`[Breakdowns] ${link.id} failed (try ${tries}):`, err);
        await bdSetStatus(link.id, { state: 'failed', tries, err });
        return false;
    }
    finally {
        if (tabId != null)
            void chrome.tabs.remove(tabId).catch(() => { });
    }
}
/** Reads breakdowns/notes.json (Claude writes it) into BD_NOTES_KEY when it's new. */
async function bdImportNotes() {
    let doc;
    try {
        const r = await fetch(chrome.runtime.getURL(BD_NOTES_FILE), { cache: 'no-store' });
        if (!r.ok)
            return false;
        doc = await r.json();
    }
    catch {
        return false;
    } // no notes yet
    if (!isBdNotes(doc)) {
        console.warn('[Breakdowns] breakdowns/notes.json isn’t in the notes shape:', bdNotesProblems(doc).slice(0, 3).join('; '));
        return false;
    }
    const raw = await chrome.storage.local.get([BD_NOTES_KEY, BD_LINKS_KEY]);
    const { notes, changed } = bdMergeNotes(raw[BD_NOTES_KEY], doc);
    if (!changed)
        return false;
    const links = bdSourceLinks(raw[BD_LINKS_KEY], doc, Date.now());
    await chrome.storage.local.set({ [BD_NOTES_KEY]: notes, ...(links ? { [BD_LINKS_KEY]: links } : {}) });
    console.log(`[Breakdowns] notes for ${doc.card.event}: ${doc.fights.length} fights from ${doc.sources.length} breakdowns`);
    notifyAnalyzerTabs({ type: 'BREAKDOWNS' });
    bdPhoneSoon();
    return true;
}
async function runBreakdowns(why) {
    if (_bdBusy)
        return;
    _bdBusy = true;
    try {
        await bdImportNotes();
        const raw = await chrome.storage.local.get([BD_LINKS_KEY, BD_STATUS_KEY, 'upcoming_ufc_card']);
        const card = bdCardOf(raw.upcoming_ufc_card);
        const due = bdPending(raw[BD_LINKS_KEY], raw[BD_STATUS_KEY], Date.now());
        if (due.length)
            console.log(`[Breakdowns] ${due.length} transcript(s) to read (${why})`);
        // One at a time, a few per pass: each holds a tab open for up to a few minutes.
        for (const d of due.slice(0, 4))
            await bdCapture(d.card, d.link, card);
        await bdLeansPass(); // 616
        await recapPass(); // 639
        await brainPass(); // 641
        await scoutInboxPass(); // 642
        await weighInsPass(); // 643
        bdPhoneSoon(); // 616: a no-op unless something changed since the last send
    }
    catch (e) {
        console.warn('[Breakdowns] pass failed:', e);
    }
    finally {
        _bdBusy = false;
    }
}
// ── GLOW-UP 616 · Breakdown leans: locked when the line refresh stops, then graded ──
// Calls two or more breakdowns agree on (services/breakdowns.ts) are locked at the
// line each would be graded at, with the model's read beside it, once the card's
// line refresh stops (just before the first bell). After the card, the settled
// archive grades them; breakdown_leans_v1 keeps 30 cards for the record.
let _bdGradedAt = 0;
// 674: when the re-grade window last re-read the archive.
const BD_REGRADED_AT_KEY = 'bd_regraded_at_v1';
async function bdLeansPass() {
    const raw = await chrome.storage.local.get([BD_NOTES_KEY, BD_LEANS_KEY, SC_LEANS_KEY, BD_REGRADED_AT_KEY, 'upcoming_ufc_card', ...LINE_WATCH_LINE_KEYS, 'fight_odds_moneyline', 'ai_lean_snapshots_v1']);
    const card = bdCardOf(raw.upcoming_ufc_card);
    const doc = card ? (raw[BD_NOTES_KEY] || {})[card.key] : undefined;
    const stored = raw.upcoming_ufc_card;
    const eventTs = stored?.date ? parseEventDateMs(stored.date) : NaN;
    let store = raw[BD_LEANS_KEY];
    let wrote = false;
    // 638: the scout reads lock and grade the same way, in their own store.
    let sstore = raw[SC_LEANS_KEY];
    let swrote = false;
    if (doc && stored && Number.isFinite(eventTs) && Date.now() >= await lineRefreshStopTs(stored, eventTs)) {
        const leans = bdLeansWithLines(doc, raw, { keyOf: cardWeekKey, withModel: true });
        const next = bdLockLeans(store, doc, leans, Date.now());
        if (next) {
            store = next;
            wrote = true;
            console.log(`[Breakdowns] locked ${leans.length} breakdown lean(s) for ${doc.card.event}`);
        }
        const sl = scoutLeansWithLines(doc, raw, { keyOf: cardWeekKey, withModel: true });
        const snext = sl.length ? bdLockLeans(sstore, doc, sl, Date.now()) : null;
        if (snext) {
            sstore = snext;
            swrote = true;
            console.log(`[Scout] locked ${sl.length} scout read(s) for ${doc.card.event}`);
        }
    }
    // The archive is big: read it only while a locked card still has leans to grade,
    // and at most every 15 minutes (the settle that fills it runs every 5 on fight night).
    // 674: a card inside its re-grade window is re-read too, but only every 3 hours
    // once nothing on it is waiting (the archive read is the cost). That clock is kept
    // in storage, since the service worker restarts far more often than that.
    const needs = [bdGradeNeed(store), bdGradeNeed(sstore)];
    const open = needs.includes('open');
    const regradeDue = !open && needs.includes('regrade') && Date.now() - (Number(raw[BD_REGRADED_AT_KEY]) || 0) > 3 * 3600000;
    if ((open && Date.now() - _bdGradedAt > 15 * 60000) || regradeDue) {
        _bdGradedAt = Date.now();
        if (regradeDue)
            await chrome.storage.local.set({ [BD_REGRADED_AT_KEY]: Date.now() });
        const arc = (await chrome.storage.local.get(['prop_archive_v1'])).prop_archive_v1;
        const graded = store ? bdGradeLeans(store, arc, cardWeekKey) : null;
        if (graded) {
            store = graded;
            wrote = true;
        }
        const sgraded = sstore ? bdGradeLeans(sstore, arc, cardWeekKey) : null;
        if (sgraded) {
            sstore = sgraded;
            swrote = true;
        }
    }
    if ((wrote && store) || (swrote && sstore)) {
        await chrome.storage.local.set({ ...(wrote && store ? { [BD_LEANS_KEY]: store } : {}), ...(swrote && sstore ? { [SC_LEANS_KEY]: sstore } : {}) });
        notifyAnalyzerTabs({ type: 'BREAKDOWNS' });
        bdPhoneSoon();
    }
}
// ── GLOW-UP 641 · the brain's app feed ──────────────────────────────────────
// ufc-brain/app.json (the brain's build writes it; the laptop's auto-update pulls the
// brain every 15 minutes) into BRAIN_KEY when its signature changes. A local file
// read, at most every 5 minutes.
let _brainAt = 0;
async function brainPass() {
    if (Date.now() - _brainAt < 5 * 60000)
        return;
    _brainAt = Date.now();
    let feed;
    try {
        const r = await fetch(chrome.runtime.getURL(BRAIN_FILE), { cache: 'no-store' });
        if (!r.ok)
            return;
        feed = await r.json();
    }
    catch {
        return;
    } // no brain on this laptop, or no app.json yet
    if (!isBrainFeed(feed))
        return;
    const cur = (await chrome.storage.local.get([BRAIN_KEY]))[BRAIN_KEY];
    if (cur?.sig === feed.sig)
        return;
    await chrome.storage.local.set({ [BRAIN_KEY]: { ...feed, at: Date.now() } });
    console.log(`[Brain] app feed ${feed.sig}: ${Object.keys(feed.fighters).length} fighters`);
    notifyAnalyzerTabs({ type: 'BRAIN' });
}
// ── GLOW-UP 642 · the scouting inbox ────────────────────────────────────────
// breakdowns/scouting-inbox.json (the auto-update lists FIghtingStats/ into it) and
// breakdowns/scouting-done.json (the add-scouting skill writes it) into SCOUT_INBOX_KEY.
async function scoutInboxPass() {
    const read = async (f) => {
        try {
            const r = await fetch(chrome.runtime.getURL(f), { cache: 'no-store' });
            return r.ok ? await r.json() : null;
        }
        catch {
            return null;
        }
    };
    const next = buildInbox(await read(SCOUT_INBOX_FILE), await read(SCOUT_DONE_FILE));
    if (!next)
        return;
    const cur = (await chrome.storage.local.get([SCOUT_INBOX_KEY]))[SCOUT_INBOX_KEY];
    if (inboxSig(cur ?? null) === inboxSig(next))
        return;
    await chrome.storage.local.set({ [SCOUT_INBOX_KEY]: next });
    if (next.fresh.length)
        console.log(`[Scouting] ${next.fresh.length} new FightingStats report(s) in ${next.dir}/`);
    notifyAnalyzerTabs({ type: 'BREAKDOWNS' });
}
// ── GLOW-UP 643 · the official weigh-ins (UFC.com) ──────────────────────────
// From 60 hours before the card's date to 36 hours after, every 20 minutes (every
// 2 hours once every weight is in), read UFC.com's Official Weigh-In Results
// article (services/weigh-ins.ts) into WEIGH_INS_KEY when anything on it changed.
// The analyzer feeds each miss into the model's missed-weight adjustment. Usually
// two requests a try: the article's address from the card's name, then UFC.com's
// news page for the link if that address isn't it. When each try was sits in
// session storage, so it never syncs.
let _wiBusy = false;
const WI_TRIED = 'weigh_ins_tried';
function weighInEventName(card) {
    if (/\bvs\.?\b/i.test(card.event || ''))
        return card.event;
    const main = card.fighters?.find(f => f.scheduledRounds === 5) || card.fighters?.[0];
    const last = (n) => n.trim().split(/\s+/).pop() || n;
    return main ? `${card.event}: ${last(main.f1)} vs. ${last(main.f2)}` : card.event;
}
async function weighInsPass(force = false) {
    if (_wiBusy)
        return 'already reading';
    _wiBusy = true;
    try {
        const raw = await chrome.storage.local.get(['upcoming_ufc_card', WEIGH_INS_KEY]);
        const card = raw.upcoming_ufc_card;
        if (!card?.event)
            return 'no upcoming card';
        const event = weighInEventName(card);
        const ts = parseEventDateMs(card.date);
        const now = Date.now();
        if (!force && (!Number.isFinite(ts) || now < ts - WEIGH_INS_FROM_MS || now > ts + WEIGH_INS_UNTIL_MS))
            return 'not card week';
        const prev = raw[WEIGH_INS_KEY];
        const last = prev?.v === 1 && sameCard(prev.event, event) ? prev : null;
        const sess = chrome.storage.session;
        const tried = sess ? (await sess.get([WI_TRIED]))[WI_TRIED] : undefined;
        const triedHere = tried && tried.event && sameCard(tried.event, event) ? tried : null;
        if (!force && triedHere?.at && now - triedHere.at < (last?.done ? WEIGH_INS_DONE_RETRY_MS : WEIGH_INS_RETRY_MS))
            return 'read recently';
        // A missing article redirects to UFC.com's search page, so a 200 isn't enough.
        const page = async (url) => {
            const res = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store', credentials: 'omit', headers: { 'Accept': 'text/html' } });
            if (!res.ok)
                return null;
            if (res.redirected && /^\/search\b/.test(new URL(res.url).pathname))
                return null;
            return res.text();
        };
        let url = null;
        let fighters = [];
        const tryUrl = async (u) => {
            try {
                const html = await page(u);
                const got = html ? parseWeighIns(html) : null;
                if (!got || !got.bouts.length)
                    return false;
                url = u;
                fighters = got.fighters;
                return true;
            }
            catch {
                return false;
            }
        };
        const guesses = weighInUrls(event);
        const known = last?.url || triedHere?.url;
        if (!(known && await tryUrl(known)) && !await tryUrl(guesses[0])) {
            let link = null;
            try {
                link = findWeighInLink((await page(WEIGH_INS_NEWS_URL)) || '', event);
            }
            catch { /* the news page didn't load */ }
            if (!(link && await tryUrl(link)))
                for (const u of guesses.slice(1))
                    if (await tryUrl(u))
                        break;
        }
        if (sess)
            await sess.set({ [WI_TRIED]: { event, at: now, ...(url ? { url } : {}) } });
        if (!url) {
            console.log(`[Weigh-ins] no official weigh-in article for ${event} on UFC.com yet`);
            return 'no article yet';
        }
        const next = buildWeighIns(event, url, fighters, now);
        const weighed = fighters.filter(f => f.lbs != null).length;
        const note = weighed ? `${weighed} of ${fighters.length} weighed, ${next.misses} missed` : 'article up, no weights yet';
        if (last && last.sig === next.sig)
            return note;
        await chrome.storage.local.set({ [WEIGH_INS_KEY]: next });
        const missed = fighters.filter(f => f.missed).map(f => `${f.name} ${f.lbs ?? '?'}${f.over != null ? ` (+${f.over})` : ''}`);
        console.log(`[Weigh-ins] ${event}: ${note}${missed.length ? `: ${missed.join(', ')}` : ''}`);
        notifyAnalyzerTabs({ type: 'WEIGH_INS' });
        return note;
    }
    finally {
        _wiBusy = false;
    }
}
// ── GLOW-UP 639 · Card recap ────────────────────────────────────────────────
// Once the card is over (the morning after, when card-week calls it finished) and
// results have settled, write breakdowns/recap/<date>-<card>.md and .json beside
// the project: every lean graded by source and the biggest misses with what was
// said about them (services/card-recap.ts). Rewritten only when a result lands;
// checked every 30 minutes for three days. "Grade the card" (the grade-card skill)
// turns it into the brain's card note and lessons.
let _recapAt = 0;
async function recapPass(force = false) {
    if (!force && Date.now() - _recapAt < 30 * 60000)
        return;
    _recapAt = Date.now();
    try {
        const raw = await chrome.storage.local.get(['upcoming_ufc_card', 'last_completed_ufc_card', RECAP_KEY]);
        const { finished } = pickCardWeekCards(raw['upcoming_ufc_card'], raw['last_completed_ufc_card']);
        if (!finished || Date.now() - finished.ts > 3 * 86400000)
            return;
        const prev = raw[RECAP_KEY];
        const big = await chrome.storage.local.get(['prop_archive_v1', 'best_picks_snapshots_v1', 'ai_lean_snapshots_v1', SC_LEANS_KEY, BD_LEANS_KEY, 'shadow_calls_v1', CHAL_READY_KEY, RULE_BOARD_KEY, 'best_picks_placed_v1', 'parlay_placed_v1', CARD_TITLE_HISTORY_KEY, BOUT_HISTORY_KEY]);
        const date = new Date(finished.ts).toISOString().slice(0, 10);
        const finishedDay = new Map([[finished.key, localDay(finished.ts)]]);
        const recap = buildRecap({
            card: { event: finished.event, key: finished.key, date, ts: finished.ts, roster: finished.roster },
            archive: big['prop_archive_v1'], keyOf: cardWeekKey,
            // 676: the board and the leans as they stood at the first bell, not a save made during the fights.
            boardSnaps: preCardSnaps(big['best_picks_snapshots_v1'], cardWeekKey, finishedDay),
            leanSnaps: preCardSnaps(big['ai_lean_snapshots_v1'], cardWeekKey, finishedDay),
            scout: big[SC_LEANS_KEY], bd: big[BD_LEANS_KEY], shadow: big['shadow_calls_v1'], ready: big[CHAL_READY_KEY], rules: big[RULE_BOARD_KEY],
            placed: big['best_picks_placed_v1'], slips: big['parlay_placed_v1'], titles: big[CARD_TITLE_HISTORY_KEY], bouts: big[BOUT_HISTORY_KEY],
        });
        if (!recap)
            return;
        const sig = recapSig(recap);
        if (!force && prev?.key === finished.key && prev.sig === sig)
            return;
        const base = `${date}-${recapFileBase(finished.key)}`;
        await bdSaveFile(`${RECAP_DIR}/${base}.md`, recapMarkdown(recap), 'text/markdown');
        await bdSaveFile(`${RECAP_DIR}/${base}.json`, JSON.stringify(recap, null, 1), 'application/json');
        await chrome.storage.local.set({ [RECAP_KEY]: {
                key: finished.key, event: finished.event, date, sig, at: Date.now(), file: `breakdowns/recap/${base}.md`,
                settled: recap.settled, fighters: recap.fighters,
                board: [recap.board.hit, recap.board.miss], model: [recap.model.hit, recap.model.miss],
                scout: [recap.scout.hit, recap.scout.miss], bd: [recap.bd.hit, recap.bd.miss], bets: [recap.bets.hit, recap.bets.miss],
            } });
        console.log(`[Recap] ${finished.event}: wrote breakdowns/recap/${base}.md (${recap.settled}/${recap.fighters} settled)`);
        notifyAnalyzerTabs({ type: 'BREAKDOWNS' });
    }
    catch (e) {
        console.warn('[Recap] failed:', e);
    }
}
// 616: anything the Breakdowns window shows goes to the phone within ~20 seconds
// of changing (Worker /api/bd), instead of with the next snapshot.
let _bdPhoneTimer = null;
function bdPhoneSoon() {
    if (_bdPhoneTimer)
        clearTimeout(_bdPhoneTimer);
    _bdPhoneTimer = setTimeout(() => {
        _bdPhoneTimer = null;
        void (async () => {
            const raw = await chrome.storage.local.get([BD_NOTES_KEY, BD_STATUS_KEY, BD_LEANS_KEY, SC_LEANS_KEY]);
            const body = { notes: raw[BD_NOTES_KEY] || {}, status: raw[BD_STATUS_KEY] || {}, leans: raw[BD_LEANS_KEY] || {}, scout: raw[SC_LEANS_KEY] || {} };
            // Only what changed since the last send this browser session (session storage,
            // so the mark itself never syncs and a restart sends once).
            const text = JSON.stringify(body);
            let h = 5381;
            for (let i = 0; i < text.length; i++)
                h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
            const sig = `${text.length}:${h}`;
            const sess = chrome.storage.session;
            const was = sess ? (await sess.get(['bd_phone_sig']))['bd_phone_sig'] : null;
            if (sig === was)
                return;
            if (await pushBreakdowns({ v: 1, at: Date.now(), ...body })) {
                if (sess)
                    await sess.set({ bd_phone_sig: sig });
                console.log('[Breakdowns] sent to the phone');
            }
        })();
    }, 20000);
}
const bdSoon = (why, ms = 2000) => {
    if (_bdTimer)
        clearTimeout(_bdTimer);
    _bdTimer = setTimeout(() => { _bdTimer = null; void runBreakdowns(why); }, ms);
};
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[BD_LINKS_KEY])
        bdSoon('a link was added');
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === BD_ALARM)
    void runBreakdowns('timer'); });
// 616: every 2 minutes, so notes Claude writes reach the app quickly (a pass with
// nothing new is a local file read and one storage read).
chrome.alarms.get(BD_ALARM).then((a) => {
    if (!a || a.periodInMinutes !== 2)
        chrome.alarms.create(BD_ALARM, { delayInMinutes: 1, periodInMinutes: 2 });
}).catch(() => { });
// ── GLOW-UP 630 · TAPE INDEX (fightingstats.com) ────────────────────────────
// One request every few hours for the card's tape (services/tape-index.ts): every
// career bout of every fighter on the card, with UFCStats numbers, standing rates
// and film links. Kept under TAPE_KEY, which reaches the phone with the snapshot.
const TAPE_ALARM = 'tape_index';
let _tapeBusy = false;
async function refreshTapeIndex(why, force = false) {
    if (_tapeBusy)
        return false;
    _tapeBusy = true;
    try {
        const cur = (await chrome.storage.local.get([TAPE_KEY]))[TAPE_KEY];
        // A forced pass (new card, the TAPE window) still waits 20 minutes between requests.
        if (isTapeCard(cur) && Date.now() - cur.fetchedAt < (force ? 20 * 60000 : TAPE_REFRESH_MS))
            return false;
        console.log(`[Tape] fetching ${TAPE_URL} (${why})`);
        const r = await fetch(TAPE_URL, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(60000) });
        if (!r.ok) {
            console.warn(`[Tape] ${TAPE_URL} answered ${r.status} (${why})`);
            return false;
        }
        const card = parseTapeIndex(await r.text(), Date.now());
        if (!card) {
            console.warn(`[Tape] no tape data on the page (${why})`);
            return false;
        }
        await chrome.storage.local.set({ [TAPE_KEY]: card });
        console.log(`[Tape] ${card.title || 'card'}: ${card.fighters.length} fighters, ${card.fighters.reduce((n, f) => n + f.rows.length, 0)} bouts (${why})`);
        notifyAnalyzerTabs({ type: 'TAPE' });
        return true;
    }
    catch (e) {
        console.warn('[Tape] fetch failed:', e);
        return false;
    }
    finally {
        _tapeBusy = false;
    }
}
chrome.alarms.onAlarm.addListener((a) => { if (a.name === TAPE_ALARM)
    void refreshTapeIndex('timer'); });
// Each time the worker starts, fetch if there's no tape yet (or it's stale).
setTimeout(() => void refreshTapeIndex('startup'), 3000);
chrome.alarms.get(TAPE_ALARM).then((a) => {
    if (!a || a.periodInMinutes !== 60)
        chrome.alarms.create(TAPE_ALARM, { delayInMinutes: 1, periodInMinutes: 60 });
}).catch(() => { });
// A new card: its tape pack may already be up.
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes['upcoming_ufc_card'])
        setTimeout(() => void refreshTapeIndex('new card', true), 5000);
});
// ── GLOW-UP 663 · age and physicals for the fighters already cached ─────────
// The fighter page's info box (date of birth, height, reach, listed weight) is
// read on every fetch from 663 on (parseCareerStats → parsePhysicals). The
// fighters cached before that carry none of it, and the 🧪 Rule tester and the
// Miner need it for every past card, so this reads each cached fighter's page
// once more, PHYS_PER_RUN at a time, and adds the four fields to his cache
// (fetchedAt untouched). Never on card day or the morning after: UFCStats is
// the live grader's then. Done when no cached fighter is missing them; looks
// again weekly.
const PHYS_ALARM = 'phys_backfill';
const PHYS_STATE_KEY = 'phys_backfill_v1';
const PHYS_PER_RUN = 150;
const PHYS_RECHECK_MS = 7 * 86400000;
let _physBusy = false;
async function physBackfill(why) {
    if (_physBusy)
        return;
    _physBusy = true;
    try {
        const now = Date.now();
        const got = await chrome.storage.local.get(['upcoming_ufc_card', PHYS_STATE_KEY]);
        const st = got[PHYS_STATE_KEY];
        const fails = { ...(st?.fails || {}) };
        if (st?.done && now - (st.at || 0) < PHYS_RECHECK_MS)
            return;
        const card = got['upcoming_ufc_card'];
        const eventTs = card?.date ? parseEventDateMs(card.date) : NaN;
        // Card day from midnight to noon the next day (the morning-after settle and card week).
        if (Number.isFinite(eventTs) && now >= eventTs && now < eventTs + 36 * 3600000)
            return;
        const all = await chrome.storage.local.get(null);
        const todo = Object.entries(all)
            .filter(([k, v]) => k.startsWith('ufcstats_v51_') && !!v && typeof v === 'object'
            && typeof v.detailUrl === 'string'
            && !('dob' in ((v.careerStats) || {}))
            && (fails[k] || 0) < 3)
            .map(([k]) => k);
        if (!todo.length) {
            await chrome.storage.local.set({ [PHYS_STATE_KEY]: { done: true, at: now, fails } });
            return;
        }
        let added = 0, failed = 0;
        for (const key of todo.slice(0, PHYS_PER_RUN)) {
            const url = all[key].detailUrl;
            const html = await ufcstatsFetchText(url, { signal: AbortSignal.timeout(12000) }).catch(() => null);
            // A page that won't load three runs running is left alone (a bad link).
            if (!html || !/b-list__info-box/.test(html)) {
                failed++;
                fails[key] = (fails[key] || 0) + 1;
                continue;
            }
            const phys = parsePhysicals(html);
            // Read again right before writing: the analyzer may have refreshed him meanwhile.
            const fresh = (await chrome.storage.local.get([key]))[key];
            if (!fresh || typeof fresh !== 'object')
                continue;
            await chrome.storage.local.set({ [key]: { ...fresh, careerStats: { ...(fresh.careerStats || {}), ...phys } } });
            added++;
        }
        const left = Math.max(0, todo.length - added);
        await chrome.storage.local.set({ [PHYS_STATE_KEY]: { done: left === 0, at: now, left, fails } });
        console.log(`[Physicals] ${added} fighter(s) read, ${failed} failed, ${left} left (${why})`);
    }
    catch (e) {
        console.warn('[Physicals] backfill failed:', e);
    }
    finally {
        _physBusy = false;
    }
}
chrome.alarms.onAlarm.addListener((a) => { if (a.name === PHYS_ALARM)
    void physBackfill('timer'); });
chrome.alarms.get(PHYS_ALARM).then((a) => {
    if (!a || a.periodInMinutes !== 15)
        chrome.alarms.create(PHYS_ALARM, { delayInMinutes: 2, periodInMinutes: 15 });
}).catch(() => { });
// ── GLOW-UP 631 · STRENGTH OF SCHEDULE (tapology.com) ───────────────────────
// Once a day per card (services/tapology-sos.ts): every UFC division's rankings
// page (they run deep, so this covers nearly everyone), then for anyone on the
// card still missing, the card's event page and his profile.
// Tapology turns plain requests away with a Cloudflare check, so this reads the
// pages in one quiet background tab. Kept under SOS_KEY for the analyzer and phone.
const SOS_ALARM = 'tapology_sos';
let _sosBusy = false;
async function readSosTab(tabId, url, waitMs) {
    await chrome.tabs.update(tabId, { url });
    await waitForTabLoad(tabId, 25000).catch(() => { });
    const until = Date.now() + waitMs;
    let last = null;
    // The Cloudflare check reloads the page by itself; read until the real page is up.
    while (Date.now() < until) {
        const res = await chrome.scripting.executeScript({ target: { tabId }, func: readTapologySos }).catch(() => null);
        last = res?.[0]?.result || last;
        if (last?.ready)
            return last;
        await new Promise((r) => setTimeout(r, 2000));
    }
    return last;
}
async function refreshTapologySos(why, force = false) {
    if (_sosBusy)
        return false;
    _sosBusy = true;
    let tabId = null;
    try {
        const raw = await chrome.storage.local.get([SOS_KEY, 'upcoming_ufc_card']);
        const card = raw['upcoming_ufc_card'];
        if (!card?.event || !Array.isArray(card.fighters) || !card.fighters.length)
            return false;
        const key = sosCardKey(card);
        const cur = raw[SOS_KEY];
        if (isSosStore(cur) && cur.cardKey === key && Date.now() - cur.fetchedAt < (force ? 30 * 60000 : SOS_REFRESH_MS))
            return false;
        const diag = [];
        const got = new Map();
        const keep = (r, from) => {
            for (const f of r?.found || [])
                if (f.name && !got.has(f.href))
                    got.set(f.href, { name: f.name, url: f.href, sos: f.sos, from });
        };
        const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
        tabId = tab.id ?? null;
        if (tabId == null)
            return false;
        // Every division's rankings, starting from one and following its links to the rest.
        const queue = [SOS_RANKINGS_URL];
        const seen = new Set();
        while (queue.length && seen.size < SOS_MAX_RANKINGS) {
            const url = queue.shift();
            if (seen.has(url))
                continue;
            seen.add(url);
            const page = await readSosTab(tabId, url, 30000);
            diag.push(`rankings ${url.split('/').pop()}: ${page ? `${page.ready ? 'ok' : 'blocked'}, ${page.links.length} fighters, ${page.found.length} scored` : 'no read'}`);
            if (page?.sample && seen.size === 1)
                diag.push(`rankings sample: ${page.sample}`);
            keep(page, 'list');
            if (!page?.ready)
                break;
            for (const r of page.rankings)
                if (!seen.has(r) && !queue.includes(r))
                    queue.push(r);
        }
        const names = card.fighters.flatMap((b) => [b.f1, b.f2]).filter(Boolean);
        const scored = (n) => [...got.values()].some((g) => sosSameName(g.name, n));
        const missing = names.filter((n) => !scored(n));
        const list = missing.length ? await readSosTab(tabId, SOS_LIST_URL, 30000) : null;
        diag.push(`list: ${list ? `${list.ready ? 'ok' : 'blocked'} "${list.title}", ${list.events.length} events` : 'no read'}`);
        const ev = list?.ready ? sosPickEvent(list.events, card) : null;
        let links = [];
        if (ev) {
            const page = await readSosTab(tabId, ev.href, 30000);
            diag.push(`event: ${ev.text} ${page ? `${page.ready ? 'ok' : 'blocked'}, ${page.links.length} fighters, ${page.found.length} scored${page.label ? ', label seen' : ''}` : 'no read'}`);
            if (page?.sample)
                diag.push(`event sample: ${page.sample}`);
            keep(page, 'event');
            links = page?.links || [];
        }
        else if (missing.length)
            diag.push(`event: none matched "${card.event}"`);
        // Anyone on the card still unscored: his profile.
        let visits = 0;
        for (const n of names) {
            if (scored(n) || visits >= SOS_MAX_PROFILES)
                continue;
            const link = links.find((l) => sosSameName(l.name, n));
            if (!link)
                continue;
            visits++;
            const page = await readSosTab(tabId, link.href, 20000);
            if (page?.sample && visits <= 2)
                diag.push(`profile sample (${link.name}): ${page.sample}`);
            for (const f of page?.found || [])
                if (f.href === link.href)
                    got.set(f.href, { name: f.name || link.name, url: f.href, sos: f.sos, from: 'profile' });
            if (!page?.ready) {
                diag.push(`profile blocked at ${link.name}`);
                break;
            }
        }
        const store = {
            v: 1, source: 'tapology.com', fetchedAt: Date.now(), cardKey: key,
            ...(ev ? { event: { title: ev.text, url: ev.href } } : {}),
            fighters: [...got.values()], diag: diag.map((d) => d.slice(0, 1600)),
        };
        await chrome.storage.local.set({ [SOS_KEY]: store });
        console.log(`[SOS] ${store.fighters.length}/${names.length} fighters scored, ${visits} profiles (${why})`, diag);
        notifyAnalyzerTabs({ type: 'SOS' });
        return store.fighters.length > 0;
    }
    catch (e) {
        console.warn('[SOS] read failed:', e);
        return false;
    }
    finally {
        if (tabId != null)
            chrome.tabs.remove(tabId).catch(() => { });
        _sosBusy = false;
    }
}
chrome.alarms.onAlarm.addListener((a) => { if (a.name === SOS_ALARM)
    void refreshTapologySos('timer'); });
chrome.alarms.get(SOS_ALARM).then((a) => {
    if (!a || a.periodInMinutes !== 180)
        chrome.alarms.create(SOS_ALARM, { delayInMinutes: 3, periodInMinutes: 180 });
}).catch(() => { });
chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes['upcoming_ufc_card'])
        setTimeout(() => void refreshTapologySos('new card'), 60000);
});
// ── GLOW-UP 556c · ↻ UPDATE READY ───────────────────────────────────────────
// `npm run update` writes update-stamp.json (gitignored) after it pulls. The
// stamp the extension was loaded with is recorded whenever Chrome loads the code
// from disk (install, reload, browser start), so the analyzer can tell a pulled
// update from the code it is running and offer a one-click reload. The click
// sets UPDATE_REOPEN_KEY first, and the reload's onInstalled reopens the tab.
const UPDATE_LOADED_KEY = 'ext_loaded_update_stamp';
const UPDATE_REOPEN_KEY = 'reopen_analyzer_after_reload';
async function readUpdateStamp() {
    try {
        const r = await fetch(chrome.runtime.getURL('update-stamp.json'), { cache: 'no-store' });
        if (r.ok)
            return (await r.text()).trim();
    }
    catch { /* no stamp yet: the laptop has never run npm run update */ }
    return null;
}
async function recordLoadedUpdateStamp() {
    await chrome.storage.local.set({ [UPDATE_LOADED_KEY]: await readUpdateStamp() });
}
// 584: a reload or a fresh start looks for waiting round spreads' scorecards
// at once rather than at the next settle or hourly tick.
// 600: keep each card's Total Rounds odds (DK and BetOnline) as they're fetched; a
// fresh start or reload folds in what's already stored (UFC 333's on the first run).
watchRoundTotals();
// 686: the same for DK's method, distance and round-by-method prices.
watchFightOdds();
// ── PASS 799 · DK SGP PRICE PROBE ───────────────────────────────────────────
// DraftKings prices a same-game parlay live, as legs go on the slip; there is no
// public price feed. So the SGP Finder can price its slips without typing, this
// learns how DK's own site asks for that price. It opens one card fight's DK page
// in a background tab (?ufcprobe=1), watches the page's requests, puts two legs on
// the slip (that fight's moneyline and one more), keeps what the page sent and
// got back plus the slip's shown price, takes both legs off again and closes the
// tab. While it watches, any place-bet request is refused, so nothing can be
// placed. No cookies, headers or login data are kept: request addresses, request
// bodies (selection ids) and responses (prices) only. It also keeps the feed's
// shape and DK's UFC market list (category / subcategory names and ids), which
// say where the ladder, rounds, method and most-strikes markets live. Written to
// storage (dk_sgp_probe_v1) and beside the project (breakdowns/dk-sgp-probe.json)
// for the next pass, which prices every suggested slip from it. Runs two minutes
// after an update and then hourly until it works (every 12 hours after that);
// six misses in a row stop the hourly tries until the next update or Try now.
const DK_SGP_PROBE_KEY = 'dk_sgp_probe_v1';
const DK_SGP_PROBE_SOON_ALARM = 'dk-sgp-probe-soon';
const DK_SGP_PROBE_FRESH_MS = 12 * 60 * 60 * 1000;
const DK_SGP_PROBE_RETRY_MS = 50 * 60 * 1000;
const DK_SGP_PROBE_MAX_FAILS = 6;
let dkSgpProbeRunning = false;
// 799d: the page's own timers are throttled hard in a background tab (Chrome caps a
// hidden page's timer work), so the first runs never finished. Each step below is a
// separate call from the extension, which runs at once: watch, find, click, read.
// All run in the DK page (MAIN world) and are self-contained (no outer variables).
/** Starts watching the page's requests (once) and says what the page shows. */
function dkProbeWatch() {
    const W = window;
    if (!W.__ufcDkCaps) {
        const caps = [];
        W.__ufcDkCaps = caps;
        const cut = (x, n) => (x != null && x.length > n ? `${x.slice(0, n)}...(+${x.length - n})` : x);
        const isStatic = (u) => /\.(js|mjs|css|png|jpe?g|gif|svg|webp|woff2?|ttf|ico|mp4|json\.map)(\?|$)/i.test(u);
        const isNoise = (u) => /(analytics|telemetry|metrics|beacon|tracking|\/track|\/log(s|ging)?\b|optimizely|launchdarkly|segment\.|sentry|datadog|newrelic|doubleclick|google|facebook|hotjar|geocomply|heartbeat|onetrust|cookielaw)/i.test(u);
        const keep = (u) => !!u && !isStatic(u) && !isNoise(u);
        const wanted = (u, b) => /(bet|wager|parlay|sgp|price|calc|slip|combin|yourbet|odds)/i.test(`${u} ${(b || '').slice(0, 400)}`);
        // Never let a bet go through while watching.
        const isPlace = (u) => /place|submit/i.test(u) && !/calculat/i.test(u);
        const push = (c) => { if (caps.length < 80)
            caps.push(c); };
        const of = W.fetch;
        W.fetch = async function (...a) {
            const input = a[0];
            const init = (a[1] || {});
            const u = String(input?.url || a[0]);
            const m = String(init.method || input?.method || 'GET').toUpperCase();
            const body = typeof init.body === 'string' ? init.body : undefined;
            if (isPlace(u)) {
                push({ m, u: cut(u, 300), via: 'fetch', at: Date.now(), blocked: true });
                throw new TypeError('Blocked while the analyzer learns DK prices');
            }
            const res = await of.apply(this, a);
            try {
                if (keep(u)) {
                    const c = { m, u: cut(u, 400), via: 'fetch', at: Date.now(), status: res.status };
                    if (m !== 'GET' || wanted(u, body)) {
                        c.body = cut(body, 20000);
                        void res.clone().text().then((t) => { c.resp = cut(t, 30000); }).catch(() => { });
                    }
                    push(c);
                }
            }
            catch { /* not ours */ }
            return res;
        };
        const XP = XMLHttpRequest.prototype;
        const xo = XP.open, xs = XP.send;
        XP.open = function (...a) {
            this.__ufc = { m: String(a[0] || 'GET').toUpperCase(), u: String(a[1] || '') };
            return xo.apply(this, a);
        };
        XP.send = function (body) {
            const meta = this.__ufc || { m: 'GET', u: '' };
            if (isPlace(meta.u)) {
                push({ m: meta.m, u: cut(meta.u, 300), via: 'xhr', at: Date.now(), blocked: true });
                try {
                    this.abort();
                }
                catch { /* gone */ }
                return;
            }
            if (keep(meta.u)) {
                const b = typeof body === 'string' ? body : undefined;
                const c = { m: meta.m, u: cut(meta.u, 400), via: 'xhr', at: Date.now() };
                const deep = meta.m !== 'GET' || wanted(meta.u, b);
                if (deep)
                    c.body = cut(b, 20000);
                this.addEventListener('loadend', () => { c.status = this.status; if (deep) {
                    try {
                        c.resp = cut(String(this.responseText || ''), 30000);
                    }
                    catch { /* binary */ }
                } });
                push(c);
            }
            return xs.call(this, body ?? null);
        };
    }
    return {
        href: location.href, title: document.title,
        text: (document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 1500),
        nodes: document.getElementsByTagName('*').length, buttons: document.getElementsByTagName('button').length,
        roleButtons: document.querySelectorAll('[role="button"]').length,
        scripts: Array.from(document.scripts).map((x) => x.src).filter(Boolean).slice(0, 40),
        // 799f: every DK data address the page loaded (its SGP-mode feed among them).
        feeds: Array.from(new Set(performance.getEntriesByType('resource').map((e) => e.name)
            .filter((u) => /draftkings\.com/i.test(u) && !/\.(js|mjs|css|png|jpe?g|gif|svg|webp|woff2?|ttf|ico|mp4)(\?|$)/i.test(u) && !/(eventstreams|analytics|telemetry|log)/i.test(u)))).slice(0, 80),
    };
}
/** DK's own settings on the page: the hosts its bet slip calls and its version. */
function dkProbeConfig() {
    const W = window;
    const cfg = W.dkConfig || {};
    const hosts = {};
    for (const [k, v] of Object.entries(cfg))
        if (/host|url|site|region|state/i.test(k) && (typeof v === 'string' || typeof v === 'number'))
            hosts[k] = v;
    return { hosts, keys: Object.keys(cfg).slice(0, 120), sbwebversion: W.sbwebversion ?? null };
}
/** Asks DK's bet slip service for the price of these legs, the way the bet slip
 *  does (dkBetSlip.js: POST api/wager/v1/calculateBets, credentials included).
 *  `sgp` puts them in one same-game group; otherwise they go in as straight picks.
 *  Pricing only: placeBets is a different service and is never called. */
async function dkProbeCalc(host, version, ids, sgp, shape = 'plain') {
    const url = `${host.replace(/\/?$/, '/')}api/wager/v1/calculateBets`;
    // shape: plain {id, yourBetGroup}; prepack adds prePackId null (as dkBetSlip's QS builds
    // it); both also lists the legs as straight selections.
    const yb = ids.map((id) => (shape === 'plain' ? { id, yourBetGroup: 1 } : { id, prePackId: null, yourBetGroup: 1 }));
    const body = sgp
        ? { selections: shape === 'both' ? ids.map((id) => ({ id, prePackId: null })) : [], selectionsForYourBet: yb, oddsStyle: 'american' }
        : { selections: ids.map((id) => ({ id, prePackId: null })), selectionsForYourBet: [], oddsStyle: 'american' };
    try {
        const res = await fetch(url, {
            method: 'POST', credentials: 'include', body: JSON.stringify(body),
            headers: {
                Accept: 'application/json', 'Content-Type': 'application/json', ClientType: 'Website',
                'X-Client-Name': 'web', 'X-Client-Version': version || '0.0.0', 'X-Client-Feature': 'betslip',
                'X-Client-Widget-Name': 'betslip', 'X-Client-Widget-Version': '0.0.0',
                'X-Api-Features': JSON.stringify({ EnableFullSGPDrivenFlow: true }),
            },
        });
        const text = await res.text();
        return { url, sgp, shape, ids, status: res.status, text: text.length > 30000 ? `${text.slice(0, 30000)}...(+${text.length - 30000})` : text };
    }
    catch (e) {
        return { url, sgp, ids, error: String(e?.message || e) };
    }
}
/** DK's SGP builder feed for one fight, read from the page the way SGP mode reads it,
 *  boiled down to markets and their legs. */
async function dkProbeSgpFeed(url) {
    try {
        const res = await fetch(url, { credentials: 'include', headers: { accept: 'application/json' } });
        const text = await res.text();
        let d0 = null;
        try {
            d0 = JSON.parse(text);
        }
        catch {
            return { url, status: res.status, text: text.slice(0, 3000) };
        }
        const d = d0?.data && typeof d0.data === 'object' ? d0.data : d0;
        const markets = Array.isArray(d?.markets) ? d.markets : [];
        const sels = Array.isArray(d?.selections) ? d.selections : [];
        return {
            url, status: res.status,
            keys: Object.keys(d || {}),
            shapes: Object.fromEntries(Object.entries(d || {}).map(([k, v]) => [k, Array.isArray(v) ? { n: v.length, keys: v[0] && typeof v[0] === 'object' ? Object.keys(v[0]).slice(0, 30) : typeof v[0] } : typeof v])),
            markets: markets.slice(0, 120).map((m) => ({ id: m?.id, name: m?.name, sub: m?.subcategoryId, type: m?.marketType?.name, tags: m?.tags })),
            selections: sels.slice(0, 400).map((x) => ({ id: x?.id, m: x?.marketId, label: x?.label, pts: x?.points, odds: x?.displayOdds?.american ?? x?.displayOdds, who: x?.participants?.[0]?.name })),
        };
    }
    catch (e) {
        return { url, error: String(e?.message || e) };
    }
}
/** Finds the price buttons: each leaf showing a price, up to its clickable box. */
function dkProbeFind() {
    // DK runs the name and the price together ("Belgaroui+136", "Over1.5+120"), so no
    // space is needed before the sign; a spread ("-9.5") never matches. ASCII escapes only.
    const odds = /(^|[^\d.]|\d\.\d)[+\u2212-]\d{3,5}(?![\d.])|\beven\b/i;
    const CLICK = 'button,[role="button"],[role="option"],[role="radio"],[tabindex]';
    const SLIP = '[class*="betslip" i],[data-testid*="betslip" i],[class*="bet-slip" i],[id*="betslip" i]';
    const MARKET = '[class*="market" i],[data-testid*="market" i],section';
    const seen = new Set(), btns = [];
    for (const el of Array.from(document.getElementsByTagName('*'))) {
        if (el.childElementCount || !(el.textContent || '').trim() || (el.textContent || '').length > 40 || !odds.test(el.textContent || ''))
            continue;
        const c = el.closest(CLICK);
        if (!c || seen.has(c) || c.closest(SLIP) || c.disabled)
            continue;
        seen.add(c);
        btns.push(c);
    }
    window.__ufcDkBtns = btns;
    const boxes = [];
    return btns.slice(0, 60).map((b, i) => {
        // The market around the button, not the button itself (DK's buttons carry "market" in their class).
        const box = b.parentElement?.closest(MARKET) ?? null;
        let k = box ? boxes.indexOf(box) : -1;
        if (box && k < 0) {
            boxes.push(box);
            k = boxes.length - 1;
        }
        return { i, label: `${b.getAttribute('aria-label') || ''} ${b.textContent || ''}`.replace(/\s+/g, ' ').trim().slice(0, 140), box: k };
    });
}
/** Clicks one found button (puts that leg on the slip, or takes it off). */
function dkProbeClick(i) {
    const b = window.__ufcDkBtns?.[i];
    if (!b || !b.isConnected)
        return '';
    b.click();
    return (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}
/** What the page sent and got back so far, and what the slip shows. */
function dkProbeRead() {
    const SLIP = '[class*="betslip" i],[data-testid*="betslip" i],[class*="bet-slip" i],[id*="betslip" i]';
    const el = document.querySelector(SLIP);
    return { caps: window.__ufcDkCaps ?? [], slip: el ? el.innerText.replace(/\s+/g, ' ').slice(0, 3000) : '' };
}
/** 799h: the same SGP feed read and price call, sent from the extension (it may call any
 *  DK address, and sees the real status when DK refuses one). */
async function dkSgpFeedBg(url) {
    try {
        const res = await fetch(url, { credentials: 'include', signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
        const text = await res.text();
        let d0 = null;
        try {
            d0 = JSON.parse(text);
        }
        catch {
            return { status: res.status, text: text.slice(0, 2000) };
        }
        // The SGP feed wraps everything in data (11-14: {data, subscriptionPartial}).
        const d = d0?.data && typeof d0.data === 'object' ? d0.data : d0;
        const shapeOf = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, Array.isArray(v) ? { n: v.length, keys: v[0] && typeof v[0] === 'object' ? Object.keys(v[0]).slice(0, 30) : typeof v[0] } : v && typeof v === 'object' ? { keys: Object.keys(v).slice(0, 30) } : typeof v]));
        // 11-14: each market carries its own selections (name, points, displayOdds, participants).
        const rawM = Array.isArray(d?.markets) ? d.markets : [];
        const markets = rawM.map((m) => ({ id: String(m?.id), name: m?.name, sub: m?.subcategoryId, type: m?.marketType?.name }));
        const flat = [...rawM.flatMap((m) => (Array.isArray(m?.selections) ? m.selections.map((x) => ({ ...x, marketId: x?.marketId ?? m?.id })) : [])), ...(Array.isArray(d?.selections) ? d.selections : [])];
        const selections = flat.map((x) => ({ id: String(x?.id), m: String(x?.marketId), label: x?.name ?? x?.label, pts: x?.points, odds: x?.displayOdds?.american ?? x?.displayOdds, who: x?.participants?.[0]?.name }));
        const sample = { market: rawM[0] ? Object.fromEntries(Object.entries(rawM[0]).filter(([k]) => k !== 'selections')) : null, selection: flat[0] ?? null };
        return { status: res.status, summary: { top: shapeOf(d0), data: shapeOf(d), sample }, markets: markets.slice(0, 150), selections: selections.slice(0, 500) };
    }
    catch (e) {
        return { error: String(e?.message || e) };
    }
}
async function dkCalcBg(host, version, ids, sgp, shape = 'prepack') {
    const url = `${host.replace(/\/?$/, '/')}api/wager/v1/calculateBets`;
    const yb = ids.map((id) => (shape === 'plain' ? { id, yourBetGroup: 1 } : { id, prePackId: null, yourBetGroup: 1 }));
    const body = sgp ? { selections: [], selectionsForYourBet: yb, oddsStyle: 'american' } : { selections: ids.map((id) => ({ id, prePackId: null })), selectionsForYourBet: [], oddsStyle: 'american' };
    try {
        const res = await fetch(url, {
            method: 'POST', credentials: 'include', signal: AbortSignal.timeout(15000), body: JSON.stringify(body),
            headers: {
                Accept: 'application/json', 'Content-Type': 'application/json', ClientType: 'Website',
                'X-Client-Name': 'web', 'X-Client-Version': version || '0.0.0', 'X-Client-Feature': 'betslip',
                'X-Client-Widget-Name': 'betslip', 'X-Client-Widget-Version': '0.0.0',
                'X-Api-Features': JSON.stringify({ EnableFullSGPDrivenFlow: true }),
            },
        });
        const text = await res.text();
        return { url, sgp, shape, ids, status: res.status, text: text.length > 20000 ? `${text.slice(0, 20000)}...` : text };
    }
    catch (e) {
        return { url, sgp, shape, ids, error: String(e?.message || e) };
    }
}
async function dkSgpProbe(reason, force = false) {
    if (dkSgpProbeRunning)
        return { ok: false, note: 'already running' };
    const prev = (await chrome.storage.local.get([DK_SGP_PROBE_KEY]))[DK_SGP_PROBE_KEY];
    // An update or Try now starts the count over; otherwise six misses in a row stop the hourly tries.
    const fresh = force || reason === 'after update';
    if (!fresh && prev?.at) {
        const age = Date.now() - prev.at;
        if (prev.ok && age < DK_SGP_PROBE_FRESH_MS)
            return { ok: true, note: 'learned recently' };
        if (!prev.ok && age < DK_SGP_PROBE_RETRY_MS)
            return { ok: false, note: 'tried within the hour' };
        if (!prev.ok && (prev.fails || 0) >= DK_SGP_PROBE_MAX_FAILS)
            return { ok: false, note: 'stopped after six misses' };
    }
    dkSgpProbeRunning = true;
    const out = { v: 1, at: Date.now(), reason, ok: false, steps: [] };
    let tabId;
    try {
        const apiUrl = 'https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034';
        const res = await fetch(apiUrl, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
        out.steps.push(`league feed HTTP ${res.status}`);
        if (!res.ok)
            throw new Error(`league feed HTTP ${res.status}`);
        const data = await res.json();
        out.schema = Object.fromEntries(Object.entries(data || {}).map(([k, v]) => [k, Array.isArray(v) ? { n: v.length, keys: v[0] && typeof v[0] === 'object' ? Object.keys(v[0]).slice(0, 50) : typeof v[0] } : typeof v]));
        const brief = (x) => Object.fromEntries(Object.entries(x || {}).filter(([, v]) => v == null || typeof v !== 'object').slice(0, 20));
        out.categories = (Array.isArray(data?.categories) ? data.categories : []).slice(0, 200).map(brief);
        out.subcategories = (Array.isArray(data?.subcategories) ? data.subcategories : []).slice(0, 500).map(brief);
        const events = Array.isArray(data?.events) ? data.events : [];
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        out.sampleMarket = markets[0] ?? null;
        out.sampleSelection = selections[0] ?? null;
        // The card's first fight with a moneyline.
        const cardNames = new Set();
        try {
            const card = await fetchUpcomingUFCCard(false);
            for (const f of card?.fighters || [])
                for (const n of [f.f1, f.f2]) {
                    const k = normalizeOddsName(n);
                    if (k)
                        cardNames.add(k.toLowerCase());
                }
        }
        catch { /* unfiltered */ }
        const ml = new Set(markets.filter((m) => /^moneyline$/i.test(String(m?.name || '').trim())).map((m) => m?.id));
        const byEvent = new Map();
        for (const sel of selections) {
            if (!ml.has(sel?.marketId))
                continue;
            const eid = String(markets.find((m) => m?.id === sel?.marketId)?.eventId || sel?.eventId || '');
            if (eid)
                byEvent.set(eid, [...(byEvent.get(eid) || []), sel]);
        }
        const nameOf = (sel) => String(sel?.participants?.[0]?.name || sel?.label || '').trim();
        let chosen = null;
        for (const [eid, sels] of byEvent) {
            if (sels.length < 2)
                continue;
            const names = sels.map(nameOf);
            if (!cardNames.size || names.some((n) => cardNames.has(String(normalizeOddsName(n) || '').toLowerCase()))) {
                chosen = { eid, sels };
                break;
            }
        }
        if (!chosen)
            throw new Error('No card fight with a DK moneyline');
        const names = chosen.sels.map(nameOf).slice(0, 2);
        const slug = names.join('-vs-').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'fight';
        const url = `https://sportsbook.draftkings.com/event/${slug}/${chosen.eid}?sgpmode=true&ufcprobe=1`;
        out.event = { id: chosen.eid, names, url, event: events.find((e) => String(e?.id) === chosen.eid) ? brief(events.find((e) => String(e?.id) === chosen.eid)) : null };
        out.mlSelections = chosen.sels;
        const tab = await chrome.tabs.create({ url, active: false });
        tabId = tab.id;
        if (tabId == null)
            throw new Error('Chrome didn’t open the tab');
        await waitForTabLoad(tabId, 30000).catch(() => { });
        await new Promise((r) => setTimeout(r, 4000));
        const surnames = names.map((n) => n.split(/\s+/).pop().toLowerCase());
        const run = async (func, args = []) => {
            const [r] = await chrome.scripting.executeScript({ target: { tabId: tabId }, world: 'MAIN', func, args });
            return (r?.result ?? null);
        };
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const page = { steps: [] };
        page.before = await run(dkProbeWatch);
        // 799e: price the legs straight from DK's bet slip service (no clicking needed).
        try {
            const cfg = (await run(dkProbeConfig));
            page.config = cfg;
            const hostOf = (k) => { const v = cfg?.hosts?.[k]; return typeof v === 'string' && /^https?:\/\//.test(v) ? v : null; };
            // 799g: the page's own requests name its state: gaming-us-<st> for the bet slip, /sites/US-<ST>-SB/ for content.
            const feeds = (page.before?.feeds || []);
            const stateHost = (feeds.map((u) => /^https:\/\/gaming-us-[a-z]{2}\.draftkings\.com\//i.exec(u)?.[0]).find(Boolean)) || null;
            const site = (feeds.map((u) => /\/sites\/(US-[A-Z]{2}-SB)\//.exec(u)?.[1]).find(Boolean)) || null;
            page.site = site;
            page.stateHost = stateHost;
            const hosts = [...new Set([stateHost, hostOf('wagerBaseApiHost'), ...Object.keys(cfg?.hosts || {}).filter((k) => /wager/i.test(k)).map(hostOf),
                    'https://gaming-us-oh.draftkings.com/', 'https://sportsbook-nash.draftkings.com/'].filter((x) => !!x))].slice(0, 4);
            // Legs from the same fight: Fight to go the Distance and Alternative Total Rounds.
            const legs = [];
            for (const [cat, sub] of [[556, 17644], [491, 13179]]) {
                try {
                    const r2 = await fetch(`https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034/categories/${cat}/subcategories/${sub}`, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
                    const d2 = r2.ok ? await r2.json() : null;
                    const mk = new Set((d2?.markets || []).filter((m) => String(m?.eventId) === chosen.eid).map((m) => m.id));
                    const sel = (d2?.selections || []).find((x) => mk.has(x?.marketId) && (sub !== 13179 || /over/i.test(String(x?.label || ''))));
                    if (sel)
                        legs.push({ id: String(sel.id), label: `${sub}: ${sel.label || ''} ${sel.points ?? ''}`.trim() });
                }
                catch { /* next */ }
            }
            const mlA = chosen.sels[0];
            const ml = String(mlA?.id || '');
            page.calcLegs = [{ id: ml, label: `moneyline ${nameOf(mlA)}` }, ...legs];
            const calcs = [];
            const ver = String(cfg?.sbwebversion || '');
            let host = null;
            for (const h of hosts) {
                const one = (await run(dkProbeCalc, [h, ver, [ml], false]));
                calcs.push(one);
                if (one?.status === 200) {
                    host = h;
                    break;
                }
            }
            // The SGP builder's own legs for this fight.
            let sgpLegs = [];
            if (site) {
                const feed = (await run(dkProbeSgpFeed, [`https://sportsbook-nash.draftkings.com/sites/${site}/api/sportscontent/parlays/v1/sgp/events/${chosen.eid}`]));
                page.sgpFeed = feed;
                const mName = new Map((feed?.markets || []).map((m) => [m.id, String(m.name || '')]));
                const sel = feed?.selections || [];
                const mlS = sel.find((x) => /moneyline/i.test(mName.get(x.m) || '') && surnames.some((n) => String(x.label || x.who || '').toLowerCase().includes(n)));
                const rdS = sel.find((x) => /round/i.test(mName.get(x.m) || '') && /over/i.test(String(x.label || '')));
                const ssS = sel.find((x) => /significant/i.test(mName.get(x.m) || '') && /\+/.test(String(x.label || '')));
                sgpLegs = [mlS?.id, rdS?.id, ssS?.id].filter((x) => !!x);
                page.sgpLegs = [mlS, rdS, ssS].filter(Boolean).map((x) => ({ ...x, market: mName.get(x.m) }));
            }
            if (host) {
                const tries = [];
                if (sgpLegs.length >= 2)
                    tries.push([sgpLegs.slice(0, 2), 'prepack'], [sgpLegs.slice(0, 2), 'plain']);
                if (sgpLegs.length >= 3)
                    tries.push([sgpLegs, 'prepack']);
                const d1 = legs[0]?.id, r1 = legs[1]?.id;
                if (d1 && r1)
                    tries.push([[d1, r1], 'plain'], [[d1, r1], 'prepack']);
                if (r1)
                    tries.push([[ml, r1], 'plain'], [[ml, r1], 'prepack'], [[ml, r1], 'both']);
                if (d1)
                    tries.push([[ml, d1], 'prepack'], [[ml, d1], 'both']);
                for (const [ids, shape] of tries.slice(0, 6))
                    calcs.push(await run(dkProbeCalc, [host, ver, ids, true, shape]));
            }
            // 799h: from the extension itself, on the state host, with the SGP feed's legs.
            const bgSite = site || 'US-KY-SB';
            const bgHost = stateHost || 'https://gaming-us-ky.draftkings.com/';
            const kyFeed = await dkSgpFeedBg(`https://sportsbook-nash.draftkings.com/sites/${bgSite}/api/sportscontent/parlays/v1/sgp/events/${chosen.eid}`);
            // 799i: Ohio's copy of the same feed, so its legs match Ohio's bet slip.
            const ohFeed = bgSite === 'US-OH-SB' ? kyFeed : await dkSgpFeedBg(`https://sportsbook-nash.draftkings.com/sites/US-OH-SB/api/sportscontent/parlays/v1/sgp/events/${chosen.eid}`);
            const bgFeed = (ohFeed.selections?.length ? ohFeed : kyFeed);
            page.bgFeed = { from: bgFeed === ohFeed ? 'US-OH-SB' : bgSite, status: bgFeed.status, error: bgFeed.error, text: bgFeed.text, summary: bgFeed.summary, markets: bgFeed.markets, selections: bgFeed.selections?.slice(0, 250) };
            page.feedCounts = { [bgSite]: { status: kyFeed.status ?? kyFeed.error, markets: kyFeed.markets?.length ?? 0, selections: kyFeed.selections?.length ?? 0 }, 'US-OH-SB': { status: ohFeed.status ?? ohFeed.error, markets: ohFeed.markets?.length ?? 0, selections: ohFeed.selections?.length ?? 0 } };
            const bName = new Map((bgFeed.markets || []).map((m) => [m.id, String(m.name || '')]));
            const bSel = bgFeed.selections || [];
            // 799i: SGP feed names (11-14): "Moneyline (3 Way)", "Total Minutes" (Over 7.5 = past
            // 1.5 rounds), "<Fighter> Total Significant Strikes" (45+ ...), "Exact Method of Victory".
            const sur0 = surnames[0] || '';
            const mN = (x) => (bName.get(x.m) || '').toLowerCase();
            const bMl = bSel.find((x) => /moneyline/.test(mN(x)) && String(x.who || x.label || '').toLowerCase().includes(sur0));
            const mins = bSel.filter((x) => /total minutes/.test(mN(x)) && /^over/i.test(String(x.label || '')));
            const bRd = mins.find((x) => Number(x.pts) === 7.5) || mins[Math.floor(mins.length / 2)];
            const bSs = bSel.find((x) => mN(x).includes(sur0) && /total significant strikes$/.test(mN(x)) && /\+/.test(String(x.label || '')));
            const bDec = bSel.find((x) => /method of victory/.test(mN(x)) && /decision/i.test(String(x.label || '')));
            const bLegs = [bMl?.id, bRd?.id, bSs?.id].filter((x) => !!x);
            page.bgLegs = [bMl, bRd, bSs, bDec].filter(Boolean).map((x) => ({ ...x, market: bName.get(x.m) }));
            // 800: no price calls from the extension (DK's edge answers 403 and then
            // refuses the page's calls too); the SGP pricer asks from a DraftKings tab.
            page.steps.push(`from the extension: SGP feed ${bgFeed.status ?? bgFeed.error}`);
            page.calcs = calcs;
            page.steps.push(`calculateBets: ${calcs.map((c) => c?.status ?? c?.error ?? '?').join(', ')}`);
        }
        catch (e) {
            page.steps.push(`calc test failed: ${String(e?.message || e)}`);
        }
        let btns = [];
        for (let k = 0; k < 8 && btns.length < 2; k++) {
            btns = ((await run(dkProbeFind)) || []);
            if (btns.length < 2)
                await wait(3000);
        }
        page.buttons = btns.map((b) => `${b.label} [${b.box}]`);
        page.steps.push(`price buttons ${btns.length}`);
        const canClick = btns.length >= 2;
        if (!canClick) {
            page.after = await run(dkProbeWatch);
            page.steps.push('no price buttons: skipped clicking (the calculateBets test above is what counts)');
        }
        if (canClick) {
            const first = btns.find((b) => surnames.some((n) => n && b.label.toLowerCase().includes(n))) || btns[0];
            const other = btns.filter((b) => b.i !== first.i && (b.box < 0 || b.box !== first.box));
            const second = other.find((b) => /(over|under)/i.test(b.label)) || other[0];
            if (!second)
                page.steps.push('only one market on the page');
            else {
                page.clicked = [await run(dkProbeClick, [first.i]), null];
                await wait(3500);
                page.clicked[1] = await run(dkProbeClick, [second.i]);
                await wait(6000);
                const read = (await run(dkProbeRead));
                page.caps = read?.caps ?? [];
                page.slip = read?.slip ?? '';
                // Take both legs off again.
                await run(dkProbeClick, [second.i]);
                await wait(1500);
                await run(dkProbeClick, [first.i]);
                await wait(2000);
                page.slipAfter = (await run(dkProbeRead))?.slip?.slice(0, 300) ?? '';
            }
        }
        page.scripts = page.before?.scripts ?? [];
        out.page = page;
        // DK's front-end code: every /api/ address that looks like betting or pricing.
        const found = [];
        const seen = new Set();
        for (const src of (page?.scripts || []).filter((x) => /draftkings\.com/i.test(x)).slice(0, 12)) {
            try {
                const js = await (await fetch(src, { signal: AbortSignal.timeout(15000) })).text();
                const re = /["'`]((?:https?:)?\/\/[a-z0-9.-]*draftkings\.com)?(\/api\/[A-Za-z0-9_\-/.${}]{3,140})["'`]/g;
                for (let m; (m = re.exec(js)) && found.length < 120;) {
                    const path = m[2];
                    if (!/(bet|wager|parlay|sgp|price|calc|slip|combin|yourbet)/i.test(path) || seen.has(path))
                        continue;
                    seen.add(path);
                    found.push({ host: m[1] || '', path, ctx: js.slice(Math.max(0, m.index - 160), m.index + 220) });
                }
            }
            catch { /* not readable */ }
        }
        out.bundleApis = found;
        const caps = (page?.caps || []);
        const sgpBet = (t) => /"bets":\[\{/.test(t || '') && /"type":"(?!Single")[^"]+"/.test(t || '');
        const calcOk = (out.page?.calcs || []).some((c) => c?.status === 200 && c?.sgp && sgpBet(c?.text));
        out.ok = calcOk || caps.some((c) => c.m !== 'GET' && c.status === 200 && !!c.resp);
        out.steps.push(`captured ${caps.length} requests, ${caps.filter((c) => c.m !== 'GET').length} non-GET; ${found.length} API paths in DK's code`);
    }
    catch (e) {
        out.err = String(e?.message || e);
        const pg = e?.page;
        if (pg)
            out.page = pg;
    }
    finally {
        if (tabId != null)
            await chrome.tabs.remove(tabId).catch(() => { });
        dkSgpProbeRunning = false;
    }
    {
        const pg = out.page;
        if ([...(pg?.calcs || []), ...(pg?.bgCalcs || []), ...(pg?.pageOhCalcs || [])].some((c) => c?.status === 200 && c?.sgp && /"bets":\[\{/.test(c?.text || '') && /"type":"(?!Single")[^"]+"/.test(c?.text || ''))) {
            out.ok = true;
            out.err = undefined;
        }
    }
    out.fails = out.ok ? 0 : (fresh ? 0 : prev?.fails || 0) + 1;
    await chrome.storage.local.set({ [DK_SGP_PROBE_KEY]: out });
    await bdSaveFile(`${BD_DOWNLOAD_DIR}/dk-sgp-probe.json`, dkNoTokens(JSON.stringify(out, null, 1)), 'application/json').catch(() => { });
    notifyAnalyzerTabs({ type: 'DK_SGP_PROBE' });
    return { ok: !!out.ok, note: out.ok ? 'learned' : String(out.err || 'no pricing request seen') };
}
// ── PASS 800 · DK SGP PRICES ────────────────────────────────────────────────
// DraftKings' own same-game-parlay prices for the SGP Finder. The catalog is each
// card fight's SGP legs from DK's SGP builder feed (Ohio's site, so the leg ids
// match his state's bet slip). Prices come from the bet slip's price check
// (api/wager/v1/calculateBets), asked from a DraftKings tab the way the bet slip
// asks, a few seconds apart. Both go in storage,
// so the phone shows them too. Pricing only: placeBets is never called, and no
// cookies, headers, tokens or login data are kept.
const DK_SGP_CATALOG_KEY = 'dk_sgp_catalog_v1';
const DK_SGP_PRICES_KEY = 'dk_sgp_prices_v1';
const DK_SGP_WANTED_KEY = 'dk_sgp_wanted_v1';
const DK_SGP_CAT_FRESH_MS = 30 * 60 * 1000;
const DK_SGP_PRICE_FRESH_MS = 45 * 60 * 1000; // 800f: five per 15 minutes, so a price stays good longer
const DK_SGP_PRICE_KEEP_MS = 36 * 60 * 60 * 1000;
const DK_SGP_MAX_SETS = 60;
// 800e (3:00 PM): DK's edge allows only a handful of price checks in a short spell
// (about 6-10), then refuses them all for a while. So each run asks at most five,
// the next run comes 15 minutes later on its own, and a refusal waits 40 minutes.
const DK_SGP_RUN_BUDGET = 5;
const DK_SGP_GAP_MS = 15 * 60 * 1000;
const DK_SGP_REFUSED_MS = 40 * 60 * 1000;
const DK_SGP_SITE = 'US-KY-SB'; // his state's site; the leg ids match Ohio's too (11-14)
let dkSgpPricing = false;
let dkSgpCatBuilding = null;
/** One fight's SGP legs from DK's SGP builder feed ({data: {events, markets}},
 *  each market holding its own selections). */
function dkSgpCatalogFromFeed(eid, names, d0) {
    var _a;
    const d = d0?.data && typeof d0.data === 'object' ? d0.data : d0;
    const cat = { eid, names, start: d?.events?.[0]?.startEventDate ?? null, ml: {}, method: {}, mins: {}, ss: {}, most: {}, dist: {}, odds: {} };
    for (const m of (Array.isArray(d?.markets) ? d.markets : [])) {
        const mn = String(m?.name || '').trim();
        const ml = mn.toLowerCase();
        for (const x of (Array.isArray(m?.selections) ? m.selections : [])) {
            const id = String(x?.id || '');
            if (!id || x?.isDisabled)
                continue;
            const nm = String(x?.name ?? x?.label ?? '').trim();
            const who = String(x?.participants?.[0]?.name || '').trim();
            const odds = x?.displayOdds?.american;
            if (odds != null)
                cat.odds[id] = String(odds).replace(/\u2212/g, '-');
            if (/^moneyline/.test(ml)) {
                if (!/^(draw|tie)$/i.test(nm))
                    cat.ml[who || nm] = id;
            }
            else if (ml === 'exact method of victory') {
                const k = /decision/i.test(nm) ? 'DEC' : /submission/i.test(nm) ? 'SUB' : /ko|tko/i.test(nm) ? 'KO/TKO' : '';
                if (k)
                    cat.method[k] = id;
            }
            else if (ml === 'total minutes') {
                const pts = Number(x?.points);
                if (Number.isFinite(pts) && /^(over|under)/i.test(nm))
                    cat.mins[`${/^over/i.test(nm) ? 'o' : 'u'}${pts}`] = id;
            }
            else if (/ total significant strikes$/.test(ml) && !/round/.test(ml)) {
                const rung = /^(\d+)\+$/.exec(nm)?.[1];
                const fighter = who || mn.replace(/ total significant strikes$/i, '').trim();
                if (rung && fighter)
                    ((_a = cat.ss)[fighter] ?? (_a[fighter] = {}))[rung] = id;
            }
            else if (ml === 'most significant strikes') {
                if (!/^(tie|draw)$/i.test(nm))
                    cat.most[who || nm] = id;
            }
            else if (/go the distance/.test(ml)) {
                if (/^yes$/i.test(nm))
                    cat.dist.yes = id;
                else if (/^no$/i.test(nm))
                    cat.dist.no = id;
            }
        }
    }
    return cat;
}
// 804 (his rule, 11-14): don't look for DK SGPs until the Friday of fight week. Before
// then most fights have no SGP builder or fight props yet, so opening DK finds nothing.
// The window runs from 00:00 the day before the card (Friday for a Saturday card) to
// 06:00 the day after it; it's stored for the Finder (and the phone) to say when it opens.
const DK_SGP_WINDOW_KEY = 'dk_sgp_window_v1';
async function dkSgpWindow() {
    let card = null;
    try {
        card = (await StorageService.getUpcomingCard());
    }
    catch { /* no card */ }
    const day = parseEventDateMs(card?.date);
    // His "DK props are up" tap (Start now) opens it early for this card.
    const early = (await chrome.storage.local.get([DK_SGP_WINDOW_KEY]))[DK_SGP_WINDOW_KEY]?.earlyCard;
    const startedEarly = !!card?.event && early === card.event;
    const w = Number.isFinite(day) && day > 0
        ? { open: (startedEarly || Date.now() >= day - 24 * 3600 * 1000) && Date.now() <= day + 30 * 3600 * 1000, opensAt: day - 24 * 3600 * 1000, card: card?.event || null, earlyCard: early ?? null }
        : { open: true, opensAt: null, card: card?.event || null, earlyCard: early ?? null }; // no card date: don't block
    void chrome.storage.local.set({ [DK_SGP_WINDOW_KEY]: { ...w, at: Date.now() } });
    return w;
}
/** Each card fight's DK SGP legs, at most every 30 minutes. */
async function dkSgpCatalog(force = false) {
    const prev = (await chrome.storage.local.get([DK_SGP_CATALOG_KEY]))[DK_SGP_CATALOG_KEY];
    if (!(await dkSgpWindow()).open)
        return null; // 804: not fight week's Friday yet
    if (!force && prev?.at && Date.now() - prev.at < DK_SGP_CAT_FRESH_MS && prev.fights?.length)
        return prev;
    if (dkSgpCatBuilding) {
        await dkSgpCatBuilding.catch(() => { });
        return (await chrome.storage.local.get([DK_SGP_CATALOG_KEY]))[DK_SGP_CATALOG_KEY] ?? null;
    }
    const job = (async () => {
        const res = await fetch('https://sportsbook-nash.draftkings.com/api/sportscontent/dkusoh/v1/leagues/9034', { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
        if (!res.ok)
            throw new Error(`league feed HTTP ${res.status}`);
        const data = await res.json();
        const markets = Array.isArray(data?.markets) ? data.markets : [];
        const selections = Array.isArray(data?.selections) ? data.selections : [];
        const mlIds = new Set(markets.filter((m) => /^moneyline$/i.test(String(m?.name || '').trim())).map((m) => m?.id));
        const evOf = new Map(markets.map((m) => [m?.id, String(m?.eventId || '')]));
        const byEvent = new Map();
        for (const sel of selections) {
            if (!mlIds.has(sel?.marketId))
                continue;
            const eid = evOf.get(sel?.marketId) || String(sel?.eventId || '');
            const nm = String(sel?.participants?.[0]?.name || sel?.label || '').trim();
            if (eid && nm)
                byEvent.set(eid, [...(byEvent.get(eid) || []), nm]);
        }
        const onCard = new Set();
        try {
            const card = await fetchUpcomingUFCCard(false);
            for (const f of card?.fighters || [])
                for (const n of [f.f1, f.f2]) {
                    const k = normalizeOddsName(n);
                    if (k)
                        onCard.add(k.toLowerCase());
                }
        }
        catch { /* every UFC fight DK lists */ }
        const want = [...byEvent].filter(([, ns]) => ns.length >= 2 && (!onCard.size || ns.some((n) => onCard.has(String(normalizeOddsName(n) || '').toLowerCase())))).slice(0, 16);
        const fights = [];
        for (const [eid, ns] of want) {
            try {
                const r = await fetch(`https://sportsbook-nash.draftkings.com/sites/${DK_SGP_SITE}/api/sportscontent/parlays/v1/sgp/events/${eid}`, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
                if (!r.ok)
                    continue;
                const cat = dkSgpCatalogFromFeed(eid, ns.slice(0, 2), await r.json());
                if (Object.keys(cat.ml).length || Object.keys(cat.ss).length)
                    fights.push(cat);
            }
            catch { /* next fight */ }
            await new Promise((r) => setTimeout(r, 150));
        }
        const out = { v: 1, at: Date.now(), site: DK_SGP_SITE, fights };
        await chrome.storage.local.set({ [DK_SGP_CATALOG_KEY]: out });
        return out;
    })();
    dkSgpCatBuilding = job;
    try {
        return await job;
    }
    catch (e) {
        return prev ? { ...prev, err: String(e?.message || e) } : null;
    }
    finally {
        dkSgpCatBuilding = null;
    }
}
/** The bet slip's answer for one SGP: DK's price, or why it gave none. */
function dkSgpParse(text) {
    let j = null;
    try {
        j = JSON.parse(text);
    }
    catch {
        return { am: null, dec: null, err: 'unreadable answer' };
    }
    const bets = Array.isArray(j?.bets) ? j.bets : [];
    const b = bets.find((x) => x?.trueOdds != null && !/^single$/i.test(String(x?.type || ''))) || bets.find((x) => x?.trueOdds != null);
    if (b) {
        const dec = Number(b.trueOdds);
        const shown = Number(String(b.displayOdds ?? '').replace(/\u2212/g, '-').replace(/[^\d+-]/g, ''));
        const am = Number.isFinite(shown) && Math.abs(shown) >= 100 ? shown
            : dec > 1 ? (dec >= 2 ? Math.round((dec - 1) * 100) : -Math.round(100 / (dec - 1))) : null;
        return { am, dec: dec > 1 ? dec : null };
    }
    const st = [...(Array.isArray(j?.selectionsForYourBet) ? j.selectionsForYourBet : []), ...(Array.isArray(j?.selections) ? j.selections : [])].map((s) => s?.ignoredSelectionState).find(Boolean);
    return { am: null, dec: null, state: st ? String(st) : 'no price' };
}
/** The state's bet slip host and DK's web version, read from a DraftKings page. */
function dkPageSlip() {
    const host = performance.getEntriesByType('resource').map((e) => /^https:\/\/gaming-us-[a-z]{2}\.draftkings\.com\//i.exec(e.name)?.[0]).find(Boolean) || null;
    const W = window;
    return { host, ver: W.sbwebversion ?? null };
}
/** Drops DK's per-bet tokens from an answer before anything is kept. */
const dkNoTokens = (t) => t.replace(/"token":"[^"]*"/g, '"token":"(dropped)"');
/** Prices each set of legs (2+ ids each) that hasn't been priced in 20 minutes.
 *  11-14 probe: DK's edge (Akamai) refuses the extension's own calls (403) and,
 *  after a quick burst, the page's too, so every call goes from a DraftKings tab
 *  to the state's bet slip, one every 2.5 s, stopping at the first refusal. */
async function dkSgpPriceSets(sets, why, force = false) {
    if (dkSgpPricing)
        return { ok: false, priced: 0, note: 'already pricing' };
    if (!(await dkSgpWindow()).open)
        return { ok: false, priced: 0, note: 'before fight week Friday' }; // 804
    dkSgpPricing = true;
    let tabId;
    try {
        const st = await chrome.storage.local.get([DK_SGP_PRICES_KEY]);
        const prev = st[DK_SGP_PRICES_KEY];
        const now = Date.now();
        // Refresh and his own Check-your-slip ask skip the 15-minute gap, never a refusal's wait.
        if ((prev?.pausedUntil || 0) > now && ((!force && why !== 'check') || prev?.pauseWhy === 'refused')) {
            // 800g: an update's after-install alarm can replace the next batch's alarm; set it again.
            chrome.alarms.create(DK_SGP_PROBE_SOON_ALARM, { when: (prev?.pausedUntil || now) + 30 * 1000 });
            return { ok: false, priced: 0, note: 'DK paused answers' };
        }
        const byIds = {};
        for (const [k, v] of Object.entries(prev?.byIds || {}))
            if (v && now - (v.at || 0) < DK_SGP_PRICE_KEEP_MS)
                byIds[k] = v;
        const fresh = force ? 60 * 1000 : DK_SGP_PRICE_FRESH_MS;
        const seen = new Set();
        const todo = [], stale = [];
        for (const s of sets) {
            const ids = [...new Set((s || []).map(String).filter((x) => /^0[A-Z]{2}/.test(x)))].sort();
            const k = ids.join(',');
            if (ids.length < 2 || seen.has(k))
                continue;
            seen.add(k);
            const e = byIds[k];
            // 800f: slips never priced (or that failed) go before re-checks of old prices.
            if (!e || (e.err && now - e.at > 5 * 60 * 1000))
                todo.push(ids);
            else if (now - e.at > fresh)
                stale.push(ids);
        }
        todo.push(...stale);
        if (!todo.length)
            return { ok: true, priced: 0, note: 'all fresh' };
        const cat = (await chrome.storage.local.get([DK_SGP_CATALOG_KEY]))[DK_SGP_CATALOG_KEY];
        const eid = cat?.fights?.[0]?.eid;
        const t = await chrome.tabs.create({ url: eid ? `https://sportsbook.draftkings.com/event/ufc/${eid}` : 'https://sportsbook.draftkings.com/leagues/mma/ufc', active: false });
        tabId = t.id;
        if (tabId == null)
            throw new Error('couldn\u2019t open a DraftKings tab');
        await waitForTabLoad(tabId, 30000).catch(() => { });
        let slip = null;
        for (let k = 0; k < 10 && !slip?.host; k++) {
            await new Promise((r) => setTimeout(r, 1500));
            const [x] = await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: dkPageSlip }).catch(() => [null]);
            slip = (x?.result ?? null);
        }
        const host = slip?.host || prev?.host || 'https://gaming-us-ky.draftkings.com/';
        const ver = String(slip?.ver || prev?.ver || '');
        let priced = 0, paused = 0;
        const samples = [];
        // 800c (11-14 run): DK answered six calls from one page load, then stopped. So the
        // tab reloads after every five calls (a fresh load lets DK's page check itself
        // again), and a refused call gets one more try after a reload before pricing pauses.
        const tid = tabId;
        let sinceLoad = 0, failed = null;
        const call = async (ids) => {
            const [x] = await chrome.scripting.executeScript({ target: { tabId: tid }, world: 'MAIN', func: dkProbeCalc, args: [host, ver, ids, true, 'prepack'] }).catch(() => [null]);
            sinceLoad++;
            return (x?.result ?? { error: 'page call failed' });
        };
        const reload = async () => {
            await chrome.tabs.reload(tid).catch(() => { });
            await new Promise((res) => setTimeout(res, 800));
            await waitForTabLoad(tid, 30000).catch(() => { });
            await new Promise((res) => setTimeout(res, 3000));
            sinceLoad = 0;
        };
        const save = async () => {
            await chrome.storage.local.set({ [DK_SGP_PRICES_KEY]: { v: 1, at: Date.now(), via: 'page', host, ver, why, byIds } });
            notifyAnalyzerTabs({ type: 'DK_SGP_PRICES' });
        };
        // 800d (2:44 PM run): a 4xx with DK's own statusCode (422 SelectionsCannotBeCombined)
        // is DK's answer for that slip, not a refusal: keep it and go on to the next slip.
        const dkCode = (r) => {
            if (r.status == null || r.status < 400 || r.status >= 500 || r.status === 403 || r.status === 429)
                return null;
            try {
                const j = JSON.parse(r.text || '');
                return j?.statusCode ? String(j.statusCode) : null;
            }
            catch {
                return null;
            }
        };
        let pauseWhy;
        void reload;
        void sinceLoad;
        for (const ids of todo.slice(0, DK_SGP_RUN_BUDGET)) {
            const r = await call(ids);
            const code = r.status === 200 ? null : dkCode(r);
            const px = r.status === 200 ? dkSgpParse(r.text || '') : code ? { am: null, dec: null, state: code } : { am: null, dec: null, err: r.error || `HTTP ${r.status ?? '?'}` };
            byIds[ids.join(',')] = { ...px, at: Date.now(), via: 'page' };
            if (samples.length < 3)
                samples.push({ ids, status: r.status, error: r.error, text: dkNoTokens(String(r.text || '')).slice(0, 1500) });
            if (px.am != null)
                priced++;
            if (r.status !== 200 && !code) {
                failed = { ids, status: r.status, error: r.error, text: dkNoTokens(String(r.text || '')).slice(0, 1500), afterPriced: priced };
                paused = Date.now() + DK_SGP_REFUSED_MS;
                pauseWhy = 'refused';
                break;
            }
            await new Promise((res) => setTimeout(res, 2500));
        }
        if (!paused && todo.length > DK_SGP_RUN_BUDGET) {
            paused = Date.now() + DK_SGP_GAP_MS;
            pauseWhy = 'gap';
        }
        // The next batch runs on its own (the hourly slot's alarm, used once).
        if (paused)
            chrome.alarms.create(DK_SGP_PROBE_SOON_ALARM, { when: paused + 30 * 1000 });
        await chrome.storage.local.set({ [DK_SGP_PRICES_KEY]: { v: 1, at: Date.now(), via: 'page', host, ver, why, pausedUntil: paused || undefined, pauseWhy, left: Math.max(0, todo.length - DK_SGP_RUN_BUDGET), byIds } });
        // What DK answered, for Claude's checks (no tokens, cookies or headers).
        await bdSaveFile(`${BD_DOWNLOAD_DIR}/dk-sgp-prices.json`, JSON.stringify({ at: Date.now(), why, host, asked: Math.min(todo.length, DK_SGP_RUN_BUDGET), waiting: Math.max(0, todo.length - DK_SGP_RUN_BUDGET), priced, paused: pauseWhy || false, failed, samples }, null, 1), 'application/json').catch(() => { });
        notifyAnalyzerTabs({ type: 'DK_SGP_PRICES' });
        return { ok: priced > 0, priced, note: pauseWhy === 'refused' ? 'DK paused answers' : undefined };
    }
    catch (e) {
        return { ok: false, priced: 0, note: String(e?.message || e) };
    }
    finally {
        if (tabId != null)
            await chrome.tabs.remove(tabId).catch(() => { });
        dkSgpPricing = false;
    }
}
/** The hourly pass: refresh the catalog and reprice what the Finder last asked for. */
async function dkSgpHourly() {
    const w = (await chrome.storage.local.get([DK_SGP_WANTED_KEY]))[DK_SGP_WANTED_KEY];
    if (!w?.sets?.length || Date.now() - (w.at || 0) > 2 * 24 * 60 * 60 * 1000)
        return;
    await dkSgpCatalog(false);
    await dkSgpPriceSets(w.sets, 'hourly');
}
chrome.runtime.onStartup.addListener(() => { void recordLoadedUpdateStamp(); void recheckRecentCard('startup').then(() => repairSharedSurnameCards()).then(() => repairLinedCards()); void roundSpreadScorecards().catch(() => { }); void syncRoundTotalsArchive(); void syncFightOddsArchive(); });
chrome.runtime.onInstalled.addListener(() => {
    chrome.alarms.create(DK_SGP_PROBE_SOON_ALARM, { delayInMinutes: 2 }); // 799
    void roundSpreadScorecards().catch(() => { });
    void recheckRecentCard('update').then(() => repairSharedSurnameCards()).then(() => repairLinedCards()); // 667c, then 674, then 867
    void syncRoundTotalsArchive();
    void syncFightOddsArchive(); // 686
    void (async () => {
        await recordLoadedUpdateStamp();
        const raw = await chrome.storage.local.get([UPDATE_REOPEN_KEY, UPDATE_AUTO_KEY]);
        const at = Number(raw[UPDATE_REOPEN_KEY]) || 0;
        if (!at)
            return;
        await chrome.storage.local.remove(UPDATE_REOPEN_KEY);
        // 578: a reload nobody clicked puts the analyzer back where it was: in front
        // only if it was the tab in front.
        const auto = raw[UPDATE_AUTO_KEY];
        const front = auto && Math.abs((auto.at || 0) - at) < 5000 ? !!auto.front : true;
        if (Date.now() - at < 2 * 60 * 1000)
            chrome.tabs.create({ url: chrome.runtime.getURL('analyzer.html'), active: front });
    })();
});
// ── GLOW-UP 578 · updates without the click ─────────────────────────────────
// `npm run update` run from the phone (through a laptop Claude session) leaves
// the extension on the old code until someone clicks ↻ UPDATE READY. Every 2
// minutes this compares update-stamp.json with the stamp the code was loaded
// with, and when they differ it reloads by itself, but only while nobody is
// using the laptop (no input for 2 minutes, or locked) or no analyzer tab is
// open; someone at the keyboard with the analyzer open keeps the button. An
// open analyzer reopens itself afterwards. At most one such reload per 10
// minutes (3 since 607), so a stamp that can't be read the same way twice can't loop it.
// The phone's ↻ Reload laptop (RELOAD_EXTENSION) reloads whatever the state.
// 607: with the laptop updating itself (scripts/auto-update.mjs, every minute) this
// was the slow step, so it checks every 30 seconds (Chrome's shortest alarm), and the
// one-reload guard is 3 minutes, so two merges in a row both land.
const UPDATE_WATCH_ALARM = 'update_watch';
const UPDATE_WATCH_MIN = 0.5;
const UPDATE_RELOAD_GAP_MS = 3 * 60000;
const UPDATE_RELOAD_ALARM = 'update_reload';
const UPDATE_AUTO_KEY = 'update_auto_reload_v1';
// 722: `npm run update` writes update-busy.json while it pulls and builds. A reload in
// that window read a half-built dist/ and froze Chrome on "Error Loading Extension"
// (11-07), so any reload waits until the file is gone. A file over 15 minutes old is
// a run that died without cleaning up, and is ignored.
const UPDATE_BUSY_MAX_MS = 15 * 60000;
async function updateBusy() {
    try {
        const r = await fetch(chrome.runtime.getURL('update-busy.json'), { cache: 'no-store' });
        if (!r.ok)
            return false;
        const at = Number((await r.json())?.at) || 0;
        return Date.now() - at < UPDATE_BUSY_MAX_MS;
    }
    catch {
        return false;
    }
}
async function reloadExtension(why) {
    if (await updateBusy()) {
        console.log('[Update] an update is building; reload held for 30 seconds');
        void chrome.alarms.create(UPDATE_RELOAD_ALARM, { delayInMinutes: 0.5 });
        return;
    }
    const url = chrome.runtime.getURL('analyzer.html');
    const open = (await chrome.tabs.query({})).some(t => !!t.url && t.url.startsWith(url));
    const front = (await chrome.tabs.query({ active: true, lastFocusedWindow: true })).some(t => !!t.url && t.url.startsWith(url));
    const at = Date.now();
    await chrome.storage.local.set({ [UPDATE_AUTO_KEY]: { at, why, front }, ...(open ? { [UPDATE_REOPEN_KEY]: at } : {}) });
    console.log(`[Update] reloading the extension (${why === 'phone' ? 'asked from the phone' : 'new code on disk'})`);
    chrome.runtime.reload();
}
async function updateWatch() {
    const raw = await chrome.storage.local.get([UPDATE_LOADED_KEY, UPDATE_AUTO_KEY]);
    // undefined: loaded before 556c recorded stamps, so there's nothing to compare.
    if (raw[UPDATE_LOADED_KEY] === undefined)
        return;
    const stamp = await readUpdateStamp();
    if (!stamp || stamp === raw[UPDATE_LOADED_KEY])
        return;
    const last = Number(raw[UPDATE_AUTO_KEY]?.at) || 0;
    if (Date.now() - last < UPDATE_RELOAD_GAP_MS)
        return;
    if ((await chrome.idle.queryState(120)) === 'active') {
        const url = chrome.runtime.getURL('analyzer.html');
        if ((await chrome.tabs.query({})).some(t => !!t.url && t.url.startsWith(url)))
            return;
    }
    await reloadExtension('update');
}
chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === UPDATE_WATCH_ALARM) {
        void updateWatch().catch(e => console.warn('[Update] watch failed:', e));
        void ensureLiveWatch('watch');
    }
    else if (alarm.name === UPDATE_RELOAD_ALARM)
        void reloadExtension('phone');
});
// 658: a reload (an update) drops the live grading's alarms; put them back now.
void ensureLiveWatch('start');
chrome.alarms.get(UPDATE_WATCH_ALARM).then((a) => {
    // 607: also replaces the 2-minute alarm an older version left behind.
    if (!a || a.periodInMinutes !== UPDATE_WATCH_MIN)
        chrome.alarms.create(UPDATE_WATCH_ALARM, { delayInMinutes: UPDATE_WATCH_MIN, periodInMinutes: UPDATE_WATCH_MIN });
}).catch(() => { });
//# sourceMappingURL=background.js.map