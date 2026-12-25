import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import { AudioPreviewButton } from "../../components/AudioPreviewButton";
import { MuteIcon } from "../../components/icons/icons";
import { EVENT_CATEGORY_KEY, EVENT_CATEGORY_ORDER, eventKey } from "../../types/soundEvent";
import type { PackEventAssignment } from "../../types/soundEvent";
import { resolvePackFileUrl } from "../../services/tauri/remoteCatalogService";
import styles from "./PackSoundList.module.css";
import { useT, type TranslationKey } from "../../i18n";

interface PackSoundListProps {
  packId: string;
  packName: string;
  assignments: PackEventAssignment[];
  remoteBaseUrl?: string;
  silent?: string[];
}

/**
 * Quick-preview list for the Library's detail panel — just name + play, no
 * edit controls (those live in the Editor). Only lists events this pack
 * actually provides a sound for; "default"/"disabled" events are covered by
 * the summary stats above, not repeated here.
 */
export function PackSoundList({ packId, packName, assignments, remoteBaseUrl, silent }: PackSoundListProps) {
  const t = useT();
  const byKey = new Map(assignments.map((a) => [eventKey(a.eventId), a]));
  const metaByCategory = EVENT_CATEGORY_ORDER.map((category) => ({
    category,
    items: SOUND_EVENT_CATALOG.filter((meta) => meta.category === category).filter((meta) => {
      const a = byKey.get(eventKey(meta.id));
      return a?.state === "pack";
    }),
  })).filter((group) => group.items.length > 0);

  // `t` echoes a key it doesn't know: a newer catalog may name an event this
  // version has no words for.
  const silentNames = (silent ?? [])
    .map((event) => ({ key: `soundEvent.${event}.name`, name: t(`soundEvent.${event}.name` as TranslationKey) }))
    .filter(({ key, name }) => key !== name)
    .map(({ name }) => name);

  if (metaByCategory.length === 0) {
    return (
      <div className={styles.section}>
        <p className={styles.heading}>{t("pack.soundsHeading")}</p>
        <p className={styles.empty}>{t("pack.noSounds")}</p>
      </div>
    );
  }

  return (
    <div className={styles.section}>
      <p className={styles.heading}>{t("pack.soundsHeading")}</p>
      <div className={styles.list}>
        {metaByCategory.map(({ category, items }) => (
          <div key={category} className={styles.group}>
            <p className={styles.groupLabel}>{t(EVENT_CATEGORY_KEY[category] as TranslationKey)}</p>
            {items.map((meta) => {
              const assignment = byKey.get(eventKey(meta.id));
              const audioUrl =
                remoteBaseUrl && assignment?.fileName
                  ? resolvePackFileUrl(remoteBaseUrl, packId, assignment.fileName)
                  : undefined;
              const name = t(`soundEvent.${meta.id.event}.name` as TranslationKey);
              return (
                <div key={eventKey(meta.id)} className={styles.row}>
                  <span className={styles.text}>
                    <span className={styles.name}>{name}</span>
                    {meta.unheard && (
                      <span className={styles.unheard}>{t(`event.unheard.${meta.unheard}`)}</span>
                    )}
                  </span>
                  <AudioPreviewButton
                    seed={`${meta.id.app}\\${meta.id.event}:${assignment?.fileName ?? ""}`}
                    label={name}
                    size="sm"
                    audioUrl={audioUrl}
                  />
                </div>
              );
            })}
          </div>
        ))}
        {silentNames.length > 0 && (
          <div className={styles.silent}>
            <MuteIcon size={16} />
            <div>
              <p className={styles.silentTitle}>{t("pack.silentTitle", { name: packName })}</p>
              <p className={styles.silentText}>{silentNames.join(" · ")}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
