import type { KeyboardEvent } from "react";
import { Glyph } from "../../components/Glyph";
import { MutedIcon } from "../../components/icons/icons";
import { useT } from "../../i18n";
import { playSound, usePlayer } from "../../services/audio/player";
import { padSoundKey, type Square } from "./squares";
import styles from "./Pads.module.css";

const COLUMNS = 7;
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };

interface PadsProps {
  squares: Square[];
  chosen: string | null;
  onChoose: (key: string) => void;
  /** The square a file is being held over. */
  under?: string | null;
  /** Marks the squares changed over what the pack came with. */
  showSwapped?: boolean;
}

/** The 28 sounds of a pack. Pressing one plays it. */
export function Pads({ squares, chosen, onChoose, under, showSwapped }: PadsProps) {
  const t = useT();
  const { playing, failed } = usePlayer();

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const step = STEP[event.key];
    if (!step) return;
    const pads = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const next = pads[pads.indexOf(document.activeElement as HTMLButtonElement) + step];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  return (
    <div className={styles.pads} onKeyDown={moveFocus}>
      {squares.map((square) => {
        const { key, meta, assignment, name, holds, sound } = square;
        const soundKey = padSoundKey(key);
        const classes = [
          styles.pad,
          styles[meta.category],
          styles[assignment.state],
          playing === soundKey ? styles.playing : "",
          failed === soundKey ? styles.failed : "",
          under === key ? styles.under : "",
          showSwapped && square.swapped ? styles.swapped : "",
        ];
        return (
          <button
            key={key}
            type="button"
            data-pad={key}
            className={classes.filter(Boolean).join(" ")}
            aria-pressed={chosen === key}
            aria-label={`${name}. ${holds}`}
            onClick={() => {
              onChoose(key);
              if (sound) void playSound({ ...sound, key: soundKey });
            }}
          >
            {meta.unheard && (
              <span className={styles.unheard} title={t(`square.unheard.${meta.unheard}`)}>
                <MutedIcon size={16} />
              </span>
            )}
            <Glyph event={meta.id.event} />
            <span>{name}</span>
          </button>
        );
      })}
    </div>
  );
}
