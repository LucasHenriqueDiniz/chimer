import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDownToLine, Pause, Play } from 'lucide-react';
import type { Lang, Translate } from '../../i18n';
import { topCopy } from '../copy.ts';
import { Sheet } from '../pixel.ts';
import { ERAS, type EraId, type SoundId } from '../sounds.generated.ts';
import { useTopSound } from '../useTopSound.ts';
import { FLOORS, ROOM_H, ROOM_W, SLAB, SPOTS, dissolve, layoutFor, paint, paintStill, rowOf, type Board, type Layout } from './scene.ts';
import './building.css';

interface TopProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

const nameOf = (id: EraId) => ERAS.find((era) => era.id === id)!;
const FIRST: EraId = '95';
/** The lift visits a floor for this long while nobody has touched anything. */
const VISIT_MS = 4600;
const FADE_MS = 520;
const TOUCH = 44;

export function BuildingTop({ lang, t, downloadHref }: TopProps) {
  const copy = topCopy(lang);
  const { playing, play, warm, beat } = useTopSound();
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [board, setBoard] = useState<Board | undefined>();
  const [chosen, setChosen] = useState<EraId>(FIRST);
  const [hover, setHover] = useState<EraId | null>(null);
  const [aim, setAim] = useState<{ era: EraId; sound: SoundId } | null>(null);
  const [frozen, setFrozen] = useState(false);
  const touched = useRef(false);
  const live = useRef({ chosen, hover, aim, playing, frozen });
  live.current = { chosen, hover, aim, playing, frozen };

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setFrozen(true);
  }, []);

  // The words are laid out by CSS alone, and the scene is built around them, so
  // nothing on the page moves when the script arrives.
  useEffect(() => {
    const measure = () => {
      const hero = root.current;
      const text = words.current;
      if (!hero || !text) return;
      const width = hero.clientWidth;
      const box = text.getBoundingClientRect();
      const top = box.top - hero.getBoundingClientRect().top;
      const next = layoutFor(width, window.innerHeight - 64, window.devicePixelRatio, top + box.height + 34);
      const s = next.scale;
      const left = box.left - hero.getBoundingClientRect().left;
      setLayout((old) => (old && JSON.stringify(old) === JSON.stringify(next) ? old : next));
      const at = { x: Math.round(left / s), y: Math.round(top / s), w: Math.round(box.width / s), h: Math.round(box.height / s) };
      setBoard((old) => (old && JSON.stringify(old) === JSON.stringify(at) ? old : at));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(root.current!);
    watch.observe(words.current!);
    void document.fonts?.ready.then(measure);
    return () => watch.disconnect();
  }, []);

  // On a phone the building is climbed by scrolling, and the lift follows.
  useEffect(() => {
    if (!layout?.tall) return;
    const follow = () => {
      const top = root.current!.getBoundingClientRect().top;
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
    if (frozen || !layout || layout.tall) return;
    const timer = window.setInterval(() => {
      if (touched.current || document.hidden) return;
      setChosen((id) => FLOORS[(FLOORS.indexOf(id) + 1) % FLOORS.length]);
    }, VISIT_MS);
    return () => window.clearInterval(timer);
  }, [frozen, layout]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d', { alpha: false });
    if (!element || !context || !layout) return;
    const L = layout;
    const sheet = new Sheet(L.w, L.h);
    const image = new ImageData(new Uint8ClampedArray(sheet.px.buffer as ArrayBuffer), L.w, L.h);
    const stills = new Map<EraId, Sheet>();
    const still = (id: EraId) => {
      if (!stills.has(id)) stills.set(id, paintStill(L, id, board));
      return stills.get(id)!;
    };
    let era = live.current.chosen;
    let from = still(era);
    let since = -FADE_MS;
    let lift = rowOf(L, era);
    let t = 6;
    let last = performance.now();
    let drawn = 0;
    let frame = 0;
    let visible = true;
    const row = (id: EraId) => rowOf(L, id);

    const draw = (time: number) => {
      frame = visible ? requestAnimationFrame(draw) : 0;
      const state = live.current;
      const goal = row(state.chosen);
      const busy = lift !== goal || time - since < FADE_MS || state.playing;
      // Pixel art is happy at 12 frames a second; it runs at 30 only while something is going on.
      if (time - drawn < (busy ? 30 : 80)) return;
      const passed = Math.min(0.1, (time - last) / 1000);
      last = drawn = time;
      if (!state.frozen || state.playing) t += passed;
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
      const box = element.getBoundingClientRect();
      const top = -box.top / L.scale;
      const bottom = top + window.innerHeight / L.scale;
      paint(sheet, k < 1 ? sheet : from, L, {
        t, chosen: era, hover: state.hover, aim: state.aim, lift, board,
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

  const choose = useCallback((id: EraId) => { touched.current = true; setChosen(id); }, []);
  const press = (era: EraId, sound: SoundId) => { choose(era); play(era, sound); };
  const s = layout?.scale ?? 3;

  return (
    <section className="building" id="top" ref={root} style={layout ? ({ height: layout.h * s, '--px': `${s}px` } as CSSProperties) : undefined}>
      <canvas ref={canvas} className="building-scene" width={layout?.w ?? 1} height={layout?.h ?? 1} style={layout ? { width: layout.w * s, height: layout.h * s } : undefined} aria-hidden="true" />
      <div className="building-board" ref={words}>
        <h1>{copy.building.title}</h1>
        <p className="building-about">{copy.about}</p>
        <div className="building-actions">
          <a className="building-get" href={downloadHref}><ArrowDownToLine size={20} aria-hidden="true" /> {copy.cta}</a>
          <a className="building-packs" href="#packs">{copy.packs}</a>
        </div>
        <p className="building-note">{t('dl.unsigned')}</p>
        <p className="building-hint">{copy.building.hint}</p>
      </div>
      {layout?.rooms.map((room) => {
        const era = nameOf(room.id);
        const mine = playing?.era === room.id ? playing : null;
        return (
          <div key={room.id} className="building-room" role="group" aria-label={era.name} onPointerEnter={() => setHover(room.id)} onPointerLeave={() => setHover(null)}>
            <button
              type="button" className="building-floor" aria-pressed={chosen === room.id} aria-label={`${era.name}, ${era.year}`}
              style={{ left: room.x * s, top: room.y * s, width: ROOM_W * s, height: (ROOM_H + SLAB) * s }}
              onClick={() => choose(room.id)}
            />
            <p className="building-plate" style={{ left: room.x * s, top: (room.y + ROOM_H + 1) * s, width: ROOM_W * s, height: (SLAB - 2) * s }} aria-hidden="true">
              <b>{era.name}</b>
              <span>{mine ? `♪ ${copy.sounds[mine.sound]}` : era.year}</span>
            </p>
            {SPOTS[room.id].map((spot) => {
              const w = Math.max(TOUCH, spot.w * s);
              const h = Math.max(TOUCH, spot.h * s);
              return (
                <button
                  key={spot.sound} type="button" className="building-spot" aria-label={`${copy.sounds[spot.sound]}, ${era.name}`}
                  tabIndex={chosen === room.id ? 0 : -1}
                  style={{ left: (room.x + spot.x + spot.w / 2) * s - w / 2, top: (room.y + spot.y + spot.h / 2) * s - h / 2, width: w, height: h }}
                  onPointerEnter={() => { warm(room.id, spot.sound); setAim({ era: room.id, sound: spot.sound }); }}
                  onPointerLeave={() => setAim(null)}
                  onFocus={() => setAim({ era: room.id, sound: spot.sound })}
                  onBlur={() => setAim(null)}
                  onClick={() => press(room.id, spot.sound)}
                />
              );
            })}
          </div>
        );
      })}
      <button type="button" className="building-pause" onClick={() => setFrozen((on) => !on)} aria-label={frozen ? copy.resume : copy.pause}>
        {frozen ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
      </button>
    </section>
  );
}
