import type { EraId } from '../sounds.generated.ts';

export const ROOM_W = 104;
export const ROOM_H = 70;
export const SLAB = 8;
export const SHAFT = 22;
export const STREET = 14;
const WALL = 4;
const ROOF = 15;

/** Bottom to top, the way the building grew. */
export const FLOORS: EraId[] = ['95', '98', 'xp', 'vista', '7', '10'];

/** The pack each floor leads to. */
export const PACK_OF: Record<EraId, string> = { 95: 'win95', 98: 'win98', xp: 'xp-real', vista: 'vista', 7: 'win7', 10: 'win10' };

export interface Layout {
  w: number;
  h: number;
  /** Pixels on screen for each one of ours. */
  scale: number;
  tall: boolean;
  /** Rows at the top where the dark of the theatre becomes a sky. */
  dusk: number;
  bx: number;
  by: number;
  bw: number;
  bh: number;
  rooms: Array<{ id: EraId; x: number; y: number }>;
  shaft: number;
}

/** The hoarding the words are written on, around the element that holds them. */
export interface Board {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DUSK = 38;

/**
 * Wide: two rooms per floor with the lift between them, on the right, leaving
 * the sky for the words. Narrow: one room per floor and the lift at the side,
 * so the building is climbed by scrolling. `words` is how tall the hoarding is.
 *
 * Apart from the drawing because the page needs the height at once: the drawing
 * only comes when someone gets near, and nothing may move when it does.
 */
export function layoutFor(width: number, height: number, ratio: number, words: number): Layout {
  const tall = width < 860;
  const step = 1 / Math.max(1, Math.round(ratio));
  if (tall) {
    const scale = Math.max(2, Math.floor(width / (ROOM_W + SHAFT + WALL * 3) / step) * step);
    const w = Math.ceil(width / scale);
    const bw = ROOM_W + SHAFT + WALL * 3;
    const bh = 6 * (ROOM_H + SLAB) + SLAB;
    const top = DUSK + Math.ceil((words + 60) / scale) + ROOF;
    const bx = Math.max(0, Math.floor((w - bw) / 2));
    return {
      w, scale, tall, dusk: DUSK, bx, by: top, bw, bh, h: top + bh + STREET, shaft: bx + WALL,
      rooms: FLOORS.map((id, i) => ({ id, x: bx + WALL * 2 + SHAFT, y: top + SLAB + (5 - i) * (ROOM_H + SLAB) })),
    };
  }
  const bw = 2 * ROOM_W + SHAFT + WALL * 4;
  const bh = 3 * (ROOM_H + SLAB) + SLAB;
  const fits = Math.min(width / 440, Math.max(height, 800) / (bh + ROOF + STREET + 3));
  const scale = Math.max(2, Math.floor(fits / step + 0.12) * step);
  const w = Math.ceil(width / scale);
  // The longer languages need a taller hoarding than the building: they get more sky.
  const h = DUSK + STREET + Math.max(bh + ROOF + 3, Math.ceil((words + 100) / scale));
  const bx = w - bw - Math.max(8, Math.floor((w - 455) * 0.42) + 8);
  const by = h - STREET - bh;
  return {
    w, h, scale, tall, dusk: DUSK, bx, by, bw, bh, shaft: bx + WALL * 2 + ROOM_W,
    rooms: FLOORS.map((id, i) => ({
      id,
      x: i % 2 ? bx + WALL * 3 + ROOM_W + SHAFT : bx + WALL,
      y: by + SLAB + (2 - Math.floor(i / 2)) * (ROOM_H + SLAB),
    })),
  };
}
