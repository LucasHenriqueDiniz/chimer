import assert from "node:assert/strict";
import { test } from "node:test";
import { isPlaying, originTag } from "../src/lib/schemeMatch.ts";

const PACKS = "C:\\Users\\a\\AppData\\Roaming\\com.sounddeck.app\\packs";
const live = (sounds: Record<string, string>) =>
  Object.entries(sounds).map(([event, current_sound]) => ({ app: ".Default", event, label: null, current_sound }));
const id = (event: string) => ({ app: ".Default", event });
const pack = [
  { eventId: id("SystemHand"), state: "pack" as const, fileName: "Chord.wav" },
  { eventId: id("Open"), state: "default" as const },
  { eventId: id("Close"), state: "disabled" as const },
];
const playing = { SystemHand: `${PACKS}\\win98\\Chord.wav`, Open: "", Close: "" };

test("the pack that is there", () => {
  assert.equal(isPlaying("win98", pack, live(playing)), true);
  assert.equal(isPlaying("win98", pack, live({ ...playing, SystemHand: playing.SystemHand.toUpperCase() })), true);
});

test("the same file of another pack is not", () => {
  assert.equal(isPlaying("win95", pack, live(playing)), false);
});

test("a sound picked in Windows, or silenced there, is a change", () => {
  assert.equal(isPlaying("win98", pack, live({ ...playing, SystemHand: "C:\\Windows\\Media\\chord.wav" })), false);
  assert.equal(isPlaying("win98", pack, live({ ...playing, SystemHand: "" })), false);
  assert.equal(isPlaying("win98", pack, live({ ...playing, Close: "C:\\Windows\\Media\\ding.wav" })), false);
});

test("a square left to Windows only can't hold a sound of ours", () => {
  assert.equal(isPlaying("win98", pack, live({ ...playing, Open: "C:\\Windows\\Media\\ding.wav" })), true);
  assert.equal(isPlaying("win98", pack, live({ ...playing, Open: `${PACKS}\\win98\\Start.wav` })), false);
});

test("a file corrected in the catalog has another name", () => {
  const corrected = [{ ...pack[0], fileName: "Windows 98 Chord.wav" }, ...pack.slice(1)];
  assert.equal(isPlaying("win98", corrected, live(playing)), false);
});

test("a borrowed sound and a file of the person's own", () => {
  const mixed = [
    { eventId: id("SystemHand"), state: "pack" as const, fileName: "Chord.wav", sourcePackId: "vista" },
    { eventId: id("Open"), state: "pack" as const, fileName: "meow.wav", filePath: "D:\\meow.wav" },
  ];
  const there = { SystemHand: `${PACKS}\\vista\\Chord.wav`, Open: `${PACKS}\\custom\\${originTag("D:\\meow.wav")}-ab12\\meow.wav` };
  assert.equal(isPlaying("custom-mix", mixed, live(there)), true);
  assert.equal(isPlaying("custom-mix", mixed, live({ ...there, Open: "D:\\meow.wav" })), false);
  assert.equal(isPlaying("custom-mix", [mixed[0], { ...mixed[1], filePath: "E:\\meow.wav" }], live(there)), false);
  // The same names as `tag` in sound_file.rs.
  assert.equal(originTag("A"), "af63dc4c8601ec8c");
});

test("an event this Windows doesn't have", () => {
  assert.equal(isPlaying("win98", [...pack, { eventId: id("Gone"), state: "pack" as const, fileName: "x.wav" }], live(playing)), true);
});
