import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("gallery pages, project sources and reference notes stay free of Chinese characters", async () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const han = /\p{Script=Han}/u;
  const hits = [];
  async function scan(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if ([".git", "node_modules", "dist"].includes(entry.name)) continue;
      const path = join(dir, entry.name);
      if (han.test(entry.name)) hits.push(relative(root, path));
      if (entry.isDirectory()) await scan(path);
      else if (
        entry.isFile() &&
        /\.(?:[cm]?[jt]sx?|html|css|md|txt|json|svg|ya?ml)$/i.test(entry.name)
      ) {
        if (han.test(await readFile(path, "utf8")))
          hits.push(relative(root, path));
      }
    }
  }
  await scan(root);
  assert.deepEqual(hits, []);
});
