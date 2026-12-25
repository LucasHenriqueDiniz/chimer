import { useSyncExternalStore, type ReactNode } from "react";
import { version } from "../../package.json";
import { useI18n, LANGUAGES, type LangPreference } from "../i18n";
import { isUpdateCheckOn, setUpdateCheck, subscribeToUpdatePreference } from "../services/releases/updatePreference";
import { resolveBackupLabel } from "../types/backup";
import type { ThemeMode } from "../hooks/useTheme";
import { useT } from "../i18n";
import type { BackupEntry } from "../types/backup";
import type { Look, Toast } from "./useLook";
import { fill } from "./words";

/** Pieces the two looks share; each one dresses them through its own style sheet. */
export function PlayMark({ on }: { on: boolean }) {
  return <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">{on ? <path d="M5 4h4v12H5zM11 4h4v12h-4z" fill="currentColor" /> : <path d="M6 3.500v13l11-6.500z" fill="currentColor" />}</svg>;
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <fieldset className="k-choice">
      <legend>{label}</legend>
      <div>{options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}</div>
    </fieldset>
  );
}

export function SettingsBody({ look }: { look: Look }) {
  const { w, app } = look;
  const { preference, setPreference } = useI18n();
  const updates = useSyncExternalStore(subscribeToUpdatePreference, isUpdateCheckOn);
  return (
    <div className="k-settings">
      <Choice<ThemeMode> label={w.theme} value={app.theme} onChange={app.setTheme} options={[["light", w.light], ["dark", w.dark], ["system", w.auto]]} />
      <Choice<LangPreference> label={w.language} value={preference} onChange={setPreference} options={[["system", w.auto], ...LANGUAGES.map((l): [LangPreference, string] => [l.code, l.label])]} />
      <Choice<"on" | "off"> label={w.updates} value={updates ? "on" : "off"} onChange={(v) => setUpdateCheck(v === "on")} options={[["on", w.on], ["off", w.off]]} />
      <div className="k-links">
        <a href="https://lucashdo.com/donate?project=SoundDeck" target="_blank" rel="noreferrer">{w.support}</a>
      </div>
      <p>{fill(w.about, { version })}</p>
    </div>
  );
}

export function useBackupWords(look: Look) {
  const t = useT();
  const { w, lang } = look;
  return (entry: BackupEntry) => ({
    title: entry.ownSounds ? w.first : entry.labelVars?.name ? fill(w.before, { name: entry.labelVars.name }) : resolveBackupLabel(entry, t),
    when: new Date(entry.createdAt).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }),
  });
}

export function ToastBox({ look, toast }: { look: Look; toast: Toast | null }) {
  const { w, backups, goBack, closeToast } = look;
  return (
    <div className="k-toast-place" role="status">
      {toast && (
        <div className="k-toast" key={toast.id}>
          <p><b>{toast.title}</b>{toast.text && <span>{toast.text}</span>}</p>
          {toast.undo && backups[0] && <button type="button" onClick={() => { closeToast(); void goBack(backups[0]); }}>{w.undo}</button>}
          <button type="button" className="k-x" aria-label={w.close} onClick={closeToast}>×</button>
        </div>
      )}
    </div>
  );
}

export function Loading({ look, children }: { look: Look; children: ReactNode }) {
  const { app, w } = look;
  if (app.packsState.status === "error") return <div className="k-wait"><p>{w.loadError}</p><button type="button" onClick={app.reloadPacks}>{w.retry}</button></div>;
  if (app.packsState.status !== "success") return <div className="k-wait is-busy" role="status"><span>{w.loading}</span>{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>;
  return <>{children}</>;
}
