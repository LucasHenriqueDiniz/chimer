import assert from "node:assert/strict";
import { test } from "node:test";
import { compareVersions, pickUpdate, readReleases } from "../src/services/releases/releases.ts";

const release = (tag_name: unknown, more: Record<string, unknown> = {}) => ({
  tag_name,
  html_url: `https://github.com/LucasHenriqueDiniz/chimer/releases/tag/${tag_name}`,
  body: "- First\r\n\r\n* Second\n",
  draft: false,
  prerelease: false,
  ...more,
});
const update = (raw: unknown, running = "0.6.0") => pickUpdate(readReleases(raw), running)?.version ?? null;

test("the same version is not an update", () => {
  assert.equal(update([release("v0.6.0")]), null);
  assert.equal(update([release("0.6.0")]), null);
  assert.equal(update([release("v0.6")]), null);
});

test("a newer version is, and numbers are compared as numbers", () => {
  assert.equal(update([release("v0.6.1")]), "v0.6.1");
  assert.equal(update([release("v0.10.0")], "0.9.9"), "v0.10.0");
  assert.equal(update([release("v1.0.0")]), "v1.0.0");
});

test("an older version is not", () => {
  assert.equal(update([release("v0.5.0")]), null);
  assert.equal(update([release("v0.5.99")]), null);
});

test("the newest wins even when GitHub lists a fix for an old version first", () => {
  assert.equal(update([release("v0.5.1"), release("v0.7.0"), release("v0.6.1")]), "v0.7.0");
});

test("drafts and pre-releases are never offered", () => {
  assert.equal(update([release("v0.7.0", { draft: true })]), null);
  assert.equal(update([release("v0.7.0", { prerelease: true })]), null);
  assert.equal(update([release("v0.7.0-beta.1")]), null);
  assert.equal(update([release("v0.8.0", { draft: true }), release("v0.7.0")]), "v0.7.0");
});

test("a broken answer is no update, and never an error", () => {
  const broken = [null, undefined, "", "<html>", 0, {}, { message: "API rate limit exceeded" }, [], [null, 1, "v9.0.0", {}, []]];
  for (const raw of broken) assert.equal(update(raw), null, JSON.stringify(raw));
  assert.equal(update([release(null), release(7), release(""), release("nightly"), release("v9"), release("v0.7.0; rm")]), null);
  assert.equal(update([{ tag_name: "v0.7.0" }]), null);
});

test("notes are one entry per line, and a release without them still counts", () => {
  assert.deepEqual(readReleases([release("v0.7.0")])[0].notes, ["First", "Second"]);
  assert.deepEqual(readReleases([release("v0.7.0", { body: null, html_url: 1 })])[0], { version: "v0.7.0", url: "", notes: [] });
});

test("versions of different lengths compare", () => {
  assert.equal(compareVersions("1.0", "1.0.0"), 0);
  assert.ok(compareVersions("1.0.0.1", "1.0.0") > 0);
  assert.ok(compareVersions("v0.5.0", "0.5.1") < 0);
});
