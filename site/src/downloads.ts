/** The part of a release the count reads. */
export interface CountedRelease {
  draft: boolean;
  assets: { name: string; download_count: number }[];
}

/** How often the installers of every published release were downloaded. */
export function countDownloads(releases: CountedRelease[]): number {
  let total = 0;
  for (const release of releases) {
    if (release.draft) continue;
    for (const asset of release.assets) {
      if (/\.(exe|msi)$/i.test(asset.name)) total += asset.download_count;
    }
  }
  return total;
}
