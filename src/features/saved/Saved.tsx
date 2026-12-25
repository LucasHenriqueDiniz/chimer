import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { Scene } from "../../components/Scene";
import { useI18n } from "../../i18n";
import { resolveBackupLabel, type BackupEntry } from "../../types/backup";
import { BigTape } from "./BigTape";
import styles from "./Saved.module.css";

/** Every change saves the sounds from before it. This is where they are. */
export function Saved() {
  const { t } = useI18n();
  const { backups, reloadBackups, ownBackup } = useAppState();
  const list = backups.status === "success" ? backups.data : [];
  // The way out comes first and never moves, however many packs were tried.
  const others = list.filter((b) => b !== ownBackup);

  return (
    <main className={styles.saved}>
      <h1>{t("saved.title")}</h1>
      <p className={styles.lead}>{t("saved.text")}</p>

      {backups.status === "loading" && (
        <div className={styles.loading} role="status" aria-label={t("saved.loading")}>
          <span />
          <span />
          <span />
        </div>
      )}
      {backups.status === "error" && (
        <Scene art={<BigTape chewed />} title={t("saved.error")} detail={backups.message} onRetry={reloadBackups} />
      )}
      {backups.status === "success" && list.length === 0 && (
        <Scene art={<BigTape />} title={t("saved.empty")} text={t("saved.empty.text")} />
      )}

      {list.length > 0 && (
        <ol className={styles.tapes}>
          {ownBackup && <Row key={ownBackup.id} backup={ownBackup} />}
          {others.map((backup) => (
            <Row key={backup.id} backup={backup} />
          ))}
        </ol>
      )}
    </main>
  );
}

function Row({ backup }: { backup: BackupEntry }) {
  const { t, lang } = useI18n();
  const { goBack, restoringId, applying } = useAppState();
  const when = new Intl.DateTimeFormat(lang, { dateStyle: "long", timeStyle: "short" }).format(new Date(backup.createdAt));
  const size = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(backup.sizeBytes / 1024);
  const going = restoringId === backup.id;

  return (
    <li className={`${backup.ownSounds ? styles.own : ""} ${going ? styles.going : ""}`}>
      <Tape />
      <div>
        <h2>{resolveBackupLabel(backup, t)}</h2>
        <p>{[when, t("saved.sounds", { count: backup.eventCount }), `${size}\u00a0KB`].join(" · ")}</p>
      </div>
      {backup.restorable ? (
        <Button
          look={backup.ownSounds ? "sun" : "strong"}
          disabled={restoringId !== null || applying !== null}
          onClick={() => void goBack(backup.id)}
        >
          {t(going ? "deck.goingBack" : "saved.bring")}
        </Button>
      ) : (
        <p>{t("saved.notRestorable")}</p>
      )}
    </li>
  );
}

function Tape() {
  return (
    <span className={styles.tape} aria-hidden="true">
      <i />
      <i />
    </span>
  );
}
