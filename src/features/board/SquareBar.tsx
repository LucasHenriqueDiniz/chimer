import type { ReactNode } from "react";
import { Glyph } from "../../components/Glyph";
import { useT } from "../../i18n";
import { usePlayer } from "../../services/audio/player";
import pads from "./Pads.module.css";
import { padSoundKey, type Square } from "./squares";
import styles from "./SquareBar.module.css";

/** Under the squares: what the chosen one is, and what can be done with it. */
export function SquareBar({ square, idle, children }: { square: Square | null; idle: ReactNode; children: ReactNode }) {
  const t = useT();
  const { failed } = usePlayer();
  if (!square) return <footer className={styles.bar}>{idle}</footer>;

  const couldNotPlay = failed === padSoundKey(square.key);
  return (
    <footer className={styles.bar}>
      <span className={`${styles.chip} ${pads[square.meta.category]}`}>
        <Glyph event={square.meta.id.event} size={32} />
      </span>
      <div className={styles.words}>
        <h2>{square.name}</h2>
        <p>{square.when}</p>
        {couldNotPlay ? (
          <p role="alert" className={styles.failed}>
            {t(square.assignment.filePath ? "square.cantPlayFile" : "square.cantPlay")}
          </p>
        ) : (
          <p className={styles.holds}>{square.holds}</p>
        )}
      </div>
      {children}
    </footer>
  );
}
