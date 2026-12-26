import { Home } from './pages/Home';
import { StartGuide, XpGuide } from './pages/Guides';
import { ChangelogPage, DownloadPage, NotFoundPage, PrivacyPage } from './pages/Pages';
import { INSTALLER_URL } from './useLatestRelease';
import { translator, type Lang } from './i18n';
import type { RouteId } from './routes';

export interface AppProps {
  lang: Lang;
  route: RouteId;
}

export function App({ lang, route }: AppProps) {
  const shared = { lang, t: translator(lang), downloadHref: INSTALLER_URL };

  switch (route) {
    case 'download':
      return <DownloadPage {...shared} />;
    case 'changelog':
      return <ChangelogPage {...shared} />;
    case 'privacy':
      return <PrivacyPage {...shared} />;
    case 'guideXp':
      return <XpGuide {...shared} />;
    case 'guideStart':
      return <StartGuide {...shared} />;
    case 'notFound':
      return <NotFoundPage {...shared} />;
    default:
      return <Home {...shared} />;
  }
}
