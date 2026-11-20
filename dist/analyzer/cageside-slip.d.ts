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
}
export declare function cagesideSlip(book: string, label: string, legs: CageLeg[], voided: boolean): string;
export declare function handleCagesideClick(e: MouseEvent): void;
//# sourceMappingURL=cageside-slip.d.ts.map