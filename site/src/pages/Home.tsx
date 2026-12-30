import type { CSSProperties } from 'react';
import { Check, Laptop } from 'lucide-react';
import { BuildFilm } from '../BuildFilm';
import { Conductor, Player, type PlayerId } from '../band/cast';
import { DownloadCount } from '../DownloadCount';
import { BackDrawing, CartridgePile, ManualDrawing, PickDrawing, PutDrawing } from '../Drawings';
import { Layout } from '../Layout';
import { Questions } from '../Questions';
import { SavedTape } from '../SavedTape';
import { Shelf } from '../Shelf';
import type { Lang, Translate } from '../i18n';
import type { EraId } from '../scenes/sounds.generated.ts';
import { Tower } from '../scenes/tower/Tower';
import { useLatestVersion } from '../useLatestRelease';

/** Who takes the stage at the end, each with the hat of another year. */
const BAND: Array<[PlayerId, EraId]> = [['permission', 'vista'], ['usb', 'xp'], ['bin', '95'], ['error', '98'], ['notify', '7'], ['warn', '10'], ['minimize', '98']];

interface HomeProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

export function Home({ lang, t, downloadHref }: HomeProps) {
  const version = useLatestVersion();
  const versionLabel = version ? `${t('d.os')} · v${version}` : t('d.os');

  const steps = [
    { title: t('how.oneTitle'), text: t('how.oneText'), drawing: <PickDrawing /> },
    { title: t('how.twoTitle'), text: t('how.twoText'), drawing: <PutDrawing /> },
    { title: t('how.threeTitle'), text: t('how.threeText'), drawing: <BackDrawing /> },
  ];

  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} homeAnchors route="home">
      <Tower t={t} downloadHref={downloadHref} />
      <Shelf t={t} />

      <section className="program" id="features">
        <div className="container">
          <h2>{t('p.title')} <em>{t('p.titleEm')}</em></h2>
          {/* One photograph per language: the window in it speaks the language of the page. */}
          <picture>
            <source srcSet={`/img/program-${lang}.avif`} type="image/avif" />
            <img src={`/img/program-${lang}.webp`} alt={t('a11y.shot')} width={1600} height={1000} loading="lazy" decoding="async" />
          </picture>
          <ul>
            {(['one', 'two'] as const).map((n) => (
              <li key={n}>
                <h3>{t(`f.${n}Title`)}</h3>
                <p>{t(`f.${n}Text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="make" id="make">
        <div className="container">
          <div>
            <h2>{t('make.title')}</h2>
            <p>{t('make.text')}</p>
            <CartridgePile />
          </div>
          <BuildFilm lang={lang} t={t} />
        </div>
      </section>

      <section className="safety container" id="safety">
        <SavedTape label={t('s.badge')} />
        <div>
          <h2>{t('s.title')} <em>{t('s.titleEm')}</em></h2>
          <ul>
            {(['one', 'two', 'three'] as const).map((n) => (
              <li key={n}><Check size={22} strokeWidth={3.5} aria-hidden="true" /><p><strong>{t(`s.${n}Title`)}</strong>{t(`s.${n}Text`)}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="how" id="how">
        <div className="container">
          <h2>{t('how.title')} <em>{t('how.titleEm')}</em></h2>
          <p className="how-intro">{t('how.intro')}</p>
          <ol>
            {/* The cable of a speaker, from one step to the next. */}
            <svg className="how-cable" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true"><path d="M26 46C26 78 74 112 74 142S26 200 26 236 40 270 40 302" /></svg>
            {steps.map(({ title, text, drawing }, index) => (
              <li key={title}>
                {drawing}
                <div>
                  <b aria-hidden="true">{index + 1}</b>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="manual">
        <div className="container">
          <div className="manual-scene">
            <ManualDrawing />
            <div className="player"><Conductor era="xp" /></div>
          </div>
          <div>
            <h2>{t('how.manualTitle')}</h2>
            <p>{t('how.manualText')}</p>
          </div>
        </div>
      </section>

      <Questions t={t} />

      <section className="last-call" id="download">
        <div className="container">
          <h2>{t('d.title')} <em>{t('d.titleEm')}</em></h2>
          <p>{t('d.text')}</p>
          <a className="sun-button" href={downloadHref}><Laptop size={22} aria-hidden="true" /> {t('d.cta')} <small>{versionLabel}</small></a>
          <DownloadCount lang={lang} t={t} />
          <p className="last-call-note">{t('dl.unsigned')}</p>
        </div>
        <div className="last-call-stage" aria-hidden="true">
          {BAND.map(([id, era], i) => <div key={id} className="player" style={{ '--i': i } as CSSProperties}><Player id={id} era={era} count={1} /></div>)}
        </div>
      </section>
    </Layout>
  );
}
