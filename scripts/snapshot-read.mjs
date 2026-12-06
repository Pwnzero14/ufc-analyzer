// ── PASS 1114 · reading the phone site's snapshot ───────────────────────────
// Since 1114 the laptop sends a full snapshot (the base) only now and then, and change
// packets in between (web/worker.js): the manifest's `deltas` list them in order, and
// each holds only the keys that changed since the one before it. This reads the data
// the way the phone does: the base, then every packet laid over it. Used by
// dev/fetch-snapshot.mjs, scripts/snapshot-drop.mjs and the reload check in
// scripts/update.mjs.
import { gunzipSync } from 'node:zlib';

/** Changes with every base and every packet. */
export const syncSig = (m) => `${m.id}:${Array.isArray(m.deltas) && m.deltas.length ? m.deltas[m.deltas.length - 1].id : ''}`;
/** When the newest data in the manifest was synced. */
export const syncedAt = (m) => m.at || m.exportedAt;

/**
 * get(path) answers a fetch Response for a site path (with the key). `bases` (a Map,
 * optional) keeps downloaded bases by id, so a caller that checks again doesn't fetch
 * the same 2 MB twice. Returns { payload, baseGz, packets }: the backup-shaped payload
 * with every packet laid over (exportedAt = the newest change), the base's gzip bytes,
 * and how many packets went on.
 */
export async function readSnapshot(get, m, bases) {
  let baseGz = bases && bases.get(m.id);
  if (!baseGz) {
    const parts = [];
    for (let i = 0; i < m.parts; i++) parts.push(Buffer.from(await (await get(`/api/part?id=${encodeURIComponent(m.id)}&i=${i}`)).arrayBuffer()));
    baseGz = Buffer.concat(parts);
    if (bases) { bases.clear(); bases.set(m.id, baseGz); }
  }
  const payload = JSON.parse(gunzipSync(baseGz).toString('utf8'));
  if (!payload || !payload.storage) throw new Error('the snapshot has no storage');
  const chain = Array.isArray(m.deltas) ? m.deltas : [];
  let prev = '';
  for (const d of chain) {
    const p = JSON.parse(gunzipSync(Buffer.from(await (await get(`/api/delta?id=${encodeURIComponent(d.id)}`)).arrayBuffer())).toString('utf8'));
    if (!p || p.base !== m.id || String(p.prev || '') !== prev) throw new Error(`change packet ${d.seq} doesn't follow the one before it`);
    for (const [k, v] of Object.entries(p.set || {})) payload.storage[k] = v;
    for (const k of Array.isArray(p.del) ? p.del : []) delete payload.storage[k];
    prev = String(d.id);
  }
  if (chain.length) {
    payload.exportedAt = syncedAt(m);
    payload.keyCount = Object.keys(payload.storage).length;
  }
  return { payload, baseGz, packets: chain.length };
}
