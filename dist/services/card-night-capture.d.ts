export declare const CAPTURE_DB = "ufc_card_capture";
export interface CapturedPage {
    id?: number;
    url: string;
    at: number;
    /** 'html' for pages, 'image' for scorecard images (data: URL in body). */
    type: 'html' | 'image';
    hash: string;
    body: string;
}
export interface CaptureFile {
    __ufcCardCapture: true;
    version: 1;
    exportedAt: string;
    cards: Array<{
        event: string;
        date: string;
        url?: string;
    }>;
    pages: CapturedPage[];
}
/** The pages worth keeping: a card's UFCStats event and fight pages, ufc.com's
 *  scorecards list, its scorecards articles and their images. Not fighter pages
 *  (thousands of history reads that say nothing about card night). */
export declare function captureWanted(url: string): boolean;
type CardRef = {
    event: string;
    date: string;
    url?: string;
};
/** A card's date as local midnight. UFCStats writes "October 24, 2026" (or "Oct. 4, 2026",
 *  whose period V8 won't parse); an ISO date works too. */
export declare function cardDayMs(date: string): number;
/** Whether now is inside a card's window (its date read as local midnight). */
export declare function inCaptureWindow(cards: CardRef[], now?: number): boolean;
/** Keep a copy of a page the laptop just read, if it's a card-night page, inside
 *  a card's window, and different from the last copy of the same address. A Blob
 *  is a scorecard image (whatever host serves it), kept without the address check. */
export declare function capturePage(url: string, body: string | Blob): Promise<void>;
/** Everything kept, oldest first, for the download. */
export declare function exportCapture(): Promise<CaptureFile>;
export {};
//# sourceMappingURL=card-night-capture.d.ts.map