// Publishes a new version: bumps manifest.json + package.json, commits, tags and pushes.
// The GitHub Actions workflow then builds, signs and publishes the release, and
// Chrome installs it automatically (see README, "Installation avec mises à jour automatiques").
//
//   npm run release -- 1.5.0
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version || "")) {
  console.error("usage: npm run release -- <x.y.z>");
  process.exit(1);
}
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (git("status", "--porcelain")) {
  console.error("The working tree has uncommitted changes: commit them first.");
  process.exit(1);
}
if (git("tag", "--list", `v${version}`)) {
  console.error(`Tag v${version} already exists.`);
  process.exit(1);
}
for (const file of ["extension/manifest.json", "package.json"]) {
  const json = JSON.parse(readFileSync(file, "utf8"));
  json.version = version;
  writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
}
execFileSync("npm", ["test"], { stdio: "inherit" });
git("add", "extension/manifest.json", "package.json");
git("commit", "-m", `Release v${version}`);
git("tag", "-a", `v${version}`, "-m", `v${version}`);
execFileSync("git", ["push", "--follow-tags"], { stdio: "inherit" });
console.log(`\nv${version} pushed: the release will be on GitHub in a minute or two.`);
