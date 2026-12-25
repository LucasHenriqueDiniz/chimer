import { Check, Laptop } from 'lucide-react';
import { Layout } from '../Layout';
import { SavedTape } from '../SavedTape';
import { Shelf } from '../Shelf';
import type { Lang, Translate, TranslationKey } from '../i18n';
import { Street } from '../scenes/building/Street';
import { OrchestraTop } from '../scenes/orchestra/OrchestraTop';
import { useLatestVersion } from '../useLatestRelease';

interface HomeProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

export function Home({ lang, t, downloadHref }: HomeProps) {
  const version = useLatestVersion();
  const versionLabel = version ? `${t('d.os')} · v${version}` : t('d.os');

  const steps = [
    { title: t('how.oneTitle'), text: t('how.oneText') },
    { title: t('how.twoTitle'), text: t('how.twoText') },
    { title: t('how.threeTitle'), text: t('how.threeText') },
  ];

  // The sixth one sits next to the question it follows from.
  const faqs = ([1, 2, 6, 3, 4, 5] as const).map((n) => ({
    question: t(`faq.q${n}` as TranslationKey),
    answer: t(`faq.a${n}` as TranslationKey),
  }));

  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} homeAnchors routePath="/">
      <OrchestraTop t={t} downloadHref={downloadHref} />
      <Street t={t} />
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
            {(['one', 'two', 'three'] as const).map((n) => (
              <li key={n}>
                <h3>{t(`f.${n}Title`)}</h3>
                <p>{t(`f.${n}Text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="safety container" id="safety">
        <SavedTape label={t('s.badge')} />
        <div>
          <h2>{t('s.title')} <em>{t('s.titleEm')}</em></h2>
          <ul>
            {(['one', 'two', 'three'] as const).map((n) => (
              <li key={n}><Check size={22} strokeWidth={3.500} aria-hidden="true" /><p><strong>{t(`s.${n}Title`)}</strong>{t(`s.${n}Text`)}</p></li>
            ))}
          </ul>
        </div>
      </section>

      {/*
        The page previously said what Chimer is but never answered the thing
        people actually search for — how you change a Windows sound at all.
        These two sections carry that, including the manual Control Panel
        route, which is worth stating plainly even though it argues against
        needing the app.
      */}
      <section className="how" id="how">
        <div className="container">
          <h2>{t('how.title')} <em>{t('how.titleEm')}</em></h2>
          <p className="how-intro">{t('how.intro')}</p>
          <ol>
            {steps.map(({ title, text }, index) => (
              <li key={title}>
                <span aria-hidden="true">{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <div className="how-manual">
            <h3>{t('how.manualTitle')}</h3>
            <p>{t('how.manualText')}</p>
          </div>
        </div>
      </section>

      <section className="faq container" id="faq">
        <h2>{t('faq.title')} <em>{t('faq.titleEm')}</em></h2>
        <div>
          {faqs.map(({ question, answer }) => (
            <div key={question}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="last-call" id="download">
        <div className="container">
          <h2>{t('d.title')} <em>{t('d.titleEm')}</em></h2>
          <p>{t('d.text')}</p>
          <a className="sun-button" href={downloadHref}><Laptop size={22} aria-hidden="true" /> {t('d.cta')} <small>{versionLabel}</small></a>
          <p className="last-call-note">{t('dl.unsigned')}</p>
        </div>
      </section>
    </Layout>
  );
}
