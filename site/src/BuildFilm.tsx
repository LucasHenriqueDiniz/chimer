import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { Lang, Translate } from './i18n';

/**
 * Somebody making a pack, in the language of the page. The page is served with a
 * photo in its place: the film is only asked for when the photo is about to be
 * seen, and never starts by itself for who asked for less movement.
 */
export function BuildFilm({ lang, t }: { lang: Lang; t: Translate }) {
  const frame = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [source, setSource] = useState<string>();
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    setWanted(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    const arrival = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setNear(true); arrival.disconnect(); } }, { rootMargin: '500px' });
    const sight = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.35 });
    arrival.observe(frame.current);
    sight.observe(frame.current);
    return () => { arrival.disconnect(); sight.disconnect(); };
  }, []);

  /*
   * Fetched whole instead of handed to the video as an address: Safari only
   * plays from a server that can send a piece of a file, and ours can't.
   */
  const asked = near && wanted;
  useEffect(() => {
    if (!asked || source || !film.current) return;
    const kind = film.current.canPlayType('video/webm; codecs="av01.0.05M.08"') === 'probably' ? 'webm' : 'mp4';
    const gone = new AbortController();
    fetch(`/img/build-${lang}.${kind}`, { signal: gone.signal })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject(answer.status)))
      .then((blob) => setSource(URL.createObjectURL(blob)))
      // Without the film the photo says the same thing.
      .catch(() => { if (!gone.signal.aborted) setWanted(false); });
    return () => gone.abort();
  }, [asked, lang, source]);

  useEffect(() => {
    const video = film.current;
    if (!video || !source) return;
    // A browser may refuse to start a film by itself (battery saver does).
    if (seen && wanted) video.play().catch((error: DOMException) => { if (error.name === 'NotAllowedError') setWanted(false); });
    else video.pause();
  }, [seen, source, wanted]);

  return (
    <div className="film" ref={frame}>
      <picture>
        <source srcSet={`/img/build-${lang}.avif`} type="image/avif" />
        <img src={`/img/build-${lang}.webp`} alt={t('make.film')} width={1280} height={800} loading="lazy" decoding="async" />
      </picture>
      {/* React sets `muted` as a property only, so nothing of this is in the served HTML. */}
      {near && (
        <>
          <video ref={film} className={started ? 'is-started' : undefined} src={source} muted loop playsInline disablePictureInPicture aria-hidden="true" tabIndex={-1} onPlaying={() => setStarted(true)} />
          <button type="button" onClick={() => setWanted(!wanted)} aria-label={t(wanted ? 'make.pause' : 'make.play')}>
            {wanted ? <Pause size={22} fill="currentColor" aria-hidden="true" /> : <Play size={22} fill="currentColor" aria-hidden="true" />}
          </button>
        </>
      )}
    </div>
  );
}
