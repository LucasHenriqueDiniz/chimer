import type { SoundPack } from "../../types/pack";
import type { PackEventAssignment } from "../../types/soundEvent";
import { getConfiguredCatalogBaseUrl, resolvePackFileUrl } from "../tauri/remoteCatalogService";
import { playSound, type SoundSource } from "./player";

/** Where to hear one square of a pack, or null when it holds no sound. */
export function soundOf(pack: Pick<SoundPack, "id" | "remoteBaseUrl">, assignment: PackEventAssignment): SoundSource | null {
  if (assignment.state !== "pack" || !assignment.fileName) return null;
  if (assignment.filePath) return { path: assignment.filePath };
  // A pack somebody made has no address of its own, only sounds taken from others.
  const base = pack.remoteBaseUrl ?? (assignment.sourcePackId ? getConfiguredCatalogBaseUrl() : null);
  return base ? { url: resolvePackFileUrl(base, assignment.sourcePackId ?? pack.id, assignment.fileName) } : {};
}

/**
 * The sound that says which pack this is: what its cartridge plays, and what
 * plays right after it goes into Windows. The logon chime is the signature of
 * every one of these schemes; the rest are for packs that don't have it.
 */
const PREFERRED_EVENTS = [
  "WindowsLogon",
  "SystemAsterisk",
  "DeviceConnect",
  "Notification.Default",
  "SystemExclamation",
  ".Default",
];

export function signatureSound(pack: SoundPack): SoundSource | null {
  const withSound = pack.assignments.filter((a) => a.state === "pack" && a.fileName);
  const preferred = PREFERRED_EVENTS.map((event) => withSound.find((a) => a.eventId.event === event));
  const best = preferred.find(Boolean) ?? withSound[0];
  return best ? soundOf(pack, best) : null;
}

/** Loud enough to notice, quiet enough not to startle. */
const CONFIRMATION_VOLUME = 0.7;

/** The change is heard rather than read about. */
export function playPackConfirmation(pack: SoundPack): void {
  const sound = signatureSound(pack);
  if (sound) void playSound({ ...sound, key: `pack:${pack.id}`, volume: CONFIRMATION_VOLUME });
}
