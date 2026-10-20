// GLOW-UP 556j — Backup tidy-up.
// Downloads gets a full storage copy every day (ufc-auto-backup-…) plus one per
// 💾 Backup and Card week (ufc-storage-backup-…). This keeps:
//   · the newest of each kind,
//   · everything from the last two days,
//   · one per card: the last backup taken before the card started, which holds
//     that card's full week of line moves and everything before it,
// and deletes the rest. Only files Chrome downloaded and still knows about are
// touched (chrome.downloads), so a backup moved out of Downloads is never seen.
// The plan is pure so it can be checked without Chrome.

export const BACKUP_TIDY_KEY = 'backup_tidy_v1';
export interface BackupTidySetting { on?: boolean; lastAt?: number; lastRemoved?: number; lastBytes?: number }

export type BackupKind = 'auto' | 'manual';
export interface BackupFile { id: number; name: string; kind: BackupKind; at: number; bytes: number }
export interface BackupCard { ts: number; label: string }
export interface BackupTidyPlan { keep: Array<BackupFile & { why: string }>; remove: BackupFile[] }

const NAME_RE = /^ufc-(auto-backup-\d+rec-\d{4}-\d{2}-\d{2}|storage-backup-\d{4}-\d{2}-\d{2}T[\d-]+Z)(?: ?\(\d+\))?\.json$/i;
const RECENT_MS = 2 * 86_400_000;
// A card's backups are the ones taken before 4 PM on its day (US cards start
// later); a backup on fight night or after belongs to the next card.
const CARD_CUTOFF_MS = 16 * 3_600_000;

/** 'auto' or 'manual' for a backup's file name or full path, else null. */
export function backupKindOf(path: string): BackupKind | null {
  const base = String(path || '').split(/[\\/]/).pop() || '';
  const m = base.match(NAME_RE);
  if (!m) return null;
  return m[1].toLowerCase().startsWith('auto') ? 'auto' : 'manual';
}

export function planBackupTidy(files: BackupFile[], cards: BackupCard[], now = Date.now()): BackupTidyPlan {
  const sorted = files.slice().sort((a, b) => b.at - a.at);
  const why = new Map<number, string>();
  const keep = (f: BackupFile | undefined, reason: string): void => { if (f && !why.has(f.id)) why.set(f.id, reason); };
  keep(sorted.find(f => f.kind === 'auto'), 'NEWEST DAILY');
  keep(sorted.find(f => f.kind === 'manual'), 'NEWEST');
  for (const f of sorted) if (now - f.at < RECENT_MS) keep(f, 'LAST 2 DAYS');
  const cuts = cards.slice().sort((a, b) => a.ts - b.ts);
  for (const c of cuts) {
    const before = c.ts + CARD_CUTOFF_MS;
    const prev = cuts.filter(x => x.ts < c.ts).pop();
    const after = prev ? prev.ts + CARD_CUTOFF_MS : -Infinity;
    keep(sorted.find(f => f.at < before && f.at >= after), `BEFORE ${c.label}`);
  }
  return {
    keep: sorted.filter(f => why.has(f.id)).map(f => ({ ...f, why: why.get(f.id) as string })),
    remove: sorted.filter(f => !why.has(f.id)),
  };
}
