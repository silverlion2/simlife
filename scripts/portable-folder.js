"use strict";
// Split the verified, fully embedded page only on complete script/style
// boundaries. Offline graphics never need to fetch textures from file://.
// Expanding the local links must recover the exact original page hash.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const ROOT = path.resolve(__dirname, "..");
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const page = "FrostHarbor.html";
function verify(folder, digest) {
  const source = fs.readFileSync(path.join(folder, page), "utf8");
  const expanded = crypto.createHash("sha256");
  const pattern =
    /<script src="(game\/pack-\d+\.js)"><\/script>|<link rel="stylesheet" href="(game\/pack-\d+\.css)">/g;
  let start = 0,
    packs = 0;
  for (const m of source.matchAll(pattern)) {
    const tag = m[1] ? "script" : "style";
    expanded.update(source.slice(start, m.index));
    expanded.update("<" + tag + ">");
    expanded.update(fs.readFileSync(path.join(folder, m[1] || m[2])));
    expanded.update("</" + tag + ">");
    start = m.index + m[0].length;
    packs++;
  }
  expanded.update(source.slice(start));
  assert(packs > 0);
  assert.equal(
    expanded.digest("hex"),
    digest,
    "The desktop directory must exactly reproduce the offline page",
  );
  return packs;
}
function build(root = ROOT) {
  const original = fs.readFileSync(path.join(root, "dist", page));
  const digest = hash(original);
  const base = path.join(root, "artifacts", "pc");
  fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, "offline-"));
  fs.mkdirSync(path.join(dir, "game"));
  const linked = [];
  let from = 0,
    i = 0;
  while (from < original.length) {
    const js = original.indexOf("<script>", from);
    const css = original.indexOf("<style>", from);
    if (js < 0 && css < 0) break;
    const script = css < 0 || (js >= 0 && js < css);
    const at = script ? js : css,
      kind = script ? "script" : "style";
    const body = at + kind.length + 2,
      end = original.indexOf("</" + kind + ">", body);
    assert(end >= body, "Missing end tag for " + kind);
    linked.push(original.subarray(from, at));
    from = end + kind.length + 3;
    if (end - body < 450000) {
      linked.push(original.subarray(at, from));
      continue;
    }
    const name = "game/pack-" + String(++i).padStart(2, "0") + (script ? ".js" : ".css");
    const contents = original.subarray(body, end);
    assert(contents.length < 95 * 1024 * 1024, "Single library too large");
    fs.writeFileSync(path.join(dir, name), contents);
    linked.push(
      Buffer.from(
        script ? '<script src="' + name + '"></script>' : '<link rel="stylesheet" href="' + name + '">',
      ),
    );
  }
  linked.push(original.subarray(from));
  const entry = Buffer.concat(linked);
  assert(entry.length < 40 * 1024 * 1024);
  fs.writeFileSync(path.join(dir, page), entry);
  const n = verify(dir, digest);
  assert.equal(i, n);
  fs.copyFileSync(path.join(root, "vendor/three.LICENSE.txt"), path.join(dir, "game/Three-LICENSE.txt"));
  const guide = fs.readFileSync(path.join(root, "docs/desktop-guide.md"), "utf8");
  const title = /^# (.+)$/m.exec(guide)?.[1].trim() || "烬誓 · 霜港";
  fs.writeFileSync(path.join(dir, "电脑操作指南.md"), guide);
  require("./handbook").build(root, dir);
  fs.writeFileSync(
    path.join(dir, "开始游戏.txt"),
    [
      "\ufeff" + title + "　v" + require("../package.json").version + "　　电脑离线版",
      "",
      "启动游戏",
      "完整解压整个 ZIP。保留 game 文件夹与 FrostHarbor.html 在一起。",
      "双击 FrostHarbor.html，用支持 WebGL 2 的电脑版 Chrome 或 Edge 打开。",
      "无需安装引擎或开发工具。请使用普通窗口，保留本地游戏进度。",
      "",
      ...fs.readFileSync(path.join(__dirname, "handbook/start.txt"), "utf8").trimEnd().split(/\r?\n/),
      "",
    ].join("\r\n"),
  );
  const entries = fs
    .readdirSync(dir, { recursive: true })
    .filter((file) => fs.statSync(path.join(dir, file)).isFile())
    .sort();
  const lines = entries.map(
    (name) => hash(fs.readFileSync(path.join(dir, name))) + "  " + name.split(path.sep).join("/") + "\n",
  );
  fs.writeFileSync(path.join(dir, "SHA256SUMS.txt"), lines.join(""));
  return { dir, packs: n, digest };
}
if (require.main === module) {
  const { dir, packs, digest } = build();
  console.log("Recovered exact portable page from " + packs + " packs. SHA-256 " + digest);
  console.log(path.relative(ROOT, dir));
}
module.exports = { build, verify };
