"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { createHash } = require("node:crypto");
const { build, verify } = require("../../scripts/portable-folder");
const entry = "FrostHarbor.html";
const digest = (source) => createHash("sha256").update(source).digest("hex");
function example(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pc-pack-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const folder of ["vendor", "docs", "dist"]) fs.mkdirSync(path.join(root, folder));
  fs.writeFileSync(path.join(root, "vendor", "three.LICENSE.txt"), "license");
  fs.writeFileSync(path.join(root, "docs", "desktop-guide.md"), "第一座城");
  const css = "/*霜港*/" + " ".repeat(450000);
  const js = "window.harbor = '" + "码头".repeat(75000) + "';";
  const source =
    "<!doctype html>\r\n<meta charset='utf-8'><style>" +
    css +
    "</style><script></script>星痕<script>let 角色=1;</script><script>" +
    js +
    "</script>结束";
  fs.writeFileSync(path.join(root, "dist", entry), source);
  return { root, source, css, js };
}
test("the offline directory round-trips multibyte contents and keeps script order across mixed block sizes", (t) => {
  const { root, source, css, js } = example(t);
  const result = build(root);
  const { dir } = result;
  assert.equal(result.digest, digest(source));
  assert.equal(verify(dir, result.digest), 2);
  const html = fs.readFileSync(path.join(dir, entry), "utf8");
  assert.match(html, /pack-01\.css.*角色=1.*pack-02\.js.*结束/);
  assert.equal(fs.readFileSync(path.join(dir, "game/pack-01.css"), "utf8"), css);
  assert.equal(fs.readFileSync(path.join(dir, "game/pack-02.js"), "utf8"), js);
  const sums = fs.readFileSync(path.join(dir, "SHA256SUMS.txt"), "utf8").trimEnd().split("\n");
  assert.equal(sums.length, 6);
  for (const line of sums) {
    const [sha, name] = line.split("  ");
    assert(!name.includes("\\"));
    assert.equal(digest(fs.readFileSync(path.join(dir, name))), sha);
  }
});
test("the offline game rejects altered or missing packs and a changed entry page", (t) => {
  const { root, css } = example(t);
  const { dir, digest } = build(root);
  const stylesheet = path.join(dir, "game/pack-01.css");
  fs.appendFileSync(stylesheet, "x");
  assert.throws(() => verify(dir, digest), /exactly reproduce/);
  fs.unlinkSync(stylesheet);
  assert.throws(() => verify(dir, digest), { code: "ENOENT" });
  fs.writeFileSync(stylesheet, css);
  fs.appendFileSync(path.join(dir, entry), "x");
  assert.throws(() => verify(dir, digest), /exactly reproduce/);
});
test("packaging refuses a truncated offline source page", (t) => {
  const { root } = example(t);
  fs.appendFileSync(path.join(root, "dist", entry), "<script>bad");
  assert.throws(() => build(root), /Missing end tag/);
});
