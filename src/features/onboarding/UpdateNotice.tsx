import { ButtonLink } from "../../components/Button";
import { DownloadIcon } from "../../components/icons/icons";
import { useI18n, useT } from "../../i18n";
import type { ReleaseInfo } from "../../services/releases/releaseService";
import styles from "./UpdateNotice.module.css";

/** The site's own page: it always has the newest installer and says how to open it. */
export function downloadPageUrl(lang: string): string {
  return `https://chimer.lucashdo.com/${lang === "en" ? "" : `${lang}/`}download/`;
}

/**
 * Says a newer version exists, what changed, and where to get it. It opens a
 * page in the browser and nothing else: Chimer never downloads or installs an
 * update by itself.
 */
export function UpdateNotice({ release, onClose }: { release: ReleaseInfo; onClose: () => void }) {
  const t = useT();
  const { lang } = useI18n();

  return (
    <section className={styles.notice} aria-label={t("update.label")}>
      <div className={styles.line}>
        <span className={styles.icon} aria-hidden="true">
          <DownloadIcon size={16} />
        </span>
        <p className={styles.title} role="status">
          {t("update.title", { version: release.version.replace(/^v/i, "") })}
        </p>
        <ButtonLink href={downloadPageUrl(lang)} variant="primary" size="sm">
          {t("update.get")}
        </ButtonLink>
        <button type="button" className={styles.close} onClick={onClose} aria-label={t("update.close")}>
          ×
        </button>
      </div>
      {release.notes.length > 0 && (
        <details className={styles.details}>
          <summary>{t("update.changes")}</summary>
          {/* Written once, on GitHub, in English — see AGENTS.md. */}
          <ul lang="en">
            {release.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
