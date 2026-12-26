import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Download, Pause, Play } from 'lucide-react';
import { Player, type PlayerId } from '../band/cast';
import { Layout } from '../Layout';
import { takeTurn } from '../oneSound';
import { hrefTo } from '../routes';
import type { Lang, Translate, TranslationKey } from '../i18n';
import { ERAS, type EraId, type SoundId } from '../scenes/sounds.generated.ts';

/*
 * Pages for what people type into a search box. Each one answers in its first
 * lines, shows the way without Chimer too, and says what can't be done.
 */
interface GuideProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

interface Act { who: PlayerId; era: EraId; sound: SoundId }

const NAMES: Record<SoundId, TranslationKey> = { start: 'g.start', error: 'sound.error', usb: 'sound.usb', bin: 'sound.bin' };
const XP_ACTS: Act[] = [
  { who: 'notify', era: 'xp', sound: 'start' }, { who: 'error', era: 'xp', sound: 'error' },
  { who: 'usb', era: 'xp', sound: 'usb' }, { who: 'bin', era: 'xp', sound: 'bin' },
];
/** No start sound among these: it is the one that can't be changed. */
const OTHER_ACTS: Act[] = [
  { who: 'error', era: '98', sound: 'error' }, { who: 'usb', era: 'xp', sound: 'usb' },
  { who: 'bin', era: '95', sound: 'bin' }, { who: 'error', era: '7', sound: 'error' },
];

/** The band on a stage: each one plays the sound of the Windows whose hat it wears. */
function Stage({ t, acts, withYear = false }: { t: Translate; acts: Act[]; withYear?: boolean }) {
  const [playing, setPlaying] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(null);
  }, []);

  const listen = (index: number, url: string) => {
    if (playing === index) return stop();
    takeTurn(stop);
    stop();
    const next = new Audio(url);
    audio.current = next;
    next.volume = 0.7;
    next.onended = () => audio.current === next && stop();
    setPlaying(index);
    next.play().catch(() => audio.current === next && stop());
  };

  return (
    <ul className="guide-stage">
      {acts.map(({ who, era, sound }, i) => {
        const windows = ERAS.find((e) => e.id === era)!;
        const heard = windows.sounds[sound];
        const name = withYear ? `${t(NAMES[sound])} · ${windows.name.replace('Windows ', '')}` : t(NAMES[sound]);
        return heard && (
          <li key={i} className={playing === i ? 'is-playing' : ''} style={{ '--i': i } as CSSProperties}>
            <button type="button" aria-pressed={playing === i} aria-label={t('c.listenTo', { name: `${t(NAMES[sound])}, ${windows.name}` })} onClick={() => listen(i, heard.url)}>
              <span className="player"><Player id={who} era={era} count={1} /></span>
              <span className="guide-name">{playing === i ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />} {name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const Steps = ({ t, keys }: { t: Translate; keys: TranslationKey[] }) => <ol className="page-steps">{keys.map((key) => <li key={key}>{t(key)}</li>)}</ol>;

function Get({ lang, t }: { lang: Lang; t: Translate }) {
  return (
    <div className="page-card guide-get">
      <div>
        <h2>{t('g.whose.h')}</h2>
        <p>{t('g.whose.p')}</p>
      </div>
      <a className="solid-button" href={hrefTo(lang, 'download')}><Download size={20} aria-hidden="true" /> {t('g.cta')}</a>
    </div>
  );
}

export function XpGuide({ lang, t, downloadHref }: GuideProps) {
  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} route="guideXp">
      <header className="guide-top">
        <div className="container"><h1>{t('gxp.h')}</h1><p>{t('gxp.lead')}</p></div>
        <Stage t={t} acts={XP_ACTS} />
      </header>
      <div className="page guide container">
        <h2 className="page-h2">{t('g.chimer.h')}</h2>
        <Steps t={t} keys={['gxp.c1', 'gxp.c2', 'gxp.c3']} />
        <picture>
          <source srcSet={`/img/program-${lang}.avif`} type="image/avif" />
          <img className="guide-shot" src={`/img/program-${lang}.webp`} alt={t('a11y.shot')} width={1600} height={1000} loading="lazy" decoding="async" />
        </picture>
        <h2 className="page-h2">{t('g.hand.h')}</h2>
        <Steps t={t} keys={['gxp.m1', 'gxp.m2', 'gxp.m3', 'gxp.m4']} />
        <p className="guide-note">{t('gxp.mnote')}</p>
        <h2 className="page-h2">{t('gxp.mute.h')}</h2>
        <p>{t('gxp.mute.p')}</p>
        <a className="text-link" href={hrefTo(lang, 'guideStart')}>{t('gon.link')} <ArrowRight size={18} aria-hidden="true" /></a>
        <Get lang={lang} t={t} />
      </div>
    </Layout>
  );
}

export function StartGuide({ lang, t, downloadHref }: GuideProps) {
  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} route="guideStart">
      <header className="guide-top is-violet">
        <div className="container"><h1>{t('gon.h')}</h1><p>{t('gon.lead')}</p></div>
        <Stage t={t} acts={OTHER_ACTS} withYear />
      </header>
      <div className="page guide container">
        <h2 className="page-h2">{t('gon.t.h')}</h2>
        <Steps t={t} keys={['gon.t1', 'gon.t2', 'gon.t3']} />
        <h2 className="page-h2">{t('gon.why.h')}</h2>
        <p>{t('gon.why.p')}</p>
        <h2 className="page-h2">{t('gon.can.h')}</h2>
        <p>{t('gon.can.p')}</p>
        <a className="text-link" href={hrefTo(lang, 'guideXp')}>{t('gxp.link')} <ArrowRight size={18} aria-hidden="true" /></a>
        <h2 className="page-h2">{t('g.hand.h')}</h2>
        <p>{t('gon.hand.p')}</p>
        <h2 className="page-h2">{t('gon.login.h')}</h2>
        <p>{t('gon.login.p')}</p>
        <Get lang={lang} t={t} />
      </div>
    </Layout>
  );
}
