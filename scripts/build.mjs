// Builds dist/cpasbien-plus-<browser>-<version>.zip for Chrome and Firefox.
// No dependency: uses the `zip` command line tool.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "extension");
const dist = join(root, "dist");
const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const repo = pkg.repository.url.replace(/\.git$/, "").replace("https://github.com/", "");
// Chrome checks this file for new versions (see scripts/update-manifest.mjs and the release workflow).
export const UPDATE_URL = `https://github.com/${repo}/releases/latest/download/updates.xml`;

if (manifest.version !== pkg.version) {
  console.error(`Version mismatch: manifest.json ${manifest.version} vs package.json ${pkg.version}`);
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const targets = {
  chrome: (m) => {
    delete m.browser_specific_settings; // Chrome warns about unknown keys
    if (m.background) delete m.background.scripts; // Chrome uses the service worker
    m.update_url = UPDATE_URL; // automatic updates from the GitHub releases
    return m;
  },
  firefox: (m) => {
    if (m.background) delete m.background.service_worker; // Firefox uses background scripts
    return m;
  },
};

for (const [name, transform] of Object.entries(targets)) {
  const dir = join(dist, name);
  cpSync(src, dir, { recursive: true });
  const m = transform(structuredClone(manifest));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(m, null, 2) + "\n");
  const zip = join(dist, `cpasbien-plus-${name}-${manifest.version}.zip`);
  execFileSync("zip", ["-qr", "-X", zip, "."], { cwd: dir });
  console.log("built", zip);
}
