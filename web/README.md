# Phone site (GLOW-UP 532)

The analyzer as a website for iPhone Safari (and the home screen), backed by a
copy of the extension's storage that the laptop syncs up.

- **Laptop**: `src/services/cloud-sync.ts` (in the background worker) gzips
  `chrome.storage.local`, minus API keys/tokens, and uploads it to the Worker a
  few minutes after storage changes, at most every 15 minutes. It does nothing
  until `cloud-sync.local.json` exists in the extension folder.
- **Cloudflare Worker** (`worker.js`): serves the site from `public/` and keeps
  the latest snapshot in KV. Every `/api` call needs the phone key.
- **Phone** (`phone-shim.js`, `phone.css`): asks for the key once, downloads the
  snapshot (cached on the phone until a newer one lands) and runs the real
  analyzer page on it. Fetching lines, settling and backups stay on the laptop;
  changes made on the phone are not saved.

## Setup (once, on the laptop)

    npm run phone:setup

Signs in to Cloudflare (free account), creates the storage, uploads the site,
and prints the phone address and key. Then reload the extension.

## After analyzer updates

    npm run phone:deploy

## Phone alerts (GLOW-UP 612)

The phone can get notifications while the analyzer is closed: Line Watch alerts
on bets you hold, fights whose lines all got pulled, and slips that cash or bust
on fight night. Turn them on from **Data › Tools › 🔔 Phone alerts** (on iPhone,
from the Home Screen app).

GLOW-UP 614 adds fight night as it happens, on each 2-minute live tick: the
fight up next when you hold a leg on it, a leg the official round count already
decided (In / Gone), each fight's results, and a slip down to one leg. The
sheet's **Fight night live** switch turns those off (it syncs to the laptop as
`phone_alert_prefs_v1`, one of the outbox's setting keys); cashed and busted
slips keep coming either way.

- **Laptop** (`src/services/phone-alerts.ts`, called from the background after
  each Line Watch pass and each live settle) decides what's worth a buzz and
  posts it to `/api/push/send`.
- **Worker** (`push.js`) sends it with Web Push: VAPID-signed, payload
  encrypted per RFC 8291. Its key pair is made on first use and kept in KV, so
  there's nothing to set up. Phones that sign up are kept in KV (`push_subs`).
- **Phone** (`sw.js`) shows the notification; a tap opens `/#line-watch` or
  `/#fight-night`.

## Breakdowns (GLOW-UP 615)

YouTube breakdown links for the card live in `breakdown_links_v1`
(`{ [cardKey]: { [videoId]: link } }`). It's one of the outbox's item-merged keys,
like the bet ledgers, so a link added on the phone joins the laptop's list
without replacing it. The laptop reads each video's captions, saves the
transcript under `breakdowns/transcripts/`, and imports `breakdowns/notes.json`
(written by Claude, see `.claude/skills/ufc-breakdowns`) into
`breakdown_notes_v1`, which reaches the phone with the snapshot.
