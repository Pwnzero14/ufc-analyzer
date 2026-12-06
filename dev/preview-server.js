// ── Analyzer preview server (dev-only) ──────────────────────────────────────
// Serves the project root over http://localhost:8123 so the analyzer UI can be
// inspected outside Chrome's extension sandbox. Two special behaviors:
//   1. /analyzer.html gets dev/chrome-shim.js injected at the top of <head>
//      (the shipped file on disk is never modified).
//   2. /dev/storage-backup.json streams the NEWEST ufc-storage-backup-*.json
//      from ~/Downloads, so the preview always renders current real data —
//      taking a fresh 💾 Backup in the extension upgrades the preview too.
// Read-only with respect to the real extension: nothing here can write to
// chrome.storage or the repo.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');

let phoneGz = null; // the gzipped backup /api/part serves, rebuilt when the backup changes

const ROOT = path.resolve(__dirname, '..');
const PORT = 8123;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// `--backup <file>` pins one backup (a name in ~/Downloads, or a full path).
// Needed when the newest backup was taken after the card flipped and holds no
// lines, which leaves the board's lean panels with nothing to render.
const backupArg = (() => {
  const i = process.argv.indexOf('--backup');
  return i > 0 ? process.argv[i + 1] : null;
})();

function newestBackupPath() {
  const dl = path.join(os.homedir(), 'Downloads');
  if (backupArg) return path.isAbsolute(backupArg) ? backupArg : path.join(dl, backupArg);
  try {
    const files = fs.readdirSync(dl).filter((f) => /^ufc-storage-backup-.*\.json$/i.test(f));
    if (!files.length) return null;
    files.sort(); // ISO timestamps in the filename sort lexicographically
    return path.join(dl, files[files.length - 1]);
  } catch {
    return null;
  }
}

// `?panel=<name>` adds dev/<name>-panel.js to the page (a GLOW-UP's preview
// switches), so a pass can be judged in a normal browser tab before it ships.
const panelTag = (req) => {
  const m = /[?&]panel=([\w-]+)/.exec(req.url || '');
  return m && fs.existsSync(path.join(__dirname, `${m[1]}-panel.js`)) ? `<script src="/dev/${m[1]}-panel.js" defer></script>` : '';
};

http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);

  // Out-of-band view control: dev/preview-view.txt holds "viewName" or
  // "viewName|scrollY" (e.g. "bestpicks|900"). The shim polls this and clicks
  // the matching tab + scrolls from INSIDE the page — works even when the
  // main thread is too busy for external (CDP) clicks to land.
  if (url === '/dev/preview-view') {
    try {
      const v = fs.readFileSync(path.join(__dirname, 'preview-view.txt'), 'utf8').trim();
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(v);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('');
    }
    return;
  }

  if (url === '/dev/storage-backup.json') {
    const p = newestBackupPath();
    if (!p) { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{}'); return; }
    // Optional dev/preview-overlay.json shallow-merges over the backup's
    // top-level storage keys. Lets a UI change that depends on a key the newest
    // backup happens to lack (line_history_v1, say) be inspected without
    // doctoring the user's real backup files, which are irreplaceable.
    const overlayPath = path.join(__dirname, 'preview-overlay.json');
    if (fs.existsSync(overlayPath)) {
      try {
        const base = JSON.parse(fs.readFileSync(p, 'utf8'));
        const overlay = JSON.parse(fs.readFileSync(overlayPath, 'utf8'));
        // Backups wrap the flat key→value map in a `storage` envelope.
        if (base && base.storage) base.storage = Object.assign({}, base.storage, overlay);
        else Object.assign(base, overlay);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(base));
        return;
      } catch (e) {
        console.warn('[preview] overlay merge failed, serving backup as-is:', e.message);
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    fs.createReadStream(p).pipe(res);
    return;
  }

  // `/phone` is the phone site as web/build.mjs builds it, run on the same
  // backup: the real web/phone-shim.js downloads it through stand-ins for the
  // Worker's /api routes, so phone.css and the shim's folds can be checked at
  // phone width without deploying. The key prompt is skipped with a dev key.
  if (url === '/phone' || url === '/phone/') {
    const head = [
      '<script>try { localStorage.getItem(\'ufc_phone_sync_key\') || localStorage.setItem(\'ufc_phone_sync_key\', \'dev\'); } catch {}</script>',
      // Same rAF-through-a-timer fallback chrome-shim.js gives `/`: a hidden or
      // occluded Browser pane never fires rAF, so the board's render latch sticks
      // and /phone shows no fighters until the pane is brought forward.
      '<script>window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16); window.cancelAnimationFrame = (id) => clearTimeout(id);</script>',
      '<script src="/phone-shim.js"></script>',
    ].join('\n');
    // 1093: the same laptop-only rule trim web/build.mjs gives the phone site.
    let html = require('../web/phone-css.cjs').trimHtml(fs.readFileSync(path.join(ROOT, 'analyzer.html'), 'utf8'));
    html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');
    html = html.replace('<head>', `<head>\n${head}`);
    html = html.replace(/<\/body>/i, `<link rel="stylesheet" href="/phone.css">\n${panelTag(req)}\n</body>`);
    html = html.replace(/(src|href)="(?!\/|https?:|data:|#)/g, '$1="/');
    res.writeHead(200, { 'Content-Type': MIME['.html'] });
    res.end(html);
    return;
  }
  if (url === '/phone-shim.js' || url === '/phone.css' || url === '/manifest.webmanifest' || url === '/sw.js') {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(url)] || 'application/json' });
    fs.createReadStream(path.join(ROOT, 'web', url)).pipe(res);
    return;
  }
  if (url === '/api/manifest' || url === '/api/part') {
    const p = newestBackupPath();
    if (!p) { res.writeHead(404); res.end('{}'); return; }
    if (url === '/api/manifest') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: path.basename(p), parts: 1, exportedAt: fs.statSync(p).mtime.toISOString() }));
      return;
    }
    if (!phoneGz || phoneGz.path !== p) phoneGz = { path: p, buf: zlib.gzipSync(fs.readFileSync(p)) };
    res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
    res.end(phoneGz.buf);
    return;
  }
  // 612: stand-ins for the Worker's push routes. Nothing is sent; /send logs what would go out.
  if (url.startsWith('/api/push/')) {
    const reply = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (url === '/api/push/key') { reply({ key: 'BDd3_hVL9fZi9Ybo2UUzA284WG5FZR30_95YeZJsiApwXKpNcF1rRPF3foIiBHXRdJI2Qhumhf6_LFTeZaNndIo' }); return; }
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (url === '/api/push/send') console.log('[preview] push would send:', body.slice(0, 400));
      reply(url === '/api/push/send' ? { ok: true, sent: 1, subs: 1 } : { ok: true, on: true, count: 1 });
    });
    return;
  }
  // 1114: /api/active is the open phone's "I'm here" ping (the laptop then sends changes faster).
  if (url === '/api/live' || url === '/api/outbox' || url === '/api/active') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(url === '/api/outbox' && req.method === 'GET' ? '[]' : '{}');
    return;
  }

  const rel = url === '/' ? '/analyzer.html' : url;
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }

  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found: ' + rel); return; }
    const ext = path.extname(file).toLowerCase();
    if (rel === '/analyzer.html') {
      const html = buf.toString('utf8').replace(/<head([^>]*)>/i, '<head$1>\n<script src="/dev/chrome-shim.js"></script>').replace(/<\/body>/i, `${panelTag(req)}\n</body>`);
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(html);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(buf);
  });
}).listen(PORT, () => {
  const bk = newestBackupPath();
  console.log(`analyzer preview on http://localhost:${PORT}/  (backup: ${bk ? path.basename(bk) : 'NONE FOUND'})`);
});
