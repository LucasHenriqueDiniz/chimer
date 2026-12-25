import { version as currentVersion } from "../../../package.json";
import { compareVersions, pickUpdate, readReleases, type ReleaseInfo } from "./releases";
import { isUpdateCheckOn } from "./updatePreference";

export type { ReleaseInfo } from "./releases";

/**
 * Reads this project's releases from the public GitHub API — the same source
 * the landing page's changelog uses, so there is exactly one place release
 * notes are written (the release body on GitHub) and no copy to keep in sync.
 *
 * Two consumers: the "new version" banner, and the "what's new" dialog shown
 * after an upgrade. Nothing is ever downloaded or installed from here.
 */

const RELEASES_URL = "https://api.github.com/repos/LucasHenriqueDiniz/chimer/releases?per_page=10";
const CACHE_KEY = "sounddeck.releaseCheck";
/** GitHub is asked at most once a day, whatever it answers. */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 8000;

interface CachedCheck {
  fetchedAt: number;
  /** An upgraded app asks again: the list it had can't include its own notes. */
  askedBy: string;
  releases: ReleaseInfo[];
}

export function getCurrentVersion(): string {
  return currentVersion;
}

function readCache(): CachedCheck | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as Partial<CachedCheck> | null;
    if (!cached || !Array.isArray(cached.releases) || cached.askedBy !== currentVersion) return null;
    const age = Date.now() - (cached.fetchedAt ?? 0);
    // A negative age is a clock that was set back; without this it would never ask again.
    return age >= 0 && age < CACHE_TTL_MS ? (cached as CachedCheck) : null;
  } catch {
    return null;
  }
}

async function ask(): Promise<ReleaseInfo[]> {
  const response = await fetch(RELEASES_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  const releases = response.ok ? readReleases(await response.json().catch(() => null)) : [];
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ fetchedAt: Date.now(), askedBy: currentVersion, releases } satisfies CachedCheck),
    );
  } catch {
    // Without storage there is no once a day, but there is still an answer.
  }
  return releases;
}

let asking: Promise<ReleaseInfo[]> | null = null;

/** Rejects only when GitHub could not be reached; that isn't remembered, so the next launch tries again. */
function fetchReleases(): Promise<ReleaseInfo[]> {
  if (!isUpdateCheckOn()) return Promise.resolve([]);
  const cached = readCache();
  if (cached) return Promise.resolve(cached.releases);
  // The banner and the "what's new" dialog can both want this on the same launch.
  asking ??= ask().finally(() => {
    asking = null;
  });
  return asking;
}

/** The newest published release, or null if it isn't newer than this build. */
export async function checkForUpdate(): Promise<ReleaseInfo | null> {
  return pickUpdate(await fetchReleases(), currentVersion);
}

/** Notes for the running build, used by the "what's new" dialog. */
export async function fetchNotesForCurrentVersion(): Promise<ReleaseInfo | null> {
  const releases = await fetchReleases();
  return releases.find((r) => compareVersions(r.version, currentVersion) === 0) ?? null;
}
