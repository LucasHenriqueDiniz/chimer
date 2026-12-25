import { useEffect, useState } from 'react';

/**
 * Two separate things on purpose:
 *
 * - The download button is a plain link to a name that never changes. Every
 *   release carries a copy of its installer called Chimer-setup.exe, and
 *   GitHub sends this address to the newest published one. It needs no script,
 *   no API answer and no redeploy, so there is nothing in it that can go stale.
 * - Everything said *about* the release (its number, date and notes) comes from
 *   the GitHub API, and is simply left out when GitHub doesn't answer.
 */

const REPO = 'LucasHenriqueDiniz/chimer';
export const REPO_URL = `https://github.com/${REPO}`;
export const INSTALLER_URL = `${REPO_URL}/releases/latest/download/Chimer-setup.exe`;

export interface ReleaseAsset {
  name: string;
  browser_download_url: string;
}

export interface Release {
  tag_name: string;
  published_at: string;
  html_url: string;
  body: string;
  draft: boolean;
  prerelease: boolean;
  assets: ReleaseAsset[];
}

/** Shared across pages so a nav + page render doesn't cost two API calls. */
let cache: Promise<Release[]> | null = null;

function fetchReleases(): Promise<Release[]> {
  if (!cache) {
    cache = fetch(`https://api.github.com/repos/${REPO}/releases`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<Release[]>;
      })
      .then((releases) => releases.filter((r) => !r.draft && !r.prerelease))
      .catch(() => {
        // Rate limiting is the likely cause and it's transient — don't poison
        // the cache, so a later page view can try again.
        cache = null;
        return [];
      });
  }
  return cache;
}

export function useReleases(): { releases: Release[]; loading: boolean } {
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void fetchReleases().then((list) => {
      if (cancelled) return;
      setReleases(list);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { releases, loading };
}

/** The newest published version, or null until GitHub has said. */
export function useLatestVersion(): string | null {
  const { releases } = useReleases();
  return releases[0]?.tag_name.replace(/^v/, '') ?? null;
}
