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

const UNHEARD = new Set(SOUND_EVENT_CATALOG.filter((meta) => meta.unheard).map((meta) => eventKey(meta.id)));

/** Whether the Windows of today still plays it. */
export const isHeard = (id: WindowsEventId) => !UNHEARD.has(eventKey(id));

/** What some pack drawn at random plays at the same moment, other than what is there now. */
export function randomSound(now: PackEventAssignment, packs: SoundPack[]): PackEventAssignment | undefined {
  const options = packs.flatMap((pack) => {
    const found = pack.assignments.find((a) => eventKey(a.eventId) === eventKey(now.eventId));
    return found?.state === "pack" && found.fileName && found.fileName !== now.fileName ? [borrow(pack, found)] : [];
  });
  return options[Math.floor(Math.random() * options.length)];
}
