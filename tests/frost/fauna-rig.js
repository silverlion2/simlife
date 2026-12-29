"use strict";
// Run the unbundled geometry and animation on CPU. Only the canvas
// gradient used by the shadow material needs a stand-in.
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const root = path.resolve(__dirname, "../..");
const file = (name) => path.join(root, "js/frost", name + ".js");
module.exports = function load(names) {
  const context = vm.createContext({
    AbortController,
    Frost: require(file("model")),
    FrostWild: require(file("wild")),
    FrostQuake: require(file("quake")),
    FrostPounce: require(file("pounce")),
    FrostLimbs: require(file("limbs")),
    FrostArmor: require(file("armor")),
    FrostLoadpath: require(file("loadpath")),
    document: {
      createElement: () => ({
        getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
      }),
    },
  });
  const common = [
    "three",
    "daylight",
    "art",
    "contours",
    "smith",
    "animal-motion",
    "motion",
    "footing",
    "plates",
  ];
  for (const name of [...common, ...names]) {
    const filename = name === "three" ? path.join(root, "vendor/three-180.min.js") : file(name);
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return vm.runInContext("Art", context);
};
