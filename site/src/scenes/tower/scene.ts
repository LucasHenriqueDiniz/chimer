import type { EraId, SoundId } from '../sounds.generated.ts';
import { Sheet, level } from '../pixel.ts';
import { BUILDING_W, FLOORS, ROOM_H, ROOM_W, SHAFT, SLAB, STREET, TOP, WALL, WORLD_H, cameraAt, floorAt, roomY, rowOf, type Layout } from './layout.ts';
import { LIGHT, SPOTS, WALKER_H, liveRoom, paintRoom, walker, type Mood } from './rooms.ts';

interface Air {
  sky: string[];
  far: string;
  near: string;
  lit: string;
  cloud: string;
  sun: [string, string] | null;
  stars: number;
}

/** The sky takes the light of the floor. */
const AIR: Record<EraId, Air> = {
  95: { sky: ['#1f4f7a', '#3c7f8f', '#e08a5c', '#ffc27a'], far: '#7a5a6b', near: '#43405c', lit: '#ffdf8a', cloud: '#f3b48a', sun: ['#fff2c0', '#ffb36b'], stars: 0 },
  98: { sky: ['#2a1758', '#5b2f8c', '#b04a8f', '#ff8a7a'], far: '#6a3a7a', near: '#38205c', lit: '#ffd98a', cloud: '#d070a8', sun: null, stars: 26 },
  xp: { sky: ['#1f6fd8', '#4a9cf0', '#8fcbff', '#d8f0ff'], far: '#6fa8d8', near: '#3f7ab0', lit: '#ffffff', cloud: '#ffffff', sun: ['#fff7d6', '#ffe08a'], stars: 0 },
  vista: { sky: ['#041416', '#0a2b2c', '#12504a', '#2f8f74'], far: '#14443f', near: '#08201f', lit: '#a7f0c4', cloud: '#1c5a4c', sun: ['#e4fff2', '#5fd0a0'], stars: 44 },
  7: { sky: ['#2f8fd8', '#7cc8f2', '#ffd9a8', '#ffb98a'], far: '#d89a86', near: '#a8685f', lit: '#fff2c0', cloud: '#fff1e0', sun: ['#fff7d6', '#ffd08a'], stars: 0 },
  10: { sky: ['#0a0c18', '#141a33', '#2a2550', '#5a2f6b'], far: '#26213f', near: '#0d0f1c', lit: '#23d5ff', cloud: '#2f2a55', sun: ['#f4efdf', '#8a8f9c'], stars: 50 },
};

const BRICK = ['#e8674f', '#c94f3f', '#a33a35'];
/** How much of the ride the houses take part in: the further away, the less. */
const DEPTH = [0.14, 0.32];

const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface Playing {
  sound: SoundId;
  silent: boolean;
  k: number;
  loud: number;
}

export interface Now {
  t: number;
  /** The floor that is lit, the one before it, and how far the light has changed. */
  chosen: EraId;
  before: EraId;
  k: number;
  /** Where the lift is, in rows from the top. */
  row: number;
  /** Where the person is: in the lift, at the desk, or how far between the two (0 to 1) and going which way. */
  person: 'lift' | 'desk' | { at: number; out: boolean };
  playing: Playing | null;
  aim: SoundId | null;
}

/** The scene for one size of screen. Everything that can be drawn once is kept. */
export class Scene {
  readonly sheet: Sheet;
  private readonly L: Layout;
  private readonly skies = new Map<EraId, Sheet>();
  private readonly houses = new Map<EraId, Sheet[]>();
  private readonly rooms = new Map<EraId, Sheet>();
  private readonly walls: Sheet;
  private readonly other: Sheet;

  constructor(L: Layout) {
    this.L = L;
    this.sheet = new Sheet(L.w, L.h);
    this.other = new Sheet(L.w, L.h);
    this.walls = paintWalls();
  }

  private back(s: Sheet, id: EraId, cam: number) {
    const { L } = this;
    if (!this.skies.has(id)) this.skies.set(id, paintSky(L, id));
    if (!this.houses.has(id)) this.houses.set(id, DEPTH.map((_, i) => paintHouses(L.w, AIR[id], i)));
    s.px.set(this.skies.get(id)!.px);
    const left = WORLD_H - L.h - cam;
    this.houses.get(id)!.forEach((sheet, i) => s.at().lay(sheet, 0, L.h - STREET - HOUSES + Math.round(left * DEPTH[i])));
  }

  paint(now: Now) {
    const { L, sheet: s } = this;
    const cam = Math.round(cameraAt(L, now.row));
    this.back(s, now.chosen, cam);
    if (now.k < 1) {
      this.back(this.other, now.before, cam);
      const n = now.k * 16;
      for (let y = 0, i = 0; y < s.h; y += 1) for (let x = 0; x < s.w; x += 1, i += 1) if (level(x, y) >= n) s.px[i] = this.other.px[i];
    }
    clouds(s, L, AIR[now.chosen].cloud, now.t);
    street(s, L, WORLD_H - STREET - cam, now);
    s.at().lay(this.walls, L.bx - 4, -cam);
    pigeons(s, L, TOP - cam, now);
    this.lift(now, cam);
    for (const id of FLOORS) {
      const y = roomY(rowOf(id)) - cam;
      if (y > L.h || y + ROOM_H < 0) continue;
      this.room(id, y, now);
    }
    s.at();
  }

  private room(id: EraId, y: number, now: Now) {
    const { L, sheet: s } = this;
    if (!this.rooms.has(id)) {
      const still = new Sheet(ROOM_W, ROOM_H);
      paintRoom(still, id);
      this.rooms.set(id, still);
    }
    const inside = () => s.at(L.roomX, y, ROOM_W, ROOM_H);
    const lit = id === now.chosen;
    const { playing: p, person } = now;
    const mood: Mood = { t: now.t + rowOf(id) * 5.1, act: (lit && p?.sound) || null, silent: p?.silent ?? false, k: p?.k ?? 0, loud: p?.loud ?? 0 };
    inside().lay(this.rooms.get(id)!, 0, 0);
    liveRoom(inside(), id, mood, lit && now.k > 0.5, lit && person === 'desk');
    if (typeof person === 'object' && floorAt(now.row) === id) {
      const x = -10 + person.at * 34;
      walker(inside(), Math.round(x), ROOM_H - 2 - WALKER_H, now.t, true, person.out);
    }
    const dark = lit ? 1 - now.k : id === now.before ? now.k : 1;
    if (dark > 0) inside().tint(0, 0, ROOM_W, ROOM_H, '#0f0926', 0.66 * dark);
    if (lit) {
      inside().tint(0, 0, ROOM_W, ROOM_H, LIGHT[id].glow, 0.09 * now.k);
      if (now.k === 1) sparks(inside(), now);
    }
    inside().tint(0, 0, ROOM_W, 1, '#000000', 0.35);
  }

  private lift(now: Now, cam: number) {
    const { L, sheet: s } = this;
    const x = L.shaft;
    const y = Math.round(roomY(now.row)) - cam;
    s.at();
    s.box(x + SHAFT / 2 - 3, TOP - 8 - cam, 1, y + 6 - (TOP - 8 - cam), '#6d6488').box(x + SHAFT / 2 + 2, TOP - 8 - cam, 1, y + 6 - (TOP - 8 - cam), '#6d6488');
    s.box(x + 1, y + 5, SHAFT - 2, ROOM_H - 4, '#f3d9b1').box(x + 3, y + 9, SHAFT - 6, ROOM_H - 12, '#7a2f63').box(x + 3, y + 9, SHAFT - 6, 14, '#a8507f').box(x + 1, y + 4, SHAFT - 2, 1, '#ffffff').box(x + 1, y + ROOM_H - 2, SHAFT - 2, 3, '#c79f6f');
    s.box(x + 9, y + 10, 8, 1, '#ffef9a').tint(x + 3, y + 11, SHAFT - 6, 24, '#ffef9a', 0.2);
    // the bell that says it has arrived
    const rings = now.playing && now.playing.k < 0.12;
    const sway = rings ? Math.round(Math.sin(now.t * 40)) : 0;
    s.pill(x + 9 + sway, y - 4, 8, 6, '#ffc94d', 2).box(x + 8 + sway, y + 2, 10, 1, '#d9941a').box(x + 12 - sway, y + 3, 2, 1, '#8a5a1e');
    if (now.person === 'lift') walker(s, x + 7, y + ROOM_H - 2 - WALKER_H, now.t, false);
  }
}

// ---- what is behind

const HOUSES = 100;

function paintSky(L: Layout, id: EraId): Sheet {
  const s = new Sheet(L.w, L.h);
  const air = AIR[id];
  s.fade(0, 0, L.w, L.h, air.sky);
  for (let i = 0; i < air.stars * (L.w / 340); i += 1) s.dot(rand(i) * L.w, rand(i + 90) * L.h * 0.7, i % 5 ? '#ffffff' : air.lit);
  if (air.sun) {
    const [x, y] = [L.bx - 34, Math.floor(L.h * (id === '95' || id === '7' ? 0.7 : 0.16))];
    s.glow(x, y, 30, air.sun[1], 0.7).oval(x, y, 12, 12, air.sun[0]);
    if (id === 'vista' || id === '10') s.oval(x - 4, y - 3, 2, 2, air.sun[1]).oval(x + 4, y + 4, 3, 2, air.sun[1]);
  }
  if (id === 'vista')
    for (let x = 0; x < L.w; x += 1)
      for (let i = 0; i < 3; i += 1) s.dust(x, 24 + i * 16 + Math.round(Math.sin(x / 22 + i * 2) * 9), 1, 18, ['#4fe0a0', '#35b9c9', '#a7f07a'][i], 0.24);
  return s;
}

/** A row of houses with their lights on, and enough wall under them for the ride up. */
function paintHouses(width: number, air: Air, row: number): Sheet {
  const s = new Sheet(width, HOUSES);
  const c = row ? air.near : air.far;
  let x = -6;
  for (let i = 0; x < width; i += 1) {
    const w = 16 + Math.floor(rand(i + row * 50) * 20);
    const h = (row ? 26 : 52) + Math.floor(rand(i + row * 50 + 7) * (row ? 30 : 46));
    s.box(x, HOUSES - h, w, h, c);
    if (rand(i + 31) > 0.6) s.box(x + Math.floor(w / 2), HOUSES - h - 6, 1, 6, c);
    for (let y = 4; y < h - 3; y += 6) for (let k = 3; k < w - 3; k += 5) if (rand(i * 13 + y * 3 + k + row * 9) > (row ? 0.62 : 0.8)) s.box(x + k, HOUSES - h + y, 2, 3, air.lit);
    x += w + (row ? 1 : -2);
  }
  return s;
}

function clouds(s: Sheet, L: Layout, c: string, t: number) {
  s.at();
  for (let i = 0; i < 4; i += 1) {
    const w = 26 + Math.floor(rand(i + 3) * 20);
    const x = Math.round(((rand(i + 60) * (L.w + 80) + t * (1.2 + i * 0.5)) % (L.w + 80)) - 50);
    const y = 10 + Math.floor(rand(i + 20) * L.h * 0.4);
    s.pill(x, y, w, 7, c, 3).pill(x + 6, y - 4, w - 16, 7, c, 3).pill(x + 11, y - 7, Math.max(6, w - 28), 6, c, 2);
  }
}

function street(s: Sheet, L: Layout, y: number, now: Now) {
  if (y > L.h) return;
  s.at().box(0, y, L.w, STREET, '#2b2733').box(0, y, L.w, 5, '#8a8398').box(0, y, L.w, 1, '#b9b3c6').box(0, y + 5, L.w, 1, '#1c1922');
  for (let x = 6; x < L.w; x += 26) s.box(x, y + 10, 12, 1, '#e9c25a');
  // a cat on the way home
  const cat = Math.round((now.t * 9) % (L.w + 60)) - 30;
  const step = Math.floor(now.t * 6) % 2;
  const cy = y - 5 - (now.playing?.sound === 'error' ? 4 : 0);
  const ink = '#17131f';
  s.box(cat, cy, 9, 4, ink).box(cat + 8, cy - 3, 4, 4, ink).box(cat + 8, cy - 4, 1, 1, ink).box(cat + 11, cy - 4, 1, 1, ink).box(cat + 11, cy - 2, 1, 1, '#ffe15a').line(cat, cy, cat - 3, cy - 3 - step, ink).box(cat + step, cy + 4, 1, 2, ink).box(cat + 7 - step, cy + 4, 1, 2, ink).box(cat + 3 - step, cy + 4, 1, 2, ink);
}

// ---- the building

/** Walls, floors, lift shaft and roof, four pixels wider than the building on each side. */
function paintWalls(): Sheet {
  const s = new Sheet(BUILDING_W + 8, WORLD_H);
  const x = 4;
  const bottom = WORLD_H - STREET;
  s.box(x, TOP, BUILDING_W, bottom - TOP, BRICK[1]);
  for (let y = TOP; y < bottom; y += 4) for (let i = y % 8 ? 0 : 4; i < BUILDING_W; i += 8) s.box(x + i, y, 1, 4, BRICK[2]);
  for (let y = TOP + 3; y < bottom; y += 4) s.box(x, y, BUILDING_W, 1, BRICK[2]);
  s.box(x, TOP, 1, bottom - TOP, BRICK[0]);
  const shaft = x + WALL;
  const room = shaft + SHAFT + WALL;
  for (let row = 0; row < FLOORS.length; row += 1) {
    const y = roomY(row) + ROOM_H;
    s.box(x - 2, y, BUILDING_W + 4, SLAB, '#f3d9b1').box(x - 2, y, BUILDING_W + 4, 1, '#fff1d6').box(x - 2, y + SLAB - 2, BUILDING_W + 4, 2, '#c79f6f');
    s.box(room, y + 1, ROOM_W, SLAB - 3, '#221436');
  }
  s.box(shaft, TOP, SHAFT, bottom - TOP, '#241f33');
  for (let y = TOP; y < bottom; y += 6) s.box(shaft + 1, y, 1, 3, '#3b3450').box(shaft + SHAFT - 2, y, 1, 3, '#3b3450');
  // roof
  s.box(x - 4, TOP - 4, BUILDING_W + 8, 4, '#c79f6f').box(x - 4, TOP - 5, BUILDING_W + 8, 1, '#fff1d6');
  s.box(shaft - 2, TOP - 19, SHAFT + 4, 14, BRICK[1]).box(shaft - 4, TOP - 21, SHAFT + 8, 2, '#f3d9b1').box(shaft + 8, TOP - 16, 10, 11, '#241f33');
  const tank = x + BUILDING_W - 52;
  s.pill(tank, TOP - 24, 24, 15, '#8a5a3c', 2).box(tank, TOP - 20, 24, 1, '#5f3a24').box(tank, TOP - 14, 24, 1, '#5f3a24').box(tank + 3, TOP - 9, 2, 4, '#5f3a24').box(tank + 19, TOP - 9, 2, 4, '#5f3a24');
  const dish = x + BUILDING_W - 16;
  s.box(dish + 3, TOP - 11, 1, 6, '#8a8398').oval(dish, TOP - 14, 5, 5, '#d7dbe6').oval(dish + 1, TOP - 14, 3, 4, '#a9aebf').box(dish + 2, TOP - 15, 6, 1, '#8a8398');
  return s;
}

function pigeons(s: Sheet, L: Layout, roof: number, now: Now) {
  if (roof < 0) return;
  const away = now.playing?.sound === 'error' ? now.playing.k * 60 : 0;
  s.at();
  for (let i = 0; i < 5; i += 1) {
    const x = L.bx + 54 + i * 11 + Math.round(away * (i % 2 ? 1 : -0.6));
    const y = roof - 8 - Math.round(away * 0.8);
    const peck = !away && (now.t + i * 1.3) % 3 < 0.4 ? 1 : 0;
    s.box(x, y, 4, 2, '#8a8fa8').box(x + 3, y - 1 + peck, 2, 1, '#5f6480').dot(x + 5, y - 1 + peck, '#ff9a3c').box(x + 1, y + 2, 1, 1, '#ff9a3c');
    if (away && Math.floor(now.t * 12 + i) % 2) s.box(x + 1, y - 3, 1, 3, '#c9cde0');
  }
}

/** Shows what can be pressed: every thing twinkles, the one being pointed at is framed. */
function sparks(s: Sheet, now: Now) {
  SPOTS.forEach((spot, i) => {
    if (now.aim === spot.sound) {
      const { x, y, w, h } = spot;
      for (const [dx, c] of [[1, '#17131f'], [0, '#ffffff']] as const)
        for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w - 2, y, -1, 1], [x, y + h - 2, 1, -1], [x + w - 2, y + h - 2, -1, -1]])
          for (let j = 0; j < 5; j += 1) s.dot(cx + j * sx + dx, cy + dx, c).dot(cx + dx, cy + j * sy + dx, c);
      return;
    }
    const beat = (now.t * 0.9 + i * 0.6) % 1.8;
    if (now.playing || beat > 0.6) return;
    const [x, y] = [spot.x + spot.w - 4, spot.y + 2];
    const r = beat > 0.15 && beat < 0.45 ? 2 : 1;
    s.box(x - r, y, r * 2 + 1, 1, '#ffffff').box(x, y - r, 1, r * 2 + 1, '#ffffff');
  });
}
