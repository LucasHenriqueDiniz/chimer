import { useReleases } from './useLatestRelease';
import type { Lang, Translate } from './i18n';

/** The line is there before GitHub answers, and stays empty if it never does, so nothing around it moves. */
export function DownloadCount({ lang, t }: { lang: Lang; t: Translate }) {
  const { downloads } = useReleases();
  return <p className="download-count">{downloads > 0 && t('d.count', { n: new Intl.NumberFormat(lang).format(downloads) })}</p>;
}
