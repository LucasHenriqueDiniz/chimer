import type { ReactNode } from "react";
import { Button } from "../../components/Button";
import { CloseIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import styles from "./Drawer.module.css";

interface DrawerProps {
  title: string;
  onClose: () => void;
  tools?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

/** Slides over the machine on the left, so the squares are never covered. */
export function Drawer({ title, onClose, tools, footer, children }: DrawerProps) {
  const t = useT();
  return (
    <aside
      className={styles.drawer}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
    >
      <header className={styles.header}>
        <h2>{title}</h2>
        <Button icon={<CloseIcon />} aria-label={t("common.close")} onClick={onClose} />
      </header>
      {tools}
      <div className={styles.list}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </aside>
  );
}
