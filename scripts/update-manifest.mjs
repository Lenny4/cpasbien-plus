// Writes the update manifest (updates.xml) Chrome polls to find new versions.
//
//   node scripts/update-manifest.mjs <extension-id> <version> <crx-url> <out.xml>
import { writeFileSync } from "node:fs";

const [id, version, crxUrl, out] = process.argv.slice(2);
if (!id || !version || !crxUrl || !out) {
  console.error("usage: node scripts/update-manifest.mjs <extension-id> <version> <crx-url> <out.xml>");
  process.exit(1);
}
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
writeFileSync(
  out,
  `<?xml version='1.0' encoding='UTF-8'?>
<gupdate xmlns='http://www.google.com/update2/response' protocol='2.0'>
  <app appid='${esc(id)}'>
    <updatecheck codebase='${esc(crxUrl)}' version='${esc(version)}' />
  </app>
</gupdate>
`
);
console.log("wrote", out);
