import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";

/**
 * "go" is the one thing the screen is for, and there is one at most. "sun" is
 * the way back or the next step on something dark. The rest are "soft".
 */
type Look = "go" | "sun" | "strong" | "soft";

interface Shape {
  look?: Look;
  icon?: ReactNode;
  children?: ReactNode;
}

const classes = (look: Look, bare: boolean, extra?: string) =>
  [styles.button, styles[look], bare ? styles.square : "", extra].filter(Boolean).join(" ");

export function Button({
  look = "soft",
  icon,
  children,
  className,
  ...rest
}: Shape & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={classes(look, !children, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

/**
 * A link to the web that looks like a button. It has to be a real link: the
 * opener plugin sends clicks on `target="_blank"` anchors to the browser, while
 * `window.open` does nothing at all inside the app.
 */
export function ButtonLink({
  look = "soft",
  icon,
  children,
  className,
  ...rest
}: Shape & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a className={classes(look, !children, className)} target="_blank" rel="noreferrer" {...rest}>
      {icon}
      {children}
    </a>
  );
}
