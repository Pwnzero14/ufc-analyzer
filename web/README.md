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
