import { SOUND_EVENT_CATALOG } from "../../mocks/soundEventCatalog";
import { eventKey, type PackEventAssignment } from "../../types/soundEvent";
import type { SoundPack } from "../../types/pack";
import { migrateEventId } from "../eventIdCompat";

/**
 * Local-only pack storage. Custom packs never leave the machine — no upload,
 * no remote catalog involvement — so localStorage (persisted by the WebView2
 * profile, same as the language preference in i18n/index.tsx) is enough;
 * there is no need for a filesystem capability. An assignment keeps the
 * absolute path the user picked; the file itself is copied into the app's
 * folder when the pack is applied (`import_sound`), and Windows plays the copy.
 */
const STORAGE_KEY = "sounddeck.customPacks";

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return slug || "pack";
}

/**
 * Repoints assignments at event ids the catalog has since re-spelled (see
 * eventIdCompat). A custom pack keeps its own assignments, so a stale id
 * survives here indefinitely: the editor stops showing the sound, and apply
 * still writes it to a registry key nothing reads.
 */
function migrateEventIds(packs: SoundPack[]): { packs: SoundPack[]; changed: boolean } {
  let changed = false;
  const migrated = packs.map((pack) => {
    let packChanged = false;
    const assignments = (pack.assignments ?? []).map((assignment): PackEventAssignment => {
      const eventId = migrateEventId(assignment.eventId);
      if (eventId === assignment.eventId) return assignment;
      packChanged = true;
      return { ...assignment, eventId };
    });
    if (!packChanged) return pack;
    changed = true;
    return { ...pack, assignments };
  });
  return { packs: migrated, changed };
}

function readAll(): SoundPack[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const { packs, changed } = migrateEventIds(parsed as SoundPack[]);
    if (changed) writeAll(packs);
    return packs;
  } catch {
    return [];
  }
}

function writeAll(packs: SoundPack[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(packs));
}

/**
 * A pack saved by an older version knows only the events that version had, and a
 * square that isn't in the list could never be given a sound.
 */
function withEverySquare(assignments: PackEventAssignment[]): PackEventAssignment[] {
  const byKey = new Map(assignments.map((a) => [eventKey(a.eventId), a]));
  return SOUND_EVENT_CATALOG.map(({ id }) => byKey.get(eventKey(id)) ?? { eventId: id, state: "default" });
}

export function listCustomPacks(): SoundPack[] {
  return readAll().map((pack) => ({ ...pack, assignments: withEverySquare(pack.assignments) }));
}

export type CustomPackInput = Pick<SoundPack, "name" | "cover" | "assignments">;

/**
 * Never the id of a pack that existed before: whatever is still written under it
 * (what is in Windows, changes left halfway) would come back on a new one that
 * only shares its name, and most of them are called "My pack".
 */
const newId = (name: string) => `custom-${slugify(name)}-${Date.now().toString(36)}`;

/** Saves over the pack `id` names, or as a new one. */
export function saveCustomPack(input: CustomPackInput, id?: string): SoundPack {
  const packs = readAll();
  const old = packs.find((p) => p.id === id);
  const pack: SoundPack = {
    author: "",
    description: "",
    ...old,
    ...input,
    id: old?.id ?? newId(input.name),
    origin: "custom",
  };
  writeAll(old ? packs.map((p) => (p === old ? pack : p)) : [...packs, pack]);
  return pack;
}

/** Takes a pack off the shelf and returns the way to put it back where it was. */
export function deleteCustomPack(id: string): () => void {
  const before = readAll();
  const at = before.findIndex((p) => p.id === id);
  if (at < 0) return () => {};
  writeAll(before.filter((p) => p.id !== id));
  return () => {
    const now = readAll();
    writeAll([...now.slice(0, at), before[at], ...now.slice(at)]);
  };
}
