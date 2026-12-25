/**
 * What a GitHub release list means to this app. Kept free of imports, storage
 * and network so every answer GitHub could give is testable with `npm test`.
 */

export interface ReleaseInfo {
  /** As tagged, e.g. "v0.6.0". */
  version: string;
  url: string;
  /** Release body, one entry per non-empty line. */
  notes: string[];
}

/** Only a plain release tag. "v0.7.0-beta.1" is not one, whatever GitHub's flag says. */
const RELEASE_TAG = /^v?\d+(\.\d+){1,3}$/i;

function parseVersion(tag: string): number[] {
  return tag
    .replace(/^v/i, "")
    .split("-")[0]
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
}

/** Returns > 0 when `a` is newer than `b`. */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * The published releases in a GitHub API answer, newest version first. Anything
 * that doesn't look like one is left out, so a broken answer is an empty list.
 */
export function readReleases(raw: unknown): ReleaseInfo[] {
  if (!Array.isArray(raw)) return [];
  const releases: ReleaseInfo[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "object" || item === null) continue;
    const { tag_name, html_url, body, draft, prerelease } = item as Record<string, unknown>;
    // Both flags have to be there and say no: a missing one is an answer we don't understand.
    if (draft !== false || prerelease !== false) continue;
    if (typeof tag_name !== "string" || !RELEASE_TAG.test(tag_name)) continue;
    releases.push({
      version: tag_name,
      url: typeof html_url === "string" ? html_url : "",
      notes: (typeof body === "string" ? body : "")
        .split("\n")
        .map((line) => line.trim().replace(/^[-*]\s*/, ""))
        .filter(Boolean),
    });
  }
  return releases.sort((a, b) => compareVersions(b.version, a.version));
}

/** The newest release, or null if it isn't newer than the running version. */
export function pickUpdate(releases: ReleaseInfo[], running: string): ReleaseInfo | null {
  const newest = releases[0];
  return newest && compareVersions(newest.version, running) > 0 ? newest : null;
}
