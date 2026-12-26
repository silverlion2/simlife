"use strict";
// Use the same preflight for a source playtest and a release build. Parse
// the classic scripts together without executing any of them to catch a
// clashing top-level lexical declaration even under two different names.
const vm = require("node:vm");
module.exports = function verifyFrostManifest(source, files, read) {
  const linked = Array.from(
    source.matchAll(/<(?:link rel="stylesheet" href|script src)="([^"]+)"/g),
    (m) => m[1],
  );
  for (const [kind, items] of [
    ["bundle", files],
    ["entry", linked],
  ]) {
    const seen = new Set();
    for (const name of items) {
      if (seen.has(name)) throw Error("Duplicate game file in " + kind + " — " + name);
      seen.add(name);
    }
  }
  const runtime = files.filter((name) => /\.(?:js|css)$/.test(name));
  const difference = linked
    .filter((n) => !runtime.includes(n))
    .concat(runtime.filter((n) => !linked.includes(n)));
  if (difference.length) throw Error("Mismatched game dependencies — " + difference.join(", "));
  const pieces = linked.filter((f) => f.endsWith(".js")).map((file) => read(file));
  new vm.Script(pieces.join("\n;\n"), { filename: "frost-desktop-scripts.js" });
  return linked;
};
