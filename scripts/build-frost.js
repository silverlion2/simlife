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
  "css/battles.css",
  "css/bastion.css",
  "css/quayside.css",
  "css/charter.css",
  "css/lantern.css",
  "css/rubbings.css",
  "vendor/three-180.min.js",
  "vendor/three.LICENSE.txt",
  ...[
    "daylight",
    "art",
    "contours",
    "coverage",
    "harbor-pass",
    "motion",
    "bindsteel",
    "measure",
    "drape",
    "footing",
    "paws",
    "smith",
    "bestiary",
    "armaments",
    "panoply",
    "attire",
    "trinket",
    "insignia",
    "archer",
    "arrowbench",
    "glance",
    "haft",
    "clearance",
    "sabers",
    "staffwork",
    "polearms",
    "invocation",
    "brocade",
    "emblems",
    "plates",
    "view",
    "sentries",
    "model",
    "conditions",
    "fletching",
    "tiller",
    "range",
    "edging",
    "traction",
    "lining",
    "armor",
    "limbs",
    "crates",
    "voyage",
    "trail",
    "impact",
    "arsenal",
    "journal",
    "lattice",
    "windlass",
    "quarrel",
    "bastion",
    "proof",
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
    "sweep",
    "techniques",
    "duel",
    "engram",
    "catacomb",
    "hollows",
    "delve",
    "heritage",
    "quarry",
    "melee",
    "partners",
    "chase",
    "relay",
    "fencing",
    "kits",
    "trajectory",
    "plume",
    "pounce",
    "quake",
    "brazier",
    "pincer",
    "breakwater",
    "ordnance",
    "ram",
    "wild",
    "physics",
    "ricochet",
    "bulwark",
    "shieldrush",
    "brace",
    "guardface",
    "threat",
    "formation",
    "missiles",
    "fabric",
    "footwork",
    "sparks",
    "cadence",
    "foley",
    "debris",
    "heraldry",
    "vault",
    "party",
    "reports",
    "vigil",
    "battles",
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
    "intaglio",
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
    "hydraulics",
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
    "freight",
    "tribute",
    "flagship",
    "coast",
    "rampart",
    "adrift",
    "batteries",
    "fjord",
    "woodline",
    "pursuit",
    "rewind",
    "review",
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
    "orbs",
    "blades",
    "volley",
    "bank",
    "starlight",
    "soulfx",
    "amuletfx",
    "barrage",
    "proving",
    "soundings",
    "quills",
    "hunt",
    "mortar",
    "companions",
    "tide-effects",
    "navigation",
    "chronicle",
    "codex",
    "shotbench",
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
// Substitute each asset as the portable page is written. A global
// replace per image copied hundreds of megabytes of text over and over.
// Match paths on the small source template only. Base64 never contains
// another template token or participates in a later substitution.
function portable(file, source) {
  const images = new Set(files.filter((f) => /\.(?:png|webp|mp3)$/.test(f)));
  const pattern = /(?:\.\.\/)?(assets\/frost\/[A-Za-z0-9_./-]+\.(?:png|webp|mp3))/g;
  if (
    /<script src=|<link rel="stylesheet"|assets\/frost\//.test(
      source.replace(pattern, (_, name) => (images.has(name) ? "" : name)),
    )
  )
    throw Error("Unbundled game asset");
  const out = fs.openSync(path.join(root, "dist", file), "w");
  try {
    let at = 0;
    for (const m of source.matchAll(pattern)) {
      const name = m[1];
      const type = name.endsWith(".mp3") ? "audio/mpeg" : name.endsWith(".webp") ? "image/webp" : "image/png";
      fs.writeFileSync(out, source.slice(at, m.index) + "data:" + type + ";base64,");
      fs.writeFileSync(out, fs.readFileSync(path.join(root, name)).toString("base64"));
      at = m.index + m[0].length;
    }
    fs.writeFileSync(out, source.slice(at));
  } finally {
    fs.closeSync(out);
  }
}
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
  html = html.replace("</body>", () => "<!-- " + read("vendor/three.LICENSE.txt") + " -->\n</body>");
  portable("FrostHarbor.html", html);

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
  portable("FrostHarbor-Showcase.html", showcase);
  console.log("Built dist/frost, dist/FrostHarbor.html and dist/FrostHarbor-Showcase.html");
}
if (require.main === module) build();
module.exports = files;
