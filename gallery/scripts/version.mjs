import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SEMVER_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

/**
 * Compute the next internal version under the a.b.c policy:
 * - patch (c + 1): small fixes, visual tweaks, refactors, and documentation.
 * - minor (b + 1): adding a new model or scene (resets c to 0).
 * - major (a + 1): owner-defined milestone only (requires explicit approval).
 */
export function nextVersion(current, kind, { ownerApproved = false } = {}) {
  const match = SEMVER_PATTERN.exec(current);
  if (!match) {
    throw new Error(`Invalid version "${current}". Expected a.b.c format.`);
  }
  const [major, minor, patch] = match.slice(1).map(Number);
  if (kind === "patch") return `${major}.${minor}.${patch + 1}`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  if (kind === "major") {
    if (!ownerApproved) {
      throw new Error(
        "Major version bumps (a + 1) are owner-defined only. Pass --owner-approved to proceed.",
      );
    }
    return `${major + 1}.0.0`;
  }
  throw new Error(
    `Unknown bump kind "${kind}". Expected "patch", "minor", or "major".`,
  );
}

async function run() {
  const args = process.argv.slice(2);
  const kind = args.find((arg) => !arg.startsWith("--"));
  const ownerApproved = args.includes("--owner-approved");
  const dryRun = args.includes("--dry-run");

  if (!kind) {
    console.error(
      "Usage: node scripts/version.mjs <patch|minor|major> [--owner-approved] [--dry-run]",
    );
    process.exitCode = 1;
    return;
  }

  const galleryDir = fileURLToPath(new URL("..", import.meta.url));
  const pkgPath = resolve(galleryDir, "package.json");
  const lockPath = resolve(galleryDir, "package-lock.json");

  const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
  const updated = nextVersion(pkg.version, kind, { ownerApproved });
  const tag = `v${updated}`;

  if (dryRun) {
    console.log(`${pkg.version} -> ${updated} (tag ${tag}, dry run)`);
    return;
  }

  pkg.version = updated;
  await writeFile(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");

  const lock = JSON.parse(await readFile(lockPath, "utf8"));
  lock.version = updated;
  if (lock.packages?.[""]) lock.packages[""].version = updated;
  await writeFile(lockPath, JSON.stringify(lock, null, 2) + "\n", "utf8");

  console.log(`Updated version to ${updated}. Next steps to publish ${tag}:`);
  console.log(
    `  git add gallery/package.json gallery/package-lock.json && git commit -m "Release ${tag}"`,
  );
  console.log(`  git tag -a ${tag} -m "${tag}"`);
  console.log(`  git push origin main ${tag}`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
