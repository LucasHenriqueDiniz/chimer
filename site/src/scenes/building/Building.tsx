import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Pause, Play } from 'lucide-react';
import type { Translate, TranslationKey } from '../../i18n';
import { Sheet } from '../pixel.ts';
import { ERAS, type EraId, type SoundId } from '../sounds.generated.ts';
import { useSceneSound } from '../useSceneSound.ts';
import { FLOORS, PACK_OF, ROOM_H, ROOM_W, SLAB, type Board, type Layout } from './layout.ts';
import { SPOTS } from './rooms.ts';
import { dissolve, paint, paintStill, rowOf } from './scene.ts';
import './building.css';

interface BuildingProps {
  t: Translate;
  layout: Layout;
  board: Board;
}

const eraOf = (id: EraId) => ERAS.find((era) => era.id === id)!;
const FIRST: EraId = '95';
/** The lift visits a floor for this long while nobody has touched anything. */
const VISIT_MS = 4600;
const FADE_MS = 520;
const TOUCH = 44;

/** The drawing, and everything in it that can be pressed. */
export function Building({ t, layout, board }: BuildingProps) {
  const { playing, play, warm, beat } = useSceneSound();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [chosen, setChosen] = useState<EraId>(FIRST);
  const [aim, setAim] = useState<{ era: EraId; sound: SoundId } | null>(null);
  const [frozen, setFrozen] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const touched = useRef(false);
  const live = useRef({ chosen, aim, playing, frozen });
  live.current = { chosen, aim, playing, frozen };

  // On a phone the building is climbed by scrolling, and the lift follows.
  useEffect(() => {
    if (!layout.tall) return;
    const follow = () => {
      const top = canvas.current!.getBoundingClientRect().top;
      const middle = (window.innerHeight * 0.55 - top) / layout.scale;
      const near = [...layout.rooms].sort((a, b) => Math.abs(a.y + 35 - middle) - Math.abs(b.y + 35 - middle))[0];
      setChosen(near.id);
    };
    follow();
    window.addEventListener('scroll', follow, { passive: true });
    return () => window.removeEventListener('scroll', follow);
  }, [layout]);

  // Until someone touches it, the lift goes up floor by floor by itself.
  useEffect(() => {
    if (frozen || layout.tall) return;
    const timer = window.setInterval(() => {
      if (touched.current || document.hidden) return;
      setChosen((id) => FLOORS[(FLOORS.indexOf(id) + 1) % FLOORS.length]);
    }, VISIT_MS);
    return () => window.clearInterval(timer);
  }, [frozen, layout]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d', { alpha: false });
    if (!element || !context) return;
    const L = layout;
    const sheet = new Sheet(L.w, L.h);
    const image = new ImageData(new Uint8ClampedArray(sheet.px.buffer as ArrayBuffer), L.w, L.h);
    const stills = new Map<EraId, Sheet>();
    const still = (id: EraId) => {
      if (!stills.has(id)) stills.set(id, paintStill(L, id, board));
      return stills.get(id)!;
    };
    const row = (id: EraId) => rowOf(L, id);
    let era = live.current.chosen;
    let from = still(era);
    let since = -FADE_MS;
    let lift = row(era);
    let seconds = 6;
    let last = performance.now();
    let drawn = 0;
    let frame = 0;
    let visible = true;

    const draw = (time: number) => {
      frame = visible ? requestAnimationFrame(draw) : 0;
      const state = live.current;
      const goal = row(state.chosen);
      const busy = lift !== goal || time - since < FADE_MS || state.playing;
      // Pixel art is happy at 12 frames a second; it runs at 30 only while something is going on.
      if (time - drawn < (busy ? 30 : 80)) return;
      const passed = Math.min(0.1, (time - last) / 1000);
      last = drawn = time;
      if (!state.frozen || state.playing) seconds += passed;
      if (state.frozen) lift = goal;
      else if (lift !== goal) {
        const step = passed * Math.max(1.6, Math.abs(goal - lift) * 3.2);
        lift = Math.abs(goal - lift) <= step ? goal : lift + Math.sign(goal - lift) * step;
      }
      if (state.chosen !== era) {
        const now = new Sheet(L.w, L.h);
        dissolve(now, from, still(era), Math.min(1, (time - since) / FADE_MS));
        from = now;
        era = state.chosen;
        since = state.frozen ? time - FADE_MS : time;
      }
      const k = Math.min(1, (time - since) / FADE_MS);
      if (k < 1) dissolve(sheet, from, still(era), k);
      else from = still(era);
      const top = -element.getBoundingClientRect().top / L.scale;
      const bottom = top + window.innerHeight / L.scale;
      paint(sheet, k < 1 ? sheet : from, L, {
        t: seconds, chosen: era, aim: state.aim, lift, board,
        playing: state.playing ? { ...state.playing, ...beat() } : null,
      }, (y, h) => y + h > top - 4 && y < bottom + 4);
      context.putImageData(image, 0, 0);
    };
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
    });
    watch.observe(element);
    frame = requestAnimationFrame(draw);
    return () => { watch.disconnect(); cancelAnimationFrame(frame); };
  }, [layout, board, beat]);

  const visit = (id: EraId) => { touched.current = true; setChosen(id); };
  const nameOf = (sound: SoundId) => t(`sound.${sound}` as TranslationKey);
  const s = layout.scale;

  return (
    <>
      <canvas ref={canvas} className="building-scene" width={layout.w} height={layout.h} style={{ width: layout.w * s, height: layout.h * s }} aria-hidden="true" />
      {layout.rooms.map((room) => {
        const era = eraOf(room.id);
        const mine = playing?.era === room.id ? playing : null;
        return (
          <div key={room.id} role="group" aria-label={era.name} onPointerEnter={(event) => event.pointerType === 'mouse' && visit(room.id)}>
            <a
              className="building-floor" href={`#pack-${PACK_OF[room.id]}`} aria-label={t('street.floor', { name: era.name })}
              style={{ left: room.x * s, top: room.y * s, width: ROOM_W * s, height: (ROOM_H + SLAB) * s }}
              onFocus={() => visit(room.id)}
            />
            <p className={`building-plate ${chosen === room.id ? 'is-lit' : ''}`} style={{ left: room.x * s, top: (room.y + ROOM_H + 1) * s, width: ROOM_W * s, height: (SLAB - 2) * s }} aria-hidden="true">
              <b>{era.name}</b>
              {mine ? <span>{mine.silent ? t('scene.silent') : `♪ ${nameOf(mine.sound)}`}</span> : chosen === room.id ? <span>{t('street.go')} <ArrowDown size={15} strokeWidth={3} /></span> : <span>{era.year}</span>}
            </p>
            {SPOTS[room.id].map((spot) => {
              const w = Math.max(TOUCH, spot.w * s);
              const h = Math.max(TOUCH, spot.h * s);
              return (
                <button
                  key={spot.sound} type="button" className="building-spot" aria-label={`${nameOf(spot.sound)}, ${era.name}`}
                  tabIndex={chosen === room.id ? 0 : -1}
                  style={{ left: (room.x + spot.x + spot.w / 2) * s - w / 2, top: (room.y + spot.y + spot.h / 2) * s - h / 2, width: w, height: h }}
                  onPointerEnter={() => { warm(room.id, spot.sound); setAim({ era: room.id, sound: spot.sound }); }}
                  onPointerLeave={() => setAim(null)}
                  onFocus={() => setAim({ era: room.id, sound: spot.sound })}
                  onBlur={() => setAim(null)}
                  onClick={() => { visit(room.id); play(room.id, spot.sound); }}
                />
              );
            })}
          </div>
        );
      })}
      <button type="button" className="building-pause" onClick={() => setFrozen((on) => !on)} aria-label={t(frozen ? 'scene.resume' : 'scene.pause')}>
        {frozen ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
      </button>
    </>
  );
}
