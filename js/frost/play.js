"use strict";
(async () => {
  const $ = (q) => document.querySelector(q);
  const {
    resources,
    plans,
    jobs,
    zones,
    skills,
    plots,
    tiers,
    relics,
    slots,
    gearName,
    statText,
    power,
    clamp,
  } = Frost;
  const showcase = document.getElementById("showcaseProfile");
  const key = showcase ? "simlife.frost.showcase.v1" : "simlife.frost.v1";
  function newCampaign(now) {
    if (!showcase) return Frost.initial(now);
    const profile = Frost.load(showcase.textContent, now);
    profile.time = now;
    return profile;
  }
  const icon = (i) =>
    `<i class="art" style="--x:${((i % 4) * 100) / 3}%;--y:${(Math.floor(i / 4) * 100) / 3}%"></i>`;
  const btn = (act, label, cls = "", disabled = false) =>
    `<button data-act="${act}" class="${cls}" ${disabled ? "disabled" : ""}>${label}</button>`;
  const resource = (i) =>
    `<svg class="resource" aria-hidden="true" viewBox="0 0 32 32"><use href="#stock${i}"/></svg>`;
  const portrait = (id) => `<canvas data-boss="${id}" width="600" height="544" aria-hidden="true"></canvas>`;
  const maquette = (id, site = -1) =>
    `<canvas data-plan="${id}" data-site="${site}" width="192" height="192" aria-hidden="true"></canvas>`;
  const pay = (cost) =>
    cost
      .map((n, i) => (n ? `<span class="${n > s.stock[i] ? "warning" : ""}">${resources[i]} ${n}</span>` : ""))
      .filter(Boolean)
      .join("　");
  const value = (x) => (x > 99999 ? (x / 1e4).toFixed(1) + "万" : x);
  const row = (html, action, img = "") => `<div class="row">${img}<div>${html}</div>${action}</div>`;
  const nav = [
    ["bag", "背包", 14, "I"],
    ["book", "技能", 15, "K"],
    ["forge", "锻造", 13, "U"],
    ["build", "城建", 12, "B"],
  ];
  const el = {
    hud: $("#hud"),
    veil: $("#veil"),
    content: $("#content"),
    world: $("#world"),
    win: $("#window"),
    tip: $("#tip"),
  };
  let s,
    game,
    view,
    audio,
    toastTimer,
    corrupt = false,
    storageError = false,
    screen = "",
    site = -1,
    design = {},
    rank = 1;
  let miniTime = 0,
    waveIntro = "";
  let last = performance.now(),
    saved = 0,
    hudTime = 0,
    atlasTime = 0,
    selected = 0,
    tab = 0;
  const keys = new Set();
  let stick = null,
    held = -1;
  function say(text, duration = 2450) {
    $("#notice").textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#notice").textContent = ""), duration);
  }
  function audioOn() {
    if (!s.sound || !window.AudioContext) return;
    if (!audio) audio = new AudioContext();
    if (audio.state === "suspended") audio.resume();
  }
  function note(freq, end, duration = 0.16, type = "sine", volume = 0.048, delay = 0) {
    if (!s.sound || !audio) return;
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + duration);
  }
  function chime() {
    [392, 587, 784, 988].forEach((n, i) => note(n, n, 0.52, "sine", 0.055, 0.09 * i));
  }
  function save() {
    if (corrupt) return false;
    try {
      localStorage.setItem(key, JSON.stringify(s));
      return true;
    } catch {
      if (!storageError) say("浏览器无法存档，进度仅在本次有效");
      storageError = true;
      return false;
    }
  }
  function event(type, p) {
    view?.event(type, p);
    switch (type) {
      case "text":
        say(p);
        break;
      case "wave":
        waveIntro = p === 3 ? zones[game.zone].boss + " 苏醒了" : "第 " + p + " 波 · 清除守卫";
        note(94, 42, 0.75, "triangle", 0.14);
        break;
      case "cast":
        note(
          [350, 840, 160, 510, 630, 630][p.i],
          p.i === 5 ? 840 : 49,
          0.27,
          p.i === 3 ? "sawtooth" : "triangle",
          0.08,
        );
        break;
      case "hit":
        note(174, 45, 0.14, "triangle", 0.09);
        break;
      case "hurt":
        note(100, 36, 0.22, "sawtooth", 0.065);
        $("#shade").animate?.([{ boxShadow: "inset 0 0 90px 24px #c91216bc" }, { boxShadow: "none" }], 300);
        break;
      case "level":
        say("升至 " + p + " 级 · 获得技能点");
        chime();
        break;
      case "loot":
        note(730, 960);
        say("拾取　" + p.name);
        break;
      case "supply":
        if (screen) wallet();
        break;
      case "end":
        if (p === "victory") chime();
        else note(180, 36, 0.96);
        save();
        break;
    }
  }
  function wallet() {
    $("#wallet").innerHTML =
      screen && ["bag", "forge", "lot", "design", "party", "gates", "city"].includes(screen)
        ? s.stock
            .map(
              (n, i) =>
                `<span title="${resources[i]} ${n}">${resource(i)}<span>${resources[i]}</span> <b>${value(n)}</b></span>`,
            )
            .join("")
        : "";
  }
  function title(str, html, wide = false, closable = true) {
    view.clearStudio();
    el.win.classList.toggle("wide", wide);
    $("#title").textContent = str;
    $("#close").hidden = !closable;
    el.win.dataset.page = screen;
    el.content.innerHTML = html;
    for (const tile of el.content.querySelectorAll("canvas[data-boss],canvas[data-plan]")) view.miniature(tile);
    wallet();
  }
  function stats() {
    const a = game.attributes;
    return `<p class="center">攻击 ${a.attack}　生命 ${a.hp}　暴击 ${(a.crit * 100).toFixed(1)}%　移速 ${a.speed.toFixed(1)}</p>`;
  }
  function gear(g) {
    return `${icon(8 + g.slot)}<div><b class="t${g.tier}">${gearName(g)}</b><small>${tiers[g.tier]} · ${statText(g.slot, power(g))}${g.bonus ? "<br>" + statText(g.attr, g.bonus) : ""}${g.tier === 3 ? "<br>✦ " + relics[g.slot] : ""}</small></div>`;
  }
  const detailTools = `<button class="expand loupe" data-act="examine" aria-label="放大模型" title="放大模型" aria-pressed="false">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
    </svg>
  </button>
  <div class="studio-tools">
    <button data-act="detail:-1" aria-label="缩小模型">−</button>
    <button data-act="detail:0" aria-label="还原模型视野"><output>100%</output></button>
    <button data-act="detail:1" aria-label="放大模型细节">＋</button>
  </div>`;
  function bag() {
    const tabs = `<div class="tabs">${btn("tab:0", "穿戴中", !tab ? "active" : "")}${btn("tab:1", `战利品  ${s.bag.length}/36`, tab ? "active" : "")}</div>`;
    const items = tab ? s.bag : s.equip;
    const grid = items
      .map((g, i) => btn("select:" + i, gear(g), "tile" + (selected === i ? " active" : "")))
      .join("");
    const g = items[selected];
    const preview = s.equip.slice();
    let actions = "";
    if (g && tab) {
      preview[g.slot] = g;
      actions =
        '<div class="comparison"><div><small>已穿戴</small>' +
        row(gear(s.equip[g.slot]), "") +
        "</div><div><small>试穿预览</small>" +
        row(gear(g), "") +
        "</div></div>" +
        '<div class="pair">' +
        btn("wear:" + selected, "确认穿戴", "primary") +
        btn("scrap:" + selected, "分解为铁矿与金币") +
        "</div>";
    } else if (!tab) actions = btn("forge", "前往铁匠铺", "cta", !game.town);
    title(
      "骑士行装",
      `<div class="display-case">
       <section class="showpiece">${detailTools}
       <canvas id="mannequin" width="866" height="928" tabindex="0" aria-label="装备预览，拖动或使用方向键旋转"></canvas>
       <div class="rotate"><button data-act="spin:-1" aria-label="向左旋转骑士">↶</button><span>${tab && g ? "试穿 · 拖动查看" : "拖动查看装备"}</span><button data-act="spin:1" aria-label="向右旋转骑士">↷</button></div>
       </section><div class="gear-list">` +
        stats() +
        `<small class="center">等级 ${s.level} · 经验 ${s.xp} / ${game.next} · 击杀 ${s.kills}</small>` +
        tabs +
        actions +
        (grid
          ? `<div class="grid">${grid}</div>`
          : '<p class="center">尚未获得战利品，通关 3D 秘境可获得随机装备。</p>') +
        (tab
          ? "<small>背包满时优先分解较低品质的未强化装备。没有合适的旧装备时，新掉落会自动分解。</small>"
          : "") +
        "</div></div>",
      true,
    );
    view.preview($("#mannequin"), null, preview);
  }
  function forge() {
    title(
      "霜港铁匠铺",
      stats() +
        `<p class="center">强化上限 +${game.forgeLimit}　·　扩建铁匠铺可提高上限</p>` +
        s.equip
          .map((g, i) =>
            row(
              `<b class="t${g.tier}">${gearName(g)}</b><small>${statText(i, power(g))} → ${statText(i, power(g) + 3)}</small>` +
                (g.plus < game.forgeLimit ? `<small>${pay(game.forgeCost(g))}</small>` : ""),
              btn(
                "upgradeGear:" + i,
                g.plus < game.forgeLimit ? "强化" : "已满",
                "primary",
                g.plus >= game.forgeLimit,
              ),
              icon(8 + i),
            ),
          )
          .join("") +
        `<small>远征获得铁矿、符文与金币。强化 +3 起还需要 3D 首领掉落的魂核。</small>` +
        btn("build", "规划城镇", "cta"),
    );
  }
  function book() {
    title(
      "骑士战技",
      `<p class="center">可用技能点　${s.points}　·　每级提升 16% 技能伤害</p>` +
        skills
          .map((sk, i) =>
            row(
              `<b>${sk.name}　${sk.key}</b><small>${sk.desc}</small><small>冷却 ${sk.cd} 秒 · 消耗 ${sk.cost} 魔力</small>`,
              i < 4
                ? btn("learn:" + i, "等级 " + s.talents[i] + " ＋", "", !s.points || s.talents[i] >= 8)
                : "",
              icon(1 + i),
            ),
          )
          .join(""),
    );
  }
  function gates() {
    const max = 1 + Math.max(...s.wins);
    title(
      "秘境之门",
      `<div class="choice difficulty">${btn("rank:-1", "−", "", rank <= 1)} <b>难度 · 第 ${rank} 阶</b> ${btn("rank:1", "＋", "", rank >= max)}</div>
      <div class="guardians">${zones
        .map((z, i) => {
          const locked = (i > 0 && !s.wins[i - 1]) || rank > 1 + s.wins[i];
          return `<section class="guardian ${locked ? "locked" : ""}" style="--aura:${z.color}">
              <div class="effigy">${portrait(i)}</div>
              <div class="lore"><h3>${z.name}</h3><b>${z.boss}</b><small>${z.note}</small>
              <small>推荐 Lv.${z.lv + rank - 1}　·　已通关 ${s.wins[i]} 次</small>
              <div class="prize">${resource(3)} 魂核 × ${(i + 1) * rank}</div></div>
              ${btn("enter:" + i, locked ? "未解锁" : "进入 3D", "primary", locked)}
            </section>`;
        })
        .join("")}</div>
      <small>击败两波守卫和首领，收集装备与魂核。首次通关解锁下一座秘境和更高难度。横版小队会继续远征。</small>`,
      true,
    );
  }
  function party() {
    title(
      "横版远征",
      `<div class="theater">
      <canvas id="partyStage" width="1800" height="720" aria-label="横版小队自动战斗"></canvas>
      <button class="expand" data-act="expand" aria-label="放大远征画面" aria-pressed="false" title="放大远征画面">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
        </svg>
      </button></div>
      <div class="tabs">${jobs.map((j, i) => btn("route:" + i, j.name, s.route === i ? "active" : "")).join("")}</div>
      <p class="center">每 ${game.period.toFixed(1)} 秒　${pay(game.yield)}</p>
      <div class="pair">${btn("pauseParty", s.paused ? "继续远征" : "小队休整")}${btn("recruit", "小队 Lv." + s.party + (s.party < 12 ? "　训练<small>" + pay(game.recruitCost) + "</small>" : "　已满"), "primary", s.party >= 12)}</div>
      ${btn("toggleMini", s.mini ? "关闭画中画" : "打开画中画", "cta")}
      <p>小队独立作战，关闭窗口或进入 3D 秘境后仍会自动收取奖励。每 5 战额外获得 1 枚符文，离线结算最多 8 小时。切换路线从下一场完整战斗开始计时。</p>`,
      true,
    );
    Expedition($("#partyStage"), s);
  }
  function city() {
    title(
      "城镇总览",
      `<p>议事厅 Lv.${game.hall}　工人 ${game.workers}/${game.population}　已建 ${s.buildings.length} / ${plots.filter((p) => p.need <= game.hall).length}</p>
      <small>每次小队胜利　${pay(game.yield)}</small>
      ${s.buildings.map((b) => row(`<b>${plans[b.type].name}　Lv.${b.level}</b><small>${plans[b.type].effect}</small>`, btn("lot:" + b.site, "管理"), maquette(b.type, b.site))).join("")}
      ${btn("build", "选择地块", "cta primary")}`,
    );
  }
  function lot() {
    const b = s.buildings.find((b) => b.site === site);
    if (!b) {
      title(
        "新建建筑",
        `<p>空闲工人 ${game.population - game.workers} 人 · 民居以外的建筑各需 2 人</p><div class="grid">${plans
          .slice(1)
          .map((p, i) =>
            btn(
              "plan:" + (i + 1),
              maquette(i + 1) + `<div>${p.name}<small>${p.effect}</small><small>${pay(p.cost)}</small></div>`,
              "plot-plan",
            ),
          )
          .join("")}</div>`,
        true,
      );
    } else {
      const p = plans[b.type];
      title(
        p.name + "　Lv." + b.level,
        `<div class="center"><p>${p.effect}</p><p>${b.level < 4 ? "升级需要　" + pay(game.upgradeCost(b)) : "已达最高等级"}</p></div>
        ${btn("upgradeSite", "升级建筑", "primary cta", b.level >= 4)}
        <div class="pair" style="margin-top:10px">${btn("remodel", "改造外观")}${b.type ? btn("remove", "拆除建筑") : ""}</div>
        ${btn("city", "查看全部建筑", "cta")}`,
      );
    }
  }
  function designPanel() {
    const p = plans[design.type],
      exists = s.buildings.some((b) => b.site === site);
    title(
      "设计" + p.name,
      `<div class="display-case design-case"><section class="showpiece">${detailTools}<canvas id="blueprint" tabindex="0" width="884" height="876" aria-label="三维建筑预览，拖动或按方向键旋转"></canvas><div class="rotate"><button data-act="spin:-1" aria-label="向左观察">↶</button><span>拖动环视</span><button data-act="spin:1" aria-label="向右观察">↷</button></div></section><div class="center"><h3>屋顶配色</h3><div class="choice">${[
        "赤陶",
        "靛蓝",
        "铜绿",
        "暮紫",
      ]
        .map(
          (n, i) =>
            `<button data-act="skin:${i}" aria-label="${n}" style="background:#${Art.roofs[i].toString(16)}" class="swatch ${design.skin === i ? "active" : ""}"></button>`,
        )
        .join("")}</div>
      <h3>立面样式</h3><div class="tabs">${["木筋山墙", "石砌尖塔", "悬旗砖楼"].map((n, i) => btn("style:" + i, n, design.style === i ? "active" : "")).join("")}</div>
      <h3>侧墙外饰</h3><div class="tabs">${["素墙", "花窗", "雨棚", "旗灯"].map((n, i) => btn("ornament:" + i, n, (design.ornament ?? 0) === i ? "active" : "")).join("")}</div>
      <h3>建筑朝向</h3><div class="choice">${btn("turn:-1", "↶ 左转")} 朝向 ${design.turn * 90}° ${btn("turn:1", "右转 ↷")}</div>
      <p>${exists ? "外观改造不消耗资源" : pay(p.cost)}</p>${btn("construct", exists ? "保存改造" : "确认建造", "cta primary")}</div></div>`,
      true,
    );
    view.preview($("#blueprint"), { level: 1, ...design, site });
  }
  function result() {
    const win = game.result === "victory",
      m = game.summary;
    title(
      win ? "秘境净化" : "战斗失利",
      `<div class="center outcome" style="--aura:${zones[game.zone].color}"><div class="effigy">${portrait(game.zone)}</div><h2>${zones[game.zone].name} · 第 ${game.rank} 阶</h2>
      <p>击杀 ${m.kills}　经验 +${m.xp}　金币 +${m.gold}　装备 +${m.gear}　魂核 +${m.core}</p>
      <p>${win ? (game.zone === 2 ? "霜港的钟声再次响起。更高阶的永夜试炼已经开放。" : "新的秘境与挑战阶位已经开启。") : "已拾取的物品都会保留。升级战技、强化装备后再试。"}</p>
      <div class="pair">${btn("retry", "再次挑战")}${btn("home", "返回霜港", "primary")}</div></div>`,
      false,
      false,
    );
  }
  function menu() {
    title(
      showcase ? "霜港 · 繁荣体验" : "烬誓 · 霜港",
      `<p class="center">3D 世界已暂停 · 横版远征${s.paused ? "休整中" : "独立计时"}</p>
      <div class="quality"><h3>画面精度</h3><div class="tabs">
      ${["流畅", "自动", "精细"].map((q, i) => btn("quality:" + i, q, ["fast", "auto", "fine"][i] === view.quality ? "active" : "")).join("")}
      </div><small>${view.quality === "fine" ? "优先保留盔甲、瓦片和阴影细节，适合高性能设备。" : view.quality === "fast" ? "减少渲染像素，优先保证动作流畅。" : "按设备和屏幕大小设定画面精度。"}</small></div>
      ${btn("close", "继续游戏", "primary cta")}<div class="grid">
      ${btn("sound", "音效　" + (s.sound ? "开" : "关"))}${btn("manual", "操作指南")}${btn("zoom:-1", "拉远视野")}${btn("zoom:1", "拉近视野")}${btn("save", "保存进度")}${btn("reset", showcase ? "还原体验" : "重新开始")}</div>
      <small>${showcase ? "体验版独立存档。还原后可重新游览起始的 18 栋建筑，不会改动正式角色。" : "本机自动保存城镇与角色。退出副本后，再次进入从第一波开始。旧版 SimLife 的存档独立保留。"}</small>`,
    );
  }
  function display() {
    switch (screen) {
      case "bag":
        bag();
        break;
      case "book":
        book();
        break;
      case "forge":
        forge();
        break;
      case "gates":
        gates();
        break;
      case "party":
        party();
        break;
      case "city":
        city();
        break;
      case "lot":
        lot();
        break;
      case "design":
        designPanel();
        break;
      case "result":
        result();
        break;
      case "menu":
        menu();
        break;
      case "leave":
        title(
          "离开秘境",
          `<p>已拾取的物品会保留，当前战斗进度将重置。</p><div class="pair">${btn("close", "继续战斗")}${btn("home", "返回霜港", "primary")}</div>`,
        );
        break;
      case "remove":
        title("拆除建筑", `<p>返还一半初始材料，升级投入无法返还。</p>${btn("demolish", "确认拆除", "cta")}`);
        break;
      case "reset":
        if (showcase) {
          title(
            "还原繁荣体验",
            `<p>将替换当前体验进度，恢复初次体验时的骑士与港城。正式存档不受影响。</p>${btn("erase", "确认还原体验", "cta")}`,
          );
          break;
        }
        title(
          "重新开始",
          `<p>将清空本机的霜港进度、城镇和装备。旧版存档不受影响。</p>${btn("erase", "确认清空霜港存档", "cta")}`,
        );
        break;
      case "manual":
        title(
          "操作指南",
          `<p>点击地面或 WASD 移动，触屏按住拖动。点击敌人自动追击，按住 J 连斩。Q 霜旋、E 天陨、R 雷链、空格疾步、F 喝药。走近光柱拾取物品，胜利后自动收取余下掉落。</p>
        <p>点击地图或按 M 选择秘境，T 回城。I 背包、K 战技、B 建城、U 锻造、P 横版远征、Esc 暂停。滚轮缩放。城建时按 V 进入观景，用左右方向键切换视角。点击或滚轮放大，拖动取景，按 0 复位，L 切换光照。「保存风景」可下载无界面的城市图片。</p>
        <p>小队持续带回资源。用魂核升级议事厅以扩大城界，多建民居为生产建筑提供人手。点击左侧任务领取奖励。</p>${btn("menu", "返回设置", "cta")}`,
        );
        break;
    }
  }
  function clearInput() {
    keys.clear();
    held = -1;
    stick = null;
    pan = null;
    $("#stick").style.display = "none";
    game.direction(0, 0);
    el.tip.hidden = true;
  }
  function close() {
    clearInput();
    view.clearStudio();
    el.win.classList.remove("expanded", "inspecting");
    screen = "";
    el.veil.hidden = true;
    el.content.innerHTML = "";
    el.hud.inert = false;
    $("#buildHud").inert = false;
    last = performance.now();
    save();
    hud();
  }
  const views = ["", "港城全景", "灯火长街", "东部船坞", "环岛远眺"];
  const skies = ["暮色", "晴昼", "月夜"];
  let pan = null;
  function cameraInfo() {
    const zoom = view.lens.mag;
    $("#magnification").textContent = Math.round(zoom * 100) + "%";
    $("#sky").textContent = skies[view.mood] + " ↻";
    el.world.style.cursor = view.vantage ? (zoom > 1 ? "grab" : "zoom-in") : "";
    $('#optics [data-act="lens:-1"]').disabled = zoom <= 1;
    $('#optics [data-act="lens:1"]').disabled = zoom >= 3;
  }
  function viewpoint(n) {
    pan = null;
    view.vantage = n;
    if (!n && view.mood) view.cityLight(0);
    view.adjustLens(1);
    $("#sight").textContent = n ? "返回地块" : "城市观景";
    $("#plotTip").hidden = !!n;
    $("#landmarks").hidden = !n;
    $("#cameraTools").hidden = !n;
    $("#lookout").textContent = views[n];
    cameraInfo();
  }
  async function photograph() {
    const button = $("#photograph");
    if (!view.vantage || button.disabled) return;
    button.disabled = true;
    button.textContent = "正在渲染";
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!view.vantage) return;
      const title = "霜港-" + views[view.vantage] + "-" + skies[view.mood] + ".png";
      const blob = await view.photograph();
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.download = title;
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      console.error(err);
      say("风景导出失败，请降低画质后重试");
    } finally {
      button.disabled = false;
      button.textContent = "保存风景";
    }
  }
  function buildMode(flag) {
    if (!game.town) return;
    view.build = flag;
    $("#game").classList.toggle("planning", flag);
    viewpoint(0);
    el.hud.hidden = flag;
    $("#buildHud").hidden = !flag;
    view.selected = -1;
    view.cameraStep(1);
    game.target = null;
    $("#cityStatus").textContent = "城镇总览　Lv." + game.hall;
    close();
  }
  function show(name) {
    if (name === "map") name = game.town ? "gates" : "leave";
    if (name === "quest") {
      if (game.claim()) {
        chime();
        say("任务完成 · 技能点 +1　获得城建物资");
        save();
        hud();
        return;
      }
      name = game.task[2];
    }
    if (!game.town && ["build", "forge", "gates"].includes(name)) {
      say("请先返回霜港");
      return;
    }
    if (name === "build") {
      buildMode(true);
      return;
    }
    if (name === "gates") rank = 1;
    if (name === "bag") {
      selected = 0;
      tab = s.bag.length ? 1 : 0;
    }
    clearInput();
    screen = name;
    el.veil.hidden = false;
    el.hud.inert = true;
    $("#buildHud").inert = true;
    display();
    el.content.scrollTop = 0;
    el.win.querySelector("button:not([hidden]):not([disabled])")?.focus({ preventScroll: true });
  }
  function changeScene() {
    view.build = false;
    view.reset();
    close();
  }
  function examine(active) {
    if (!view.inspection) return;
    el.win.classList.toggle("inspecting", active);
    const toggle = $(".loupe");
    toggle.setAttribute("aria-pressed", String(active));
    toggle.title = active ? "返回面板" : "放大模型";
    toggle.setAttribute("aria-label", toggle.title);
    el.content.scrollTop = 0;
    view.inspection.enlarge(active);
    (active ? $(".showpiece canvas") : toggle).focus({ preventScroll: true });
  }
  function expandParty(flag) {
    el.win.classList.toggle("expanded", flag);
    const toggle = $(".expand");
    toggle.setAttribute("aria-pressed", String(flag));
    toggle.title = flag ? "还原远征画面" : "放大远征画面";
    toggle.setAttribute("aria-label", toggle.title);
    el.content.scrollTop = 0;
    toggle.focus({ preventScroll: true });
  }
  function act(action) {
    const [cmd, param] = action.split(":"),
      n = Number(param);
    const building = s.buildings.find((b) => b.site === site);
    const top = el.content.scrollTop;
    switch (cmd) {
      case "close":
        if (!game.result) close();
        return;
      case "panorama":
        if (view.build) viewpoint(view.vantage ? 0 : 1);
        return;
      case "angle":
        if (view.vantage) {
          const count = views.length - 1;
          viewpoint(1 + ((view.vantage - 1 + n + count) % count));
        }
        return;
      case "light":
        if (view.vantage) {
          view.cityLight((view.mood + 1) % skies.length);
          cameraInfo();
        }
        return;
      case "lens":
        if (view.vantage) {
          if (n === 0) view.adjustLens(1);
          else view.zoomAt(0.25 * n);
          cameraInfo();
        }
        return;
      case "photograph":
        photograph();
        return;
      case "cancelBuild":
        buildMode(false);
        return;
      case "examine":
        examine(!el.win.classList.contains("inspecting"));
        return;
      case "detail":
        view.inspection?.magnify(n);
        return;
      case "spin":
        view.inspection?.turn((n * Math.PI) / 4);
        return;
      case "quality":
        view.qualityMode(n);
        break;
      case "upgradeGear":
        if (game.forge(n)) {
          view.dress();
          chime();
          say("装备强化成功");
        }
        break;
      case "tab":
        tab = n;
        selected = 0;
        break;
      case "select":
        selected = n;
        break;
      case "wear":
        selected = s.bag[n].slot;
        game.equip(n);
        tab = 0;
        view.dress();
        say("已更换装备");
        break;
      case "scrap":
        game.salvage(n);
        selected = 0;
        break;
      case "learn":
        if (game.learn(n)) chime();
        break;
      case "rank":
        rank += n;
        break;
      case "enter":
        if (game.enter(n, rank)) changeScene();
        return;
      case "retry": {
        const { zone, rank: level } = game;
        game.home();
        game.enter(zone, level);
        changeScene();
        return;
      }
      case "home":
        game.home();
        changeScene();
        return;
      case "route":
        if (n !== s.route) {
          s.tick = 0;
          s.route = n;
          say("已切换远征路线");
        }
        break;
      case "expand":
        expandParty(!el.win.classList.contains("expanded"));
        return;
      case "toggleMini":
        s.mini = !s.mini;
        close();
        return;
      case "pauseParty":
        s.paused = !s.paused;
        break;
      case "recruit":
        if (game.recruit()) chime();
        break;
      case "lot":
        site = n;
        view.selected = n;
        show("lot");
        return;
      case "plan":
        design = { type: n, style: 0, skin: plans[n].roof, turn: 0 };
        show("design");
        return;
      case "remodel":
        design = { ...building };
        show("design");
        return;
      case "skin":
        design.skin = n;
        break;
      case "ornament":
        design.ornament = n;
        break;
      case "style":
        design.style = n;
        break;
      case "turn":
        design.turn = (design.turn + n + 4) % 4;
        break;
      case "construct":
        if (building) Object.assign(building, design);
        else if (!game.build(site, design)) return;
        cityChange("建筑已落成");
        return;
      case "upgradeSite":
        if (game.upgrade(building)) cityChange("建筑升级成功");
        return;
      case "demolish":
        if (game.remove(building)) cityChange("已拆除并回收材料");
        return;
      case "zoom":
        s.zoom = clamp(s.zoom + 0.1 * n, 0.7, 1.5);
        say("视野 " + Math.round(s.zoom * 100) + "%");
        break;
      case "sound":
        s.sound = !s.sound;
        audioOn();
        if (s.sound) chime();
        break;
      case "save":
        say(save() ? "进度已保存在本机" : "无法保存，请检查本机存储");
        return;
      case "erase":
        corrupt = false;
        s = newCampaign(Date.now());
        game = new Frost.World(s, event);
        view.game = game;
        changeScene();
        if (showcase) tour();
        return;
      default:
        show(cmd);
        return;
    }
    save();
    display();
    el.content.scrollTop = top;
  }
  function cityChange(msg) {
    view.city();
    $("#cityStatus").textContent = "城镇总览　Lv." + game.hall;
    close();
    chime();
    say(msg);
  }
  function hud() {
    const h = game.h,
      a = game.attributes;
    $("#lv").textContent = s.level;
    for (const [id, n, m] of [
      ["health", h.hp, a.hp],
      ["mana", Math.floor(h.mp), 100],
    ]) {
      $("#" + id + " i").style.width = (n / m) * 100 + "%";
      $("#" + id + " span").textContent = n + " / " + m;
    }
    $("#xp i").style.width = Math.min(100, (s.xp / game.next) * 100) + "%";
    $("#objective").hidden = !game.town;
    $("#objective strong").textContent = game.task[0];
    $("#objective span").textContent = game.task[3] ? "已完成 · 点击领取奖励" : game.task[1];
    $("#objective").classList.toggle("ready", !!game.task[3]);
    const boss = game.enemies.find((e) => e.kind === 2);
    const meter = $("#bossMeter");
    meter.hidden = !boss;
    $("#place").classList.toggle("duel", !!boss);
    $("#place").classList.toggle("encounter", !game.town);
    const announcing = !game.town && game.intro > 0.02;
    let info = game.town
      ? showcase
        ? "繁荣体验"
        : "安全区"
      : announcing
        ? waveIntro
        : "第 " + game.rank + " 阶 · " + game.wave + " / 3";
    if (boss) {
      const ratio = clamp(boss.hp / boss.max, 0, 1),
        rage = ratio < Frost.enrageAt;
      meter.classList.toggle("rage", rage);
      meter.setAttribute("aria-valuemax", boss.max);
      meter.setAttribute("aria-valuenow", Math.max(0, boss.hp));
      meter.style.setProperty("--phase", Frost.enrageAt * 100 + "%");
      meter.querySelector("i").style.width = ratio * 100 + "%";
      meter.querySelector("span").textContent = boss.hp + " / " + boss.max;
      if (announcing) info = zones[game.zone].name + " · 第 " + game.rank + " 阶";
      else if (rage) info += " · 狂暴";
    }
    $("#place b").textContent = game.town ? "霜港城" : boss ? zones[game.zone].boss : zones[game.zone].name;
    $("#place small").classList.toggle("alert", announcing && !boss);
    $("#place small").textContent = info;
    $("#return").hidden = game.town;
    Expedition.postcard($("#postcard"), s.route);
    $("#mini").hidden = !s.mini;
    $("#expedition").classList.toggle("preview", !!s.mini);
    $("#expedition span").textContent = s.paused ? "休整中" : "进行中";
    $("#expedition small").textContent = jobs[s.route].name + "　·　第 " + (s.laps + 1) + " 战";
    $("#expedition i").style.width = s.tick * 100 + "%";
    for (let i = 0; i < 6; i++) {
      const b = $("#skill" + i);
      b.querySelector("span").textContent = h.cd[i] > 0 ? h.cd[i].toFixed(1) : "";
      b.style.filter = h.mp < skills[i].cost ? "saturate(.15) brightness(.65)" : "";
    }
    $("#skill5 b").textContent = h.pots;
    const badges = [s.bag.length, s.points, 0, 0];
    nav.forEach(([go], i) => {
      const el = $("#nav [data-go=" + go + "] em");
      el.hidden = !badges[i];
      el.textContent = badges[i];
    });
    $("#nav [data-go=forge]").hidden = $("#nav [data-go=build]").hidden = !game.town;
    FrostMap($("#map"), game);
  }
  function labels() {
    for (const [id, p, height] of [
      ["enter", Frost.portal, 4.73],
      ["smith", plots[s.buildings.find((b) => b.type === 1).site], 3.54],
    ]) {
      const e = $("#" + id),
        [x, y] = view.project(p, height);
      const inArea = game.town && x > 0 && x < innerWidth && y > 62 && y < innerHeight - 128;
      e.hidden = !inArea;
      if (inArea) {
        e.style.left = clamp(x, 66, innerWidth - 66) + "px";
        e.style.top = y + "px";
      }
    }
  }
  function initHUD() {
    $("#skills").innerHTML = skills
      .map(
        (sk, i) =>
          `<button class="skill" id="skill${i}" aria-label="${sk.name}" data-skill="${i}">${icon(i + 1)}<kbd data-label="${sk.name}">${sk.key}</kbd><b></b><span></span></button>`,
      )
      .join("");
    $("#nav").innerHTML = nav
      .map(
        ([go, label, i, key]) =>
          `<button class="orb" data-go="${go}" title="${label} (${key})">${icon(i)}<span>${label}</span><em hidden></em></button>`,
      )
      .join("");
    $("#skills").addEventListener("pointerover", (e) => {
      const skill = skills[e.target.closest("button")?.dataset.skill];
      if (skill && e.pointerType !== "touch") {
        el.tip.hidden = false;
        el.tip.innerHTML = `<b>${skill.name}　·　${skill.cost} 魔力</b><br>${skill.desc}`;
      }
    });
    $("#skills").onpointerleave = () => (el.tip.hidden = true);
  }
  function cast(i) {
    if (!screen && !view.build) game.use(i);
  }
  function escape() {
    if (game.result) return;
    if (el.win.classList.contains("expanded")) expandParty(false);
    else if (el.win.classList.contains("inspecting")) examine(false);
    else if (screen) close();
    else if (view.vantage) viewpoint(0);
    else if (view.build) buildMode(false);
    else show("menu");
  }
  function controls() {
    document.addEventListener("pointerdown", (e) => {
      audioOn();
      const button = e.target.closest("button");
      if (button?.dataset.skill != null) {
        held = Number(button.dataset.skill);
        cast(held);
      }
    });
    document.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (!button) {
        if (e.target === el.veil && screen && !game.result) close();
        return;
      }
      if (button.disabled) return;
      if (button.dataset.skill != null) {
        if (e.detail === 0) cast(Number(button.dataset.skill));
        return;
      }
      note(410, 330, 0.067, "triangle", 0.055);
      if (button.dataset.go) show(button.dataset.go);
      else if (button.dataset.act) act(button.dataset.act);
    });
    function tap(x, y) {
      if (screen || view.vantage) return;
      const p = view.point(x, y);
      if (game.town) {
        if (!view.build && Frost.distance(p, Frost.portal) < 2.15) {
          show("gates");
          return;
        }
        const id = view.siteAt(x, y);
        if (id >= 0) {
          if (view.build) act("lot:" + id);
          else if (s.buildings.find((b) => b.site === id)?.type === 1) show("forge");
          else buildMode(true);
          return;
        }
        if (view.build) return;
      }
      if (!game.town) {
        const focus = view.combatAt(x, y);
        if (focus) {
          game.click(focus);
          return;
        }
      }
      const r = Math.hypot(p.x, p.z);
      if (!game.town && r > 10.4) {
        p.x *= 10.4 / r;
        p.z *= 10.4 / r;
      }
      if (game.town) {
        p.x = clamp(p.x, -18, 18);
        p.z = clamp(p.z, -18, 18);
      }
      game.click(p);
    }
    el.world.oncontextmenu = (e) => e.preventDefault();
    el.world.onpointerdown = (e) => {
      if (screen) return;
      if (e.button === 2) {
        if (view.build) return;
        game.use(2, view.point(e.clientX, e.clientY));
        return;
      }
      if (view.vantage) {
        pan = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
        el.world.setPointerCapture(e.pointerId);
        if (view.lens.mag > 1) el.world.style.cursor = "grabbing";
        return;
      }
      if (e.pointerType === "mouse" || view.build) {
        tap(e.clientX, e.clientY);
        return;
      }
      stick = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false };
      el.world.setPointerCapture(e.pointerId);
    };
    el.world.onpointermove = (e) => {
      if (view.vantage && pan?.id === e.pointerId) {
        const mag = view.lens.mag;
        view.adjustLens(
          mag,
          (pan.x - e.clientX) / (mag * innerWidth),
          (pan.y - e.clientY) / (mag * innerHeight),
        );
        pan.x = e.clientX;
        pan.y = e.clientY;
        return;
      }
      if (view.build && !screen && !view.vantage && e.pointerType === "mouse") {
        view.selected = view.siteAt(e.clientX, e.clientY);
        el.world.style.cursor = view.selected < 0 ? "default" : "pointer";
      }
      if (!stick || e.pointerId !== stick.id) return;
      const x = e.clientX - stick.x,
        y = e.clientY - stick.y,
        len = Math.hypot(x, y);
      if (len < 9) {
        if (stick.drag) game.direction(0, 0);
        return;
      }
      stick.drag = true;
      const k = Math.min(1, 37 / len);
      Object.assign($("#stick").style, { display: "block", left: stick.x + "px", top: stick.y + "px" });
      $("#stick i").style.transform = `translate(${x * k}px,${y * k}px)`;
      game.direction(x, y);
    };
    function up(e) {
      if (pan?.id === e.pointerId) {
        if (
          e.type === "pointerup" &&
          view.lens.mag === 1 &&
          Math.hypot(e.clientX - pan.startX, e.clientY - pan.startY) < 7
        ) {
          view.zoomAt(1, e.clientX / innerWidth, e.clientY / innerHeight);
        }
        cameraInfo();
        pan = null;
        return;
      }
      if (stick?.id === e.pointerId) {
        if (!stick.drag && e.type === "pointerup") tap(e.clientX, e.clientY);
        stick = null;
        $("#stick").style.display = "none";
        game.direction(0, 0);
      } else held = -1;
    }
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.world.onwheel = (e) => {
      if (view.vantage && !screen) {
        view.zoomAt(-Math.sign(e.deltaY) * 0.2, e.clientX / innerWidth, e.clientY / innerHeight);
        cameraInfo();
      }
      if (!screen && !view.build) s.zoom = clamp(s.zoom - Math.sign(e.deltaY) * 0.08, 0.7, 1.5);
    };
    const movement = () =>
      game.direction(
        Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft")),
        Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp")),
      );
    const walk = ["KeyA", "KeyD", "KeyS", "KeyW", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    window.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.repeat) {
        if (!screen && e.code === "Space") e.preventDefault();
        return;
      }
      audioOn();
      const k = e.code;
      if (k === "Escape") {
        escape();
        return;
      }
      if (game.result) return;
      const go = {
        KeyI: "bag",
        KeyK: "book",
        KeyP: "party",
        KeyM: "map",
        KeyB: "build",
        KeyU: "forge",
        KeyT: game.town ? "gates" : "leave",
      }[k];
      if (screen) {
        if (go === screen) close();
        return;
      }
      if (go) {
        if (view.build) {
          if (go === "build") buildMode(false);
        } else show(go);
        return;
      }
      if (view.build) {
        if (k === "KeyV") act("panorama");
        else if (view.vantage && k === "KeyL") act("light");
        else if (view.vantage && k === "Equal") act("lens:1");
        else if (view.vantage && k === "Minus") act("lens:-1");
        else if (view.vantage && k === "Digit0") act("lens:0");
        if (view.vantage && (k === "ArrowRight" || k === "ArrowLeft")) {
          e.preventDefault();
          act(k === "ArrowRight" ? "angle:1" : "angle:-1");
        }
        return;
      }
      const i = ["KeyJ", "KeyQ", "KeyE", "KeyR", "Space", "KeyF"].indexOf(k);
      if (i >= 0) {
        e.preventDefault();
        cast(i);
      }
      keys.add(k);
      if (walk.includes(k)) movement();
    };
    window.onkeyup = (e) => {
      keys.delete(e.code);
      if (walk.includes(e.code)) movement();
    };
    window.onblur = () => {
      clearInput();
      if (!screen && !game.town && !game.result) show("menu");
      save();
    };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) save();
      else {
        last = performance.now();
        game.advance(Date.now());
      }
    });
    window.onresize = () => {
      view.resize();
      view.cameraStep(1);
    };
    el.world.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      save();
      failure("画面已中断，重新载入后返回霜港。");
    });
  }
  let stopped = false;
  const transition = $("#transition");
  function frame(now) {
    if (stopped) return;
    const preparing = !screen && view.needsBackdrop;
    if (preparing && transition.hidden) {
      // Give the browser a frame to display the destination before the
      // software renderer reads back the terrain. Combat waits for the view.
      $("#destination").textContent = game.town
        ? view.vantage
          ? views[view.vantage] + " · " + skies[view.mood]
          : view.build
            ? "城建规划"
            : "霜港城"
        : zones[game.zone].name;
      transition.hidden = false;
      requestAnimationFrame(frame);
      return;
    }
    const dt = preparing ? 0 : clamp((now - last) / 1000, 0, 0.18);
    last = now;
    game.advance(Date.now());
    if (!screen && !view.build) {
      let remaining = dt;
      while (remaining > 0) {
        if (keys.has("KeyJ") || held === 0) game.use(0);
        const step = Math.min(0.025, remaining);
        game.step(step);
        remaining -= step;
      }
      if (game.result) show("result");
    }
    if (!screen) {
      view.draw(dt);
      labels();
      if (s.mini && now - miniTime > 62 && !view.build) {
        Expedition($("#mini"), s, true);
        miniTime = now;
      }
      if (now - hudTime > 80) {
        hud();
        hudTime = now;
      }
    } else if (screen === "party" && now - atlasTime > 30) {
      Expedition($("#partyStage"), s);
      atlasTime = now;
    }
    if (!transition.hidden) {
      transition.hidden = true;
      last = performance.now();
    }
    if (now - saved > 5000) {
      save();
      saved = now;
    }
    requestAnimationFrame(frame);
  }
  function failure(text) {
    stopped = true;
    $("#game").inert = true;
    $("#loading").hidden = false;
    $("#loading").innerHTML = `<h1>烬 誓</h1><p>霜港</p><small>${text}</small><br><button>重新载入</button>`;
    $("#loading button").onclick = () => location.reload();
  }
  function tour() {
    $('[data-act="cancelBuild"]').textContent = "回到广场";
    buildMode(true);
    viewpoint(4);
    view.cameraStep(1);
  }
  try {
    await Promise.all([Art.ready(), Expedition.ready()]);
  } catch (err) {
    console.error(err);
    failure("场景资源未能载入。请检查游戏文件是否完整。");
    return;
  }
  try {
    $("#loading small").textContent = "正在点亮港口灯火…";
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const now = Date.now();
    try {
      const raw = localStorage.getItem(key);
      s = raw ? Frost.load(raw, now) : newCampaign(now);
    } catch {
      s = newCampaign(now);
      corrupt = true;
      say("旧档读取失败，已保留原档。可在设置中重置。");
    }
    game = new Frost.World(s, event);
    const idle = game.advance(now);
    if (idle) say("离线远征 " + idle + " 战 · 收益已入库");
    view = new FrostView(game, el.world, $("#effects"), !!showcase);
    initHUD();
    controls();
    if (showcase) tour();
    hud();
    labels();
    view.draw(0);
    $("#loading").hidden = true;
    save();
    last = performance.now();
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    failure("无法启动场景。请使用支持 WebGL 2 的浏览器并开启硬件加速。");
  }
})();
