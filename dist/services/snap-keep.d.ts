type Snap = Record<string, any>;
/** The card a save belongs to: its event plus the card's day when stamped (676+), else
 *  the event alone (older saves are keyed on the save day, `event|YYYY-MM-DD`). */
export declare function snapCardId(s: Snap | null | undefined): string;
/** `list` newest first, as the save functions build it. Keeps the newest `recent` saves
 *  as they are, then one closing save per older card (two when it has no cardDate), up to
 *  `maxCards` cards in all. Saves it cannot place on a card are kept only inside `recent`. */
export declare function keepSnapshots<T extends Snap>(list: T[], recent: number, maxCards?: number): T[];
export {};
//# sourceMappingURL=snap-keep.d.ts.map