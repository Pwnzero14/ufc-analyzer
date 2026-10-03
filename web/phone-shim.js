// ── Phone site chrome.* shim (GLOW-UP 532) ──────────────────────────────────
// web/build.mjs injects this at the top of analyzer.html for the phone site.
// The real extension never loads it. It stands in for chrome.storage.local
// with the snapshot the laptop extension last synced to the Worker, so the
// page renders the same board, leans, ledgers and archive as the laptop.
// Writes stay in this tab (the laptop's storage is the source of truth), and
// runtime messages to the background (line fetches, settles) are no-ops:
// those need the laptop's logged-in book sessions.
(() => {
  const KEY_LS = 'ufc_phone_sync_key';
  const DB = 'ufc-phone';
  const store = Object.create(null);
  let manifest = null;
  let readyResolve;
  const ready = new Promise((r) => { readyResolve = r; });
  document.documentElement.classList.add('is-phone-web');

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
  let pillEl = null;
  function pill(text, onTap) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', () => pill(text, onTap), { once: true }); return; }
    if (!pillEl) {
      pillEl = document.createElement('button');
      pillEl.id = 'phoneSyncPill';
      // In the header, where the laptop shows its extension status.
      (document.querySelector('.header-right') || document.body).appendChild(pillEl);
    }
    pillEl.textContent = text;
    pillEl.classList.toggle('is-action', !!onTap);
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
        pill(`Couldn’t load data · tap to retry`, () => location.reload());
        console.warn('[phone] load failed', e);
        break;
      }
    }
    if (manifest) pill(`📱 ${ago(manifest.exportedAt).replace('synced ', '')}`, checkForNew);
    readyResolve();
  })();

  async function checkForNew() {
    try {
      const m = await api('/api/manifest');
      if (manifest && m.id !== manifest.id) pill('New data synced · tap to load', () => location.reload());
      else if (manifest) pill(`📱 ${ago(manifest.exportedAt).replace('synced ', '')}`, checkForNew);
    } catch { /* offline: keep what is shown */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkForNew(); });

  // ── iPhone tab bar (GLOW-UP 533) ──
  // Mirrors the page's own view tabs: each button clicks the real .tab-btn, and
  // a MutationObserver copies their counts and active state back, so the board
  // logic is untouched. Data opens a small sheet for Calibration and Archive.
  const TABS = [
    { view: 'all', icon: '◉', label: 'All', count: 'tabCountAll' },
    { view: 'over', icon: '▲', label: 'Over', count: 'tabCountOver' },
    { view: 'under', icon: '▼', label: 'Under', count: 'tabCountUnder' },
    { view: 'bestpicks', icon: '⚡', label: 'Picks', count: 'tabCountBestPicks' },
    { view: 'parlaylab', icon: '🔗', label: 'Parlay' },
    { view: 'data', icon: '📈', label: 'Data' },
  ];
  function buildTabBar() {
    if (document.getElementById('phoneTabBar')) return;
    const bar = document.createElement('nav');
    bar.id = 'phoneTabBar';
    bar.innerHTML = TABS.map((t) => `<button type="button" data-view="${t.view}"><span class="ptb-icon">${t.icon}</span><span class="ptb-label">${t.label}</span>${t.count ? '<i class="ptb-count"></i>' : ''}</button>`).join('');
    const sheet = document.createElement('div');
    sheet.id = 'phoneDataSheet';
    sheet.hidden = true;
    sheet.innerHTML = '<div class="pds-card"><button type="button" data-view="calibration">📈 Calibration</button><button type="button" data-view="archive">🗂 Archive</button></div>';
    document.body.appendChild(sheet);
    document.body.appendChild(bar);
    const realTab = (v) => document.querySelector(`.view-tabs .tab-btn[data-view="${v}"]`);
    const go = (v) => { realTab(v)?.click(); sheet.hidden = true; window.scrollTo({ top: 0 }); sync(); };
    bar.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.view === 'data') { sheet.hidden = !sheet.hidden; return; }
      go(b.dataset.view);
    });
    sheet.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-view]');
      if (b) go(b.dataset.view); else sheet.hidden = true;
    });
    function sync() {
      const active = document.querySelector('.view-tabs .tab-btn.active[data-view]')?.dataset.view || 'all';
      // GLOW-UP 535: phone.css scopes per-screen rules with html[data-phone-view]
      // (Best Picks, Archive and Calibration share panel classes).
      document.documentElement.dataset.phoneView = active;
      for (const b of bar.querySelectorAll('button')) {
        const v = b.dataset.view;
        b.classList.toggle('on', v === active || (v === 'data' && (active === 'calibration' || active === 'archive')));
        const t = TABS.find((x) => x.view === v);
        const c = b.querySelector('.ptb-count');
        if (t && t.count && c) { const n = (document.getElementById(t.count)?.textContent || '').trim(); c.textContent = /^\d+$/.test(n) && n !== '0' ? n : ''; }
      }
    }
    const tabs = document.querySelector('.view-tabs');
    if (tabs) new MutationObserver(sync).observe(tabs, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    sync();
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
    if (!pill.hidden) pill.textContent = `${n} leg${n === 1 ? '' : 's'} · View slip ›`;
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
