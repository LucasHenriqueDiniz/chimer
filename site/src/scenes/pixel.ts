/**
 * A tiny software canvas for pixel art: one 32-bit number per pixel, drawn with
 * plain loops. A whole scene of these is about 110 thousand pixels, so copying
 * the still part and drawing the moving bits on top takes well under a
 * millisecond, and the same code draws in Node, where the art is checked.
 */
export type Color = number;

const seen = new Map<string, Color>();
/** "#rrggbb" to the little-endian number ImageData wants. */
export function hex(value: string): Color {
  let color = seen.get(value);
  if (color === undefined) {
    const n = parseInt(value.slice(1), 16);
    color = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    seen.set(value, color);
  }
  return color;
}

/** Ordered dithering: how many of 16 levels a pixel needs to be painted. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const level = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

function blend(under: Color, over: Color, amount: number): Color {
  const keep = 1 - amount;
  const b = ((under >> 16) & 255) * keep + ((over >> 16) & 255) * amount;
  const g = ((under >> 8) & 255) * keep + ((over >> 8) & 255) * amount;
  const r = (under & 255) * keep + (over & 255) * amount;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export type Palette = Record<string, string>;

export class Sheet {
  readonly w: number;
  readonly h: number;
  readonly px: Uint32Array;
  /** Everything is drawn from here, so a room can be written from its own corner. */
  ox = 0;
  oy = 0;
  private x0 = 0;
  private y0 = 0;
  private x1: number;
  private y1: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Uint32Array(w * h);
    this.x1 = w;
    this.y1 = h;
  }

  /** Moves the corner and keeps the drawing inside w × h; without arguments, the whole sheet. */
  at(x = 0, y = 0, w = this.w, h = this.h): this {
    this.ox = x;
    this.oy = y;
    this.x0 = Math.max(0, x);
    this.y0 = Math.max(0, y);
    this.x1 = Math.min(this.w, x + w);
    this.y1 = Math.min(this.h, y + h);
    return this;
  }

  /** The same corner, drawing only inside this part of it. */
  only(x: number, y: number, w: number, h: number): this {
    this.x0 = Math.max(0, this.ox + x);
    this.y0 = Math.max(0, this.oy + y);
    this.x1 = Math.min(this.w, this.ox + x + w);
    this.y1 = Math.min(this.h, this.oy + y + h);
    return this;
  }

  dot(x: number, y: number, c: string): this {
    const X = Math.round(x + this.ox);
    const Y = Math.round(y + this.oy);
    if (X >= this.x0 && X < this.x1 && Y >= this.y0 && Y < this.y1) this.px[Y * this.w + X] = hex(c);
    return this;
  }

  box(x: number, y: number, w: number, h: number, c: string): this {
    const color = hex(c);
    const left = Math.max(this.x0, Math.round(x + this.ox));
    const right = Math.min(this.x1, Math.round(x + this.ox) + Math.round(w));
    const top = Math.max(this.y0, Math.round(y + this.oy));
    const bottom = Math.min(this.y1, Math.round(y + this.oy) + Math.round(h));
    if (right > left) for (let Y = top; Y < bottom; Y += 1) this.px.fill(color, Y * this.w + left, Y * this.w + right);
    return this;
  }

  /** A box with its corners eaten, `k` pixels deep. */
  pill(x: number, y: number, w: number, h: number, c: string, k = 1): this {
    for (let j = 0; j < h; j += 1) {
      const cut = Math.max(0, k - Math.min(j, h - 1 - j));
      this.box(x + cut, y + j, w - 2 * cut, 1, c);
    }
    return this;
  }

  oval(cx: number, cy: number, rx: number, ry: number, c: string): this {
    for (let j = -ry; j <= ry; j += 1) {
      const half = Math.floor((rx + 0.4) * Math.sqrt(Math.max(0, 1 - (j * j) / (ry + 0.4) ** 2)));
      this.box(cx - half, cy + j, half * 2 + 1, 1, c);
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: string, thick = 1): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i += 1) {
      this.box(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), thick, thick, c);
    }
    return this;
  }

  /** Several colours from top to bottom, dithered where they meet. */
  fade(x: number, y: number, w: number, h: number, colors: string[]): this {
    const last = colors.length - 1;
    for (let j = 0; j < h; j += 1) {
      const at = (j / Math.max(1, h - 1)) * last;
      const k = Math.min(last - 1, Math.floor(at));
      for (let i = 0; i < w; i += 1) {
        this.dot(x + i, y + j, (at - k) * 16 > level(x + i, y + j) + 0.5 ? colors[k + 1] : colors[k]);
      }
    }
    return this;
  }

  /** Paints a dithered share of the area, from 0 to 1. */
  dust(x: number, y: number, w: number, h: number, c: string, share = 0.5): this {
    for (let j = 0; j < h; j += 1)
      for (let i = 0; i < w; i += 1) if (share * 16 > level(x + i, y + j)) this.dot(x + i, y + j, c);
    return this;
  }

  /** A disc of light that thins out towards its edge. */
  glow(cx: number, cy: number, r: number, c: string, strength = 0.8): this {
    for (let j = -r; j <= r; j += 1)
      for (let i = -r; i <= r; i += 1) {
        const far = Math.hypot(i, j) / r;
        if (far < 1 && (1 - far) * strength * 16 > level(cx + i, cy + j)) this.dot(cx + i, cy + j, c);
      }
    return this;
  }

  /** Mixes a colour over what is there. */
  tint(x: number, y: number, w: number, h: number, c: string, amount: number): this {
    const color = hex(c);
    for (let j = 0; j < h; j += 1)
      for (let i = 0; i < w; i += 1) {
        const X = Math.round(x + i + this.ox);
        const Y = Math.round(y + j + this.oy);
        if (X < this.x0 || X >= this.x1 || Y < this.y0 || Y >= this.y1) continue;
        const k = Y * this.w + X;
        this.px[k] = blend(this.px[k], color, amount);
      }
    return this;
  }

  /** Art written as text: each letter is a colour, anything else is empty. */
  art(x: number, y: number, rows: string[], palette: Palette, flip = false): this {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i += 1) {
        const c = palette[row[i]];
        if (c) this.dot(x + (flip ? row.length - 1 - i : i), y + j, c);
      }
    });
    return this;
  }

  /** Lays another sheet on this one; what was never painted stays see-through. */
  lay(other: Sheet, x: number, y: number): this {
    for (let j = 0; j < other.h; j += 1) {
      const Y = y + this.oy + j;
      if (Y < this.y0 || Y >= this.y1) continue;
      for (let i = 0; i < other.w; i += 1) {
        const X = x + this.ox + i;
        const c = other.px[j * other.w + i];
        if (c && X >= this.x0 && X < this.x1) this.px[Y * this.w + X] = c;
      }
    }
    return this;
  }
}
