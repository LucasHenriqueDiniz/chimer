import { useMemo, useState } from "react";
import { useAppState } from "../../app/AppState";
import { Button } from "../../components/Button";
import { Cartridge } from "../../components/Cartridge";
import { FileIcon, PauseIcon, PlayIcon, SearchIcon } from "../../components/icons/icons";
import { useT, type TranslationKey } from "../../i18n";
import { soundOf } from "../../services/audio/packSounds";
import { playSound, toggleSound, usePlayer } from "../../services/audio/player";
import { pickSound } from "../../services/tauri/soundFileService";
import type { SoundPack } from "../../types/pack";
import { eventKey, type PackEventAssignment } from "../../types/soundEvent";
import { Drawer } from "./Drawer";
import type { PackEdits } from "./packEdits";
import { padSoundKey, useEventName, type Square } from "./squares";
import styles from "./SoundDrawer.module.css";

interface Option {
  key: string;
  pack: SoundPack;
  assignment: PackEventAssignment;
}

const fileOf = (a: PackEventAssignment) => (a.fileName ?? "").replace(/\.wav$/i, "");

/**
 * Several events of a pack can share a file; listing it once is enough. In a pack
 * somebody made, two files of the same name can come from different packs.
 */
function optionsOf(pack: SoundPack, square: Square, everything: boolean): Option[] {
  const files = new Map<string, Option>();
  for (const assignment of pack.assignments) {
    if (assignment.state !== "pack" || !assignment.fileName) continue;
    if (!everything && eventKey(assignment.eventId) !== square.key) continue;
    const key = [pack.id, assignment.sourcePackId, assignment.filePath ?? assignment.fileName].join(":");
    if (!files.has(key)) files.set(key, { key, pack, assignment });
  }
  return [...files.values()];
}

interface SoundDrawerProps {
  square: Square;
  /** The pack whose square it is. */
  packId: string;
  edits: PackEdits;
  onClose: () => void;
}

/** Another sound for one square: from any pack, or from a file. */
export function SoundDrawer({ square, packId, edits, onClose }: SoundDrawerProps) {
  const t = useT();
  const eventName = useEventName();
  const { packs } = useAppState();
  const { playing } = usePlayer();
  const [everything, setEverything] = useState(false);
  const [query, setQuery] = useState("");
  const [refused, setRefused] = useState<TranslationKey | null>(null);

  const options = useMemo(
    () => packs.flatMap((pack) => optionsOf(pack, square, everything)),
    [packs, square, everything],
  );
  const needle = query.trim().toLowerCase();
  const shown = options.filter(
    ({ pack, assignment }) =>
      !needle ||
      pack.name.toLowerCase().includes(needle) ||
      fileOf(assignment).toLowerCase().includes(needle) ||
      eventName(assignment.eventId.event).toLowerCase().includes(needle),
  );

  const isInSquare = ({ pack, assignment }: Option) => {
    const now = square.assignment;
    if (now.state !== "pack" || now.fileName !== assignment.fileName) return false;
    if (now.filePath || assignment.filePath) return now.filePath === assignment.filePath;
    return (now.sourcePackId ?? packId) === (assignment.sourcePackId ?? pack.id);
  };

  function put({ pack, assignment }: Option) {
    const { fileName = "", filePath, durationMs, sourcePackId = pack.id, sourcePackName = pack.name } = assignment;
    if (filePath) edits.useOwnSound(square.meta.id, { path: filePath, fileName });
    else edits.useLibrarySound(square.meta.id, { packId: sourcePackId, packName: sourcePackName, fileName, durationMs });
    const sound = soundOf(pack, assignment);
    if (sound) void playSound({ ...sound, key: padSoundKey(square.key) });
  }

  async function putFile() {
    setRefused(null);
    const result = await pickSound();
    if (result.status === "invalid") setRefused(result.reason);
    if (result.status !== "picked") return;
    edits.useOwnSound(square.meta.id, result.sound);
    void playSound({ path: result.sound.path, key: padSoundKey(square.key) });
  }

  return (
    <Drawer
      title={t("drawer.title", { event: square.name })}
      onClose={onClose}
      tools={
        <>
          <div className={styles.kinds} role="group">
            <button type="button" aria-pressed={!everything} onClick={() => setEverything(false)}>
              {t("drawer.thisMoment")}
            </button>
            <button type="button" aria-pressed={everything} onClick={() => setEverything(true)}>
              {t("drawer.everything")}
            </button>
          </div>
          <label className={styles.search}>
            <SearchIcon size={18} />
            <input
              type="search"
              value={query}
              placeholder={t("drawer.search")}
              aria-label={t("drawer.search")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </>
      }
      footer={
        <>
          {refused && <p role="alert" className={styles.refused}>{t(refused)}</p>}
          <Button look="sun" icon={<FileIcon />} onClick={() => void putFile()}>
            {t("drawer.file")}
          </Button>
          <p className={styles.hint}>{t("drawer.dropHint")}</p>
        </>
      }
    >
      {shown.length === 0 && <p className={styles.none}>{t(needle ? "drawer.notFound" : "drawer.empty")}</p>}
      <ul className={styles.options}>
        {shown.map((option) => {
          const { key, pack, assignment } = option;
          const sound = soundOf(pack, assignment);
          const inSquare = isInSquare(option);
          const [name, more] = everything
            ? [eventName(assignment.eventId.event), pack.name]
            : [pack.name, fileOf(assignment)];
          return (
            <li key={key} className={inSquare ? styles.inSquare : ""}>
              <button
                type="button"
                className={styles.hear}
                aria-pressed={playing === key}
                aria-label={t("common.listenTo", { name: `${name}, ${more}` })}
                onClick={() => sound && toggleSound({ ...sound, key })}
              >
                <Cartridge cover={pack.cover} />
                <span>{playing === key ? <PauseIcon size={16} /> : <PlayIcon size={16} />}</span>
              </button>
              <button type="button" className={styles.put} aria-pressed={inSquare} onClick={() => put(option)}>
                <b>{name}</b>
                <span>{inSquare ? t("drawer.inSquare") : more}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
