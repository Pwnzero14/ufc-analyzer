export declare const BACKUP_TIDY_KEY = "backup_tidy_v1";
export interface BackupTidySetting {
    on?: boolean;
    lastAt?: number;
    lastRemoved?: number;
    lastBytes?: number;
}
export type BackupKind = 'auto' | 'manual';
export interface BackupFile {
    id: number;
    name: string;
    kind: BackupKind;
    at: number;
    bytes: number;
}
export interface BackupCard {
    ts: number;
    label: string;
}
export interface BackupTidyPlan {
    keep: Array<BackupFile & {
        why: string;
    }>;
    remove: BackupFile[];
}
/** 'auto' or 'manual' for a backup's file name or full path, else null. */
export declare function backupKindOf(path: string): BackupKind | null;
export declare function planBackupTidy(files: BackupFile[], cards: BackupCard[], now?: number): BackupTidyPlan;
//# sourceMappingURL=backup-tidy.d.ts.map