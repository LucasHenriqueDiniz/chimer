import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import type { Lang, Translate } from '../../i18n';
import { topCopy } from '../copy.ts';
import { ERAS, type EraId, type SoundId } from '../sounds.generated.ts';
import { soundOf, useTopSound } from '../useTopSound.ts';
import { Backdrop } from './Backdrop';
import { Conductor, Player, type PlayerId } from './cast';
import './orchestra.css';

interface TopProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

const PLAYERS: PlayerId[] = ['permission', 'minimize', 'usb', 'notify', 'bin', 'error', 'warn'];
const CLOSE_MS = 430;
const CROWD = 17;

export function OrchestraTop({ lang, t, downloadHref }: TopProps) {
  const copy = topCopy(lang);
  const { playing, play, stop, warm, beat } = useTopSound();
  const root = useRef<HTMLElement>(null);
  const [era, setEra] = useState<EraId>('98');
  /** The year whose set is on stage; it only changes behind the closed curtain. */
  const [set, setSet] = useState<EraId>('98');
  const [count, setCount] = useState(1);
  const [clap, setClap] = useState(0);
  const last = useRef<SoundId | null>(null);

  const choose = (id: EraId) => {
    if (id === era) return;
    stop();
    setEra(id);
  };
  useEffect(() => {
    if (era === set) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setSet(era), calm ? 0 : CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [era, set]);

  // While something plays, the stage gets how loud it is, frame by frame.
  useEffect(() => {
    const element = root.current;
    if (!element || !playing) return;
    let frame = requestAnimationFrame(function step(time) {
      const { loud } = beat();
      element.style.setProperty('--loud', loud.toFixed(3));
      element.style.setProperty('--shake', (Math.sin(time / 27) * loud).toFixed(3));
      frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      element.style.setProperty('--loud', '0');
      element.style.setProperty('--shake', '0');
    };
  }, [playing, beat]);

  // The opening played to the end earns flowers.
  useEffect(() => {
    if (playing) last.current = playing.sound;
    else if (last.current === 'start') { last.current = null; setClap((n) => n + 1); }
  }, [playing]);

  // Everybody follows the pointer with their eyes.
  const look = useCallback((event: React.PointerEvent) => {
    const element = root.current;
    if (!element || event.pointerType === 'touch') return;
    element.style.setProperty('--ex', (((event.clientX / window.innerWidth) * 2 - 1.4) * 1.2).toFixed(2));
    element.style.setProperty('--ey', (((event.clientY / window.innerHeight) * 2 - 1) * 1).toFixed(2));
  }, []);

  const press = (sound: SoundId) => {
    if (sound === 'notify' && soundOf(set, sound)) setCount((n) => n + 1);
    play(set, sound);
  };
  const now = ERAS.find((e) => e.id === set)!;
  const everybody = playing?.sound === 'start';
  const sign = playing ? (playing.silent ? copy.silent : copy.sounds[playing.sound]) : now.year;

  return (
    <section className={`orchestra era-${set} ${era !== set ? 'is-changing' : ''} ${playing && !playing.silent ? 'is-busy' : ''} ${everybody ? 'is-all' : ''}`} id="top" ref={root} onPointerMove={look}>
      <div className="orchestra-words">
        <h1>{copy.orchestra.title}</h1>
        <p className="orchestra-about">{copy.about}</p>
        <div className="orchestra-actions">
          <a className="orchestra-get" href={downloadHref}><ArrowDownToLine size={20} aria-hidden="true" /> {copy.cta}</a>
          <a className="orchestra-packs" href="#packs">{copy.packs}</a>
        </div>
        <p className="orchestra-note">{t('dl.unsigned')}</p>
      </div>

      <div className="stage">
        <Backdrop era={set} />
        <div className="riser" /><div className="boards" /><div className="dim" />
        <div className="players">
          <button type="button" className={`player is-conductor ${everybody ? 'is-playing' : ''}`} style={{ gridArea: 'conductor' }} aria-label={`${copy.sounds.start}, ${now.name}`} onPointerEnter={() => warm(set, 'start')} onClick={() => press('start')}>
            <Conductor era={set} />
          </button>
          {PLAYERS.map((id, i) => {
            const silent = !now.sounds[id];
            const mine = playing?.sound === id || (everybody && !silent);
            return (
              <button
                key={id} type="button" style={{ gridArea: id, '--i': i } as CSSProperties}
                className={`player is-${id} ${mine ? 'is-playing' : ''} ${silent ? 'is-asleep' : ''}`}
                aria-label={`${copy.sounds[id]}, ${now.name}${silent ? `. ${copy.silent}` : ''}`}
                onPointerEnter={() => warm(set, id)} onClick={() => press(id)}
              >
                <Player id={id} era={set} count={count} />
                {silent && <span className="zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>}
                {mine && !silent && <span className="tunes" aria-hidden="true"><i>♪</i><i>♫</i><i>♪</i></span>}
              </button>
            );
          })}
        </div>
        <div className="drape drape-left" /><div className="drape drape-right" />
        <div className="valance" />
        <p className="sign" aria-hidden="true"><b>{now.name}</b><span>{sign}</span></p>
        {clap > 0 && <div className="flowers" key={clap} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
      </div>

      <div className="lip">
        <p className="orchestra-hint">{copy.orchestra.hint}</p>
        <div className="years" role="group" aria-label={copy.orchestra.years}>
          {ERAS.map((e) => (
            <button key={e.id} type="button" className="year" aria-pressed={era === e.id} aria-label={e.name} onClick={() => choose(e.id)}>{e.name.replace('Windows ', '')}</button>
          ))}
        </div>
      </div>
      <div className="crowd" aria-hidden="true">
        {Array.from({ length: CROWD }, (_, i) => (
          <svg key={i} viewBox="0 0 40 56" style={{ '--i': i, '--up': ((i * 7) % 5) / 5 } as CSSProperties}><path d="M4 3v40l10-9 7 17 9-4-7-16h14z" fill={i % 3 ? '#fff' : '#221436'} stroke={i % 3 ? '#221436' : '#fff'} strokeWidth="3.500" strokeLinejoin="round" /></svg>
        ))}
      </div>
    </section>
  );
}
