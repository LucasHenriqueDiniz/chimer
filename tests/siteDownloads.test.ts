import assert from "node:assert/strict";
import { test } from "node:test";
import { countDownloads } from "../site/src/downloads.ts";

const asset = (name: string, download_count: number) => ({ name, download_count });

test("the site's count adds the installers of every published release", () => {
  assert.equal(
    countDownloads([
      { draft: false, assets: [asset("Chimer-setup.exe", 3), asset("Chimer_1.0.0_x64-setup.exe", 4), asset("Chimer_1.0.0_x64_en-US.msi", 5), asset("latest.json", 900)] },
      { draft: false, assets: [asset("Chimer-setup.exe", 2)] },
      { draft: true, assets: [asset("Chimer-setup.exe", 100)] },
    ]),
    14,
  );
});

test("the site counts nothing when there is no release", () => {
  assert.equal(countDownloads([]), 0);
});
