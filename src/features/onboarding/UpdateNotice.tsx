import { downloadPageUrl } from "../../app/links";
import { Button, ButtonLink } from "../../components/Button";
import { CloseIcon, DownloadIcon } from "../../components/icons/icons";
import { useI18n } from "../../i18n";
import type { ReleaseInfo } from "../../services/releases/releaseService";
import notes from "./Notes.module.css";
import styles from "./UpdateNotice.module.css";

/**
 * Says a newer version exists, what changed, and where to get it. It opens a
 * page in the browser and nothing else: Chimer never downloads or installs an
 * update by itself.
 */
export function UpdateNotice({ release, onClose }: { release: ReleaseInfo; onClose: () => void }) {
  const { t, lang } = useI18n();
  return (
    <section className={styles.notice} aria-label={t("update.label")}>
      <div className={styles.line}>
        <h2 role="status">{t("update.title", { version: release.version.replace(/^v/i, "") })}</h2>
        <ButtonLink look="sun" icon={<DownloadIcon />} href={downloadPageUrl(lang)}>
          {t("update.get")}
        </ButtonLink>
        <Button icon={<CloseIcon />} aria-label={t("update.close")} onClick={onClose} />
      </div>
      {release.notes.length > 0 && (
        <details>
          <summary>{t("update.changes")}</summary>
          {/* Written once, on GitHub, in English — see AGENTS.md. */}
          <ul lang="en" className={notes.notes}>
            {release.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
