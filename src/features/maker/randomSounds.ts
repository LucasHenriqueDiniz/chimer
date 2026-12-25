import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import type { SoundPack } from "../../types/pack";
import { eventKey, type PackEventAssignment, type WindowsEventId } from "../../types/soundEvent";

/** The same sound in another pack's hands: tagged with where it has to be fetched from. */
export function borrow(pack: SoundPack, assignment: PackEventAssignment): PackEventAssignment {
  if (assignment.state !== "pack" || assignment.filePath) return assignment;
  return {
    ...assignment,
    sourcePackId: assignment.sourcePackId ?? pack.id,
    sourcePackName: assignment.sourcePackName ?? pack.name,
  };
}

/** What each pack plays at this moment. A pack made by the person counts as one more. */
export function soundsFor(id: WindowsEventId, packs: SoundPack[]): PackEventAssignment[] {
  return packs.flatMap((pack) => {
    const found = pack.assignments.find((a) => eventKey(a.eventId) === eventKey(id));
    return found?.state === "pack" && found.fileName ? [borrow(pack, found)] : [];
  });
}

const UNHEARD = new Set(SOUND_EVENT_CATALOG.filter((meta) => meta.unheard).map((meta) => eventKey(meta.id)));

/** Fills the squares `pick` says yes to, each from a pack drawn at random. */
export function shuffle(
  assignments: PackEventAssignment[],
  packs: SoundPack[],
  pick: (assignment: PackEventAssignment) => boolean,
): PackEventAssignment[] {
  return assignments.map((assignment) => {
    // Nobody would hear these on the Windows of today.
    if (!pick(assignment) || UNHEARD.has(eventKey(assignment.eventId))) return assignment;
    const options = soundsFor(assignment.eventId, packs).filter((o) => o.fileName !== assignment.fileName);
    return options[Math.floor(Math.random() * options.length)] ?? assignment;
  });
}
