import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Translate } from '../../i18n';
import { PACK_COUNT } from '../../packs.generated';
import { ERAS } from '../sounds.generated.ts';
import { FLOORS, PACK_OF, layoutFor, type Board, type Layout } from './layout.ts';
import type { Building as BuildingType } from './Building';
import './street.css';

/** How far away the building starts to be fetched: a screen, once the page has moved. */
const NEAR = '100% 0px';
/** The street begins right where a laptop's first screen ends, and that isn't seeing it yet. */
const SEEN = '-8px 0px';

/**
 * Out of the theatre and into the street: the words on a hoarding, and a
 * building with a Windows on every floor. A floor leads to its pack.
 *
 * The words and the way to each pack are in the page from the start; the
 * drawing is a file of its own that is only fetched when someone gets near.
 */
export function Street({ t }: { t: Translate }) {
  const root = useRef<HTMLElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ layout: Layout; board: Board } | null>(null);
  const [Building, setBuilding] = useState<typeof BuildingType | null>(null);

  useEffect(() => {
    const measure = () => {
      const street = root.current!.getBoundingClientRect();
      const box = words.current!.getBoundingClientRect();
      const layout = layoutFor(root.current!.clientWidth, window.innerHeight - 64, window.devicePixelRatio, box.height);
      const s = layout.scale;
      const top = layout.dusk * s + (layout.tall ? 34 : 60);
      const board = { x: Math.round((box.left - street.left) / s), y: Math.round(top / s), w: Math.round(box.width / s), h: Math.round(box.height / s) };
      const next = { layout, board };
      setPlace((old) => (old && JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(root.current!);
    watch.observe(words.current!);
    // Without the drawing the hoarding and the links to the packs are still there.
    const fetchIt = () => import('./Building').then((module) => setBuilding(() => module.Building), () => {});
    let near: IntersectionObserver | null = null;
    const look = (margin: string) => {
      near?.disconnect();
      near = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        near!.disconnect();
        window.removeEventListener('scroll', move);
        // Never in the way of the first screen: on a tall one the street already shows.
        if (document.readyState === 'complete') fetchIt();
        else window.addEventListener('load', fetchIt, { once: true });
      }, { rootMargin: margin });
      near.observe(root.current!);
    };
    const move = () => look(NEAR);
    window.addEventListener('scroll', move, { once: true, passive: true });
    look(window.scrollY > 0 ? NEAR : SEEN);
    return () => { watch.disconnect(); near?.disconnect(); window.removeEventListener('scroll', move); window.removeEventListener('load', fetchIt); };
  }, []);

  const { layout, board } = place ?? {};
  const style = layout && board ? ({ height: layout.h * layout.scale, '--board-top': `${board.y * layout.scale}px` } as CSSProperties) : undefined;

  return (
    <section className="street" id="packs" ref={root} style={style}>
      <div className="street-board" ref={words}>
        <h2>{t('street.title')}</h2>
        <p>{t('street.text')}</p>
        <p className="street-hint">{t('street.hint')}</p>
        <a href="#shelf">{t('street.all', { count: PACK_COUNT })}</a>
      </div>
      {Building && layout && board ? (
        <Building t={t} layout={layout} board={board} />
      ) : (
        <ul className="street-floors">
          {[...FLOORS].reverse().map((id) => (
            <li key={id}><a href={`#pack-${PACK_OF[id]}`}>{ERAS.find((era) => era.id === id)!.name}</a></li>
          ))}
        </ul>
      )}
    </section>
  );
}
