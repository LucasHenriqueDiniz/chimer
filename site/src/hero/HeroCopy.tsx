import { ArrowDownToLine, ArrowDown, Check } from 'lucide-react';
import type { Translate } from '../i18n';
import './tone.css';

export interface HeroProps {
  lang: string;
  t: Translate;
  downloadHref: string;
  onDownload: () => void;
}

export function HeroTitle({ t }: { t: Translate }) {
  return (
    <h1>
      {t('h.title')} <em>{t('h.titleEm')}</em>
    </h1>
  );
}

export function HeroActions({ t, downloadHref, onDownload }: Omit<HeroProps, 'lang'>) {
  return (
    <>
      <p className="top-text">{t('h.text')}</p>
      <div className="top-actions">
        <a className="top-download" href={downloadHref} onClick={onDownload}>
          <ArrowDownToLine size={20} aria-hidden="true" /> {t('h.cta')}
        </a>
        <a className="top-link" href="#packs">
          {t('h.explore')} <ArrowDown size={17} aria-hidden="true" />
        </a>
      </div>
      <ul className="top-notes">
        <li><Check size={16} aria-hidden="true" /> {t('h.free')}</li>
        <li><Check size={16} aria-hidden="true" /> {t('h.noAdmin')}</li>
        <li><Check size={16} aria-hidden="true" /> {t('h.eyebrow')}</li>
      </ul>
    </>
  );
}
