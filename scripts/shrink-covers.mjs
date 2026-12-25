#!/usr/bin/env node
/**
 * Publishes every cover at the size it is shown.
 *
 * The covers were 1600 pixels wide for a card of 300: the first opening of the
 * app downloaded 11 MB of them, and a library with all of them open held 246 MB
 * of pictures in memory. 800 pixels still fill the details panel on a screen at
 * 200%. The new file has a new name because the app and the site keep what they
 * downloaded, and because versions already installed get it from the catalog.
 *
 *   node scripts/shrink-covers.mjs <staging folder>
 *   node scripts/upload-catalog.mjs <staging folder>
 *
 * Reads the catalog.json in the staging folder if there is one, the published
 * one otherwise. Run it last: build-catalog.mjs writes the large names back.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const BASE = "https://pub-a7bb18fa003c4b529e764f1c308a7146.r2.dev";
const WIDTH = 800;
const NAME = `cover-${WIDTH}.webp`;

const staging = process.argv[2];
if (!staging) throw new Error("usage: shrink-covers.mjs <staging folder>");
mkdirSync(staging, { recursive: true });
const local = join(staging, "catalog.json");
const catalog = existsSync(local)
  ? JSON.parse(readFileSync(local, "utf8"))
  : await (await fetch(`${BASE}/catalog.json`, { cache: "no-store" })).json();

let before = 0;
let after = 0;
for (const pack of catalog.packs) {
  const { imageUrl } = pack.cover;
  if (!imageUrl || imageUrl === NAME) continue;
  const folder = join(staging, "packs", pack.id);
  const staged = join(folder, imageUrl);
  let source;
  if (existsSync(staged)) {
    source = readFileSync(staged);
  } else {
    const response = await fetch(`${BASE}/packs/${pack.id}/${encodeURIComponent(imageUrl)}`);
    if (!response.ok) throw new Error(`${pack.id}/${imageUrl}: HTTP ${response.status}`);
    source = Buffer.from(await response.arrayBuffer());
  }
  const small = await sharp(source).resize({ width: WIDTH, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, NAME), small);
  pack.cover.imageUrl = NAME;
  before += source.length;
  after += small.length;
}
writeFileSync(local, JSON.stringify(catalog, null, 2));
console.log(`${catalog.packs.length} packs, covers from ${Math.round(before / 1024)} KB to ${Math.round(after / 1024)} KB`);
