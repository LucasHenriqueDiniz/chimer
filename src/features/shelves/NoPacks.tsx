import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { UndoIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import styles from "./NoPacks.module.css";

/** The shelves before there is anything to put on them: on the way, or not coming. */
export function NoPacks() {
  const t = useT();
  const { packsState, reloadPacks } = useAppState();

  if (packsState.status !== "error") {
    return (
      <div className={styles.loading} role="status" aria-label={t("shelves.loading")}>
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} style={{ animationDelay: `${i * 70}ms` }} />
        ))}
      </div>
    );
  }

  return (
    <div className={styles.unplugged} role="alert">
      <svg viewBox="0 0 520 200" aria-hidden="true">
        <path d="M0 120h96c40 0 40 44 78 44s34-60 62-60" fill="none" stroke="var(--strong)" strokeWidth="14" />
        <g className={styles.plug}>
          <path d="M226 72h44a26 26 0 0 1 26 26v12a26 26 0 0 1-26 26h-44z" fill="var(--strong)" />
          <path d="M296 88h26M296 120h26" stroke="var(--strong)" strokeWidth="10" strokeLinecap="round" />
        </g>
        <path d="M372 58h34a14 14 0 0 1 14 14v64a14 14 0 0 1-14 14h-34z" fill="var(--red)" />
        <path d="M386 88h16M386 120h16" stroke="var(--cream)" strokeWidth="8" strokeLinecap="round" />
        <path d="M420 104h100" stroke="var(--red)" strokeWidth="14" />
        <g className={styles.sparks} stroke="var(--red)" strokeWidth="8" strokeLinecap="round">
          <path d="M340 60l-8-20M352 104h-14M340 148l-8 20" />
        </g>
      </svg>
      <h2>{t("shelves.offline")}</h2>
      <p>{t("shelves.offline.text")}</p>
      <Button look="strong" icon={<UndoIcon />} onClick={reloadPacks}>
        {t("common.tryAgain")}
      </Button>
      <details>
        <summary>{t("common.details")}</summary>
        <code>{packsState.message}</code>
      </details>
    </div>
  );
}
