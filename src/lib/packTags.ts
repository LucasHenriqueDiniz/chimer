import type { SoundPack } from "../types/pack";

const ERA_PREFIXES: Array<{ prefix: string; label: string }> = [
  { prefix: "win10", label: "Windows 10" },
  { prefix: "win98", label: "Windows 98" },
  { prefix: "win8", label: "Windows 8" },
  { prefix: "win7", label: "Windows 7" },
  { prefix: "vista", label: "Windows Vista" },
  { prefix: "plusxp", label: "Windows XP" },
  { prefix: "xp", label: "Windows XP" },
  { prefix: "win95", label: "Windows 95" },
  { prefix: "plus95", label: "Windows 95" },
];

/** The Windows a pack belongs to, so that searching for "XP" also finds the Plus! themes made for it. */
export function eraOf(pack: SoundPack): string | undefined {
  return ERA_PREFIXES.find((era) => pack.id.startsWith(era.prefix))?.label;
}
