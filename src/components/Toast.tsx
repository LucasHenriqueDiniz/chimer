import type { ToastMessage } from "../app/useToast";
import { useT } from "../i18n";
import { Button } from "./Button";
import { AlertIcon, CheckIcon, CloseIcon } from "./icons/icons";
import styles from "./Toast.module.css";

/** What just happened, and the way to undo it. The live region is always there: one added together with its text isn't read out. */
export function Toast({ toast, onClose }: { toast: ToastMessage | null; onClose: () => void }) {
  const t = useT();
  return (
    <div className={styles.place} role="status">
      {toast && (
        <div key={toast.id} className={`${styles.toast} ${toast.bad ? styles.bad : ""}`}>
          <span className={styles.sign}>{toast.bad ? <AlertIcon /> : <CheckIcon />}</span>
          <p>
            <b>{toast.title}</b>
            {toast.text && <span>{toast.text}</span>}
          </p>
          {toast.action && (
            <Button
              look="sun"
              onClick={() => {
                onClose();
                toast.action?.run();
              }}
            >
              {toast.action.label}
            </Button>
          )}
          <Button icon={<CloseIcon />} aria-label={t("common.close")} onClick={onClose} />
        </div>
      )}
    </div>
  );
}
