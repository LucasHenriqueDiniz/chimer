import { Cartridge } from "../../components/Cartridge";
import { Dialog } from "../../components/Dialog";
import { useT } from "../../i18n";
import { resolvePackCredit, resolvePackDescription, type SoundPack } from "../../types/pack";
import { useEventName, type Square } from "./squares";
import styles from "./AboutPack.module.css";

/** Where a pack comes from. The credits carry trademark notices, so they have to stay within reach. */
export function AboutPack({ pack, squares, onClose }: { pack: SoundPack; squares: Square[]; onClose: () => void }) {
  const t = useT();
  const eventName = useEventName();
  const credit = resolvePackCredit(pack, t);
  const count = (state: string) => squares.filter((s) => s.assignment.state === state).length;
  // `t` gives back a key it doesn't know: a newer catalog may name an event
  // this version has no words for.
  const silent = (pack.silent ?? []).map(eventName).filter((name) => !name.startsWith("soundEvent."));

  return (
    <Dialog
      title={pack.name}
      onClose={onClose}
      scene={
        <div className={styles.scene} style={{ backgroundColor: pack.cover.gradientTo }}>
          <Cartridge cover={pack.cover} />
        </div>
      }
    >
      <p>{resolvePackDescription(pack, t)}</p>
      <dl className={styles.facts}>
        <div>
          <dt>{t("about.madeBy")}</dt>
          <dd>{[pack.author, pack.releaseYear].filter(Boolean).join(", ")}</dd>
        </div>
        <div>
          <dt>{t("about.sounds")}</dt>
          <dd>{t("about.count", { sounds: count("pack"), windows: count("default"), muted: count("disabled") })}</dd>
        </div>
        {silent.length > 0 && (
          <div>
            <dt>{t("about.silent", { name: pack.name })}</dt>
            <dd>{silent.join(", ")}</dd>
          </div>
        )}
        {credit && (
          <div>
            <dt>{t("about.credit")}</dt>
            <dd>{credit}</dd>
          </div>
        )}
      </dl>
    </Dialog>
  );
}
