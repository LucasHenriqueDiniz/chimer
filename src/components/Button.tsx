import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { SpinnerIcon } from "./icons/icons";
import styles from "./Button.module.css";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={[styles.button, styles[variant], styles[size], className].filter(Boolean).join(" ")}
      disabled={disabled || loading}
      aria-disabled={disabled || loading || undefined}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <SpinnerIcon size={size === "sm" ? 14 : 16} className={styles.spinnerIcon} /> : icon}
      <span>{children}</span>
    </button>
  );
}

interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  href: string;
}

/**
 * A link to the web that looks like a button. It has to be a real link: the
 * opener plugin sends clicks on `target="_blank"` anchors to the browser, while
 * `window.open` does nothing at all inside the app.
 */
export function ButtonLink({
  variant = "secondary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <a
      className={[styles.button, styles[variant], styles[size], className].filter(Boolean).join(" ")}
      target="_blank"
      rel="noreferrer"
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </a>
  );
}
