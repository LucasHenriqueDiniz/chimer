import type { StickerId } from "../../components/Sticker";
import type { SoundPack } from "../../types/pack";

/** The plastic of a cartridge. White text and the drawing on the label both read on all of them. */
export const CARTRIDGE_COLORS = ["#6a35e0", "#1f6fe0", "#0b7a70", "#1b8039", "#c2570c", "#d6331f", "#cb3676", "#4a3b66"];

export function makeCover(color: string, sticker: StickerId): SoundPack["cover"] {
  return { gradientFrom: color, gradientTo: color, glyph: "", sticker };
}
