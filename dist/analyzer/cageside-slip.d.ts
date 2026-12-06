export interface CageLeg {
    fighter: string;
    stat: string;
    label: string;
    pick: string;
    dir: string;
    line: number | null;
    actual: number | null;
    numerical: boolean;
    outcome: 'hit' | 'miss' | 'pending' | 'void';
    /** Readable side ("OVER", "YES", "MOST") and market ("SS", "Decision"). */
    side?: string;
    market?: string;
    /** Hand-grade button HTML from the ledger, when this leg takes a tap. */
    grade?: string;
    /** How many of this card's slips carry the same leg. */
    shared?: number;
    /** Extra ledger controls for the leg (the round-spread judges button). */
    tools?: string;
    /** The model's projection on the live card, as printed, with its tooltip (GLOW-UP 1090). */
    proj?: {
        shown: string;
        tip: string;
    };
}
export declare function cagesideSlip(book: string, label: string, legs: CageLeg[], voided: boolean, bookStatus?: string, awaitingBook?: boolean): string;
export declare function handleCagesideClick(_e: MouseEvent): void;
/** A book's ink, the colour its slips and ticket rows are edged in (GLOW-UP 1089). */
export declare function bookInk(book: string): string;
//# sourceMappingURL=cageside-slip.d.ts.map