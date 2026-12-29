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
      "旗起霜港",
      "回港按 Shift + M 看风旗来信。按 P 签随队令，按 Shift + P 让信隼飞递，带回帆布。",
      "Shift + T 配旗出猎。按 Z 掷旗，再按一次收旗。首次送达并立旗后，按 C 召隼移旗。",
      "按 M 暂停看夺旗目标。回港按 F9 打开会猎战报，点「走位与追影」和上次的自己比一场。",
      "",
      "三地各胜一场后，从会猎打开三旗远猎。把旗投向绿灯，点亮六盏并通关可得传说订制券。",
      "在猎旗台打开织旗坊，左键落针，右键拆线，Ctrl + S 保存。",
      "",
      "营造与扩建",
      "F6 进南堤，N 自选屋型、门窗、庭院、街道和门前摆设。点选民居、工坊或服务设施按 U 查看升级。",
      "回车核对造价，再按一次施工。新档默认安居，老档可以在南堤左上切换。小队继续带货。",
      "",
      "在港城按 F6 到南堤，按 Y 建仓备粮，回街区按 B 挑战「黑帆劫粮」。",
      "按 Z 架拦车索，按 C 用仓粮修门，按 M 查看街图。指挥城防请在南堤按 F5。",
      "按 O 进城政厅，在治城令里选过冬推演和逐户粮历，查看未来二十夜的配送与缺粮。",
      "",
      "换电脑继续玩",
      "1. 在旧电脑回港，按 Esc → 存档管理 → 导出存档。把 JSON 文件复制到新电脑。",
      "2. 新电脑第一次打开游戏，点东码头右上角的「导入存档」，选择刚才的文件。",
      "   如果已经进过城，按 Esc → 存档管理 → 选择存档文件。",
      "3. 核对角色、等级和城镇，点「确认恢复」。",
      "换浏览器或移动游戏目录前也请先导出。请把备份放在游戏目录外，勿上传到公开仓库。",
      "",
      "第一次进港",
      "按 1–7 选兵器，空格试招，C 改容貌和衣装。按 Enter 确认入城。",
      "按 F1 看守灯人手记，U 强化，T 进秘境。WASD 移动，J 攻击，Shift 架挡，空格疾步。",
      "回港按 K 进演武场，选单体试刃。背对近处的目标，按 J 转身挥砍。",
      "按 F3 看受击回放，G 慢放，C 换边，← → 逐帧查看。F4 查看外闸布防，B 设计建筑。",
      "P 查看横版远征，F2 跟拍，F 留影。右键点左下角的远征牌，边打秘境边看小队行动。",
      "",
      "图文手册",
      "双击 FrostHarbor-Guide.html，按 / 搜索。点击图片放大，按左右方向键翻图。",
      "请保留旁边的 screenshots 文件夹。游戏内按 Esc 再按 / 可以查询键位。",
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
