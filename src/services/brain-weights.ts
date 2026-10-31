// ── GLOW-UP 652 · EARNED WEIGHTS FOR THE FOUR FP BRAINS ─────────────────────
// Every FP lean is checked by four brains (pace, market, historical, style). Their
// votes trim or bump its confidence, and until now each counted the same, so a
// brain that kept being wrong moved a lean as much as one that kept being right.
// From 652 each lean snapshot keeps the four brains' calls; this grades them at the
// FP lean's line against the settled archive, and each brain's vote is weighted by
// its record:
//   under BRAIN_MIN_N graded calls  weight 1 (equal, as before)
//   then  p = (hits + 15) / (n + 30)  (shrunk toward 50%)
//         weight = 1 + 8·(p − 0.5), kept between 0.4 and 1.6
// so 55% earns 1.4 and 45% drops to 0.6. A brain under 0.85 can no longer cast the
// "strong dissent" that trims a lean on its own.
//
// Pure: the analyzer hands in the snapshots, the archive and its keys.

export const FPB_KEY = 'fp_brain_weights_v1';
export const BRAIN_MIN_N = 30;
const PRIOR = 30;
const W_MIN = 0.4, W_MAX = 1.6;
export const BRAIN_DISSENT_MIN_W = 0.85;
export const FP_BRAINS = ['pace', 'market', 'historical', 'style'] as const;

export interface BrainRec { hit: number; miss: number }
export interface FpBrainWeights { v: 1; at: number; records: Record<string, BrainRec>; weights: Record<string, number> }

type Snap = { event?: unknown; capturedAt?: unknown; picks?: unknown };
type Pick = { fighter?: unknown; brains?: Array<{ m?: unknown; lean?: unknown }>; leans?: Record<string, { line?: unknown; platform?: unknown } | undefined> };
type Row = { event?: unknown; fighter?: unknown; propType?: unknown; result?: unknown };

/** Each brain's record on past cards (newest snapshot of each card, at the FP lean's line). */
export function gradeBrains(snaps: unknown, archive: unknown, keyOf: (e: string) => string, norm: (n: string) => string): Record<string, BrainRec> {
  const out: Record<string, BrainRec> = {};
  for (const b of FP_BRAINS) out[b] = { hit: 0, miss: 0 };
  const res = new Map<string, number>();
  for (const r of (Array.isArray(archive) ? archive : []) as Row[]) {
    const t = String(r?.propType || '');
    if ((t !== 'Fantasy' && t !== 'Fantasy_PP') || r.result == null || !Number.isFinite(Number(r.result))) continue;
    const k = `${keyOf(String(r.event || ''))}|${norm(String(r.fighter || ''))}|${t}`;
    if (!res.has(k)) res.set(k, Number(r.result));
  }
  const byCard = new Map<string, Snap>();
  for (const s of (Array.isArray(snaps) ? snaps : []) as Snap[]) {
    const ck = keyOf(String(s?.event || ''));
    if (!ck || !Array.isArray(s?.picks)) continue;
    const prev = byCard.get(ck);
    if (!prev || String(s.capturedAt || '') > String(prev.capturedAt || '')) byCard.set(ck, s);
  }
  for (const [ck, s] of byCard) for (const p of s.picks as Pick[]) {
    if (!Array.isArray(p?.brains) || !p.brains.length) continue;
    const fp = p.leans?.fp;
    const line = Number(fp?.line);
    if (!Number.isFinite(line)) continue;
    const name = norm(String(p.fighter || ''));
    const t = /prize/i.test(String(fp?.platform || '')) ? 'Fantasy_PP' : 'Fantasy';
    const r = res.get(`${ck}|${name}|${t}`) ?? res.get(`${ck}|${name}|${t === 'Fantasy' ? 'Fantasy_PP' : 'Fantasy'}`);
    if (r == null || r === line) continue;
    for (const b of p.brains) {
      const m = String(b?.m || '');
      if (!out[m] || (b.lean !== 'over' && b.lean !== 'under')) continue;
      if ((b.lean === 'over' ? r > line : r < line)) out[m].hit++; else out[m].miss++;
    }
  }
  return out;
}

export function brainWeight(r: BrainRec | undefined): number {
  const n = r ? r.hit + r.miss : 0;
  if (!r || n < BRAIN_MIN_N) return 1;
  const p = (r.hit + PRIOR / 2) / (n + PRIOR);
  return Math.round(Math.max(W_MIN, Math.min(W_MAX, 1 + 8 * (p - 0.5))) * 100) / 100;
}

export function brainWeights(records: Record<string, BrainRec>): Record<string, number> {
  const w: Record<string, number> = {};
  for (const b of FP_BRAINS) w[b] = brainWeight(records[b]);
  return w;
}
