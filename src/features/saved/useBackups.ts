import { useCallback, useEffect, useState } from "react";
import { listBackups, restoreBackup } from "../../services/tauri/backupService";
import type { AsyncState } from "../../types/async";
import type { BackupEntry } from "../../types/backup";

/** The saved sounds, and going back to one of them. `onRestored` runs before the list is read again. */
export function useBackups(onRestored: () => void) {
  const [backups, setBackups] = useState<AsyncState<BackupEntry[]>>({ status: "loading" });
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const reload = useCallback(() => {
    // A refresh keeps the list on screen; only the first load has nothing to
    // show in the meantime.
    setBackups((prev) => (prev.status === "success" ? prev : { status: "loading" }));
    listBackups()
      .then((data) => setBackups({ status: "success", data }))
      .catch((error: unknown) => setBackups({ status: "error", message: String(error) }));
  }, []);

  useEffect(reload, [reload]);

  const restore = useCallback(
    async (id: string) => {
      setRestoringId(id);
      const result = await restoreBackup(id);
      setRestoringId(null);
      if (result.ok) onRestored();
      // Restoring saves the current sounds first, even when it then fails.
      reload();
      return result;
    },
    [onRestored, reload],
  );

  return { backups, reload, restore, restoringId };
}
