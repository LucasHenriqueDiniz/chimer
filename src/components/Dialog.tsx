import { useEffect, useId, useRef, type ReactNode } from "react";
import { useT } from "../i18n";
import { Button } from "./Button";
import { CloseIcon } from "./icons/icons";
import styles from "./Dialog.module.css";

interface DialogProps {
  title: string;
  onClose: () => void;
  /** A picture across the top, behind nothing. */
  scene?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}

/**
 * Render it only while it is open. The native element brings what is hard to get
 * right by hand: focus stays inside, Esc closes, and it goes back to where it was.
 */
export function Dialog({ title, onClose, scene, footer, children }: DialogProps) {
  const t = useT();
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // The way forward, rather than the cross in the corner.
    dialog?.querySelector<HTMLElement>("footer button:last-of-type")?.focus();
    // Closing it, rather than only dropping it, is what gives the focus back.
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className={styles.sheet}>
        {scene && <div className={styles.scene}>{scene}</div>}
        <header className={styles.header}>
          <h2 id={id}>{title}</h2>
          <Button icon={<CloseIcon />} aria-label={t("common.close")} onClick={onClose} />
        </header>
        {children && <div className={styles.body}>{children}</div>}
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </dialog>
  );
}
