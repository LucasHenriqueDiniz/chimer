import { SOUND_PACKS } from "../../mocks/packs";
import { isFromChimer, originTag } from "../../lib/schemeMatch";
import type { SoundPack } from "../../types/pack";
import type { SoundEvent } from "../../types/windowsSound";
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

export async function listPacks(): Promise<SoundPack[]> {
  const baseUrl = getConfiguredCatalogBaseUrl();
  const basePacks = baseUrl ? await fetchRemoteCatalog(baseUrl) : await delay(SOUND_PACKS);
  // Custom packs are local-only (see customPackService.ts) and always shown
  // first, regardless of which base catalog is active.
  return [...listCustomPacks(), ...basePacks];
}

/** What Chimer put in Windows, and what Windows plays now. */
export interface WindowsNow {
  appliedId: string | null;
  /** Null when Windows could not be asked. */
  live: SoundEvent[] | null;
}

/** Set when the applied pack is nothing but silences and Windows sounds. */
const APPLIED_WITHOUT_FILES_KEY = `${APPLIED_PACK_KEY}.withoutFiles`;

/** One of our packs, with nothing left to say which. No pack has this id. */
const SOME_PACK = "?";

/** The browser build has no Windows to ask, so it keeps what it would have written. */
let simulated: SoundEvent[] = [];

/**
 * Which pack is there can't be read from the registry — it holds file paths, not
 * a pack — so the id is remembered, and it has to survive a restart. It is only
 * a memory, though: picking another scheme in the Windows Sound panel, or
 * uninstalling and installing again, leaves it pointing at a pack that is gone.
 */
export async function readWindows(): Promise<WindowsNow> {
  let live: SoundEvent[] | null = simulated;
  if (isRunningInTauri()) live = await scanEvents().catch(() => null);

  try {
    const appliedId = localStorage.getItem(APPLIED_PACK_KEY);
    // Such a pack leaves no file to look for, so the memory is all there is.
    const leavesNoFile = localStorage.getItem(APPLIED_WITHOUT_FILES_KEY) !== null;
    if (appliedId && live && !leavesNoFile && !live.some((event) => isFromChimer(event.current_sound))) {
      forgetApplied();
      return { appliedId: null, live };
    }
    // Ours are there, but the memory is gone with the data folder: without this
    // the person would be told those are their own sounds.
    if (!appliedId && live?.some((event) => isFromChimer(event.current_sound))) return { appliedId: SOME_PACK, live };
    return { appliedId, live };
  } catch {
    return { appliedId: null, live };
  }
}

export function forgetApplied(): void {
  simulated = [];
  try {
    localStorage.removeItem(APPLIED_PACK_KEY);
    localStorage.removeItem(APPLIED_WITHOUT_FILES_KEY);
  } catch {
    // Without storage nothing was remembered either.
  }
}

export function rememberApplied(pack: SoundPack): void {
  simulated = pack.assignments.map((a) => ({
    ...a.eventId,
    current_sound:
      a.state === "pack"
        ? `C:\\com.sounddeck.app\\packs\\${a.filePath ? `custom\\${originTag(a.filePath)}-0` : (a.sourcePackId ?? pack.id)}\\${a.fileName}`
        : null,
  }));
  try {
    localStorage.setItem(APPLIED_PACK_KEY, pack.id);
    if (pack.assignments.some((a) => a.state === "pack")) localStorage.removeItem(APPLIED_WITHOUT_FILES_KEY);
    else localStorage.setItem(APPLIED_WITHOUT_FILES_KEY, "1");
  } catch {
    // The pack is in Windows either way; only the name of it is lost.
  }
}
