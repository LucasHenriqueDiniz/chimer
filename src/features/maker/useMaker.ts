import { useEffect, useState } from "react";
import { STICKERS } from "../../components/Sticker";
import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import type { SoundPack } from "../../types/pack";
import { eventKey, type PackEventAssignment, type WindowsEventId } from "../../types/soundEvent";
import type { PackEdits } from "../board/packEdits";
import { CARTRIDGE_COLORS, makeCover } from "./covers";

export type Draft = Pick<SoundPack, "name" | "cover" | "assignments">;

export interface MakerStart {
  /**
   * Which unfinished pack this is: "new", the id of the saved one being changed,
   * or "mix" for one that starts from a pack with its squares swapped. That last
   * one isn't written down: the pack it came from still has the swaps.
   */
  key: string;
  /** What to begin with when there is nothing unfinished under that key. */
  from?: Draft;
}

const STORAGE_KEY = "sounddeck.makerDrafts";

function readDrafts(): Record<string, Draft> {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, Draft>) ?? {};
  } catch {
    return {};
  }
}

/** The pack left halfway under that key, if there is one. */
export const readDraft = (key: string): Draft | null => readDrafts()[key] ?? null;

export const countSounds = (draft: Draft) => draft.assignments.filter((a) => a.state === "pack").length;

function writeDraft(key: string, draft: Draft | null): void {
  const drafts = readDrafts();
  if (draft) drafts[key] = draft;
  else delete drafts[key];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // The pack can still be finished and saved in this sitting.
  }
}

function blankDraft(): Draft {
  const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
  return {
    name: "",
    cover: makeCover(any(CARTRIDGE_COLORS), any(STICKERS)),
    assignments: SOUND_EVENT_CATALOG.map((meta) => ({ eventId: meta.id, state: "default" })),
  };
}

/**
 * A pack being made. Every step is written down as it happens: closing the
 * window or going to look at another pack loses nothing, so there is no "discard
 * your changes?" to answer.
 */
export function useMaker({ key, from }: MakerStart) {
  const isKept = key !== "mix";
  const [unfinished] = useState(() => (isKept ? readDraft(key) : null));
  const [draft, setDraft] = useState<Draft>(() => unfinished ?? from ?? blankDraft());
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched && isKept) writeDraft(key, draft);
  }, [key, draft, touched, isKept]);

  const change = (step: (draft: Draft) => Draft) => {
    setTouched(true);
    setDraft(step);
  };
  const setAssignments = (assignments: PackEventAssignment[]) => change((d) => ({ ...d, assignments }));
  const put = (id: WindowsEventId, sound: Omit<PackEventAssignment, "eventId">) =>
    change((d) => ({
      ...d,
      assignments: d.assignments.map((a) => (eventKey(a.eventId) === eventKey(id) ? { eventId: a.eventId, ...sound } : a)),
    }));

  const edits: PackEdits = {
    assignments: draft.assignments,
    useDefault: (id) => put(id, { state: "default" }),
    disable: (id) => put(id, { state: "disabled" }),
    useLibrarySound: (id, { packId, packName, fileName, durationMs }) =>
      put(id, { state: "pack", fileName, durationMs, sourcePackId: packId, sourcePackName: packName }),
    useOwnSound: (id, { path, fileName }) => put(id, { state: "pack", fileName, filePath: path }),
  };

  return {
    draft,
    edits,
    soundCount: countSounds(draft),
    /** There is something here that would be lost. */
    started: touched || unfinished !== null,
    setName: (name: string) => change((d) => ({ ...d, name })),
    setCover: (cover: SoundPack["cover"]) => change((d) => ({ ...d, cover })),
    setAssignments,
    /** The pack was saved, or given up on: next time starts from nothing. Returns the way to take that back. */
    forget: () => {
      setTouched(false);
      writeDraft(key, null);
      return () => writeDraft(key, draft);
    },
  };
}
