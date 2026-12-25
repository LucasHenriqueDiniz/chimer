import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const read = (lang: string): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`../src/i18n/locales/${lang}.json`, import.meta.url), "utf8"));
const en = read("en");
const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

for (const lang of ["pt", "es", "de", "fr"]) {
  test(`${lang} says everything English does`, () => {
    const other = read(lang);
    assert.deepEqual(Object.keys(other), Object.keys(en));
    for (const [key, text] of Object.entries(en)) {
      assert.ok(other[key].trim(), `${key} is empty`);
      assert.equal(holes(other[key]), holes(text), `${key} has other variables`);
    }
  });
}

test("no text is left behind that nothing shows", () => {
  const src = fileURLToPath(new URL("../src/", import.meta.url));
  const code = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => readFileSync(join(src, file), "utf8"))
    .join("\n");
  // Put together in the code, or named by the catalog.
  const built = /^(credit|packDesc|soundEvent|sticker|shelf|nav)\.|^square\.unheard\./;
  const unused = Object.keys(en).filter((key) => !built.test(key) && !code.includes(`"${key}"`));
  assert.deepEqual(unused, []);
});
