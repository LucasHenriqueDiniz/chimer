import { useMemo } from "react";
import { useI18n, type TranslationKey } from "../../i18n";
import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import { soundOf } from "../../services/audio/packSounds";
import type { SoundSource } from "../../services/audio/player";
import type { SoundPack } from "../../types/pack";
import { eventKey, type EventFriendlyMeta, type PackEventAssignment } from "../../types/soundEvent";

/** One event of Windows, and what a pack does with it, in words. */
export interface Square {
  key: string;
  meta: EventFriendlyMeta;
  assignment: PackEventAssignment;
  name: string;
  /** When Windows plays it. */
  when: string;
  /** Why it is never heard, for the few no Windows of today plays. */
  unheard: string | null;
  /** What is in it, or why nothing is. */
  holds: string;
  sound: SoundSource | null;
  /** Put there by the person, over what the pack came with. */
  swapped: boolean;
}

export const padSoundKey = (key: string) => `pad:${key}`;

export function useEventName() {
  const { t } = useI18n();
  return (event: string) => t(`soundEvent.${event}.name` as TranslationKey);
}

const withoutExtension = (fileName: string) => fileName.replace(/\.wav$/i, "");

type Holder = Pick<SoundPack, "id" | "name" | "assignments" | "remoteBaseUrl" | "silent" | "origin">;

export function useSquares(pack: Holder): Square[] {
  const { t, lang } = useI18n();
  return useMemo(() => {
    const seconds = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const byKey = new Map(pack.assignments.map((a) => [eventKey(a.eventId), a]));

    const describe = (a: PackEventAssignment, meta: EventFriendlyMeta): string => {
      if (a.state === "disabled") return t("square.muted");
      if (a.state === "default") {
        return pack.silent?.includes(meta.id.event)
          ? t("square.silentThen", { name: pack.name })
          : t("square.windows");
      }
      const from = a.filePath
        ? t("square.yourFile")
        : a.sourcePackName
          ? t("square.from", { name: a.sourcePackName })
          : pack.origin === "custom"
            ? null
            : t("square.fromPack");
      const length = a.durationMs === undefined ? null : `${seconds.format(a.durationMs / 1000)} s`;
      return [from, withoutExtension(a.fileName ?? ""), length].filter(Boolean).join(" · ");
    };

    return SOUND_EVENT_CATALOG.map((meta) => {
      const key = eventKey(meta.id);
      const assignment = byKey.get(key) ?? { eventId: meta.id, state: "default" as const };
      return {
        key,
        meta,
        assignment,
        name: t(`soundEvent.${meta.id.event}.name` as TranslationKey),
        when: t(`soundEvent.${meta.id.event}.desc` as TranslationKey),
        unheard: meta.unheard ? t(`square.unheard.${meta.unheard}`) : null,
        holds: describe(assignment, meta),
        sound: soundOf(pack, assignment),
        swapped: Boolean(assignment.sourcePackId || assignment.filePath),
      };
    });
  }, [pack, t, lang]);
}
