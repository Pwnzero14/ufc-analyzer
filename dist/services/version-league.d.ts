export interface VlRow {
    v: number;
    card: string;
    label: string;
    at: number;
    key: string;
    lean: 'over' | 'under';
    hit: boolean;
}
export interface VlTally {
    hit: number;
    n: number;
}
export interface VlVersion {
    v: number;
    cards: string[];
    all: VlTally;
    over: VlTally;
    under: VlTally;
}
export interface VlDuel {
    from: number;
    to: number;
    cards: number;
    shared: number;
    differ: number;
    oldRight: number;
    newRight: number;
}
export interface VlFlag {
    v: number;
    prev: number;
    kind: 'duel' | 'rate';
    text: string;
}
export interface VersionLeague {
    versions: VlVersion[];
    duels: VlDuel[];
    flag: VlFlag | null;
}
export declare function versionLeague(rows: VlRow[]): VersionLeague;
//# sourceMappingURL=version-league.d.ts.map