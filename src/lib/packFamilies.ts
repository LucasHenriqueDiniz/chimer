import type { SoundPack } from "../types/pack";

/** The shelves of the library. */
export type FamilyId = "mine" | "system" | "plus" | "win7" | "vista";
export const FAMILY_ORDER: FamilyId[] = ["mine", "system", "plus", "win7", "vista"];

const SYSTEMS = ["win95", "win98", "xp-real", "vista", "win7", "win8", "win10"];

export function familyOf(pack: SoundPack): FamilyId {
  if (pack.origin === "custom") return "mine";
  if (pack.id.startsWith("win7-")) return "win7";
  if (pack.id.startsWith("vista-")) return "vista";
  if (pack.id.startsWith("plus") || pack.id === "win98-plus") return "plus";
  return "system";
}

/** Shelf by shelf, each Windows in the order they came out and the rest by name. */
export function sortPacks(packs: SoundPack[]): SoundPack[] {
  const shelf = (pack: SoundPack) => FAMILY_ORDER.indexOf(familyOf(pack));
  // A Windows this version doesn't know goes after the ones it does.
  const age = (pack: SoundPack) => (SYSTEMS.includes(pack.id) ? SYSTEMS.indexOf(pack.id) : SYSTEMS.length);
  return [...packs].sort((a, b) => shelf(a) - shelf(b) || age(a) - age(b) || a.name.localeCompare(b.name));
}
