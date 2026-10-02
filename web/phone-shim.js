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
      document.body.appendChild(pillEl);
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
    if (manifest) pill(`📱 ${ago(manifest.exportedAt)}`, checkForNew);
    readyResolve();
  })();

  async function checkForNew() {
    try {
      const m = await api('/api/manifest');
      if (manifest && m.id !== manifest.id) pill('New data synced · tap to load', () => location.reload());
      else if (manifest) pill(`📱 ${ago(manifest.exportedAt)}`, checkForNew);
    } catch { /* offline: keep what is shown */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void checkForNew(); });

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
