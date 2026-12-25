import { useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { Play, Square } from 'lucide-react';
import { HeroActions, HeroTitle, type HeroProps } from './HeroCopy';
import { ERAS, type Era, type EraId, type SoundId } from './sounds.generated';
import { eraById, screenshotFor, useHeroSound } from './useHeroSound';
import './keys.css';

const LABEL: Record<EraId, string> = { 95: '95', 98: '98', xp: 'XP', vista: 'Vista', 7: '7', 10: '10' };
const SMALL_SOUNDS: SoundId[] = ['error', 'bin', 'usb', 'notify', 'permission'];
const BARS = 44;

/** The opening sound's real shape, as one path that both orientations share. */
function shapePath(shape: number[]): string {
  return shape
    .map((value, i) => {
      const half = value / 2;
      return `M${i * 10 + 2} ${50 - half}h6v${value}h-6z`;
    })
    .join('');
}

function Wave({ era, playing, count }: { era: Era; playing: boolean; count: number }) {
  const sound = era.sounds.start;
  if (!sound?.shape) return null;
  const id = `shape-${era.id}`;
  const style = { '--ms': `${sound.ms}ms` } as CSSProperties;
  return (
    <span className="wave" style={style} aria-hidden="true">
      <svg className="wave-across" viewBox={`0 0 ${BARS * 10} 100`} preserveAspectRatio="none">
        <path id={id} d={shapePath(sound.shape)} />
      </svg>
      <svg className="wave-down" viewBox={`0 0 100 ${BARS * 10}`} preserveAspectRatio="none">
        <use href={`#${id}`} transform="matrix(0 1 1 0 0 0)" />
      </svg>
      {playing && (
        <span className="wave-lit" key={count}>
          <svg className="wave-across" viewBox={`0 0 ${BARS * 10} 100`} preserveAspectRatio="none">
            <use href={`#${id}`} />
          </svg>
          <svg className="wave-down" viewBox={`0 0 100 ${BARS * 10}`} preserveAspectRatio="none">
            <use href={`#${id}`} transform="matrix(0 1 1 0 0 0)" />
          </svg>
        </span>
      )}
    </span>
  );
}

/**
 * Option 2: six Windows as six piano keys. Pressing one plays its opening
 * sound, along the real shape of that sound, and opens the app on that pack.
 */
export function KeysHero({ lang, t, downloadHref, onDownload }: HeroProps) {
  const [open, setOpen] = useState<EraId>('xp');
  // Pictures are fetched when a key first opens, and stay.
  const [seen, setSeen] = useState<EraId[]>(['xp']);
  const { playing, count, play, prepare } = useHeroSound();

  const press = (era: Era, key: HTMLElement) => {
    // On a phone the keys are stacked, so closing one above would pull the key
    // just pressed out from under the finger. This holds it where it was.
    const top = key.getBoundingClientRect().top;
    flushSync(() => setOpen(era.id));
    const moved = key.getBoundingClientRect().top - top;
    if (Math.abs(moved) > 20) window.scrollBy({ top: moved, behavior: 'instant' });
    setSeen((list) => (list.includes(era.id) ? list : [...list, era.id]));
    play(era.id, 'start');
  };

  const nowPlaying = playing
    ? t('play.playing', { sound: t(`play.${playing.sound}`), name: eraById(playing.era).name })
    : '';

  return (
    <section className="keys-hero" id="top">
      <div className="keys-top">
        <HeroTitle t={t} />
        <div className="keys-side">
          <HeroActions t={t} downloadHref={downloadHref} onDownload={onDownload} />
        </div>
      </div>

      <div className="keys-board">
        <p className="keys-hint" id="keys-hint">{t('play.tapKeys')}</p>
        <div className="keys" role="group" aria-labelledby="keys-hint">
          {ERAS.map((era) => {
            const isOpen = open === era.id;
            const starts = playing?.era === era.id && playing.sound === 'start';
            return (
              <div
                key={era.id}
                className={`key key-${era.id}${isOpen ? ' is-open' : ''}${playing?.era === era.id ? ' is-playing' : ''}`}
                onPointerEnter={() => prepare(era)}
              >
                <button
                  type="button"
                  className="key-press"
                  aria-expanded={isOpen}
                  aria-label={`${era.name}, ${era.year}. ${starts ? t('play.stop') : t('play.start')}`}
                  onFocus={() => prepare(era)}
                  onClick={(event) => press(era, event.currentTarget)}
                >
                  <span className="key-name">{LABEL[era.id]}</span>
                  <Wave era={era} playing={starts} count={count} />
                  <span className="key-icon" aria-hidden="true">
                    {starts ? <Square size={16} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                  </span>
                </button>

                {/* React 18 has no type for inert, but passes it through. */}
                <div className="key-body" {...(isOpen ? {} : { inert: '' })}>
                  {seen.includes(era.id) && (
                    <img
                      className="key-app"
                      src={screenshotFor(lang, era.id)}
                      alt={t('play.app', { name: era.name })}
                      width={1440}
                      height={900}
                      decoding="async"
                    />
                  )}
                  <div className="key-sounds">
                    {SMALL_SOUNDS.filter((sound) => era.sounds[sound]).map((sound) => {
                      const on = playing?.era === era.id && playing.sound === sound;
                      return (
                        <button
                          type="button"
                          key={sound}
                          className={on ? 'chip is-on' : 'chip'}
                          style={{ '--ms': `${era.sounds[sound]?.ms ?? 0}ms` } as CSSProperties}
                          aria-label={`${t(`play.${sound}`)}, ${era.name}`}
                          onClick={() => play(era.id, sound)}
                        >
                          {on && <span className="chip-fill" key={count} aria-hidden="true" />}
                          <span className="chip-text">{t(`play.${sound}S` as 'play.binS')}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="only-heard" aria-live="polite">{nowPlaying}</p>
    </section>
  );
}
