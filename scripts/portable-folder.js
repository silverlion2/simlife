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
  fs.copyFileSync(path.join(root, "docs/desktop-guide.md"), path.join(dir, "电脑操作指南.md"));
  require("./handbook").build(root, dir);
  fs.writeFileSync(
    path.join(dir, "开始游戏.txt"),
    "\ufeff烬誓 · 霜港　归航之夜　　电脑离线版\r\n\r\n请先完整解压整个 ZIP，保留 game 文件夹与 FrostHarbor.html 在一起。双击 FrostHarbor.html，使用支持 WebGL 2 的电脑浏览器（Chrome 或 Edge）游玩。无需安装引擎或开发工具。\r\n\r\n首次进港时按数字键 1–7 选择兵器。按空格试招，按 Enter 确认入城。已在别处玩过可直接点右上方的「导入存档」。\r\n\r\n查图文攻略可双击 FrostHarbor-Guide.html。按 / 搜索，点击图片放大，按左右方向键翻图。请保留旁边的 screenshots 文件夹。\r\n\r\n按 F1 打开守灯人手记。移动用 WASD，J 攻击，Shift 架挡，空格疾步。回港按 K 进入演武场，按 F4 查看外闸布防，按 P 查看横版远征。\r\n\r\n进度保存在本机。换电脑、浏览器或解压位置前，请在 Esc → 存档管理 里导出 JSON，然后再在新位置导入。请勿将个人存档提交到公开仓库。\r\n",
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
