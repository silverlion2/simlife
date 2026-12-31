"use strict";
// The boat shares one chart with the walker. A bank is a transit point,
// never a scene change. The last catch stays readable on the quiet water.
const FrostWatersUI = (() => {
  const E = FrostEstuary,
    { A, S, harbor } = E,
    M = FrostFishmarket,
    O = FrostOutlands,
    R = O.R,
    C = FrostReachChart;
  const { min, max, ceil, round } = Math;
  const svg = (path) =>
    `<svg viewBox="0 0 26 24" width="26" height="24" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="1.6" stroke="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
  const fin = svg("M2 12Q8 2 19 11l5-4v10l-5-4Q8 22 2 12Zm6-3q3 3 0 6M5.5 12h.2M10 7l3-3 2 4m-4 9 3 3 1-4");
  const skiff = svg("M2 13h22l-4 5H6zM9 13l7-9M13 4h3v3M2 21q3-2 6 0t6 0 6 0h4");
  const pier = svg(
    "M13 2a3 3 0 1 0 .01 0M13 8v14M8 11h10M3 13l-1 4 4-2m17-2 1 4-4-2M3 14q2 7 10 8 8-1 10-8"
  );
  const tints = ["#ce9b69", "#5caeaa", "#d47854", "#d4b866"];
  const fish = (g, p) => A.species[A.fishAt(g, p)];
  const closest = (g, p) => A.sites.slice().sort((x, y) => R.gap(p, x) - R.gap(p, y));
  const count = (s) => s.shoals.best.filter(Boolean).length;
  const idp = (q) => (Number.isInteger(q?.id) ? q.id : -1);
  const side = (v) => (v.rare ? "洄游" : "常见");
  const swap = (el, text) => {
    if (el.textContent !== text) el.textContent = text;
  };
  function open(g, u) {
    const afloat = !!g.range.skiff;
    const pair = afloat ? null : E.landing(g);
    const start = pair?.water || g.h;
    const dest = g.range.course || (M.near(g) ? harbor : E.nearest(g, start));
    u.sea = { pair, start, dest, tab: 0, focus: g.s.shoals.paint, feedback: "" };
  }
  function select(g, b, p) {
    b.dest = p;
    b.tab = 0;
    b.feedback = "";
  }
  function marker(g, b) {
    // Keep outer coast markers entirely clickable within the frame.
    const pins = C.labels(
      g,
      [...A.sites, harbor].map((p) => ({ p }))
    );
    const port = pins[A.sites.length];
    return (
      C.leaders(pins) +
      `<button class="rw-pin ws-pier" data-act="rwPort" aria-pressed="${b.dest === harbor}" title="霜港渔市 · 交货、换货与鱼拓　G" aria-label="霜港渔市" style="left:${(port.x / C.width) * 100}%;top:${(port.y / C.height) * 100}%">${pier}</button>` +
      A.sites
        .map((p, i) => {
          const v = fish(g, p);
          const { x, y: z } = pins[i];
          const text = p.name + " · " + v.name + (E.visited(g.s, p.id) ? " · 已钓获" : "");
          return `<button class="rw-pin rw-school${v.rare ? " star" : ""}${E.visited(g.s, p.id) ? " visited" : ""}" data-act="rwPool:${p.id}" aria-pressed="${idp(b.dest) === p.id}" title="${text}" aria-label="${text}" style="left:${min(97, max(3, (x / C.width) * 100))}%;top:${min(96.4, max(3.6, (z / C.height) * 100))}%">${fin}</button>`;
        })
        .join("")
    );
  }
  function wardrobe(g, b) {
    const s = g.s;
    const rows = A.species
      .map((f, i) => {
        const cm = s.shoals.best[i];
        return `<button class="ws-entry" data-act="rwSpecies:${i}" title="寻找有这种鱼的钓点">
       ${fin}<span>${f.name}</span><b>${cm ? cm + " 厘米" : "未钓获"}</b><i>›</i></button>`;
      })
      .join("");
    return `<div class="ws-log"><header><strong>个人纪录</strong><span>${count(s)}/7 种　共 ${s.shoals.count} 尾</span></header>
     <div class="ws-species">${rows}</div>
     <header class="ws-paint"><strong>船漆</strong><span>${E.paints[s.shoals.paint]}　·　已使用</span></header>
     <div class="ws-chips">${E.paints.map((n, i) => `<button title="${E.needs[i]}" style="--chip:${tints[i]}" class="ws-chip" aria-pressed="${s.shoals.paint === i}" data-act="rwPaint:${i}">${n}${A.unlocked(s, i) ? "" : " ◇"}</button>`).join("")}</div>
     <p>${b.feedback || "点鱼名追踪钓点，点色卡更换船漆。"}</p></div>`;
  }
  const words = (g, p) =>
    !p
      ? "点击水面选目的地。靠近岸边可以下船。"
      : fish(g, p).rare
        ? "星冠鲟随晨昏洄游。每个时段，河上与外海各有一处金色鱼群。"
        : "把船停在水波旁，按下钓鱼键抛竿。鱼冲刺时松线，能钓起更大的鱼。";
  function panel(g, u, { title, btn, refresh }) {
    const b = u.sea;
    if (!b) return;
    const { dest: q, pair, start } = b,
      s = g.s,
      r = g.range,
      aboard = !!r.skiff;
    const p = E.school(g, idp(q)),
      f = p && fish(g, p);
    const port = q === harbor;
    const here = port && M.near(g);
    const gap = R.gap(start, q);
    const route = [start, ...S.path(start, q)];
    const path = aboard ? route : pair ? [g.h, ...O.B.path(g.h, pair.land), ...route] : [];
    const trip = ceil(route.reduce((sum, a, i) => (i ? sum + R.gap(a, route[i - 1]) : 0), 0));
    const reach = aboard && p && A.near(g) === p;
    const rare = closest(g, start).filter((l) => fish(g, l).rare);
    const where = rare.find((l) => l !== p) || rare[0];
    const valid = aboard || !!pair;
    const enabled = valid && !r.angling && !r.anger;
    const direct = aboard || (!!pair && R.gap(g.h, pair.land) < 0.85);
    const desc = valid
      ? (!direct ? "岸边 " + ceil(R.gap(g.h, pair.land)) + " 米　·　" : "") +
        "水路 " +
        (trip || ceil(gap)) +
        " 米"
      : "附近没有合适的下水处。";
    const primary = here
      ? btn("rwFishMarket", "靠港交货　↵", "primary mh-default", !enabled)
      : reach
        ? btn("rwLine", "抛竿　↵", "primary mh-default", !enabled)
        : btn(
            "rwLaunch",
            aboard ? "划船前往　↵" : direct ? "放舟出发　↵" : "前往岸边　↵",
            "primary mh-default",
            !enabled
          );
    const portText = here
      ? "靠港看鱼拓、存鱼或换货。按 Esc 继续划船。"
      : !aboard && !direct
        ? "到岸边按 Enter 放舟，到南湾再按 Enter 进渔市。"
        : "把渔获送回城里，或者趁船商在港，用鱼换货。到港按 Enter。";
    const beside = `<div class="rw-vista ${port ? "rw-port ws-harbor" : "rw-cape"}"><div><small>${O.phases[O.phase(r.sun)]}　·　${port ? "鱼篓　" + M.count(s) + " / 7" : p ? side(f) + "　" + f.name : "自由划行"}</small>
      <h2>${port ? pier : p ? fin : skiff}${port ? harbor.name : p ? p.name : "自选水面"}</h2></div></div>
      <section class="rw-entry"><b>${here ? "已到南湾 · 靠近栈桥" : desc}</b>
      <p>${b.feedback || (r.angling ? "正在垂钓。先收线或按 Esc 收竿，再改航。" : r.anger ? "先离开战斗再登船。" : port ? portText : !aboard && !direct ? "到达岸边后按 Enter 放舟，沿航线划向钓点。按方向键可以随时接管。" : words(g, p))}</p>
      <div class="rw-choose">${primary}${
        aboard ? btn("rwDock", "就近上岸", "rw-warp", !E.bank(g)) : btn("rwDry", "陆路地图")
      }</div></section>
      <button class="ws-news" data-act="rwPool:${where.id}" title="标出洄游地点">${fin}<span><b>星冠鲟 · ${where.name}</b>下个时段换一片水域</span><i>›</i></button>
      <div class="rw-bottom ws-summary"><span>钓点 ${A.where(s)}/16</span><span>鱼种 ${count(s)}/7</span>
      <span>${E.paints[s.shoals.paint]}</span></div>`;
    title(
      "霜港水路",
      `<div class="rw-spread ws-book"><div class="rw-chart">
      <canvas width="${C.width}" height="${C.height}" aria-label="选择水面或钓点"></canvas>
      ${marker(g, b)}<span class="rw-edge"></span></div>
      <aside><nav class="rw-filter" aria-label="水路手记">
        <button data-act="rwTides" aria-pressed="${!b.tab}">${skiff} 航线</button>
        <button data-act="rwTrophy" aria-pressed="${!!b.tab}">${fin} 鱼谱与船漆</button></nav>
      ${b.tab ? wardrobe(g, b) : beside}</aside></div>
      <footer class="rw-help"><span>点水面选路　← → 切换钓点</span>
      ${btn("rwPort", "渔市　G" + (M.count(s) ? "　·　" + M.count(s) : ""), "ws-pier-key")}
      ${aboard ? btn("rwBeach", "返回下水处", "", !!r.angling) : b.tab ? btn("rwDry", "陆路地图") : ""}
      ${r.skiff?.goal ? btn("rwStopBoat", "停船") : ""}
      ${btn("home", "回港")}${btn("close", "收起地图　M")}</footer>`,
      true
    );
    const canvas = document.querySelector(".rw-chart canvas");
    C.draw(canvas, g, { type: "sea" }, { path });
    const c = canvas.getContext("2d");
    if (pair) {
      const [x, z] = C.at(pair.land);
      c.lineWidth = 3;
      c.strokeStyle = "#c5edd6";
      c.fillStyle = "#175654";
      c.beginPath();
      c.arc(x, z, 13, 0, 2 * Math.PI);
      c.fill();
      c.stroke();
    }
    if (!p && !port) {
      const [x, z] = C.at(q);
      c.lineWidth = 4;
      c.strokeStyle = "#ffdd84";
      c.beginPath();
      c.arc(x, z, 13, 0, 2 * Math.PI);
      c.stroke();
    }
    canvas.onclick = (e) => {
      const rc = canvas.getBoundingClientRect();
      const point = C.toWorld((e.clientX - rc.left) / rc.width, (e.clientY - rc.top) / rc.height);
      const dest = S.fit(point);
      if (dest) select(g, b, dest);
      else {
        b.feedback = "这里是陆地。请选择河面或沿岸的海面。";
        b.tab = 0;
      }
      refresh();
    };
  }
  function act(g, u, cmd, n, api) {
    const { screen, close, save, refresh, hud, say, show } = api;
    const r = g.range,
      b = u.sea;
    if (!r || g.result) return;
    const afloat = !!r.skiff;
    if (cmd === "rwWater" && screen === "roam") {
      open(g, u);
      return refresh();
    }
    if (cmd === "rwLaunch" && (!screen || (screen === "roam" && b))) {
      if (!screen && !afloat && E.launch(g)) return hud();
      if (screen) {
        const ok = afloat ? E.sail(g, b.dest) : E.approach(g, b.pair, b.dest);
        if (ok) return close();
        b.feedback = afloat
          ? "这段水路暂时无法通过，试试附近的水面。"
          : "先收起武器、走到开阔的岸边，再放舟。";
        return refresh();
      }
      say("离开战斗，靠近开阔的岸边，避开桥面。");
      return;
    }
    if (!screen || (screen === "roam" && b)) {
      if (cmd === "rwFishMarket" && M.near(g)) return show("fishmarket");
      if (cmd === "rwDock" || cmd === "rwBeach") {
        if (!E.land(g, cmd === "rwBeach")) return say("靠近一段没有桥墩的岸边。按 M 也能回到下水处。");
        save();
        if (screen) return close();
        return hud();
      }
      if (cmd === "rwLine") {
        if (!afloat) return;
        if (screen) close();
        if (E.cast(g)) A.release(g);
        else if (!g.range.angling) say("靠近水面上泛起的鱼群再抛竿。");
        return hud();
      }
      if (cmd === "rwReelIn") {
        A.cancel(g);
        return hud();
      }
    }
    if (screen !== "roam" || !b) return;
    switch (cmd) {
      case "rwDry":
        if (!afloat) u.sea = null;
        break;
      case "rwStopBoat":
        E.stop(g);
        return close();
      case "rwPort":
        if (M.near(g)) return show("fishmarket");
        select(g, b, harbor);
        break;
      case "rwPool": {
        const p = E.school(g, n);
        if (p) select(g, b, p);
        break;
      }
      case "rwTrophy":
        b.feedback = "";
        b.tab = 1;
        break;
      case "rwTides":
        b.feedback = "";
        b.tab = 0;
        break;
      case "rwSpecies": {
        const p = closest(g, b.start).find((l) => A.fishAt(g, l) === n);
        if (p) select(g, b, p);
        else b.feedback = "暂时游往外海。换个时辰再找找。";
        break;
      }
      case "rwPaint": {
        b.focus = n;
        if (E.paint(g, n)) {
          save();
          b.feedback = "已换上" + E.paints[n] + "船漆。";
        } else b.feedback = E.needs[n] ? E.needs[n] + "后就能换上" + E.paints[n] + "。" : "";
        break;
      }
      default:
        return;
    }
    refresh();
  }
  function key(g, b, e, act) {
    if (e.altKey || e.metaKey || e.ctrlKey) return false;
    const k = e.code;
    if (!b && k !== "KeyH") return false;
    if (k === "KeyH") {
      e.preventDefault();
      if (!e.repeat) act(!b ? "rwWater" : !g.range.skiff ? "rwDry" : b.tab ? "rwTides" : "rwTrophy");
      return true;
    }
    if (k === "ArrowRight" || k === "ArrowLeft") {
      e.preventDefault();
      const id = idp(b.dest),
        n = A.sites.length;
      act("rwPool:" + (id < 0 ? 0 : (id + (k === "ArrowLeft" ? -1 : 1) + n) % n));
      return true;
    }
    if (k === "KeyG" && !e.shiftKey) {
      e.preventDefault();
      if (!e.repeat) act("rwPort");
      return true;
    }
    if (k === "KeyB") {
      e.preventDefault();
      return true;
    }
    return false;
  }
  function near(g, $) {
    const bank = E.bank(g),
      r = g.range;
    const button = $("#roamLaunch");
    button.hidden = !bank || !!r.skiff;
    if (button.hidden) return false;
    const ready = !!(r.course && r.berth);
    button.querySelector("kbd").hidden = !!O.spot(g);
    swap(button.querySelector("b"), ready ? "放舟出发" : "放舟");
    return ready;
  }
  function hud(g, $) {
    const r = g.range,
      a = r.angling,
      b = r.skiff;
    const guide = $("#roamGuide"),
      info = $("#boatInfo"),
      name = $("#boatTitle"),
      action = $("#boatFish");
    const dock = E.bank(g);
    const port = M.near(g);
    const pool = a ? A.sites[a.site] : A.near(g);
    const goal = r.course;
    const nearest = pool || E.nearest(g);
    const reach = !!pool;
    const station = port ? harbor.name : reach ? pool.name : goal?.name || "沿岸水路";
    const fishing = a && a.phase !== "show";
    const record = a?.result;
    const status =
      a?.phase === "fight"
        ? a.brake > 0
          ? "线太紧，放线中"
          : a.rush
            ? "鱼在冲刺，松线"
            : "按住收线"
        : a?.phase === "bite"
          ? "咬钩了，按住收线"
          : a?.phase === "wait"
            ? "看浮漂，等咬钩"
            : a?.phase === "lift"
              ? "提竿"
              : record
                ? (record.best ? "新纪录" : "已钓起") + " · " + record.cm + " 厘米"
                : a
                  ? "抛竿"
                  : reach
                    ? "抛竿"
                    : b.cover
                      ? "穿桥中"
                      : b.goal
                        ? "沿航线划行"
                        : "点击水面划行";
    const sub = a
      ? record
        ? (record.clean ? "控线平稳　" : "") +
          "金币 +" +
          record.gain[4] +
          (record.gain[2] ? "　符文 +1" : "")
        : a.phase === "fight"
          ? "青色收线　·　红色拉力"
          : "按住可自动收线，松开也不会脱钩"
      : reach
        ? "鱼群就在船边"
        : b.goal
          ? "方向键接管　·　靠近岸边按 Enter"
          : "按 M 选钓点　·　靠近岸边按 Enter";
    swap(name, port ? "霜港渔市　·　南湾" : record ? A.species[record.fish].name + "　" + status : status);
    const note = port
      ? "带着 " + M.count(g.s) + " 尾鱼　·　交货、换货、拓印"
      : record && record.kept
        ? sub + "　已入篓"
        : !a && !reach && !b.goal && M.count(g.s)
          ? "M → G　渔市交货　·　Enter 上岸"
          : sub;
    swap(info, note);
    swap(guide.querySelector("strong"), station);
    const d = goal ? ceil(R.gap(g.h, goal)) : ceil(R.gap(g.h, nearest));
    swap(
      guide.querySelector("span"),
      port
        ? "栈桥　·　Enter 靠港"
        : reach
          ? (a ? A.species[a.fish] : fish(g, pool)).name + "　·　鱼群"
          : (goal ? "航线" : "附近钓点") + "　" + d + " 米"
    );
    $("#boatDock").hidden = port || !dock;
    $("#boatMarket").hidden = !port;
    action.hidden = !reach;
    swap(action.querySelector("b"), record ? "继续" : a ? "收线" : "钓鱼");
    $("#boatStop").hidden = !a;
    const lines = $("#boatBars");
    lines.hidden = a?.phase !== "fight";
    if (!lines.hidden) {
      lines.style.setProperty("--pull", round(a.progress * 100) + "%");
      lines.style.setProperty("--strain", round(a.tension * 100) + "%");
    }
    $("#boatHud").classList.toggle("ws-rush", !!(a?.rush || a?.brake));
    $("#boatHud").classList.toggle("ws-bite", a?.phase === "bite" || !!record);
    return {
      region: port ? "南湾" : reach ? pool.name : R.regions[r.region] + " · 水路",
      info:
        r.banner > 0 && r.name !== R.regions[r.region]
          ? r.name
          : fishing
            ? "Esc 收竿　·　" + status
            : O.phases[O.phase(r.sun)] + "　·　钓获 " + A.where(g.s) + "/16 处",
    };
  }
  return { open, act, panel, near, key, hud };
})();
