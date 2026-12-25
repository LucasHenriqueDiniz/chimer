import { invoke } from "@tauri-apps/api/core";
import type { BackupEntry } from "../../types/backup";
import { forgetApplied } from "./packService";
import { isRunningInTauri } from "./windowsSoundService";

/**
 * Backups of the Windows sound scheme. Inside Tauri these are real: one JSON
 * file per backup under the app data dir, holding the raw registry value of
 * every event a pack apply touched (src-tauri/src/backups.rs). Outside Tauri
 * (`npm run dev` in a browser) there is no registry to snapshot, so a list in
 * memory stands in.
 */

interface BackupSummaryDto {
  id: string;
  created_at: string;
  label: string;
  pack_name: string | null;
  kind: "before-apply" | "before-restore";
  own_sounds: boolean;
  event_count: number;
  size_bytes: number;
}

const LATENCY_MS = 350;

function delay<T>(value: T, ms = LATENCY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Built from what the backup is, so it follows the interface language. */
function labelFor(row: BackupSummaryDto): Pick<BackupEntry, "labelKey" | "labelVars"> {
  if (row.kind === "before-restore") return { labelKey: "backups.beforeRestore" };
  if (row.pack_name) return { labelKey: "backups.autoLabel", labelVars: { name: row.pack_name } };
  return {};
}

let mockBackups: BackupEntry[] = [];

export async function listBackups(): Promise<BackupEntry[]> {
  if (!isRunningInTauri()) return delay([...mockBackups]);

  const rows = await invoke<BackupSummaryDto[]>("list_backups");
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    label: row.label,
    ...labelFor(row),
    ownSounds: row.own_sounds,
    eventCount: row.event_count,
    sizeLabel: formatSize(row.size_bytes),
    restorable: row.event_count > 0,
  }));
}

export async function restoreBackup(
  id: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isRunningInTauri()) {
    await delay(undefined, 900);
    const entry = mockBackups.find((b) => b.id === id);
    if (!entry) return { ok: false, message: "error.backupNotFound" };
    pushBackup({ labelKey: "backups.beforeRestore" });
    forgetApplied();
    return { ok: true };
  }

  try {
    await invoke<number>("restore_backup", {
      id,
      label: "Before restoring",
      createdAt: new Date().toISOString(),
    });
    forgetApplied();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: String(error) };
  }
}

/** Demo-only: real backups are written by the Rust side during apply. */
export function pushBackup(label: Pick<BackupEntry, "labelKey" | "labelVars">): string {
  const id = `backup-${mockBackups.length + 1}`;
  const entry: BackupEntry = {
    id,
    createdAt: new Date().toISOString(),
    ...label,
    ownSounds: mockBackups.length === 0,
    eventCount: 71,
    sizeLabel: "18.4 KB",
    restorable: true,
  };
  mockBackups = [entry, ...mockBackups];
  return id;
}
