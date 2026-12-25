import { Button } from "../components/Button";
import { Cartridge } from "../components/Cartridge";
import { CheckIcon, EjectIcon, UndoIcon } from "../components/icons/icons";
import { useT, type TranslationKey } from "../i18n";
import { usePlayer } from "../services/audio/player";
import type { ApplyPhase } from "../types/applyPack";
import { useAppState } from "./AppState";
import styles from "./Deck.module.css";

const STEP: Record<ApplyPhase, TranslationKey> = {
  validating: "deck.step.checking",
  "copying-files": "deck.step.fetching",
  "processing-audio": "deck.step.fetching",
  "creating-backup": "deck.step.saving",
  "writing-registry": "deck.step.writing",
  verifying: "deck.step.checking",
  complete: "deck.step.writing",
};
const PLACES = ["packs", "saved", "settings"] as const;
const BARS = Array.from({ length: 14 }, (_, i) => i);

/** Your Windows, as the machine the cartridges go into: what is in it, and the way back. */
export function Deck() {
  const t = useT();
  const { view, go, windows, refreshWindows, applied, appliedId, changedSince, apply, applying, cancelApply, ownBackup, goBack, restoringId } =
    useAppState();
  const { playing } = usePlayer();

  const inside = applying?.pack ?? applied;
  const busy = applying !== null || restoringId !== null;
  // Ours, but not on the shelves: a pack that was deleted, or one no longer published.
  const unknown = !inside && appliedId !== null;
  const cantRead = windows !== null && windows.live === null;

  return (
    <aside className={`${styles.deck} ${applying ? styles.loading : ""} ${playing ? styles.loud : ""}`}>
      <p className={styles.tag}>{t(applying ? "deck.putting" : "deck.now")}</p>
      <div className={styles.slot}>
        <div className={styles.inside} key={inside?.id ?? (unknown ? "unknown" : "own")}>
          <Cartridge cover={inside?.cover} />
        </div>
        <div className={styles.lip}>
          <i style={{ width: `${applying ? applying.progress * 100 : 100}%` }} />
        </div>
      </div>

      <h2>{inside?.name ?? t(unknown ? "deck.unknown" : "deck.own")}</h2>
      <p className={styles.about} aria-live="polite">
        {applying
          ? t(STEP[applying.phase])
          : cantRead
            ? t("deck.cantRead")
            : changedSince
              ? t("deck.changed")
              : inside
                ? inside.releaseYear
                : t(unknown ? "deck.unknown.text" : "deck.own.text")}
      </p>

      <div className={styles.meter} aria-hidden="true">
        {BARS.map((i) => (
          <i key={i} />
        ))}
      </div>

      {applying?.canCancel ? (
        <Button onClick={cancelApply}>{t("common.cancel")}</Button>
      ) : cantRead ? (
        <Button icon={<UndoIcon />} onClick={refreshWindows}>
          {t("deck.readAgain")}
        </Button>
      ) : (
        <div className={styles.actions}>
          {changedSince && applied && !busy && (
            <Button icon={<CheckIcon />} onClick={() => void apply(applied)}>
              {t("deck.putAgain")}
            </Button>
          )}
          <Button
            look="sun"
            icon={<EjectIcon />}
            disabled={busy || !ownBackup || (!applied && !unknown)}
            onClick={() => ownBackup && void goBack(ownBackup.id)}
          >
            {t(restoringId ? "deck.goingBack" : "deck.goBack")}
          </Button>
        </div>
      )}

      <nav className={styles.places} aria-label={t("nav.label")}>
        {PLACES.map((place) => (
          <button key={place} type="button" aria-current={view === place ? "page" : undefined} onClick={() => go(place)}>
            {t(`nav.${place}`)}
          </button>
        ))}
      </nav>
    </aside>
  );
}
