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
  fs.writeFileSync(path.join(root, "docs", "desktop-guide.md"), "# 烬誓　第一座城\r\n");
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
  assert.equal(sums.length, 7);
  const welcome = fs.readFileSync(path.join(dir, "开始游戏.txt"), "utf8");
  assert(welcome.startsWith("\ufeff烬誓　第一座城　v"));
  assert(!welcome.replaceAll("\r\n", "").includes("\n"));
  assert.match(welcome, /演武场[\s\S]*F3[\s\S]*逐帧/);
  assert.match(welcome, /M、Y、C[\s\S]*F7 出发[\s\S]*F10 观战[\s\S]*自动配装/);
  assert.match(welcome, /六境旷野[\s\S]*街区改善[\s\S]*暂存回港/);
  assert.match(welcome, /导出存档[\s\S]*导入存档[\s\S]*选择存档文件[\s\S]*确认恢复/);
  for (const part of [entry, "FrostHarbor-Guide.html", "game"]) {
    assert(welcome.includes(part) && fs.existsSync(path.join(dir, part)));
  }
  const hand = fs.readFileSync(path.join(dir, "FrostHarbor-Guide.html"), "utf8");
  assert.match(hand, /第一座城/);
  assert.ok(!hand.includes("<script src="));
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

test("the offline guide ships linked art once, lists it in checksums and escapes guide text", (t) => {
  const { root } = example(t);
  const shots = path.join(root, "docs/screenshots"),
    data = Buffer.from([1, 3, 5, 7]);
  fs.mkdirSync(shots);
  fs.writeFileSync(path.join(shots, "plate.webp"), data);
  fs.writeFileSync(path.join(shots, "other.webp"), "unused");
  const file = path.join(root, "docs/desktop-guide.md");
  const part = "# 雾港\n\n## 练习\n\n1. 按 J 拔刀。\n2. [正面](screenshots/plate.webp)\n\n";
  fs.writeFileSync(file, part + "[重看](screenshots/plate.webp) <img src=bad>");
  const { dir } = build(root);
  const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
  const book = read("FrostHarbor-Guide.html");
  assert(read("开始游戏.txt").includes("screenshots"));
  assert.deepEqual(fs.readdirSync(path.join(dir, "screenshots")), ["plate.webp"]);
  assert.match(book, /<kbd>J<\/kbd>/);
  assert.match(book, /&lt;img src=bad&gt;/);
  assert.match(book, /href="#chapter-1"/);
  assert.equal(book.match(/<a class="plate"/g).length, 1);
  assert.ok(read("SHA256SUMS.txt").includes(digest(data) + "  screenshots/plate.webp\n"));
  assert.ok(read("开始游戏.txt").includes("FrostHarbor-Guide.html"));
  fs.unlinkSync(path.join(shots, "plate.webp"));
  assert.throws(() => build(root), { code: "ENOENT" });
  for (const url of ["../dist/secret.webp", "https://example.test/x", "screenshots/../../a.png"]) {
    fs.writeFileSync(file, "[图像](" + url + ")");
    assert.throws(() => build(root), /Expected a local guide image/);
  }
});
test("the illustrated reader includes the current chapter index and all referenced files on disk", (t) => {
  const { build: makeBook, book } = require("../../scripts/handbook");
  const target = fs.mkdtempSync(path.join(os.tmpdir(), "pc-field-notes-"));
  t.after(() => fs.rmSync(target, { recursive: true, force: true }));
  const root = path.resolve(__dirname, "../..");
  const guide = fs.readFileSync(path.join(root, "docs/desktop-guide.md"), "utf8");
  const stats = makeBook(root, target);
  const html = fs.readFileSync(path.join(target, book), "utf8");
  assert.equal(stats.topics, guide.match(/^##+ /gm).length);
  assert.ok(stats.topics > 60 && stats.images > 20);
  assert.equal(stats.topics, html.match(/<section id=/g).length);
  const headings = Array.from(guide.matchAll(/^##+ (.+)$/gm), (m) => m[1].trim());
  for (const match of guide.matchAll(/\]\(([^)]+)\)/g)) {
    if (match[1].startsWith("#")) {
      const chapter = headings.indexOf(match[1].slice(1)) + 1;
      assert(chapter > 0, "Broken guide reference " + match[1]);
      assert(html.includes('class="chapter-link" href="#chapter-' + chapter + '"'));
      assert(html.includes('<section id="chapter-' + chapter + '"'));
      continue;
    }
    assert(html.includes('href="' + match[1] + '"'));
    assert.deepEqual(
      fs.readFileSync(path.join(target, match[1])),
      fs.readFileSync(path.join(root, "docs", match[1])),
    );
  }
});
