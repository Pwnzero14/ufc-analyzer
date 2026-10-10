// ── Phone site chrome.* shim (GLOW-UP 532) ──────────────────────────────────
// web/build.mjs injects this at the top of analyzer.html for the phone site.
// The real extension never loads it. It stands in for chrome.storage.local
// with the snapshot the laptop extension last synced to the Worker, so the
// page renders the same board, leans, ledgers and archive as the laptop.
// Writes stay in this tab (the laptop's storage is the source of truth), and
// runtime messages to the background (line fetches, settles) are no-ops:
// those need the laptop's logged-in book sessions.
(() => {
  // GLOW-UP 539: five tabs (Fight Board · Leans · Best Picks · Parlay Lab · Data)
  // with a Data screen that pushes Archive and Calibration. false brings back the
  // six tabs (Overs and Unders apart) and the Data sheet over the bar.
  const FIVE_TABS = true;
  const KEY_LS = 'ufc_phone_sync_key';
  const DB = 'ufc-phone';
  const store = Object.create(null);
  let manifest = null;
  let readyResolve;
  const ready = new Promise((r) => { readyResolve = r; });
  document.documentElement.classList.add('is-phone-web');
  if (FIVE_TABS) document.documentElement.classList.add('pf-tabs5');

  // ── tiny IndexedDB cache: one record holding the last snapshot ──
  const idb = (mode, fn) => new Promise((res, rej) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('snap');
    open.onerror = () => rej(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('snap', mode);
      const req = fn(tx.objectStore('snap'));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    };
  });
  const cacheGet = () => idb('readonly', (s) => s.get('last')).catch(() => null);
  const cachePut = (v) => idb('readwrite', (s) => s.put(v, 'last')).catch(() => null);

  const api = async (path, as) => {
    const r = await fetch(path, { headers: { 'X-Sync-Key': localStorage.getItem(KEY_LS) || '' }, cache: 'no-store' });
    if (r.status === 401) { const e = new Error('wrong key'); e.code = 401; throw e; }
    if (!r.ok) throw new Error(`${path}: http ${r.status}`);
    return as === 'buf' ? r.arrayBuffer() : r.json();
  };

  async function download(m) {
    const bufs = [];
    for (let i = 0; i < m.parts; i++) bufs.push(await api(`/api/part?id=${m.id}&i=${i}`, 'buf'));
    const stream = new Blob(bufs).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }

  function fill(payload) {
    const data = (payload && payload.storage) || {};
    for (const [k, v] of Object.entries(data)) {
      // A snapshot can be hours old; without this the page drops every cached
      // UFCStats entry as stale and tries live fetches the phone can't make.
      if (/^ufcstats_v\d+_/.test(k) && v && typeof v === 'object' && typeof v.fetchedAt === 'number') v.fetchedAt = Date.now();
      store[k] = v;
    }
  }

  async function load() {
    const cached = await cacheGet();
    let m = null;
    try { m = await api('/api/manifest'); } catch (e) {
      if (e.code === 401) throw e;
      if (cached) { manifest = cached.manifest; fill(cached.payload); pill(`Offline · showing ${ago(manifest.exportedAt)}`); return; }
      throw e;
    }
    manifest = m;
    if (cached && cached.manifest && cached.manifest.id === m.id) { fill(cached.payload); return; }
    pill('Downloading your data…');
    const payload = await download(m);
    fill(payload);
    void cachePut({ manifest: m, payload });
  }

  // ── sign-in gate and sync pill ──
  const ago = (iso) => {
    const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (!Number.isFinite(min)) return 'unknown';
    if (min < 1) return 'synced just now';
    if (min < 60) return `synced ${min}m ago`;
    if (min < 48 * 60) return `synced ${Math.round(min / 60)}h ago`;
    return `synced ${Math.round(min / 1440)}d ago`;
  };
  // GLOW-UP 539: the pill is the Large Title's subtitle ("Synced 4d ago"); gold
  // (is-cta) only when it asks for a tap.
  const synced = () => ago(manifest.exportedAt).replace(/^s/, 'S');
  let pillEl = null;
  function pill(text, onTap, cta) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', () => pill(text, onTap, cta), { once: true }); return; }
    if (!pillEl) {
      pillEl = document.createElement('button');
      pillEl.id = 'phoneSyncPill';
      pillEl.type = 'button';
      // In the header, where the laptop shows its extension status.
      (document.querySelector('.header-right') || document.body).appendChild(pillEl);
    }
    if (pillEl.textContent !== text) pillEl.textContent = text;
    pillEl.classList.toggle('is-action', !!onTap);
    pillEl.classList.toggle('is-cta', !!cta);
    pillEl.onclick = onTap || null;
  }

  function askKey(message) {
    return new Promise((resolve) => {
      const show = () => {
        const wrap = document.createElement('div');
        wrap.id = 'phoneGate';
        wrap.innerHTML = `<form><div class="pg-title">UFC Analyzer</div>
          <div class="pg-sub">${message}</div>
          <input type="password" autocomplete="current-password" placeholder="Phone key" required>
          <button type="submit">Open</button></form>`;
        document.body.appendChild(wrap);
        const input = wrap.querySelector('input');
        input.focus();
        wrap.querySelector('form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          localStorage.setItem(KEY_LS, input.value.trim());
          wrap.remove();
          resolve();
        });
      };
      if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, { once: true });
    });
  }

  (async () => {
    let msg = 'Enter the phone key from your laptop setup.';
    for (;;) {
      if (!localStorage.getItem(KEY_LS)) await askKey(msg);
      try { await load(); break; } catch (e) {
        if (e.code === 401) { localStorage.removeItem(KEY_LS); msg = 'That key didn’t match. Try again.'; continue; }
        if (e.message && /404/.test(e.message)) { pill('Nothing synced yet · open the analyzer on your laptop'); break; }
        pill('Couldn’t load data · Tap to retry', () => location.reload(), true);
        console.warn('[phone] load failed', e);
        break;
      }
    }
    if (manifest) pill(synced(), checkForNew);
    readyResolve();
  })();

  async function checkForNew() {
    try {
      const m = await api('/api/manifest');
      if (manifest && m.id !== manifest.id) pill('New data synced · Tap to load', () => location.reload(), true);
      else if (manifest) pill(synced(), checkForNew);
    } catch { /* offline: keep what is shown */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkForNew(); });

  // ── iPhone tab bar (GLOW-UP 533; 539: iOS tab bar) ──
  // Mirrors the page's own view tabs: each button clicks the real .tab-btn, and
  // a MutationObserver copies their counts and active state back, so the board
  // logic is untouched. One filled glyph per tab (colour shows the selection);
  // Leans keeps its green up / red down arrows in both states.
  const svg = (body, attrs = '') => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false"${attrs}>${body}</svg>`;
  const TAB_ICONS = {
    board: svg('<g fill="currentColor"><circle cx="9" cy="7.8" r="3.8"/><path d="M2 20.3c0-3.9 3.1-6.6 7-6.6s7 2.7 7 6.6c0 .5-.4.9-.9.9H2.9a.9.9 0 0 1-.9-.9z"/><circle cx="16.8" cy="8.6" r="3"/><path d="M17.6 13.8c2.6.3 4.4 2.4 4.4 5.4 0 .5-.4.9-.9.9h-3.3c.1-2.5-.8-4.7-2.4-6 .7-.2 1.4-.3 2.2-.3z"/></g>'),
    leans: svg('<g fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 19.5V4.5M3.8 8.7 8 4.5l4.2 4.2" stroke="#20df8f"/><path d="M16 4.5v15M11.8 15.3l4.2 4.2 4.2-4.2" stroke="#ff5b78"/></g>'),
    picks: svg('<path d="M13.6 2.2 4.6 13.4c-.4.5 0 1.1.6 1.1h5.6l-1.4 7.3c-.1.6.6.9 1 .4l9-11.2c.4-.5 0-1.1-.6-1.1h-5.6l1.4-7.3c.1-.6-.6-.9-1-.4z" fill="currentColor"/>'),
    parlay: svg('<path d="M10 13.5a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.6 1.6M14 10.5a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.6-1.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    data: svg('<g fill="currentColor"><rect x="3.5" y="12" width="4.6" height="8.5" rx="1.3"/><rect x="9.7" y="4" width="4.6" height="16.5" rx="1.3"/><rect x="15.9" y="8.5" width="4.6" height="12" rx="1.3"/></g>'),
    over: svg('<circle cx="12" cy="12" r="9.75" fill="#20df8f"/><path d="M12 16.5v-9M8 11.5l4-4 4 4" fill="none" stroke="#070a14" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
    under: svg('<circle cx="12" cy="12" r="9.75" fill="#ff5b78"/><path d="M12 7.5v9M8 12.5l4 4 4-4" fill="none" stroke="#070a14" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  };
  const TABS = FIVE_TABS ? [
    { view: 'all', label: 'Fight Board', count: 'tabCountAll', icon: TAB_ICONS.board },
    { view: 'leans', views: ['over', 'under'], label: 'Leans', counts: ['tabCountOver', 'tabCountUnder'], icon: TAB_ICONS.leans },
    { view: 'bestpicks', label: 'Best Picks', count: 'tabCountBestPicks', icon: TAB_ICONS.picks },
    { view: 'parlaylab', label: 'Parlay Lab', icon: TAB_ICONS.parlay },
    { view: 'data', label: 'Data', icon: TAB_ICONS.data },
  ] : [
    { view: 'all', label: 'Fight Board', count: 'tabCountAll', icon: TAB_ICONS.board },
    { view: 'over', label: 'Overs', count: 'tabCountOver', icon: TAB_ICONS.over },
    { view: 'under', label: 'Unders', count: 'tabCountUnder', icon: TAB_ICONS.under },
    { view: 'bestpicks', label: 'Best Picks', count: 'tabCountBestPicks', icon: TAB_ICONS.picks },
    { view: 'parlaylab', label: 'Parlay Lab', icon: TAB_ICONS.parlay },
    { view: 'data', label: 'Data', icon: TAB_ICONS.data },
  ];

  // Text writers used by every pass: only the text node's data changes, and only
  // when it differs (a characterData change the body observer doesn't watch), so
  // re-running them from the observer can never loop.
  function setText(el, want) {
    if (!el) return;
    const n = el.firstChild;
    if (n && n.nodeType === 3) { if (n.data !== want) n.data = want; } else if (!el.textContent.trim()) el.prepend(document.createTextNode(want));
  }
  // a button's bare label next to its icon span ("<span>📊</span> Report")
  function setBareText(el, want) {
    if (!el) return;
    const n = [...el.childNodes].find((c) => c.nodeType === 3 && c.data.trim());
    if (n) { if (n.data !== want) n.data = want; } else el.append(document.createTextNode(want));
  }
  const setAttr = (el, k, v) => { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); };
  const toggleClass = (el, c, on) => { if (el && el.classList.contains(c) !== on) el.classList.toggle(c, on); };

  // The page closes its ⋯ menu and popovers on any tap outside them; taps the
  // phone handles itself (and stops) close them here instead.
  const POPOVERS = [['headerOverflowPanel', 'headerOverflowBtn'], ['densityPopover', 'densityTrigger'], ['sortTrendPopover', 'sortTrendTrigger']];
  function closePopovers(except) {
    for (const [p, t] of POPOVERS) {
      if (p === except) continue;
      const panel = document.getElementById(p);
      if (!panel || panel.hidden) continue;
      panel.hidden = true;
      document.getElementById(t)?.setAttribute('aria-expanded', 'false');
    }
  }
  const onData = () => /^(archive|calibration)$/.test(document.documentElement.dataset.phoneView || '');
  const activeView = () => document.querySelector('.view-tabs .tab-btn.active[data-view]')?.dataset.view || 'all';
  const realTab = (v) => document.querySelector(`.view-tabs .tab-btn[data-view="${v}"]`);
  const dataRootOn = () => document.documentElement.classList.contains('pf-data-root');

  // Leans: the Over | Under segmented control remembers its side.
  const LEANS_LS = 'phone_leans_seg_v1';
  const leanSide = () => { try { return localStorage.getItem(LEANS_LS) === 'under' ? 'under' : 'over'; } catch { return 'over'; } };
  const saveLeanSide = (v) => { try { localStorage.setItem(LEANS_LS, v); } catch { /* private mode */ } };

  // Data rows (the Data screen, or the fallback Data sheet): solid icon tiles.
  const tileSvg = (body) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="#070a14" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const DATA_ICONS = {
    calibration: tileSvg('<path d="M4.5 16.5a8 8 0 1 1 15 0M12 13l3.5-4"/>'),
    archive: tileSvg('<rect x="3" y="4.5" width="18" height="4.5" rx="1"/><path d="M4.5 9v9.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V9M10 12.5h4"/>'),
    report: tileSvg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6"/>'),
    shop: tileSvg('<path d="M3 4h2.2l2.3 10.6a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.1"/><circle cx="10" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'),
  };
  const dataRow = (attr, ic, label) => `<button type="button" ${attr}><i class="pds-ic" data-ic="${ic}">${DATA_ICONS[ic]}</i><span>${label}</span></button>`;
  const DATA_GROUPS = '<div class="pds-label">Screens</div><div class="pds-group">'
    + dataRow('data-view="calibration"', 'calibration', 'Calibration') + dataRow('data-view="archive"', 'archive', 'Archive')
    + '</div><div class="pds-label">Tools</div><div class="pds-group">'
    + dataRow('data-tool="reportCardBtn"', 'report', 'Report Card') + dataRow('data-tool="lineShopBtn"', 'shop', 'Line Shop')
    + '</div>';

  let tabSync = () => {};
  let rootSaved = null;
  function showDataRoot() {
    const screen = document.getElementById('phoneDataScreen');
    if (!screen || dataRootOn()) return;
    rootSaved = { view: activeView(), y: window.scrollY };
    closePopovers();
    document.documentElement.classList.add('pf-data-root');
    screen.hidden = false;
    screen.scrollTop = 0;
    tabSync();
  }
  // restore: back on the same screen as before the Data tab, at the same place
  function hideDataRoot(restore) {
    const screen = document.getElementById('phoneDataScreen');
    if (!screen || !dataRootOn()) return;
    document.documentElement.classList.remove('pf-data-root');
    screen.hidden = true;
    if (restore && rootSaved) window.scrollTo({ top: rootSaved.y });
    tabSync();
  }

  function buildTabBar() {
    if (document.getElementById('phoneTabBar')) return;
    const bar = document.createElement('nav');
    bar.id = 'phoneTabBar';
    bar.setAttribute('aria-label', 'Tabs');
    bar.innerHTML = TABS.map((t) => `<button type="button" data-view="${t.view}"><span class="ptb-icon">${t.icon}</span><span class="ptb-label">${t.label}</span>${t.count || t.counts ? '<i class="ptb-count"></i>' : ''}</button>`).join('');
    let sheet = null;
    if (FIVE_TABS) {
      // Data tab = a screen (iOS More-tab style); Archive and Calibration push from it.
      const screen = document.createElement('div');
      screen.id = 'phoneDataScreen';
      screen.hidden = true;
      screen.setAttribute('aria-label', 'Data');
      screen.innerHTML = `<h1 class="pds-title">Data</h1>${DATA_GROUPS}`;
      screen.addEventListener('click', (ev) => {
        const b = ev.target.closest('button'); if (!b) return;
        // push: the screen opens at its top (already underneath: no re-render)
        if (b.dataset.view === activeView()) { hideDataRoot(false); window.scrollTo({ top: 0 }); } else if (b.dataset.view) { hideDataRoot(false); go(b.dataset.view); }
        else if (b.dataset.tool) document.getElementById(b.dataset.tool)?.click();
      });
      document.body.appendChild(screen);
    } else {
      // D10/D11 fallback: the Data sheet over the bar (grabber, Done, the same rows).
      sheet = document.createElement('div');
      sheet.id = 'phoneDataSheet';
      sheet.hidden = true;
      sheet.innerHTML = '<div class="pds-card" role="dialog" aria-label="Data"><div class="pds-grab" aria-hidden="true"></div>'
        + '<div class="pds-head"><span class="pds-head-title">Data</span><button type="button" class="pds-done">Done</button></div>'
        + `${DATA_GROUPS}</div>`;
      document.body.appendChild(sheet);
      const card = sheet.querySelector('.pds-card');
      attachDragDismiss(card, [sheet.querySelector('.pds-grab'), sheet.querySelector('.pds-head')], () => closeSheet(true));
      sheet.addEventListener('click', (ev) => {
        if (ev.target === sheet || ev.target.closest('.pds-done')) { closeSheet(true); return; }
        const b = ev.target.closest('button'); if (!b) return;
        if (b.dataset.view) go(b.dataset.view);
        else if (b.dataset.tool) { closeSheet(); document.getElementById(b.dataset.tool)?.click(); }
      });
    }
    // Done, a backdrop tap or a drag slides the sheet down; a row action closes it at once
    // (hidden once the slide has run: transitionend, or a timer from the slide's first frame; 500ms at most)
    let sheetTimer = 0; let sheetEnd = null;
    function resetSheet() {
      const card = sheet.querySelector('.pds-card');
      clearTimeout(sheetTimer); sheetTimer = 0;
      if (sheetEnd) { card.removeEventListener('transitionend', sheetEnd); sheetEnd = null; }
      card.style.transition = ''; card.style.transform = ''; sheet.style.transition = ''; sheet.style.opacity = '';
    }
    function closeSheet(slide) {
      if (!sheet || sheet.hidden) return;
      const card = sheet.querySelector('.pds-card');
      const done = () => { resetSheet(); sheet.hidden = true; };
      if (!slide || reduceMotion()) { done(); return; }
      if (sheetEnd) return; // already sliding down
      sheetEnd = (ev) => { if (ev.target === card && ev.propertyName === 'transform') done(); };
      card.addEventListener('transitionend', sheetEnd);
      card.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1)';
      card.style.transform = 'translateY(100%)';
      sheet.style.transition = 'opacity .25s'; sheet.style.opacity = '0';
      requestAnimationFrame(() => { if (sheetEnd && !sheetTimer) sheetTimer = setTimeout(done, 360); });
      const capped = sheetEnd; setTimeout(() => { if (sheetEnd === capped) done(); }, 500);
    }
    document.body.appendChild(bar);
    const go = (v) => { realTab(v)?.click(); closeSheet(); window.scrollTo({ top: 0 }); sync(); };
    // a tab whose screen is already underneath the Data screen comes back where it was
    const tabTo = (v) => {
      if (dataRootOn()) {
        const same = v === activeView();
        hideDataRoot(same);
        if (same) return;
      }
      go(v);
    };
    bar.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      const v = b.dataset.view;
      if (v === 'data') {
        if (FIVE_TABS) showDataRoot();
        else if (sheet.hidden) { closePopovers(); resetSheet(); sheet.hidden = false; } else closeSheet(true);
        return;
      }
      tabTo(v === 'leans' ? leanSide() : v);
    });
    const num = (id) => { const n = (document.getElementById(id)?.textContent || '').trim(); return /^\d+$/.test(n) ? Number(n) : null; };
    const badge = (n) => (n ? String(n) : '');
    function sync() {
      const active = activeView();
      const html = document.documentElement;
      // GLOW-UP 535: phone.css scopes per-screen rules with html[data-phone-view]
      // (Best Picks, Archive and Calibration share panel classes).
      if (html.dataset.phoneView !== active) html.dataset.phoneView = active;
      const root = dataRootOn();
      for (const b of bar.querySelectorAll('button')) {
        const v = b.dataset.view;
        const t = TABS.find((x) => x.view === v);
        let on;
        if (root) on = v === 'data';
        else if (t.views) on = t.views.includes(active);
        else if (v === 'data') on = active === 'calibration' || active === 'archive';
        else on = v === active;
        toggleClass(b, 'on', on);
        setAttr(b, 'aria-current', on ? 'page' : 'false');
        const c = b.querySelector('.ptb-count');
        if (!c) continue;
        let n = null;
        if (t.counts) { const [o, u] = t.counts.map(num); n = o != null && u != null ? o + u : null; } else n = num(t.count);
        const want = badge(n);
        if (c.textContent !== want) c.textContent = want;
      }
      // Leans segmented control: both counts, the selected side
      const seg = document.getElementById('phoneLeanSeg');
      if (seg) {
        const side = active === 'over' || active === 'under' ? active : leanSide();
        for (const s of seg.querySelectorAll('button')) {
          const on = s.dataset.view === side;
          toggleClass(s, 'on', on);
          setAttr(s, 'aria-selected', String(on));
          const b = s.querySelector('b');
          const n = num(s.dataset.view === 'over' ? 'tabCountOver' : 'tabCountUnder');
          const want = n == null ? '' : String(n);
          if (b && b.textContent !== want) b.textContent = want;
        }
      }
    }
    tabSync = sync;
    if (FIVE_TABS) buildLeanSeg(go);
    const tabs = document.querySelector('.view-tabs');
    if (tabs) new MutationObserver(sync).observe(tabs, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    sync();
  }
  // GLOW-UP 539 (S16): Over | Under segmented control under the Leans title.
  function buildLeanSeg(go) {
    const header = document.querySelector('.header');
    if (!header || document.getElementById('phoneLeanSeg')) return;
    const seg = document.createElement('div');
    seg.id = 'phoneLeanSeg';
    seg.setAttribute('role', 'tablist');
    seg.setAttribute('aria-label', 'Leans');
    seg.innerHTML = '<button type="button" data-view="over" role="tab"><span>Over</span> <b></b></button><button type="button" data-view="under" role="tab"><span>Under</span> <b></b></button>';
    seg.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-view]'); if (!b) return;
      saveLeanSide(b.dataset.view);
      if (b.dataset.view !== activeView()) go(b.dataset.view); else tabSync();
    });
    header.appendChild(seg);
  }
  // Slate Check is a laptop-side readiness panel; on the phone it stays folded
  // until its SLATE chip is tapped.
  document.addEventListener('click', (ev) => {
    if (ev.target.closest && ev.target.closest('#qaMiniVerdict')) document.documentElement.classList.toggle('phone-qa-open');
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildTabBar, { once: true });
  else buildTabBar();

  // ── GLOW-UP 535 ──
  // The page's one-time "press ? for keyboard shortcuts" tip means nothing on a phone.
  try { localStorage.setItem('kbd_hint_v1', '1'); } catch { /* private mode */ }

  // Parlay Lab re-renders on every tap, which would snap its sideways filter row
  // back to the start; remember where it was and put it back.
  let plqLeft = 0;
  document.addEventListener('scroll', (ev) => {
    if (ev.target && ev.target.classList && ev.target.classList.contains('plq-controls')) plqLeft = ev.target.scrollLeft;
  }, true);

  // Parlay Lab's slip sits under the ranked legs; once legs are picked, a pill
  // above the tab bar jumps to it (hidden while the slip is on screen).
  function slipPill() {
    let pill = document.getElementById('phoneSlipPill');
    if (!pill) {
      pill = document.createElement('button');
      pill.id = 'phoneSlipPill'; pill.type = 'button'; pill.hidden = true;
      pill.addEventListener('click', () => {
        const b = document.querySelector('.parlay-builder');
        if (b) window.scrollTo({ top: b.getBoundingClientRect().top + window.scrollY - 12 });
      });
      document.body.appendChild(pill);
    }
    const onLab = document.documentElement.dataset.phoneView === 'parlaylab';
    const n = parseInt((document.querySelector('.parlay-selected-chip')?.textContent || '').trim(), 10) || 0;
    const b = document.querySelector('.parlay-builder');
    const r = b && b.getBoundingClientRect();
    const inView = r && r.top < window.innerHeight - 90 && r.bottom > 0;
    pill.hidden = !(onLab && n > 0 && b && !inView);
    // GLOW-UP 539: title case, no ›: phone.css draws the chevron
    const want = `${n} Leg${n === 1 ? '' : 's'} · View Slip`;
    if (!pill.hidden && pill.textContent !== want) pill.textContent = want;
  }
  let slipQueued = false;
  const queueSlip = () => { if (slipQueued) return; slipQueued = true; requestAnimationFrame(() => { slipQueued = false; slipPill(); }); };
  window.addEventListener('scroll', queueSlip, { passive: true });
  function watchLab() {
    const cc = document.getElementById('cardContainer');
    if (!cc) return;
    new MutationObserver(() => {
      queueSlip();
      const row = document.querySelector('.plq-controls');
      if (row && plqLeft && row.scrollLeft !== plqLeft) row.scrollLeft = plqLeft;
    }).observe(cc, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchLab, { once: true });
  else watchLab();

  // ── GLOW-UP 538: native iPhone pass ──
  // Disclosure rows: blocks that open and close with a tap on their title row.
  // Closed hides the body through phone.css (.pf-closed); nothing is removed,
  // and the phone remembers each row's state per kind of section (open
  // "UFCStats Career Data" once and it opens for every fighter after that).
  const FOLD_LS = 'phone_folds_v1';
  let folds = {};
  try { folds = JSON.parse(localStorage.getItem(FOLD_LS) || '{}') || {}; } catch { folds = {}; }
  const saveFolds = () => { try { localStorage.setItem(FOLD_LS, JSON.stringify(folds)); } catch { /* private mode */ } };
  // "FP History vs Line (Pick6 69.5)" → "fp history": the panel's kind, not its
  // fighter, line or chips. Only the title's leading text counts (trend and
  // style chips come after it), cut at "(", " vs " and "·".
  const panelKind = (h) => {
    let t = '';
    for (const n of h.childNodes) { if (n.nodeType !== 3) break; t += n.textContent; }
    if (!t.trim()) t = h.textContent || '';
    return t.toLowerCase().split(/\(| vs |·/)[0].replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).slice(0, 3).join(' ');
  };
  const FOLDS = [
    { sel: '#modelHealthWidget', key: () => 'health', closed: true },
    { sel: '#learningDiagnosticsWidget', head: ':scope > .ld-drilldown-banner', key: () => 'learning', closed: true },
    { sel: '.slate-cmd-header', head: ':scope > .sch-row:first-child', key: () => 'slate', closed: true },
    { sel: '.lean-cmd-header', head: ':scope > .lch-row', key: () => 'leanhead', closed: true },
    { sel: '.fighter-detail .detail-panel:not(.lean-panel)', head: ':scope > .detail-panel-title', key: (h) => 'dp:' + panelKind(h), closed: true },
    { sel: '.fighter-detail .pe-panel', head: ':scope > .pe-head', key: () => 'dp:engine', closed: true },
  ];
  function applyFolds() {
    for (const f of FOLDS) {
      for (const el of document.querySelectorAll(f.sel)) {
        if (el.dataset.pf) continue;
        const head = f.head ? el.querySelector(f.head) : el;
        if (!head) continue;
        const key = f.key(head);
        el.dataset.pf = key;
        el.classList.add('pf-fold');
        head.classList.add('pf-head');
        if (!head.querySelector(':scope > .pf-chev')) {
          const chev = document.createElement('span');
          chev.className = 'pf-chev';
          chev.setAttribute('aria-hidden', 'true');
          head.appendChild(chev);
        }
        const closed = key in folds ? !!folds[key] : f.closed;
        el.classList.toggle('pf-closed', closed);
        head.setAttribute('aria-expanded', String(!closed));
      }
    }
  }
  document.addEventListener('click', (ev) => {
    const head = ev.target.closest && ev.target.closest('.pf-head');
    if (!head) return;
    // controls inside a title row (slate filters, sort chips, links) keep their own job
    const ctl = ev.target.closest('button, a, input, select, summary, label, [data-lean-tier], [data-slate-filter]');
    if (ctl && ctl !== head && head.contains(ctl)) return;
    const el = head.closest('.pf-fold');
    if (!el) return;
    const closed = !el.classList.contains('pf-closed');
    el.classList.toggle('pf-closed', closed);
    head.setAttribute('aria-expanded', String(!closed));
    folds[el.dataset.pf] = closed;
    saveFolds();
    el.classList.add('pf-anim');
    setTimeout(() => el.classList.remove('pf-anim'), 320);
    // every card's copy of this panel follows, so the open/closed choice reads as one setting
    for (const twin of document.querySelectorAll(`.pf-fold[data-pf="${CSS.escape(el.dataset.pf)}"]`)) {
      if (twin === el) continue;
      twin.classList.toggle('pf-closed', closed);
      twin.querySelector('.pf-head')?.setAttribute('aria-expanded', String(!closed));
    }
  });

  // Line Movers has its own open/close (the page toggles the body itself), so
  // the phone drives that toggle rather than hiding the body behind its back.
  let moversDone = false;
  function foldMovers() {
    if (moversDone) return;
    const head = document.getElementById('movementSummaryHeader');
    const body = document.getElementById('movementSummaryBody');
    if (!head || !body || !body.childElementCount) return;
    moversDone = true;
    const wantClosed = 'movers' in folds ? !!folds.movers : true;
    if (wantClosed && body.style.display !== 'none') head.click();
    head.addEventListener('click', () => { folds.movers = body.style.display === 'none'; saveFolds(); });
  }

  // Archive and Calibration open as a list of section rows each time the site
  // loads; a tap on a row, a jump chip or ⊞ ALL opens sections, and they stay
  // open until the site is reloaded. The phone runs these toggles itself: the
  // page animates each section with two forced layouts of the whole archive,
  // so its ⊟ NONE held the screen for half a minute on a 22-section archive.
  const dataOpen = new Set();
  const DATA_SECS = '#cardContainer .best-picks-section[data-section-id]';
  function setSection(sec, open, anim) {
    sec.classList.toggle('collapsed', !open);
    const body = sec.querySelector(':scope > .section-body');
    if (body) body.style.maxHeight = '';
    if (anim && open) { sec.classList.add('pf-anim'); setTimeout(() => sec.classList.remove('pf-anim'), 320); }
  }
  function foldDataScreen() {
    if (!onData()) return;
    for (const sec of document.querySelectorAll(DATA_SECS)) {
      if (sec.dataset.pfData) continue;
      sec.dataset.pfData = '1';
      setSection(sec, dataOpen.has(sec.dataset.sectionId), false);
    }
  }
  // GLOW-UP 539 (S10): consecutive closed sections read as one grouped list;
  // phone.css rounds the first and last row of each run.
  function dataRuns() {
    if (!onData()) return;
    const secs = [...document.querySelectorAll(DATA_SECS)];
    secs.forEach((s, i) => {
      const closed = s.classList.contains('collapsed');
      const prevOpen = i === 0 || !secs[i - 1].classList.contains('collapsed');
      const nextOpen = i === secs.length - 1 || !secs[i + 1].classList.contains('collapsed');
      toggleClass(s, 'pf-run-first', closed && prevOpen);
      toggleClass(s, 'pf-run-last', closed && nextOpen);
    });
  }
  document.addEventListener('click', (ev) => {
    if (!onData() || !ev.target.closest) return;
    const act = ev.target.closest('#cardContainer > .data-subnav [data-dsn-action]');
    const head = act ? null : ev.target.closest(`${DATA_SECS} > .best-picks-header`);
    if (!act && !head) return;
    if (head && ev.target.closest('button, a, [data-bias-sort]')) return;
    ev.stopImmediatePropagation();
    closePopovers();
    if (act) {
      const open = act.dataset.dsnAction === 'expand';
      for (const sec of document.querySelectorAll(DATA_SECS)) {
        if (open) dataOpen.add(sec.dataset.sectionId); else dataOpen.delete(sec.dataset.sectionId);
        setSection(sec, open, false);
      }
      dataRuns();
      return;
    }
    const sec = head.parentElement;
    const open = sec.classList.contains('collapsed');
    if (open) dataOpen.add(sec.dataset.sectionId); else dataOpen.delete(sec.dataset.sectionId);
    setSection(sec, open, true);
    dataRuns();
  }, true);

  // Compact nav bar (539: the iOS inline bar): fades in once the Large Title has
  // scrolled away. ‹ Data (Archive, Calibration) · the screen's name (a tap
  // scrolls to the top, the iPhone's tap-the-clock gesture) · ⋯ More.
  const SCREEN_NAMES = { all: 'Fight Board', over: FIVE_TABS ? 'Leans' : 'Overs', under: FIVE_TABS ? 'Leans' : 'Unders', bestpicks: 'Best Picks', parlaylab: 'Parlay Lab', calibration: 'Calibration', archive: 'Archive' };
  const phoneWidth = window.matchMedia ? window.matchMedia('(max-width: 700px)') : { matches: true };
  function buildNavBar() {
    if (document.getElementById('phoneNavBar')) return;
    const nav = document.createElement('div');
    nav.id = 'phoneNavBar';
    nav.innerHTML = '<button class="pnb-back" type="button" aria-label="Back to Data" hidden>Data</button>'
      + '<button class="pnb-title" type="button"><span></span></button>'
      + '<button class="pnb-more" type="button" aria-label="More"></button>';
    nav.addEventListener('click', (ev) => {
      if (ev.target.closest('.pnb-more')) {
        // stopped first: the page's document handler would see a tap outside the
        // menu and close the menu this tap opens
        ev.stopPropagation();
        closePopovers('headerOverflowPanel');
        document.getElementById('headerOverflowBtn')?.click();
        return;
      }
      if (ev.target.closest('.pnb-back')) { showDataRoot(); return; }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.body.appendChild(nav);
  }
  // The bar shows once the Large Title has gone: under the status bar on a tab's
  // root screen (the title sits in the bar's row there), under the bar itself on
  // a pushed screen (Archive / Calibration, where the ‹ Data row sits above it).
  // Observed once phone.css has placed the bar: its height sets the margin.
  let titleIO = null; let titleIOMargin = '';
  function observeTitle() {
    if (!('IntersectionObserver' in window)) return;
    const nav = document.getElementById('phoneNavBar');
    const title = document.querySelector('.header .logo-text');
    if (!nav || !title || getComputedStyle(nav).position !== 'fixed') return;
    const h = nav.offsetHeight || 44;
    const margin = `-${FIVE_TABS && onData() ? h : Math.max(0, h - 36)}px 0px 0px 0px`;
    if (titleIO && margin === titleIOMargin) return;
    if (titleIO) titleIO.disconnect();
    titleIOMargin = margin;
    titleIO = new IntersectionObserver((entries) => {
      document.documentElement.classList.toggle('pnb-on', !entries[entries.length - 1].isIntersecting);
    }, { rootMargin: margin });
    titleIO.observe(title);
  }
  function navTitle() {
    const name = SCREEN_NAMES[document.documentElement.dataset.phoneView] || 'UFC Analyzer';
    const nav = document.getElementById('phoneNavBar');
    // unchanged text is left alone: rewriting it is a DOM change the observer would answer
    if (nav) {
      setText(nav.querySelector('.pnb-title > span'), name);
      setAttr(nav.querySelector('.pnb-title'), 'aria-label', `${name}, scroll to top`);
      const back = nav.querySelector('.pnb-back');
      const hide = !(FIVE_TABS && onData());
      if (back && back.hidden !== hide) back.hidden = hide;
    }
    // the Large Title names the screen (analyzer.ts never reads or writes .logo-text)
    setText(document.querySelector('.header .logo-text'), phoneWidth.matches ? name : 'UFC Analyzer');
  }
  // ‹ Data above the Large Title on Archive and Calibration (phone.css shows it)
  function buildBackBtn() {
    if (!FIVE_TABS || document.getElementById('phoneBackBtn')) return;
    const header = document.querySelector('.header');
    if (!header) return;
    const b = document.createElement('button');
    b.id = 'phoneBackBtn';
    b.type = 'button';
    b.setAttribute('aria-label', 'Back to Data');
    b.textContent = 'Data';
    b.addEventListener('click', () => showDataRoot());
    header.prepend(b);
  }

  // Data rail (Archive / Calibration): the page lands a jump (rail chip or
  // pulse tile) for a laptop header; re-land it just under the phone's rail,
  // and keep the active chip in view. The landing never sits lower than the
  // page's scroll-spy line (88 + rail + 12), or a tall top inset would light
  // the previous section's chip.
  document.addEventListener('click', (ev) => {
    const jump = ev.target.closest && ev.target.closest('.data-subnav .dsn-chip, #cardContainer [data-apl-jump]');
    if (!jump) return;
    const id = jump.dataset.target || jump.dataset.aplJump || '';
    const sec = document.querySelector(`#cardContainer .best-picks-section[data-section-id="${CSS.escape(id)}"]`);
    const rail = document.querySelector('#cardContainer > .data-subnav');
    if (!sec || !rail) return;
    requestAnimationFrame(() => {
      const bar = document.getElementById('phoneNavBar');
      const off = Math.min((bar ? bar.offsetHeight : 0) + rail.offsetHeight + 8, 88 + rail.offsetHeight + 10);
      const top = sec.getBoundingClientRect().top + window.scrollY - off;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
  });
  let railChip = null;
  function centerRailChip() {
    const chip = document.querySelector('.data-subnav .dsn-chip.active');
    if (!chip || chip === railChip) return;
    railChip = chip;
    let rail = chip.parentElement;
    while (rail && rail !== document.body && rail.scrollWidth <= rail.clientWidth + 1) rail = rail.parentElement;
    if (!rail || rail === document.body) return;
    // only when the chip is off the rail's visible part (a chip already in view stays put)
    const r = rail.getBoundingClientRect(); const c = chip.getBoundingClientRect();
    if (c.left >= r.left + 12 && c.right <= r.right - 12) return;
    rail.scrollTo({ left: rail.scrollLeft + (c.left - r.left) - (r.width - c.width) / 2, behavior: 'smooth' });
  }

  // ── Sheets (Report Card, Line Shop, Head-to-Head, News) ──
  const SHEET_IDS = ['reportModal', 'lineShopModal', 'h2hModal', 'newsModal'];
  function reduceMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  // A finger on the grabber or the title bar drags the sheet; let go far or fast
  // enough and onClose runs (it owns the slide-out), otherwise it springs back.
  function attachDragDismiss(box, handles, onClose) {
    let y0 = null; let dy = 0; let t0 = 0;
    const start = (ev) => {
      if (box.dataset.pfClosing || ev.target.closest('button, a, input, select')) return;
      y0 = ev.touches[0].clientY; dy = 0; t0 = Date.now();
      box.style.transition = 'none';
    };
    const move = (ev) => {
      if (y0 == null) return;
      dy = Math.max(0, ev.touches[0].clientY - y0);
      box.style.transform = dy ? `translateY(${dy}px)` : '';
    };
    const end = () => {
      if (y0 == null) return;
      y0 = null;
      const fast = dy > 60 && dy / Math.max(1, Date.now() - t0) > 0.5;
      if (dy > 140 || fast) { onClose(); return; }
      box.style.transition = 'transform .28s cubic-bezier(.32,.72,0,1)';
      box.style.transform = '';
    };
    for (const el of handles) {
      if (!el) continue;
      el.addEventListener('touchstart', start, { passive: true });
      el.addEventListener('touchmove', move, { passive: true });
      el.addEventListener('touchend', end);
      el.addEventListener('touchcancel', end);
    }
  }
  // One way out for Done, a tap on the dimmed page and a drag: the sheet slides
  // down while the dimming fades, then the page's own close runs. pfClosing is set
  // before that close.click(), so the capture listener below lets it through.
  function dismiss(box, close, overlay) {
    if (!box || !close || box.dataset.pfClosing) return;
    box.dataset.pfClosing = '1';
    const finish = () => {
      try { close.click(); } finally {
        box.style.transition = ''; box.style.transform = '';
        if (overlay) { overlay.style.removeProperty('transition'); overlay.style.removeProperty('background-color'); }
        box.classList.remove('pf-scrolled');
        delete box.dataset.pfClosing;
      }
    };
    if (reduceMotion()) { finish(); return; }
    // Close when the slide has run. The slide starts on the next frame, which a busy
    // page can delay, so wait for transitionend (or a timer started from that frame),
    // capped at 500ms.
    let done = false;
    const end = (ev) => { if (ev && (ev.target !== box || ev.propertyName !== 'transform')) return; if (done) return; done = true; box.removeEventListener('transitionend', end); finish(); };
    box.addEventListener('transitionend', end);
    box.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1)';
    box.style.transform = 'translateY(100%)';
    if (overlay) {
      overlay.style.setProperty('transition', 'background-color .25s', 'important');
      overlay.style.setProperty('background-color', 'transparent', 'important');
    }
    requestAnimationFrame(() => setTimeout(end, 360));
    setTimeout(end, 500); // never later than this, however busy the page is
  }
  document.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!phoneWidth.matches || !t || !t.closest) return;
    let overlay = null; let close = null;
    const btn = t.closest('.modal-close-btn');
    if (btn) { overlay = btn.closest('.modal-overlay'); close = btn; } else if (t.classList.contains('modal-overlay')) { overlay = t; close = t.querySelector('.modal-close-btn'); }
    if (!overlay || !close || !SHEET_IDS.includes(overlay.id)) return;
    const box = overlay.querySelector(':scope > .modal-box');
    if (!box || box.dataset.pfClosing) return; // our own close.click(): the page closes the sheet
    ev.preventDefault();
    ev.stopImmediatePropagation();
    dismiss(box, close, overlay);
  }, true);
  // Sheets: a grabber on top; dragging the title bar down closes the sheet.
  function sheetGestures() {
    for (const box of document.querySelectorAll('.modal-overlay > .modal-box')) {
      if (box.dataset.pfSheet) continue;
      box.dataset.pfSheet = '1';
      const head = box.querySelector(':scope > .modal-head');
      const close = box.querySelector('.modal-close-btn');
      if (!head || !close) continue;
      const grab = document.createElement('div');
      grab.className = 'pf-grabber';
      grab.setAttribute('aria-hidden', 'true');
      box.prepend(grab);
      attachDragDismiss(box, [grab, head], () => dismiss(box, close, box.parentElement));
    }
  }
  // the bar's hairline shows once the sheet's content has scrolled under it
  const SHEET_SCROLLERS = ['reportContent', 'lineShopContent', 'h2hContent', 'newsModalContent'];
  document.addEventListener('scroll', (ev) => {
    const el = ev.target;
    if (el && SHEET_SCROLLERS.includes(el.id)) toggleClass(el.closest('.modal-box'), 'pf-scrolled', el.scrollTop > 0);
  }, { capture: true, passive: true });
  function sheetScrolled() {
    for (const id of SHEET_SCROLLERS) {
      const el = document.getElementById(id);
      if (el) toggleClass(el.closest('.modal-box'), 'pf-scrolled', el.scrollTop > 0);
    }
  }
  // S6: sheet titles name the screen ("Report Card", the fighter for News)
  let newsName = '';
  const properName = (raw) => raw.trim().split(/\s+/).map((w) => {
    if (/^(ii|iii|iv)$/i.test(w)) return w.toUpperCase();
    const t = w === w.toUpperCase() || w === w.toLowerCase() ? w.toLowerCase().replace(/(^|[-'’])(\p{Ll})/gu, (m, p, c) => p + c.toUpperCase()) : w;
    return t.replace(/^Mc(\p{Ll})/u, (m, c) => `Mc${c.toUpperCase()}`);
  }).join(' ');
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('.news-warn-badge[data-news-fighter]');
    if (b) newsName = properName(b.dataset.newsFighter || '');
  }, true);
  function sheetTitles() {
    setText(document.querySelector('#h2hModal .modal-title'), 'Head-to-Head');
    setText(document.querySelector('#reportModal .modal-title'), 'Report Card');
    setText(document.querySelector('#lineShopModal .modal-title'), 'Line Shop');
    // analyzer.ts rewrites the News title on every open: compared on every tick
    const nm = document.getElementById('newsModal');
    if (newsName && nm && !nm.classList.contains('is-hidden')) setText(document.getElementById('newsModalTitle'), newsName);
    setAttr(document.getElementById('reportCopyBtn'), 'aria-label', 'Copy report');
    setAttr(document.getElementById('reportDownloadBtn'), 'aria-label', 'Download report');
    for (const id of SHEET_IDS) setAttr(document.querySelector(`#${id} .modal-close-btn`), 'aria-label', 'Done');
  }
  // S13: the sheet's subtitle is mirrored as the first line of its scroll content
  // (the bar holds only the title). The original stays where analyzer.ts writes
  // it; phone.css hides it only while a mirror exists.
  const SHEET_SUBS = [['reportModal', 'reportModalSub', 'reportContent', ''], ['lineShopModal', 'lineShopSub', 'lineShopContent', ''], ['newsModal', 'newsModalSub', 'newsModalContent', 'News · ']];
  function sheetSubs() {
    for (const [m, s, c, pre] of SHEET_SUBS) {
      const modal = document.getElementById(m);
      if (!modal || modal.classList.contains('is-hidden')) continue;
      const sub = document.getElementById(s); const scroller = document.getElementById(c);
      if (!sub || !scroller) continue;
      const text = sub.textContent.trim();
      let mirror = scroller.firstElementChild;
      if (!mirror || !mirror.classList.contains('pf-sheet-sub')) {
        for (const x of scroller.querySelectorAll(':scope > .pf-sheet-sub')) x.remove();
        mirror = null;
      }
      if (!text) { if (mirror) mirror.remove(); continue; }
      if (!mirror) {
        mirror = document.createElement('div');
        mirror.className = 'pf-sheet-sub';
        scroller.prepend(mirror);
      }
      setText(mirror, pre + text);
    }
  }
  // S11: the ⋯ menu names its sheets as they are titled
  function menuLabels() {
    setBareText(document.getElementById('reportCardBtn'), ' Report Card');
    setBareText(document.getElementById('lineShopBtn'), ' Line Shop');
  }

  // S15: the text pass. Labels the page writes in capitals read in iOS case, from
  // a closed dictionary (acronyms and any word not in it stay as written); only
  // text nodes change, and only when they differ.
  const CASE_SEL = ['.bp-factor', '.rc-fchip', '.lean-factor', '.parlay-leg-dir', '.best-pick-meta > *', '.bph-stats', '.bp-top-pick',
    '.ls-lean-chip', '.lp-dir', '.rc-hero-label', '.ls-hero-label', '.bps-title', '.bpv-label', '.bpc-btn', '.bpc-chip', '.plq-btn', '.plq-chip',
    '.ls-btn', '.ls-chip', '.rc-sort-btn', '.trend-btn', '.detail-signal-toggle', '.pending-settle-banner button', '.parlay-pool-title', '.parlay-builder-title'].join(', ');
  const CASE_DICT = {
    'ARCHIVE': 'Archive', 'DURATION': 'Duration', 'OPPONENT': 'Opponent', 'BOOKS': 'Books', 'CONSENSUS': 'Consensus', 'NEWS': 'News', 'WEIGHT': 'Weight',
    'CAGE': 'Cage', 'VOLATILITY': 'Volatility', 'LINE SPLIT': 'Line split', 'FINISH': 'Finish', 'FORM': 'Form', 'STYLE': 'Style', 'CALIBRATION': 'Calibration',
    'PROJECTION': 'Projection', 'MODEL': 'Model', 'OVER': 'Over', 'UNDER': 'Under', 'NO LEAN': 'No lean', 'TOP PICK': 'Top pick', 'MY SLATE': 'My Slate',
    'BOARD': 'Board', 'HIGH': 'High', 'MED': 'Med', 'LOW': 'Low', 'ON THE TABLE': 'On the table', 'WIDE SPREADS': 'Wide spreads', 'BIGGEST EDGE': 'Biggest edge',
    'ACTIONABLE': 'Actionable', 'DIRECTION': 'Direction', 'AVG CONF': 'Avg conf', 'CARD': 'Card', 'CONF': 'Conf', 'CONF%': 'Conf %', 'Δ EDGE': 'Δ Edge',
    '⇅ MOVE': '⇅ Move', 'Δ LINE': 'Δ line', 'SPREAD': 'Spread', 'ALL': 'All', 'TIER': 'Tier', '△ FOCUS': 'Focus', '▤ COMPACT': 'Compact', '🏪 BY BOOK': 'By Book',
    'BIAS': 'Bias', 'REAL ODDS': 'Real odds', 'CLEAN': 'Clean', 'FLAGGED': 'Flagged', '★ MY SPOTS': '★ My spots', '⚠⚠ 2+ CAVEATS': '⚠⚠ 2+ caveats',
    'SIGNAL ONLY': 'Signal only', 'SETTLE NOW': 'Settle Now', 'DISMISS': 'Dismiss', 'RANKED LEGS': 'Ranked Legs', 'YOUR PARLAY': 'Your Parlay',
  };
  const CASE_RE = new RegExp(`(^|[^A-Za-z0-9])(${Object.keys(CASE_DICT).sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![A-Za-z0-9])`, 'g');
  const caseSeen = new WeakMap();
  const textNodes = (el) => { const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n); return out; };
  const firstText = (el) => textNodes(el).find((n) => n.data.trim()) || null;
  function recasePass() {
    for (const el of document.querySelectorAll(CASE_SEL)) {
      if (caseSeen.get(el) === el.textContent) continue;
      for (const n of textNodes(el)) {
        if (n.parentElement && n.parentElement.closest('.pf-ic, .pf-dir')) continue;
        const next = n.data.replace(CASE_RE, (m, pre, k) => pre + CASE_DICT[k]);
        if (next !== n.data) n.data = next;
      }
      caseSeen.set(el, el.textContent);
    }
    // ⚡ and ⏱ in their text form, so they draw in the label's colour
    for (const el of document.querySelectorAll('.detail-section-head, .detail-signal-toggle, .opp-chip, .bp-age, .pending-settle-banner button')) {
      const n = firstText(el);
      if (!n) continue;
      const next = n.data.replace(/^(\s*)([⚡⏱])️?(?!︎)/, '$1$2︎');
      if (next !== n.data) n.data = next;
    }
    // 📊 and 🎲 become monochrome icons (phone.css draws span.pf-ic)
    for (const el of document.querySelectorAll('.detail-section-head, .pe-head > b, .archive-accuracy-badge')) {
      if (el.querySelector(':scope > .pf-ic')) continue;
      const n = firstText(el);
      const m = n && /^(\s*)(\u{1F4CA}|\u{1F3B2})️?\s?/u.exec(n.data);
      if (!m) continue;
      n.data = m[1] + n.data.slice(m[0].length);
      const ic = document.createElement('span');
      ic.className = 'pf-ic';
      ic.dataset.ic = m[2] === '\u{1F4CA}' ? 'chart' : 'dice';
      ic.setAttribute('aria-hidden', 'true');
      el.prepend(ic);
    }
    // Best Picks column titles: the ▲ / ▼ gets its own span for its colour
    for (const el of document.querySelectorAll('.best-picks-grid > .best-picks-section:is(.over, .under) > .best-picks-header > .best-picks-title')) {
      if (el.querySelector('.pf-dir')) continue;
      const n = firstText(el);
      const m = n && /^(\s*)([▲▼])/.exec(n.data);
      if (!m) continue;
      n.data = n.data.slice(m[0].length);
      const d = document.createElement('span');
      d.className = 'pf-dir';
      d.textContent = m[2];
      n.parentNode.insertBefore(d, n);
    }
  }

  // Head-to-Head: a photo the phone can't load shows the fighter's initials
  // (phone.css) instead of its broken alt text.
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (!img || !img.classList || !img.classList.contains('h2h-img')) return;
    img.classList.add('pf-img-broken');
    const wrap = img.closest('.h2h-img-wrap');
    if (wrap) wrap.dataset.initials = (img.alt || '').split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  }, true);
  document.addEventListener('load', (ev) => {
    if (ev.target && ev.target.classList && ev.target.classList.contains('h2h-img')) ev.target.classList.remove('pf-img-broken');
  }, true);

  // Tapping the tab you are on scrolls that screen to the top (iOS tab bars do).
  // Data pops back to the Data screen from Archive / Calibration (the bar's own
  // click handler does that).
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('#phoneTabBar button[data-view]');
    if (!b || b.dataset.view === 'data') return;
    if (b.classList.contains('on') && window.scrollY > 0) {
      ev.stopImmediatePropagation();
      const sheet = document.getElementById('phoneDataSheet');
      if (sheet) sheet.hidden = true;
      closePopovers();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, true);

  let pfQueued = false;
  // every pass is idempotent: text is written only when it differs, inserts sit
  // behind an existence check, classes flip only on a change
  const PASSES = [applyFolds, foldMovers, foldDataScreen, navTitle, centerRailChip, sheetGestures, buildBackBtn, observeTitle,
    sheetTitles, sheetSubs, recasePass, dataRuns, menuLabels, sheetScrolled];
  function pfTick() {
    pfQueued = false;
    for (const pass of PASSES) {
      try { pass(); } catch (e) { console.warn('[phone]', pass.name, e); }
    }
  }
  const pfQueue = () => { if (pfQueued) return; pfQueued = true; requestAnimationFrame(pfTick); };
  function start538() {
    buildNavBar();
    buildBackBtn();
    new MutationObserver(pfQueue).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(pfQueue).observe(document.documentElement, { attributes: true, attributeFilter: ['data-phone-view'] });
    let railQueued = false;
    window.addEventListener('scroll', () => {
      if (railQueued) return; railQueued = true;
      requestAnimationFrame(() => { railQueued = false; centerRailChip(); });
    }, { passive: true });
    if (phoneWidth.addEventListener) phoneWidth.addEventListener('change', pfQueue);
    pfQueue();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start538, { once: true });
  else start538();

  // ── chrome.* surface the analyzer uses ──
  // No deep copies: the phone's store lives only in this tab, and copying the
  // 8 MB prop archive on every read and write (the page re-saves it once per
  // fighter while grading) froze the page for minutes.
  const clone = (v) => v;
  const pickKeys = (keys) => {
    const out = {};
    if (keys == null) { for (const k of Object.keys(store)) out[k] = clone(store[k]); }
    else if (typeof keys === 'string') { if (keys in store) out[keys] = clone(store[keys]); }
    else if (Array.isArray(keys)) { for (const k of keys) if (k in store) out[k] = clone(store[k]); }
    else if (typeof keys === 'object') { for (const [k, def] of Object.entries(keys)) out[k] = k in store ? clone(store[k]) : def; }
    return out;
  };
  const wrap = (run, cb) => {
    if (typeof cb === 'function') { run().then((v) => cb(v)); return undefined; }
    return run();
  };
  const local = {
    get(keys, cb) { if (typeof keys === 'function') { cb = keys; keys = null; } return wrap(async () => { await ready; return pickKeys(keys); }, cb); },
    set(items, cb) {
      return wrap(async () => {
        await ready;
        for (const [k, v] of Object.entries(items || {})) store[k] = clone(v);
      }, cb);
    },
    remove(keys, cb) {
      const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : [];
      return wrap(async () => { await ready; for (const k of list) delete store[k]; }, cb);
    },
    clear(cb) { return wrap(async () => { await ready; for (const k of Object.keys(store)) delete store[k]; }, cb); },
    getBytesInUse(_k, cb) { return wrap(async () => { await ready; return manifest ? manifest.bytes : 0; }, cb); },
  };
  const noopEvent = { addListener() {}, removeListener() {}, hasListener() { return false; } };
  window.chrome = {
    storage: {
      local,
      // Inert, as in dev/chrome-shim.js: the page reacts to its own writes by
      // writing again, which loops forever without the background in between.
      onChanged: noopEvent,
    },
    runtime: {
      id: 'ufc-phone',
      lastError: undefined,
      getURL: (p) => '/' + String(p || '').replace(/^\//, ''),
      sendMessage(_msg, cb) {
        if (typeof cb === 'function') { setTimeout(() => cb(undefined), 0); return undefined; }
        return Promise.resolve(undefined);
      },
      onMessage: noopEvent,
    },
    tabs: {
      create(opts, cb) { if (opts && opts.url) window.open(opts.url, '_blank'); if (cb) cb({ id: -1 }); },
      query(_q, cb) { if (typeof cb === 'function') { cb([]); return undefined; } return Promise.resolve([]); },
      sendMessage(_id, _msg, cb) { if (cb) cb(undefined); },
      update(_id, _o, cb) { if (cb) cb(); },
      remove(_id, cb) { if (cb) cb(); },
    },
    alarms: { create() {}, get(_n, cb) { if (cb) cb(undefined); }, clear(_n, cb) { if (cb) cb(false); }, clearAll(cb) { if (cb) cb(true); }, onAlarm: noopEvent },
    downloads: { download(_o, cb) { if (cb) cb(-1); } },
  };
})();
