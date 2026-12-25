import { CURRENT_APPLIED_PACK_ID, SOUND_PACKS } from "../../mocks/packs";
import type { SoundPack } from "../../types/pack";
import { fetchRemoteCatalog, getConfiguredCatalogBaseUrl } from "./remoteCatalogService";
import { listCustomPacks } from "./customPackService";
import { isRunningInTauri, scanEvents } from "./windowsSoundService";

/**
 * Pack listing source. Real by default when VITE_PACKS_BASE_URL is
 * configured (fetches the actual catalog from R2 — see
 * remoteCatalogService.ts); falls back to the local demo packs
 * (src/mocks/packs.ts) otherwise, so the app still works out of the box
 * without any backend configured.
 */

const LATENCY_MS = 420;
const APPLIED_PACK_KEY = "sounddeck.appliedPackId";

function delay<T>(value: T, ms = LATENCY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/**
 * Which pack is currently applied isn't derivable from the registry — the
 * scheme holds file paths, not a pack identity — so it's remembered here.
 * Persisted because the answer has to survive a restart to still be true.
 */
function loadAppliedPackId(): string | null {
  // The demo id is for the browser build only. In the desktop app it made a
  // fresh install claim Windows 7 was applied, and refuse to apply it.
  const fallback = isRunningInTauri() ? null : CURRENT_APPLIED_PACK_ID;
  try {
    return localStorage.getItem(APPLIED_PACK_KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

let appliedPackId: string | null = loadAppliedPackId();
let externallyChanged = false;

export async function listPacks(): Promise<SoundPack[]> {
  const baseUrl = getConfiguredCatalogBaseUrl();
  const basePacks = baseUrl ? await fetchRemoteCatalog(baseUrl) : await delay(SOUND_PACKS);
  // Custom packs are local-only (see customPackService.ts) and always shown
  // first, regardless of which base catalog is active.
  return [...listCustomPacks(), ...basePacks];
}

/** The folder every catalog sound is downloaded to, as it shows up in a path. */
const PACKS_FOLDER = "\\com.sounddeck.app\\packs\\";

/**
 * Whether Windows is still playing what was applied. The id above is only a
 * memory: picking another scheme in the Windows Sound panel, or uninstalling
 * and installing again, leaves it pointing at a pack that is no longer there —
 * and a pack believed to be applied cannot be applied again.
 *
 * A pack made only of the person's own files leaves no trace of itself in the
 * paths, so for those the memory is all there is.
 */
async function isStillApplied(id: string): Promise<boolean> {
  if (!isRunningInTauri() || listCustomPacks().some((pack) => pack.id === id)) return true;
  try {
    const events = await scanEvents();
    return events.some((e) => e.current_sound?.toLowerCase().includes(PACKS_FOLDER));
  } catch {
    return true;
  }
}

/** Returns the applied pack id, or null when Windows has moved on from it. */
export async function getAppliedPackId(): Promise<string | null> {
  if (appliedPackId && !(await isStillApplied(appliedPackId))) clearAppliedPackId();
  return delay(appliedPackId, 120);
}

export function clearAppliedPackId(): void {
  appliedPackId = null;
  externallyChanged = false;
  try {
    localStorage.removeItem(APPLIED_PACK_KEY);
  } catch {
    // Non-fatal: the id stays correct for this session either way.
  }
}

export function setAppliedPackId(id: string): void {
  appliedPackId = id;
  externallyChanged = false;
  try {
    localStorage.setItem(APPLIED_PACK_KEY, id);
  } catch {
    // Non-fatal: the id stays correct for this session either way.
  }
}

/** Demo-only affordance for exercising the "estado alterado externamente" state. */
export function simulateExternalChange(): void {
  externallyChanged = true;
}

export function isExternallyChanged(): boolean {
  return externallyChanged;
}

/** Acknowledges the drift and treats the last-applied pack as authoritative again. */
export function resyncAppliedState(): void {
  externallyChanged = false;
}
