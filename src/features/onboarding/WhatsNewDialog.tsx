import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { useT } from "../../i18n";
import { fetchNotesForCurrentVersion, getCurrentVersion } from "../../services/releases/releaseService";
import styles from "./Notes.module.css";

/**
 * Shown once after an upgrade. The notes are the ones of the GitHub release, so
 * there is no second copy of them to keep here. When they can't be fetched it
 * closes without ever appearing: the version is already marked as seen, so it
 * won't nag again.
 */
export function WhatsNewDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [notes, setNotes] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    const show = (found: string[]) => {
      if (!active) return;
      if (found.length > 0) setNotes(found);
      else onClose();
    };
    fetchNotesForCurrentVersion().then(
      (release) => show(release?.notes ?? []),
      () => show([]),
    );
    return () => {
      active = false;
    };
  }, [onClose]);

  if (!notes) return null;
  return (
    <Dialog
      title={t("whatsNew.title", { version: getCurrentVersion() })}
      onClose={onClose}
      footer={
        <Button look="sun" onClick={onClose}>
          {t("whatsNew.done")}
        </Button>
      }
    >
      <ul className={styles.notes}>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </Dialog>
  );
}
