import type { TranslationKey } from "../i18n";

export interface BackupEntry {
  id: string;
  createdAt: string;
  /** Literal label from the file, for a backup with nothing better to show. */
  label?: string;
  labelKey?: TranslationKey;
  labelVars?: Record<string, string | number>;
  /** The latest backup without a single Chimer file: the person's own sounds. */
  ownSounds: boolean;
  eventCount: number;
  sizeLabel: string;
  restorable: boolean;
}

export function resolveBackupLabel(
  backup: BackupEntry,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  if (backup.ownSounds) return t("backups.own");
  if (backup.labelKey) return t(backup.labelKey, backup.labelVars);
  return backup.label ?? "";
}
