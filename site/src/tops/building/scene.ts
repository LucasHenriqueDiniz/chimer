import type { EraId, SoundId } from '../sounds.generated.ts';
import { Sheet, level } from '../pixel.ts';
import { ROOMS, ROOM_H, ROOM_W, SPOTS, notes, type Mood, type Spot } from './rooms.ts';

/** Bottom to top, the way the building grew. */
export const FLOORS: EraId[] = ['95', '98', 'xp', 'vista', '7', '10'];

const WALL = 4;
export const SLAB = 8;
const SHAFT = 22;
const ROOF = 15;
const STREET = 14;

export interface Layout {
  w: number;
  h: number;
  /** Pixels on screen for each one of ours. */
  scale: number;
  tall: boolean;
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

/**
 * Wide: two rooms per floor with the lift between them, on the right, leaving
 * the sky for the words. Narrow: one room per floor and the lift at the side,
 * so the building is as tall as the page and is climbed by scrolling.
 */
export function layoutFor(width: number, height: number, ratio = 1, sky = 0): Layout {
  const tall = width < 860;
  const step = 1 / Math.max(1, Math.round(ratio));
  if (tall) {
    const scale = Math.max(2, Math.floor(width / (ROOM_W + SHAFT + WALL * 3) / step) * step);
    const w = Math.ceil(width / scale);
    const bw = ROOM_W + SHAFT + WALL * 3;
    const bh = 6 * (ROOM_H + SLAB) + SLAB;
    const top = Math.ceil(sky / scale) + ROOF;
    const bx = Math.max(0, Math.floor((w - bw) / 2));
    return {
      w, scale, tall, bx, by: top, bw, bh, h: top + bh + STREET, shaft: bx + WALL,
      rooms: FLOORS.map((id, i) => ({ id, x: bx + WALL * 2 + SHAFT, y: top + SLAB + (5 - i) * (ROOM_H + SLAB) })),
    };
  }
  const bw = 2 * ROOM_W + SHAFT + WALL * 4;
  const bh = 3 * (ROOM_H + SLAB) + SLAB;
  const fits = Math.min(width / 440, Math.max(height, 800) / (bh + ROOF + STREET + 3));
  const scale = Math.max(2, Math.floor(fits / step + 0.12) * step);
  const w = Math.ceil(width / scale);
  const h = Math.max(Math.ceil(height / scale), bh + ROOF + STREET + 3);
  const bx = w - bw - Math.max(8, Math.floor((w - 455) * 0.42) + 8);
  const by = h - STREET - bh;
  return {
    w, h, scale, tall, bx, by, bw, bh, shaft: bx + WALL * 2 + ROOM_W,
    rooms: FLOORS.map((id, i) => ({
      id,
      x: i % 2 ? bx + WALL * 3 + ROOM_W + SHAFT : bx + WALL,
      y: by + SLAB + (2 - Math.floor(i / 2)) * (ROOM_H + SLAB),
    })),
  };
}

interface Air {
  sky: string[];
  far: string;
  near: string;
  lit: string;
  cloud: string;
  sun: [string, string] | null;
  stars: number;
}

export const AIR: Record<EraId, Air> = {
  95: { sky: ['#1f4f7a', '#3c7f8f', '#e08a5c', '#ffc27a'], far: '#7a5a6b', near: '#43405c', lit: '#ffdf8a', cloud: '#f3b48a', sun: ['#fff2c0', '#ffb36b'], stars: 0 },
  98: { sky: ['#2a1758', '#5b2f8c', '#b04a8f', '#ff8a7a'], far: '#6a3a7a', near: '#38205c', lit: '#ffd98a', cloud: '#d070a8', sun: null, stars: 26 },
  xp: { sky: ['#0a1440', '#15296b', '#2a4fa8', '#4f86d8'], far: '#22397c', near: '#101c4c', lit: '#9dff8a', cloud: '#3a5fb8', sun: ['#eaf2ff', '#8fb1ea'], stars: 40 },
  vista: { sky: ['#041416', '#0a2b2c', '#12504a', '#2f8f74'], far: '#14443f', near: '#08201f', lit: '#a7f0c4', cloud: '#1c5a4c', sun: ['#e4fff2', '#5fd0a0'], stars: 44 },
  7: { sky: ['#1f86d8', '#48b2f2', '#9bdcff', '#ffe9c9'], far: '#7fb8dc', near: '#4a83b0', lit: '#ffffff', cloud: '#ffffff', sun: ['#fff7d6', '#ffe08a'], stars: 0 },
  10: { sky: ['#0a0c18', '#141a33', '#2a2550', '#5a2f6b'], far: '#26213f', near: '#0d0f1c', lit: '#23d5ff', cloud: '#2f2a55', sun: ['#f4efdf', '#8a8f9c'], stars: 50 },
};

const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

function paintSky(s: Sheet, L: Layout, id: EraId) {
  const air = AIR[id];
  const ground = L.h - STREET;
  s.at().fade(0, 0, L.w, ground, air.sky);
  for (let i = 0; i < air.stars * (L.w / 340); i += 1) s.dot(rand(i) * L.w, rand(i + 90) * ground * 0.6, i % 5 ? '#ffffff' : air.lit);
  if (air.sun) {
    const [x, y] = L.tall ? [L.w - 24, 40] : [Math.floor(L.bx * 0.78), Math.floor(L.h * (id === '95' || id === '7' ? 0.62 : 0.2))];
    s.glow(x, y, 30, air.sun[1], 0.7).oval(x, y, 12, 12, air.sun[0]);
    if (id !== '95' && id !== '7') s.oval(x - 4, y - 3, 2, 2, air.sun[1]).oval(x + 4, y + 4, 3, 2, air.sun[1]);
  }
  if (id === 'vista') {
    for (let x = 0; x < L.w; x += 1)
      for (let i = 0; i < 3; i += 1) s.dust(x, 24 + i * 14 + Math.round(Math.sin(x / 22 + i * 2) * 9), 1, 16, ['#4fe0a0', '#35b9c9', '#a7f07a'][i], 0.22);
  }
  // two rows of houses; the near one keeps its lights on
  for (let row = 0; row < 2; row += 1) {
    let x = -6;
    for (let i = 0; x < L.w; i += 1) {
      const w = 14 + Math.floor(rand(i + row * 50) * 18);
      const h = (row ? 18 : 40) + Math.floor(rand(i + row * 50 + 7) * (row ? 26 : 44));
      s.box(x, ground - h, w, h, row ? air.near : air.far);
      if (rand(i + 31) > 0.6) s.box(x + Math.floor(w / 2), ground - h - 6, 1, 6, row ? air.near : air.far);
      for (let y = 4; y < h - 3; y += 6)
        for (let k = 3; k < w - 3; k += 5) if (rand(i * 13 + y * 3 + k + row * 9) > (row ? 0.62 : 0.8)) s.box(x + k, ground - h + y, 2, 3, air.lit);
      x += w + (row ? 1 : -2);
    }
  }
}

const BRICK = ['#e8674f', '#c94f3f', '#a33a35'];

function paintBoard(s: Sheet, L: Layout, b: Board) {
  const foot = L.tall ? L.by - 3 : L.h - STREET;
  const legs = [b.x + Math.round(b.w * 0.16), b.x + Math.round(b.w * 0.84) - 5];
  for (const x of legs) s.box(x, b.y + b.h, 5, foot - b.y - b.h, '#4a3b52').box(x, b.y + b.h, 1, foot - b.y - b.h, '#7a6685');
  if (!L.tall) {
    const span = legs[1] - legs[0];
    s.line(legs[0] + 4, b.y + b.h + 3, legs[0] + 4 + Math.min(span, foot - b.y - b.h), foot, '#4a3b52', 2);
    s.line(legs[1], b.y + b.h + 3, legs[1] - Math.min(span, foot - b.y - b.h), foot, '#4a3b52', 2);
  }
  s.box(b.x - 4, b.y - 4, b.w + 8, b.h + 8, '#17131f').box(b.x - 3, b.y - 3, b.w + 6, b.h + 6, '#e8674f').box(b.x - 3, b.y - 3, b.w + 6, 1, '#ff9a7a').box(b.x - 3, b.y + b.h + 2, b.w + 6, 1, '#a33a35');
  s.box(b.x - 1, b.y - 1, b.w + 2, b.h + 2, '#a33a35').box(b.x, b.y, b.w, b.h, '#fff1d6');
  // lamps bent over the top edge
  const lamps = Math.max(2, Math.round(b.w / 55));
  for (let i = 0; i < lamps; i += 1) {
    const x = Math.round(b.x + (b.w * (i + 0.5)) / lamps);
    s.box(x, b.y - 10, 1, 7, '#17131f').box(x, b.y - 10, 4, 1, '#17131f').box(x + 2, b.y - 9, 5, 2, '#4a3b52').box(x + 3, b.y - 7, 3, 1, '#fff6b8');
  }
}

/** Everything that stays still while an era is chosen. */
export function paintStill(L: Layout, id: EraId, board?: Board): Sheet {
  const s = new Sheet(L.w, L.h);
  paintSky(s, L, id);
  const ground = L.h - STREET;
  // street
  s.box(0, ground, L.w, STREET, '#2b2733').box(0, ground, L.w, 5, '#8a8398').box(0, ground, L.w, 1, '#b9b3c6').box(0, ground + 5, L.w, 1, '#1c1922');
  for (let x = 6; x < L.w; x += 26) s.box(x, ground + 9, 12, 1, '#e9c25a');
  // walls
  s.box(L.bx, L.by, L.bw, L.bh, BRICK[1]);
  for (let y = 0; y < L.bh; y += 4)
    for (let x = y % 8 ? 0 : 4; x < L.bw; x += 8) s.box(L.bx + x, L.by + y, 1, 4, BRICK[2]);
  for (let y = 3; y < L.bh; y += 4) s.box(L.bx, L.by + y, L.bw, 1, BRICK[2]);
  s.box(L.bx, L.by, 1, L.bh, BRICK[0]);
  const rows = L.tall ? 6 : 3;
  for (let i = 0; i <= rows; i += 1) {
    const y = L.by + i * (ROOM_H + SLAB);
    s.box(L.bx - 2, y, L.bw + 4, SLAB, '#f3d9b1').box(L.bx - 2, y + SLAB - 1, L.bw + 4, 1, '#c79f6f').box(L.bx - 2, y, L.bw + 4, 1, '#fff1d6');
  }
  // the strip under each room carries its name
  for (const room of L.rooms) s.box(room.x, room.y + ROOM_H, ROOM_W, SLAB - 1, '#3b2434').box(room.x, room.y + ROOM_H, ROOM_W, 1, '#fff1d6');
  // lift shaft
  s.box(L.shaft, L.by + SLAB, SHAFT, L.bh - SLAB, '#241f33');
  for (let y = L.by + SLAB; y < L.by + L.bh; y += 6) s.box(L.shaft + 1, y, 1, 3, '#3b3450').box(L.shaft + SHAFT - 2, y, 1, 3, '#3b3450');
  // roof
  const r = L.by;
  s.box(L.bx - 4, r - 2, L.bw + 8, 3, '#c79f6f').box(L.bx - 4, r - 3, L.bw + 8, 1, '#fff1d6');
  s.box(L.shaft - 2, r - 13, SHAFT + 4, 10, BRICK[1]).box(L.shaft - 4, r - 15, SHAFT + 8, 2, '#f3d9b1').box(L.shaft + 7, r - 10, 8, 7, '#241f33');
  // water tank, dish
  const tank = L.bx + 10;
  if (!L.tall) s.pill(tank, r - 15, 16, 10, '#8a5a3c', 1).box(tank, r - 12, 16, 1, '#5f3a24').box(tank, r - 8, 16, 1, '#5f3a24').box(tank + 2, r - 5, 2, 3, '#5f3a24').box(tank + 12, r - 5, 2, 3, '#5f3a24');
  const right = L.bx + L.bw - 14;
  s.box(right + 3, r - 8, 1, 5, '#8a8398').oval(right, r - 10, 4, 4, '#d7dbe6').oval(right + 1, r - 10, 2, 3, '#a9aebf').box(right + 2, r - 11, 4, 1, '#8a8398');
  if (board) paintBoard(s, L, board);
  return s;
}

export interface Playing {
  era: EraId;
  sound: SoundId;
  k: number;
  loud: number;
}

export interface Now {
  t: number;
  board?: Board;
  /** The room that is lit. */
  chosen: EraId;
  hover: EraId | null;
  playing: Playing | null;
  /** The thing the pointer or the keyboard is on. */
  aim: { era: EraId; sound: SoundId } | null;
  /** Where the lift is, in rows from the top; it is between floors while it moves. */
  lift: number;
}

export const rowOf = (L: Layout, id: EraId) => {
  const i = FLOORS.indexOf(id);
  return L.tall ? 5 - i : 2 - Math.floor(i / 2);
};

const BELL = [
  '....rrrr....',
  '...rrrrrr...',
  '...rYYYYr...',
  '..dddddddd..',
  '...yyyyyy...',
  '..yyyyyyyy..',
  '..yeyyyyey..',
  '..yyyyyyyy..',
  '..yypmmpyy..',
  '.yyyyyyyyyy.',
  '.oooooooooo.',
  'yyyyyyyyyyyy',
  '.....cc.....',
];

function paintLift(s: Sheet, L: Layout, now: Now) {
  const y = Math.round(L.by + SLAB + now.lift * (ROOM_H + SLAB));
  const x = L.shaft;
  s.at();
  s.box(x + SHAFT / 2, L.by - 8, 1, y + 26 - (L.by - 8), '#6d6488');
  s.box(x + 2, y + 24, SHAFT - 4, 44, '#f3d9b1').box(x + 3, y + 26, SHAFT - 6, 40, '#8d3f6b').box(x + 3, y + 26, SHAFT - 6, 8, '#a8507f').box(x + 2, y + 23, SHAFT - 4, 1, '#ffffff').box(x + 1, y + 67, SHAFT - 2, 2, '#c79f6f');
  s.box(x + 9, y + 27, 4, 1, '#ffef9a').tint(x + 4, y + 28, SHAFT - 8, 14, '#ffef9a', 0.18);
  const rings = now.playing?.sound === 'start' || now.playing?.sound === 'notify';
  const sway = rings ? Math.round(Math.sin(now.t * 22) * 1.4) : 0;
  const hop = now.lift % 1 ? 0 : Math.max(0, Math.round(Math.sin(now.t * 2.1)));
  const top = y + 48 - hop;
  s.art(x + 5 + sway, top, BELL, { r: '#d8374a', Y: '#ffd94a', d: '#8f1f33', y: '#ffc83d', o: '#d98a1e', e: blinkAt(now.t) ? '#ffc83d' : '#2b1c14', p: '#ff9a7a', m: '#7a3a14', c: '#8a5a1e' });
  s.box(x + 7, y + 61, 2, 5, '#2b2733').box(x + 13, y + 61, 2, 5, '#2b2733').box(x + 6, y + 65, 3, 1, '#17131f').box(x + 13, y + 65, 3, 1, '#17131f');
}

const blinkAt = (t: number) => t % 4.3 < 0.15;

function paintLife(s: Sheet, L: Layout, now: Now) {
  const air = AIR[now.chosen];
  const ground = L.h - STREET;
  // clouds go by behind the building
  s.at();
  s.only(0, 0, L.w, L.h);
  for (let i = 0; i < 4; i += 1) {
    const w = 26 + Math.floor(rand(i + 3) * 20);
    const x = Math.round(((rand(i + 60) * (L.w + 80) + now.t * (1.2 + i * 0.5)) % (L.w + 80)) - 50);
    const y = 12 + Math.floor(rand(i + 20) * (L.tall ? 60 : L.h * 0.32));
    const c = air.cloud;
    if (!L.tall && x + w > L.bx && y > L.by - 18) continue;
    const b = now.board;
    if (b && x + w > b.x - 4 && x < b.x + b.w + 4 && y + 8 > b.y - 11 && y - 8 < b.y + b.h) continue;
    s.pill(x, y, w, 7, c, 3).pill(x + 6, y - 4, w - 16, 7, c, 3).pill(x + 11, y - 7, Math.max(6, w - 28), 6, c, 2);
  }
  // a cat on the way home
  const cat = Math.round((now.t * 9) % (L.w + 60)) - 30;
  const step = Math.floor(now.t * 6) % 2;
  const startled = now.playing && (now.playing.sound === 'error' || now.playing.sound === 'warn');
  const cy = ground - 5 - (startled ? 4 : 0);
  s.box(cat, cy, 9, 4, '#17131f').box(cat + 8, cy - 3, 4, 4, '#17131f').box(cat + 8, cy - 4, 1, 1, '#17131f').box(cat + 11, cy - 4, 1, 1, '#17131f').box(cat + 11, cy - 2, 1, 1, '#ffe15a').line(cat, cy, cat - 3, cy - 3 - step, '#17131f').box(cat + step, cy + 4, 1, 2, '#17131f').box(cat + 7 - step, cy + 4, 1, 2, '#17131f').box(cat + 3 - step, cy + 4, 1, 2, '#17131f');
  // pigeons on the roof leave when something goes wrong
  for (let i = 0; i < 4; i += 1) {
    const away = startled ? now.playing!.k * 60 : 0;
    const x = L.bx + 34 + i * 9 + (L.tall ? 0 : i > 1 ? 88 : 0) + Math.round(away * (i % 2 ? 1 : -0.6));
    const y = L.by - 6 - Math.round(away * 0.8);
    const flap = startled && Math.floor(now.t * 12 + i) % 2;
    const peck = !startled && (now.t + i * 1.3) % 3 < 0.4 ? 1 : 0;
    s.box(x, y, 4, 2, '#8a8fa8').box(x + 3, y - 1 + peck, 2, 1, '#5f6480').dot(x + 5, y - 1 + peck, '#ff9a3c').box(x + 1, y + 2, 1, 1, '#ff9a3c');
    if (flap) s.box(x + 1, y - 3, 1, 3, '#c9cde0');
  }
}

/** One sky becomes the next dot by dot. */
export function dissolve(out: Sheet, from: Sheet, to: Sheet, k: number) {
  const n = k * 16;
  for (let y = 0, i = 0; y < out.h; y += 1) for (let x = 0; x < out.w; x += 1, i += 1) out.px[i] = level(x, y) < n ? to.px[i] : from.px[i];
}

function corners(s: Sheet, x: number, y: number, w: number, h: number, c: string) {
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]])
    for (let i = 0; i < 4; i += 1) s.dot(cx + i * dx, cy, c).dot(cx, cy + i * dy, c);
}

/** Shows what can be pressed: every thing in the lit room twinkles, the one being pointed at is framed. */
function paintSpots(s: Sheet, id: EraId, now: Now, lit: boolean) {
  SPOTS[id].forEach((spot, i) => {
    if (now.aim?.era === id && now.aim.sound === spot.sound) {
      corners(s, spot.x + 1, spot.y + 1, spot.w - 2, spot.h - 2, '#17131f');
      corners(s, spot.x, spot.y, spot.w - 2, spot.h - 2, '#ffffff');
      return;
    }
    if (!lit || now.playing) return;
    const beat = (now.t * 0.9 + i * 0.37) % 1.8;
    if (beat > 0.6) return;
    const x = spot.x + spot.w - 4;
    const y = spot.y + 2;
    const r = beat > 0.15 && beat < 0.45 ? 2 : 1;
    s.box(x - r, y, r * 2 + 1, 1, '#ffffff').box(x, y - r, 1, r * 2 + 1, '#ffffff');
  });
}

/** One frame of the whole scene over the still part. */
export function paint(s: Sheet, still: Sheet, L: Layout, now: Now, seen: (y: number, h: number) => boolean = () => true) {
  if (still !== s) s.px.set(still.px);
  paintLife(s, L, now);
  // the cloud loop may have crossed the roof line, so the shaft is drawn after
  paintLift(s, L, now);
  for (const room of L.rooms) {
    if (!seen(room.y, ROOM_H)) continue;
    const mine = now.playing?.era === room.id ? now.playing : null;
    const mood: Mood = { t: now.t + FLOORS.indexOf(room.id) * 5.1, act: mine?.sound ?? null, k: mine?.k ?? 0, loud: mine?.loud ?? 0 };
    s.at(room.x, room.y, ROOM_W, ROOM_H);
    ROOMS[room.id](s, mood);
    const lit = room.id === now.chosen;
    if (!lit) s.at(room.x, room.y, ROOM_W, ROOM_H).tint(0, 0, ROOM_W, ROOM_H, '#1a1440', room.id === now.hover ? 0.12 : 0.34);
    s.at(room.x, room.y, ROOM_W, ROOM_H).tint(0, 0, ROOM_W, 1, '#000000', 0.35).tint(0, 1, 1, ROOM_H - 1, '#000000', 0.3);
    paintSpots(s.at(room.x, room.y, ROOM_W, ROOM_H), room.id, now, lit);
    if (mine) notes(s.at(room.x, room.y, ROOM_W, ROOM_H), mine.sound === 'start' ? 60 : 50, 34, mood);
  }
  s.at();
}

export type { Spot };
export { ROOM_H, ROOM_W, SPOTS };
