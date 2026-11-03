// ── GLOW-UP 649 · THE MODEL'S RECORD ON EACH FIGHTER ────────────────────────
// Some fighters are blind spots: the model keeps leaning the wrong way on their
// SS, or nails their FT every time. Until now that lived in memory. This grades
// every lean the model held on a fighter in past cards (each card's newest
// ai-lean snapshot, at the model's own line) against the settled archive, so his
// fighter card can show "MODEL 1–4 SS" before the next lean on him is trusted.
//
//   blind    a stat with 4+ graded leans hitting 35% or less
//   strong   a stat with 4+ graded leans hitting 75% or more
//   plain    otherwise (the overall record)
// Display only: nothing here changes a lean.
//
// Pure: the analyzer hands in the snapshots, the archive and its name/event keys.

export const FR_PROP_TYPES: Record<string, string[]> = {
  fp: ['Fantasy', 'Fantasy_PP'], ss: ['SS'], ss_r1: ['SS_R1'], td: ['TD'], ft: ['FightTime'], ctrl: ['ctrl', 'Control'],
};
export const FR_STAT_LABEL: Record<string, string> = { fp: 'FP', ss: 'SS', ss_r1: 'R1 SS', td: 'TD', ft: 'FT', ctrl: 'CTRL' };
/** Graded leans on one stat before it can be called a blind spot or a strength. */
export const FR_MIN_STAT = 4;

export interface FrCell { hit: number; miss: number }
export interface FrEntry { stats: Record<string, FrCell>; cards: number; last: string }
export interface FrSummary { tone: 'blind' | 'strong' | 'plain'; stat: string | null; hit: number; miss: number; label: string; parts: string }

type Snap = { event?: unknown; eventDate?: unknown; cardDate?: unknown; capturedAt?: unknown; picks?: unknown };
type Pick = { fighter?: unknown; lean?: unknown; source?: unknown; activeLine?: unknown; activePlatform?: unknown; leans?: Record<string, { lean?: unknown; line?: unknown; platform?: unknown } | undefined> };
type Row = { event?: unknown; fighter?: unknown; propType?: unknown; result?: unknown };

/** name (as `norm` keys it) → his record, from every past card with a settled result. */
export function buildFighterRecords(snaps: unknown, archive: unknown, keyOf: (event: string) => string, norm: (name: string) => string): Map<string, FrEntry> {
  const out = new Map<string, FrEntry>();
  const rows = (Array.isArray(archive) ? archive : []) as Row[];
  const idx = new Map<string, number>();
  for (const r of rows) {
    const res = Number(r?.result);
    if (r?.result == null || !Number.isFinite(res)) continue;
    const k = `${keyOf(String(r.event || ''))}|${norm(String(r.fighter || ''))}|${String(r.propType || '')}`;
    if (!idx.has(k)) idx.set(k, res);
  }
  if (!idx.size) return out;
  // One snapshot per card: the newest.
  const byCard = new Map<string, Snap>();
  for (const s of (Array.isArray(snaps) ? snaps : []) as Snap[]) {
    const ck = keyOf(String(s?.event || ''));
    if (!ck || !Array.isArray(s?.picks)) continue;
    const prev = byCard.get(ck);
    if (!prev || String(s.capturedAt || '') > String(prev.capturedAt || '')) byCard.set(ck, s);
  }
  for (const [ck, s] of byCard) {
    for (const p of s.picks as Pick[]) {
      const name = norm(String(p?.fighter || ''));
      if (!name) continue;
      const per: Array<[string, { lean?: unknown; line?: unknown; platform?: unknown }]> = p.leans && typeof p.leans === 'object'
        ? Object.entries(p.leans).filter((e): e is [string, { lean?: unknown; line?: unknown; platform?: unknown }] => !!e[1])
        : [[String(p.source || 'fp'), { lean: p.lean, line: p.activeLine, platform: p.activePlatform }]];
      let graded = false;
      for (const [stat, l] of per) {
        const types = FR_PROP_TYPES[stat];
        if (!types || (l.lean !== 'over' && l.lean !== 'under')) continue;
        const line = Number(l.line);
        if (!Number.isFinite(line)) continue;
        const order = stat === 'fp' && /prize/i.test(String(l.platform || '')) ? ['Fantasy_PP', 'Fantasy'] : types;
        let res: number | undefined;
        for (const t of order) { res = idx.get(`${ck}|${name}|${t}`); if (res != null) break; }
        if (res == null || res === line) continue;
        const hit = l.lean === 'over' ? res > line : res < line;
        const e = out.get(name) || { stats: {}, cards: 0, last: '' };
        const c = (e.stats[stat] ||= { hit: 0, miss: 0 });
        if (hit) c.hit++; else c.miss++;
        if (!graded) { e.cards++; graded = true; const d = String(s.cardDate || s.eventDate || s.capturedAt || '').slice(0, 10); if (d > e.last) e.last = d; }
        out.set(name, e);
      }
    }
  }
  return out;
}

/** The chip's reading of one fighter's record, or null under 2 graded leans. */
export function frSummary(e: FrEntry | undefined): FrSummary | null {
  if (!e) return null;
  let hit = 0, miss = 0;
  let blind: [string, FrCell, number] | null = null, strong: [string, FrCell, number] | null = null;
  for (const [stat, c] of Object.entries(e.stats)) {
    hit += c.hit; miss += c.miss;
    const n = c.hit + c.miss;
    if (n < FR_MIN_STAT) continue;
    const r = c.hit / n;
    if (r <= 0.35 && (!blind || r < blind[2] || (r === blind[2] && n > blind[1].hit + blind[1].miss))) blind = [stat, c, r];
    if (r >= 0.75 && (!strong || r > strong[2] || (r === strong[2] && n > strong[1].hit + strong[1].miss))) strong = [stat, c, r];
  }
  if (hit + miss < 2) return null;
  const parts = Object.entries(e.stats).sort((a, b) => (b[1].hit + b[1].miss) - (a[1].hit + a[1].miss)).map(([s, c]) => `${FR_STAT_LABEL[s] || s.toUpperCase()} ${c.hit}–${c.miss}`).join(' · ');
  if (blind) return { tone: 'blind', stat: blind[0], hit: blind[1].hit, miss: blind[1].miss, label: `MODEL ${blind[1].hit}–${blind[1].miss} ${FR_STAT_LABEL[blind[0]]}`, parts };
  if (strong) return { tone: 'strong', stat: strong[0], hit: strong[1].hit, miss: strong[1].miss, label: `MODEL ${strong[1].hit}–${strong[1].miss} ${FR_STAT_LABEL[strong[0]]}`, parts };
  return { tone: 'plain', stat: null, hit, miss, label: `MODEL ${hit}–${miss}`, parts };
}
