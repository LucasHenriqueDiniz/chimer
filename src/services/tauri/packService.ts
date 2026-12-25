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

/** The folder every applied sound lives in, as it shows up in a path. */
const PACKS_FOLDER = "\\com.sounddeck.app\\packs\\";

/** Set when the applied pack is nothing but silences and Windows sounds. */
const APPLIED_WITHOUT_FILES_KEY = `${APPLIED_PACK_KEY}.withoutFiles`;

/**
 * Whether Windows is still playing what was applied. The id above is only a
 * memory: picking another scheme in the Windows Sound panel, or uninstalling
 * and installing again, leaves it pointing at a pack that is no longer there —
 * and a pack believed to be applied cannot be applied again.
 */
async function isStillApplied(): Promise<boolean> {
  if (!isRunningInTauri()) return true;
  try {
    // Such a pack leaves no file to look for, so the memory is all there is.
    if (localStorage.getItem(APPLIED_WITHOUT_FILES_KEY)) return true;
    const events = await scanEvents();
    return events.some((e) => e.current_sound?.toLowerCase().includes(PACKS_FOLDER));
  } catch {
    return true;
  }
}

/** Returns the applied pack id, or null when Windows has moved on from it. */
export async function getAppliedPackId(): Promise<string | null> {
  if (appliedPackId && !(await isStillApplied())) clearAppliedPackId();
  return delay(appliedPackId, 120);
}

export function clearAppliedPackId(): void {
  appliedPackId = null;
  externallyChanged = false;
  try {
    localStorage.removeItem(APPLIED_PACK_KEY);
    localStorage.removeItem(APPLIED_WITHOUT_FILES_KEY);
  } catch {
    // Non-fatal: the id stays correct for this session either way.
  }
}

export function setAppliedPack(pack: SoundPack): void {
  appliedPackId = pack.id;
  externallyChanged = false;
  try {
    localStorage.setItem(APPLIED_PACK_KEY, pack.id);
    if (pack.assignments.some((a) => a.state === "pack")) localStorage.removeItem(APPLIED_WITHOUT_FILES_KEY);
    else localStorage.setItem(APPLIED_WITHOUT_FILES_KEY, "1");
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
