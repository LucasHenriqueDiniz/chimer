import type { OwnSound } from "../../services/tauri/soundFileService";
import type { PackEventAssignment, WindowsEventId } from "../../types/soundEvent";

/** A sound taken from a pack in the library. */
export interface LibrarySound {
  packId: string;
  packName: string;
  fileName: string;
  durationMs?: number;
}

/** What can be done to a square, whether the pack is a published one or one being made. */
export interface PackEdits {
  assignments: PackEventAssignment[];
  useDefault: (id: WindowsEventId) => void;
  disable: (id: WindowsEventId) => void;
  useLibrarySound: (id: WindowsEventId, sound: LibrarySound) => void;
  useOwnSound: (id: WindowsEventId, sound: OwnSound) => void;
}
