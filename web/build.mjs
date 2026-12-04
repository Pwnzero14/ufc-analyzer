// Builds web/public, the phone site Cloudflare serves (GLOW-UP 532).
// Copies analyzer.html with the phone shim + phone CSS injected, the compiled
// dist/**/*.js the page imports, and the icons. Run `npm run build` first so
// dist is current; `npm run phone:deploy` does both and uploads.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import phoneCss from './phone-css.cjs';

const WEB = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(WEB, '..');
const OUT = path.join(WEB, 'public');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const copyDir = (from, to) => {
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, e.name);
    const dst = path.join(to, e.name);
    if (e.isDirectory()) { fs.mkdirSync(dst, { recursive: true }); copyDir(src, dst); }
    else if (e.name.endsWith('.js')) fs.copyFileSync(src, dst);
  }
};
fs.mkdirSync(path.join(OUT, 'dist'));
copyDir(path.join(ROOT, 'dist'), path.join(OUT, 'dist'));
fs.cpSync(path.join(ROOT, 'book-marks'), path.join(OUT, 'book-marks'), { recursive: true });
for (const f of ['icon16.png', 'icon48.png', 'icon128.png']) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
// 612: sw.js shows the phone's alerts; it has to sit at the site's root to cover every page.
for (const f of ['phone-shim.js', 'phone.css', 'manifest.webmanifest', 'sw.js']) fs.copyFileSync(path.join(WEB, f), path.join(OUT, f));

// 1093: drop the laptop-only rules (html:not(.is-phone-web) …) from the page's
// stylesheet. They never match on the phone, but they made the phone restyle the
// whole page on every added element and inline style change (web/phone-css.cjs).
const cssStats = { removedSelectors: 0, removedRules: 0 };
let html = phoneCss.trimHtml(fs.readFileSync(path.join(ROOT, 'analyzer.html'), 'utf8'), cssStats);
const head = [
  '<script src="phone-shim.js"></script>',
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="apple-touch-icon" href="icon128.png">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="UFC Analyzer">',
  '<meta name="theme-color" content="#070a14">',
].join('\n');
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">');
html = html.replace('<head>', `<head>\n${head}`);
// Last in the document so its rules win ties with the page's own sheets.
html = html.replace(/<\/body>/i, '<link rel="stylesheet" href="phone.css">\n</body>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`phone site built in ${path.relative(ROOT, OUT)} (${cssStats.removedSelectors} laptop-only selectors left out)`);
