import type { EraId, SoundId } from '../sounds.generated.ts';
import type { Palette, Sheet } from '../pixel.ts';

export const ROOM_W = 104;
export const ROOM_H = 70;
/** Where the wall meets the floor. */
const FLOOR = 57;

/** What a room is doing: `loud` follows the sound that is playing in it. */
export interface Mood {
  /** Seconds since the page opened, for everything that never stops. */
  t: number;
  act: SoundId | null;
  /** How far into the sound, from 0 to 1. */
  k: number;
  loud: number;
}

/** Things to press in each room, in its own pixels. */
export interface Spot {
  sound: SoundId;
  x: number;
  y: number;
  w: number;
  h: number;
}

// ---- people

const STANDING = [
  '...hhhhhh...',
  '..hhhhhhhh..',
  '.hhhhhhhhhh.',
  '.hhsssssshh.',
  '.hssssssssh.',
  '.hsessssesh.',
  '..ssssssss..',
  '..sssmmsss..',
  '...ssssss...',
  '....ssss....',
  '..tttttttt..',
  '.tttttttttt.',
  'tttTttttTttt',
  'tttTttttTttt',
  'tt.tttttt.tt',
  'ss.tttttt.ss',
  '...pppppp...',
  '...pppppp...',
  '...pp..pp...',
  '...pp..pp...',
  '...pp..pp...',
  '..bbb..bbb..',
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

const blink = (t: number, off: number) => (t + off) % 3.7 < 0.14;

function sitter(s: Sheet, x: number, y: number, p: Palette, m: Mood, flip = false, off = 0) {
  const up = m.act === 'error' || m.act === 'warn' || (m.act === 'start' && Math.sin(m.t * 9) > 0.2);
  const bob = m.act === 'start' ? Math.round(m.loud * 1.4) : (m.t + off) % 2.4 < 1.2 ? 0 : 1;
  const palette = { ...p, e: blink(m.t, off) ? p.s : '#1c1420' };
  const rows = up ? ARMS_UP : SITTING;
  s.art(x, y + Math.min(1, bob), rows.slice(0, 16), palette, flip);
  s.art(x, y + 16, rows.slice(16), palette, flip);
}

function chair(s: Sheet, x: number, y: number, c: string, d: string, flip = false) {
  const X = (dx: number, w: number) => (flip ? x + 18 - dx - w : x + dx);
  s.pill(X(-1, 4), y + 3, 4, 14, c, 1).box(X(-1, 14), y + 17, 14, 3, c).box(X(-1, 14), y + 19, 14, 1, d);
  s.box(X(5, 2), y + 20, 2, 9, d).box(X(1, 10), y + 29, 10, 1, d);
}

// ---- computers

function tint(m: Mood, idle: string[], s: Sheet, x: number, y: number, w: number, h: number) {
  s.fade(x, y, w, h, idle);
}

/** A small window on a small screen. */
function popup(s: Sheet, x: number, y: number, w: number, h: number, bar: string, body = '#e9e2cf') {
  s.box(x, y, w, h, '#15121c').box(x + 1, y + 1, w - 2, h - 2, body).box(x + 1, y + 1, w - 2, 2, bar);
}

const RAINBOW = ['#ff5a5f', '#ff9a3c', '#ffd23f', '#4ccf7a', '#3aa7ff', '#9b6bff'];

function screen(s: Sheet, x: number, y: number, w: number, h: number, m: Mood, idle: string[], bar: string) {
  tint(m, idle, s, x, y, w, h);
  if (m.act === 'start') {
    s.box(x, y, w, h, '#120e1f');
    const n = Math.floor(w / 4);
    for (let i = 0; i < n; i += 1) {
      const tall = Math.max(1, Math.round(h * 0.86 * m.loud * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + m.t * 7)))));
      s.box(x + 1 + i * 4, y + h - tall, 3, tall, RAINBOW[i % 6]);
    }
  } else if (m.act === 'error' || m.act === 'warn') {
    const many = 1 + Math.floor(m.k * 5);
    for (let i = 0; i < many; i += 1) {
      const px = x + 1 + ((i * 4) % Math.max(4, w - 17));
      const py = y + 1 + ((i * 3) % Math.max(3, h - 10));
      popup(s, px, py, 16, 9, m.act === 'error' ? '#e2394a' : '#f0a92c');
      s.box(px + 3, py + 4, 3, 3, m.act === 'error' ? '#e2394a' : '#f0a92c').box(px + 8, py + 5, 5, 1, '#9b8f7a');
    }
  } else if (m.act === 'permission') {
    s.tint(x, y, w, h, '#000000', 0.6);
    popup(s, x + Math.floor(w / 2) - 9, y + Math.floor(h / 2) - 5, 18, 10, '#3d6fd8');
    s.box(x + Math.floor(w / 2) - 6, y + Math.floor(h / 2) + 1, 5, 2, '#3fae6a').box(x + Math.floor(w / 2) + 1, y + Math.floor(h / 2) + 1, 5, 2, '#b9ad97');
  } else {
    popup(s, x + 2, y + 2, Math.floor(w * 0.5), Math.floor(h * 0.55), bar);
    s.box(x + 4, y + 6, Math.floor(w * 0.28), 1, '#a89c86');
    if (m.act === 'notify') {
      const rise = Math.min(6, Math.floor(m.k * 30));
      s.box(x + w - 13, y + h - 2 - rise, 12, rise, '#fff7d6').box(x + w - 11, y + h - rise, 6, 1, '#7b6a3a');
    }
    if (m.act === 'usb') s.box(x + 3, y + h - 5, w - 6, 3, '#15121c').box(x + 4, y + h - 4, Math.floor((w - 8) * m.k), 1, '#5cf08a');
    if (m.act === 'battery') s.box(x + w - 11, y + 2, 9, 5, '#15121c').box(x + w - 10, y + 3, Math.sin(m.t * 12) > 0 ? 2 : 0, 3, '#ff4d5e');
  }
  s.box(x, y + h - 2, w, 2, bar).box(x + 1, y + h - 2, 4, 1, '#ffffff');
}

/** A deep tube monitor; returns nothing, the picture is drawn with it. */
function tube(s: Sheet, x: number, y: number, m: Mood, c: string[], idle: string[], bar: string) {
  s.box(x + 9, y + 25, 14, 3, c[2]).box(x + 6, y + 27, 20, 2, c[1]);
  s.pill(x, y, 32, 26, c[2], 2).pill(x, y, 32, 25, c[1], 2).box(x + 2, y, 28, 1, c[0]).box(x, y + 2, 1, 20, c[0]);
  s.pill(x + 3, y + 3, 26, 18, '#17131f', 1);
  screen(s, x + 4, y + 4, 24, 16, m, idle, bar);
  s.box(x + 26, y + 22, 2, 1, '#5cf08a').box(x + 4, y + 22, 8, 1, c[2]);
}

function flat(s: Sheet, x: number, y: number, w: number, h: number, m: Mood, frame: string, idle: string[], bar: string, foot: string) {
  s.box(x + Math.floor(w / 2) - 2, y + h, 4, 4, foot).box(x + Math.floor(w / 2) - 7, y + h + 3, 14, 2, foot);
  s.pill(x, y, w, h, frame, 1);
  screen(s, x + 1, y + 1, w - 2, h - 3, m, idle, bar);
}

function tower(s: Sheet, x: number, y: number, c: string[], m: Mood) {
  s.pill(x, y, 11, 67 - y, c[2], 1).box(x + 1, y, 9, 66 - y, c[1]).box(x + 1, y, 9, 1, c[0]);
  s.box(x + 2, y + 3, 7, 2, c[2]).box(x + 2, y + 6, 7, 2, c[2]).box(x + 3, y + 7, 5, 1, '#17131f');
  s.box(x + 5, y + 10, 2, 2, Math.sin(m.t * 7) > 0 || m.act ? '#5cf08a' : '#2a6b45').box(x + 2, y + 14, 7, 1, c[2]);
}

// ---- things

function basket(s: Sheet, x: number, y: number, c: string, d: string, m: Mood) {
  s.box(x + 1, y + 2, 11, 1, d);
  for (let j = 0; j < 11; j += 1) {
    const e = Math.floor(j / 5);
    s.box(x + 1 + e, y + 3 + j, 11 - 2 * e, 1, j % 3 === 2 ? d : c);
  }
  s.box(x, y + 1, 13, 2, d);
  if (m.act === 'bin') {
    // Paper jumps out, turns in the air and is gone.
    for (let i = 0; i < 6; i += 1) {
      const a = m.k * 1.5 - i * 0.09;
      if (a <= 0 || a >= 1) continue;
      s.box(x + 5 + Math.round((i - 2.5) * 7 * a), y - Math.round(Math.sin(a * Math.PI) * (20 + (i % 3) * 5)), 3, 3, i % 2 ? '#ffffff' : '#ffe9a8');
    }
  } else {
    s.box(x + 3, y - 1, 3, 3, '#ffffff').box(x + 6, y, 4, 2, '#ffe9a8');
  }
}

function plant(s: Sheet, x: number, y: number, pot: string, leaf: string, light: string, t: number) {
  const sway = Math.round(Math.sin(t * 1.3 + x));
  s.box(x + 1, y + 10, 8, 7, pot).box(x, y + 9, 10, 2, pot);
  for (const [dx, dy] of [[5, 0], [1, 3], [9, 3], [3, 6], [8, 6]]) s.line(x + 5, y + 9, x + dx + (dy < 4 ? sway : 0), y + dy, leaf).oval(x + dx + (dy < 4 ? sway : 0), y + dy, 2, 1, dy < 4 ? light : leaf);
}

function desk(s: Sheet, x: number, y: number, w: number, c: string[]) {
  s.box(x, y, w, 3, c[0]).box(x, y + 2, w, 1, c[2]).box(x + 2, y + 3, 3, 66 - y, c[1]).box(x + w - 5, y + 3, 3, 66 - y, c[1]);
}

/** Notes that leave the speakers while the opening plays. */
export function notes(s: Sheet, x: number, y: number, m: Mood, c = '#ffffff') {
  if (!m.act) return;
  for (let i = 0; i < 4; i += 1) {
    const a = (m.t * 0.55 + i / 4) % 1;
    const nx = x + Math.round(Math.sin(a * 7 + i * 2) * 5 + (i - 1.5) * 9);
    const ny = y - Math.round(a * 30);
    if (a < 0.06 || a > 0.92) continue;
    s.box(nx, ny, 2, 2, c).box(nx + 1, ny - 4, 1, 5, c).box(nx + 2, ny - 4, 2, 1, c).box(nx + 3, ny - 3, 1, 1, c);
  }
}

function frame(s: Sheet, x: number, y: number, w: number, h: number, edge: string, inside: string[]) {
  s.box(x, y, w, h, edge).fade(x + 1, y + 1, w - 2, h - 2, inside);
}

function phone(s: Sheet, x: number, y: number, c: string, d: string, m: Mood) {
  const jump = m.act === 'notify' && Math.sin(m.t * 38) > 0 ? 1 : 0;
  s.box(x, y + 4, 12, 5, c).box(x + 1, y + 3, 10, 1, c).box(x + 4, y + 5, 4, 3, d).box(x - 1, y + 9, 14, 1, d);
  s.box(x - 1, y - jump, 14, 3, d).box(x - 1, y + 2 - jump, 3, 2, d).box(x + 10, y + 2 - jump, 3, 2, d);
  if (m.act === 'notify') s.box(x - 5, y - 3, 2, 1, '#ffffff').box(x + 15, y - 3, 2, 1, '#ffffff').box(x - 6, y + 1, 3, 1, '#ffffff').box(x + 15, y + 1, 3, 1, '#ffffff');
}

// ---- the six rooms

function room95(s: Sheet, m: Mood) {
  s.fade(0, 0, ROOM_W, FLOOR, ['#2c7a7b', '#3c9490']);
  for (let x = 3; x < ROOM_W; x += 9) s.box(x, 0, 3, 36, '#2a6f73');
  s.box(0, 36, ROOM_W, 1, '#f1dba7').box(0, 37, ROOM_W, 20, '#9a5b34');
  for (let x = 6; x < ROOM_W; x += 12) s.box(x, 38, 1, 19, '#7c4527');
  s.box(0, FLOOR, ROOM_W, 13, '#c48a4f');
  for (let x = 0; x < ROOM_W; x += 16) s.box(x, FLOOR, 1, 13, '#a06d3a');
  s.pill(24, 62, 58, 7, '#c0453d', 2).pill(28, 63, 50, 5, '#e8b65a', 2).pill(33, 64, 40, 3, '#c0453d', 1);
  // window with the afternoon in it
  s.box(6, 6, 24, 25, '#f1dba7');
  s.fade(8, 8, 20, 21, ['#ff9d5c', '#ffd27a']).oval(20, 21, 4, 4, '#fff2c0').box(17, 8, 2, 21, '#f1dba7').box(8, 17, 20, 2, '#f1dba7');
  s.box(4, 31, 28, 2, '#d9bd86').box(3, 4, 5, 27, '#d8574a').box(28, 4, 5, 27, '#d8574a').box(3, 3, 30, 3, '#b8433a');
  // shelf: boxes of floppies and one manual that nobody finished
  s.box(76, 19, 26, 2, '#6d3d22').box(78, 8, 4, 11, '#e5c34d').box(82, 6, 5, 13, '#d8574a').box(87, 9, 3, 10, '#f3ead2').box(90, 7, 4, 12, '#3a5fa8').box(95, 13, 6, 6, '#2b2733').box(96, 13, 3, 2, '#cfd6dc');
  desk(s, 40, 47, 46, ['#d9a05c', '#8a5530', '#6d3d22']);
  tube(s, 46, 18, m, ['#fff6dc', '#ead9b0', '#b79d6c'], ['#0f6e6c', '#1a8f88'], '#dcd2bb');
  s.box(45, 45, 18, 2, '#fff6dc').box(45, 46, 18, 1, '#c9b184').pill(66, 44, 4, 3, '#fff6dc', 1);
  tower(s, 72, 50, ['#fff6dc', '#ead9b0', '#b79d6c'], m);
  phone(s, 89, 47, '#c0453d', '#7c2a25', m);
  s.box(87, 57, 14, 2, '#8a5530').box(89, 59, 2, 7, '#6d3d22').box(97, 59, 2, 7, '#6d3d22');
  chair(s, 24, 36, '#5a7f4a', '#3c5a31');
  sitter(s, 24, 36, { h: '#4a2a18', s: '#f0b58a', t: '#e5c34d', T: '#c39a2c', p: '#3a4a78', b: '#2b1c14', m: '#4a2a18' }, m, false, 0.3);
  basket(s, 7, 52, '#a9b2b8', '#6d7880', m);
}

function room98(s: Sheet, m: Mood) {
  s.fade(0, 0, ROOM_W, FLOOR, ['#6b3fa0', '#8d52b8']);
  for (let y = 5; y < 52; y += 12) for (let x = (y % 24 < 12 ? 4 : 12); x < ROOM_W; x += 16) s.box(x, y, 3, 3, '#f7b93e').dot(x + 1, y - 1, '#f7b93e').dot(x + 1, y + 3, '#f7b93e').dot(x - 1, y + 1, '#f7b93e').dot(x + 3, y + 1, '#f7b93e');
  s.box(0, 52, ROOM_W, 5, '#f4e6ff').box(0, 52, ROOM_W, 1, '#c9a9e0');
  s.box(0, FLOOR, ROOM_W, 13, '#3f9e8f').dust(0, FLOOR, ROOM_W, 13, '#55b8a6', 0.4);
  // posters
  frame(s, 74, 6, 20, 26, '#1c1420', ['#ff6f59', '#ffc145']);
  s.oval(84, 17, 5, 5, '#ffffff').oval(84, 17, 2, 2, '#ff6f59').line(77, 21, 91, 13, '#1c1420').box(77, 27, 14, 2, '#1c1420');
  frame(s, 6, 8, 18, 18, '#1c1420', ['#2e4bd6', '#57c7ff']);
  s.box(10, 17, 10, 5, '#ffe15a').box(12, 13, 6, 5, '#ffe15a').box(13, 15, 1, 1, '#1c1420').box(16, 15, 1, 1, '#1c1420');
  desk(s, 22, 47, 46, ['#ffcf5c', '#e08a2e', '#b86a1e']);
  tube(s, 28, 18, m, ['#fffdf6', '#e8e3d6', '#a8a08e'], ['#1d6d8f', '#4bb0c4'], '#d6cfe6');
  s.box(28, 45, 20, 2, '#fffdf6').box(28, 46, 20, 1, '#b5ad9b').pill(51, 44, 4, 3, '#57c7ff', 1);
  tower(s, 27, 50, ['#fffdf6', '#e8e3d6', '#a8a08e'], m);
  // the modem, and the cord that stopped the whole house from calling
  s.box(61, 25, 9, 4, '#2b2733');
  for (let i = 0; i < 3; i += 1) s.box(62 + i * 3, 26, 1, 1, m.act === 'start' || Math.sin(m.t * (5 + i * 3) + i) > 0.1 ? '#ff4d5e' : '#5a2430');
  s.box(59, 29, 13, 2, '#e08a2e').line(70, 27, 76, 36, '#1c1420').line(76, 36, 82, 46, '#1c1420');
  phone(s, 82, 44, '#57c7ff', '#2468b0', m);
  s.box(80, 54, 17, 2, '#e08a2e').box(82, 56, 2, 10, '#b86a1e').box(93, 56, 2, 10, '#b86a1e');
  // lava lamp
  s.pill(9, 35, 8, 15, '#ff8fd0', 2).box(9, 50, 8, 3, '#2b2733').box(10, 33, 6, 2, '#2b2733');
  for (let i = 0; i < 3; i += 1) s.oval(13, 47 - Math.round((m.t * 1.6 + i * 4) % 11), 1, 1, '#ffef7a');
  s.box(4, 53, 18, 2, '#e08a2e').box(6, 55, 2, 11, '#b86a1e').box(18, 55, 2, 11, '#b86a1e');
  chair(s, 60, 36, '#ff5d8f', '#b82f60', true);
  sitter(s, 60, 36, { h: '#d1462f', s: '#ffd0a8', t: '#3aa76d', T: '#25804f', p: '#4058b8', b: '#f4f4f4', m: '#a83a2a' }, m, true, 1.1);
  // headphones
  s.box(66, 35, 8, 1, '#1c1420').box(70, 39, 3, 4, '#ffef7a').box(73, 36, 1, 4, '#1c1420');
  basket(s, 41, 54, '#ff8fb5', '#c9487a', m);
}

function roomXp(s: Sheet, m: Mood) {
  s.fade(0, 0, ROOM_W, FLOOR, ['#15296b', '#24469c']);
  for (let y = 0; y < FLOOR; y += 10) s.box(0, y, ROOM_W, 1, '#1b3480');
  for (let y = 0; y < FLOOR; y += 20) for (let x = 0; x < ROOM_W; x += 20) s.box(x, y, 1, 10, '#1b3480').box(x + 10, y + 10, 1, 10, '#1b3480');
  const buzz = Math.sin(m.t * 31) > -0.93 ? '#7dff6a' : '#3b8f38';
  s.box(0, 3, ROOM_W, 1, buzz).tint(0, 4, ROOM_W, 5, '#7dff6a', 0.16);
  // the sign of the place, in neon
  s.pill(5, 8, 27, 13, '#0e1c4c', 1).box(8, 11, 1, 7, buzz).box(8, 17, 5, 1, buzz).box(15, 11, 1, 7, buzz).box(19, 11, 1, 7, buzz).box(15, 11, 5, 1, buzz).box(15, 14, 5, 1, buzz).box(23, 11, 1, 7, buzz).box(28, 11, 1, 7, buzz).line(24, 12, 27, 16, buzz);
  s.box(0, FLOOR, ROOM_W, 13, '#54607a');
  for (let x = 0; x < ROOM_W; x += 13) for (let y = 0; y < 13; y += 7) if ((x / 13 + y / 7) % 2 < 1) s.box(x, FLOOR + y, 13, 7, '#465069');
  desk(s, 4, 47, 96, ['#c9d2de', '#8b97ab', '#5f6b82']);
  tube(s, 24, 18, m, ['#d3e3ff', '#8fb1ea', '#4e73b8'], ['#4fb0ff', '#7fd36a'], '#2d6be0');
  tube(s, 60, 18, { ...m, act: m.act === 'error' ? 'error' : null }, ['#e6e6ee', '#b8bccb', '#747a90'], ['#ff9d3c', '#7a3a14'], '#4a4f60');
  s.box(24, 45, 17, 2, '#e6ecf7').box(70, 45, 15, 2, '#2b2f3d');
  // cans of something green
  for (const [x, c] of [[56, '#7dff6a'], [8, '#ffcf3f'], [92, '#7dff6a']] as const) s.box(x, 41, 3, 6, c).box(x, 41, 3, 1, '#ffffff');
  tower(s, 45, 50, ['#d3e3ff', '#5c86d6', '#2f529c'], m);
  s.box(48, 63, 5, 1, '#7dff6a');
  // the thing that goes in the socket
  const plugged = m.act === 'usb' ? Math.min(5, Math.floor(m.k * 14)) : 0;
  s.box(63 - plugged, 58, 3, 2, '#dfe6f2').box(66 - plugged, 57, 8, 4, '#ff7a3d').box(68 - plugged, 58, 3, 1, '#ffd9c2');
  chair(s, 8, 36, '#20253a', '#11141f');
  sitter(s, 8, 36, { h: '#17131f', s: '#c98a5e', t: '#ff5a3d', T: '#c23b24', p: '#2f3d63', b: '#f4f4f4', m: '#7a3a2a' }, m, false, 2);
  chair(s, 82, 36, '#20253a', '#11141f', true);
  sitter(s, 82, 36, { h: '#e8c25a', s: '#ffd9b3', t: '#6fdc8c', T: '#43a862', p: '#514a7a', b: '#20253a', m: '#b06a4a' }, { ...m, t: m.t + 0.7 }, true, 0.6);
  basket(s, 27, 53, '#aab4c6', '#6d7890', m);
}

function roomVista(s: Sheet, m: Mood) {
  s.fade(0, 0, ROOM_W, FLOOR, ['#0d2b2a', '#1c5a4c']);
  for (let i = 0; i < 3; i += 1)
    for (let x = 0; x < ROOM_W; x += 1) {
      const y = 14 + i * 9 + Math.round(Math.sin(x / 13 + i * 1.8 + m.t * 0.5) * 6);
      s.dust(x, y, 1, 7, ['#4fe0a0', '#35b9c9', '#a7f07a'][i], 0.42);
    }
  s.box(0, FLOOR, ROOM_W, 13, '#16181f').dust(0, FLOOR, ROOM_W, 13, '#262a36', 0.35);
  s.box(0, FLOOR, ROOM_W, 1, '#4fe0a0');
  desk(s, 38, 47, 42, ['#9fe8dc', '#5fb0a6', '#3c7f78']);
  flat(s, 44, 21, 32, 21, m, '#0a0c10', ['#0f4a4f', '#3fbf8a'], '#101820', '#0a0c10');
  s.box(44, 45, 12, 2, '#22262f').pill(72, 45, 4, 2, '#22262f', 1);
  // the PC that asked for more memory than there was, and got warm
  tower(s, 80, 43, ['#4a4f5c', '#20242e', '#0d0f14'], m);
  const heat = m.act ? 1 : 0.55;
  for (let i = 0; i < 6; i += 1) {
    const a = (m.t * 0.9 + i / 6) % 1;
    s.oval(85 + Math.round(Math.sin(a * 5 + i) * 3), 40 - Math.round(a * 26), 1 + Math.round(a * 2), 1 + Math.round(a), a < 0.5 ? '#8b93a3' : '#5d6675');
  }
  for (let i = 0; i < 9; i += 1) {
    const tall = 2 + Math.round((Math.sin(m.t * 13 + i * 2.1) * 0.5 + 0.5) * 7 * heat);
    s.box(81 + i, 43 - tall, 1, tall, '#ff7a2a').box(81 + i, 43 - Math.floor(tall / 2), 1, Math.floor(tall / 2), '#ffd94a');
  }
  chair(s, 22, 36, '#2b303c', '#171a21');
  sitter(s, 22, 36, { h: '#8a8f9c', s: '#f0b58a', t: '#f4f4f4', T: '#c3c8d4', p: '#20242e', b: '#0a0c10', m: '#8a4a3a' }, m, false, 0.9);
  // the bouncer: nothing happens in here without his permission
  const no = m.act === 'permission';
  s.art(2, 30, STANDING, { h: '#17131f', s: '#8a5a3c', e: '#ffffff', m: '#f4f4f4', t: '#17131f', T: '#2f3444', p: '#17131f', b: '#050507' });
  s.box(3, 35, 10, 2, '#050507').box(7, 40, 2, 5, '#d8374a').box(4, 52, 2, 13, '#17131f').box(10, 52, 2, 13, '#17131f').box(3, 65, 4, 2, '#050507').box(10, 65, 4, 2, '#050507');
  if (no) {
    s.box(13, 34 - Math.round(Math.sin(m.t * 10)), 4, 5, '#8a5a3c').box(13, 39, 3, 6, '#17131f');
    s.pill(15, 14, 21, 13, '#ffffff', 2).box(17, 26, 3, 3, '#ffffff').box(19, 18, 3, 3, '#3fae6a').box(24, 18, 9, 1, '#17131f').box(24, 20, 6, 1, '#17131f').box(19, 23, 13, 1, '#17131f');
  }
  basket(s, 60, 54, '#3c7f78', '#9fe8dc', m);
}

function room7(s: Sheet, m: Mood) {
  s.fade(0, 0, ROOM_W, FLOOR, ['#ffe9c9', '#ffd6a0']);
  s.box(0, 48, ROOM_W, 9, '#fff7ea').box(0, 48, ROOM_W, 1, '#e8c795');
  s.box(0, FLOOR, ROOM_W, 13, '#d98e54');
  for (let y = 0; y < 13; y += 4) s.box(0, FLOOR + y, ROOM_W, 1, '#c1773f');
  // big window, clear day
  s.box(5, 5, 34, 32, '#ffffff').fade(7, 7, 30, 28, ['#48b2f2', '#bfeaff']);
  const drift = Math.round((m.t * 1.5) % 44) - 10;
  s.only(7, 7, 30, 28).pill(7 + drift, 13, 12, 4, '#ffffff', 1).pill(10 + drift, 11, 6, 3, '#ffffff', 1).oval(12, 40, 16, 9, '#5cc06a').oval(32, 42, 14, 12, '#3fa455');
  s.at(s.ox, s.oy, ROOM_W, ROOM_H);
  s.box(21, 7, 1, 28, '#ffffff').box(3, 37, 38, 2, '#ffffff');
  frame(s, 84, 8, 14, 18, '#c1773f', ['#ff7a59', '#ffd0a8']);
  s.oval(91, 15, 3, 3, '#ffffff').box(87, 20, 8, 4, '#3f7fd0');
  desk(s, 42, 47, 48, ['#ffffff', '#d5dbe4', '#a9b3c2']);
  flat(s, 50, 19, 34, 23, m, '#23262f', ['#2f7fe0', '#8fd6ff'], '#1b4f9c', '#23262f');
  s.box(47, 45, 14, 2, '#30343f');
  // the cat owns the keyboard
  const flick = Math.round(Math.sin(m.t * 3) * 2);
  s.pill(71, 40, 13, 7, '#f08a3c', 2).pill(81, 37, 8, 7, '#f08a3c', 1).box(81, 35, 2, 2, '#f08a3c').box(87, 35, 2, 2, '#f08a3c');
  s.box(83, 40, 1, blink(m.t, 1.5) ? 0 : 1, '#17131f').box(86, 40, 1, blink(m.t, 1.5) ? 0 : 1, '#17131f').box(84, 41, 2, 1, '#ffd0d8').box(74, 40, 1, 5, '#c9651f').box(77, 40, 1, 5, '#c9651f').line(71, 42, 67 + (flick > 0 ? 0 : 1), 37 + flick, '#f08a3c', 2);
  if (m.act === 'error' || m.act === 'warn') s.box(81, 31, 1, 3, '#17131f').box(85, 30, 1, 3, '#17131f').box(89, 31, 1, 3, '#17131f');
  chair(s, 26, 36, '#3f7fd0', '#2a5c9e');
  sitter(s, 26, 36, { h: '#6b3a1f', s: '#ffd9b3', t: '#3fa455', T: '#2c7d3e', p: '#7a5a4a', b: '#ffffff', m: '#c0605a' }, m, false, 1.6);
  const plugged = m.act === 'usb' ? Math.min(5, Math.floor(m.k * 14)) : 0;
  tower(s, 75, 50, ['#5a6070', '#30343f', '#1b1e26'], m);
  s.box(93 - plugged, 58, 3, 2, '#dfe6f2').box(95 - plugged, 57, 7, 4, '#3f7fd0').box(97 - plugged, 58, 2, 1, '#bfe0ff');
  plant(s, 8, 48, '#ff7a59', '#2c8d5a', '#54c787', m.t);
  basket(s, 54, 54, '#bfe0ff', '#6fa6dc', m);
}

function room10(s: Sheet, m: Mood) {
  s.fade(0, 0, ROOM_W, FLOOR, ['#2b2f3d', '#3d4355']);
  for (let y = 4; y < FLOOR; y += 8) for (let x = (y % 16 < 8 ? 0 : 7); x < ROOM_W; x += 14) s.box(x, y, 12, 1, '#353a4a');
  s.box(0, FLOOR, ROOM_W, 13, '#1b1e28');
  const c = ['#23d5ff', '#8a6bff', '#ff4fa0'][Math.floor(m.t / 2) % 3];
  s.box(0, FLOOR - 1, ROOM_W, 1, c).tint(0, FLOOR - 9, ROOM_W, 8, c, 0.12);
  // window on the night
  s.box(6, 6, 22, 30, '#11131b').fade(7, 7, 20, 28, ['#0b1030', '#3a2a6b']);
  for (const [x, y, w] of [[8, 24, 5], [14, 18, 6], [21, 22, 5]]) s.box(x, y, w, 35 - y, '#0a0c1c').dot(x + 1, y + 3, '#ffd94a').dot(x + 3, y + 6, '#ffd94a').dot(x + 1, y + 8, '#23d5ff');
  // the lamp of the moment
  s.box(88, 0, 1, 10, '#11131b').box(85, 10, 7, 4, '#11131b').box(86, 14, 5, 2, '#ffe9a8').glow(88, 18, 12, '#ffe9a8', 0.28);
  desk(s, 32, 46, 52, ['#e9c79a', '#11131b', '#8a6a44']);
  // wide screen, ninety-nine per cent since Tuesday
  const w = 44;
  s.box(56, 41, 4, 4, '#11131b').box(50, 44, 16, 2, '#11131b').pill(36, 18, w, 24, '#11131b', 1);
  if (m.act) screen(s, 37, 19, w - 2, 21, m, ['#12305c', '#1f6fb8'], '#0d1626');
  else {
    s.box(37, 19, w - 2, 21, '#0f5fae');
    for (let i = 0; i < 6; i += 1) {
      const a = m.t * 2.6 - i * 0.35;
      s.dot(58 + Math.round(Math.cos(a) * 5), 27 + Math.round(Math.sin(a) * 5), '#ffffff');
    }
    s.box(48, 36, 20, 1, '#3f86cc').box(48, 36, 19, 1, '#ffffff');
  }
  s.box(38, 44, 18, 2, '#1b1e28');
  for (let i = 0; i < 9; i += 1) s.box(38 + i * 2, 44, 1, 1, ['#ff4fa0', '#ffd94a', '#23d5ff'][(i + Math.floor(m.t * 5)) % 3]);
  // who was waiting for the update
  chair(s, 14, 36, '#ff4fa0', '#a82a68');
  const bob = m.act === 'start' ? Math.round(m.loud * 2) : 0;
  const bone = '#f4efdf';
  s.pill(18, 35 - bob, 11, 9, bone, 2).box(20, 44 - bob, 7, 2, bone).box(21, 38 - bob, 2, 3, '#1b1e28').box(26, 38 - bob, 2, 3, '#1b1e28').box(24, 41 - bob, 1, 1, '#1b1e28').box(21, 45 - bob, 1, 1, '#1b1e28').box(23, 45 - bob, 1, 1, '#1b1e28').box(25, 45 - bob, 1, 1, '#1b1e28');
  s.box(17, 33 - bob, 13, 2, '#23d5ff').box(16, 36 - bob, 3, 5, '#23d5ff');
  s.box(22, 46, 2, 7, bone).box(18, 47, 10, 1, bone).box(18, 49, 10, 1, bone).box(19, 51, 8, 1, bone).line(27, 47, 32, 50, bone).line(32, 50, 38, 45, bone).box(17, 53, 13, 2, bone).box(28, 54, 2, 12, bone).box(28, 65, 4, 1, bone);
  s.box(75, 39, 5, 7, '#f4f4f4').box(76, 41, 3, 2, '#2c8d5a').box(75, 38, 5, 1, '#8a6a44');
  const plugged = m.act === 'usb' ? Math.min(6, Math.floor(m.k * 14)) : 0;
  tower(s, 70, 49, ['#4a4f5c', '#11131b', '#05060a'], m);
  s.box(72, 63, 7, 1, c);
  s.box(90 - plugged, 58, 3, 2, '#dfe6f2').box(92 - plugged, 57, 8, 4, '#ffd94a').box(95 - plugged, 58, 2, 1, '#fff7d6');
  if (m.act === 'permission') s.pill(80, 22, 20, 12, '#ffffff', 2).box(84, 33, 3, 3, '#ffffff').box(83, 26, 3, 3, '#3fae6a').box(88, 26, 9, 1, '#17131f').box(88, 28, 6, 1, '#17131f');
}

export const ROOMS: Record<EraId, (s: Sheet, m: Mood) => void> = { 95: room95, 98: room98, xp: roomXp, vista: roomVista, 7: room7, 10: room10 };

export const SPOTS: Record<EraId, Spot[]> = {
  95: [
    { sound: 'start', x: 44, y: 16, w: 36, h: 31 },
    { sound: 'error', x: 22, y: 34, w: 20, h: 33 },
    { sound: 'bin', x: 1, y: 46, w: 20, h: 22 },
    { sound: 'notify', x: 85, y: 42, w: 19, h: 26 },
  ],
  98: [
    { sound: 'start', x: 26, y: 16, w: 36, h: 31 },
    { sound: 'error', x: 60, y: 34, w: 18, h: 33 },
    { sound: 'bin', x: 38, y: 48, w: 20, h: 21 },
    { sound: 'notify', x: 79, y: 40, w: 20, h: 27 },
  ],
  xp: [
    { sound: 'start', x: 22, y: 16, w: 36, h: 31 },
    { sound: 'error', x: 6, y: 34, w: 18, h: 33 },
    { sound: 'bin', x: 25, y: 49, w: 18, h: 20 },
    { sound: 'usb', x: 57, y: 50, w: 20, h: 18 },
    { sound: 'notify', x: 80, y: 34, w: 21, h: 33 },
  ],
  vista: [
    { sound: 'start', x: 42, y: 19, w: 36, h: 28 },
    { sound: 'permission', x: 0, y: 28, w: 18, h: 40 },
    { sound: 'error', x: 20, y: 34, w: 21, h: 33 },
    { sound: 'bin', x: 56, y: 49, w: 20, h: 20 },
    { sound: 'battery', x: 79, y: 30, w: 21, h: 38 },
  ],
  7: [
    { sound: 'start', x: 48, y: 17, w: 38, h: 18 },
    { sound: 'warn', x: 66, y: 35, w: 26, h: 13 },
    { sound: 'error', x: 24, y: 34, w: 20, h: 33 },
    { sound: 'bin', x: 51, y: 49, w: 20, h: 20 },
    { sound: 'usb', x: 87, y: 50, w: 17, h: 18 },
  ],
  10: [
    { sound: 'start', x: 34, y: 16, w: 48, h: 28 },
    { sound: 'error', x: 12, y: 31, w: 21, h: 37 },
    { sound: 'usb', x: 82, y: 50, w: 21, h: 18 },
    { sound: 'notify', x: 82, y: 4, w: 16, h: 22 },
  ],
};
