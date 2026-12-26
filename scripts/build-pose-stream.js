"use strict";
// This is only needed if the SIMD transform changes. The release and
// offline loaders always use the same checked-in kernel.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const text = path.join(__dirname, "pose-stream.wat");
const bundle = path.join(__dirname, "../js/frost/pose-stream.js");
const staging = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "frost-pose-"));
const output = path.join(staging, "pose.wasm");
let encoded;
try {
  execFileSync(process.env.WAT2WASM || "wat2wasm", [text, "-o", output]);
  encoded = fs.readFileSync(output);
} finally {
  fs.rmSync(output, { force: true });
  fs.rmdirSync(staging);
}
if (!WebAssembly.validate(encoded)) throw Error("Invalid field pose module");
const data = encoded.toString("base64"),
  source = fs.readFileSync(bundle, "utf8");
const before = source.match(/const binary =\s+"([a-zA-Z0-9/+]+=*)";/);
if (!before) throw Error("Missing inline kernel");
if (before[1] !== data) {
  if (!process.argv.includes("--write")) throw Error("Rebuild pose-stream.js with --write");
  fs.writeFileSync(bundle, source.replace(before[1], data));
}
console.log("Verified SIMD pose kernel", encoded.length, "bytes");
