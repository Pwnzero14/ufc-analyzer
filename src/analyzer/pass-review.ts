export type PassGroup = 'review' | 'wait' | 'skip';
export type PassSide = 'over' | 'under';
type PassReason = 'side-blocked' | 'model-split' | 'no-line' | 'thin-history' | 'no-read' | 'no-edge';
type Read = {
  side: PassSide | null;
  line?: number;
  removedSide?: PassSide;
  blockedSide?: PassSide;
  noLeanRecorded: boolean;
};
type Evidence = {
  offer: { line: number; canTake: Record<PassSide, boolean> } | null;
  read: Read | null;
  measured: number;
};
export type Pass = { group: PassGroup; reason: PassReason; side?: PassSide };

/** Display-only triage. A read never carries over to another book's number. */
export function classifyPass({offer, read, measured}: Evidence): Pass | null {
  if (!offer) return { group: 'wait', reason: 'no-line' };
  const matched = read?.line != null && Math.abs(read.line - offer.line) < 1e-6 ? read : null;
  if (read?.line != null && !matched) return { group: 'wait', reason: 'no-read' };
  if (matched?.side) {
    return offer.canTake[matched.side] ? null
      : { group: 'review', reason: 'side-blocked', side: matched.side };
  }
  if (matched?.blockedSide && !offer.canTake[matched.blockedSide]) {
    return { group: 'review', reason: 'side-blocked', side: matched.blockedSide };
  }
  if (matched?.removedSide) {
    return { group: 'review', reason: 'model-split', side: matched.removedSide };
  }
  if (measured < 3) return { group: 'wait', reason: 'thin-history' };
  if (matched?.noLeanRecorded) return { group: 'skip', reason: 'no-edge' };
  return { group: 'wait', reason: 'no-read' };
}
