"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const files = [
  "index.html",
  "css/frost.css",
  "css/chronicle.css",
  "css/armory.css",
  "css/loom.css",
  "css/lattice.css",
  "css/soulbook.css",
  "css/guild.css",
  "css/camp.css",
  "css/reliquary.css",
  "css/school.css",
  "css/desktop.css",
  "css/bastion.css",
  "css/quayside.css",
  "css/charter.css",
  "css/lantern.css",
  "css/rubbings.css",
  "vendor/three-180.min.js",
  "vendor/three.LICENSE.txt",
  ...[
    "art",
    "contours",
    "harbor-pass",
    "motion",
    "bindsteel",
    "drape",
    "footing",
    "smith",
    "bestiary",
    "armaments",
    "panoply",
    "attire",
    "trinket",
    "insignia",
    "archer",
    "polearms",
    "invocation",
    "brocade",
    "emblems",
    "plates",
    "view",
    "sentries",
    "model",
    "conditions",
    "voyage",
    "trail",
    "impact",
    "arsenal",
    "lattice",
    "bastion",
    "neighbors",
    "borough",
    "convoy",
    "wreck",
    "watch",
    "civic",
    "company",
    "relics",
    "talismans",
    "ballistics",
    "temper",
    "channel",
    "techniques",
    "engram",
    "catacomb",
    "hollows",
    "delve",
    "heritage",
    "quarry",
    "melee",
    "partners",
    "chase",
    "fencing",
    "kits",
    "wild",
    "physics",
    "threat",
    "fabric",
    "footwork",
    "foley",
    "debris",
    "heraldry",
    "vault",
    "party",
    "reports",
    "tide",
    "district",
    "folk",
    "brigade",
    "guild",
    "camp",
    "reliquary",
    "bounties",
    "school",
    "desktop",
    "loot",
    "locker",
    "astrolabe",
    "armory",
    "loom",
    "soulbook",
    "music",
    "sigils",
    "play",
    "town",
    "workshop",
    "parcels",
    "traffic",
    "patrol",
    "land",
    "sanctuary",
    "warrior",
    "deepfolk",
    "dredger",
    "lamplighter",
    "striders",
    "grub",
    "treasurer",
    "founder",
    "seraph",
    "creatures",
    "carapace",
    "brine",
    "leviathan",
    "raiders",
    "dragon",
    "warden",
    "observatory",
    "crossing",
    "canals",
    "depthpass",
    "precinct",
    "buttress",
    "tribute",
    "flagship",
    "coast",
    "rampart",
    "adrift",
    "batteries",
    "fjord",
    "pursuit",
    "still",
    "footways",
    "promenade",
    "townsfolk",
    "citizens",
    "procession",
    "survey",
    "quaywalk",
    "quayside",
    "south",
    "effects",
    "phosphor",
    "discharge",
    "surface",
    "wear",
    "rime",
    "cinders",
    "caldera",
    "thunder",
    "conduit",
    "loose",
    "treads",
    "astral",
    "contact",
    "hostile",
    "blades",
    "volley",
    "starlight",
    "soulfx",
    "amuletfx",
    "barrage",
    "soundings",
    "hunt",
    "companions",
    "tide-effects",
    "navigation",
    "chronicle",
    "codex",
    "defense",
    "charter",
    "lantern",
    "canalchart",
    "rubbings",
  ].map((n) => "js/frost/" + n + ".js"),
  "assets/frost/harbor-dusk.webp",
  ...["harbor", "expedition", "ruins", "storm"].map((n) => "assets/frost/" + n + ".mp3"),
  ...[
    "path",
    "knights",
    "companions",
    "colors",
    "foes",
    "icons",
    "masonry",
    "biomes",
    "sprigs",
    "mine",
    "stars",
    "company",
    "compass",
    "forgework",
    "drakes",
    "strait",
    "atlas",
    "armory",
    "fittings",
    "reliquary",
    "sentries",
    "embers",
    "quarry",
    "wares",
    "wardens",
    "watch",
    "astrolabe",
    "breakers",
    "reef",
    "commons",
    "orchard",
    "blueprints",
    "sealanes",
    "drowned",
    "undertow",
    "gundeck",
    "underport",
    "flags",
    "ashlar",
    "ferrule",
    "lintel",
    "return",
  ].map((n) => "assets/frost/" + n + ".png"),
];
function build() {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const source = read("index.html");
  const linked = Array.from(
    source.matchAll(/<(?:link rel="stylesheet" href|script src)="([^"]+)"/g),
    (m) => m[1],
  );
  const runtime = files.filter((name) => /\.(?:js|css)$/.test(name));
  if (new Set(files).size !== files.length || new Set(linked).size !== linked.length)
    throw Error("Duplicate game file in script manifest or index");
  if (linked.length !== runtime.length || !linked.every((name) => runtime.includes(name)))
    throw Error("Script and style dependencies in index and package disagree");
  const dest = path.join(root, "dist/frost");
  for (const file of files) {
    const out = path.join(dest, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.copyFileSync(path.join(root, file), out);
  }
  let html = source
    .replace(
      /<link rel="stylesheet" href="([^"]+)"\s*\/?\s*>/g,
      (_, name) => "<style>" + read(name) + "</style>",
    )
    .replace(
      /<script src="([^"]+)"><\/script>/g,
      (_, name) => "<script>" + read(name).replace(/<\/script/gi, "<\\/script") + "</script>",
    );
  for (const image of files.filter((name) => /\.(png|webp|mp3)$/.test(name))) {
    const type = image.endsWith(".mp3") ? "audio/mpeg" : image.endsWith(".webp") ? "image/webp" : "image/png";
    const data = "data:" + type + ";base64," + fs.readFileSync(path.join(root, image)).toString("base64");
    html = html.replaceAll("../" + image, data).replaceAll(image, data);
  }
  html = html.replace("</body>", () => "<!-- " + read("vendor/three.LICENSE.txt") + " -->\n</body>");
  if (/<script src=|<link rel="stylesheet"|assets\/frost\//.test(html)) throw Error("Unbundled game asset");
  fs.writeFileSync(path.join(root, "dist/FrostHarbor.html"), html);

  // Only the separate, portable showcase carries a starting profile.
  const campaign = require("../tests/frost/campaign");
  const character = (id, state) =>
    '<script type="application/json" id="' +
    id +
    '">' +
    JSON.stringify(state).replaceAll("<", "\\u003c") +
    "</script>";
  const profile = character("showcaseProfile", campaign());
  const late = character("eliteProfile", campaign.elite());
  const harbor = character("harborProfile", require("../tests/frost/harbormaster")());
  const showcase = html
    .replace("<title>烬誓 · 霜港", "<title>烬誓 · 霜港繁荣体验")
    .replace("<body>", () => "<body>\n    " + profile + late + harbor);
  if (!showcase.includes('id="showcaseProfile"')) throw Error("Showcase profile missing");
  fs.writeFileSync(path.join(root, "dist/FrostHarbor-Showcase.html"), showcase);
  console.log("Built dist/frost, dist/FrostHarbor.html and dist/FrostHarbor-Showcase.html");
}
if (require.main === module) build();
module.exports = files;
