import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { nextVersion } from "../scripts/version.mjs";

test("gallery package and lockfile share a valid a.b.c version", async () => {
  const pkg = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  const lock = JSON.parse(
    await readFile(new URL("../package-lock.json", import.meta.url), "utf8"),
  );
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
});

test("internal versioning follows patch/minor rules and guards major bumps for owner approval", () => {
  assert.equal(nextVersion("0.0.1", "patch"), "0.0.2");
  assert.equal(nextVersion("0.0.9", "minor"), "0.1.0");
  assert.equal(nextVersion("0.2.4", "minor"), "0.3.0");
  assert.throws(
    () => nextVersion("0.2.4", "major"),
    /owner-defined only/i,
    "major bump requires explicit owner approval",
  );
  assert.equal(nextVersion("0.2.4", "major", { ownerApproved: true }), "1.0.0");
  assert.throws(() => nextVersion("0.0.1", "invalid"), /unknown bump kind/i);
  assert.throws(() => nextVersion("v0.0.1", "patch"), /invalid version/i);
});
