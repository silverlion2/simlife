"use strict";
// Read the finished PE resource table on the build host. This tests the
// game name and actual Windows Explorer icon without executing the EXE.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { NtExecutable, NtExecutableResource, Resource } = require("resedit");

const [file, product] = process.argv.slice(2);
assert(file && product, "Expected path to FrostHarbor.exe and product name");
const exe = NtExecutable.from(fs.readFileSync(file), { ignoreCert: true });
const { entries } = NtExecutableResource.from(exe);
const versions = Resource.VersionInfo.fromEntries(entries);
const names = versions.flatMap((info) =>
  info.getAllLanguagesForStringValues().map((language) => info.getStringValues(language)),
);
assert(names.length, "Missing Windows version info");
for (const item of names) {
  assert.equal(item.FileDescription, product);
  assert.equal(item.ProductName, product);
  assert.equal(item.InternalName, "FrostHarbor");
  assert.equal(item.FileVersion, require("../package.json").version);
}
const groups = Resource.IconGroupEntry.fromEntries(entries);
assert(groups.length, "Missing Explorer icon");
const files = groups[0].getIconItemsFromEntries(entries);
const ico = fs.readFileSync(path.join(__dirname, "../build/frost.ico"));
const sizes = [];
for (let i = 0; i < ico.readUInt16LE(4); i++) {
  const row = 6 + 16 * i;
  const start = ico.readUInt32LE(row + 12);
  const image = ico.subarray(start, start + ico.readUInt32LE(row + 8));
  const width = ico[row] || 256;
  assert(
    files.some(
      (item) => (item.width || 256) === width && item.isRaw() && Buffer.from(item.bin).equals(image),
    ),
    "Wrong compass icon at " + width,
  );
  sizes.push(width);
}
assert.deepEqual(sizes, [16, 24, 32, 48, 64, 128, 256]);
console.log("Verified Explorer name and compass images", product, sizes.join(", "));
