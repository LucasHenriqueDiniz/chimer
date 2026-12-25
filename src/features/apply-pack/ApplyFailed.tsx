import { Button } from "../../components/Button";
import { Dialog } from "../../components/Dialog";
import { useT } from "../../i18n";
import type { SoundPack } from "../../types/pack";
import type { ApplyFailure } from "./useApplyPack";
import styles from "./ApplyFailed.module.css";

interface ApplyFailedProps {
  failure: ApplyFailure;
  onRetry: (pack: SoundPack) => void;
  onClose: () => void;
}

export function ApplyFailed({ failure, onRetry, onClose }: ApplyFailedProps) {
  const t = useT();
  return (
    <Dialog
      title={t(failure.changed ? "apply.odd" : "apply.failed", { name: failure.pack.name })}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t("common.close")}</Button>
          <Button look="sun" onClick={() => onRetry(failure.pack)}>
            {t("common.tryAgain")}
          </Button>
        </>
      }
    >
      <p>{t(failure.message)}</p>
      <p className={styles.state}>{t(failure.changed ? "apply.odd.text" : "apply.failed.text")}</p>
      {failure.detail && (
        <details className={styles.detail}>
          <summary>{t("common.details")}</summary>
          <code>{failure.detail}</code>
        </details>
      )}
    </Dialog>
  );
}
