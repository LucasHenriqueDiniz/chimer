import { IconButton } from "../components/IconButton";
import { StatusBanner } from "../components/StatusBanner";
import { DownloadIcon, HeartIcon, PlugOffIcon, RefreshIcon } from "../components/icons/icons";
import { ApplyPackDialog } from "../features/apply-pack/ApplyPackDialog";
import { AppNavigation } from "./AppNavigation";
import { WindowControls } from "./WindowControls";
import { useAppState } from "./AppState";
import { LibraryView } from "./views/LibraryView";
import { EditorView } from "./views/EditorView";
import { BackupsView } from "./views/BackupsView";
import { SettingsView } from "./views/SettingsView";
import { CreateCustomPackView } from "../features/custom-pack/CreateCustomPackView";
import { WelcomeTour } from "../features/onboarding/WelcomeTour";
import { WhatsNewDialog } from "../features/onboarding/WhatsNewDialog";
import { UpdateNotice, downloadPageUrl } from "../features/onboarding/UpdateNotice";
import { useUpdateCheck } from "../features/onboarding/useUpdateCheck";
import styles from "./AppShell.module.css";
import { useI18n } from "../i18n";
/*
 * Imported rather than referenced as /favicon.png so Vite emits it with a
 * content hash in the filename. The webview caches by URL and the bucket-style
 * "same path, new bytes" swap is exactly what left the old logo on screen
 * after the icon was replaced; a hashed name makes a stale copy impossible.
 */
import brandIcon from "../assets/brand-icon.png";

const SUPPORT_URL = "https://lucashdo.com/donate?project=SoundDeck";

export function AppShell() {
  const { t, lang } = useI18n();
  const { update, noticeOpen, closeNotice } = useUpdateCheck();
  const {
    onboarding,
    dismissOnboarding,
    view,
    nativeCapability,
    externallyChanged,
    acknowledgeExternalChange,
    appliedPackId,
    packsState,
    selectedPack,
    applyDialogOpen,
    closeApplyDialog,
    onApplySuccess,
    setView,
    onCustomPackCreated,
  } = useAppState();

  const nativeUnavailable = nativeCapability.status === "success" && !nativeCapability.data.available;
  const appliedPack =
    packsState.status === "success" ? packsState.data.find((p) => p.id === appliedPackId) : undefined;

  return (
    <div className={styles.shell}>
      <header className={styles.titlebar} data-tauri-drag-region="deep">
        <div className={styles.brand}>
          <img className={styles.brandMark} src={brandIcon} alt="" aria-hidden="true" />
          <span className={styles.brandName}>Chimer</span>
        </div>
        <AppNavigation />
        <div className={styles.titlebarSpacer} />
        <div className={styles.titlebarStatus}>
          {nativeUnavailable && (
            <IconButton
              label={t("shell.nativeUnavailable")}
              icon={<PlugOffIcon />}
              variant="ghost"
            />
          )}
          {/* What is left of the notice once it is closed. */}
          {update && !noticeOpen && (
            <IconButton
              label={t("shell.updateAvailable", { version: update.version.replace(/^v/i, "") })}
              icon={<DownloadIcon />}
              variant="accent"
              href={downloadPageUrl(lang)}
            />
          )}
          <IconButton label={t("shell.support")} icon={<HeartIcon />} variant="ghost" href={SUPPORT_URL} />
        </div>
        <WindowControls />
      </header>

      <div className={styles.banners}>
        {update && noticeOpen && <UpdateNotice release={update} onClose={closeNotice} />}
        {externallyChanged && (
          <StatusBanner
            severity="warning"
            title={t("shell.externalChange.title")}
            description={
              appliedPack
                ? t("shell.externalChange.known", { pack: appliedPack.name })
                : t("shell.externalChange.unknown")
            }
            action={
              <IconButton
                label={t("shell.resync")}
                icon={<RefreshIcon />}
                variant="default"
                onClick={acknowledgeExternalChange}
              />
            }
          />
        )}
      </div>

      <div className={styles.content}>
        <section
          id="panel-library"
          role="tabpanel"
          aria-labelledby="tab-library"
          hidden={view !== "library"}
          className={styles.panel}
        >
          <LibraryView />
        </section>
        <section
          id="panel-editor"
          role="tabpanel"
          aria-labelledby="tab-editor"
          hidden={view !== "editor"}
          className={styles.panel}
        >
          <EditorView />
        </section>
        <section
          id="panel-backups"
          role="tabpanel"
          aria-labelledby="tab-backups"
          hidden={view !== "backups"}
          className={styles.panel}
        >
          <BackupsView />
        </section>
        <section
          id="panel-settings"
          role="tabpanel"
          aria-labelledby="tab-settings"
          hidden={view !== "settings"}
          className={styles.panel}
        >
          <SettingsView />
        </section>
        <section hidden={view !== "createCustomPack"} className={styles.panel}>
          {view === "createCustomPack" && (
            <CreateCustomPackView onCancel={() => setView("library")} onCreated={onCustomPackCreated} />
          )}
        </section>
      </div>

      <ApplyPackDialog
        pack={selectedPack}
        open={applyDialogOpen}
        onClose={closeApplyDialog}
        onApplied={onApplySuccess}
      />

      <WelcomeTour open={onboarding === "tour"} onClose={dismissOnboarding} />
      <WhatsNewDialog open={onboarding === "whatsNew"} onClose={dismissOnboarding} />
    </div>
  );
}
