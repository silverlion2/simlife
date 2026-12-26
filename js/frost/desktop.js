"use strict";
// Local device preferences have no effect on the shape or portability of
// campaign saves. Logical key names keep movement and cooldown code shared
// between the factory and custom layouts.
const FrostPC = (() => {
  const defaults = [
    "KeyJ",
    "KeyQ",
    "KeyE",
    "KeyR",
    "Space",
    "KeyF",
    "ShiftLeft",
    "KeyL",
    "KeyX",
    "KeyZ",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyV",
    "Digit1",
    "Digit2",
    "Digit3",
    "Digit4",
  ];
  const names = [
    "武器普攻",
    "霜旋",
    "天陨",
    "雷链",
    "疾步",
    "饮用血瓶",
    "正面架挡",
    "蓄力武技",
    "呼叫支援",
    "交互 / 重置对练",
    "向上移动",
    "向左移动",
    "向下移动",
    "向右移动",
    "战兽出击",
    "切换兵装 Ⅰ",
    "切换兵装 Ⅱ",
    "切换兵装 Ⅲ",
    "使用机关",
  ];
  const presets = [
    ["aim", 2],
    ["right", 6],
    ["numbers", 3],
    ["focus", 3],
    ["meter", 2],
    ["ink", 2],
  ];
  const fresh = () => ({
    version: 1,
    keys: defaults.slice(),
    aim: 0,
    right: 2,
    numbers: 0,
    focus: 1,
    meter: 0,
    ink: 0,
  });
  const canonical = (k) => (k === "ShiftRight" ? "ShiftLeft" : k);
  const allowed = (k) =>
    typeof k === "string" && /^(?:Key[ADEFJLQRSVWXZ]|Digit[0-9]|Numpad[0-9]|Space|ShiftLeft)$/.test(k);
  const valid = (key, id) => Number.isInteger(id) && id >= 0 && presets.some(([k, n]) => k === key && id < n);
  const label = (k) =>
    k === "Space"
      ? "空格"
      : k === "ShiftLeft"
        ? "Shift"
        : k.replace(/^Key|^Digit/, "").replace("Numpad", "N");
  function read(raw) {
    try {
      const p = JSON.parse(raw);
      // Upgrade only complete older layouts. Keep every physical binding,
      // including digits previously used for skills or movement.
      if (Array.isArray(p?.keys) && [14, 15, 18].includes(p.keys.length)) {
        for (let i = p.keys.length; i < defaults.length; i++) {
          const next = [defaults[i], ...defaults.slice(0, i)].find((k) => !p.keys.includes(k));
          p.keys.push(next);
        }
      }
      if (
        p.version !== 1 ||
        !Array.isArray(p.keys) ||
        p.keys.length !== defaults.length ||
        !p.keys.every(allowed) ||
        new Set(p.keys).size !== defaults.length ||
        !presets.every(([k]) => valid(k, p[k]))
      )
        return fresh();
      const r = fresh();
      r.keys = p.keys;
      for (const [k] of presets) r[k] = p[k];
      return r;
    } catch {
      return fresh();
    }
  }
  function assign(p, i, key) {
    const k = canonical(key);
    if (!allowed(k) || !Number.isInteger(i) || i < 0 || i >= p.keys.length) return false;
    const before = p.keys.indexOf(k);
    if (before >= 0) p.keys[before] = p.keys[i];
    p.keys[i] = k;
    return true;
  }
  function action(p, key) {
    const k = canonical(key);
    return allowed(k) ? defaults[p.keys.indexOf(k)] || "" : k;
  }
  function setting(p, k, v) {
    if (!valid(k, v)) return false;
    p[k] = v;
    return true;
  }
  const hot = (p, i) => label(p.keys[i]);
  function panel(p, request, { title, btn }) {
    const options = (name, key, items) =>
      `<div><h3>${name}</h3><div class="pc-options">${items.map((item, i) => btn("adjust:" + key + "," + i, item, p[key] === i ? "active" : "")).join("")}</div></div>`;
    const raised = request !== -1;
    const note = raised
      ? `按下「${names[request]}」的新按键，Esc 取消。已占用的按键会互换。`
      : "选择要修改的按键。可用战斗键、数字或小键盘，已占用的键会互换。";
    const buttons = names
      .map((n, i) =>
        btn(
          "rebind:" + i,
          `<span>${n}</span><kbd>${request === i ? "…" : hot(p, i)}</kbd>`,
          request === i ? "active" : "",
        ),
      )
      .join("");
    title(
      "键鼠与战场",
      `<div class="pc-panel">
       <div class="pc-shortcuts"><section><h3>战斗与移动</h3>${btn("defaultKeys", "还原键位")}</section>
       <div class="pc-keys">${buttons}</div>
       <p class="${raised ? "pc-record" : ""}">${note}</p>
       <small>方向键始终可用。界面快捷键保持固定，观景模式下仍用 V 和 L。左键点击敌人追击，滚轮缩放。</small></div>
       <div class="pc-side">
         ${options("远程、架挡与蓄力方向", "aim", ["移动或锁定", "朝鼠标"])}
         ${options("鼠标右键", "right", ["普攻", "霜旋", "天陨", "雷链", "架挡", "蓄力"])}
         ${options("伤害飘字", "numbers", ["全部", "关键打击", "关闭数值"])}
         ${options("目标情报", "focus", ["关闭", "锁定时", "最近敌人"])}
         ${options("战斗提示字号", "ink", ["标准", "加大"])}
         ${options("帧率读数", "meter", ["关闭", "显示"])}
       </div></div>
       <div class="pc-actions">${btn("menu", "返回设置")}${btn("fullscreen", document.fullscreenElement ? "退出全屏　F11" : "全屏游戏　F11", "", !document.fullscreenEnabled)}${btn("close", "继续游戏", "primary")}</div>`,
      true,
    );
  }
  function labels(p, root) {
    for (const node of root.querySelectorAll("[data-keycap]"))
      node.textContent = hot(p, Number(node.dataset.keycap));
  }
  // Keep the two shoulders on the corresponding sides of the screen
  // as the near camera passes behind the target.
  function clasps(e, bar, m) {
    bar.hidden = !!(e.anchor || e.shield);
    if (bar.hidden) return;
    const order = FrostArmor.order(e, m);
    for (let i = 0; i < 3; i++) {
      const cell = bar.children[i],
        side = order[i];
      const locked = !side && !(e.dents >= 2);
      const hp = FrostArmor.left(e, side);
      const tag = side ? (i ? "右肩" : "左肩") : "胸扣";
      const value = tag + " " + (locked ? "联锁" : hp ? hp : "缺口");
      if (cell.textContent === value) continue;
      cell.textContent = value;
      cell.className = locked ? "sealed" : hp === 0 ? "bare" : hp <= 40 ? "worn" : "";
      cell.style.setProperty("--fit", hp + "%");
    }
  }
  // Distances on the HUD are centre-to-centre. The sweep subtracts the
  // extra radius of oversized enemies before testing the moving edge.
  function distanceGuide(g, t, el, gap) {
    const guide = el.querySelector(".strike-band");
    const id = FrostFencing.weapon(g.s),
      T = FrostTechniques;
    const pole = id === T.pole && g.s.discipline.path[0] !== 2;
    const zone = g.attributes.balance?.bandRange;
    const pad = FrostSweep.padding(g, t);
    const edge = Math.max(0, gap - pad);
    const extent = pole ? T.reach + 0.62 : 4.22;
    guide.hidden =
      (!zone && !pole) ||
      edge > extent ||
      !!(t.shield || t.anchor || FrostBulwark.meet(t, g.h, id, g.art.cut?.overhead));
    if (guide.hidden) return false;
    let state, caption, guidance, low, high;
    if (pole) {
      const working = T.bearing(t, g.h, edge);
      const offset = edge - working;
      low = T.tip + offset;
      high = T.reach;
      const heel = T.pommelRange + offset;
      guide.style.setProperty("--heel", (100 * heel) / extent + "%");
      state = edge > high ? "far" : edge >= low ? "sweet" : edge < heel ? "heel" : "near";
      caption = "戟尖　" + (low + pad).toFixed(2) + " – " + (high + pad).toFixed(2) + " 米";
      guidance =
        state === "far"
          ? "再靠近"
          : state === "sweet"
            ? "伤害 +22%"
            : state === "heel"
              ? "杆尾短击"
              : "退半步";
    } else {
      const ready = FrostArsenal.leverage(zone, edge);
      low = zone.low;
      high = zone.high;
      state = ready ? "sweet" : edge < low ? "near" : "far";
      caption = "发力区　" + (low + pad).toFixed(2) + " – " + (high + pad).toFixed(2) + " 米";
      guidance = ready
        ? t.breach > 0
          ? "握柄减震"
          : "削韧 +" + ready + "%"
        : edge < low
          ? "退半步"
          : "再靠近";
    }
    if (guide.firstElementChild.textContent !== caption) {
      guide.firstElementChild.textContent = caption;
      guide.style.setProperty("--begin", (100 * low) / extent + "%");
      guide.style.setProperty("--end", (100 * high) / extent + "%");
      guide.classList.toggle("pole", pole);
    }
    if (guide.lastElementChild.textContent !== guidance) guide.lastElementChild.textContent = guidance;
    if (guide.dataset.range !== state) guide.dataset.range = state;
    guide.style.setProperty("--here", ((100 * edge) / extent).toFixed(2) + "%");
    return true;
  }
  function marked(g,p) {
    if (!p.focus || g.town || g.result || g.practice?.shooting) return null;
    const t = g.lock || (g.sight === g.opponent ? g.sight : null) || (p.focus === 2 ? g.nearest(g.h, 11) : null);
    return t && t.hp > 0 ? t : null;
  }
  function target(g, p, el, m) {
    const t = marked(g,p);
    el.hidden = !!g.practice?.shooting || !p.focus || g.town || !t || t.hp <= 0 || !!g.result;
    if (el.hidden) return;
    const boss = t.kind === 2,
      zone = g.zone;
    const name =
      (g.vigil || g.boarding || g.prism) && t.name ? t.name :
      t.roadborn != null ? FrostRoadborn.names[t.roadborn] :
      t.mooring != null ? FrostCanto.names[t.mooring] :
      t.hollow != null
        ? FrostHollows.names[t.hollow]
        : t.deep != null
          ? FrostWreck.names[t.deep]
          : t.carapace
            ? FrostBastion.units[t.kind]
            : t.creature
              ? FrostWild.beasts[t.creature - 1].name
              : t.anchor
                ? "钟摆"
                : boss
                  ? g.trail
                    ? FrostTrail.regions[zone].keeper
                    : Frost.zones[zone].boss
                  : FrostImpact.zones[Math.min(2, t.tutor ?? zone)][t.kind];
    const affix = t.elite
      ? (t.hollow != null ? FrostHollows.temper[t.elite] : FrostTrail.affixes[t.elite - 1]) + " · "
      : "";
    const gap = Frost.distance(t, g.h);
    const vulnerable = t.breach > 0,
      threat = t.wind,
      armor = FrostImpact.limit(t);
    const imprint = t.star
      ? " · " +
        FrostLattice.paths[t.star.id].name +
        "痕 " +
        Math.max(0, t.star.until - g.time).toFixed(1) +
        "s"
      : "";
    el.classList.toggle("primary-foe",boss);
    el.classList.toggle("plain-foe",boss&&!affix&&!imprint);
    el.querySelector("b").textContent = affix + name + imprint;
    el.querySelector("span").textContent = Math.min(t.max, Math.max(0, t.hp)) + " / " + t.max;
    const ice = FrostConditions.ice(t);
    const readyToBind = threat?.move && FrostFencing.intercept(g) === t;
    const cover = FrostBulwark.ready(t) ? FrostBulwark.styles[t.buckler.zone] : null;
    const behind = t.squad && FrostFormation.behind(t, g.h) && FrostFencing.weapon(g.s) !== 4;
    const detail = cover
      ? cover.name + " " + t.buckler.hp + "/" + cover.hp + " · 弱" + cover.weak
      : t.buckler?.hp === 0 && t.opening > 0
        ? "盾裂 +32%　" + t.opening.toFixed(1) + " 秒"
        : readyToBind
          ? "交锋　按 " + hot(p, 0)
          : t.opening > 0 && t.turned
            ? "追斩 +82%　" + t.opening.toFixed(2) + " 秒"
            : t.shield
              ? "结界保护"
              : vulnerable
                ? "破防 +23%　" + t.breach.toFixed(1) + " 秒"
                : ice > 0
                  ? "冻结　" + ice.toFixed(1) + " 秒"
                  : t.stun > 0
                    ? "失衡　" + t.stun.toFixed(1) + " 秒"
                    : t.order
                      ? FrostHollows.titles[t.order.id] + "　" + t.order.t.toFixed(2) + " 秒"
                      : t.sweep
                        ? "横镰 · 挥击中"
                        : t.rush
                          ? FrostHollows.titles[t.rush.o.id] + " · 冲刺中"
                          : t.deep != null && t.cast
                            ? FrostWreck.castNames[t.cast.id] + "　" + t.cast.t.toFixed(2) + " 秒"
                            : t.aim
                              ? FrostBastion.moves[t.aim.kind] + " " + t.aim.t.toFixed(1) + " 秒"
                              : t.lured > 0
                                ? "挑衅 " + t.lured.toFixed(1) + " 秒"
                                : t.hunt
                                  ? FrostWild.beasts[t.creature - 1].skill +
                                    (t.hunt.fired ? "" : " " + t.hunt.time.toFixed(2) + " 秒")
                                  : threat
                                    ? (threat.orb?.high
                                        ? "高抛 · 离开圆环"
                                        : threat.ranged
                                          ? "飞弹"
                                          : threat.move?.name || "近战") +
                                      "　" +
                                      threat.t.toFixed(2) +
                                      " 秒"
                                    : t.opening > 0
                                      ? "空门 +32%　" + t.opening.toFixed(2) + " 秒"
                                      : behind
                                        ? "背袭 +26%　按 " + hot(p, 0)
                                        : t.squad?.blocked
                                          ? "同伴遮挡 · 横移中"
                                          : t.squad?.file
                                            ? "正在包抄"
                                            : t.mark > 0
                                              ? "雷印　" + t.mark.toFixed(1) + " 秒"
                                              : t.scorch
                                                ? "灼烧中"
                                                : armor
                                                  ? "韧性伤害　" + Math.round(t.strain || 0) + " / " + armor
                                                  : "打碎钟摆";
    const damaged = t.dents ? "　·　碎甲 " + t.dents + "/3" : "";
    const T = FrostTechniques,
      id = FrostFencing.weapon(g.s);
    let cue = "";
    if (!t.shield && T.uses(id)) {
      const edge = T.edge(g, t);
      const wide = g.s.discipline.path[0] === 2;
      const reach = id === T.pole ? T.reach : T.short + (wide ? 0.362 : 0);
      const working = id === T.pole && !wide ? T.bearing(t, g.h, edge) : edge;
      if (edge <= reach)
        cue =
          id === T.pole
            ? working >= T.tip
              ? " · 戟尖 +22%"
              : !wide && working < T.pommelRange
                ? " · 杆尾短击"
                : " · 近身"
            : " · 刃距内";
    }
    const guided = distanceGuide(g, t, el, gap);
    const order = t.charging ? FrostWarband.hint(t) : FrostRoadborn.hint(t) || FrostRegalia.hint(t);
    el.querySelector("small").textContent =
      gap.toFixed(guided ? 2 : 1) + " 米" + (guided ? "" : cue) + "　·　" + (order || detail) + damaged;
    el.querySelector("i").style.width = 100 * Math.min(1, t.hp / t.max) + "%";
    clasps(t, el.querySelector(".armor-meter"), m);
    const state = el.querySelector("em");
    const heat = FrostTemper.hot(g, t),
      wet = FrostTemper.dew(g, t);
    const power = FrostTemper.current(g, t);
    const phase = wet ? "dew" : heat ? "hot" : power ? "live" : "";
    state.hidden = !phase;
    if (phase) {
      state.className = phase;
      const caption = wet
        ? "凝露 " + wet.toFixed(1) + " 秒　·　导电 +20%"
        : heat
          ? "灼热 " + heat.toFixed(1) + " 秒　·　霜旋热裂"
          : "地面导电　·　导电 +10%";
      if (state.textContent !== caption) state.textContent = caption;
    }
    el.classList.toggle("open", vulnerable);
    el.classList.toggle("threat", !!(order || threat || t.hunt || t.aim || t.order || t.rush || t.sweep));
    return t;
  }
  return {
    target,
    marked,
    defaults,
    names,
    fresh,
    canonical,
    allowed,
    hot,
    setting,
    action,
    read,
    assign,
    panel,
    labels,
  };
})();
if (typeof module !== "undefined") module.exports = FrostPC;
