// ── Phone site chrome.* shim (GLOW-UP 532) ──────────────────────────────────
// web/build.mjs injects this at the top of analyzer.html for the phone site.
// The real extension never loads it. It stands in for chrome.storage.local
// with the snapshot the laptop extension last synced to the Worker, so the
// page renders the same board, leans, ledgers and archive as the laptop.
// Writes stay in this tab (the laptop's storage is the source of truth), except
// bets (GLOW-UP 554): changes to the placed ledgers go to the Worker's outbox,
// and the laptop writes them into its own storage on its next pull. And
// runtime messages to the background (line fetches, settles) are no-ops:
// those need the laptop's logged-in book sessions.
(() => {
  const KEY_LS = 'ufc_phone_sync_key';
  const DB = 'ufc-phone';
  const store = Object.create(null);
  let manifest = null;
  let asking = false; // 556i: a Sync now request is waiting on the laptop
  let readyResolve;
  const ready = new Promise((r) => { readyResolve = r; });
  document.documentElement.classList.add('is-phone-web');

  // ── 989: a phone turned sideways keeps the phone layout ──
  // The phone layout is the set of rules for screens up to 700px wide. Turned
  // sideways, most phones are 730–930px wide, so the page fell back to the
  // laptop's narrow-window layout: no tab bar, the page wider than the screen,
  // and each fighter's chips stacked one per line down a narrow column. Held
  // sideways, the page is now laid out 700px wide and the phone scales it to
  // the screen (about 1.05× on an iPhone 15, 1.16× on a Pro Max). Held upright
  // the page's own viewport tag is back, so nothing changes. Tablets (short
  // side 600px or more) and phones 700px or narrower sideways are left alone.
  // Sideways the tag leaves out viewport-fit=cover, so Safari keeps the page
  // clear of the notch: the phone styles only pad the top and bottom edges.
  // This file runs before the page's viewport tag is parsed, so it waits for it.
  let viewportBase = null;
  const phoneSideways = () => {
    const short = Math.min(screen.width, screen.height);
    const long = Math.max(screen.width, screen.height);
    if (!short || short >= 600 || long <= 700) return false;
    const type = screen.orientation && screen.orientation.type;
    if (type) return type.startsWith('landscape');
    if (typeof window.orientation === 'number') return Math.abs(window.orientation) === 90;
    return window.matchMedia('(orientation: landscape)').matches;
  };
  const fitViewport = () => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return false;
    if (viewportBase === null) viewportBase = meta.getAttribute('content') || '';
    const want = phoneSideways() ? 'width=700' : viewportBase;
    if (meta.getAttribute('content') !== want) meta.setAttribute('content', want);
    return true;
  };
  if (!fitViewport()) {
    const waitForTag = new MutationObserver(() => { if (fitViewport()) waitForTag.disconnect(); });
    waitForTag.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => { waitForTag.disconnect(); fitViewport(); }, { once: true });
  }
  screen.orientation?.addEventListener?.('change', fitViewport);
  window.addEventListener('orientationchange', fitViewport);
  window.addEventListener('resize', fitViewport);

  // ── 728c: crash-loop guard ──
  // The page reopens on the last tab and the fights you had open (556l). If
  // that screen is what made Safari kill the tab (out of memory), every reload
  // reopened it and died again: "A problem repeatedly occurred". A flag is set
  // while the page starts and for 20 s after each tab change; a load that finds
  // it still set (the last one died) skips the saved place and opens on the
  // Board, and says so.
  const GUARD_LS = 'ufc_phone_guard_v1';
  let crashedLast = false;
  try {
    crashedLast = !!localStorage.getItem(GUARD_LS);
    if (crashedLast) localStorage.removeItem('ufc_last_place_v1');
  } catch { /* private mode */ }
  let guardTimer = 0;
  const armGuard = () => {
    try { localStorage.setItem(GUARD_LS, String(Date.now())); } catch { return; }
    clearTimeout(guardTimer);
    guardTimer = setTimeout(() => { try { localStorage.removeItem(GUARD_LS); } catch { /* private mode */ } }, 20000);
  };
  armGuard();
  // 889: leaving the page (app switch, lock, closing the home-screen site) is
  // not a crash. Only a page that dies while on screen keeps the flag, so a
  // quick close and reopen no longer says the last screen crashed.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { clearTimeout(guardTimer); try { localStorage.removeItem(GUARD_LS); } catch { /* private mode */ } }
  });
  addEventListener('pagehide', () => { clearTimeout(guardTimer); try { localStorage.removeItem(GUARD_LS); } catch { /* private mode */ } });
  addEventListener('click', (ev) => {
    const t = ev.target;
    if (t && t.closest && t.closest('#phoneTabBar button, #phoneDataSheet button, #phoneBoardSeg button, .tab-btn, #fightNightBtn')) armGuard();
  }, { capture: true, passive: true });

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
  const cacheDrop = () => idb('readwrite', (s) => { s.delete('chain'); return s.delete('last'); }).catch(() => null);
  // 1114: the change packets laid over that base, {base, manifest, list: [{seq, id, gz}]}.
  const chainGet = () => idb('readonly', (s) => s.get('chain')).catch(() => null);
  const chainPut = (v) => idb('readwrite', (s) => s.put(v, 'chain')).catch(() => null);
  const chainDrop = () => idb('readwrite', (s) => s.delete('chain')).catch(() => null);

  const api = async (path, as) => {
    const r = await fetch(path, { headers: { 'X-Sync-Key': localStorage.getItem(KEY_LS) || '' }, cache: 'no-store' });
    if (r.status === 401) { const e = new Error('wrong key'); e.code = 401; throw e; }
    if (!r.ok) { const e = new Error(`${path}: http ${r.status}`); e.code = r.status; throw e; }
    return as === 'buf' ? r.arrayBuffer() : r.json();
  };

  // 728: the saved copy is the gzipped download (~1.5 MB), not the parsed
  // snapshot. Saving the parsed object cost a second full copy of it in memory
  // (structured clone), and checkSaved held the old and the new snapshot at the
  // same time. On fight night, with a fresh sync every visit, that ran iPhone
  // Safari out of memory before the save finished, so every reload hit the same
  // old copy and crashed again ("A problem repeatedly occurred").
  async function downloadGz(m) {
    const bufs = [];
    for (let i = 0; i < m.parts; i++) bufs.push(await api(`/api/part?id=${m.id}&i=${i}`, 'buf'));
    return new Blob(bufs).arrayBuffer();
  }
  async function parseGz(gz) {
    const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }

  // A snapshot can be hours old; without this the page drops every cached
  // UFCStats entry as stale and tries live fetches the phone can't make.
  const freshen = (k, v) => { if (/^ufcstats_v\d+_/.test(k) && v && typeof v === 'object' && typeof v.fetchedAt === 'number') v.fetchedAt = Date.now(); return v; };
  function fill(payload) {
    const data = (payload && payload.storage) || {};
    for (const [k, v] of Object.entries(data)) store[k] = freshen(k, v);
  }

  // ── PASS 1114: change packets ──
  // Between full snapshots (the base) the laptop sends packets with only the keys that
  // changed (web/worker.js). The manifest lists them in order; this phone lays the ones
  // it hasn't got over its copy, in place: no reload, nothing re-downloaded. Each packet
  // lists the phone entries its data already holds (`landed`), which stop being laid
  // over. A new base that only closes the chain this phone holds (`from`, nothing in
  // `changed`) is noted in place too; only a base after a restart on the laptop needs
  // the old full download and reload.
  const landed = new Set();
  const tipOf = (m) => (m && Array.isArray(m.deltas) && m.deltas.length ? String(m.deltas[m.deltas.length - 1].id) : '');
  const seqOf = (m) => (m && Array.isArray(m.deltas) && m.deltas.length ? Number(m.deltas[m.deltas.length - 1].seq) || 0 : 0);
  const syncAt = (m) => (m ? m.at || m.exportedAt : null);
  const sigOf = (m) => (m ? `${m.id}:${tipOf(m)}` : '');
  // What the 'last' record keeps: the base alone.
  const baseOnly = (m) => { const { deltas: _d, from: _f, changed: _c, ...rest } = m; return { ...rest, at: m.exportedAt, deltas: [] }; };
  const getPacket = (id) => api(`/api/delta?id=${encodeURIComponent(id)}`, 'buf');
  // Lays one packet over the store; returns the keys it touched.
  function applyPacket(p) {
    const keys = [];
    for (const [k, v] of Object.entries((p && p.set) || {})) { store[k] = freshen(k, v); keys.push(k); }
    for (const k of (p && Array.isArray(p.del) ? p.del : [])) { delete store[k]; keys.push(k); }
    for (const oid of (p && Array.isArray(p.landed) ? p.landed : [])) landed.add(oid);
    if (landed.size > 1500) { const keep = [...landed].slice(-1000); landed.clear(); for (const o of keep) landed.add(o); }
    return keys;
  }
  // The saved packets for the saved base, in order, at open (the page hasn't started).
  async function loadChain() {
    const rec = await chainGet();
    if (!rec || rec.base !== manifest.id || !Array.isArray(rec.list)) return;
    const done = [];
    for (const pk of rec.list) {
      if (Number(pk.seq) !== done.length + 1) break;
      let p = null;
      try { p = await parseGz(pk.gz); } catch { p = null; }
      if (!p || p.base !== manifest.id || String(p.prev || '') !== (done.length ? done[done.length - 1].id : '')) break;
      applyPacket(p);
      done.push({ seq: pk.seq, id: pk.id });
    }
    if (!done.length) return;
    const listed = ((rec.manifest && rec.manifest.deltas) || []).filter((d) => d.seq <= done.length);
    const deltas = listed.length === done.length ? listed : done;
    manifest = { ...manifest, deltas, at: (deltas[deltas.length - 1] && deltas[deltas.length - 1].exportedAt) || manifest.at };
  }

  // GLOW-UP 573: the saved copy draws straight away and the site is checked
  // after (checkSaved), instead of waiting on the Worker before anything shows.
  // A newer copy downloads in the background. If you haven't touched the page
  // yet it reloads onto it (instant, from the saved copy); once you have, a pill
  // offers it so the page never jumps under your finger. A save that fails
  // falls back to the old wait-and-download for one load, so it can't loop.
  // 1114: newer packets on the same base (or a base that closes this chain) are
  // laid over in place instead; see refresh().
  const SKIP_SAVED = 'ufc_phone_skip_saved';
  let touched = false;
  for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { touched = true; }, { capture: true, passive: true, once: true });
  async function load() {
    let skipSaved = false;
    try { skipSaved = sessionStorage.getItem(SKIP_SAVED) === '1'; sessionStorage.removeItem(SKIP_SAVED); } catch { /* private mode */ }
    let cached = skipSaved ? null : await cacheGet();
    if (cached && cached.manifest && cached.gz) {
      let payload = null;
      try { payload = await parseGz(cached.gz); } catch { payload = null; }
      if (payload) {
        manifest = baseOnly(cached.manifest);
        cached = null;
        fill(payload);
        payload = null;
        await loadChain();
        checking = true;
        return;
      }
    }
    if (cached && cached.manifest && cached.payload) {
      // A copy saved before 728 holds the parsed snapshot: draw it once, and
      // checkSaved swaps it for the gzipped form (old copy is never re-cloned).
      manifest = baseOnly(cached.manifest);
      fill(cached.payload);
      cached = null;
      legacySaved = true;
      checking = true;
      return;
    }
    cached = null;
    const m = await api('/api/manifest');
    pill('Downloading your data…');
    const gz = await downloadGz(m);
    const list = await Promise.all((m.deltas || []).map(async (d) => ({ seq: d.seq, id: d.id, gz: await getPacket(d.id) })));
    void cachePut({ manifest: baseOnly(m), gz }).then((ok) => (ok != null && list.length ? chainPut({ base: m.id, manifest: m, list }) : chainDrop()));
    fill(await parseGz(gz));
    for (const pk of list) applyPacket(await parseGz(pk.gz));
    manifest = m;
  }
  let checking = false;
  let legacySaved = false; // 728: the saved copy is a pre-728 parsed snapshot
  async function checkSaved() {
    const r = await refresh({ atLoad: true });
    if (r === 'offline') pill(`Offline · showing ${ago(syncAt(manifest))}`, () => location.reload());
    else if (r === 'applied' || (r === 'same' && !crashedLast)) pillTime();
  }

  // 1114: the newest data from the site. 'same' (nothing new), 'applied' (packets laid
  // over in place), 'base' (a full snapshot this phone can't build from what it holds:
  // downloaded and offered as a reload), 'offline'. One at a time.
  let refreshing = null;
  function refresh(o) {
    if (!refreshing) refreshing = refreshOnce(o || {}).finally(() => { refreshing = null; });
    return refreshing;
  }
  async function refreshOnce(o) {
    let m = null;
    try { m = await api('/api/manifest'); } catch (e) {
      if (e.code === 401) { await cacheDrop(); localStorage.removeItem(KEY_LS); location.reload(); }
      return 'offline';
    }
    if (!manifest) return 'same';
    const plan = legacySaved ? null : planFor(m);
    if (plan && !plan.old.length && !plan.next.length && !plan.adopt) return 'same';
    if (plan) {
      try { await applyRemote(m, plan); return 'applied'; } catch (e) {
        if (e && e.code === 401) return 'offline';
        // A packet that didn't come: try again next time. One the site no longer has
        // (a replaced chain's big packets are deleted) means the full snapshot instead.
        if (!(e && (e.mismatch || e.code === 404))) return 'offline';
      }
    }
    return fullBase(m, o);
  }
  // Which packets turn what this phone holds into m, or null when they can't.
  function planFor(m) {
    const have = seqOf(manifest);
    const tip = tipOf(manifest);
    const holds = (chain) => !have || chain.some((d) => Number(d.seq) === have && String(d.id) === tip);
    const after = (chain) => chain.filter((d) => Number(d.seq) > have);
    const run = (chain, from) => chain.every((d, i) => Number(d.seq) === from + i + 1);
    const chainOf = (x) => (Array.isArray(x) ? x : []);
    if (m.id === manifest.id) {
      const chain = chainOf(m.deltas);
      // A manifest read from a slower copy of the site can lag behind: keep what's here.
      if (seqOf(m) <= have) return { old: [], next: [], adopt: null };
      if (!holds(chain) || !run(after(chain), have)) return null;
      return { old: after(chain), next: [], adopt: null };
    }
    const f = m.from;
    if (!f || f.base !== manifest.id || !Array.isArray(m.changed) || m.changed.length) return null;
    const chain = chainOf(f.chain);
    if (String(f.tip || '') !== (chain.length ? String(chain[chain.length - 1].id) : '')) return null;
    if (!holds(chain) || !run(after(chain), have)) return null;
    const next = chainOf(m.deltas);
    if (!run(next, 0)) return null;
    return { old: after(chain), next, adopt: m };
  }
  let lastBox = null; // the outbox as last read, for when a read fails
  let saving = Promise.resolve();
  async function applyRemote(m, plan) {
    const want = [...plan.old.map((d) => ({ d, base: manifest.id })), ...plan.next.map((d) => ({ d, base: m.id }))];
    // Everything first, so the page never reads a half-laid copy.
    const [bufs, box] = await Promise.all([
      Promise.all(want.map((w) => getPacket(w.d.id))),
      api('/api/outbox').catch(() => lastBox),
    ]);
    if (Array.isArray(box)) lastBox = box;
    const packets = [];
    for (const b of bufs) packets.push(await parseGz(b));
    // Each packet must follow the one before it on its base ('' for a base's first).
    let onBase = manifest.id;
    let prev = tipOf(manifest);
    for (let i = 0; i < packets.length; i++) {
      const p = packets[i];
      if (want[i].base !== onBase) { onBase = want[i].base; prev = ''; }
      if (!p || p.base !== want[i].base || String(p.prev || '') !== prev) { const e = new Error('packet out of order'); e.mismatch = true; throw e; }
      prev = String(want[i].d.id);
    }
    const keys = new Set();
    for (const p of packets) for (const k of applyPacket(p)) keys.add(k);
    const changed = [...keys];
    // This phone's own changes the laptop hasn't got yet, laid back over the keys that came in.
    overlayEntries(lastBox, changed);
    for (const k of changed) if (BET_KEYS.includes(k) || SETTING_KEYS.includes(k)) { verOf[k] = ++verSeq; tagKey(k); }
    const held = manifest;
    manifest = m;
    const news = changed.filter((k) => !(BET_KEYS.includes(k) || SETTING_KEYS.includes(k)) || rebase(k));
    if (pillEl && pillEl.dataset.kind === 'time') pillTime();
    notify(news);
    saving = saving.then(() => saveChain(held, m, plan, want, bufs)).catch(() => {});
  }
  async function saveChain(held, m, plan, want, bufs) {
    const list = want.map((w, i) => ({ seq: w.d.seq, id: w.d.id, gz: bufs[i], base: w.base }));
    if (!plan.adopt) {
      const rec = await chainGet();
      const kept = rec && rec.base === m.id && Array.isArray(rec.list) && rec.list.length === seqOf(held) ? rec.list : null;
      if (!kept && seqOf(held)) { await chainDrop(); return; } // the saved chain had a gap: the next open fetches it again
      await chainPut({ base: m.id, manifest: m, list: [...(kept || []), ...list.map(({ base: _b, ...x }) => x)] });
      return;
    }
    // A new base: saved whole, so the next open starts from it.
    let gz = null;
    try { gz = await downloadGz(m); } catch { return; }
    if ((await cachePut({ manifest: baseOnly(m), gz })) == null) return;
    const next = list.filter((x) => x.base === m.id).map(({ base: _b, ...x }) => x);
    if (next.length) await chainPut({ base: m.id, manifest: m, list: next }); else await chainDrop();
  }
  // A full snapshot: downloaded and saved, then offered (or loaded, if the page is
  // still untouched at open, or Sync now asked for it). Packets that land on it
  // meanwhile are saved with it, so the reload shows them too.
  let pending = null; // {id, list, saved}: a newer base saved for the next open
  async function fullBase(m, o) {
    const offer = () => {
      if ((o.atLoad && !touched) || o.tapped) location.reload();
      else pill('↻ Fresh data · tap to load', () => location.reload());
    };
    if (!pending || pending.id !== m.id) {
      pill('↻ Getting newer data…');
      let gz = null;
      try { gz = await downloadGz(m); } catch { pill('New data synced · tap to load', () => location.reload()); return 'base'; }
      // Only the small gzipped copy is saved; it is parsed on the next load.
      const saved = await cachePut({ manifest: baseOnly(m), gz });
      gz = null;
      if (saved == null) { try { sessionStorage.setItem(SKIP_SAVED, '1'); } catch { /* private mode */ } }
      await chainDrop();
      if (legacySaved && m.id === manifest.id) {
        // 728: the same snapshot, now saved in its gzipped form; its packets go on in place.
        legacySaved = false;
        const plan = planFor(m);
        if (plan) { try { await applyRemote(m, plan); return 'applied'; } catch { /* next check */ } }
        pillTime();
        return 'same';
      }
      pending = { id: m.id, list: [], saved: saved != null };
    }
    const add = pending.saved ? (m.deltas || []).filter((d) => Number(d.seq) > pending.list.length) : [];
    if (add.length && Number(add[0].seq) === pending.list.length + 1) {
      try {
        const got = await Promise.all(add.map(async (d) => ({ seq: d.seq, id: d.id, gz: await getPacket(d.id) })));
        pending.list.push(...got);
        await chainPut({ base: m.id, manifest: m, list: pending.list });
      } catch { /* the next open fetches them */ }
    }
    offer();
    return 'base';
  }

  // 1114: what the page should hear about the laptop's changes: the analyzer's own
  // storage listeners (only ever for keys that came from the laptop, never the page's
  // own writes: those would loop), then its refresh hook (analyzer.ts phoneDataChanged).
  const changeListeners = new Set();
  function notify(keys) {
    if (!keys.length) return;
    const changes = {};
    for (const k of keys) changes[k] = { newValue: store[k] };
    for (const fn of [...changeListeners]) { try { fn(changes, 'local'); } catch (e) { console.warn('[phone] storage listener failed', e); } }
    try { window.__ufcPhone && window.__ufcPhone.dataChanged && window.__ufcPhone.dataChanged(keys); } catch (e) { console.warn('[phone] refresh failed', e); }
  }

  // 1114: while the page is on screen, check for new data every 30 seconds, and tell
  // the laptop the site is open (at most every 10 minutes), which puts it on its fast
  // lane: pushes 30 seconds after a change instead of 3 minutes.
  const POLL_MS = 30000;
  const ACTIVE_MS = 10 * 60000;
  let lastActive = 0;
  function sayActive() {
    if (!manifest || Date.now() - lastActive < ACTIVE_MS) return;
    lastActive = Date.now();
    fetch('/api/active', { method: 'POST', headers: { 'X-Sync-Key': localStorage.getItem(KEY_LS) || '' } })
      .then((r) => { if (!r.ok) lastActive = 0; }).catch(() => { lastActive = 0; });
  }
  async function poll() {
    if (!manifest || asking || document.visibilityState !== 'visible') return;
    sayActive();
    const r = await refresh();
    if (r === 'same' && pillEl && pillEl.dataset.kind === 'time') pillTime();
  }
  setInterval(() => { void poll(); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void poll(); });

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
    // 934: the 📱 tag is drawn as a line laptop icon, matching the header's
    // other line icons (504/506); the text after it stays plain text.
    const synced = text.startsWith('📱 ');
    const label = synced ? text.slice(3) : text;
    pillEl.textContent = label;
    if (synced) pillEl.insertAdjacentHTML('afterbegin', '<svg class="lic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v10H5z"/><path d="M2.5 19h19"/></svg> ');
    pillEl.title = label; // 693: the full message when the chip ends in '…'
    pillEl.classList.toggle('is-action', !!onTap);
    // 889: a message longer than the 📱 time tag gets its own row under the
    // title (phone.css 889) instead of running over UFC ANALYZER.
    pillEl.classList.toggle('is-long', text.length > 16);
    pillEl.onclick = onTap || null;
    // 1114: the plain sync-age pill; the 30-second check keeps it current, but never
    // replaces one that asks for a tap or says something went wrong.
    pillEl.dataset.kind = onTap === syncNow && !asking && (synced || text.startsWith('✓ ')) ? 'time' : '';
  }
  const pillTime = () => { if (manifest) pill(`📱 ${ago(syncAt(manifest)).replace('synced ', '')}`, syncNow); };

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
    if (manifest) {
      await overlayOutbox();
      if (crashedLast) pill('⚠ Reopened on the Board · tap to sync', syncNow);
      else pillTime();
    }
    readyResolve();
    if (checking) void checkSaved();
    if (manifest) sayActive();
    void flushBets();
  })();

  // ── GLOW-UP 556i: Sync now ──
  // A tap on the 📱 pill loads newer data if the laptop already sent some. If not,
  // it asks the laptop for a fresh copy: a '__msg' PUSH_NOW in the outbox, which
  // the laptop reads on its next pull and answers with a push. The pill watches for
  // it for 8 minutes, then says if the laptop never answered (Chrome closed there).
  // 1114: the laptop reads the outbox every 30 seconds and answers with a packet,
  // laid over in place, so this usually takes under a minute and never reloads.
  async function syncNow() {
    if (asking || !manifest) return;
    const r = await refresh({ tapped: true });
    if (r === 'offline') { pill('Couldn’t reach the site · tap to retry', syncNow); return; }
    if (r === 'base') return; // reloading onto it
    const start = sigOf(manifest);
    const oid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const res = await fetch('/api/outbox', {
      method: 'POST',
      headers: { 'X-Sync-Key': localStorage.getItem(KEY_LS) || '', 'Content-Type': 'application/json' },
      body: JSON.stringify({ oid, key: '__msg', ops: [{ msg: { type: 'PUSH_NOW' } }] }),
    }).catch(() => null);
    if (!res || !res.ok) { pill('Couldn’t reach the site · tap to retry', syncNow); return; }
    asking = true;
    pill('📱 Asked laptop · ~1 min');
    const until = Date.now() + 8 * 60000;
    const tick = async () => {
      const got = await refresh({ tapped: true });
      if (got === 'base') { asking = false; return; }
      if (sigOf(manifest) !== start) { asking = false; pillTime(); return; }
      if (Date.now() > until) { asking = false; pill('📱 Laptop didn’t answer · tap to retry', syncNow); return; }
      setTimeout(tick, 15000);
    };
    setTimeout(tick, 15000);
  }

  // 730: a run handed to the laptop (Card week) sends a fresh copy after each step.
  // Check every 15 seconds for 15 minutes; when one lands, the pill offers it and a
  // tap reloads straight back into the Card week window.
  // 1114: the data is already laid over by then; the reload redraws the window.
  let watching = 0;
  function watchFresh(label) {
    if (!manifest) return;
    const run = ++watching;
    const until = Date.now() + 15 * 60000;
    const start = sigOf(manifest);
    if (!asking) pill('🗓 Waiting on your laptop…');
    const open = async () => { await saving; location.href = `${location.pathname}?open=cardweek`; };
    const tick = async () => {
      if (run !== watching) return;
      const got = await refresh();
      if (got === 'base') return; // the pill offers the reload
      if (sigOf(manifest) !== start) { asking = false; pill(label || '↻ Fresh data · tap to load', open); return; }
      if (Date.now() > until) { if (!asking) pill('📱 Laptop didn’t answer · tap to retry', syncNow); return; }
      setTimeout(tick, 15000);
    };
    setTimeout(tick, 15000);
  }

  // GLOW-UP 556h: the fight night window reads the laptop's live summary, and
  // compares it with the time of the snapshot on screen.
  window.__ufcPhone = {
    live: () => api('/api/live'),
    syncedAt: () => syncAt(manifest),
    // 612: the analyzer's Line Watch panel offers the alerts sheet while they're off.
    pushState: () => pushState(),
    openAlerts: () => openAlerts(),
    // 730: Card week asked the laptop to run: watch for each fresh copy it sends.
    watchFresh: (label) => watchFresh(label),
    // 616: the laptop's latest breakdown notes, status and leans (sent within ~20
    // seconds of changing), laid over the snapshot when newer. True when they changed.
    freshBreakdowns: () => freshBreakdowns(),
  };
  async function freshBreakdowns() {
    let bd = null;
    try { bd = await api('/api/bd'); } catch { return false; }
    if (!bd || bd.v !== 1 || !manifest) return false;
    if (Number(bd.at) < Date.parse(syncAt(manifest) || 0)) return false; // the snapshot is newer
    let changed = false;
    for (const [k, f] of [['breakdown_notes_v1', 'notes'], ['breakdown_status_v1', 'status'], ['breakdown_leans_v1', 'leans'], ['scout_leans_v1', 'scout']]) { // 638: scout reads' record
      if (bd[f] == null) continue;
      if (JSON.stringify(store[k] ?? null) !== JSON.stringify(bd[f])) { store[k] = bd[f]; changed = true; }
    }
    return changed;
  }

  // ── iPhone tab bar (GLOW-UP 533) ──
  // Mirrors the page's own view tabs: each button clicks the real .tab-btn, and
  // a MutationObserver copies their counts and active state back, so the board
  // logic is untouched. Data opens a small sheet for Calibration and Archive.
  // GLOW-UP 570: Over and Under are the board filtered, so they became chips at
  // the top of the board (#phoneBoardSeg) and their two slots went to My Bets
  // and Live (the fight night tracker). Long-press Board for quick search.
  const TABS = [
    { view: 'all', icon: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16m-5-10h2m6 0h2m-10 4h2m6 0h2"/>', label: 'Board', count: 'tabCountAll' },
    { view: 'bestpicks', icon: '<path d="m13 2-8 12h6l-1 8 9-12h-6z"/>', label: 'Picks', count: 'tabCountBestPicks' },
    { view: 'parlaylab', icon: '<path d="m10 13 4-4m-5 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m3 1 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(0 -1)"/>', label: 'Parlay' },
    { view: 'mybets', icon: '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6zM12 8v2m0 4v2"/>', label: 'Bets' },
    { view: 'live', icon: '<path d="M2 12h4l3-7 5 14 3-7h5"/>', label: 'Live' },
    { view: 'data', icon: '<path d="M4 4v16h16M8 16v-3m4 3V9m4 7v-5m4 5V6"/>', label: 'Data' },
  ];
  const BOARD_VIEWS = ['all', 'over', 'under'];
  const DATA_ACTIONS = [
    ['calibration', 'Calibration', '<path d="M3 19h18M4 15l5-6 4 3 6-7"/><path d="M15 5h4v4"/>'],
    ['archive', 'Archive', '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M3 4h18v4H3zM10 12h4"/>'],
    ['search', 'Search', '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>'],
    ['reportCardBtn', 'Report card', '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 17v-3m3 3v-5m3 5v-2"/>'],
    ['lineShopBtn', 'Line shop', '<path d="M3 8h17m-4-4 4 4-4 4m5 4H4m4-4-4 4 4 4"/>'],
    ['addBetBtn', 'Add bet', '<path d="M12 5v14M5 12h14"/>'],
    ['breakdownsBtn', 'Breakdowns', '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-3 0h6"/>'],
    ['alerts', 'Phone alerts', '<path d="M9 18a3 3 0 0 0 6 0M5 16c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7z"/>'],
  ];
  function dataSheetMarkup() {
    const icon = (shape) => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
    const action = ([id, label, shape], attr) => {
      const search = id === 'search';
      return `<button type="button" ${attr}="${id}"><span class="pds-icon">${icon(shape)}</span><span${search ? ' class="pds-search-copy"' : ''}>${label}${search ? '<small>Fighters, screens and actions</small>' : ''}</span>${search ? icon('<path d="M4 12h15m-6-6 6 6-6 6"/>') : ''}</button>`;
    };
    return `<section class="pds-card" aria-labelledby="phoneDataTitle">
      <div class="pds-head"><h2 id="phoneDataTitle"><svg viewBox="0 0 28 28" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="M9 2h10l7 7v10l-7 7H9l-7-7V9zM7 14h4l2-5 3 10 2-5h3"/></svg>Data &amp; Tools</h2>
      <button type="button" class="pds-close" aria-label="Close Data and Tools">${icon('<path d="m6 6 12 12M18 6 6 18"/>')}</button></div>
      <div class="pds-label" id="phoneDataScreens">Screens</div>
      <div class="pds-grid pds-screens" role="group" aria-labelledby="phoneDataScreens">${DATA_ACTIONS.slice(0, 2).map(row => action(row, 'data-view')).join('')}</div>
      <div class="pds-label" id="phoneDataTools">Tools</div>
      <div class="pds-grid pds-tools" role="group" aria-labelledby="phoneDataTools">${DATA_ACTIONS.slice(3).map(row => action(row, 'data-tool')).join('')}</div>
      ${action(DATA_ACTIONS[2], 'data-tool')}
    </section>`;
  }
  function buildTabBar() {
    if (document.getElementById('phoneTabBar')) return;
    const bar = document.createElement('nav');
    bar.id = 'phoneTabBar';
    bar.setAttribute('aria-label', 'Analyzer');
    bar.innerHTML = TABS.map((t) => `<button type="button" data-view="${t.view}"><span class="ptb-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${t.icon}</svg></span><span class="ptb-label">${t.label}</span>${t.count ? '<i class="ptb-count"></i>' : ''}</button>`).join('');
    const sheet = document.createElement('div');
    sheet.id = 'phoneDataSheet';
    sheet.hidden = true;
    sheet.innerHTML = dataSheetMarkup();
    const dataButton = bar.querySelector('button[data-view="data"]');
    dataButton.setAttribute('aria-controls', sheet.id);
    dataButton.setAttribute('aria-expanded', 'false');
    new MutationObserver(() => dataButton.setAttribute('aria-expanded', String(!sheet.hidden)))
      .observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    document.body.appendChild(sheet);
    document.body.appendChild(bar);
    // Board filter chips: All · ▲ Over · ▼ Under, the old tabs' job.
    const seg = document.createElement('div');
    seg.id = 'phoneBoardSeg';
    seg.innerHTML = '<button type="button" data-view="all">All <i></i></button><button type="button" data-view="over">▲ Over <i></i></button><button type="button" data-view="under">▼ Under <i></i></button>';
    const cc = document.getElementById('cardContainer');
    if (cc && cc.parentElement) cc.parentElement.insertBefore(seg, cc);
    seg.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-view]');
      if (b && !b.classList.contains('on')) { realTab(b.dataset.view)?.click(); sync(); }
    });
    const SEG_COUNTS = { all: 'tabCountAll', over: 'tabCountOver', under: 'tabCountUnder' };
    const realTab = (v) => document.querySelector(`.view-tabs .tab-btn[data-view="${v}"]`);
    const go = (v) => { realTab(v)?.click(); sheet.hidden = true; window.scrollTo({ top: 0 }); sync(); };
    let pressTimer = 0, pressed = false;
    bar.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (pressed) { pressed = false; return; } // the long-press already opened search
      if (b.dataset.view === 'data') { sheet.hidden = !sheet.hidden; return; }
      if (b.dataset.view === 'live') { sheet.hidden = true; document.getElementById('fightNightBtn')?.click(); return; }
      // 877: Live is a full screen above the tab bar; another tab closes it.
      document.getElementById('fightNightModal')?.classList.add('is-hidden');
      go(b.dataset.view);
    });
    // Long-press Board: quick search (fighters, screens, sections, actions).
    bar.addEventListener('touchstart', (ev) => {
      const b = ev.target.closest('button[data-view="all"]'); if (!b) return;
      pressed = false;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => { pressed = true; sheet.hidden = true; window.__openPalette?.(); }, 450);
    }, { passive: true });
    for (const t of ['touchend', 'touchmove', 'touchcancel']) bar.addEventListener(t, () => clearTimeout(pressTimer), { passive: true });
    const closeData = () => { sheet.hidden = true; dataButton.focus({ preventScroll: true }); };
    sheet.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (b?.dataset.view) go(b.dataset.view);
      else if (b?.dataset.tool) {
        sheet.hidden = true;
        const tool = b.dataset.tool;
        if (tool === 'search') window.__openPalette?.();
        else if (tool === 'alerts') openAlerts();
        else document.getElementById(tool)?.click();
      } else if (ev.target === sheet || b?.classList.contains('pds-close')) closeData();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !sheet.hidden) closeData();
    });
    function sync() {
      // 877: while Live (the Fight night screen) is open, its tab is the lit one.
      const fn = document.getElementById('fightNightModal');
      const live = !!fn && !fn.classList.contains('is-hidden');
      const active = document.querySelector('.view-tabs .tab-btn.active[data-view]')?.dataset.view || 'all';
      // GLOW-UP 535: phone.css scopes per-screen rules with html[data-phone-view]
      // (Best Picks, Archive and Calibration share panel classes).
      // 570: My Bets is the Archive panel trimmed, so it wears Archive's phone
      // layout; data-phone-screen names the screen itself.
      document.documentElement.dataset.phoneScreen = active;
      setPhoneView(active === 'mybets' ? 'archive' : active); // 1093: waits for the new screen's content
      // 888: no fighters loaded at all (between cards) lights the Board's plate.
      document.documentElement.classList.toggle('phone-no-card', (document.getElementById('tabCountAll')?.textContent || '').trim() === '0');
      for (const b of seg.querySelectorAll('button')) {
        const v = b.dataset.view;
        b.classList.toggle('on', v === active);
        const n = (document.getElementById(SEG_COUNTS[v])?.textContent || '').trim();
        const c = b.querySelector('i');
        if (c) c.textContent = /^\d+$/.test(n) ? n : '';
      }
      for (const b of bar.querySelectorAll('button')) {
        const v = b.dataset.view;
        b.classList.toggle('on', live ? v === 'live' : (v === active || (v === 'all' && BOARD_VIEWS.includes(active)) || (v === 'data' && (active === 'calibration' || active === 'archive'))));
        const t = TABS.find((x) => x.view === v);
        const c = b.querySelector('.ptb-count');
        if (t && t.count && c) { const n = (document.getElementById(t.count)?.textContent || '').trim(); c.textContent = /^\d+$/.test(n) && n !== '0' ? n : ''; }
      }
    }
    const tabs = document.querySelector('.view-tabs');
    if (tabs) new MutationObserver(sync).observe(tabs, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    const fnModal = document.getElementById('fightNightModal');
    if (fnModal) new MutationObserver(sync).observe(fnModal, { attributes: true, attributeFilter: ['class'] });
    sync();
  }
  // 890: a fighter's lean notes show two lines; a tap opens the rest.
  document.addEventListener('click', (ev) => {
    const n = ev.target.closest && ev.target.closest('.fighter-detail .lean-panel > .ctrl-noplay, .fighter-detail .lean-panel > .ctrl-overonly-note');
    if (n) n.classList.toggle('is-open');
  });
  // Slate Check is a laptop-side readiness panel; on the phone it stays folded
  // until its SLATE chip is tapped.
  document.addEventListener('click', (ev) => {
    if (ev.target.closest && ev.target.closest('#qaMiniVerdict')) document.documentElement.classList.toggle('phone-qa-open');
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildTabBar, { once: true });
  else buildTabBar();

  // ── GLOW-UP 888 · Between cards ──
  // The laptop's no-lines welcome box (#emptyState) is hidden on the phone (it
  // is all about fetching), which left the Board blank between cards. This
  // phone plate sits below All / Over / Under and shows on the Board whenever
  // no fighters are loaded (html.phone-no-card, set in sync above; phone.css
  // 888), with two jumps to what still works between cards.
  function buildBetweenCards() {
    const es = document.getElementById('emptyState');
    if (!es || document.getElementById('phoneBetweenCards')) return;
    const el = document.createElement('section');
    el.id = 'phoneBetweenCards';
    el.className = 'pbc';
    el.setAttribute('aria-label', 'Between cards');
    el.innerHTML = '<div class="pbc-radar" aria-hidden="true"><i></i><b></b></div>'
      + '<div class="pbc-kicker"><i></i>BETWEEN CARDS \u00b7 STANDING BY</div>'
      + '<h2>Waiting on the next card</h2>'
      + '<p>No lines are loaded yet. The laptop fetches them once the books post, and the board fills in here within about 15 minutes.</p>'
      + '<div class="pbc-go"><button type="button" data-pbc-go="mybets">\u{1F39F} Last card recap</button><button type="button" data-pbc-go="calibration">\u{1F4C8} Calibration</button></div>';
    const cc = document.getElementById('cardContainer');
    if (cc && cc.parentElement === es.parentElement) cc.parentElement.insertBefore(el, cc);
    else es.insertAdjacentElement('afterend', el);
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest && ev.target.closest('[data-pbc-go]'); if (!b) return;
      const v = b.getAttribute('data-pbc-go');
      const btn = v === 'mybets' ? document.querySelector('#phoneTabBar button[data-view="mybets"]') : document.querySelector(`.view-tabs .tab-btn[data-view="${v}"]`);
      if (btn) { btn.click(); window.scrollTo(0, 0); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildBetweenCards, { once: true });
  else buildBetweenCards();

  // ── GLOW-UP 909 · Picks / Parlay between cards match the Board plate ──
  // Picks and Parlay Lab render their own small "BETWEEN CARDS" plate
  // (.bc-ies, analyzer.ts) with no way forward. On the phone each one gets
  // the Board plate's sweeping radar and the same two jumps (Last card recap,
  // Calibration). Looks and navigation only.
  function dressBetweenCards(root) {
    (root || document).querySelectorAll('#cardContainer > .bc-ies:not([data-pbc])').forEach((el) => {
      el.setAttribute('data-pbc', '1');
      el.insertAdjacentHTML('afterbegin', '<div class="pbc-radar" aria-hidden="true"><i></i><b></b></div>');
      el.insertAdjacentHTML('beforeend', '<div class="pbc-go"><button type="button" data-pbc-go="mybets">\u{1F39F} Last card recap</button><button type="button" data-pbc-go="calibration">\u{1F4C8} Calibration</button></div>');
    });
  }
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('.bc-ies [data-pbc-go]'); if (!b) return;
    const v = b.getAttribute('data-pbc-go');
    const btn = v === 'mybets' ? document.querySelector('#phoneTabBar button[data-view="mybets"]') : document.querySelector(`.view-tabs .tab-btn[data-view="${v}"]`);
    if (btn) { btn.click(); window.scrollTo(0, 0); }
  });
  function watchBetweenCards() {
    const cc = document.getElementById('cardContainer'); if (!cc) return;
    dressBetweenCards();
    new MutationObserver(() => dressBetweenCards()).observe(cc, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchBetweenCards, { once: true });
  else watchBetweenCards();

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
        // 574: a panel opened from the status strip shows whole; folding it there hides what you tapped for.
        if (el.closest('#statusDrawer')) { el.classList.remove('pf-closed'); continue; }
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
  // GLOW-UP 541e: in a side-by-side fight the history titles ran to six lines
  // ("⚔️ Opp SS Scored vs Esteban Ribovics · King Green SS line 73.5"). Rename
  // them short: "SS history · 73.5" and "SS allowed · Ribovics · 73.5". Runs
  // after the fold keys are taken, so folds still match the original titles.
  const STAT_SHORT = { 'sig strikes': 'SS', 'r1 sig strikes': 'R1 SS', 'takedowns': 'TD', 'tds': 'TD', 'knockdowns': 'KD', 'kds': 'KD', 'control time': 'CTRL', 'ctrl': 'CTRL', 'fight time': 'Fight time', 'fp': 'FP', 'ss': 'SS', 'r1 ss': 'R1 SS', 'body sig strikes': 'Body SS', 'leg sig strikes': 'Leg SS', 'body ss': 'Body SS', 'leg ss': 'Leg SS' };
  const statShort = (t) => STAT_SHORT[t.trim().toLowerCase()] || t.trim();
  const surname = (n) => { const p = n.trim().split(/\s+/); const l = p[p.length - 1] || n; return p.length >= 3 && /^(jr|sr|ii|iii|iv)\.?$/i.test(l) ? p[p.length - 2] : l; };
  function shortTitles() {
    for (const h of document.querySelectorAll('.fight-pair .fighter-detail .stat-pair > .detail-panel > .detail-panel-title:not([data-short])')) {
      h.dataset.short = '1';
      const lead = [];
      for (const n of h.childNodes) { if (n.nodeType !== 3) break; lead.push(n); }
      const t = lead.map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
      if (!t) continue;
      let out = null;
      let m = t.match(/^⚔️?\s*Opp (.+?) Scored vs (.+?)(?: · .*? line (\S+))?$/);
      if (m) out = `${statShort(m[1])} allowed · ${surname(m[2])}${m[3] ? ` · ${m[3]}` : ''}`;
      else if ((m = t.match(/^(.+?) History(?: vs Line)?\s*(?:\(([^)]+)\)|([\d.:]+))?$/i))) out = `${statShort(m[1])} history${(m[2] || m[3]) ? ` · ${m[2] || m[3]}` : ''}`;
      if (!out) continue;
      h.title = t;
      const parts = out.match(/^(.+?\b(history|allowed)\b)(.*?)( · (\d+(?:[.:]\d+)?))?$/i);
      if (!parts) continue;
      h.parentElement.dataset.phoneHistoryTone = parts[2].toLowerCase() === 'allowed' ? 'allowed' : 'own';
      const span = (kind, text) => {
        const el = document.createElement('span');
        el.className = 'phh-' + kind;
        el.textContent = text;
        return el;
      };
      const [, label, , context, , value] = parts;
      const nodes = [span('label', label)];
      if (context.startsWith(' · ')) nodes.push(span('separator', ' · '), span('context', context.slice(3)));
      else if (context) nodes.push(document.createTextNode(context));
      if (value) nodes.push(span('separator', ' · '), span('value', value));
      lead[0].replaceWith(...nodes, document.createTextNode(' '));
      lead.slice(1).forEach(n => n.remove());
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
    // (GLOW-UP 541c: a stat's history and its "Opp scored" panel open together, since the
    // side-by-side fight pairs one fighter's history with the other's opponent view)
    const keys = new Set([el.dataset.pf]);
    const pair = el.parentElement && el.parentElement.classList.contains('stat-pair') ? el.parentElement : null;
    if (pair && !pair.querySelector('.ftb-panel')) for (const sib of pair.querySelectorAll(':scope > .pf-fold')) if (sib.dataset.pf) keys.add(sib.dataset.pf);
    for (const key of keys) {
      if (key !== el.dataset.pf) { folds[key] = closed; }
      for (const twin of document.querySelectorAll(`.pf-fold[data-pf="${CSS.escape(key)}"]`)) {
        if (twin === el) continue;
        twin.classList.toggle('pf-closed', closed);
        twin.querySelector('.pf-head')?.setAttribute('aria-expanded', String(!closed));
      }
    }
    if (keys.size > 1) saveFolds();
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
  // 570: My Bets opens on the card's exposure and the placed ledger; a section
  // closed there stays closed until the site reloads, like the rest.
  const BETS_OPEN = new Set(['bet-check', 'card-exposure', 'placed-ledger']); // 637: Bet Check opens too
  const betsShut = new Set();
  const onBets = () => document.documentElement.dataset.phoneScreen === 'mybets';
  const remember = (id, open) => {
    if (open) dataOpen.add(id); else dataOpen.delete(id);
    if (onBets() && BETS_OPEN.has(id)) { if (open) betsShut.delete(id); else betsShut.add(id); }
  };
  // The page closes its ⋯ menu and popovers on any tap outside them; taps the
  // phone handles itself (and stops) close them here instead.
  const POPOVERS = [['headerOverflowPanel', 'headerOverflowBtn'], ['densityPopover', 'densityTrigger'], ['sortTrendPopover', 'sortTrendTrigger']];
  function closePopovers() {
    for (const [p, t] of POPOVERS) {
      const panel = document.getElementById(p);
      if (!panel || panel.hidden) continue;
      panel.hidden = true;
      document.getElementById(t)?.setAttribute('aria-expanded', 'false');
    }
  }
  const onData = () => /^(archive|calibration)$/.test(document.documentElement.dataset.phoneView || '');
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
      const id = sec.dataset.sectionId;
      setSection(sec, dataOpen.has(id) || (onBets() && BETS_OPEN.has(id) && !betsShut.has(id)), false);
    }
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
      // 575: only the open Data tab's sections
      for (const sec of document.querySelectorAll(`${DATA_SECS}:not(.dsn-off)`)) {
        remember(sec.dataset.sectionId, open);
        setSection(sec, open, false);
      }
      return;
    }
    const sec = head.parentElement;
    const open = sec.classList.contains('collapsed');
    remember(sec.dataset.sectionId, open);
    setSection(sec, open, true);
  }, true);

  // Compact nav bar: once the large header scrolls away, a slim glass bar
  // names the screen; tapping it scrolls back to the top (the iPhone's
  // tap-the-clock gesture).
  const SCREEN_NAMES = { all: 'Fight Board', over: 'Overs', under: 'Unders', bestpicks: 'Best Picks', parlaylab: 'Parlay Lab', mybets: 'My Bets', calibration: 'Calibration', archive: 'Archive' };
  function buildNavBar() {
    if (document.getElementById('phoneNavBar')) return;
    const nav = document.createElement('button');
    nav.id = 'phoneNavBar';
    nav.type = 'button';
    nav.setAttribute('aria-label', 'Scroll to top');
    nav.innerHTML = '<span class="pnb-title"></span>';
    nav.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.body.appendChild(nav);
    const header = document.querySelector('.header');
    if (header && 'IntersectionObserver' in window) {
      new IntersectionObserver((entries) => { document.documentElement.classList.toggle('pnb-on', !entries[entries.length - 1].isIntersecting); }).observe(header);
    }
  }
  function navTitle() {
    const t = document.querySelector('#phoneNavBar .pnb-title');
    const name = SCREEN_NAMES[document.documentElement.dataset.phoneScreen || document.documentElement.dataset.phoneView] || 'UFC Analyzer';
    // an unchanged title is left alone: rewriting it is a DOM change the observer would answer
    if (t && t.textContent !== name) t.textContent = name;
  }

  // ── GLOW-UP 921: one status row for the controls ──
  // Book pills, Sort & Trend, the settings gear and the status chips (Prop
  // Radar, Slate, Learning) took four rows (~170px) above the content. They now
  // fold behind one tappable row that sums them up ("P6 28 · UD 28 · Card
  // Order · Slate 36%"). Tap it to open them; once open they tuck away again
  // when you scroll down into the content, without moving what you are reading.
  const CTL_KEY = 'phone_ctl_open_v1';
  const BOOK_SHORT = { p6: 'P6', ud: 'UD', betr: 'BT', dk: 'DK', pp: 'PP' };
  function setCtlOpen(open, keepView) {
    const row = document.getElementById('phoneCtlRow');
    if (!row) return;
    const anchorEl = keepView ? document.getElementById('cardContainer') : null;
    const before = anchorEl ? anchorEl.getBoundingClientRect().top : 0;
    document.documentElement.classList.toggle('pcr-open', open);
    row.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (anchorEl) { const shift = anchorEl.getBoundingClientRect().top - before; if (shift) window.scrollBy(0, shift); }
    try { localStorage.setItem(CTL_KEY, open ? '1' : '0'); } catch {}
  }
  function buildCtlRow() {
    if (document.getElementById('phoneCtlRow')) return;
    const top = document.querySelector('.filter-bar-top');
    if (!top) return;
    const row = document.createElement('button');
    row.id = 'phoneCtlRow';
    row.type = 'button';
    row.setAttribute('aria-label', 'Books, sort, settings and slate status');
    row.innerHTML = '<span class="pcr-books"></span><span class="pcr-sort"></span><span class="pcr-slate"></span><span class="pcr-car" aria-hidden="true">▾</span>';
    row.addEventListener('click', () => setCtlOpen(!document.documentElement.classList.contains('pcr-open'), false));
    top.insertBefore(row, top.firstChild);
    let open = false;
    try { open = localStorage.getItem(CTL_KEY) === '1'; } catch {}
    setCtlOpen(open, false);
    // Tuck the open controls away once the reader is well into the content.
    let queued = false;
    window.addEventListener('scroll', () => {
      if (queued || !document.documentElement.classList.contains('pcr-open')) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const bar = document.querySelector('.filter-bar-bottom');
        const dock = document.getElementById('statusDock');
        if (document.querySelector('#sortTrendPopover:not([hidden])') || (dock && dock.querySelector('.ss-chip[aria-expanded="true"]'))) return;
        const lowest = [bar, dock].filter((e) => e && e.offsetHeight).map((e) => e.getBoundingClientRect().bottom);
        if (lowest.length && Math.max(...lowest) < -160) setCtlOpen(false, true);
      });
    }, { passive: true });
    ctlSummary();
  }
  function ctlSummary() {
    const row = document.getElementById('phoneCtlRow');
    if (!row) return;
    const put = (sel, text, attr) => {
      const el = row.querySelector(sel);
      if (el.textContent !== text) el.textContent = text;
      el.hidden = !text;
      if (attr !== undefined && el.dataset.tone !== attr) el.dataset.tone = attr;
    };
    const books = [...document.querySelectorAll('.platform-pills-row .platform-pill.active')].map((pill) => {
      const key = Object.keys(BOOK_SHORT).find((k) => pill.classList.contains(k));
      const n = (pill.querySelector('.pill-count') || {}).textContent || '';
      return key && +n > 0 ? `${BOOK_SHORT[key]} ${n}` : '';
    }).filter(Boolean);
    put('.pcr-books', books.length ? books.join(' · ') : 'No lines yet');
    const sortEl = document.getElementById('sortTrendActiveSort');
    const ctl = document.querySelector('.filter-bar-bottom > .sort-trend-control');
    // the page hides Sort & Trend with an inline display:none before lines post
    put('.pcr-sort', sortEl && ctl && !/none/.test(ctl.getAttribute('style') || '') ? sortEl.textContent.trim() : '');
    const chip = document.querySelector('#statusStrip .ss-chip[data-pane="slate"]:not([hidden])');
    const dock = document.getElementById('statusDock');
    const v = chip && dock && !dock.hidden ? ((chip.querySelector('.ss-v') || {}).textContent || '') : '';
    const pct = /(\d+)%/.exec(v);
    put('.pcr-slate', v ? `Slate ${pct ? pct[1] + '%' : v.split('·')[0].trim()}` : '', chip ? (chip.dataset.tone || '') : '');
  }

  // Data rail (Archive / Calibration): the page lands a jump (rail chip or
  // pulse tile) for a laptop header; re-land it just under the phone's rail,
  // and keep the active chip in view. The landing never sits lower than the
  // page's scroll-spy line (88 + rail + 12), or a tall top inset would light
  // the previous section's chip.
  document.addEventListener('click', (ev) => {
    const jump = ev.target.closest && ev.target.closest('.data-subnav .dsn-chip, .data-subnav .dsn-tab, #cardContainer [data-apl-jump]');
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
      let y0 = null; let dy = 0; let t0 = 0;
      const start = (ev) => {
        if (ev.target.closest('button, a, input, select')) return;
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
        box.style.transition = 'transform .28s cubic-bezier(.32,.72,0,1)';
        if (dy > 140 || fast) {
          box.style.transform = 'translateY(100%)';
          setTimeout(() => { close.click(); box.style.transition = ''; box.style.transform = ''; }, 230);
        } else {
          box.style.transform = '';
        }
      };
      for (const el of [grab, head]) {
        el.addEventListener('touchstart', start, { passive: true });
        el.addEventListener('touchmove', move, { passive: true });
        el.addEventListener('touchend', end);
        el.addEventListener('touchcancel', end);
      }
    }
  }

  // ── GLOW-UP 612: alerts on this phone ──
  // The laptop sends a notification (Line Watch on a bet you hold, a fight whose
  // lines all went, a slip that cashed or busted, and (614) fight night live: the
  // fight up next, a leg in or gone, each fight's results, one leg left) through the Worker's push routes;
  // web/sw.js shows it. On iPhone that works only from the Home Screen app, and
  // the permission prompt has to come straight from a tap, so "Turn on" asks first
  // and does the rest after. The sheet says which of those steps is missing.
  const IOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const keyBytes = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  const post = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'X-Sync-Key': localStorage.getItem(KEY_LS) || '', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${path}: http ${r.status}`);
    return r.json();
  };
  async function pushSub() {
    if (!('serviceWorker' in navigator)) return null;
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
  }
  /** 'on' | 'off' | 'home' (iPhone, not opened from the Home Screen) | 'denied' | 'unsupported' */
  async function pushState() {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    if (!('PushManager' in window) || !('Notification' in window)) return IOS && !standalone() ? 'home' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    try { return (await pushSub()) && Notification.permission === 'granted' ? 'on' : 'off'; } catch { return 'off'; }
  }
  async function pushOn() {
    const perm = await Notification.requestPermission(); // first: iPhone wants it straight from the tap
    if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const { key } = await api('/api/push/key');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
    await post('/api/push/subscribe', { subscription: sub.toJSON(), label: IOS ? 'iPhone' : 'phone' });
    return 'on';
  }
  async function pushOff() {
    const sub = await pushSub();
    if (!sub) return 'off';
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    await post('/api/push/unsubscribe', { endpoint }).catch(() => {});
    return 'off';
  }
  async function pushTest() {
    const sub = await pushSub();
    if (!sub) return false;
    const r = await post('/api/push/send', { only: sub.endpoint, messages: [{ title: 'UFC Analyzer', body: 'Test alert. Line Watch on your bets, fights that look off and fight night as it happens will show up like this.', tag: 'test', url: '/#line-watch' }] });
    return r.sent > 0;
  }

  const ALERT_TEXT = {
    on: 'Alerts are on for this phone.',
    off: 'Alerts are off for this phone.',
    home: 'On iPhone, alerts only work from the Home Screen app. In Safari, tap Share, then Add to Home Screen. Open UFC Analyzer from your Home Screen and come back here.',
    denied: 'Notifications are blocked for UFC Analyzer. Turn them on in Settings › Notifications › UFC Analyzer, then come back here.',
    unsupported: 'This browser can’t show alerts. On iPhone, add UFC Analyzer to your Home Screen and open it from there.',
  };
  // 614: the live fight night alerts can be switched off here (the laptop reads
  // phone_alert_prefs_v1 from the outbox); slips cashed or busted keep coming.
  const PREFS_KEY = 'phone_alert_prefs_v1';
  const readPrefs = async () => ((await window.chrome.storage.local.get([PREFS_KEY]))[PREFS_KEY] || {});
  async function paintAlerts(sheet, state, note) {
    sheet.querySelector('.pa-state').textContent = note || ALERT_TEXT[state] || '';
    sheet.dataset.state = state;
    const pref = sheet.querySelector('.pa-pref');
    pref.hidden = state !== 'on';
    try { pref.querySelector('input').checked = (await readPrefs()).live !== false; } catch { /* leave it as drawn */ }
    const acts = sheet.querySelector('.pa-actions');
    acts.innerHTML = state === 'on'
      ? '<button type="button" data-pa="test">Send a test alert</button><button type="button" data-pa="off" class="pa-quiet">Turn off</button>'
      : state === 'off' ? '<button type="button" data-pa="on">Turn on alerts</button>' : '';
  }
  async function openAlerts() {
    let sheet = document.getElementById('phoneAlerts');
    if (!sheet) {
      sheet = document.createElement('div');
      sheet.id = 'phoneAlerts';
      sheet.hidden = true;
      sheet.innerHTML = `<div class="pa-card" role="dialog" aria-modal="true" aria-label="Alerts on this phone">
        <div class="pa-title"><svg class="lic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18a3 3 0 0 0 6 0M5 16c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7z"/></svg> Alerts on this phone</div>
        <ul class="pa-what">
          <li><b>Bets you hold</b> Line Watch: a line pulled, money moving against you, or the line moving past your number</li>
          <li><b>Fight looks off</b> every book pulled a fighter’s lines</li>
          <li><b>Fight night</b> a slip cashes or busts</li>
          <li><b>Fight night live</b> your fight is up next, a leg is in or gone on the official count, each fight’s results, one leg left on a slip</li>
        </ul>
        <div class="pa-state" role="status"></div>
        <label class="pa-pref" hidden><input type="checkbox" checked><span><b>Fight night live</b>Turn off to keep only slips cashed or busted on fight night.</span></label>
        <div class="pa-actions"></div>
        <button type="button" class="pa-done" data-pa="done">Done</button>
      </div>`;
      document.body.appendChild(sheet);
      sheet.querySelector('.pa-pref input').addEventListener('change', async (ev) => {
        const on = ev.target.checked;
        try {
          await window.chrome.storage.local.set({ [PREFS_KEY]: { ...(await readPrefs()), live: on, at: Date.now() } });
          sheet.querySelector('.pa-state').textContent = on ? 'Fight night live alerts are on. The laptop picks this up on its next sync.' : 'Fight night live alerts are off. You’ll still hear when a slip cashes or busts.';
        } catch (e) { console.warn('[phone] alert prefs', e); ev.target.checked = !on; }
      });
      sheet.addEventListener('click', async (ev) => {
        if (ev.target === sheet) { sheet.hidden = true; return; }
        const b = ev.target.closest('button[data-pa]');
        if (!b) return;
        const what = b.dataset.pa;
        if (what === 'done') { sheet.hidden = true; return; }
        sheet.querySelectorAll('.pa-actions button').forEach((x) => { x.disabled = true; });
        try {
          if (what === 'on') {
            const st = await pushOn();
            await paintAlerts(sheet, st, st === 'on' ? 'Alerts are on for this phone. Send a test to see one.' : null);
            window.__ufcPhone?.alertsChanged?.();
          } else if (what === 'off') {
            await paintAlerts(sheet, await pushOff());
            window.__ufcPhone?.alertsChanged?.();
          } else if (what === 'test') {
            const ok = await pushTest();
            await paintAlerts(sheet, 'on', ok ? 'Test sent. It should show up in a few seconds.' : 'The test didn’t go out. Turn alerts off and on again.');
          }
        } catch (e) {
          console.warn('[phone] alerts', e);
          await paintAlerts(sheet, await pushState(), 'That didn’t work. Check your connection and try again.');
        }
      });
    }
    sheet.hidden = false;
    await paintAlerts(sheet, await pushState());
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

  // GLOW-UP 570: on an open fight, a sideways swipe steps to the next (swipe
  // left) or previous (swipe right) fight, through the header's own buttons.
  // A panel that scrolls sideways keeps its swipe.
  let swipe = null;
  document.addEventListener('touchstart', (ev) => {
    swipe = null;
    if (ev.touches.length !== 1 || !ev.target.closest) return;
    const pair = ev.target.closest('#cardContainer > .fight-pair');
    if (!pair || !pair.querySelector(':scope > .fighter-row.expanded')) return;
    for (let n = ev.target; n && n !== pair; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 2 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return;
    }
    const t = ev.touches[0];
    swipe = { pair, x: t.clientX, y: t.clientY, at: Date.now() };
  }, { passive: true });
  document.addEventListener('touchend', (ev) => {
    const s = swipe; swipe = null;
    if (!s || !ev.changedTouches[0]) return;
    const dx = ev.changedTouches[0].clientX - s.x, dy = ev.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5 || Date.now() - s.at > 700) return;
    const head = s.pair.previousElementSibling;
    head?.querySelector(`.fgh-step[data-step="${dx < 0 ? '1' : '-1'}"]`)?.click();
  }, { passive: true });

  // Tapping the tab you are on scrolls that screen to the top (iOS tab bars do).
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

  const openBoardLines = new Set();
  function foldBoardLines(strip) {
    const row = strip.closest('#cardContainer > .fight-pair > .fighter-row');
    const key = row?.dataset.name;
    if (!key) return;
    const extra = [...strip.querySelectorAll(':scope > .line-cell:not(.pf-dup)')].slice(4);
    if (!extra.length) return;
    extra.forEach(cell => cell.classList.add('pf-extra-line'));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'pf-more-lines';
    function paint() {
      const expanded = openBoardLines.has(key);
      strip.classList.toggle('pf-lines-open', expanded);
      toggle.setAttribute('aria-expanded', String(expanded));
      const label = expanded ? 'Show fewer lines' : `+${extra.length} more lines`;
      toggle.textContent = label;
      toggle.setAttribute('aria-label', `${label} for ${key}`);
    }
    toggle.addEventListener('click', ev => {
      ev.stopPropagation();
      if (openBoardLines.has(key)) openBoardLines.delete(key);
      else openBoardLines.add(key);
      paint();
    });
    extra[0].before(toggle);
    paint();
  }

  // Equal lines share a chip. Keep best/worst badges and separate lines whose
  // price, method, or available side makes them different.
  function mergeLines() {
    for (const strip of document.querySelectorAll('.fighter-main > .platform-lines:not([data-pf-merged])')) {
      strip.dataset.pfMerged = '1';
      const groups = new Map();
      for (const c of strip.querySelectorAll(':scope > .line-cell')) {
        if (c.matches('.mov-cell, .one-sided') || c.querySelector('.ud-priced, .side-only')) continue;
        const stat = [...c.querySelectorAll('.line-platform > span:not(.line-source-tag)')].map((x) => x.textContent.trim()).join(' ');
        const val = c.querySelector('.line-value')?.textContent.trim();
        if (!stat || !val) continue;
        const k = stat + '|' + val;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(c);
      }
      for (const cells of groups.values()) {
        if (cells.length < 2) continue;
        const keep = cells.find((c) => c.matches('.best-line, .worst-line')) || cells[0];
        const books = document.createElement('div');
        books.className = 'pf-books';
        for (const c of cells) {
          const tag = c.querySelector('.line-source-tag');
          if (tag) books.appendChild(tag.cloneNode(true));
          if (c !== keep) c.classList.add('pf-dup');
        }
        keep.classList.add('pf-merged');
        keep.insertBefore(books, keep.querySelector('.line-platform'));
      }
      foldBoardLines(strip);
    }
  }

  let pfQueued = false;
  function pfTick() {
    pfQueued = false;
    applyFolds();
    shortTitles();
    mergeLines();
    foldMovers();
    foldDataScreen();
    navTitle();
    ctlSummary();
    centerRailChip();
    sheetGestures();
  }
  const pfQueue = () => { if (pfQueued) return; pfQueued = true; requestAnimationFrame(pfTick); };
  function installPhoneSearch() {
    const palette = document.getElementById('cmdPalette');
    const field = document.getElementById('cmdPaletteInput');
    const list = document.getElementById('cmdPaletteResults');
    const header = field?.closest('.cmd-palette-input-wrap');
    if (!palette || !header || !list) return;

    header.querySelector('.cmd-palette-icon').innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>';
    header.insertAdjacentHTML('beforeend',
      '<button type="button" class="cmd-phone-clear" aria-label="Clear query" hidden><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>'
      + '<button type="button" class="cmd-phone-close">Close</button>');
    const clear = header.querySelector('.cmd-phone-clear');
    clear.addEventListener('pointerdown', (event) => event.preventDefault());
    clear.addEventListener('click', () => {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus();
    });
    header.querySelector('.cmd-phone-close').addEventListener('click', () => {
      field.blur();
      palette.click();
    });

    list.insertAdjacentHTML('afterend',
      '<div class="cmd-phone-status"><span class="cmd-phone-count" role="status"></span>'
      + '<span class="cmd-phone-meter" aria-hidden="true"><span class="cmd-phone-track"><i></i></span><span class="cmd-phone-caption"></span></span></div>');
    const count = palette.querySelector('.cmd-phone-count');
    const meter = palette.querySelector('.cmd-phone-meter');
    const fill = meter.querySelector('i');
    const caption = meter.querySelector('.cmd-phone-caption');
    const updateMeter = () => {
      const max = list.scrollHeight - list.clientHeight;
      meter.hidden = max <= 1;
      if (meter.hidden) return;
      fill.style.width = Math.min(100, (list.scrollTop + list.clientHeight) / list.scrollHeight * 100) + '%';
      caption.textContent = max - list.scrollTop <= 1 ? 'End of results' : 'More below';
    };
    const refreshRows = () => {
      const titles = list.querySelectorAll('.cmd-item-name');
      const query = field.value.trim().toLowerCase();
      clear.hidden = !field.value;
      count.textContent = titles.length + (titles.length === 1 ? ' result' : ' results');
      // Highlight displayed text only; keyword matches and result order are unchanged.
      if (query) for (const title of titles) {
        const label = title.textContent;
        const at = label.toLowerCase().indexOf(query);
        if (at < 0) continue;
        const mark = document.createElement('mark');
        mark.textContent = label.slice(at, at + query.length);
        title.replaceChildren(label.slice(0, at), mark, label.slice(at + query.length));
      }
      updateMeter();
    };
    list.addEventListener('scroll', updateMeter, { passive: true });
    new ResizeObserver(updateMeter).observe(list);
    new MutationObserver(refreshRows).observe(list, { childList: true });
    refreshRows();

    // The iPhone keyboard can shrink or move the visual viewport without resizing the layout viewport.
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateViewport = () => {
      if (palette.classList.contains('is-hidden')) return;
      palette.style.setProperty('--cmd-vv-height', viewport.height + 'px');
      palette.style.setProperty('--cmd-vv-top', viewport.offsetTop + 'px');
      palette.classList.toggle('cmd-phone-keyboard', window.innerHeight - viewport.height > 100);
    };
    viewport.addEventListener('resize', updateViewport);
    viewport.addEventListener('scroll', updateViewport);
    field.addEventListener('focus', updateViewport);
  }
  // ── 1093 · a screen's phone layout switches with its content ──
  // phone.css styles each screen through html[data-phone-view]. Flipping that
  // attribute restyles everything on the page, and the page's render of the new
  // screen only lands a frame later, so the OLD screen was restyled for the new
  // one first: ~2 s of frozen phone leaving My Bets for the Board (laptop-speed
  // test), ~0.3 s leaving the Board, for a screen about to be thrown away. Now a
  // switch that leaves or enters a non-board screen holds the attribute until the
  // page replaces #cardContainer's content (the skeleton or the new screen), and
  // sets it in the same microtask, before that frame is drawn. The old screen
  // keeps its own layout until it goes, exactly as it looked before. A fallback
  // timer sets it anyway if the page never replaces the content.
  let pendingPhoneView = null, pendingPhoneTimer = 0;
  function applyPendingView() {
    clearTimeout(pendingPhoneTimer);
    if (pendingPhoneView === null) return;
    const v = pendingPhoneView;
    pendingPhoneView = null;
    if (document.documentElement.dataset.phoneView !== v) document.documentElement.dataset.phoneView = v;
  }
  function setPhoneView(v) {
    const root = document.documentElement;
    const cur = root.dataset.phoneView;
    if (cur === v) { pendingPhoneView = null; clearTimeout(pendingPhoneTimer); return; }
    if (!cur || (BOARD_VIEWS.includes(cur) && BOARD_VIEWS.includes(v))) { pendingPhoneView = null; clearTimeout(pendingPhoneTimer); root.dataset.phoneView = v; return; }
    if (pendingPhoneView === v) return; // already waiting; don't push the fallback back
    pendingPhoneView = v;
    clearTimeout(pendingPhoneTimer);
    pendingPhoneTimer = setTimeout(applyPendingView, 250);
  }

  // ── 1093 · plain classes for the :has() rules that sat on <html> ──
  // phone.css asked :has() of <html> itself (the Best Picks tray moving the
  // back-to-top button) and read the inline style attribute inside a :has()
  // (the Line Movers caret). Either one made the
  // browser restyle the WHOLE page after every added element or inline style
  // change: measured ~0.15 s on the board and ~0.7 s on My Bets each time, many
  // times per tab switch. These classes state the same facts and the CSS reads
  // them instead, with the same specificity. Worked out in the same microtask as
  // the change (mutation observers run before the frame is drawn), so the look
  // never lags a frame behind.
  const flip = (el, cls, on) => { if (el && el.classList.contains(cls) !== on) el.classList.toggle(cls, on); };
  let watchedMovers = null;
  const attrWatch = new MutationObserver(() => syncHasStandIns());
  function syncHasStandIns() {
    const root = document.documentElement;
    // :has(.bp-slate-tray) / :has(.bp-slate-tray .bps-body), read only on Best Picks
    // (the only screen whose rules use them; the attribute change re-runs this).
    if (root.dataset.phoneView === 'bestpicks') {
      flip(root, 'phone-bp-tray', !!document.querySelector('.bp-slate-tray'));
      flip(root, 'phone-bp-tray-body', !!document.querySelector('.bp-slate-tray .bps-body'));
    }
    // #lineMovementSummary:has(> #movementSummaryBody[style*="none"])
    const movers = document.getElementById('movementSummaryBody');
    const box = document.getElementById('lineMovementSummary');
    flip(box, 'mvs-shut', !!(movers && box && movers.parentElement === box && (movers.getAttribute('style') || '').includes('none')));
    // The style attribute that fact reads, watched where it lives (re-aimed if the page replaces it).
    if (movers !== watchedMovers) {
      attrWatch.disconnect();
      watchedMovers = movers;
      if (movers) attrWatch.observe(movers, { attributes: true, attributeFilter: ['style'] });
    }
  }

  function start538() {
    buildNavBar();
    buildCtlRow();
    installPhoneSearch();
    syncHasStandIns();
    // 1093: Data and My Bets sections are folded the moment the page inserts them,
    // not on the next animation frame. Waiting a frame let the browser style and lay
    // out every section first (the parlay ledger alone is ~45,000 elements), about
    // 2.5 s on My Bets, only to hide most of it straight after. A mutation observer
    // runs before the frame is drawn, so the closed sections are never drawn at all.
    // Same folds, same order; only the timing changes.
    new MutationObserver((records) => {
      if (pendingPhoneView !== null) {
        const cc = document.getElementById('cardContainer');
        if (cc && records.some((r) => r.target === cc)) applyPendingView();
      }
      foldDataScreen(); syncHasStandIns(); pfQueue();
    }).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(() => { syncHasStandIns(); pfQueue(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-phone-view'] });
    let railQueued = false;
    window.addEventListener('scroll', () => {
      if (railQueued) return; railQueued = true;
      requestAnimationFrame(() => { railQueued = false; centerRailChip(); });
    }, { passive: true });
    pfQueue();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start538, { once: true });
  else start538();

  // ── GLOW-UP 554: bets placed on the phone reach the laptop ──
  // Each write to a placed ledger is diffed against what the page last held,
  // item by item and field by field (the settle code edits records in place),
  // and posted to the Worker's outbox. The laptop applies the same ops to its
  // own storage, so a field the laptop changed meanwhile (a grade, a stake) is
  // kept unless the phone changed that same field. Until the laptop's next
  // snapshot carries them, outbox entries are laid over the snapshot here, so
  // a reload still shows the bet. Posts that fail wait in localStorage.
  // (615) breakdown_links_v1: YouTube breakdown links per card, merged item by item like bets.
  const BET_KEYS = ['parlay_placed_v1', 'best_picks_placed_v1', 'breakdown_links_v1'];
  // GLOW-UP 556d: the settings the phone's buttons change (a scratched fighter,
  // a Ready-check ACK, a name fix) go through the same outbox as one whole value
  // each; the laptop keeps the newest. Only keys written by a tap belong here: a
  // key the page rewrites by itself would send the phone's older copy back.
  // Same list as SETTING_KEYS in src/services/cloud-sync.ts and web/worker.js.
  // (614) phone_alert_prefs_v1: the alerts sheet's Fight night live switch.
  const SETTING_KEYS = ['cancelled_fighters', 'qa_acked_v1', 'name_aliases_user_v1', 'card_week_autopilot_v1', 'phone_alert_prefs_v1'];
  // Background actions the laptop can run for the phone: GRADE / VOID / FIX ALL on
  // stuck rows, (556f) starting Card week, and (578) reloading the extension.
  // (556i's PUSH_NOW is posted by the pill itself, above.)
  // (596) ⚖ judges' scores for a round spread leg.
  // (658) GRADE_LIVE: the Fight night window's ⚡ GRADE NOW.
  // (721) RUN_PREDICTIONS: the Predictions panel's ⚡ GENERATE ON LAPTOP.
  // (866) REPAIR_CACHE: Archive's ⟳ Repair from Cache, run on the laptop.
  const MSG_TYPES = ['RESOLVE_STUCK', 'RUN_CARD_WEEK', 'RELOAD_EXTENSION', 'SET_ROUND_SPREAD', 'GRADE_LIVE', 'RUN_PREDICTIONS', 'REPAIR_CACHE'];
  const PENDING_LS = 'ufc_phone_bets_pending';
  const betBase = Object.create(null);
  const snapBets = () => { for (const k of [...BET_KEYS, ...SETTING_KEYS]) { betBase[k] = JSON.stringify(store[k] ?? null); tagKey(k); } };
  // 1114: which version of a ledger each record came from. The store hands the page its
  // own objects, and a packet replaces a key with new ones, so a record object the page
  // writes back can be traced to the copy it was read from. verOf[k] goes up each time a
  // packet changes k; a page write keeps the version (it was built on the current copy).
  const verOf = Object.create(null);
  let verSeq = 0;
  const tagOf = new WeakMap();
  function eachItem(v, fn) {
    if (!v || typeof v !== 'object') return;
    for (const c of Object.values(v)) {
      if (!c || typeof c !== 'object') continue;
      for (const x of Array.isArray(c) ? c : Object.values(c)) if (x && typeof x === 'object') fn(x);
    }
  }
  function tagKey(k) {
    const v = store[k];
    if (!v || typeof v !== 'object') return;
    const ver = verOf[k] || 0;
    tagOf.set(v, ver);
    if (BET_KEYS.includes(k)) eachItem(v, (x) => tagOf.set(x, ver));
  }
  // A write that still holds a record from before the laptop's last change to the key.
  function holdsOlder(k, v) {
    const cur = verOf[k] || 0;
    let old = false;
    eachItem(v, (x) => { const t = tagOf.get(x); if (t !== undefined && t < cur) old = true; });
    return old;
  }
  const itemsOf = (c) => {
    const m = new Map();
    if (Array.isArray(c)) { for (const x of c) if (x && x.id != null) m.set(String(x.id), x); }
    else if (c && typeof c === 'object') { for (const [k, v] of Object.entries(c)) m.set(k, v); }
    return m;
  };
  function diffBets(before, after) {
    const ops = [];
    const a = before && typeof before === 'object' ? before : {};
    const b = after && typeof after === 'object' ? after : {};
    for (const ev of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const arr = Array.isArray(b[ev] ?? a[ev]);
      const was = itemsOf(a[ev]); const now = itemsOf(b[ev]);
      for (const [id, x] of now) {
        const old = was.get(id);
        if (!old) { ops.push({ ev, id, arr, set: x }); continue; }
        const set = {}; const unset = [];
        for (const f of Object.keys(x)) if (JSON.stringify(x[f]) !== JSON.stringify(old[f])) set[f] = x[f];
        for (const f of Object.keys(old)) if (!(f in x)) unset.push(f);
        if (Object.keys(set).length || unset.length) ops.push({ ev, id, arr, set, unset });
      }
      for (const id of was.keys()) if (!now.has(id)) ops.push({ ev, id, arr, del: true });
    }
    return ops;
  }
  // Same rules as applyPhoneOps in src/services/cloud-sync.ts.
  function applyBets(all, ops) {
    const out = all && typeof all === 'object' ? { ...all } : {};
    for (const op of ops) {
      const c = out[op.ev];
      if (op.arr) {
        const list = Array.isArray(c) ? [...c] : [];
        const i = list.findIndex((x) => x && String(x.id) === op.id);
        if (op.del) { if (i >= 0) list.splice(i, 1); }
        else if (i >= 0) { const n = { ...list[i], ...op.set }; for (const f of op.unset || []) delete n[f]; list[i] = n; }
        else if (!op.unset) list.unshift({ ...op.set, id: op.set && op.set.id != null ? op.set.id : op.id }); // 1110: see applyPhoneOps
        if (list.length) out[op.ev] = list; else delete out[op.ev];
      } else {
        const obj = c && typeof c === 'object' && !Array.isArray(c) ? { ...c } : {};
        if (op.del) delete obj[op.id];
        else { const n = { ...(obj[op.id] || {}), ...op.set }; for (const f of op.unset || []) delete n[f]; obj[op.id] = n; }
        if (Object.keys(obj).length) out[op.ev] = obj; else delete out[op.ev];
      }
    }
    return out;
  }
  const pendingBets = () => { try { return JSON.parse(localStorage.getItem(PENDING_LS) || '[]'); } catch { return []; } };
  const savePending = (list) => { try { localStorage.setItem(PENDING_LS, JSON.stringify(list)); } catch { /* full: the post still went or will alert */ } };
  // 1114: entries a packet says the laptop's data already holds (`landed`) are left
  // out; `only` limits it to the keys a packet brought in.
  function overlayEntries(box, only) {
    const list = Array.isArray(box) ? box : [];
    const seen = new Set(list.map((e) => e && e.oid));
    for (const e of [...list, ...pendingBets().filter((e) => !seen.has(e.oid))]) {
      if (!e || landed.has(e.oid) || (only && !only.includes(e.key))) continue;
      if (BET_KEYS.includes(e.key)) store[e.key] = applyBets(store[e.key], e.ops);
      else if (SETTING_KEYS.includes(e.key) && e.ops[0] && e.ops[0].whole) {
        if (e.ops[0].value == null) delete store[e.key]; else store[e.key] = e.ops[0].value;
      }
    }
  }
  async function overlayOutbox() {
    let box = [];
    try { box = await api('/api/outbox'); lastBox = box; } catch { /* offline: the snapshot is all there is */ }
    overlayEntries(box, null);
    snapBets();
  }
  // 1114: a packet changed a ledger or setting under the page. Most writes are built on
  // what the page just read, and go as they are: a deletion, or a change back to what a
  // field held before, is the edit. But the page may still hold a copy from before the
  // packet (the Best Picks placed list, the breakdown links), and writing that back would
  // look like the phone undoing the laptop's grade or deleting the slip it just logged.
  // A write that holds a record from an older copy (holdsOlder) is compared with each
  // version of the last 10 minutes too, and only what differs from all of them is sent
  // and kept here: the edit itself, never the older copy's leftovers.
  const OLD_BASE_MS = 10 * 60000;
  const oldBases = Object.create(null);
  const recentBases = (k) => (oldBases[k] = (oldBases[k] || []).filter((b) => Date.now() - b.at < OLD_BASE_MS));
  function rebase(k) {
    const now = JSON.stringify(store[k] ?? null);
    if (now === betBase[k]) return false; // what the page already had: nothing new to show
    const list = recentBases(k);
    if (betBase[k] !== undefined) list.push({ json: betBase[k], at: Date.now() });
    if (list.length > 3) list.shift();
    betBase[k] = now;
    return true;
  }
  // Ops two diffs agree on: the same item, the same fields, the same values.
  function commonOps(a, b) {
    const byId = new Map(b.map((op) => [`${op.ev}\u0001${op.id}`, op]));
    const out = [];
    for (const op of a) {
      const o = byId.get(`${op.ev}\u0001${op.id}`);
      if (!o) continue;
      if (op.del || o.del) { if (op.del && o.del) out.push(op); continue; }
      if (!('unset' in op) && !('unset' in o)) { out.push(op); continue; } // new in both: a new item
      const set = {};
      for (const f of Object.keys(op.set || {})) if (o.set && f in o.set) set[f] = op.set[f];
      const unset = (op.unset || []).filter((f) => (o.unset || []).includes(f));
      if (Object.keys(set).length || unset.length) out.push({ ev: op.ev, id: op.id, arr: op.arr, set, unset });
    }
    return out;
  }
  let flushing = false;
  async function flushBets() {
    if (flushing) return;
    flushing = true;
    try {
      let list = pendingBets();
      let sent = 0;
      while (list.length) {
        const r = await fetch('/api/outbox', {
          method: 'POST',
          headers: { 'X-Sync-Key': localStorage.getItem(KEY_LS) || '', 'Content-Type': 'application/json' },
          body: JSON.stringify(list[0]),
        }).catch(() => null);
        if (!r || !r.ok) { pill(`⚠ ${list.length} change${list.length === 1 ? '' : 's'} not sent yet · tap to retry`, () => void flushBets()); return; }
        list = pendingBets().filter((e) => e.oid !== list[0].oid);
        savePending(list);
        sent++;
      }
      // 573: only after something went; on every open it hid the sync age.
      if (manifest && sent) pill('✓ Sent · saves at next sync', syncNow);
    } finally { flushing = false; }
  }
  function queueEntry(key, ops) {
    const oid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    savePending([...pendingBets(), { oid, key, ops }]);
    void flushBets();
  }
  // Returns false for a stale echo, which isn't stored either.
  function queueWhole(k, v) {
    const now = JSON.stringify(v ?? null);
    if (now === betBase[k]) return true;
    // 1114: the object of a copy from before the laptop's last change, written back unchanged.
    const t = v && typeof v === 'object' ? tagOf.get(v) : undefined;
    if (t !== undefined && t < (verOf[k] || 0) && recentBases(k).some((b) => b.json === now)) return false;
    betBase[k] = now;
    queueEntry(k, [{ whole: true, value: v ?? null }]);
    return true;
  }
  // Returns what to store: what the page wrote, or for a write built on an older copy,
  // the current copy with only the edit laid on it.
  function queueBets(k, v) {
    let ops = diffBets(JSON.parse(betBase[k] ?? 'null'), v);
    let keep = v;
    if (ops.length && holdsOlder(k, v)) {
      for (const b of recentBases(k)) { if (!ops.length) break; ops = commonOps(ops, diffBets(JSON.parse(b.json ?? 'null'), v)); }
      keep = applyBets(store[k], ops);
    }
    betBase[k] = JSON.stringify(keep ?? null);
    if (ops.length) queueEntry(k, ops);
    return keep;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && pendingBets().length) void flushBets(); });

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
        for (const [k, v] of Object.entries(items || {})) {
          if (manifest && BET_KEYS.includes(k)) { store[k] = clone(queueBets(k, v)); tagKey(k); continue; }
          if (manifest && SETTING_KEYS.includes(k) && !queueWhole(k, v)) continue;
          store[k] = clone(v);
          if (SETTING_KEYS.includes(k)) tagKey(k);
        }
      }, cb);
    },
    remove(keys, cb) {
      const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : [];
      return wrap(async () => { await ready; for (const k of list) { if (manifest && BET_KEYS.includes(k)) queueBets(k, null); else if (manifest && SETTING_KEYS.includes(k)) queueWhole(k, null); delete store[k]; } }, cb);
    },
    clear(cb) { return wrap(async () => { await ready; for (const k of Object.keys(store)) delete store[k]; }, cb); },
    getBytesInUse(_k, cb) { return wrap(async () => { await ready; return manifest ? manifest.bytes : 0; }, cb); },
  };
  const noopEvent = { addListener() {}, removeListener() {}, hasListener() { return false; } };
  window.chrome = {
    storage: {
      local,
      // Never fired for the page's own writes, as in dev/chrome-shim.js: the page
      // reacts to its own writes by writing again, which loops forever without the
      // background in between. 1114: fired for keys a packet from the laptop changed.
      onChanged: {
        addListener(fn) { if (typeof fn === 'function') changeListeners.add(fn); },
        removeListener(fn) { changeListeners.delete(fn); },
        hasListener(fn) { return changeListeners.has(fn); },
      },
    },
    runtime: {
      id: 'ufc-phone',
      lastError: undefined,
      getURL: (p) => '/' + String(p || '').replace(/^\//, ''),
      sendMessage(msg, cb) {
        // 556d: a stuck-row fix goes to the laptop, which runs it on its next pull.
        let res;
        if (manifest && msg && MSG_TYPES.includes(msg.type)) { queueEntry('__msg', [{ msg }]); res = { ok: true, fixed: 0, queued: true }; }
        if (typeof cb === 'function') { setTimeout(() => cb(res), 0); return undefined; }
        return Promise.resolve(res);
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
