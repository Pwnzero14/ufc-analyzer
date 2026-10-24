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

const ID_RE = /^[a-z0-9]{6,32}$/;
// GLOW-UP 556d: the phone's settings (whole values) and stuck-row fixes ('__msg')
// ride the same outbox. Same lists as web/phone-shim.js and src/services/cloud-sync.ts.
const OUTBOX_KEYS = new Set(['parlay_placed_v1', 'best_picks_placed_v1',
  'cancelled_fighters', 'qa_acked_v1', 'name_aliases_user_v1', 'card_week_autopilot_v1', '__msg']);
const OUTBOX_MAX = 300;
// 589: parts expire after 30 days; the laptop commits a new snapshot far sooner.
const PART_TTL_S = 30 * 86400;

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
    const readOnly = req.method === 'GET' && (url.pathname === '/api/manifest' || url.pathname === '/api/part');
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

    return json({ error: 'not found' }, 404);
  },
};
