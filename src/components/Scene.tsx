import type { ReactNode } from "react";
import { useT } from "../i18n";
import { Button } from "./Button";
import { UndoIcon } from "./icons/icons";
import styles from "./Scene.module.css";

interface SceneProps {
  art: ReactNode;
  title: string;
  text?: string;
  /** What went wrong, in the words of whatever failed. Makes it an error, with a way to try again. */
  detail?: string;
  onRetry?: () => void;
}

/** A whole screen with nothing to list on it: says why, with a drawing instead of a blank. */
export function Scene({ art, title, text, detail, onRetry }: SceneProps) {
  const t = useT();
  return (
    <div className={styles.scene} role={detail ? "alert" : undefined}>
      {art}
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {onRetry && (
        <Button look="strong" icon={<UndoIcon />} onClick={onRetry}>
          {t("common.tryAgain")}
        </Button>
      )}
      {detail && (
        <details>
          <summary>{t("common.details")}</summary>
          <code>{detail}</code>
        </details>
      )}
    </div>
  );
}
