import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowDownToLine, Pause, Play, Square, VolumeX } from 'lucide-react';
import type { Translate, TranslationKey } from '../../i18n';
import type { EraId, SoundId } from '../sounds.generated.ts';
import { soundOf, useSceneSound } from '../useSceneSound.ts';
import { FIRST, FLOORS, NAME_OF, PACK_OF, ROOM_H, ROOM_W, SLAB, cameraAt, floorAt, layoutFor, roomY, rowOf, type Layout } from './layout.ts';
import { SPOTS } from './rooms.ts';
import { Scene, type Now } from './scene.ts';
import './tower.css';

/** Until someone touches it, the lift visits every floor once, by itself and in silence. */
const VISIT_MS = 4200;
/** From the chair to the lift, and from the lift to the chair. */
const LEAVE_MS = 200;
const ENTER_MS = 420;
const TOUCH = 44;
const BARS = 9;

interface Ride {
  from: number;
  to: number;
  before: EraId;
  start: number;
  ms: number;
}

const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
const between = (k: number) => Math.max(0, Math.min(1, k));

/**
 * The top of the page: one person, one computer with the Windows of today, and
 * a floor for the sounds of each year. Choosing one takes the lift there.
 */
export function Tower({ t, downloadHref }: { t: Translate; downloadHref: string }) {
  const { playing, play, warm, beat } = useSceneSound();
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [chosen, setChosen] = useState<EraId>(FIRST);
  /** The floor the lift is passing: the name in the title counts with it. */
  const [shown, setShown] = useState<EraId>(FIRST);
  const [aim, setAim] = useState<SoundId | null>(null);
  const [still, setStill] = useState(false);
  const touched = useRef(false);
  const live = useRef({ chosen, aim, playing, still });
  live.current = { chosen, aim, playing, still };

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setStill(true);
    const measure = () => {
      const box = view.current!.getBoundingClientRect();
      const words = sign.current!.getBoundingClientRect();
      const beside = window.matchMedia('(min-width: 860px)').matches;
      const next = layoutFor(box.width, box.height, window.devicePixelRatio, beside ? words.right - box.left : 0);
      setLayout((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(view.current!);
    watch.observe(sign.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (still) return;
    let left = FLOORS.length;
    const timer = window.setInterval(() => {
      if (touched.current || left === 0) return window.clearInterval(timer);
      if (document.hidden) return;
      left -= 1;
      setChosen((id) => FLOORS[(FLOORS.indexOf(id) + 1) % FLOORS.length]);
    }, VISIT_MS);
    return () => window.clearInterval(timer);
  }, [still]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d', { alpha: false });
    if (!element || !context || !layout) return;
    const L = layout;
    const scene = new Scene(L);
    const image = new ImageData(new Uint8ClampedArray(scene.sheet.px.buffer as ArrayBuffer), L.w, L.h);
    const first = live.current.chosen;
    const ride: Ride = { from: rowOf(first), to: rowOf(first), before: first, start: -1e6, ms: 1 };
    let goal = first;
    let passing = first;
    let row = ride.to;
    let seconds = 6;
    let last = performance.now();
    let drawn = 0;
    let frame = 0;
    let visible = true;

    const draw = (time: number) => {
      frame = visible ? requestAnimationFrame(draw) : 0;
      const { chosen: want, aim: pointed, playing: sound, still: frozen } = live.current;
      if (want !== goal) {
        ride.before = goal;
        ride.from = row;
        ride.to = rowOf(want);
        ride.start = time + (Number.isInteger(row) ? LEAVE_MS : 0);
        ride.ms = 260 + Math.abs(ride.to - row) * 130;
        goal = want;
      }
      const moving = time - ride.start < ride.ms + ENTER_MS;
      // Pixel art is happy at 12 frames a second; it only runs faster while something is going on.
      if (!moving && time - drawn < (sound ? 30 : 80)) return;
      const passed = Math.min(0.1, (time - last) / 1000);
      last = drawn = time;
      if (!frozen || sound) seconds += passed;

      const k = frozen ? 1 : between((time - ride.start) / ride.ms);
      row = ride.from + (ride.to - ride.from) * ease(k);
      if (k === 1) row = ride.to;
      const waiting = time < ride.start;
      const inside = (time - ride.start - ride.ms) / ENTER_MS;
      let person: Now['person'] = 'desk';
      if (!frozen && waiting) person = { at: between((ride.start - time) / LEAVE_MS), out: true };
      else if (!frozen && k < 1) person = 'lift';
      else if (!frozen && inside < 1) person = { at: between(inside), out: false };

      const heard = beat();
      scene.paint({
        t: seconds, chosen: goal, before: ride.before, k: between((k - 0.35) / 0.65), row, person,
        aim: pointed, playing: sound ? { sound: sound.sound, silent: sound.silent, ...heard } : null,
      });
      context.putImageData(image, 0, 0);
      world.current!.style.transform = `translate3d(0, ${-Math.round(cameraAt(L, row)) * L.scale}px, 0)`;
      root.current!.style.setProperty('--loud', sound ? heard.loud.toFixed(2) : '0');
      const near = floorAt(row);
      if (near !== passing) setShown((passing = near));
    };
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
    });
    watch.observe(element);
    frame = requestAnimationFrame(draw);
    return () => { watch.disconnect(); cancelAnimationFrame(frame); };
  }, [layout, beat]);

  /** The sound starts with the touch, not with the arrival: it is the answer to it. */
  const choose = (id: EraId) => {
    touched.current = true;
    setChosen(id);
    play(id, 'start');
  };
  const press = (sound: SoundId) => { touched.current = true; play(chosen, sound); };
  const nameOf = (sound: SoundId) => t(`sound.${sound}` as TranslationKey);
  const s = layout?.scale ?? 1;

  return (
    <section className={`tower ${playing && !playing.silent ? 'is-loud' : ''}`} ref={root}>
      <div className="tower-sign" ref={sign}>
        <div className="tower-head">
          <h1>{t('top.title')} <span className="tower-name"><span key={shown}>{NAME_OF[shown]}</span></span></h1>
          <span className="tower-bars" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</span>
          <button type="button" className="tower-listen" onPointerEnter={() => warm(chosen, 'start')} onClick={() => choose(chosen)} aria-label={t(playing ? 'top.stop' : 'top.listen', { name: NAME_OF[chosen] })}>
            {playing ? <Square size={22} fill="currentColor" aria-hidden="true" /> : <Play size={24} fill="currentColor" aria-hidden="true" />}
          </button>
        </div>
        <div className="tower-panel" role="group" aria-label={t('top.pick')}>
          {FLOORS.map((id) => (
            <button key={id} type="button" aria-pressed={chosen === id} aria-label={t('top.plate', { name: NAME_OF[id] })} onPointerEnter={() => warm(id, 'start')} onClick={() => choose(id)}>{NAME_OF[id]}</button>
          ))}
        </div>
        <p className="tower-about">{t('top.about')}</p>
        <a className="tower-get" href={downloadHref}><ArrowDownToLine size={22} aria-hidden="true" /> {t('h.cta')}</a>
        <p className="tower-note">{t('dl.unsigned')}</p>
      </div>

      <div className="tower-view" ref={view}>
        <canvas ref={canvas} width={layout?.w} height={layout?.h} style={layout ? { width: layout.w * s, height: layout.h * s } : undefined} role="img" aria-label={t('top.scene')} />
        {layout && (
          <div className="tower-world" ref={world} style={{ left: layout.roomX * s, width: ROOM_W * s }}>
            {FLOORS.map((id) => {
              const lit = id === chosen;
              const heard = lit ? playing : null;
              return (
                <div key={id} style={{ top: roomY(rowOf(id)) * s, height: (ROOM_H + SLAB) * s }} className={lit ? 'is-lit' : ''}>
                  {/* The buttons of the lift do the same for whoever uses a keyboard. */}
                  <button type="button" className="tower-room" tabIndex={-1} aria-hidden="true" onPointerEnter={() => warm(id, 'start')} onClick={() => choose(id)} />
                  {lit && SPOTS.map((spot) => {
                    const w = Math.max(TOUCH, spot.w * s);
                    const h = Math.max(TOUCH, spot.h * s);
                    return (
                      <button
                        key={spot.sound} type="button" className="tower-spot"
                        aria-label={`${nameOf(spot.sound)}, ${t('top.plate', { name: NAME_OF[id] })}${soundOf(id, spot.sound) ? '' : `. ${t('scene.silent')}`}`}
                        style={{ left: (spot.x + spot.w / 2) * s - w / 2, top: (spot.y + spot.h / 2) * s - h / 2, width: w, height: h }}
                        onPointerEnter={() => { warm(id, spot.sound); setAim(spot.sound); }} onPointerLeave={() => setAim(null)}
                        onFocus={() => setAim(spot.sound)} onBlur={() => setAim(null)} onClick={() => press(spot.sound)}
                      />
                    );
                  })}
                  <p className="tower-plate" style={{ height: (SLAB - 2) * s }}>
                    <b>{t('top.plate', { name: NAME_OF[id] })}</b>
                    {heard?.silent && <span><VolumeX size={18} aria-hidden="true" /> {t('scene.silent')}</span>}
                    {lit && !heard?.silent && <a href={`#pack-${PACK_OF[id]}`}>{t('top.pack')} <ArrowDown size={16} strokeWidth={3} aria-hidden="true" /></a>}
                  </p>
                </div>
              );
            })}
          </div>
        )}
        <button type="button" className="tower-pause" onClick={() => setStill((on) => !on)} aria-label={t(still ? 'scene.resume' : 'scene.pause')}>
          {still ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}
