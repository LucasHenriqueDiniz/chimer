import { useSyncExternalStore } from "react";
import { openOwnSound } from "../tauri/soundFileService";
import { playPreviewTone } from "./tonePreview";

/** Where a sound comes from: an address in the catalog or a file on this PC. */
export interface SoundSource {
  url?: string;
  path?: string;
}

export interface Sound extends SoundSource {
  /** Which button this is, so that only that one shows as playing. */
  key: string;
  volume?: number;
}

/** "stopped" is someone pressing pause, or another sound taking over. */
export type Ending = "ended" | "stopped" | "failed";

interface PlayerState {
  playing: string | null;
  failed: string | null;
}

/**
 * The one place a sound is played from. Every play button used to own its
 * audio, so pressing a second one left the first going underneath: Windows 98
 * opens so quietly that what you heard after Jungle was still Jungle.
 */
let state: PlayerState = { playing: null, failed: null };
let finishCurrent: ((how: Ending) => void) | null = null;
const listeners = new Set<() => void>();

function set(next: PlayerState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

export function stopSound(): void {
  finishCurrent?.("stopped");
}

/** Plays `sound` in place of whatever was playing, for `atMost` milliseconds. */
export function playSound(sound: Sound, atMost?: number): Promise<Ending> {
  stopSound();

  return new Promise((resolve) => {
    const undo: Array<() => void> = [];
    const finish = (how: Ending) => {
      if (finishCurrent !== finish) return;
      finishCurrent = null;
      undo.forEach((step) => step());
      set({ playing: null, failed: how === "failed" ? sound.key : null });
      resolve(how);
    };
    finishCurrent = finish;
    set({ playing: sound.key, failed: null });

    const endIn = (ms: number) => {
      const timer = setTimeout(() => finish("ended"), ms);
      undo.push(() => clearTimeout(timer));
    };
    if (atMost) endIn(atMost);

    const start = (address: string) => {
      const audio = new Audio(address);
      audio.volume = sound.volume ?? 1;
      audio.onended = () => finish("ended");
      audio.onerror = () => finish("failed");
      undo.push(() => audio.pause());
      audio.play().catch(() => finish("failed"));
    };

    if (sound.url) {
      start(sound.url);
    } else if (sound.path?.startsWith("blob:")) {
      start(sound.path);
    } else if (sound.path) {
      openOwnSound(sound.path).then(
        (address) => {
          // Something else may have started while the file was being read.
          if (finishCurrent !== finish) return URL.revokeObjectURL(address);
          undo.push(() => URL.revokeObjectURL(address));
          start(address);
        },
        () => finish("failed"),
      );
    } else {
      const tone = playPreviewTone(sound.key);
      undo.push(tone.stop);
      endIn(tone.durationMs);
    }
  });
}

export function toggleSound(sound: Sound): void {
  if (state.playing === sound.key) stopSound();
  else void playSound(sound);
}

export function usePlayer(): PlayerState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
