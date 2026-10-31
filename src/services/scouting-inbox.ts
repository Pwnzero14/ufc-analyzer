// ── GLOW-UP 642 · SCOUTING INBOX ────────────────────────────────────────────
// FightingStats matchup reports (PDFs) land in FIghtingStats/ in the project folder.
// The laptop's auto-update lists them into breakdowns/scouting-inbox.json each minute
// (the extension can't list a folder); the add-scouting skill records the ones it has
// turned into brain notes and scout reads in breakdowns/scouting-done.json. The
// background reads both into SCOUT_INBOX_KEY, and the analyzer says how many are new:
// "tell Claude add the scouting". Display only.

export const SCOUT_INBOX_KEY = 'scouting_inbox_v1';
export const SCOUT_INBOX_FILE = 'breakdowns/scouting-inbox.json';
export const SCOUT_DONE_FILE = 'breakdowns/scouting-done.json';

export interface InboxFile { name: string; size: number; mtime: number }
export interface DoneFile { name: string; mtime?: number }
export interface ScoutInbox { dir: string; files: InboxFile[]; fresh: InboxFile[]; doneCard?: string | null; doneAt?: string | null; at: number }

/** Reports not yet read: not in the done list, or replaced since (a newer file of the same name). */
export function inboxFresh(files: InboxFile[], done: DoneFile[]): InboxFile[] {
  const byName = new Map(done.map(d => [String(d.name).toLowerCase(), d]));
  return files.filter(f => {
    const d = byName.get(f.name.toLowerCase());
    return !d || (Number.isFinite(d.mtime) && f.mtime > Number(d.mtime) + 1000);
  });
}

/** The two files, as the background reads them, into the stored inbox (null when there's no inbox file). */
export function buildInbox(inbox: unknown, done: unknown, now = Date.now()): ScoutInbox | null {
  const i = inbox as { v?: number; dir?: string; files?: InboxFile[] } | null;
  if (!i || i.v !== 1 || !Array.isArray(i.files)) return null;
  const files = i.files.filter(f => f && typeof f.name === 'string' && Number.isFinite(f.mtime));
  const d = done as { files?: DoneFile[]; card?: string; at?: string } | null;
  const doneFiles = Array.isArray(d?.files) ? d!.files!.filter(x => x && typeof x.name === 'string') : [];
  return { dir: String(i.dir || 'FIghtingStats'), files, fresh: inboxFresh(files, doneFiles), doneCard: d?.card ?? null, doneAt: d?.at ?? null, at: now };
}

/** A signature that ignores `at`, so storage is only written when something changed. */
export const inboxSig = (x: ScoutInbox | null): string => (x ? JSON.stringify([x.dir, x.files, x.fresh.map(f => f.name), x.doneCard, x.doneAt]) : '');
