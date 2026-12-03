// What's New · the seen marker, safe from a repeated id.
//
// Each device remembers the newest note it has shown and opens What's New with the notes
// above it. It used to remember the id alone, and ids are picked by hand in parallel PRs,
// so two notes could share one (834, 866, 964 and 965 each did by 11-27). A device that
// had shown the older of the two then read the marker as the newer one and skipped it.
// Notes are only ever added at the top, so a note's place counted from the oldest never
// changes: id@place names one note even when its id repeats.
//
// Pure: the analyzer passes the list and what the device stored.

export interface WnEntryLike { id: string; title?: string }

/** The pass badge is compact; seen markers still use the full id. */
export function whatsNewBadge(id: string): string {
  return id.length <= 4 ? id : 'NOTE';
}

/** The marker for the note at index i (the newest by default): its id and its place from the oldest. */
export function whatsNewKey(list: readonly WnEntryLike[], i = 0): string | null {
  const e = list[i];
  return e ? `${e.id}@${list.length - i}` : null;
}

/** Index of the newest note the device has shown, or -1 when nothing it stored is in the list.
 *  `key` is the id@place marker, `legacyId` the id alone that older builds stored. */
export function whatsNewSeenIndex(list: readonly WnEntryLike[], key: string | null | undefined, legacyId?: string | null): number {
  const at = key ? key.lastIndexOf('@') : -1;
  const id = key && at > 0 ? key.slice(0, at) : (legacyId || key || null);
  if (key && at > 0) {
    const place = Number(key.slice(at + 1));
    const i = list.length - place;
    if (Number.isInteger(place) && i >= 0 && i < list.length && list[i].id === id) return i;
  }
  // A marker from an older build, or a list that changed below the marker: the first note
  // with that id, which is how the marker was always read before.
  return id ? list.findIndex(e => e.id === id) : -1;
}

/** The notes the device hasn't shown: every note above its marker, or above `firstBase`
 *  when it has no marker in the list (a first run). */
export function whatsNewUnseenFrom<T extends WnEntryLike>(list: readonly T[], key: string | null | undefined, legacyId: string | null | undefined, firstBase: string): T[] {
  let i = whatsNewSeenIndex(list, key, legacyId);
  if (i < 0) i = list.findIndex(e => e.id === firstBase);
  return i < 0 ? list.slice() : list.slice(0, i);
}

/** The ids two or more notes share, newest first. */
export function whatsNewRepeats(list: readonly WnEntryLike[]): string[] {
  const n = new Map<string, number>();
  for (const e of list) n.set(e.id, (n.get(e.id) || 0) + 1);
  return [...n].filter(([, c]) => c > 1).map(([id]) => id);
}

/** Ids already repeated before the marker could tell repeats apart. Their notes stay as
 *  they are (new ids would list four old notes as new in `npm run update`); any other
 *  repeat is flagged by `npm run build` and fails dev/test-whats-new.mjs. */
export const WHATS_NEW_OLD_REPEATS: readonly string[] = ['834', '866', '964', '965'];
