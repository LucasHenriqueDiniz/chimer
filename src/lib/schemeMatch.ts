import type { PackEventAssignment } from "../types/soundEvent";
import type { SoundEvent } from "../types/windowsSound";

/** Every sound Chimer puts in Windows lives in this folder. */
const PACKS_FOLDER = "\\com.sounddeck.app\\packs\\";

export function isFromChimer(path: string | null | undefined): boolean {
  return Boolean(path?.toLowerCase().includes(PACKS_FOLDER));
}

/**
 * Whether Windows is playing exactly these sounds. The app only remembers which
 * pack it put there last, and that says nothing about what changed since: a
 * square swapped and not put in Windows yet, a sound picked in the Windows Sound
 * panel, or a pack corrected in the catalog. The registry answers all three.
 */
export function isPlaying(packId: string, assignments: PackEventAssignment[], live: SoundEvent[]): boolean {
  const byKey = new Map(live.map((event) => [`${event.app}\\${event.event}`, event.current_sound?.toLowerCase() ?? ""]));
  return assignments.every((assignment) => {
    const now = byKey.get(`${assignment.eventId.app}\\${assignment.eventId.event}`);
    // An event this Windows doesn't have is never written.
    if (now === undefined) return true;
    if (assignment.state === "disabled") return now === "";
    // What Windows itself plays here varies from PC to PC; it only can't be ours.
    if (assignment.state === "default") return !isFromChimer(now);
    const file = `\\${assignment.fileName ?? ""}`.toLowerCase();
    const folder = assignment.filePath ? "custom" : (assignment.sourcePackId ?? packId).toLowerCase();
    return now.includes(`${PACKS_FOLDER}${folder}\\`) && now.endsWith(file);
  });
}
