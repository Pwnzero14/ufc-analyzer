/** Display-only triage. A read never carries over to another book's number. */
export function classifyPass({ offer, read, measured }) {
    if (!offer)
        return { group: 'wait', reason: 'no-line' };
    const matched = read?.line != null && Math.abs(read.line - offer.line) < 1e-6 ? read : null;
    if (read?.line != null && !matched)
        return { group: 'wait', reason: 'no-read' };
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
    if (measured < 3)
        return { group: 'wait', reason: 'thin-history' };
    if (matched?.noLeanRecorded)
        return { group: 'skip', reason: 'no-edge' };
    return { group: 'wait', reason: 'no-read' };
}
//# sourceMappingURL=pass-review.js.map