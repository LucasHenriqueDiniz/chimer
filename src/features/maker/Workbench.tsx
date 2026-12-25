import { Button } from "../../components/Button";
import { Cartridge } from "../../components/Cartridge";
import { TrashIcon } from "../../components/icons/icons";
import { STICKERS, Sticker } from "../../components/Sticker";
import { useT } from "../../i18n";
import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import type { SoundPack } from "../../types/pack";
import { CARTRIDGE_COLORS, makeCover } from "./covers";
import type { Draft } from "./useMaker";
import styles from "./Workbench.module.css";

interface WorkbenchProps {
  draft: Draft;
  soundCount: number;
  onName: (name: string) => void;
  onCover: (cover: SoundPack["cover"]) => void;
  onSave: () => void;
  /** Null while there is nothing to throw away. */
  onDiscard: (() => void) | null;
}

/** The cartridge being made: its name, its colour and the drawing on the label. */
export function Workbench({ draft, soundCount, onName, onCover, onSave, onDiscard }: WorkbenchProps) {
  const t = useT();
  const { cover, name } = draft;
  const total = SOUND_EVENT_CATALOG.length;

  return (
    <aside className={styles.bench}>
      <div className={styles.cartridge} key={`${cover.gradientFrom}${cover.sticker}`}>
        <Cartridge cover={cover} />
      </div>
      <input
        className={styles.name}
        value={name}
        maxLength={60}
        placeholder={t("maker.namePlaceholder")}
        aria-label={t("maker.name")}
        onChange={(event) => onName(event.target.value)}
      />

      <div className={styles.colors} role="group" aria-label={t("maker.color")}>
        {CARTRIDGE_COLORS.map((color, i) => (
          <button
            key={color}
            type="button"
            style={{ backgroundColor: color }}
            aria-pressed={cover.gradientFrom === color}
            aria-label={t("maker.colorNumber", { number: i + 1 })}
            onClick={() => onCover({ ...cover, gradientFrom: color, gradientTo: color })}
          />
        ))}
      </div>
      <div className={styles.stickers} role="group" aria-label={t("maker.sticker")}>
        {STICKERS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={cover.sticker === id}
            aria-label={t(`sticker.${id}`)}
            onClick={() => onCover(makeCover(cover.gradientFrom, id))}
          >
            <Sticker id={id} size={26} />
          </button>
        ))}
      </div>

      <div className={styles.end}>
        <div className={styles.count}>
          <p>{t("maker.count", { count: soundCount, total })}</p>
          {onDiscard && (
            <Button icon={<TrashIcon />} aria-label={t("maker.discard")} title={t("maker.discard")} onClick={onDiscard} />
          )}
        </div>
        <div className={styles.fill}>
          <i style={{ width: `${(soundCount / total) * 100}%` }} />
        </div>
        <Button look="go" disabled={soundCount === 0} onClick={onSave}>
          {t("maker.save")}
        </Button>
        <p className={styles.hint}>{t(soundCount === 0 ? "maker.needsSound" : "maker.restIsWindows")}</p>
      </div>
    </aside>
  );
}
