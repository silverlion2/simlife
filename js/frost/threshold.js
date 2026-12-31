"use strict";
// Paint a destination while the scenery and actors are being prepared. The
// campaign clock, free camera and menu focus remain under play.js.
const FrostThreshold = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const K = typeof module !== "undefined" ? require("./kindling") : FrostKindling;
  const Raid=typeof module!=="undefined"?require("./raid"):FrostRaid;
  const Abbey = typeof module !== "undefined" ? require("./abbey") : FrostAbbey;
  const R = typeof module !== "undefined" ? require("./prism") : FrostPrism;
  const tips = [
    "双斧绕身时先横移。斧刃落下的一刻举盾，能把进攻变成反击。",
    "避开地上的火印。冲出熔环，趁炉锤还在地上时贴身反击。",
    "看准冰环之间的空档。疾步穿过一道，先看清下一道再出手。",
  ];
  function route(g, view = {}) {
    const z = g.zone,
      r = g.rank || 1,
      n = F.zones[z],
      s = g.s;
    if (g.town) {
      if (view.build)
        return [
          "home",
          "工匠手记",
          "街道与屋舍",
          "选中地块后可以预览屋顶、朝向与外墙。确认建造才会消耗物资。",
        ];
      const q = g.task;
      if (!s.quest && !q?.[3])
        return ["home", "归港", "初到霜港", "先到铁匠铺强化一件装备。城里有路过的街坊，不妨找他们聊聊。"];
      return [
        "home",
        "归港",
        q?.[0] || "灯火依旧",
        q?.[3]
          ? "手头的任务已经完成。回到广场，点击金色任务领取奖励。"
          : q?.[1] || "打开守灯人手记，看看港里还需要什么。",
      ];
    }
    if (g.range) return ["hunt", "北门以外　·　自由探索", g.range.name,
      "按 M 选一处目的地，或自己走。靠近地标和行商按 Enter。点亮驿火后可在脱战时传送。"];
    if (g.gale) return ["sea", "沉帆海岬　·　" + g.gale.t.name, g.gale.owner.name,
      "将战旗投到冲锋路线上。吞帆鳐撞旗后铜甲会裂开，趁它伏地时追斩。"];
    if (g.moot) {
      const path = typeof module !== "undefined" ? require("./streamer") : FrostStreamer;
      return ["hunt", (g.moot.hard ? "险猎" : "会猎") + "　·　第 " + r + " 阶", n.boss,
        "首阵夺旗　" + path.briefs[z][0] + " 夺旗后可立即再次掷旗。"];
    }
    if (g.raid) return ["night", Raid.title + "　·　" + Raid.tiers[g.raid.level].name,
      Raid.B.address(g.raid.at)+" 常平仓","站在金色车道上，按左上角标出的键架索。冲车被绊住时绕到侧后方拆车。"];
    if (g.abbey) return [
      "sea", Abbey.title + "　·　" + g.abbey.q.name, Abbey.boss,
      "把绞盘留在你和锤头之间。先撞断哪一座，就拿那里的装备。锤头回拉时记得再躲一次。",
    ];
    if(g.prism) return ["mirror", R.title+"　·　"+R.tiers[g.rank-1], "背灯人", "击中对手会留下倒影。带它走到船灯下面，白圈锁定后便可离开。按 M 暂停看地图。"];
    if (g.practice)
      return ["home", "演武场", "先练一招", "在木桩上试出兵器的发力距离。换一把，再听听碰撞的声音。"];
    if (g.boarding)
      return ["sea", "近海引航", "登舰战", "在甲板上寻找出手的空当。已经靠稳的船只可以留到下次再登。"];
    if (g.vigil) return ["night", "霜港守夜", "拦路的灯绳", "让灯与你之间的光绳扫过敌人。建筑物会挡住灯光。"];
    if (g.caravan) return ["road", "北境驿路", "护住商队", "每到一站都能查看车况。别让来犯者绕到马车背后。"];
    if (g.wreck)
      return ["sea", "远洋救援", "潮水将至", "逐一击退缠住船体的触腕。所有锁都解除后，才能攻入核心。"];
    if (g.siege?.relief) return [
      "winter", "铁门之冬　·　第 "+r+" 阶", ["西闸","中闸","东闸"][g.siege.relief.lead]+"接粮车",
      "跟紧车队，护车冲刺能撞开小怪。守住两道闸门，接回至少两辆车。",
    ];
    if (g.siege) return ["home", "城门值守", "守望双闸", "注意另一侧的敌人。鸣钟可以抢修城门。"];
    if (g.delve)
      return ["sea", "灯下沉城", "灯火映路", "点亮沿途的灯。木箱能挡住飞弹，击碎后也能打开新的路线。"];
    if (g.trail)
      return ["land", "遗迹探险", "两盏引路灯", "点亮两盏信标，再去宝库。没有走过的房间会留在地图上。"];
    if (g.finale) return ["sea", "雾尽长歌", "迎接船队", "打开航路，让最后的船灯也能平安归港。"];
    if (z >= 0 && z < 3) {
      if (g.kindling)
        return [
          "land",
          "循灯　·　第 " + r + " 阶",
          K.titles[z],
          K.briefs[z] + " 点亮双灯再击败首领，能带回" + K.names[z] + "。",
        ];
      return ["land", "速战　·　第 " + r + " 阶", n.boss, tips[z]];
    }
    return ["sea", "远航", n?.boss || "船队正在整备", n?.note || "留意风向与水面。"];
  }
  function show(el, title, g, view) {
    const [place, type, goal, hint] = route(g, view);
    const c = g.s,
      paint = (sel, v) => {
        el.querySelector(sel).textContent = v;
      };
    const x = Math.max(0, Math.min(2, g.prism?.level ?? g.vigil?.chapter ?? g.zone ?? 0));
    el.dataset.vista = place;
    el.style.setProperty("--cut", x * 50 + "%");
    el.style.setProperty("--hue", F.zones[g.zone]?.color || "#e4c182");
    paint("#destination", title);
    paint(".threshold-kind", type);
    paint(".threshold-goal", goal);
    paint(".threshold-hint", hint);
    paint(".threshold-party", c.paused ? "横版小队正在休整" : F.jobs[F.route(c)].name + "　·　小队远征中");
    assembling(el, view?.garrison);
    el.hidden = false;
  }
  function assembling(el, cast) {
    const active = !!cast?.pending;
    const strip = el.querySelector(".voyage");
    const line = el.querySelector(".threshold-rail small");
    strip.classList.toggle("counting", active);
    line.textContent = active
      ? "整备守军　" + cast.count + " / " + cast.total
      : "正在准备场景…";
    if (active) strip.style.setProperty("--seen", String(cast.count / cast.total));
    else strip.style.removeProperty("--seen");
  }
  // Report completed image decodes. The strip changes to a travelling ray
  // for scene generation, which has no meaningful fixed count of steps.
  function progress(root) {
    const line = root.querySelector("small"),
      strip = root.querySelector(".voyage");
    const counts = [0, 0],
      sizes = [0, 0];
    const step = (i) => (total) => {
      sizes[i] = total;
      counts[i]++;
      if (!sizes[0] || !sizes[1]) return;
      const done = counts[0] + counts[1],
        n = sizes[0] + sizes[1];
      line.textContent = "载入港城与远征图景　" + done + " / " + n;
      strip.style.setProperty("--seen", String(done / n));
      strip.classList.add("counting");
    };
    return {
      town: step(0),
      road: step(1),
      complete() {
        strip.classList.remove("counting");
        line.textContent = "正在点亮港口灯火…";
      },
    };
  }
  return { route, show, assembling, progress };
})();
if (typeof module !== "undefined") module.exports = FrostThreshold;
