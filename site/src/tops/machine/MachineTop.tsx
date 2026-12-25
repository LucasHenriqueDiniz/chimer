import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Pointer } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import type { Lang, Translate } from '../../i18n';
import { topCopy } from '../copy.ts';
import { ERAS, type EraId, type SoundId } from '../sounds.generated.ts';
import { useTopSound } from '../useTopSound.ts';
import { Desktop } from './Desktop';
import { machineWords } from './words';
import './machine.css';

interface TopProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

const JUMP_MS = 620;
/** The knob goes from -120° to 120°, one stop per year. */
const STEP = 48;
const angleOf = (i: number) => -120 + i * STEP;

export function MachineTop({ lang, t, downloadHref }: TopProps) {
  const copy = topCopy(lang);
  const words = machineWords(lang);
  const sound = useTopSound();
  const [index, setIndex] = useState(1);
  /** The year the machine is in; it stays in the old one until the jump is over. */
  const [landed, setLanded] = useState(1);
  const [tries, setTries] = useState(0);
  const root = useRef<HTMLElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const jumping = index !== landed;
  const era = ERAS[landed];
  const plugged = tries >= 3;

  const go = (next: number) => {
    const to = Math.max(0, Math.min(ERAS.length - 1, next));
    if (to === index) return;
    sound.stop();
    setIndex(to);
  };
  useEffect(() => {
    if (index === landed) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => { setLanded(index); setTries(0); }, calm ? 0 : JUMP_MS);
    return () => window.clearTimeout(timer);
  }, [index, landed]);

  const { playing, beat } = sound;
  useEffect(() => {
    const element = root.current;
    if (!element || !playing) return;
    let frame = requestAnimationFrame(function step() {
      element.style.setProperty('--loud', beat().loud.toFixed(3));
      frame = requestAnimationFrame(step);
    });
    return () => { cancelAnimationFrame(frame); element.style.setProperty('--loud', '0'); };
  }, [playing, beat]);

  const turn = (event: Pointer) => {
    if (!(event.buttons & 1) && event.type !== 'pointerdown') return;
    const box = knob.current!.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < 10) return;
    go(Math.round(((Math.atan2(x, -y) * 180) / Math.PI + 120) / STEP));
  };
  const keys = (event: KeyboardEvent) => {
    const to = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: ERAS.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    go(to);
  };
  const play = (id: SoundId) => sound.play(era.id, id);

  // Nobody ever gets it right the first time.
  const plug = () => {
    if (plugged) { setTries(0); return; }
    setTries((n) => n + 1);
    if (tries === 2) play('usb');
  };
  const year = ERAS[index].year;

  return (
    <section className={`machine era-${era.id as EraId} to-${ERAS[index].id} ${jumping ? 'is-jumping' : ''} ${playing ? 'is-loud' : ''}`} id="top" ref={root}>
      <div className="machine-year" aria-hidden="true">
        {String(year).split('').map((digit, i) => (
          <span key={i}><i style={{ '--digit': digit } as CSSProperties}>{'0123456789'.split('').map((d) => <b key={d}>{d}</b>)}</i></span>
        ))}
      </div>
      <div className="machine-words">
        <h1>{words.title[0]} <em>{year}</em>{words.title[1]}</h1>
        <p className="machine-about">{copy.about}</p>
        <div className="machine-actions">
          <a className="machine-get" href={downloadHref}><ArrowDownToLine size={20} aria-hidden="true" /> {copy.cta}</a>
          <a className="machine-packs" href="#packs">{copy.packs}</a>
        </div>
        <p className="machine-note">{t('dl.unsigned')}</p>
      </div>

      <div className="contraption">
        <div className="rings" aria-hidden="true"><i /><i /><i /></div>
        <div className="monitor" key={era.id}>
          <div className="speaker speaker-left" aria-hidden="true" /><div className="speaker speaker-right" aria-hidden="true" />
          <div className="glass"><Desktop era={era} words={words} play={play} warm={sound.warm} playing={playing} /><div className="static" aria-hidden="true" /></div>
          <div className="chin" aria-hidden="true"><span>chimer {era.year}</span><i /></div>
        </div>
        <div className="neck" aria-hidden="true" />

        <div className="console">
          <div className="aerial" aria-hidden="true"><i /></div>
          <div className="dial">
            <div
              className="knob" ref={knob} role="slider" tabIndex={0} aria-label={words.dial} aria-valuemin={0} aria-valuemax={ERAS.length - 1} aria-valuenow={index} aria-valuetext={`${ERAS[index].name}, ${year}`}
              style={{ '--turn': `${angleOf(index)}deg` } as CSSProperties} onKeyDown={keys}
              onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); turn(event); }} onPointerMove={turn}
            ><i /></div>
            {ERAS.map((e, i) => (
              <button key={e.id} type="button" className="mark" aria-pressed={i === index} aria-label={e.name} style={{ '--at': `${angleOf(i)}deg` } as CSSProperties} onClick={() => go(i)}><span>{e.name.replace('Windows ', '')}</span></button>
            ))}
          </div>
          <p className="machine-hint">{words.hint}</p>
          <button type="button" className={`stick try-${tries}`} aria-label={plugged ? words.pull : words.stick} onPointerEnter={() => sound.warm(era.id, 'usb')} onClick={plug}>
            <span className="port" aria-hidden="true" /><span className="pen" aria-hidden="true"><i /></span>
            {tries > 0 && <em key={tries} role="status">{plugged && !era.sounds.usb ? copy.silent : words.wrong[Math.min(2, tries - 1)]}</em>}
          </button>
        </div>
        <div className="wheels" aria-hidden="true"><i /><i /></div>
      </div>
    </section>
  );
}
