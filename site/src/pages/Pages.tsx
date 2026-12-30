import { ArrowUpRight, Check, Download, FileText, Package, ShieldCheck } from 'lucide-react';
import { DownloadCount } from '../DownloadCount';
import { Layout } from '../Layout';
import { REPO_URL, useReleases, type Release } from '../useLatestRelease';
import type { Lang, Translate } from '../i18n';
import { hrefTo } from '../routes';

interface PageProps {
  lang: Lang;
  t: Translate;
  downloadHref: string;
}

/** Formats an ISO date in the page's own language. */
function formatDate(iso: string, lang: Lang): string {
  try {
    return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function DownloadPage({ lang, t, downloadHref }: PageProps) {
  const { releases, loading } = useReleases();
  const latest: Release | undefined = releases[0];
  const msi = latest?.assets.find((a) => a.name.endsWith('.msi'));

  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} route="download">
      <section className="page container">
        <h1>{t('dl.title')}</h1>
        <p className="page-sub">{t('dl.sub')}</p>

        <div className="page-card">
          {/* The installer never waits for GitHub: only what is said about it does. */}
          {/* What GitHub adds keeps its place while it is missing, so nothing moves when it comes. */}
          <p className="page-note">
            {latest
              ? `v${latest.tag_name.replace(/^v/, '')} · ${t('dl.published')} ${formatDate(latest.published_at, lang)}`
              : loading && t('dl.loading')}
          </p>
          <DownloadCount lang={lang} t={t} />
          <div className="asset-list">
            <a className="asset" href={downloadHref}>
              <Download size={18} /> {t('dl.exe')}
            </a>
            {/* Without an address it is not a link yet: hidden, and out of reach of the keyboard. */}
            <a className="asset" href={msi?.browser_download_url} style={msi ? undefined : { visibility: 'hidden' }}>
              <Package size={18} /> {t('dl.msi')}
            </a>
          </div>
          <p>{t('dl.unsigned')}</p>
          <a className="text-link" href={latest?.html_url} target="_blank" rel="noreferrer" style={latest ? undefined : { visibility: 'hidden' }}>
            {t('dl.viewrelease')} <ArrowUpRight size={15} />
          </a>
        </div>

        <h2 className="page-h2">{t('dl.steps.h')}</h2>
        <ol className="page-steps">
          <li>{t('dl.s1')}</li>
          <li>{t('dl.s2')}</li>
          <li>{t('dl.s3')}</li>
        </ol>

        <h2 className="page-h2">{t('dl.req.h')}</h2>
        <ul className="page-list">
          <li><Check size={16} /> {t('dl.req1')}</li>
          <li><Check size={16} /> {t('dl.req2')}</li>
          <li><Check size={16} /> {t('dl.req3')}</li>
        </ul>

        <h2 className="page-h2">{t('dl.ver.h')}</h2>
        <p className="page-body"><ShieldCheck size={16} /> {t('dl.ver.p')}</p>
      </section>
    </Layout>
  );
}

export function ChangelogPage({ lang, t, downloadHref }: PageProps) {
  const { releases, loading } = useReleases();

  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} route="changelog">
      <section className="page container">
        <h1>{t('cl.title')}</h1>
        <p className="page-sub">{t('cl.sub')}</p>

        {loading && <p className="page-note">{t('dl.loading')}</p>}

        {/* There are versions: an empty list means GitHub didn't answer, or answered "too many requests". */}
        {!loading && releases.length === 0 && (
          <div className="page-card">
            <h2>{t('cl.none.h')}</h2>
            <p>{t('cl.none.p')}</p>
            <a className="primary-button" href={`${REPO_URL}/releases`} target="_blank" rel="noreferrer">{t('cl.none.cta')}</a>
          </div>
        )}

        {releases.map((release, index) => (
          <article className="release" key={release.tag_name}>
            <header>
              <h2>{release.tag_name}</h2>
              {index === 0 && <span className="release-badge">{t('cl.latest')}</span>}
              <span className="release-date">{formatDate(release.published_at, lang)}</span>
            </header>
            {/*
              One bullet per line, straight from the release body. The notes
              are written once, when publishing, and rendered here and in the
              app's "what's new" dialog — never duplicated into the repo.
            */}
            <ul>
              {release.body
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean)
                .map((line, i) => <li key={i}>{line.replace(/^[-*]\s*/, '')}</li>)}
            </ul>
            <a className="text-link" href={release.html_url} target="_blank" rel="noreferrer">
              {t('cl.viewrelease')} <ArrowUpRight size={15} />
            </a>
          </article>
        ))}
      </section>
    </Layout>
  );
}

export function PrivacyPage({ lang, t, downloadHref }: PageProps) {
  const sections: { h: string; p: string; more?: { href: string; text: string } }[] = [
    { h: t('pv.h1'), p: t('pv.p1') },
    { h: t('pv.h2'), p: t('pv.p2') },
    { h: t('pv.h3'), p: t('pv.p3') },
    { h: t('pv.h4'), p: t('pv.p4') },
    // Cloudflare adds the counter to the pages by itself: it isn't in this repository, so nothing here shows it is there.
    { h: t('pv.site.h'), p: t('pv.site.p'), more: { href: 'https://developers.cloudflare.com/web-analytics/data-metrics/', text: t('pv.site.more') } },
    { h: t('pv.h5'), p: t('pv.p5') },
  ];

  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} route="privacy">
      <section className="page container">
        <h1>{t('pv.title')}</h1>
        <p className="page-sub">{t('pv.sub')}</p>
        {sections.map((section) => (
          <div key={section.h}>
            <h2 className="page-h2">{section.h}</h2>
            <p className="page-body">{section.p}</p>
            {section.more && <a className="text-link" href={section.more.href} target="_blank" rel="noreferrer">{section.more.text} <ArrowUpRight size={15} /></a>}
          </div>
        ))}
        <p className="page-note"><FileText size={15} /> {t('pv.updated')}</p>
      </section>
    </Layout>
  );
}

export function NotFoundPage({ lang, t, downloadHref }: PageProps) {
  return (
    <Layout lang={lang} t={t} downloadHref={downloadHref} route="notFound">
      <section className="page container page-404">
        <p className="page-code">{t('nf.code')}</p>
        <h1>{t('nf.h')}</h1>
        <p className="page-sub">{t('nf.p')}</p>
        <div className="hero-actions">
          <a className="primary-button" href={hrefTo(lang, 'home')}>{t('nf.cta')}</a>
          <a className="text-link" href={hrefTo(lang, 'download')}>{t('nav.download')} <ArrowUpRight size={15} /></a>
        </div>
      </section>
    </Layout>
  );
}
