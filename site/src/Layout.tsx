import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Download, Github, Menu, X } from 'lucide-react';
import { LANGS, LANG_NAMES, type Lang, type Translate } from './i18n';
import { hrefTo, type RouteId } from './routes';
import { REPO_URL } from './useLatestRelease';

export const ICON_PATH = '/img/chimer-mark.svg';

interface LayoutProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
  /** Home shows in-page anchors; the other pages link back to sections. */
  homeAnchors?: boolean;
  /**
   * Which page this is. Passed in rather than read
   * from window.location so the server and the client render the same hrefs —
   * reading location during SSR yields "/" and mismatches on hydration.
   */
  route: RouteId;
  children: ReactNode;
}

export function Layout({ lang, t, downloadHref, homeAnchors, route, children }: LayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const home = hrefTo(lang, 'home');
  const anchor = (hash: string) => (homeAnchors ? hash : `${home}${hash}`);

  return (
    <main className="site-shell">
      <nav className="nav">
        <a href={home} className="brand" aria-label={t('a11y.home')}>
          <img src={ICON_PATH} alt="" className="brand-icon" />
          <span>chimer</span>
        </a>
        <div className={`nav-links ${menuOpen ? 'is-open' : ''}`}>
          <a href={anchor('#packs')} onClick={() => setMenuOpen(false)}>{t('nav.packs')}</a>
          <a href={anchor('#how')} onClick={() => setMenuOpen(false)}>{t('nav.howItWorks')}</a>
          <a href={hrefTo(lang, 'changelog')} onClick={() => setMenuOpen(false)}>{t('nav.changelog')}</a>
          <a href={hrefTo(lang, 'download')} onClick={() => setMenuOpen(false)}>{t('nav.download')}</a>
        </div>
        <div className="nav-actions">
          <a className="github-link" href={REPO_URL} target="_blank" rel="noreferrer">
            <Github size={16} /> {t('nav.openSource')}
          </a>
          <a className="nav-download" href={downloadHref}>
            <Download size={16} /> {t('nav.get')}
          </a>
          <button className="menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label={t('a11y.menu')} aria-expanded={menuOpen}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {children}

      <footer className="footer">
        <div className="container">
          <div className="footer-line">
            <a href={home} className="brand">
              <img src={ICON_PATH} alt="" className="brand-icon" />
              <span>chimer</span>
            </a>
            <a href={hrefTo(lang, 'guideXp')}>{t('gxp.link')}</a>
            <a href={hrefTo(lang, 'guideStart')}>{t('gon.link')}</a>
            <a href={hrefTo(lang, 'privacy')}>{t('foot.privacy')}</a>
            <a href={hrefTo(lang, 'changelog')}>{t('foot.changelog')}</a>
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight size={15} />
            </a>
          </div>
          {/*
            Real links, one per language, rather than a JavaScript switcher. A
            switcher is why only the default language ever got indexed.
          */}
          <nav className="lang-bar" aria-label={t('lang.label')}>
            {LANGS.map((code) => (
              <a key={code} href={hrefTo(code, route)} className={code === lang ? 'is-current' : ''} hrefLang={code}>
                {LANG_NAMES[code]}
              </a>
            ))}
          </nav>
          <p className="legal">{t('foot.legal')}</p>
        </div>
      </footer>
    </main>
  );
}
