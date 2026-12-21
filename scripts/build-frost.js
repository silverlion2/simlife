"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const files = [
  "index.html",
  "css/frost.css",
  "vendor/three-180.min.js",
  "vendor/three.LICENSE.txt",
  ...[
    "art",
    "view",
    "model",
    "party",
    "play",
    "town",
    "land",
    "sanctuary",
    "warrior",
    "citizens",
    "effects",
    "navigation",
  ].map((n) => "js/frost/" + n + ".js"),
  ...["path", "knights", "icons", "masonry", "biomes", "sprigs", "mine", "stars", "company", "compass"].map(
    (n) => "assets/frost/" + n + ".png",
  ),
];
function build() {
  const dest = path.join(root, "dist/frost");
  for (const file of files) {
    const out = path.join(dest, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.copyFileSync(path.join(root, file), out);
  }
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  let html = read("index.html")
    .replace(
      /<link rel="stylesheet" href="([^"]+)"\s*\/?\s*>/g,
      (_, name) => "<style>" + read(name) + "</style>",
    )
    .replace(
      /<script src="([^"]+)"><\/script>/g,
      (_, name) => "<script>" + read(name).replace(/<\/script/gi, "<\\/script") + "</script>",
    );
  for (const image of files.filter((name) => name.endsWith(".png"))) {
    const data = "data:image/png;base64," + fs.readFileSync(path.join(root, image)).toString("base64");
    html = html.replaceAll("../" + image, data).replaceAll(image, data);
  }
  html = html.replace("</body>", () => "<!-- " + read("vendor/three.LICENSE.txt") + " -->\n</body>");
  if (/<script src=|<link rel="stylesheet"|assets\/frost\//.test(html)) throw Error("Unbundled game asset");
  fs.writeFileSync(path.join(root, "dist/FrostHarbor.html"), html);

  // Only the separate, portable showcase carries a starting profile.
  const profile = JSON.stringify(require("../tests/frost/campaign")()).replaceAll("<", "\\u003c");
  const showcase = html
    .replace("<title>烬誓 · 霜港", "<title>烬誓 · 霜港繁荣体验")
    .replace(
      "<body>",
      () => '<body>\n    <script type="application/json" id="showcaseProfile">' + profile + "</script>",
    );
  if (!showcase.includes('id="showcaseProfile"')) throw Error("Showcase profile missing");
  fs.writeFileSync(path.join(root, "dist/FrostHarbor-Showcase.html"), showcase);
  console.log("Built dist/frost, dist/FrostHarbor.html and dist/FrostHarbor-Showcase.html");
}
if (require.main === module) build();
module.exports = files;
