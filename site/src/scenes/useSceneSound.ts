import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { takeTurn } from '../oneSound';
import { ERAS, type EraId, type SoundId } from './sounds.generated.ts';

export interface Playing {
  era: EraId;
  sound: SoundId;
  /** That Windows did this without a sound: the scene moves, nothing is heard. */
  silent: boolean;
}

/** Where the sound is, read on every frame: `k` from 0 to 1 and how loud it is right now. */
export interface Beat {
  k: number;
  loud: number;
}

const SILENT_MS = 1100;
const REST: Beat = { k: 0, loud: 0 };
export const soundOf = (era: EraId, sound: SoundId) => ERAS.find((e) => e.id === era)?.sounds[sound];

/**
 * The sounds of a scene. Nothing is loaded or heard until the
 * person touches something: `warm` fetches the file when the pointer gets there.
 */
export function useSceneSound() {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const now = useRef<{ playing: Playing; from: number } | null>(null);
  const timer = useRef(0);
  const files = useRef(new Map<string, HTMLAudioElement>());

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    now.current = null;
    window.clearTimeout(timer.current);
    setPlaying(null);
  }, []);

  const warm = useCallback((era: EraId, sound: SoundId) => {
    const file = soundOf(era, sound);
    if (!file || files.current.has(file.url)) return;
    const element = new Audio(file.url);
    element.preload = 'auto';
    files.current.set(file.url, element);
  }, []);

  const play = useCallback((era: EraId, sound: SoundId) => {
    const before = now.current?.playing;
    const file = soundOf(era, sound);
    // Pressing a long one again stops it; a short one just rings again.
    const again = before?.era === era && before.sound === sound && (file?.ms ?? 0) > 1500;
    stop();
    if (again) return;
    takeTurn(stop);
    const next: Playing = { era, sound, silent: !file };
    now.current = { playing: next, from: performance.now() };
    setPlaying(next);
    const end = () => {
      if (now.current?.playing === next) stop();
    };
    if (!file) {
      timer.current = window.setTimeout(end, SILENT_MS);
      return;
    }
    warm(era, sound);
    const element = files.current.get(file.url)!;
    audio.current = element;
    element.currentTime = 0;
    element.volume = 0.8;
    element.onended = end;
    // Without the network the scene still plays its part, on the clock.
    element.play().then(
      () => { if (now.current?.playing === next) now.current.from = performance.now(); },
      () => {
        // An element that failed once stays failed: the next press asks for the file again.
        files.current.delete(file.url);
        if (now.current?.playing === next) timer.current = window.setTimeout(end, file.ms);
      },
    );
  }, [stop, warm]);

  const beat = useCallback((): Beat => {
    const current = now.current;
    if (!current) return REST;
    const file = soundOf(current.playing.era, current.playing.sound);
    const passed = audio.current?.currentTime ? audio.current.currentTime * 1000 : performance.now() - current.from;
    if (!file) return { k: Math.min(1, passed / SILENT_MS), loud: 0 };
    return { k: Math.min(1, passed / file.ms), loud: parseInt(file.loud[Math.floor(passed / 50)] ?? '0', 36) / 35 };
  }, []);

  useEffect(() => stop, [stop]);
  return useMemo(() => ({ playing, play, stop, warm, beat }), [playing, play, stop, warm, beat]);
}
