// ── 688 · CHANGED SINCE YOU LOOKED (audit II, Q5) ───────────────────────────
// Each device remembers the leans it last showed (localStorage, so the laptop and
// the phone each keep their own). On the next open, a fighter whose FP, SS, R1 SS,
// TD, FT or CTRL lean switched side, or moved 5+ points of confidence, gets a gold
// ◆ CHANGED chip naming each change. The page keeps the baseline it opened with, so
// the chips stay put until the next open; the remembered leans refresh once a
// minute while the page is visible. Display only.

export const LEAN_SEEN_KEY = 'ufc_lean_seen_v1';
export const SEEN_STATS = ['fp', 'ss', 'ss_r1', 'td', 'ft', 'ctrl'] as const;
export const CONF_STEP = 5;

/** side 'o' / 'u', confidence 0-100. */
export type SeenLean = [side: 'o' | 'u', conf: number];
export type SeenFighter = Partial<Record<string, SeenLean>>;
export interface SeenStore { at: number; f: Record<string, SeenFighter> }
export interface LeanChange { stat: string; from: SeenLean; to: SeenLean | null; flipped: boolean }

export function readSeen(): SeenStore | null {
  try {
    const raw = globalThis.localStorage?.getItem(LEAN_SEEN_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SeenStore;
    return s && typeof s === 'object' && s.f && typeof s.f === 'object' ? s : null;
  } catch { return null; }
}

/** Saves the leans shown now, keeping fighters not on this read (another card's). */
export function writeSeen(cur: Record<string, SeenFighter>, now: number = Date.now()): void {
  try {
    const prev = readSeen();
    const f = { ...(prev?.f || {}), ...cur };
    // Keep the newest 600 fighters' worth.
    const keys = Object.keys(f);
    if (keys.length > 600) for (const k of keys.slice(0, keys.length - 600)) delete f[k];
    globalThis.localStorage?.setItem(LEAN_SEEN_KEY, JSON.stringify({ at: now, f }));
  } catch { /* storage full or blocked: no chips next time */ }
}

/** What changed for one fighter since the baseline (nothing for a fighter it never saw). */
export function leanChanges(base: SeenFighter | undefined, cur: SeenFighter): LeanChange[] {
  if (!base) return [];
  const out: LeanChange[] = [];
  for (const st of SEEN_STATS) {
    const a = base[st];
    if (!a) continue;
    const b = cur[st] ?? null;
    if (!b) { out.push({ stat: st, from: a, to: null, flipped: true }); continue; }
    if (a[0] !== b[0]) out.push({ stat: st, from: a, to: b, flipped: true });
    else if (Math.abs(a[1] - b[1]) >= CONF_STEP) out.push({ stat: st, from: a, to: b, flipped: false });
  }
  return out;
}
