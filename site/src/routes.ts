import type { Lang, TranslationKey } from './i18n';
import { LANGS, hrefFor } from './i18n';

export type RouteId = 'home' | 'download' | 'changelog' | 'privacy' | 'guideXp' | 'guideStart' | 'notFound';

interface RouteDef {
  id: RouteId;
  /** Path relative to the language prefix. The guides have the words people search for in it, so it changes with the language. */
  path: string | Record<Lang, string>;
  titleKey: TranslationKey;
  descKey: TranslationKey;
}

export const ROUTES: RouteDef[] = [
  { id: 'home', path: '/', titleKey: 'meta.index.title', descKey: 'meta.index.desc' },
  { id: 'download', path: '/download', titleKey: 'meta.download.title', descKey: 'meta.download.desc' },
  { id: 'changelog', path: '/changelog', titleKey: 'meta.changelog.title', descKey: 'meta.changelog.desc' },
  { id: 'privacy', path: '/privacy', titleKey: 'meta.privacy.title', descKey: 'meta.privacy.desc' },
  {
    id: 'guideXp', titleKey: 'meta.gxp.title', descKey: 'meta.gxp.desc',
    path: { en: '/windows-xp-sounds-windows-11', pt: '/sons-do-windows-xp-no-windows-11', es: '/sonidos-de-windows-xp-en-windows-11', de: '/windows-xp-sounds-windows-11', fr: '/sons-windows-xp-sur-windows-11' },
  },
  {
    id: 'guideStart', titleKey: 'meta.gon.title', descKey: 'meta.gon.desc',
    path: { en: '/change-windows-11-startup-sound', pt: '/mudar-som-de-inicializacao-do-windows-11', es: '/cambiar-sonido-de-inicio-de-windows-11', de: '/windows-11-startsound-aendern', fr: '/changer-son-de-demarrage-windows-11' },
  },
  { id: 'notFound', path: '/404', titleKey: 'meta.404.title', descKey: 'meta.404.desc' },
];

export function routeById(id: RouteId): RouteDef {
  const route = ROUTES.find((r) => r.id === id);
  if (!route) throw new Error(`unknown route: ${id}`);
  return route;
}

const pathIn = (route: RouteDef, lang: Lang) => (typeof route.path === 'string' ? route.path : route.path[lang]);

/** Where a page is in a language. */
export const hrefTo = (lang: Lang, id: RouteId): string => hrefFor(lang, pathIn(routeById(id), lang));

/** Every (language, page) pair the build emits. */
export function allPages(): Array<{ lang: Lang; route: RouteDef; url: string }> {
  const pages = [];
  for (const lang of LANGS) {
    for (const route of ROUTES) {
      // hrefTo is the single place the canonical URL shape is decided, so
      // the sitemap, the canonical tag and every link agree by construction.
      pages.push({ lang, route, url: hrefTo(lang, route.id) });
    }
  }
  return pages;
}

/**
 * Resolves a pathname to a language and page. Used by the client on hydration
 * so it agrees with whatever the prerenderer wrote into that file.
 */
export function resolve(pathname: string): { lang: Lang; id: RouteId } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const segments = clean.split('/').filter(Boolean);

  let lang: Lang = 'en';
  if (segments.length && (LANGS as readonly string[]).includes(segments[0])) {
    lang = segments.shift() as Lang;
  }

  const rest = `/${segments.join('/')}`;
  const route = ROUTES.find((r) => pathIn(r, lang) === rest);
  return { lang, id: route ? route.id : 'notFound' };
}
