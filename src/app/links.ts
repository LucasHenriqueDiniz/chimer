import type { Lang } from "../i18n";

/** A new address here also has to go in src-tauri/capabilities/default.json, or the click does nothing. */
export const SUPPORT_URL = "https://lucashdo.com/donate?project=SoundDeck";

/** The site's own page: it always has the newest installer and says how to open it. */
export const downloadPageUrl = (lang: Lang) => `https://chimer.lucashdo.com/${lang === "en" ? "" : `${lang}/`}download/`;
