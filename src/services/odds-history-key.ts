// MODEL v100 (11-27, his pick after the v99 merges): find a fighter's closing-odds history
// when the books spell his name differently from UFCStats. src/data/odds-history.ts is
// keyed by sensesKey of the UFCStats spelling, and sensesKey drops a hyphen or an
// apostrophe without leaving a space. So a book's "Waldo Cortes-Acosta" (waldo cortesacosta)
// missed the file's "waldo cortes acosta", and a book's "Kai Kara France" missed the file's
// "kai karafrance". 14 of the 1,918 book spellings in the prop archive missed this way on
// 11-27, which left the role swing reads (v93, v94, v95) silent for those fighters. A name
// the key misses now matches on its letters alone; no two fighters in the file share them.
import { sensesKey } from './senses.js';

export type OddsRows = Array<[number, number | null]>;
export interface OddsFile { fighters: Record<string, OddsRows> }

const byLetters = new WeakMap<OddsFile, Map<string, OddsRows | null>>();
const letters = (k: string): string => k.replace(/[^a-z]/g, '');

/** His rows in the closing-odds file: by sensesKey first, then by the name's letters alone
 *  (a letters key two fighters share matches neither). Undefined when he isn't in it. */
export function oddsHistoryRows(file: OddsFile, name: string): OddsRows | undefined {
  const k = sensesKey(name);
  const direct = file.fighters[k];
  if (direct) return direct;
  let idx = byLetters.get(file);
  if (!idx) {
    idx = new Map();
    for (const [key, rows] of Object.entries(file.fighters)) {
      const l = letters(key);
      idx.set(l, idx.has(l) ? null : rows);
    }
    byLetters.set(file, idx);
  }
  const l = letters(k);
  return l ? idx.get(l) ?? undefined : undefined;
}
