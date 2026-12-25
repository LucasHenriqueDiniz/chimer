import { playPreviewTone } from "./tonePreview";

/**
 * The one place a sound is played from. Every play button used to own its
 * audio, so pressing a second one left the first going underneath: Windows 98
 * opens so quietly that what you heard after Jungle was still Jungle.
 */
export type PreviewState = "idle" | "playing" | "failed";

export interface PreviewSource {
  /** The pack's real file. Without it, a tone picked from `seed` stands in. */
  audioUrl?: string;
  seed: string;
  durationMs?: number;
  volume?: number;
}

let finishCurrent: ((state: PreviewState) => void) | null = null;

export function stopPreview(): void {
  finishCurrent?.("idle");
}

/**
 * Plays `source` in place of whatever was playing. `onState` hears "playing" at
 * once and then exactly one "idle" or "failed", also when another sound takes
 * over. Returns a stop that does nothing once this sound is no longer the one
 * playing.
 */
export function startPreview(source: PreviewSource, onState?: (state: PreviewState) => void): () => void {
  stopPreview();

  let silence = () => {};
  const finish = (state: PreviewState) => {
    if (finishCurrent !== finish) return;
    finishCurrent = null;
    silence();
    onState?.(state);
  };
  finishCurrent = finish;
  onState?.("playing");

  if (source.audioUrl) {
    const audio = new Audio(source.audioUrl);
    audio.volume = source.volume ?? 1;
    audio.onended = () => finish("idle");
    audio.onerror = () => finish("failed");
    silence = () => audio.pause();
    audio.play().catch(() => finish("failed"));
  } else {
    const tone = playPreviewTone(source.seed, source.durationMs);
    const timer = setTimeout(() => finish("idle"), tone.durationMs);
    silence = () => {
      clearTimeout(timer);
      tone.stop();
    };
  }

  return () => finish("idle");
}
