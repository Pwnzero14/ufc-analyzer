// ── UFC Analyzer phone site: Cloudflare Worker (GLOW-UP 532) ─────────────────
// Static files (the analyzer page + phone shim, built by web/build.mjs) are
// served from ./public by Cloudflare before this code runs. This code only
// answers /api/*, and every /api call must carry the SYNC_KEY secret.
//
// The laptop extension (src/services/cloud-sync.ts) uploads one gzipped
// storage snapshot as numbered parts, then commits it; the commit points
// `current` at the new snapshot and deletes every older part.
//
//   PUT  /api/part?id=&i=   raw gzip bytes of part i      (laptop)
//   POST /api/commit        {id, parts, bytes, exportedAt, keyCount} (laptop)
//   GET  /api/manifest      the committed snapshot's manifest        (phone)
//   GET  /api/part?id=&i=   one part                                  (phone)
//
// GLOW-UP 554: bets placed on the phone. The phone posts each change to the
// placed ledgers as an outbox entry; the laptop pulls the outbox, writes the
// changes into its own storage, and acks them on its next commit, which is the
// first snapshot that carries them.
//
//   POST /api/outbox        {key, ops}                  (phone)
//   GET  /api/outbox        every entry not yet acked   (laptop and phone)
//
// GLOW-UP 556e: the weekly study loop in the cloud reads the snapshot with a
// separate STUDY_KEY that opens GET /api/manifest and /api/part only.
//
// GLOW-UP 556h: the fight night tracker's summary, small and replaced whole.
//
//   PUT  /api/live          the tracker summary            (laptop, after a live settle)
//   GET  /api/live          the latest summary             (phone, while the tracker is open)
//
// GLOW-UP 612: alerts on the phone (Web Push, web/push.js; the phone's web/sw.js shows them).
//
//   GET  /api/push/key          the site's public push key, made on first use   (phone)
//   POST /api/push/subscribe    {subscription, label}                          (phone)
//   POST /api/push/unsubscribe  {endpoint}                                     (phone)
//   GET  /api/push/status?endpoint=   is this phone signed up                  (phone)
//   POST /api/push/send         {messages: [{title, body, tag, url}], only?}   (laptop; the phone's test)
// GLOW-UP 616: GET/PUT /api/bd    breakdown notes, status and leans (laptop puts, phone gets)
//
// PASS 787: the weekly cloud copy of the line archive (line_history_archive_v1,
// which the snapshot leaves out). Its own parts; the newest ARCH_KEEP copies stay.
//
//   PUT  /api/archive/part?id=&i=   raw gzip bytes of part i                   (laptop)
//   POST /api/archive/commit        {id, parts, bytes, exportedAt, cards, points} (laptop)
//   GET  /api/archive/manifest      {copies: [...]}, newest first              (laptop, study key)
//   GET  /api/archive/part?id=&i=   one part                                    (laptop, study key)

import { vapidKeys, sendPush } from './push.js';

const ID_RE = /^[a-z0-9]{6,32}$/;
const PUSH_SUBS_MAX = 10;
const clip = (v, n) => String(v ?? '').slice(0, n);
// GLOW-UP 556d: the phone's settings (whole values) and stuck-row fixes ('__msg')
// ride the same outbox. Same lists as web/phone-shim.js and src/services/cloud-sync.ts.
const OUTBOX_KEYS = new Set(['parlay_placed_v1', 'best_picks_placed_v1', 'breakdown_links_v1',
  'cancelled_fighters', 'qa_acked_v1', 'name_aliases_user_v1', 'card_week_autopilot_v1', 'phone_alert_prefs_v1', '__msg']);
const OUTBOX_MAX = 300;
// 589: parts expire after 30 days; the laptop commits a new snapshot far sooner.
const PART_TTL_S = 30 * 86400;
// 787: weekly line archive copies kept (about a month). Committed parts never expire.
const ARCH_KEEP = 4;

function sameKey(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    // GLOW-UP 556e: STUDY_KEY (optional, set by npm run phone:study-key) can only
    // read the snapshot, so the cloud study loop never holds the phone's key.
    const given = req.headers.get('X-Sync-Key');
    const readOnly = req.method === 'GET' && ['/api/manifest', '/api/part', '/api/archive/manifest', '/api/archive/part'].includes(url.pathname);
    const studyOk = readOnly && !!env.STUDY_KEY && sameKey(given, env.STUDY_KEY);
    if (!studyOk && (!env.SYNC_KEY || !sameKey(given, env.SYNC_KEY))) {
      return json({ error: 'wrong key' }, 401);
    }
    const kv = env.UFC_DATA;

    if (url.pathname === '/api/manifest' && req.method === 'GET') {
      const m = await kv.get('current', 'json');
      return m ? json(m) : json({ error: 'nothing synced yet' }, 404);
    }

    if (url.pathname === '/api/part') {
      const id = url.searchParams.get('id') || '';
      const i = Number(url.searchParams.get('i'));
      if (!ID_RE.test(id) || !Number.isInteger(i) || i < 0 || i > 50) return json({ error: 'bad part' }, 400);
      const key = `snap:${id}:${i}`;
      if (req.method === 'PUT') {
        const buf = await req.arrayBuffer();
        // 589: a part that never gets committed (an upload cut short, or one
        // overtaken by a newer push) expires instead of being swept by a commit.
        await kv.put(key, buf, { expirationTtl: PART_TTL_S });
        return json({ ok: true, bytes: buf.byteLength });
      }
      if (req.method === 'GET') {
        const buf = await kv.get(key, 'arrayBuffer');
        if (!buf) return json({ error: 'missing part' }, 404);
        // Parts never change once written, so the phone may cache them.
        return new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=604800, immutable' } });
      }
    }

    // ── PASS 787 · line archive copies ──
    if (url.pathname === '/api/archive/manifest' && req.method === 'GET') {
      return json({ copies: (await kv.get('archive_copies', 'json')) || [] });
    }
    if (url.pathname === '/api/archive/part') {
      const id = url.searchParams.get('id') || '';
      const i = Number(url.searchParams.get('i'));
      if (!ID_RE.test(id) || !Number.isInteger(i) || i < 0 || i > 50) return json({ error: 'bad part' }, 400);
      const key = `arch:${id}:${i}`;
      if (req.method === 'PUT') {
        const buf = await req.arrayBuffer();
        await kv.put(key, buf);
        return json({ ok: true, bytes: buf.byteLength });
      }
      if (req.method === 'GET') {
        const buf = await kv.get(key, 'arrayBuffer');
        if (!buf) return json({ error: 'missing part' }, 404);
        return new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=604800, immutable' } });
      }
    }
    if (url.pathname === '/api/archive/commit' && req.method === 'POST') {
      const m = await req.json().catch(() => null);
      if (!m || !ID_RE.test(m.id) || !Number.isInteger(m.parts) || m.parts < 1 || m.parts > 50) return json({ error: 'bad commit' }, 400);
      for (let i = 0; i < m.parts; i++) {
        if (!(await kv.get(`arch:${m.id}:${i}`, 'arrayBuffer'))) return json({ error: `part ${i} missing` }, 409);
      }
      const copy = { id: m.id, parts: m.parts, bytes: Number(m.bytes) || 0, exportedAt: clip(m.exportedAt, 40), cards: Number(m.cards) || 0, points: Number(m.points) || 0, committedAt: new Date().toISOString() };
      const list = ((await kv.get('archive_copies', 'json')) || []).filter((c) => c && c.id !== m.id);
      list.unshift(copy);
      list.sort((a, b) => String(b.exportedAt).localeCompare(String(a.exportedAt)));
      const keep = list.slice(0, ARCH_KEEP);
      await kv.put('archive_copies', JSON.stringify(keep));
      for (const old of list.slice(ARCH_KEEP)) {
        if (!ID_RE.test(String(old.id)) || !Number.isInteger(old.parts)) continue;
        for (let i = 0; i < old.parts; i++) await kv.delete(`arch:${old.id}:${i}`);
      }
      return json({ ok: true, kept: keep.length });
    }

    if (url.pathname === '/api/outbox') {
      const box = (await kv.get('outbox', 'json')) || [];
      if (req.method === 'GET') return json(box);
      if (req.method === 'POST') {
        const e = await req.json().catch(() => null);
        if (!e || !OUTBOX_KEYS.has(e.key) || !Array.isArray(e.ops) || !e.ops.length || !ID_RE.test(String(e.oid || ''))) return json({ error: 'bad entry' }, 400);
        // A retry of an entry that already landed is a no-op.
        if (!box.some((x) => x.oid === e.oid)) {
          box.push({ oid: e.oid, ts: Date.now(), key: e.key, ops: e.ops });
          await kv.put('outbox', JSON.stringify(box.slice(-OUTBOX_MAX)));
        }
        return json({ ok: true });
      }
    }

    // GLOW-UP 616: breakdown notes, transcript status and leans, sent by the laptop
    // as soon as they change, so the phone shows them without waiting for the
    // next full snapshot (those are kept 15 minutes apart for KV's write limit).
    if (url.pathname === '/api/bd') {
      if (req.method === 'GET') {
        const bd = await kv.get('bd', 'json');
        return bd ? json(bd) : json({ error: 'nothing yet' }, 404);
      }
      if (req.method === 'PUT') {
        const text = await req.text();
        if (text.length > 512 * 1024) return json({ error: 'too big' }, 413);
        let bd = null;
        try { bd = JSON.parse(text); } catch { /* checked below */ }
        if (!bd || typeof bd !== 'object' || bd.v !== 1) return json({ error: 'bad breakdowns' }, 400);
        await kv.put('bd', text);
        return json({ ok: true });
      }
    }

    if (url.pathname === '/api/live') {
      if (req.method === 'GET') {
        const live = await kv.get('live', 'json');
        return live ? json(live) : json({ error: 'nothing live yet' }, 404);
      }
      if (req.method === 'PUT') {
        const text = await req.text();
        if (text.length > 256 * 1024) return json({ error: 'too big' }, 413);
        let live = null;
        try { live = JSON.parse(text); } catch { /* checked below */ }
        if (!live || typeof live !== 'object' || live.v !== 1) return json({ error: 'bad summary' }, 400);
        await kv.put('live', text);
        return json({ ok: true });
      }
    }

    if (url.pathname === '/api/commit' && req.method === 'POST') {
      const m = await req.json().catch(() => null);
      if (!m || !ID_RE.test(m.id) || !Number.isInteger(m.parts) || m.parts < 1 || m.parts > 50) return json({ error: 'bad commit' }, 400);
      for (let i = 0; i < m.parts; i++) {
        if (!(await kv.get(`snap:${m.id}:${i}`, 'arrayBuffer'))) return json({ error: `part ${i} missing` }, 409);
      }
      const manifest = { id: m.id, parts: m.parts, bytes: m.bytes, exportedAt: m.exportedAt, keyCount: m.keyCount, committedAt: new Date().toISOString() };
      // 589: two pushes can overlap (Sync now, a reload and the timed push on a
      // card night). Each commit used to delete every other snapshot's parts,
      // including a newer upload still in flight, which then committed a
      // manifest whose parts were gone: the phone got 404s and kept old data.
      // Now a commit only replaces an older snapshot and deletes only the one it
      // replaces; uncommitted parts expire on their own.
      const prev = await kv.get('current', 'json');
      if (prev && prev.id !== m.id && String(prev.exportedAt || '') > String(m.exportedAt || '')) return json({ ok: true, stale: true });
      await kv.put('current', JSON.stringify(manifest));
      if (Array.isArray(m.ack) && m.ack.length) {
        const box = (await kv.get('outbox', 'json')) || [];
        const left = box.filter((x) => !m.ack.includes(x.oid));
        if (left.length !== box.length) await kv.put('outbox', JSON.stringify(left));
      }
      if (prev && prev.id !== m.id && Number.isInteger(prev.parts)) {
        for (let i = 0; i < prev.parts; i++) await kv.delete(`snap:${prev.id}:${i}`);
      }
      return json({ ok: true });
    }

    // ── GLOW-UP 612 · phone alerts ──
    if (url.pathname.startsWith('/api/push/')) {
      const subs = () => kv.get('push_subs', 'json').then((v) => (Array.isArray(v) ? v : []));
      if (url.pathname === '/api/push/key' && req.method === 'GET') {
        return json({ key: (await vapidKeys(kv)).publicKey });
      }
      if (url.pathname === '/api/push/status' && req.method === 'GET') {
        const list = await subs();
        const ep = url.searchParams.get('endpoint') || '';
        return json({ on: !!ep && list.some((x) => x.endpoint === ep), count: list.length });
      }
      if (url.pathname === '/api/push/subscribe' && req.method === 'POST') {
        const b = await req.json().catch(() => null);
        const sub = b && b.subscription;
        if (!sub || !/^https:\/\//.test(String(sub.endpoint || '')) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return json({ error: 'bad subscription' }, 400);
        const list = (await subs()).filter((x) => x.endpoint !== sub.endpoint);
        list.push({ endpoint: sub.endpoint, keys: { p256dh: clip(sub.keys.p256dh, 200), auth: clip(sub.keys.auth, 100) }, label: clip(b.label || 'phone', 40), at: Date.now() });
        await kv.put('push_subs', JSON.stringify(list.slice(-PUSH_SUBS_MAX)));
        return json({ ok: true, count: Math.min(list.length, PUSH_SUBS_MAX) });
      }
      if (url.pathname === '/api/push/unsubscribe' && req.method === 'POST') {
        const b = await req.json().catch(() => null);
        const list = await subs();
        const left = list.filter((x) => x.endpoint !== String(b && b.endpoint || ''));
        if (left.length !== list.length) await kv.put('push_subs', JSON.stringify(left));
        return json({ ok: true, count: left.length });
      }
      if (url.pathname === '/api/push/send' && req.method === 'POST') {
        const b = await req.json().catch(() => null);
        const messages = (Array.isArray(b && b.messages) ? b.messages : []).slice(0, 5).map((m) => ({
          title: clip(m && m.title, 120) || 'UFC Analyzer',
          body: clip(m && m.body, 400),
          tag: clip(m && m.tag, 64) || undefined,
          url: /^\/(?!\/)/.test(String(m && m.url || '')) ? clip(m.url, 200) : '/', // this site only
        }));
        if (!messages.length) return json({ error: 'no messages' }, 400);
        let list = await subs();
        if (b.only) list = list.filter((x) => x.endpoint === b.only);
        if (!list.length) return json({ ok: true, sent: 0, subs: 0 });
        const keys = await vapidKeys(kv);
        const subject = `https://${url.host}`;
        let sent = 0;
        const gone = new Set();
        const errors = [];
        for (const sub of list) {
          for (const m of messages) {
            try {
              const st = await sendPush(sub, m, keys, subject);
              if (st >= 200 && st < 300) sent++;
              else if (st === 404 || st === 410) { gone.add(sub.endpoint); break; }
              else errors.push(st);
            } catch (e) { errors.push(String(e && e.message || e).slice(0, 80)); }
          }
        }
        if (gone.size) {
          const all = await subs();
          await kv.put('push_subs', JSON.stringify(all.filter((x) => !gone.has(x.endpoint))));
        }
        return json({ ok: true, sent, subs: list.length, removed: gone.size, errors: errors.slice(0, 5) });
      }
    }

    return json({ error: 'not found' }, 404);
  },
};
