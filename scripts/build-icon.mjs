/**
 * The mark: a note whose head is a lit window. Draws it at every size Windows,
 * the browsers and the installers ask for, and writes all the files that carry it.
 *
 *   node scripts/build-icon.mjs
 *
 * It is drawn again for each size instead of being shrunk: the window has four
 * panes with bars between them, and a bar that lands on half a pixel turns the
 * whole head into a smudge. So for each size the table says how many whole
 * pixels every part takes, and the three smallest have a flag made of pixels too.
 */
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VIOLET = "#6a35e0", EDGE = "#3a1590", CREAM = "#fff3dc", INK = "#221436", LIT = "#ffc94d";
/** Next to cream, the yellow of a lit window disappears when a pane is three pixels wide. */
const LIT_SMALL = "#e39a12";

/**
 * inset: air around the tile · edge: the thickness below it · r: its corner
 * x, y: where the note's head starts · f: its frame · w, h: a pane · g: the bar
 * stem: how wide · top: where the stem starts
 */
const SIZES = {
  16: { inset: 0, edge: 0, r: 3.5, x: 3, y: 7, f: 1, w: 2, h: 2, g: 1, stem: 2, top: 1, flag: [[10, 3, 1, 3], [11, 4, 1, 3], [12, 5, 1, 4]] },
  20: { inset: 0, edge: 1, r: 4.5, x: 3, y: 9, f: 1, w: 3, h: 2, g: 1, stem: 2, top: 2, flag: [[12, 4, 1, 3], [13, 5, 1, 3], [14, 6, 1, 3], [15, 7, 1, 4]] },
  24: { inset: 0, edge: 2, r: 5.5, x: 4, y: 10, f: 1, w: 4, h: 3, g: 1, stem: 3, top: 2, flag: [[15, 4, 1, 6], [16, 5, 1, 6], [17, 6, 1, 6], [18, 7, 1, 8], [19, 8, 1, 5]] },
  30: { inset: 0, edge: 2, r: 7, x: 4, y: 14, f: 2, w: 5, h: 3, g: 1, stem: 3, top: 3 },
  32: { inset: 0, edge: 3, r: 7.5, x: 4, y: 14, f: 2, w: 5, h: 3, g: 2, stem: 4, top: 3 },
  36: { inset: 0, edge: 3, r: 8.5, x: 5, y: 16, f: 2, w: 6, h: 4, g: 2, stem: 4, top: 3 },
  40: { inset: 0, edge: 3, r: 9.5, x: 5, y: 18, f: 3, w: 6, h: 4, g: 2, stem: 5, top: 4 },
  48: { inset: 1, edge: 4, r: 11, x: 7, y: 21, f: 3, w: 8, h: 5, g: 2, stem: 5, top: 4 },
  60: { inset: 1, edge: 5, r: 14, x: 9, y: 27, f: 4, w: 9, h: 5, g: 3, stem: 6, top: 6 },
  64: { inset: 2, edge: 5, r: 15, x: 9, y: 30, f: 4, w: 10, h: 6, g: 3, stem: 7, top: 6 },
  72: { inset: 2, edge: 6, r: 17, x: 10, y: 33, f: 5, w: 11, h: 7, g: 3, stem: 8, top: 7 },
  80: { inset: 2, edge: 6, r: 19, x: 11, y: 37, f: 5, w: 13, h: 8, g: 3, stem: 9, top: 7 },
  96: { inset: 3, edge: 8, r: 22.5, x: 14, y: 45, f: 6, w: 15, h: 9, g: 4, stem: 10, top: 9 },
};

const rect = (x, y, w, h, r = 0, fill = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ""}${fill ? ` fill="${fill}"` : ""}/>`;
const round = (v) => Math.round(v * 100) / 100;

/** Where things are, for one size: the head's corner, the stem's sides, how far it all scales. */
function parts(n) {
  const s = SIZES[n], k = n / 64, headW = 2 * (s.f + s.w) + s.g, headH = 2 * (s.f + s.h) + s.g;
  const right = s.x + headW, left = right - s.stem;
  return { ...s, k, headW, headH, right, left };
}

/** The silhouette of the note, without the panes. */
function note(n) {
  const p = parts(n), { k, right, left, top } = p;
  if (p.flag) {
    // The head loses its corner pixels: at this size that is what round means.
    const { x, y, headW: w, headH: h } = p;
    return `<path d="M${x + 1} ${y}H${right}V${y + h - 1}h-1v1H${x + 1}v-1H${x}V${y + 1}h1z"/>` + rect(left, top, p.stem, y - top + 1) + p.flag.map((f) => rect(...f)).join("");
  }
  const c = (dx, dy) => `${round(dx * k)} ${round(dy * k)}`, half = p.stem / 2, r = round(6.5 * k), low = p.y + p.headH;
  const flag = `c${c(0.5, 6)} ${c(3.5, 8)} ${c(7.5, 11.5)}c${c(6, 5.3)} ${c(7, 11.5)} ${c(4, 18.5)}c${c(-0.7, 1.6)} ${c(-2.7, 1.2)} ${c(-2.7, -0.6)}c${c(0, -6.4)} ${c(-3.8, -9.3)} ${c(-8.8, -11)}`;
  return `<path d="M${left} ${round(top + half)}a${half} ${half} 0 0 1 ${p.stem} 0V${round(top + 3.5 * k)}${flag}V${low - r}a${r} ${r} 0 0 1-${r} ${r}H${p.x + r}a${r} ${r} 0 0 1-${r}-${r}V${p.y + r}a${r} ${r} 0 0 1 ${r}-${r}H${left}z"/>`;
}

/** The four panes; in the big drawing the outer corner of each one follows the frame. */
function panes(n) {
  const { x, y, f, w, h, g, k } = parts(n), r = n < 40 ? 0 : round(3 * k);
  return [0, 1, 2, 3].map((i) => {
    const px = x + f + (i % 2) * (w + g), py = y + f + (i > 1) * (h + g);
    if (!r) return `M${px} ${py}h${w}v${h}h-${w}z`;
    const corner = (on, a, b) => (on ? `a${r} ${r} 0 0 1 ${a} ${b}` : "");
    const [tl, tr, bl, br] = [i === 0, i === 1, i === 2, i === 3].map((on) => (on ? r : 0));
    return `M${px + tl} ${py}h${w - tl - tr}${corner(tr, r, r)}v${h - tr - br}${corner(br, -r, r)}h-${w - br - bl}${corner(bl, -r, -r)}v-${h - bl - tl}${corner(tl, r, -r)}z`;
  }).join("");
}

const svg = (n, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}">${body}</svg>\n`;

/** The mark in colour. A phone cuts the corners by itself, so for it the tile goes to the edge. */
function mark(n, { bleed = false } = {}) {
  const { inset, edge, r } = SIZES[n], w = n - inset * 2, face = n - inset - Math.max(inset - 1, 0) - edge, top = Math.max(inset - 1, 0);
  const tile = bleed ? rect(0, 0, n, n, 0, VIOLET) : (edge ? rect(inset, top + edge, w, face, r, EDGE) : "") + rect(inset, top, w, face, r, VIOLET);
  return svg(n, `${tile}<g fill="${CREAM}">${note(n)}</g><path d="${panes(n)}" fill="${n < 40 ? LIT_SMALL : LIT}"/>`);
}

/** One colour, no tile: the panes are holes, so it works on any flat background. */
function mono(color) {
  const n = 64, holes = panes(n);
  return svg(n, `<mask id="panes"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${holes}"/></mask><g fill="${color}" mask="url(#panes)">${note(n)}</g>`);
}

/** Past the table the 64 drawing is enlarged: twice or four times over, its parts still land on whole pixels. */
const drawnAt = (n) => (SIZES[n] ? n : 64);
const pixels = (n, options) => sharp(Buffer.from(mark(drawnAt(n), options)), { density: (72 * n) / drawnAt(n) }).resize(n, n).ensureAlpha();
const png = (n, options) => pixels(n, options).png({ compressionLevel: 9 }).toBuffer();

/** An uncompressed entry: what every program that reads icons understands. */
async function bitmap(n) {
  const rgba = await pixels(n).raw().toBuffer(), head = Buffer.alloc(40), rows = Buffer.alloc(n * n * 4);
  head.writeUInt32LE(40, 0); head.writeInt32LE(n, 4); head.writeInt32LE(n * 2, 8); head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const from = (y * n + x) * 4, to = ((n - 1 - y) * n + x) * 4;
    rows.set([rgba[from + 2], rgba[from + 1], rgba[from], rgba[from + 3]], to);
  }
  // The mask nobody reads when there is transparency, but that has to be there.
  return Buffer.concat([head, rows, Buffer.alloc(Math.ceil(n / 32) * 4 * n)]);
}

/** The first size is the one Tauri gives the window before the program sets the right ones. */
async function ico(sizes) {
  const images = await Promise.all(sizes.map((n) => (n <= 48 ? bitmap(n) : png(n))));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let at = head.length;
  sizes.forEach((n, i) => {
    const e = 6 + 16 * i; head[e] = head[e + 1] = n % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(images[i].length, e + 8); head.writeUInt32LE(at, e + 12); at += images[i].length;
  });
  return Buffer.concat([head, ...images]);
}

/** Windows' installers only take this format, without transparency. */
async function bmp(width, height, body, background) {
  const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${rect(0, 0, width, height, 0, background)}${body}</svg>`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const line = Math.ceil((width * 3) / 4) * 4, out = Buffer.alloc(54 + line * height);
  out.write("BM"); out.writeUInt32LE(out.length, 2); out.writeUInt32LE(54, 10); out.writeUInt32LE(40, 14); out.writeInt32LE(width, 18); out.writeInt32LE(height, 22); out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const f = (y * width + x) * 3; out.set([data[f + 2], data[f + 1], data[f]], 54 + (height - 1 - y) * line + x * 3); }
  return out;
}
/** The mark somewhere inside a bigger picture. */
const placed = (x, y, size, from = drawnAt(size)) => mark(from).replace("<svg ", `<svg x="${x}" y="${y}" `).replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`).trim();

const write = async (path, data) => { await mkdir(dirname(join(ROOT, path)), { recursive: true }); await writeFile(join(ROOT, path), data); };

// The drawings themselves.
await write("brand/chimer.svg", mark(64));
for (const n of [16, 20, 24, 32]) await write(`brand/chimer-${n}.svg`, mark(n));
await write("brand/chimer-one-color-on-light.svg", mono(INK));
await write("brand/chimer-one-color-on-dark.svg", mono(CREAM));
await write("brand/chimer-512.png", await png(512));

// The program, its shortcuts and its installers.
await write("src-tauri/icons/icon.ico", await ico([32, 16, 20, 24, 30, 36, 40, 48, 60, 64, 72, 80, 96, 128, 256]));
for (const [name, n] of [["32x32", 32], ["128x128", 128], ["128x128@2x", 256], ["icon", 512]]) await write(`src-tauri/icons/${name}.png`, await png(n));
await write("src-tauri/installer/side.bmp", await bmp(164, 314, placed(18, 84, 128), LIT));
await write("src-tauri/installer/msi-banner.bmp", await bmp(493, 58, placed(436, 5, 48), "#ffffff"));
await write("src-tauri/installer/msi-side.bmp", await bmp(493, 312, rect(0, 0, 164, 312, 0, LIT) + placed(18, 84, 128), "#ffffff"));
await write("src/assets/mark.svg", mark(24));
await write("public/favicon.png", await png(32));

// The site.
await write("site/public/favicon.ico", await ico([16, 20, 24, 32, 48, 64]));
await write("site/public/apple-touch-icon.png", await png(180, { bleed: true }));
await write("site/public/img/chimer-icon.png", await png(256));
await write("site/public/img/chimer-mark.svg", mark(32));
