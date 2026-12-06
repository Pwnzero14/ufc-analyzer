// 682 — the card recap from the phone-site snapshot (audit M4: cloud backup grader).
//
// The laptop writes breakdowns/recap/<date>-<card>.md and .json the morning after a
// card (background.ts recapPass) and the grade-card skill turns it into the brain's
// card note. When the laptop was off that Sunday, the card sat ungraded. This writes
// the same recap in the cloud from the snapshot the phone site holds, with the same
// pure builder (services/card-recap.ts) and the same pre-card cut (snap-cutoff.ts), so
// the Thursday study loop can grade any card still marked ungraded.
//
//   npm run build        (once: this reads the compiled services in dist/)
//   node dev/fetch-snapshot.mjs
//   node dev/recap-from-snapshot.mjs <backup.json> [out-dir] [--event "<name or key>"]
//
// It picks the card the way Card week does (the newest finished card on the snapshot),
// or the one --event names. Writes <out-dir>/<date>-<card>.md and .json (default
// /mnt/project-files/recaps) and prints how much of the card has settled. Results are
// settled on the laptop only, so a card the laptop never settled has nothing to grade:
// it says so and exits 2.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Card days and the pre-card cut are read in his time zone, as on the laptop.
process.env.TZ = process.env.RECAP_TZ || 'America/New_York';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const need = ['card-recap.js', 'snap-cutoff.js', 'card-week.js'].map(f => path.join(root, 'dist', 'services', f));
const missing = need.filter(f => !fs.existsSync(f));
if (missing.length) { console.error(`✗ Run npm run build first (missing ${missing.map(f => path.relative(root, f)).join(', ')}).`); process.exit(1); }
const imp = (f) => import(pathToFileURL(f).href);
const [{ buildRecap, recapMarkdown, recapFileBase }, { preCardSnaps, localDay }, { pickCardWeekCards, cardWeekKey, cardEventName, cardDateMs }] = await Promise.all(need.map(imp));

const args = process.argv.slice(2);
const evAt = args.indexOf('--event');
const want = evAt >= 0 ? String(args[evAt + 1] || '') : '';
const pos = args.filter((a, i) => evAt < 0 || (i !== evAt && i !== evAt + 1));
const file = pos[0];
const outDir = pos[1] || '/mnt/project-files/recaps';
if (!file) { console.error('usage: node dev/recap-from-snapshot.mjs <backup.json> [out-dir] [--event "<name or key>"]'); process.exit(1); }

let storage, exportedAt = '';
try {
  const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  storage = payload && payload.storage ? payload.storage : payload;
  exportedAt = String(payload?.exportedAt || '');
} catch (e) { console.error(`✗ Could not read ${file}: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); }
// A backup may hold a key as a JSON string.
const get = (k) => { const v = storage[k]; if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } };

const upcoming = get('upcoming_ufc_card'), last = get('last_completed_ufc_card');
let card = null;
if (want) {
  const wantKey = /\|/.test(want) ? want.toLowerCase() : cardWeekKey(want);
  for (const c of [last, upcoming]) {
    if (!c?.event || !c.date) continue;
    const event = cardEventName(c.event, c.fighters);
    if (cardWeekKey(event) !== wantKey) continue;
    card = { event, key: wantKey, ts: cardDateMs(c.date), roster: (c.fighters || []).flatMap(f => [f.f1, f.f2]).filter(Boolean) };
    break;
  }
  if (!card) { console.error(`✗ ${want} is not the snapshot's last or upcoming card, so its roster is not on hand.`); process.exit(1); }
} else {
  card = pickCardWeekCards(upcoming, last).finished;
  if (!card) { console.error('✗ No card finished in the last 14 days on this snapshot (pass --event to name one).'); process.exit(1); }
}
if (!Number.isFinite(card.ts)) { console.error(`✗ ${card.event} has no readable date.`); process.exit(1); }

const date = new Date(card.ts).toISOString().slice(0, 10);
const day = new Map([[card.key, localDay(card.ts)]]);
const recap = buildRecap({
  card: { event: card.event, key: card.key, date, ts: card.ts, roster: card.roster },
  archive: get('prop_archive_v1'), keyOf: cardWeekKey,
  boardSnaps: preCardSnaps(get('best_picks_snapshots_v1'), cardWeekKey, day),
  leanSnaps: preCardSnaps(get('ai_lean_snapshots_v1'), cardWeekKey, day),
  scout: get('scout_leans_v1'), bd: get('breakdown_leans_v1'), shadow: get('shadow_calls_v1'), ready: get('challenger_ready_v1'), rules: get('rule_board_v1'),
  placed: get('best_picks_placed_v1'), slips: get('parlay_placed_v1'), titles: get('card_title_history_v1'), bouts: get('official_bout_history_v1'),
});
if (!recap) {
  console.error(`✗ ${card.event} (${date}): no result has settled on the snapshot yet. Settling runs on the laptop (⋯ More > 🗓 Card week), so nothing can be graded until it does.`);
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });
const base = path.join(outDir, `${date}-${recapFileBase(card.key)}`);
// The builder's header says the laptop wrote it; say where this copy came from.
fs.writeFileSync(`${base}.md`, recapMarkdown(recap).replace(/^Written by the laptop \S+\.(?= )/m,
  `Written in the cloud ${recap.generatedAt} from the phone-site snapshot ${path.basename(file)}${exportedAt ? ` (synced ${exportedAt})` : ''}.`));
fs.writeFileSync(`${base}.json`, JSON.stringify(recap, null, 1));
const rec = (t) => `${t.hit}/${t.hit + t.miss}`;
console.log(`✓ ${base}.md (+ .json)`);
console.log(`  ${card.event} (${date}): ${recap.settled < recap.fighters ? `${recap.settled} of ${recap.fighters} fighters settled (PARTIAL: the rest have no result on the snapshot yet)` : `all ${recap.fighters} fighters settled`}`);
console.log(`  board ${rec(recap.board)} · model ${rec(recap.model)} · scout ${rec(recap.scout)} · breakdowns ${rec(recap.bd)} · his legs ${rec(recap.bets)}`);
