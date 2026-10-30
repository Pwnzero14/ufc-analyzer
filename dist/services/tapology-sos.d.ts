export declare const SOS_KEY = "tapology_sos_v1";
export declare const SOS_LIST_URL = "https://www.tapology.com/fightcenter?group=ufc&schedule=upcoming";
/** One division's rankings; its page links to the others. Each list runs deep (60+ names). */
export declare const SOS_RANKINGS_URL = "https://www.tapology.com/rankings/ufc/ultimate-fighting-championship-mens-featherweight-145-pounds";
export declare const SOS_MAX_RANKINGS = 16;
/** Once a day is plenty: the score only moves when someone fights. */
export declare const SOS_REFRESH_MS: number;
export declare const SOS_MAX_PROFILES = 30;
export interface SosFighter {
    name: string;
    url: string;
    sos: number;
    from: 'event' | 'profile' | 'list';
}
export interface SosStore {
    v: 1;
    source: string;
    fetchedAt: number;
    /** The analyzer's card (event|date) this was read for. */
    cardKey: string;
    event?: {
        title: string;
        url: string;
    };
    fighters: SosFighter[];
    /** What the reader saw, so a miss can be fixed without asking for the page. */
    diag?: string[];
}
export type SosTier = 'elite' | 'strong' | 'average' | 'soft';
export declare const SOS_TIERS: Array<{
    tier: SosTier;
    min: number;
    label: string;
    text: string;
}>;
export declare function sosTier(sos: number): (typeof SOS_TIERS)[number];
export declare function isSosStore(v: unknown): v is SosStore;
export declare function sosCardKey(card: {
    event?: string;
    date?: string;
} | null | undefined): string;
/** Lower case, no accents, no quoted nickname, letters and spaces only. */
export declare function sosNorm(name: string): string;
/** Same fighter: full name, or same last name and first initial. */
export declare function sosSameName(a: string, b: string): boolean;
/** The card's Tapology event among the listed ones: UFC number, then the headliners' names. */
export declare function sosPickEvent(links: Array<{
    href: string;
    text: string;
}>, card: {
    event?: string;
    fighters?: Array<{
        f1: string;
        f2: string;
    }>;
}): {
    href: string;
    text: string;
} | null;
export interface SosPageRead {
    title: string;
    url: string;
    ready: boolean;
    label: boolean;
    events: Array<{
        href: string;
        text: string;
    }>;
    /** Other UFC division rankings pages this page links to. */
    rankings: string[];
    links: Array<{
        href: string;
        name: string;
    }>;
    found: Array<{
        href: string;
        name: string;
        sos: number;
    }>;
    sample?: string;
}
/**
 * Runs inside the Tapology tab (chrome.scripting.executeScript), so it must not
 * touch anything outside itself.
 */
export declare function readTapologySos(): SosPageRead;
//# sourceMappingURL=tapology-sos.d.ts.map