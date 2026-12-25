/*
 * Imported rather than referenced as /favicon.png so Vite emits it with a
 * content hash in the filename: the webview caches by URL, and "same path, new
 * bytes" is what left the old logo on screen after the icon was replaced.
 */
import brandIcon from "../assets/brand-icon.png";
import { ButtonLink } from "../components/Button";
import { DownloadIcon, HeartIcon } from "../components/icons/icons";
import { Toast } from "../components/Toast";
import { ApplyFailed } from "../features/apply-pack/ApplyFailed";
import { Board } from "../features/board/Board";
import { Maker } from "../features/maker/Maker";
import { UpdateNotice } from "../features/onboarding/UpdateNotice";
import { useUpdateCheck } from "../features/onboarding/useUpdateCheck";
import { WelcomeTour } from "../features/onboarding/WelcomeTour";
import { WhatsNewDialog } from "../features/onboarding/WhatsNewDialog";
import { Saved } from "../features/saved/Saved";
import { Settings } from "../features/settings/Settings";
import { Shelves } from "../features/shelves/Shelves";
import { useI18n } from "../i18n";
import styles from "./AppShell.module.css";
import { useAppState } from "./AppState";
import { Deck } from "./Deck";
import { downloadPageUrl, SUPPORT_URL } from "./links";
import { WindowControls } from "./WindowControls";

export function AppShell() {
  const { t, lang } = useI18n();
  const { update, noticeOpen, closeNotice } = useUpdateCheck();
  const { view, pack, makerStart, toast, closeToast, failure, closeFailure, apply, onboarding, dismissOnboarding } =
    useAppState();
  const updateLabel = update && t("update.available", { version: update.version.replace(/^v/i, "") });

  return (
    <div className={styles.shell}>
      <header className={styles.bar} data-tauri-drag-region="deep">
        <img src={brandIcon} alt="" />
        <b>Chimer</b>
        <span className={styles.space} />
        {/* What is left of the notice once it is closed. */}
        {update && updateLabel && !noticeOpen && (
          <ButtonLink
            className={styles.newVersion}
            icon={<DownloadIcon />}
            aria-label={updateLabel}
            title={updateLabel}
            href={downloadPageUrl(lang)}
          />
        )}
        <ButtonLink icon={<HeartIcon />} aria-label={t("shell.support")} title={t("shell.support")} href={SUPPORT_URL} />
        <WindowControls />
      </header>
      {update && noticeOpen && <UpdateNotice release={update} onClose={closeNotice} />}

      {view === "maker" ? <Maker key={makerStart.key} start={makerStart} /> : <Deck />}
      {/* Stays there while a pack is open, so that coming back finds the same place. */}
      <Shelves hidden={view !== "packs" || pack !== null} />
      {view === "packs" && pack && <Board key={pack.id} pack={pack} />}
      {view === "saved" && <Saved />}
      {view === "settings" && <Settings />}

      <Toast toast={toast} onClose={closeToast} />
      {failure && <ApplyFailed failure={failure} onRetry={(failed) => void apply(failed)} onClose={closeFailure} />}
      {onboarding === "tour" && <WelcomeTour onClose={dismissOnboarding} />}
      {onboarding === "whatsNew" && <WhatsNewDialog onClose={dismissOnboarding} />}
    </div>
  );
}
