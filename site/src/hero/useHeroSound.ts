import { useCallback, useEffect, useRef, useState } from 'react';
import { ERAS, type Era, type EraId, type SoundId } from './sounds.generated';

export interface Playing {
  era: EraId;
  sound: SoundId;
}

/**
 * One sound at a time, and only ever after a press. Pressing the one that is
 * playing stops it: some of these openings last eight seconds.
 *
 * `count` goes up on every play, so a drawing can restart its movement when
 * the same thing is pressed twice in a row.
 */
export function useHeroSound() {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [count, setCount] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const warm = useRef(new Map<string, HTMLAudioElement>());

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(null);
  }, []);

  useEffect(() => () => audio.current?.pause(), []);

  /** Fetches an era's sounds once the visitor reaches for them, not on load. */
  const prepare = useCallback((era: Era) => {
    for (const sound of Object.values(era.sounds)) {
      if (warm.current.has(sound.url)) continue;
      const element = new Audio();
      element.preload = 'auto';
      element.src = sound.url;
      warm.current.set(sound.url, element);
    }
  }, []);

  const play = useCallback(
    (eraId: EraId, sound: SoundId) => {
      const same = playing?.era === eraId && playing.sound === sound;
      stop();
      if (same) return;
      const file = ERAS.find((era) => era.id === eraId)?.sounds[sound];
      if (!file) return;
      const element = warm.current.get(file.url) ?? new Audio(file.url);
      warm.current.set(file.url, element);
      element.currentTime = 0;
      element.volume = 0.7;
      audio.current = element;
      const finish = () => {
        if (audio.current === element) stop();
      };
      element.onended = finish;
      element.onerror = finish;
      // Shown before the first byte arrives, so the press is answered at once.
      setPlaying({ era: eraId, sound });
      setCount((n) => n + 1);
      void element.play().catch(finish);
    },
    [playing, stop],
  );

  return { playing, count, play, prepare };
}

export function eraById(id: EraId): Era {
  return ERAS.find((era) => era.id === id) ?? ERAS[0];
}

/** Screens exist in Portuguese and English; the other languages show English. */
export function screenshotFor(lang: string, era: EraId): string {
  return `/img/hero/${lang === 'pt' ? 'pt' : 'en'}-${era}.webp`;
}
