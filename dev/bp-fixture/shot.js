// usage (with `node dev/preview-server.js` running on :8123):
//   node dev/bp-fixture/shot.js <out.png> [extraCssFile] [width=1707]
//   PROBE='<js expression>' node dev/bp-fixture/shot.js ...   also prints its value
// Loads the real analyzer.html through the preview server, opens Best Picks,
// swaps #cardContainer for the fixture (COMPACT on), optionally injects a CSS
// file (preview a level before writing it into analyzer.html), screenshots the
// board and prints the alignment guard: both column header heights, both first
// row tops, row height range, and how many rail chips sit wholly past the edge.
// Playwright is global in the cloud container; NODE_PATH or the fallback finds it.
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const fs = require('fs');
// FIXTURE=parlay VIEW=parlaylab renders dev/bp-fixture/parlay.js on Parlay Lab.
const html = require(process.env.FIXTURE ? `./${process.env.FIXTURE}.js` : './fixture.js');
const VIEW = process.env.VIEW || 'bestpicks';
const [out, cssFile, w] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: Number(w) || 1707, height: Number(process.env.H) || 1100 }, deviceScaleFactor: Number(process.env.DPR) || 1 });
  p.on('pageerror', () => {});
  await p.goto('http://localhost:8123/analyzer.html', { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  await p.evaluate((v) => (document.querySelector(`.tab-btn[data-view="${v}"]`) || {}).click?.(), VIEW);
  await p.waitForTimeout(800);
  const css = cssFile ? fs.readFileSync(cssFile, 'utf8') : '';
  await p.evaluate(({ html, css, VIEW }) => {
    if (VIEW === 'bestpicks') document.body.classList.add('bp-compact');
    // A fixture may export { target, cls, html } to fill another element
    // (slate.js fills #qaPanel); a plain string fills #cardContainer.
    const specs = typeof html === 'string' ? [{ target: '#cardContainer', html }] : [].concat(html);
    for (const spec of specs) {
    const c = document.querySelector(spec.target);
    if (spec.cls) c.className = spec.cls;
    // h2h.js: the fixture lives inside a hidden modal; `unhide` opens it.
    if (spec.unhide) document.querySelector(spec.unhide).classList.remove('is-hidden');
    if (spec.sub) document.querySelector(spec.sub[0]).textContent = spec.sub[1];
    c.style.display = '';
    c.innerHTML = spec.html;
    // The app re-renders #cardContainer on its own timers (484's pre-line card,
    // data refreshes) and would wipe the fixture. Freeze it: later innerHTML
    // writes and child swaps on this element become no-ops for this page.
    Object.defineProperty(c, 'innerHTML', { configurable: true, get() { return Element.prototype.__lookupGetter__('innerHTML').call(this); }, set() {} });
    for (const m of ['replaceChildren', 'appendChild', 'insertAdjacentHTML', 'append', 'prepend']) c[m] = () => {};
    }
    // No lines loaded → the app hides #cardContainer and shows #emptyState.
    const pin = document.createElement('style');
    pin.textContent = '#cardContainer{display:block!important}#emptyState{display:none!important}';
    document.head.appendChild(pin);
    if (css) { const s = document.createElement('style'); s.id = 'g460'; s.textContent = css; document.head.appendChild(s); }
    document.querySelectorAll('.best-pick-row').forEach(r => r.getAnimations({ subtree: true }).forEach(a => { try { a.finish(); } catch {} }));
  }, { html, css, VIEW });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('*').forEach(e => e.getAnimations && e.getAnimations().forEach(a => { try { a.finish(); } catch {} })));
  const m = VIEW !== 'bestpicks' ? null : await p.evaluate(() => {
    const secs = [...document.querySelectorAll('.best-picks-grid > .best-picks-section')];
    const hdr = secs.map(s => Math.round(s.querySelector('.best-picks-header').getBoundingClientRect().height));
    const firstRowTop = secs.map(s => Math.round(s.querySelector('.best-pick-row').getBoundingClientRect().top));
    const rows = [...document.querySelectorAll('.best-picks-grid .best-pick-row')];
    const rowH = rows.map(r => Math.round(r.getBoundingClientRect().height));
    const metaLines = rows.map(r => { const m = r.querySelector('.best-pick-meta'); const ch = [...m.children]; const tops = new Set(ch.map(c => Math.round(c.getBoundingClientRect().top))); return tops.size; });
    const hidden = rows.map(r => { const m = r.querySelector('.best-pick-meta'); const mr = m.getBoundingClientRect().right; return [...m.children].filter(c => c.getBoundingClientRect().left >= mr - 2).length; });
    return { hdr, firstRowTop, rowH: [Math.min(...rowH), Math.max(...rowH)], metaLineMax: Math.max(...metaLines), hiddenChips: hidden.reduce((a, b) => a + b, 0) };
  });
  if (m) console.log(JSON.stringify(m));
  if (process.env.PROBE) console.log(await p.evaluate(process.env.PROBE));
  // An array fixture (movers.js) writes one shot per target: out-0.png, out-1.png.
  const targets = typeof html === 'string' ? ['#cardContainer'] : [].concat(html).map(s => s.shoot || s.target);
  if (out !== '/dev/null') for (const [i, t] of targets.entries()) await (await p.$(t)).screenshot({ path: targets.length > 1 ? out.replace(/\.png$/, `-${i}.png`) : out });
  await b.close();
})();
