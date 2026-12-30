import { useEffect, useState } from 'react';
import { countDownloads } from './downloads';

/**
 * Two separate things on purpose:
 *
 * - The download button is a plain link to a name that never changes. Every
 *   release carries a copy of its installer called Chimer-setup.exe, and
 *   GitHub sends this address to the newest published one. It needs no script,
 *   no API answer and no redeploy, so there is nothing in it that can go stale.
 * - Everything said *about* the releases (the number, date and notes, and how
 *   often they were downloaded) comes from the GitHub API, and is simply left
 *   out when GitHub doesn't answer.
 */

const REPO = 'LucasHenriqueDiniz/chimer';
export const REPO_URL = `https://github.com/${REPO}`;
export const INSTALLER_URL = `${REPO_URL}/releases/latest/download/Chimer-setup.exe`;

export interface ReleaseAsset {
  name: string;
  download_count: number;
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

interface Releases {
  releases: Release[];
  /** Downloads of every installer, pre-releases included. 0 until GitHub has said. */
  downloads: number;
}

const NONE: Releases = { releases: [], downloads: 0 };

/** Shared across pages so a nav + page render doesn't cost two API calls. */
let cache: Promise<Releases> | null = null;

function fetchReleases(): Promise<Releases> {
  if (!cache) {
    cache = fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<Release[]>;
      })
      .then((all) => ({ releases: all.filter((r) => !r.draft && !r.prerelease), downloads: countDownloads(all) }))
      .catch(() => {
        // Rate limiting is the likely cause and it's transient — don't poison
        // the cache, so a later page view can try again.
        cache = null;
        return NONE;
      });
  }
  return cache;
}

export function useReleases(): Releases & { loading: boolean } {
  const [found, setFound] = useState(NONE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void fetchReleases().then((answer) => {
      if (cancelled) return;
      setFound(answer);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { ...found, loading };
}

/** The newest published version, or null until GitHub has said. */
export function useLatestVersion(): string | null {
  const { releases } = useReleases();
  return releases[0]?.tag_name.replace(/^v/, '') ?? null;
}
