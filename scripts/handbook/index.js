"use strict";
// Both desktop archives use this reader. Build it beside the game so the
// reference still works on file:// with no game process or server running.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const book = "FrostHarbor-Guide.html";
const plate = /^screenshots\/[\w-]+\.(webp|png|jpg)$/;
const art = new Map([
  ["黑帆劫粮与守仓轮值", ["raid-brake", "让车轮绊住，侧击车轴"]],
  ["常平仓与七夜粮路", ["granary-quarter", "冬日当班的三级常平仓"]],
  ["在东码头选兵器", ["watchman", "一级剑盾骑士的正面护具"]],
  ["刚到霜港", ["gate-watch", "霜港广场与左下角的远征小窗"]],
  ["首领的第一招", ["chain-regent", "熔炉深处，炉王举锤"]],
  ["战场视角与定格", ["shoulder-iron", "切回甲片脱落的一刻，点菱形看命中处"]],
  ["武器和配装", ["full-plate", "剑盾、兽牙甲和飞羽甲"]],
  ["星痕盘", ["stars-inlay", "四方阵的中心和四枚基础针"]],
  ["小队、城池与航路", ["first-watch", "松影哨道的自动远征"]],
  ["用同一把长弓试五种箭", ["braided-quiver", "长弓手背后的箭羽、束环与镶口"]],
  ["给保存的配装换一件", ["cadence-boots", "对阵无冕的霜王时，换靴可多 8 点普攻秒伤，寒冰有效生命会少 485 点"]],
  ["兵刃交锋", ["anvil-return", "铁匠铺外，双刃反切重甲"]],
  ["夜渡与东港的三只铜铃", ["pier-bells", "东港悬挂的三只钟铃"]],
]);

const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const two = (n) => String(n).padStart(2, "0");
function sections(source) {
  const list = [{ title: "黑帆劫粮", lines: [], id: "start" }];
  for (const line of source.split(/\r?\n/)) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (!heading) list.at(-1).lines.push(line);
    else if (heading[1] === "#") list[0].title = heading[2].trim();
    else list.push({ title: heading[2].trim(), lines: [], id: "chapter-" + list.length });
  }
  return list;
}

// The guide uses plain text, short lists, tables, emphasis and local
// figures. Do not evaluate raw HTML or resolve remote Markdown links.
function render(lines, image) {
  const inline = (s) =>
    escape(s)
      // On GitHub some figures are also links to the full-resolution
      // image. The reader already provides a native zoomable plate.
      .replace(/\[!\[([^\]]+)\]\(([^)]+)\)\]\(\2\)/g, "[$1]($2)")
      .replace(/\[([^\]]+)\]\(([^)]*)\)/g, (_, label, url) => image(url, label))
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>")
      .replace(
        /(^|[\s「（、，])((?:[A-Z]|WASD|Home|F\d{1,2}|Esc|Tab|Enter|Shift|Alt|Ctrl)[+＋]?(?=$|[\s。！？，、）」；/])|空格键?)/g,
        "$1<kbd>$2</kbd>",
      );
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i++].trim();
    if (!line) continue;
    if (line.startsWith("|")) {
      const cells = (s) =>
        s
          .trim()
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());
      const header = cells(line),
        rows = [];
      assert(lines[i]?.trim().startsWith("|") && cells(lines[i]).every((c) => /^:?-+:?$/.test(c)), line);
      i++;
      while (lines[i]?.trim().startsWith("|")) {
        const row = cells(lines[i++]);
        assert.equal(row.length, header.length, line);
        rows.push(
          "<tr>" +
            row
              .map((v, j) => (j ? "<td>" + inline(v) + "</td>" : '<th scope="row">' + inline(v) + "</th>"))
              .join("") +
            "</tr>",
        );
      }
      out.push(
        '<div class="grid" tabindex="0"><table><thead><tr>' +
          header.map((v) => '<th scope="col">' + inline(v) + "</th>").join("") +
          "</tr></thead><tbody>" +
          rows.join("") +
          "</tbody></table></div>",
      );
      continue;
    }
    const list = /^(-|\d+\.)\s+/.exec(line);
    if (list) {
      const ordered = list[1] !== "-",
        tag = ordered ? "ol" : "ul";
      const prefix = ordered ? /^\d+\.\s+/ : /^-\s+/;
      const start = ordered && list[1] !== "1." ? ' start="' + parseInt(list[1], 10) + '"' : "";
      out.push("<" + tag + start + ">");
      i--;
      while (prefix.test(lines[i]?.trim() || ""))
        out.push("<li>" + inline(lines[i++].trim().replace(prefix, "")) + "</li>");
      out.push("</" + tag + ">");
      continue;
    }
    out.push("<p>" + inline(line) + "</p>");
  }
  return out.join("\n");
}

function build(root, folder) {
  const docs = path.join(root, "docs");
  const body = fs.readFileSync(path.join(docs, "desktop-guide.md"), "utf8");
  const parts = sections(body),
    pictures = new Map();
  function use(url, label) {
    assert(plate.test(url), "Expected a local guide image, got " + url);
    if (!pictures.has(url)) pictures.set(url, label);
    return url;
  }
  let banner = "";
  if (parts[0].title.includes("霜港")) {
    banner = `<img src="${use("screenshots/cape-ray.webp", "沉帆海岬，巨鳐撞上战旗")}" alt="">`;
  }
  const links = parts
    .slice(1)
    .map(
      ({ title, id }, i) =>
        `<a href="#${id}"><span>${two(i + 1)}</span><b>${escape(title)}</b><small></small></a>`,
    )
    .join("\n");
  const quick = [];
  for (const [label, name] of [
    ["翻手记", "手记里的三条新路"],
    ["选兵器", "在东码头选兵器"],
    ["托管一场", "本场托管和战术"],
    ["选战术", "出发前试战"],
    ["连战刷装", "同阶连战与目标装备"],
    ["试兵器", "双台试锋与批量推演"],
    ["配全身", "自动配装"],
    ["走北门", "从北门出发"],
    ["排六站", "一次走六站"],
    ["集针稿", "旅途手记和六张针稿"],
    ["修驿道", "风灯驿道与六境路印"],
    ["追纸鸢", "自由飞行与纸鸢"],
    ["去钓鱼", "放舟和星冠鲟"],
    ["逛渔市", "南湾渔市与鱼拓"],
    ["看走位", "俯看自己的走位"],
    ["读来信", "广场的三封风旗来信"],
    ["去会猎", "会猎出发与掷旗"],
    ["放信隼", "信隼飞递与移旗"],
    ["战巨鳐", "沉帆海岬的吞帆鳐"],
    ["造街区", "南堤营造所"],
    ["接街道", "自动接路与整段铺石"],
    ["看建议", "街区改善"],
    ["去备料", "远征备料与暂存回港"],
    ["收赠图", "营造图册与赠图"],
    ["访住户", "炉边拜访"],
    ["修挂钟", "誓石钟坊"],
    ["画彩釉", "门牌和花砖"],
    ["进屋看", "布置民居和入室参观"],
    ["挂幅画", "行旅画匣"],
    ["绣盾徽", "亲手绣一枚纹章"],
    ["升建筑", "建筑升级与定业"],
    ["开粮仓", "常平仓与七夜粮路"],
    ["查粮历", "今晚谁能吃饱"],
    ["拦冲车", "黑帆劫粮与守仓轮值"],
    ["守桥头", "南堤守城与军械坊"],
    ["换电脑与存档", "保存进度"],
  ]) {
    const match = parts.find((p) => p.title === name);
    if (match) quick.push(`<a href="#${match.id}">${label}<span aria-hidden="true">↗</span></a>`);
  }
  const chapters = parts
    .map(({ lines, title, id }, i) => {
      const photos = new Map();
      function image(url, label) {
        if (url[0] === "#") {
          const target = parts.find((p) => p.title === url.slice(1));
          assert(target, "Unknown guide chapter " + url);
          return `<a class="chapter-link" href="#${target.id}">${label}</a>`;
        }
        photos.set(use(url, label), label);
        return `<a class="picture" href="${url}">${label}</a>`;
      }
      if (art.has(title)) {
        const [file, label] = art.get(title);
        image("screenshots/" + file + ".webp", label);
      }
      const prose = render(lines, image);
      if (!i)
        return `<header>
       ${banner}
       <div class="opening"><p>烬誓 · 霜港</p><h1>${escape(parts[0].title.split("　").at(-1))}</h1>
       <div class="quick">${quick.join("")}</div></div>
       </header><div class="intro">${prose}</div>`;
      const shots = Array.from(
        photos,
        ([src, label]) =>
          `<a class="plate" href="${src}"><img loading="lazy" src="${src}" alt=""><span>${label}</span></a>`,
      );
      return `<section id="${id}" tabindex="-1">
      <h2><span>${two(i)}</span>${escape(title)}</h2>
      ${prose}
      ${shots.length ? '<div class="plates">' + shots.join("") + "</div>" : ""}</section>`;
    })
    .join("\n");
  const resource = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
  const template = resource("reader.html");
  const data = {
    css: resource("reader.css"),
    js: resource("reader.js"),
    title: escape(parts[0].title),
    count: parts.length - 1,
    links,
    chapters,
  };
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    assert(Object.hasOwn(data, name), name);
    return String(data[name]);
  });
  for (const url of pictures.keys()) {
    const from = path.join(docs, url),
      to = path.join(folder, url);
    assert(fs.lstatSync(from).isFile(), url);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  fs.writeFileSync(path.join(folder, book), html);
  return { book, topics: parts.length - 1, images: pictures.size };
}
module.exports = { build, book };
if (require.main === module) {
  assert(process.argv.length === 3, "Usage: node scripts/handbook <output-directory>");
  console.log(
    "Bundled desktop guide",
    build(path.resolve(__dirname, "../.."), path.resolve(process.argv[2])),
  );
}
