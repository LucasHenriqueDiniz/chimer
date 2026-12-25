import type { EraId, SoundId } from '../sounds.generated.ts';
import type { Palette, Sheet } from '../pixel.ts';
import { ROOM_H, ROOM_W } from './layout.ts';

/*
 * Six rooms and one computer. The person, the desk, the machine and what is on
 * its screen are drawn by the same code on every floor, so nobody can take a
 * floor for another Windows: what changes is the sound, the light, and one or
 * two things somebody kept from that year.
 */

/** Where the wall meets the floor. */
const FLOOR = 57;

/** What a room is doing: `loud` follows the sound that is playing in it. */
export interface Mood {
  /** Seconds since the page opened, for everything that never stops. */
  t: number;
  act: SoundId | null;
  /** That Windows had no sound for this. */
  silent: boolean;
  /** How far into the sound, from 0 to 1. */
  k: number;
  loud: number;
}

/** Things to press, in the same place on every floor. */
export const SPOTS: Array<{ sound: SoundId; x: number; y: number; w: number; h: number }> = [
  { sound: 'error', x: 66, y: 14, w: 44, h: 30 },
  { sound: 'bin', x: 66, y: 50, w: 20, h: 19 },
  { sound: 'usb', x: 104, y: 50, w: 24, h: 19 },
];

export const LIGHT: Record<EraId, { glow: string; wave: string }> = {
  95: { glow: '#ffb347', wave: '#ffe08a' },
  98: { glow: '#ff6fb5', wave: '#ffb3dd' },
  xp: { glow: '#4fa8ff', wave: '#a9f07a' },
  vista: { glow: '#2fd0a0', wave: '#8ff5d2' },
  7: { glow: '#ffe9a8', wave: '#1f6fe0' },
  10: { glow: '#7a6bff', wave: '#5fe0ff' },
};

// ---- the person

const STANDING = [
  '...hhhhhh...',
  '..hhhhhhhh..',
  '.hhhhhhhhhh.',
  '.hhhhhhssss.',
  '.hhhhsssess.',
  '.hhsssssssss',
  '..hsssssmm..',
  '...sssssss..',
  '....ssss....',
  '...tttttt...',
  '..tttttttt..',
  '..tttTTttt..',
  '..tttTTttt..',
  '..tttTTttt..',
  '..tttTTttt..',
  '..ttttsstt..',
  '..tttttttt..',
  '...pppppp...',
  '...pppppp...',
];
const LEGS = [
  ['...ppppp....', '...pp.pp....', '..ppp.ppp...', '..pp...pp...', '..pp...pp...', '..pp...pp...', '..pp...pp...', '..pp...pp...', '..bbb..bbb..'],
  ['....pppp....', '....pppp....', '....pppp....', '....pppp....', '....pppp....', '....pppp....', '....pppp....', '....pppp....', '....bbbbb...'],
];
const SITTING = [
  '....hhhhhh........',
  '...hhhhhhhh.......',
  '..hhhhhhhsss......',
  '..hhhhhsssss......',
  '..hhhhssssess.....',
  '..hhhssssssss.....',
  '...hhsssssmm......',
  '....sssssss.......',
  '......sss.........',
  '....tttttt........',
  '...tttttttt.......',
  '..tttttttttt......',
  '..tttTttttttttss..',
  '..tttTTtttttttsss.',
  '..ttttTTTTTTTss...',
  '..tttttttt........',
  '..pppppppppppp....',
  '..ppppppppppppp...',
  '..........ppppp...',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........pppp....',
  '..........bbbbb...',
];
const ARMS_UP = [
  '....hhhhhh........',
  '...hhhhhhhh.......',
  '..hhhhhhhsss...ss.',
  '..hhhhhsssss..sss.',
  '..hhhhssssess.tt..',
  '..hhhssssssss.tt..',
  '...hhsssssmm.ttt..',
  '....sssssss..tt...',
  '......sss...ttt...',
  '....tttttttttt....',
  '...tttttttttt.....',
  '..tttttttttt......',
  '..tttTtttt........',
  '..tttTTttt........',
  '..ttttTTTT........',
  '..tttttttt........',
  ...SITTING.slice(16),
];

const PERSON: Palette = { h: '#4a2a18', s: '#f0b58a', t: '#ffc94d', T: '#d9941a', p: '#3a4a78', b: '#f4f4f4', m: '#a8452f', e: '#1c1420' };
const blink = (t: number) => t % 3.7 < 0.14;
const CHAIR = 24;

/** Standing in the lift, or on the way between it and the chair; `x` is the left of the person. */
export function walker(s: Sheet, x: number, y: number, t: number, walking: boolean, left = false) {
  s.art(x, y, STANDING, PERSON, left);
  s.art(x, y + STANDING.length, LEGS[walking && Math.floor(t * 9) % 2 ? 1 : 0], PERSON, left);
}
export const WALKER_H = STANDING.length + LEGS[0].length;

function chair(s: Sheet) {
  const [x, y] = [CHAIR, 36];
  s.pill(x - 1, y + 3, 4, 14, '#c9301c', 1).box(x - 1, y + 17, 14, 3, '#c9301c').box(x - 1, y + 19, 14, 1, '#7c180b');
  s.box(x + 5, y + 20, 2, 9, '#5a2a24').box(x + 1, y + 29, 10, 1, '#5a2a24');
}

function sitter(s: Sheet, m: Mood) {
  const alarmed = m.act === 'error' || m.act === 'warn';
  const up = alarmed || (m.act === 'start' && Math.sin(m.t * 6) > 0.1);
  const bob = m.act === 'start' ? Math.round(m.loud * 1.4) : m.t % 2.4 < 1.2 ? 0 : 1;
  const palette = { ...PERSON, e: blink(m.t) ? PERSON.s : PERSON.e };
  const rows = up ? ARMS_UP : SITTING;
  s.art(CHAIR, 36 + Math.min(1, bob), rows.slice(0, 16), palette);
  s.art(CHAIR, 52, rows.slice(16), palette);
}

// ---- the computer

const SCREEN = { x: 67, y: 15, w: 42, h: 25 };

/** The desktop of today: a flower of blue light, and the taskbar in the middle. */
function desktop(s: Sheet) {
  const { x, y, w, h } = SCREEN;
  s.fade(x, y, w, h, ['#9fd0f5', '#5aa4e8']);
  const [cx, cy] = [x + 21, y + 13];
  for (const [dx, dy, rx, ry, c] of [[-9, 0, 5, 7, '#2f7fe0'], [9, 0, 5, 7, '#2f7fe0'], [-5, -4, 5, 6, '#1f63cf'], [5, -4, 5, 6, '#1f63cf'], [0, -5, 4, 7, '#3f96f0'], [-4, 3, 5, 5, '#184fb0'], [4, 3, 5, 5, '#184fb0'], [0, 2, 3, 6, '#5fb2ff']] as const) s.oval(cx + dx, cy + dy, rx, ry, c);
  s.box(x, y + h - 4, w, 4, '#e8f1fb');
  ['#1f6fe0', '#ffc94d', '#3aa7ff', '#1f7a38', '#c9301c'].forEach((c, i) => s.box(cx - 9 + i * 4, y + h - 3, 2, 2, c));
}

function messages(s: Sheet, m: Mood) {
  const { x, y, w, h } = SCREEN;
  if (m.act === 'error' || m.act === 'warn') {
    const shake = m.k < 0.5 ? Math.round(Math.sin(m.t * 40) * m.loud) : 0;
    s.pill(x + 9 + shake, y + 5, 24, 13, '#17131f', 1).pill(x + 10 + shake, y + 6, 22, 11, '#ffffff', 1).oval(x + 14 + shake, y + 11, 2, 2, '#d6331f').box(x + 19 + shake, y + 9, 10, 1, '#8a8398').box(x + 19 + shake, y + 11, 7, 1, '#8a8398').box(x + 24 + shake, y + 14, 6, 2, '#1f6fe0');
  }
  if (m.act === 'usb') {
    const rise = Math.min(8, Math.round(m.k * 40));
    s.only(x, y, w, h - 4).pill(x + w - 18, y + h - 4 - rise, 17, 8, '#ffffff', 1).box(x + w - 16, y + h - 2 - rise, 3, 3, '#1f6fe0').box(x + w - 11, y + h - 2 - rise, 8, 1, '#8a8398').box(x + w - 11, y + h - rise, 5, 1, '#8a8398').only(0, 0, ROOM_W, ROOM_H);
  }
}

function speaker(s: Sheet, x: number) {
  s.pill(x, 28, 11, 19, '#0f0820', 1).pill(x, 28, 11, 18, '#3a2a55', 1).box(x + 1, 28, 9, 1, '#6a5490');
  s.oval(x + 5, 32, 2, 2, '#17131f').dot(x + 5, 32, '#8a75b8');
}

/** The part that moves with the sound. */
function cone(s: Sheet, x: number, loud: number, glow: string) {
  const push = loud > 0.62 ? 1 : 0;
  s.oval(x + 5, 40, 4, 4, '#17131f').oval(x + 5, 40, 2 + push, 2 + push, loud > 0.08 ? glow : '#6a5490').dot(x + 5, 40, '#ffffff');
}

const SPEAKERS = [53, 112];

function machine(s: Sheet) {
  // desk
  s.box(40, 47, 92, 3, '#f0c48a').box(40, 49, 92, 1, '#a3683a').box(43, 50, 3, 19, '#c98a52').box(126, 50, 3, 19, '#c98a52');
  // monitor
  s.box(84, 41, 8, 5, '#17131f').box(78, 45, 20, 2, '#17131f').pill(65, 13, 46, 29, '#17131f', 1);
  desktop(s);
  SPEAKERS.forEach((x) => speaker(s, x));
  s.box(41, 45, 14, 2, '#ffffff').box(41, 46, 14, 1, '#b9b3c6');
  // tower, under the desk
  s.pill(104, 51, 13, 17, '#17131f', 1).box(105, 51, 11, 16, '#3a3f52').box(105, 51, 11, 1, '#6a7088').box(107, 54, 7, 1, '#17131f').box(107, 56, 7, 1, '#17131f');
}

function basket(s: Sheet, m: Mood) {
  const [x, y] = [69, 54];
  s.box(x + 1, y + 2, 11, 1, '#5f7f8f');
  for (let j = 0; j < 11; j += 1) s.box(x + 1 + Math.floor(j / 5), y + 3 + j, 11 - 2 * Math.floor(j / 5), 1, j % 3 === 2 ? '#5f7f8f' : '#a9cddc');
  s.box(x, y + 1, 13, 2, '#5f7f8f');
  if (m.act === 'bin') {
    for (let i = 0; i < 6; i += 1) {
      const a = m.k * 1.5 - i * 0.09;
      if (a > 0 && a < 1) s.box(x + 5 + Math.round((i - 2.5) * 7 * a), y - Math.round(Math.sin(a * Math.PI) * (16 + (i % 3) * 5)), 3, 3, i % 2 ? '#ffffff' : '#ffe9a8');
    }
  } else s.box(x + 3, y - 1, 3, 3, '#ffffff').box(x + 6, y, 4, 2, '#ffe9a8');
}

/** What the sound looks like: rings that leave a speaker, further out the louder it is. */
function waves(s: Sheet, m: Mood, color: string) {
  if (m.act && m.silent) {
    for (const x of SPEAKERS) s.line(x + 1, 36, x + 9, 44, '#ff5a5f', 2).line(x + 9, 36, x + 1, 44, '#ff5a5f', 2);
    return;
  }
  const reach = m.act ? 7 + m.loud * 24 : 11;
  const pace = m.act ? 20 : 5;
  for (const [x, side] of [[SPEAKERS[0] + 2, -1], [SPEAKERS[1] + 8, 1]] as const) {
    for (let r = 5 + ((m.t * pace) % 6); r < reach; r += 6) {
      const thick = m.act && r < reach - 6 ? 2 : 1;
      for (let a = -0.85; a <= 0.85; a += 0.55 / r) for (let k = 0; k < thick; k += 1) s.dot(x + side * Math.cos(a) * (r + k), 38 + Math.sin(a) * (r + k), color);
    }
  }
}

function notes(s: Sheet, m: Mood, color: string) {
  if (!m.act || m.silent) return;
  for (let i = 0; i < 5; i += 1) {
    const a = (m.t * 0.6 + i / 5) % 1;
    if (a < 0.05 || a > 0.93) continue;
    const x = (i % 2 ? 122 : 50) + Math.round(Math.sin(a * 6 + i * 2) * 5 + (i - 2) * 3);
    const y = 28 - Math.round(a * 26);
    s.box(x, y, 3, 2, color).box(x + 2, y - 5, 1, 6, color).box(x + 3, y - 5, 2, 1, color).box(x + 4, y - 4, 1, 2, color);
  }
}

// ---- what is left of each year

function picture(s: Sheet, x: number, y: number, w: number, h: number, edge: string, inside: string[]) {
  s.box(x, y, w, h, edge).fade(x + 1, y + 1, w - 2, h - 2, inside);
}

function floppy(s: Sheet, x: number, y: number, size: number, c: string) {
  const k = size / 12;
  s.box(x, y, size, size, c).box(x + 3 * k, y, 6 * k, 4 * k, '#cfd6dc').box(x + 7 * k, y + k * 0.7, 1.5 * k, 2.5 * k, c).box(x + 2 * k, y + 6 * k, 8 * k, 6 * k, '#fff6dc').box(x + 3 * k, y + 8 * k, 6 * k, Math.max(1, k * 0.6), '#b79d6c');
}

function wood(s: Sheet, c: string, line: string) {
  s.box(0, FLOOR, ROOM_W, ROOM_H - FLOOR, c);
  for (let y = 4; y < 13; y += 4) s.box(0, FLOOR + y, ROOM_W, 1, line);
}

const STILL: Record<EraId, (s: Sheet) => void> = {
  95(s) {
    s.fade(0, 0, ROOM_W, FLOOR, ['#2c7a7b', '#3c9490']);
    for (let x = 3; x < ROOM_W; x += 9) s.box(x, 0, 3, 38, '#2a6f73');
    s.box(0, 38, ROOM_W, 1, '#f1dba7').box(0, 39, ROOM_W, 18, '#9a5b34');
    for (let x = 6; x < ROOM_W; x += 12) s.box(x, 40, 1, 17, '#7c4527');
    wood(s, '#c48a4f', '#a8713a');
    // a floppy worth framing, and the box with the other thirteen
    picture(s, 9, 6, 26, 24, '#6d3d22', ['#fff1d0', '#fff1d0']);
    floppy(s, 14, 10, 16, '#1f63cf');
    s.box(134, 24, 21, 2, '#6d3d22');
    ['#c9301c', '#1f7a38', '#ffc94d', '#1f63cf', '#6a35e0'].forEach((c, i) => s.box(136 + i * 3, 14, 2, 10, c).box(136 + i * 3, 15, 2, 2, '#fff6dc'));
    s.box(135, 19, 17, 5, '#ead9b0').box(135, 19, 17, 1, '#fffdf0');
    s.pill(139, 48, 14, 9, '#c9301c', 1).box(141, 50, 10, 4, '#17131f').box(140, 57, 13, 1, '#7c2a25');
  },
  98(s) {
    s.fade(0, 0, ROOM_W, FLOOR, ['#6b3fa0', '#9a5ac0']);
    for (let y = 5; y < 50; y += 12) for (let x = y % 24 < 12 ? 4 : 12; x < ROOM_W; x += 16) s.box(x, y, 3, 3, '#8650b4').dot(x + 1, y - 1, '#8650b4').dot(x + 1, y + 3, '#8650b4').dot(x - 1, y + 1, '#8650b4').dot(x + 3, y + 1, '#8650b4');
    s.box(0, 52, ROOM_W, 5, '#f4e6ff').box(0, 52, ROOM_W, 1, '#c9a9e0');
    s.box(0, FLOOR, ROOM_W, 13, '#3f9e8f').dust(0, FLOOR, ROOM_W, 13, '#55b8a6', 0.4);
    // the compact discs, hung up to shine
    for (const [x, y, c, d] of [[14, 12, '#ffd23f', '#ff8fb5'], [28, 20, '#8fe8ff', '#6a9bff'], [15, 28, '#b0ffa0', '#3fbf8a']] as const) s.oval(x, y, 6, 6, c).oval(x + 1, y + 1, 4, 4, d).oval(x, y, 1, 1, '#6b3fa0');
    // the little table of the lava lamp
    s.box(136, 48, 18, 2, '#ffcf5c').box(138, 50, 2, 17, '#b86a1e').box(150, 50, 2, 17, '#b86a1e').box(141, 45, 8, 3, '#2b2733').pill(141, 27, 8, 18, '#ff8fd0', 2).box(142, 25, 6, 2, '#2b2733');
  },
  xp(s) {
    s.fade(0, 0, ROOM_W, FLOOR, ['#2456b8', '#3f7fdc']);
    for (let x = 0; x < ROOM_W; x += 12) s.box(x, 0, 1, FLOOR, '#2a60c4');
    s.box(0, 51, ROOM_W, 6, '#e6f0ff').box(0, 51, ROOM_W, 1, '#9fc2f5');
    wood(s, '#d9a05c', '#bd833f');
    // that hill
    picture(s, 5, 5, 40, 26, '#fff6dc', ['#3a86e8', '#a8dcff']);
    s.only(6, 6, 38, 24).oval(18, 38, 26, 16, '#5cb83a').oval(40, 36, 18, 12, '#4a9c2e').oval(12, 36, 14, 11, '#74cc4a').pill(11, 10, 11, 4, '#ffffff', 1).pill(28, 13, 10, 3, '#ffffff', 1).pill(31, 11, 5, 3, '#ffffff', 1).only(0, 0, ROOM_W, ROOM_H);
    // a rack of burned discs, and the headphones
    s.box(138, 36, 14, 31, '#20304f').box(139, 37, 12, 29, '#33476f');
    for (let y = 38; y < 65; y += 3) s.box(140, y, 10, 2, ['#7dff6a', '#ffcf3f', '#ff7a3d', '#e6ecf7'][(y / 3) % 4 | 0]);
    s.box(139, 32, 2, 4, '#c9301c').box(148, 32, 2, 4, '#c9301c').box(140, 29, 9, 1, '#17131f').box(139, 30, 1, 2, '#17131f').box(149, 30, 1, 2, '#17131f');
  },
  vista(s) {
    s.fade(0, 0, ROOM_W, FLOOR, ['#0d2f2d', '#1c5a4c']);
    for (let i = 0; i < 3; i += 1) for (let x = 0; x < ROOM_W; x += 1) s.dust(x, 20 + i * 11 + Math.round(Math.sin(x / 13 + i * 1.8) * 5), 1, 7, ['#4fe0a0', '#35b9c9', '#a7f07a'][i], 0.34);
    s.box(0, FLOOR, ROOM_W, 13, '#16181f').dust(0, FLOOR, ROOM_W, 13, '#262a36', 0.35).box(0, FLOOR, ROOM_W, 1, '#4fe0a0');
    // glass, everywhere glass
    s.box(134, 26, 21, 1, '#bff5e6').box(134, 27, 21, 1, '#3c7f78');
    for (const [x, h, c] of [[136, 11, '#4fe0a0'], [142, 15, '#35b9c9'], [149, 9, '#a7f07a']] as const) s.pill(x, 26 - h, 5, h, c, 1).box(x + 1, 27 - h, 1, h - 2, '#ffffff');
    // in case the computer gets warm again
    s.box(16, 14, 1, 3, '#9fe8dc').pill(13, 17, 8, 17, '#c9301c', 2).box(13, 22, 8, 5, '#fff3dc').box(14, 14, 7, 3, '#17131f').line(20, 15, 24, 21, '#17131f').box(8, 9, 18, 2, '#17131f');
  },
  7(s) {
    s.fade(0, 0, ROOM_W, FLOOR, ['#ffe9c9', '#ffd6a0']);
    s.box(0, 48, ROOM_W, 9, '#fff7ea').box(0, 48, ROOM_W, 1, '#e8c795');
    wood(s, '#d98e54', '#c1773f');
    s.box(5, 5, 34, 28, '#ffffff').fade(7, 7, 30, 24, ['#48b2f2', '#bfeaff']);
    // the table of the fish
    s.box(135, 48, 20, 2, '#ffffff').box(137, 50, 2, 17, '#a9b3c2').box(151, 50, 2, 17, '#a9b3c2');
    s.oval(145, 40, 8, 7, '#e8f8ff').oval(145, 41, 7, 6, '#7fd0f5').box(140, 32, 11, 2, '#e8f8ff').box(141, 45, 9, 2, '#e8b65a');
  },
  10(s) {
    s.fade(0, 0, ROOM_W, FLOOR, ['#2b2f3d', '#434a60']);
    for (let y = 4; y < FLOOR; y += 8) for (let x = y % 16 < 8 ? 0 : 7; x < ROOM_W; x += 14) s.box(x, y, 12, 1, '#383d4f');
    s.box(0, FLOOR, ROOM_W, 13, '#1b1e28');
    s.box(7, 5, 28, 28, '#11131b').fade(8, 6, 26, 26, ['#0b1030', '#4a2f7b']);
    for (const [x, y, w] of [[9, 22, 6], [16, 15, 7], [24, 19, 5], [30, 24, 4]]) s.box(x, y, w, 32 - y, '#0a0c1c').dot(x + 1, y + 3, '#ffd94a').dot(x + 3, y + 6, '#ffd94a').dot(x + 1, y + 8, '#23d5ff');
    // the cactus everybody bought
    s.box(136, 48, 18, 2, '#e9c79a').box(138, 50, 2, 17, '#11131b').box(150, 50, 2, 17, '#11131b').box(141, 41, 9, 7, '#f4f4f4').box(141, 41, 9, 1, '#c3c8d4').pill(143, 29, 5, 12, '#3fae6a', 2).pill(139, 32, 3, 5, '#3fae6a', 1).box(141, 35, 3, 2, '#3fae6a').pill(149, 30, 3, 5, '#3fae6a', 1).box(147, 34, 3, 2, '#3fae6a').box(145, 28, 2, 2, '#ff4fa0');
  },
};

const ALIVE: Record<EraId, (s: Sheet, m: Mood) => void> = {
  95(s, m) {
    // the answering machine
    s.box(150, 51, 2, 2, Math.sin(m.t * 4) > 0 ? '#ff5a5f' : '#5a2430');
  },
  98(s, m) {
    for (let i = 0; i < 4; i += 1) s.oval(145, 42 - Math.round((m.t * 1.6 + i * 4) % 13), 1 + (i % 2), 1, '#ffef7a');
  },
  xp() {},
  vista() {},
  7(s, m) {
    const drift = Math.round((m.t * 1.5) % 44) - 10;
    s.only(7, 7, 30, 24).pill(7 + drift, 13, 12, 4, '#ffffff', 1).pill(10 + drift, 11, 6, 3, '#ffffff', 1).oval(12, 36, 16, 9, '#5cc06a').oval(32, 38, 14, 12, '#3fa455').only(0, 0, ROOM_W, ROOM_H);
    s.box(21, 7, 1, 24, '#ffffff').box(3, 33, 38, 2, '#ffffff');
    // the blue fish of the first wallpaper
    const x = 145 + Math.round(Math.sin(m.t * 0.9) * 3);
    const back = Math.cos(m.t * 0.9) < 0;
    s.box(x - 1, 40, 3, 2, '#1f63cf').box(back ? x + 2 : x - 4, 38, 3, 5, '#c9301c').box(x - 1, 38, 3, 2, '#c9301c').dot(back ? x - 1 : x + 1, 40, '#ffffff');
  },
  10(s, m) {
    const c = ['#23d5ff', '#8a6bff', '#ff4fa0'][Math.floor(m.t / 2) % 3];
    s.box(0, FLOOR - 1, ROOM_W, 1, c).tint(0, FLOOR - 9, ROOM_W, 8, c, 0.14);
  },
};

const NOTHING: Mood = { t: 0, act: null, silent: false, k: 0, loud: 0 };

/** What never moves in a room, drawn once. */
export function paintRoom(s: Sheet, id: EraId) {
  STILL[id](s);
  chair(s);
  machine(s);
}

/** Who lives here only sits down on the floor that was chosen. */
export function liveRoom(s: Sheet, id: EraId, mood: Mood, lit: boolean, seated: boolean) {
  const m = lit ? mood : { ...NOTHING, t: mood.t };
  ALIVE[id](s, m);
  messages(s, m);
  basket(s, m);
  s.box(109, 60, 2, 2, m.act || Math.sin(m.t * 7) > 0 ? '#5cf08a' : '#2a6b45');
  const plugged = m.act === 'usb' ? Math.min(5, Math.floor(m.k * 14)) : 0;
  s.box(120 - plugged, 63, 3, 2, '#dfe6f2').box(122 - plugged, 62, 8, 4, '#ff7a3d').box(125 - plugged, 63, 2, 1, '#ffd9c2');
  if (seated) sitter(s, m);
  if (!lit) return;
  SPEAKERS.forEach((x) => cone(s, x, m.silent ? 0 : m.loud, LIGHT[id].wave));
  waves(s, m, LIGHT[id].wave);
  notes(s, m, LIGHT[id].wave);
}
