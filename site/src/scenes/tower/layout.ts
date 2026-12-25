import type { EraId } from '../sounds.generated.ts';

export const ROOM_W = 156;
export const ROOM_H = 70;
/** The strip under a room, with the name of its sound on it. */
export const SLAB = 14;
export const SHAFT = 26;
export const STREET = 16;
export const WALL = 4;
/** Room above the top floor for the roof and what is on it. */
export const TOP = 40;

/** Bottom to top, the way the years went. */
export const FLOORS: EraId[] = ['95', '98', 'xp', 'vista', '7', '10'];

/** The pack with the sounds of each floor. */
export const PACK_OF: Record<EraId, string> = { 95: 'win95', 98: 'win98', xp: 'xp-real', vista: 'vista', 7: 'win7', 10: 'win10' };

/** What people call each one, short enough for a button of the lift. */
export const NAME_OF: Record<EraId, string> = { 95: '95', 98: '98', xp: 'XP', vista: 'Vista', 7: '7', 10: '10' };

/** Where the page opens: the sound most people come for. */
export const FIRST: EraId = 'xp';

const FLOOR_H = ROOM_H + SLAB;
export const BUILDING_W = WALL * 3 + SHAFT + ROOM_W;
export const WORLD_H = TOP + FLOORS.length * FLOOR_H + STREET;

/** Rows count from the roof down. */
export const rowOf = (id: EraId) => FLOORS.length - 1 - FLOORS.indexOf(id);
export const floorAt = (row: number) => FLOORS[FLOORS.length - 1 - Math.round(row)];
/** Where a room starts, from the top of the building; a row between two is the lift on its way. */
export const roomY = (row: number) => TOP + row * FLOOR_H;

export interface Layout {
  w: number;
  h: number;
  /** Pixels on screen for each one of ours. */
  scale: number;
  /** Left edge of the building. */
  bx: number;
  roomX: number;
  shaft: number;
}

/**
 * The building is taller than the screen: only the floors around the lift are in
 * sight, big, and riding to another one moves all of it. `free` is where the
 * words end, in pixels of the screen.
 */
export function layoutFor(width: number, height: number, ratio: number, free: number): Layout {
  const step = 1 / Math.max(1, Math.round(ratio));
  const fits = free > 0 ? Math.min((width - free) / (BUILDING_W + 8), height / 206) : width / BUILDING_W;
  const scale = Math.max(step, Math.floor(fits / step + 0.08) * step);
  const w = Math.ceil(width / scale);
  const left = free / scale;
  const bx = Math.max(0, Math.round(left + (w - left - BUILDING_W) / 2));
  return { w, h: Math.ceil(height / scale), scale, bx, shaft: bx + WALL, roomX: bx + WALL * 2 + SHAFT };
}

/** How far down the building the view is while the lift is at this row. */
export function cameraAt(L: Layout, row: number): number {
  const middle = roomY(row) + (ROOM_H + SLAB) / 2 - L.h / 2;
  return Math.max(0, Math.min(WORLD_H - L.h, middle));
}
