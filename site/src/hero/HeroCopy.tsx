import { ArrowDownToLine, ArrowDown, Check } from 'lucide-react';
import type { Translate } from '../i18n';
import './tone.css';

export interface HeroProps {
  lang: string;
  t: Translate;
  downloadHref: string;
}

export function HeroTitle({ t }: { t: Translate }) {
  return (
    <h1>
      {t('h.title')} <em>{t('h.titleEm')}</em>
    </h1>
  );
}

export function HeroActions({ t, downloadHref }: Omit<HeroProps, 'lang'>) {
  return (
    <>
      <p className="top-text">{t('h.text')}</p>
      <div className="top-actions">
        <a className="top-download" href={downloadHref}>
          <ArrowDownToLine size={20} aria-hidden="true" /> {t('h.cta')}
        </a>
        <a className="top-link" href="#packs">
          {t('h.explore')} <ArrowDown size={17} aria-hidden="true" />
        </a>
      </div>
      <p className="top-unsigned">{t('dl.unsigned')}</p>
      <ul className="top-notes">
        <li><Check size={16} aria-hidden="true" /> {t('h.free')}</li>
        <li><Check size={16} aria-hidden="true" /> {t('h.noAdmin')}</li>
        <li><Check size={16} aria-hidden="true" /> {t('h.eyebrow')}</li>
      </ul>
    </>
  );
}
