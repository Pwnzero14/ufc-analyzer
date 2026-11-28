export interface SlipImageLeg {
    name: string;
    dir: string;
    line: number | null;
    stat: string;
    opponent?: string | null;
}
export interface SlipImageGroup {
    book: string;
    label: string;
    legs: SlipImageLeg[];
}
export interface SlipImageSpec {
    title: string;
    event?: string;
    date?: string;
    groups: SlipImageGroup[];
}
/** The slip as a canvas, 2x for a crisp paste. */
export declare function drawSlipImage(spec: SlipImageSpec): Promise<HTMLCanvasElement>;
/** Copies the slip as a PNG; downloads it when the clipboard won't take an image.
 *  Resolves to what happened, for the caller's toast. */
export declare function copySlipImage(spec: SlipImageSpec): Promise<'copied' | 'downloaded'>;
//# sourceMappingURL=slip-image.d.ts.map