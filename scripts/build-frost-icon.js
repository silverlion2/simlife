"use strict";
// Render each size from the vector to keep the same compass on all platforms.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "..");
async function build() {
  const svg = fs.readFileSync(path.join(root, "build/frost.svg"), "utf8");
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH ||
      ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p)),
  });
  try {
    const page = await browser.newPage();
    const sizes = [16, 24, 32, 48, 64, 128, 256],
      images = [];
    // ICO header and a 16-byte directory record per PNG payload.
    const header = Buffer.alloc(6 + 16 * sizes.length);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(sizes.length, 4);
    let offset = header.length;
    await page.setContent(
      "<!doctype html><style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>" + svg,
    );
    for (const [i, size] of sizes.entries()) {
      await page.setViewportSize({ width: size, height: size });
      const png = await page.screenshot({ omitBackground: true });
      const record = 6 + 16 * i;
      header[record] = header[record + 1] = size % 256;
      header.writeUInt16LE(1, record + 4);
      header.writeUInt16LE(32, record + 6);
      header.writeUInt32LE(png.length, record + 8);
      header.writeUInt32LE(offset, record + 12);
      offset += png.length;
      images.push(png);
    }
    fs.writeFileSync(path.join(root, "assets/frost/compass.png"), images.at(-1));
    fs.writeFileSync(path.join(root, "build/frost.ico"), Buffer.concat([header, ...images]));
  } finally {
    await browser.close();
  }
}
build().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
