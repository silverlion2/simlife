"use strict";
// A pause always freezes the current encounter. The company clock is
// live here, including route changes that do not require a menu refresh.
const FrostInterlude = (() => {
  function frame(s) {
    const active = document.getElementById("restCompany");
    if (!active) return;
    const name = Frost.jobs[Frost.route(s)].name;
    const label = s.paused ? name + "　休整中" : name + "　第 " + (s.laps + 1) + " 战";
    if (active.textContent !== label) active.textContent = label;
    document.getElementById("restProgress").style.transform = "scaleX(" + s.tick + ")";
  }

  function place(g) {
    if (g.town) return ["霜港城", "dawn"];
    if (g.range) {
      // The Reach shares a combat zone with the first dungeon, but a
      // gliding scout can be several regions away from the walker.
      const p = g.range.scout || g.h;
      const i = FrostReach.biome(p.x, p.z);
      return [FrostReach.regions[i], g.range.skiff ? "deck" : ["pines", "forge", "ice", "tide", "tide", "pines"][i]];
    }
    if (g.abbey) return [FrostAbbey.title + " · " + g.abbey.q.name, "tide"];
    if (g.prism) return [FrostPrism.title+" · "+FrostPrism.tiers[g.prism.level],["pines","forge","ice"][g.prism.level]];
    if (g.boarding) return ["沉锚号", "deck"];
    if (g.wreck) return ["断潮海眼", "deck"];
    if (g.siege) return ["霜港外闸", "wall"];
    if (g.raid) return [FrostRaid.title+" · "+FrostRaid.B.address(g.raid.at)+" 常平仓","vigil"];
    if (g.vigil) return ["霜港守夜", "vigil"];
    if (g.practice) return ["演武场", "wall"];
    if (g.delve) return ["灯下沉城", "delve"];
    if (g.finale) return ["雾尽长歌", "tide"];
    const district = g.caravan
      ? FrostPostroad.districts[g.zone].name
      : g.trail
        ? FrostTrail.regions[g.zone].name
        : Frost.zones[g.zone].name;
    return [district, ["pines", "forge", "ice", "tide", "dial"][g.zone] || "tide"];
  }
  const symbols = {
    book: "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14M6 9l3 .6M6 13l3 .6M15 9l3-.6M15 13l3-.6",
    keys: "M2 5h20v14H2zM6 9h.5m3 0h.5m3 0h.5m3 0h.5M6 12h.5m3 0h.5m3 0h.5m3 0h.5M8 15h8",
    screen: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
    keep: "M9 4H4v15h16V4h-5M9 4l3-2 3 2v9l-3-2-3 2z",
    files: "M2 7V5h7l2 2h9v3M2 5v14h17l3-9H5L2 19",
  };
  function icon(id) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${symbols[id]}"/></svg>`;
  }
  function open(g, view, { btn, title, warning, showcase, refit, corrupt }) {
    const s = g.s;
    const [town, art] = place(g);
    const option = (label, cmd, values, current, hint) => {
      const choices = values.map(
        (text, i) =>
          `<button data-act="${cmd}:${i}" class="${current === i ? "active" : ""}" aria-pressed="${current === i}">${text}</button>`,
      );
      return `<section><div class="rest-row"><h3>${label}</h3>
        <div class="rest-selection" role="group" aria-label="${label}">${choices.join("")}</div></div>
        <small>${hint}</small></section>`;
    };
    const toggle = (text, cmd, on) =>
      `<button class="rest-toggle ${on ? "active" : ""}" data-act="${cmd}" role="switch" aria-checked="${on}" aria-label="${text}">${text}<span>${on ? "开" : "关"}</span></button>`;
    const links = g.town
      ? [
          ...(showcase
            ? [["journey", "冒险向导", ""]]
            : refit
              ? [["muster", "东码头", ""]]
              : [["fieldbook", "手记", "F1"]]),
          ["battles", "战斗记录", "F9"],
          ["atlas", "航海图", "N"],
          ["civic", "城政厅", "O"],
        ]
      : [
          g.range ? ["roam", "旷野地图", "M"] : g.raid ? ["raidField", "战时街图", "F1"] : ["fieldbook", "战场手记", "F1"],
          ["bag", "骑士行装", "I"],
          ["book", "战技", "K"],
          ["leave", "返回霜港", "T"],
        ];
    const quick = links.map(([cmd, name, key]) => btn(cmd, name + (key ? `<kbd>${key}</kbd>` : ""))).join("");
    const selected = ["fast", "auto", "fine"].indexOf(view.quality);
    const stamp = warning
      ? warning
      : showcase
        ? "体验版独立存档。还原时不会改动正式角色。"
        : g.town
          ? "进度自动保存在本机。换电脑前，请在存档管理中导出文件。"
          : g.range
            ? "进度自动保存在本机。回港后点「续探」或按 Shift + G。"
            : "进度自动保存在本机，当前战斗不会保留。离开前请先回港。";
    title(
      showcase ? "霜港 · 繁荣体验" : "烬誓 · 霜港",
      `<div id="interlude">
      <aside data-vista="${art}">
        <div id="restView"></div>
        <div class="rest-crest">${FrostArrival.emblem}<strong>烬誓</strong><span>${showcase ? "体验" : "霜港"}</span></div>
        <div class="rest-status"><i aria-hidden="true"></i>${town}　·　已暂停</div>
        <div class="rest-roster"><b id="restName"></b><span>Lv. ${s.level}</span></div>
        <div class="rest-road" data-camp="${s.paused}">
          <div>横版远征<span id="restCompany"></span></div><span><i id="restProgress"></i></span>
        </div>
        <nav aria-label="${g.town ? "港城" : g.range ? "旷野" : "战场"}快捷入口">${quick}</nav>
        ${btn("close", "继续游戏 <kbd>Esc</kbd>", "primary rest-resume")}
      </aside>
      <div class="rest-desk">
        <div class="rest-tools"><h2>游戏设置</h2>
        ${btn("fullscreen", icon("screen") + (document.fullscreenElement ? "退出全屏" : "全屏游戏") + "<kbd>F11</kbd>", "", !document.fullscreenEnabled)}</div>
        <div class="rest-manual">${btn("controls", icon("keys") + "键鼠与战场")}
          ${btn("manual", icon("book") + "操作指南 <kbd>" + (g.range ? "F1" : "/") + "</kbd>")}</div>
        ${option(
          "打击反馈",
          "feedback",
          ["静稳", "标准", "强烈"],
          view.feedback,
          [
            "保留受击与破防动作，减少命中停顿与镜头震动。",
            "命中时短暂停顿，镜头随重击轻震。",
            "加重命中停顿与震动，突出重击的落点。",
          ][view.feedback],
        )}
        ${option(
          "画面精度",
          "quality",
          ["流畅", "自动", "精细"],
          selected,
          [
            "降低渲染分辨率，让动作更流畅。",
            "根据设备和屏幕大小选择画面精度。",
            "保留盔甲与阴影细节，显卡支持时开启接触阴影和光晕。",
          ][selected],
        )}
        ${option(
          "配乐",
          "music",
          ["关闭", "轻柔", "适中", "响亮"],
          s.music,
          (s.music ? "当前曲目" : "配乐已关闭") + "　·　" + FrostMusic.titles[FrostMusic.theme(g, "menu")],
        )}
        <div class="rest-mods">
          <div class="rest-range" role="group" aria-label="视野远近">
            <button data-act="zoom:-1" aria-label="拉远视野" ${s.zoom <= 0.7001 ? "disabled" : ""}>−</button>
            <span>视野 ${Math.round(s.zoom * 100)}%</span>
            <button data-act="zoom:1" aria-label="拉近视野" ${s.zoom >= 1.4999 ? "disabled" : ""}>＋</button>
          </div>
          ${toggle("音效", "sound", s.sound)}
          ${toggle("战斗援助", "aid", s.saga.aid)}
        </div>
        <small class="rest-aid">战斗援助　承伤 −32%　伤害 +20%　·　星潮远航除外</small>
        <div class="rest-save">
          ${btn("save", icon("keep") + "保存进度", "", corrupt)}
          ${btn("backups", icon("files") + "存档管理")}
          ${btn("reset", showcase ? "还原体验" : "重新开始")}
        </div>
        ${warning ? stamp : `<small>${stamp}</small>`}
      </div>
    </div>`,
      true,
    );
    if (art === "dawn") {
      const img = document.getElementById("loadingVista").cloneNode(false);
      img.removeAttribute("id");
      document.getElementById("restView").append(img);
    }
    const name = document.getElementById("restName");
    name.textContent = FrostWrit.label(s);
    if (name.scrollWidth > name.clientWidth && name.clientWidth)
      name.style.fontSize =
        Math.max(
          13,
          Math.floor((parseFloat(getComputedStyle(name).fontSize) * name.clientWidth) / name.scrollWidth),
        ) + "px";
    frame(s);
  }
  function key(e, act) {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || e.code === "F11") return false;
    const nav = document.querySelectorAll("#interlude nav button");
    for (const item of nav) {
      const key = item.querySelector("kbd")?.textContent;
      if (!key || e.code !== (key.length === 1 ? "Key" + key : key)) continue;
      e.preventDefault();
      if (!e.repeat) act(item.dataset.act);
      return true;
    }
    const step = e.code === "ArrowLeft" ? -1 : e.code === "ArrowRight" ? 1 : 0;
    const group = step && e.target.closest?.(".rest-selection");
    if (!group) return false;
    e.preventDefault();
    if (!e.repeat) {
      const options = Array.from(group.querySelectorAll("button"));
      const next = (options.indexOf(e.target) + step + options.length) % options.length;
      act(options[next].dataset.act);
      document
        .querySelector('#interlude [data-act="' + options[next].dataset.act + '"]')
        ?.focus({ preventScroll: true });
    }
    return true;
  }
  return { open, frame, place, key };
})();
