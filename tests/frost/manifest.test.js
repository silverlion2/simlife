"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const { readFileSync } = require("node:fs"),
  path = require("node:path");
const files = require("../../scripts/build-frost");
const verify = require("../../scripts/verify-frost-manifest");
const read = (name) => readFileSync(path.resolve(__dirname, "../..", name), "utf8");
test("the PC entry and offline bundle include each script exactly once", () => {
  const root = read("index.html");
  const entries = verify(root, files, read);
  for (const name of ["leadline", "soundings", "helm"]) assert(entries.includes("js/frost/" + name + ".js"));
  const duplicate = "js/frost/soundings.js";
  assert.throws(
    () => verify(root + '<script src="' + duplicate + '"></script>', files, read),
    /Duplicate.*soundings/,
  );
  assert.throws(() => verify(root, [...files, duplicate], read), /Duplicate.*soundings/);
  assert.throws(
    () =>
      verify(
        root,
        files.filter((n) => n !== duplicate),
        read,
      ),
    /Mismatched.*soundings/,
  );
  const pair = '<script src="a.js"></script><script src="b.js"></script>';
  assert.throws(
    () => verify(pair, ["a.js", "b.js"], () => "const SimulatedName = 1;"),
    /already been declared/,
  );
});
