import type { SoundPack } from "../../types/pack";
import { resolvePackFileUrl } from "../tauri/remoteCatalogService";
import { startPreview } from "./previewPlayer";

/**
 * The sound that says which pack this is: what its card plays, and what plays
 * right after it is applied. Cards used to play the first event of the list
 * instead, the system notice, which is the same chime in Vista and in 7.
 *
 * Best first. The logon chime is the signature of every one of these schemes;
 * the rest are fallbacks for packs that don't ship it.
 */
const PREFERRED_EVENTS = [
  "WindowsLogon",
  "SystemAsterisk",
  "DeviceConnect",
  "Notification.Default",
  "SystemExclamation",
  ".Default",
];

/** Loud enough to notice, quiet enough not to startle. */
const CONFIRMATION_VOLUME = 0.7;

/** Null when the pack has no file to play: a custom pack keeps its own on the PC. */
export function signatureSoundUrl(pack: SoundPack): string | null {
  if (!pack.remoteBaseUrl) return null;

  const playable = pack.assignments.filter((a) => a.state === "pack" && a.fileName);
  const preferred = PREFERRED_EVENTS.map((event) => playable.find((a) => a.eventId.event === event));
  // Nothing from the preferred list — any sound from the pack beats silence.
  const best = preferred.find(Boolean) ?? playable[0];
  return best?.fileName ? resolvePackFileUrl(pack.remoteBaseUrl, pack.id, best.fileName) : null;
}

/**
 * Plays one sound from the pack that was just applied, so the change is heard
 * rather than read about. Never the synthesized tone used for previews: a
 * generic beep would confirm nothing about the scheme that was just written.
 * A sound that can't be played isn't worth surfacing either, because the apply
 * itself already succeeded and was verified.
 */
export function playPackConfirmation(pack: SoundPack): void {
  const audioUrl = signatureSoundUrl(pack);
  if (audioUrl) startPreview({ audioUrl, seed: pack.id, volume: CONFIRMATION_VOLUME });
}
