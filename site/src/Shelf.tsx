import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import type { Translate } from './i18n';
import { takeTurn } from './oneSound';
import { PACKS, PACK_COUNT } from './packs.generated';

/** The Windows with a floor in the building, oldest first: every floor has where to lead. */
const FIRST = PACKS.slice(0, 6).sort((a, b) => (a.releaseYear ?? 0) - (b.releaseYear ?? 0));
const REST = PACKS.slice(6);

/** The packs as they look in the program: cartridges on a shelf. */
export function Shelf({ t }: { t: Translate }) {
  const [all, setAll] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(null);
  }, []);

  /** The sound that Windows opened with. */
  const listen = (id: string, url: string) => {
    if (playing === id) return stop();
    takeTurn(stop);
    stop();
    const next = new Audio(url);
    audio.current = next;
    next.volume = 0.7;
    next.onended = () => audio.current === next && stop();
    setPlaying(id);
    next.play().catch(() => audio.current === next && stop());
  };

  return (
    <section className="shelf" id="shelf">
      <div className="container">
        <div className="shelf-top">
          <h2>{t('c.title', { count: PACK_COUNT })} <em>{t('c.titleEm')}</em></h2>
          <p>{t('c.text')}</p>
        </div>
        <ul className="tapes">
          {(all ? [...FIRST, ...REST] : FIRST).map((pack) => (
            <li key={pack.id} id={`pack-${pack.id}`} className={playing === pack.id ? 'is-playing' : ''}>
              <button
                type="button" className="tape" disabled={!pack.previewUrl} aria-pressed={playing === pack.id}
                aria-label={t('c.listenTo', { name: pack.name })} onClick={() => listen(pack.id, pack.previewUrl!)}
                style={{ '--case': pack.gradientFrom } as CSSProperties}
              >
                <span className="tape-case">
                  {pack.coverUrl && <img src={pack.coverUrl} alt="" loading="lazy" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} />}
                  <b aria-hidden="true">{pack.name[0]}</b>
                </span>
                {pack.previewUrl && <span className="tape-play">{playing === pack.id ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</span>}
              </button>
              <h3>{pack.name}</h3>
              <p>{[pack.releaseYear, t('c.sounds', { count: pack.soundCount })].filter(Boolean).join(' · ')}</p>
            </li>
          ))}
        </ul>
        {REST.length > 0 && (
          <button type="button" className="solid-button" onClick={() => setAll(!all)} aria-expanded={all}>
            {all ? t('c.showFewer') : t('c.showAll', { count: PACK_COUNT })}
          </button>
        )}
      </div>
    </section>
  );
}
