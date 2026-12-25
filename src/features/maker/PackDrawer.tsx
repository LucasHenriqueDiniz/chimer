import { useAppState } from "../../app/AppState";
import { Cartridge } from "../../components/Cartridge";
import { PauseIcon, PlayIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import { signatureSound } from "../../services/audio/packSounds";
import { toggleSound, usePlayer } from "../../services/audio/player";
import type { SoundPack } from "../../types/pack";
import { Drawer } from "../board/Drawer";
import styles from "../board/SoundDrawer.module.css";

/** A whole pack to fill the empty squares with. */
export function PackDrawer({ onPick, onClose }: { onPick: (pack: SoundPack) => void; onClose: () => void }) {
  const t = useT();
  const { packs } = useAppState();
  const { playing } = usePlayer();
  return (
    <Drawer title={t("maker.fillWith")} onClose={onClose}>
      <ul className={styles.options}>
        {packs.map((pack) => {
          const key = `fill:${pack.id}`;
          const sound = signatureSound(pack);
          return (
            <li key={pack.id}>
              <button
                type="button"
                className={styles.hear}
                aria-pressed={playing === key}
                aria-label={t("common.listenTo", { name: pack.name })}
                onClick={() => sound && toggleSound({ ...sound, key })}
              >
                <Cartridge cover={pack.cover} />
                <span>{playing === key ? <PauseIcon size={16} /> : <PlayIcon size={16} />}</span>
              </button>
              <button type="button" className={styles.put} onClick={() => onPick(pack)}>
                <b>{pack.name}</b>
                <span>{t("board.sounds", { count: pack.assignments.filter((a) => a.state === "pack").length })}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
