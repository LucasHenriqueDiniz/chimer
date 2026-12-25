import { useSyncExternalStore, type ReactNode } from "react";
import { version } from "../../../package.json";
import { useAppState } from "../../app/AppState";
import { SUPPORT_URL } from "../../app/links";
import { Button, ButtonLink } from "../../components/Button";
import { HeartIcon, PlayIcon, UndoIcon } from "../../components/icons/icons";
import { LANGUAGES, useI18n } from "../../i18n";
import { isUpdateCheckOn, setUpdateCheck, subscribeToUpdatePreference } from "../../services/releases/updatePreference";
import styles from "./Settings.module.css";

export function Settings() {
  const { t, preference, setPreference } = useI18n();
  const { theme, setTheme, windows, refreshWindows, showTour } = useAppState();
  const updates = useSyncExternalStore(subscribeToUpdatePreference, isUpdateCheckOn);

  return (
    <main className={styles.settings}>
      <h1>{t("settings.title")}</h1>
      <div className={styles.cards}>
        <Choice
          label={t("settings.color")}
          value={theme}
          onChange={setTheme}
          options={[
            ["light", t("settings.color.light")],
            ["dark", t("settings.color.dark")],
            ["system", t("settings.sameAsWindows")],
          ]}
        />
        <Choice
          label={t("settings.language")}
          value={preference}
          onChange={setPreference}
          options={[["system", t("settings.sameAsWindows")], ...LANGUAGES.map((l) => [l.code, l.label] as const)]}
        />
        <Choice
          label={t("settings.updates")}
          text={t("settings.updates.text")}
          value={updates ? "on" : "off"}
          onChange={(value) => setUpdateCheck(value === "on")}
          options={[
            ["on", t("settings.yes")],
            ["off", t("settings.no")],
          ]}
        />
        <Card label={t("settings.windows")}>
          <p aria-live="polite">
            {windows === null
              ? t("settings.windows.reading")
              : windows.live === null
                ? t("deck.cantRead")
                : t("settings.windows.ok", { count: windows.live.length })}
          </p>
          <p>{t("settings.windows.text")}</p>
          <Button icon={<UndoIcon />} onClick={refreshWindows}>
            {t("deck.readAgain")}
          </Button>
        </Card>
        <Card label={t("settings.tour")}>
          <p>{t("settings.tour.text")}</p>
          <Button icon={<PlayIcon />} onClick={showTour}>
            {t("settings.tour.button")}
          </Button>
        </Card>
        <Card label={t("settings.support")}>
          <p>{t("settings.support.text")}</p>
          <ButtonLink look="go" icon={<HeartIcon />} href={SUPPORT_URL}>
            {t("settings.support.button")}
          </ButtonLink>
        </Card>
      </div>

      <footer className={styles.about}>
        <p>
          <b>Chimer {version}</b>
        </p>
        <p>{t("settings.about")}</p>
        <p>
          {t("settings.credit")}{" "}
          <a href="https://lelegofrog.github.io/wav.html" target="_blank" rel="noreferrer">
            lelegofrog.github.io
          </a>
        </p>
      </footer>
    </main>
  );
}

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <h2>{label}</h2>
      {children}
    </section>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  text?: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
}

function Choice<T extends string>({ label, text, value, options, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className={styles.card}>
      <legend>{label}</legend>
      {text && <p>{text}</p>}
      <div className={styles.options}>
        {options.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
