import { useAppState } from "../../app/AppState";
import { useT } from "../../i18n";
import { playSound } from "../../services/audio/player";
import type { PackEdits } from "./packEdits";
import { padSoundKey, type Square } from "./squares";
import { useFileDrop } from "./useFileDrop";

/** Takes the .wav files dropped on the squares. Returns the square they are being held over. */
export function useSquareFiles(squares: Square[], edits: PackEdits, onChoose: (key: string) => void): string | null {
  const t = useT();
  const { say } = useAppState();

  return useFileDrop({
    onRefused: (reason) => say({ title: t(reason), bad: true }),
    onDrop: (target, sounds) => {
      // The first goes where it was dropped, and the others to the empty
      // squares after it.
      const at = squares.findIndex((square) => square.key === target);
      const empty = squares.filter((square, i) => i > at && square.assignment.state === "default");
      [squares[at], ...empty].slice(0, sounds.length).forEach((square, i) => edits.useOwnSound(square.meta.id, sounds[i]));
      onChoose(target);
      void playSound({ path: sounds[0].path, key: padSoundKey(target) });
    },
  });
}
