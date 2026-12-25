import { useState, type ComponentType, type CSSProperties } from 'react';
import { HeroActions, HeroTitle, type HeroProps } from './HeroCopy';
import { BellArt, BinArt, BlindArt, ErrorArt, SpeakerArt, WarnArt } from './DeskArt';
import { ERAS, type EraId, type SoundId } from './sounds.generated';
import { eraById, screenshotFor, useHeroSound } from './useHeroSound';
import './desk.css';

/** Windows 10 has no sound for the bin or for errors, so it stays off this desk. */
const DISCS = ERAS.filter((era) => era.id !== '10');
const LABEL: Record<EraId, string> = { 95: 'Plus! 95', 98: '98', xp: 'XP', vista: 'Vista', 7: '7', 10: '10' };

const THINGS: Array<{ sound: SoundId; Art: ComponentType }> = [
  { sound: 'minimize', Art: BlindArt },
  { sound: 'bin', Art: BinArt },
  { sound: 'notify', Art: BellArt },
  { sound: 'warn', Art: WarnArt },
  { sound: 'error', Art: ErrorArt },
];

/**
 * Option 1: a desk. The things on it are the moments Windows makes a sound,
 * and a disc changes all of them at once, which is what the app does.
 */
export function DeskHero({ lang, t, downloadHref }: HeroProps) {
  const [eraId, setEraId] = useState<EraId>('xp');
  const [previous, setPrevious] = useState<EraId | null>(null);
  const { playing, count, play, prepare } = useHeroSound();
  const era = eraById(eraId);

  const insert = (id: EraId) => {
    if (id !== eraId) {
      setPrevious(eraId);
      setEraId(id);
    }
    play(id, 'start');
  };

  const msOf = (sound: SoundId) => ({ '--ms': `${era.sounds[sound]?.ms ?? 0}ms` }) as CSSProperties;

  return (
    <section className={`desk-hero era-${eraId}${playing ? ' is-loud' : ''}`} id="top">
      <div className="desk-waves" aria-hidden="true">
        <i /><i /><i /><i />
        {playing && <b key={count} />}
      </div>

      <div className="desk-copy">
        <HeroTitle t={t} />
        <HeroActions t={t} downloadHref={downloadHref} />
      </div>

      <div className="desk-top" aria-hidden="true" />

      <div className="desk-pc">
        <span className="speaker"><SpeakerArt /></span>
        <div className="monitor">
          <div className="monitor-screen">
            {previous && <img src={screenshotFor(lang, previous)} alt="" width={1440} height={900} />}
            <img
              key={eraId}
              className={previous ? 'is-new' : undefined}
              src={screenshotFor(lang, eraId)}
              alt={t('play.app', { name: era.name })}
              width={1440}
              height={900}
            />
          </div>
          <span className="monitor-foot" aria-hidden="true" />
        </div>
        <span className="speaker"><SpeakerArt /></span>
      </div>

      <div className="discs">
        <p id="discs-hint">{t('play.pick')}</p>
        <div className="disc-rack" role="group" aria-labelledby="discs-hint">
          {DISCS.map((disc) => {
            const starts = playing?.era === disc.id && playing.sound === 'start';
            return (
              <button
                type="button"
                key={disc.id}
                className={`disc disc-${disc.id}${disc.id === eraId ? ' is-in' : ''}${starts ? ' is-on' : ''}`}
                aria-pressed={disc.id === eraId}
                aria-label={`${disc.name}, ${disc.year}. ${starts ? t('play.stop') : t('play.start')}`}
                onPointerEnter={() => {
                  prepare(disc);
                  new Image().src = screenshotFor(lang, disc.id);
                }}
                onFocus={() => prepare(disc)}
                onClick={() => insert(disc.id)}
              >
                <span className="disc-shine" />
                <span className="disc-name">{LABEL[disc.id].split(' ').map((word) => <span key={word}>{word}</span>)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="desk-hint">{t('play.tapDesk')}</p>

      <div className="desk-things" role="group" aria-label={t('play.tapDesk')} onPointerEnter={() => prepare(era)}>
        {THINGS.map(({ sound, Art }) => {
          const on = playing?.sound === sound;
          return (
            <button
              type="button"
              key={sound}
              className={`thing thing-${sound}${on ? ' is-on' : ''}`}
              style={msOf(sound)}
              aria-label={`${t(`play.${sound}`)}, ${era.name}`}
              onFocus={() => prepare(era)}
              onClick={() => play(eraId, sound)}
            >
              <span className="thing-art" key={on ? count : 'still'}><Art /></span>
              <span className="thing-name">{t(`play.${sound}S` as 'play.binS')}</span>
            </button>
          );
        })}
      </div>
      <p className="only-heard" aria-live="polite">
        {playing ? t('play.playing', { sound: t(`play.${playing.sound}`), name: era.name }) : ''}
      </p>
    </section>
  );
}
