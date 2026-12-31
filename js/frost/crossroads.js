"use strict";
// The departure board is a read-only projection of live progress. All routes
// still go through the same harbor, unlock checks and disembarkation logic.
const FrostCrossroads = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const B = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const D = typeof module !== "undefined" ? require("./nightfall") : FrostNightfall;
  const C = typeof module !== "undefined" ? require("./caravan") : FrostCaravan;
  const V = typeof module !== "undefined" ? require("./convoy") : FrostConvoy;
  const K = typeof module !== "undefined" ? require("./kindling") : FrostKindling;
  const R = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const A = typeof module !== "undefined" ? require("./arena") : FrostArena;
  const S = typeof module !== "undefined" ? require("./salvage") : FrostSalvage;
  const Book = typeof module !== "undefined" ? require("./fieldbook") : FrostFieldbook;
  const KEYS = ["F8", "F10", "", "H", "N", "F4", "F7", ""];
  const path = (act, label, mark, tip, signal = "") => ({ act, label, mark, tip, signal });
  function routes(g) {
    const { s } = g,
      a = s.saga,
      q = s.road,
      j = q.journey;
    const trouble = s.civic.convoy?.legs.filter((l) => l && V.phase(l) === 1).length || 0;
    const post = q.wins.findIndex((v) => !v),
      street = s.vigil.wins.findIndex((v) => !v[0]);
    const hall = g.hall >= 2;
    const tide = g.accessible(3);
    const night = D.need(s, street < 0 ? 2 : street);
    const siege = B.requirement(s, 1);
    const found = a.recovered.filter(Boolean).length;
    const ready = s.civic.open && hall;
    return [
      path(
        "lantern",
        "灯下沉城",
        "拓印 · 三层探索",
        "逐层深入淹没的街巷。点亮双闸，击败守卫，带回灯髓拓印装备。",
      ),
      j
        ? path(
            "postOpen",
            "北境驿路",
            C.stampName(j) + " · 续行",
            "灯车正在安全站等你。车况 " + Math.round(j.condition / 10) + "%，还剩 " + j.kits + " 套修理件。",
            "urgent",
          )
        : path(
            "postOpen",
            "北境驿路",
            s.wins[0] ? "护送 · 随身机关" : "通关暮林后开放",
            post < 0
              ? "更换车箱，再选一条岔路。穿过北境的风暴和极夜。"
              : "通关对应秘境，沿途护送灯车。初次送达每座聚落都能获得一份机关图纸。",
            !s.wins[0] ? "later" : "",
          ),
      path(
        "eveOpen",
        "霜港守夜",
        night ? "街坊 · 题灯" : street < 0 ? "三街长明" : D.nights[street].name,
        night || "沿你的城街牵起灯绳，守护两盏街灯。首次获胜可佩戴专属灯迹。",
        night ? "later" : "",
      ),
      path(
        "tide",
        "沉潮海堤",
        tide ? "讨伐海龙 · 龙鳞" : !s.tide.tower ? "建造潮汐灯塔" : "击败霜王后开放",
        tide
          ? "绕开吐息，穿过浪墙。海龙身上的鳞片可以铭刻潮刃。"
          : "在北港建成潮汐灯塔并击败无冕的霜王，即可迎战覆潮海龙。",
        tide ? "" : "later",
      ),
      path(
        "atlas",
        "航海图",
        found === 3 ? "信物已集齐" : "九室遗迹 · " + found + "/3",
        s.wins[0]
          ? "进入已通关的秘境探索九室，找回三件信物，解救失散的船员。"
          : "查看世界航线。击败区域首领后，可再探索该地的九室遗迹。",
      ),
      path(
        "bastion",
        "外闸守城",
        siege ? "议事厅Ⅱ · 暮林" : "双闸 · " + s.bastion.wins.filter(Boolean).length + " / 6 阶",
        siege
          ? siege + "后开放。可提前查看敌情与布防。"
          : "部署城防器械，抵挡海上的攻势。激战中按 F4 鸣钟抢修。",
        siege ? "later" : "",
      ),
      path(
        "trade",
        trouble ? "货船求援" : "四海航会",
        trouble ? "遇险 × " + trouble : ready ? "商路 · 救援" : "开市 · 议事厅Ⅱ",
        trouble
          ? "商船发来求救旗语。出海抢回货箱，击退断潮海眼的巨兽。"
          : "开市并将议事厅升至二级，派出商船。途中遇险可亲自出海救援。",
        trouble ? "urgent" : ready ? "" : "later",
      ),
      a.ending
        ? path(
            "voyage",
            "星潮远航",
            a.voyage ? "续航 · 第 " + a.voyage.depth + " 层" : "启程 · 海上试炼",
            "三段海路，沿途选择航线与祝福，带回星尘。",
            a.voyage ? "urgent" : "",
          )
        : path(
            "ship",
            "东岸船坞",
            !hall ? "议事厅Ⅱ 开放" : a.ship ? "整备座舰" : "建造座舰",
            "升级议事厅，建起自己的座舰。横版小队战斗胜利可为座舰支援充能。",
            hall ? "" : "later",
          ),
    ];
  }
  function plans(g, rank) {
    return F.zones.slice(0, 3).map((z, i) => {
      const n = g.s.wins[i],
        prev = i > 0 && !g.s.wins[i - 1];
      return {
        z,
        n,
        locked: !g.accessible(i, rank),
        lv: z.lv + rank - 1,
        cores: (i + 1) * rank,
        reason: prev ? "先通关" + F.zones[i - 1].name : "先通关本地第 " + (n + 1) + " 阶",
      };
    });
  }
  function prep(g) {
    const { s } = g,
      d = s.saga.ending,
      r = g.provision;
    const [name, goal, , claim] = g.task;
    const route = F.jobs[F.route(s)].name;
    return [
      d
        ? path(
            "leafOpen",
            "极光灯台",
            s.canto.wins[0] ? "雾尽长歌 · 回望" : "雾尽长歌",
            "去极光灯台解开巨鲸绳锁。可由守灯人手记查看灯火与过场。",
            "ending",
          )
        : path(
            "gateGuide",
            claim ? "领取奖励" : "当前任务",
            name,
            claim ? "回港交付任务，领取补给并查看下一步。" : goal,
            claim ? "urgent" : "",
          ),
      path(
        s.civic.open ? "supplies" : "civic",
        "军需",
        r ? r.name : s.civic.open ? "准备补给" : "前往开市",
        r ? r.text : "在城政厅开市后，使用仓库中的物资准备下一场战斗的军需。",
      ),
      path(
        "party",
        "横版远征",
        s.paused ? "小队休整" : route,
        s.paused
          ? "远征暂停中。去查看小队，派他们收集木材、铁矿与符文。"
          : route + "的小队会在你出战时继续远征，带回独有的物资和战兽印记。",
        s.paused ? "" : "live",
      ),
    ];
  }
  const cap = (key) => (key ? `<kbd>${key}</kbd>` : "");
  const under = (n) => String(n).padStart(2, "0");
  const light = (s) => (s ? `<i class="cross-after" aria-hidden="true"></i>` : "");
  const response = ["侧移后迎着回刃架挡", "从亮侧攻击阀门", "站进破镜缺口"];
  function opponent(i, rank, n, seek) {
    const arena = A.profile(i, rank, seek);
    const value = arena.hp[2];
    // A compact figure keeps the labels readable on small PC screens.
    // The exact value is also available by hovering or using the keyboard.
    const number =
      value >= 1e8 ? (value / 1e8).toFixed(1) + "亿" : value >= 1e5 ? (value / 1e4).toFixed(1) + "万" : value;
    const lead = arena.encore
      ? response[i] + "，首招破解后可阻止「" + R.reprises[i].name + "」。"
      : R.moves[i].name + "　·　" + response[i] + "。";
    return {
      life: "生命 " + number,
      tip: "首领生命 " + value + "　·　" + lead + "已通 " + n + " 次。",
    };
  }
  function page(g, rank, { portrait, resource, hot = (i) => ({ 0: "J", 5: "F", 8: "X" })[i] }) {
    const { s } = g;
    const max = 1 + Math.max(...s.wins);
    const seek = s.kindling.follow;
    const warning = S.warning(g);
    const hint = rank >= A.echoRank
      ? "首领剩六成生命后可能再出奇招。开场破招可阻止再袭。"
      : seek
        ? "点亮两盏灯再击败首领，多得魂核并带回船灯。漏灯也可通关。"
        : "击败两波守卫和首领，带回装备与魂核。通关可解锁更高一阶。";
    const modes = ["循灯", "速战"]
      .map(
        (label, i) =>
          `<button type="button" data-act="kindling:${i}" aria-pressed="${seek === (i === 0)}" data-hint="${i ? "直接挑战两波守卫和首领，保留装备、魂核和主线进度。" : "迎战更强的守卫和首领。点亮双灯能恢复生命、魔力，额外获得魂核。"}">${label}</button>`,
      )
      .join("");
    const step = (d, label, off) =>
      `<button class="cross-step" data-act="rank:${d}" aria-label="${label}主线难度" ${off ? "disabled" : ""}>${d > 0 ? "＋" : "−"}</button>`;
    const areas = plans(g, rank)
      .map(({ z, n, locked, lv, cores, reason }, i) => {
        const target = !locked && rank > 1 ? opponent(i, rank, n, seek) : null;
        const tip = locked
          ? reason + "，解锁" + z.name + "第 " + rank + " 阶。"
          : target
            ? target.tip
            : seek
              ? K.titles[i] + "　·　" + K.briefs[i] + (s.kindling.best[i] ? " 已取回" + K.names[i] + "。" : "")
              : z.name + "　·　" + z.note + "。" + (n ? "已通关 " + n + " 次。" : "首次通关可开启下一段航线。");
        const prompt = locked ? reason : seek ? "循灯出发　›" : "进入 3D　›";
        return `<button class="cross-enter" data-act="enter:${i}" style="--cross-aura:${z.color};--pan:${i * 50}%" data-hint="${tip}" ${locked ? "disabled" : ""}>
        <span class="cross-model">${portrait(i)}</span>
        <span class="cross-bio">
          <strong>${z.name}</strong>
          <b>${z.boss}</b>
          <span>${target ? "Lv." : "推荐 Lv."}${lv}<i></i>${target ? target.life : n ? "已通 " + n + " 次" : "尚未通关"}</span>
        </span>
        <span class="cross-boot">
          <span>${resource(3)}魂核 × ${cores}${seek ? ` <em>＋${rank}</em>` : ""}</span>
          <b>${prompt}</b>
        </span>
      </button>`;
      })
      .join("");
    const paths = routes(g)
      .map(
        (
          { act, label, mark, tip, signal },
          i,
        ) => `<button data-act="${act}" data-hint="${tip}" class="cross-go ${signal}" style="--left:${(i % 2) * 100}%;--top:${(Math.floor(i / 2) * 100) / 3}%">
      <span><strong>${label}</strong>${cap(KEYS[i])}</span>
      <span>${light(signal === "urgent")}${mark}</span>
    </button>`,
      )
      .join("");
    const lit=s.kindling.best.filter(Boolean).length;
    const prism=`<button class="cross-mirror" data-act="prism" data-hint="${lit<3?"逆光镜厅 · 选循灯，在三座秘境各带回一盏船灯。可先试戴挂饰。":"逆光镜厅 · 挑战背灯人。将他唤出的倒影引回船灯，赢取挂饰。"}">
      镜厅 <span>${lit===3?"›":lit+"/3"}</span></button>`;
    const bottom = prep(g)
      .map(
        (
          { act, label, mark, tip, signal },
          i,
        ) => `<button class="cross-prep ${signal}" data-act="${act}" data-hint="${tip}">
      ${cap([s.saga.ending ? "" : "F1", "O", "P"][i])}<strong>${label}</strong><span>${light(signal === "live")}${mark}</span><i aria-hidden="true">›</i>
    </button>`,
      )
      .join("");
    return `<section class="cross-board">
      <div class="cross-main">
        <div class="cross-head"><h2>主线秘境</h2>
          <div class="cross-modes" role="group" aria-label="秘境玩法">${modes}</div><button class="cross-moot" data-act="moot" data-hint="风旗会猎 [${hot(5)}] · 掷旗夺缨，阵间选择猎技。带回猎印兑换套装。">会猎</button>${prism}
          <div class="cross-shift" data-hint="当前可选最高难度为第 ${max} 阶。每座秘境的挑战阶级分别解锁。">
            ${step(-1, "降低", rank === 1)}<strong>第 ${rank} 阶</strong>${step(1, "提高", rank >= max)}
          </div>
        </div>${areas}
      </div>
      <div class="cross-more"><div class="cross-head">
        <div class="cross-region"><h2>北境诸途</h2><small>旅程 ${under(Book.progress(s))} / 16</small></div>
        <button class="cross-wild" data-act="rwRoam" aria-keyshortcuts="Shift+G" data-hint="${s.range.where ? "回到上次停留的位置。想从北门出发，走上城中北面的台阶按 Enter。" : "从北门走进旷野，骑鹿、露营、划船。按 M 查看地图，T 回港。"}">${s.range.where ? "续探" : "北门"}旷野 <kbd>Shift+G</kbd></button>
        <button class="cross-abbey" data-act="abbey" data-hint="断链修院 · 引锤砸断绞盘，指定战利品部位与孔数。${s.wins[0]?"":"通关第一座秘境后可出战。"}">断链修院 <kbd>${hot(0)}</kbd></button>
        <button class="cross-pilot" data-act="pilot" data-hint="掌舵出海 · 营救、追逐、护航与登舰作战。首航由霜港借船。">${s.pilot.moored ? "继续登舰" : "掌舵出海"} <kbd>${hot(8)}</kbd></button>
      </div>${paths}</div>
      <div class="cross-note"><button type="button" class="cross-orders" data-act="abDepart" aria-keyshortcuts="Y" data-hint="先设战术、选部位和场次，确认后再进主线秘境。可随时接手。">托管与连战 <kbd>Y</kbd></button><span role="status">${hint}</span>${warning ? `<span class="cross-load">${warning}</span>` : "<span>方向键选择　Enter 确认</span>"}</div>
      <div class="cross-foot">${bottom}</div>
    </section>`;
  }
  function bind(container, focus) {
    const board = container.querySelector(".cross-board");
    const note = board.querySelector('[role="status"]');
    const base = note.textContent;
    const write = (target) => {
      const gate = target?.closest?.(".cross-enter:enabled");
      if (gate) board.dataset.route = gate.dataset.act.split(":")[1];
      const text = target?.closest?.("[data-hint]")?.dataset.hint || base;
      if (note.textContent !== text) note.textContent = text;
    };
    board.addEventListener("pointerover", (e) => write(e.target));
    board.addEventListener("pointerleave", () => write(document.activeElement));
    board.addEventListener("focusin", (e) => write(e.target));
    board.addEventListener("focusout", (e) => write(e.relatedTarget));
    if (focus) {
      const rank = board.querySelector('[data-act="' + focus + '"]');
      (rank?.disabled ? board.querySelector(".cross-step:enabled") : rank)?.focus({ preventScroll: true });
    }
  }
  // Keep navigation spatial as the layout changes and skip unavailable ranks.
  function key(e, box, act, logical = e.code) {
    if (e.isComposing) return false;
    const action = {
      KeyG: e.shiftKey ? "rwRoam" : null,
      KeyX: "pilot",
      KeyJ: "abbey",
      KeyM: "close",
      KeyT: "close",
      KeyY: "abDepart",
      KeyF: "moot",
      KeyN: "atlas",
      KeyH: "tide",
      KeyP: "party",
      KeyO: "civic",
      F1: "gateGuide",
      F8: "lantern",
      F10: "postOpen",
      F4: "bastion",
      F7: "trade",
      Minus: "rank:-1",
      NumpadSubtract: "rank:-1",
      Equal: "rank:1",
      NumpadAdd: "rank:1",
    }[logical];
    if (action) {
      e.preventDefault();
      if (action === "civic" && box.querySelector('[data-act="supplies"]')) act("supplies");
      else if (!action.startsWith("rank") || box.querySelector('[data-act="' + action + '"]:enabled'))
        act(action);
      return true;
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (!dir) return false;
    e.preventDefault();
    const valid = [...box.querySelectorAll(".cross-board button:enabled")];
    const first = box.querySelector(".cross-enter:enabled");
    const current = document.activeElement;
    // The order button lives in a short row below the three wide
    // destinations. Their centres can be closer to the next row than to
    // this button on widescreen. Preserve an explicit vertical path.
    if (dir[1] && valid.includes(current)) {
      const gate = valid.filter((item) => item.matches(".cross-enter")).at(-1);
      const orders = box.querySelector(".cross-orders:enabled");
      const footer = box.querySelector(".cross-prep:enabled");
      const lane = [gate, orders, footer].filter(Boolean);
      const i = lane.indexOf(current);
      if (i >= 0 && lane[i + dir[1]]) {
        lane[i + dir[1]].focus({ preventScroll: true });
        return true;
      }
    }
    let best = Infinity,
      target = null;
    if (current && valid.includes(current)) {
      const a = current.getBoundingClientRect();
      for (const item of valid) {
        if (item === current) continue;
        const b = item.getBoundingClientRect(),
          horizontal = !!dir[0];
        const gap = horizontal
          ? dir[0] > 0
            ? b.left - a.right
            : a.left - b.right
          : dir[1] > 0
            ? b.top - a.bottom
            : a.top - b.bottom;
        if (gap < -0.5) continue;
        const offset = horizontal
          ? Math.abs(b.top + b.bottom - a.top - a.bottom)
          : Math.abs(b.left + b.right - a.left - a.right);
        const score = gap + offset * 0.38;
        if (score < best) {
          target = item;
          best = score;
        }
      }
    }
    (target || (valid.includes(current) ? current : first || valid[0]))?.focus({ preventScroll: true });
    return true;
  }
  function report(g) {
    const k = g.kindling,
      i = g.zone;
    if (!k) return "";
    const summary = k.committed
      ? (k.first ? "取回" + K.names[i] : k.best ? "刷新循灯记录　·　第 " + g.rank + " 阶" : "双灯已明") +
        (k.bonus ? "　魂核 +" + k.bonus + "（已计入）" : "")
      : g.result === "defeat"
        ? "下次从第一波重新点灯"
        : "已点亮 " + k.count + "/2　·　" + K.briefs[i];
    const detail = k.first ? K.tales[i] : k.damage ? "灯火追击　" + k.damage + " 伤害" : "";
    return `<div class="cross-receipt">${summary}${detail ? `<small>${detail}</small>` : ""}</div>`;
  }
  function lightOrder(g, view, el) {
    const k = g.kindling;
    el.hidden = !k || !!g.result;
    if (el.hidden) return;
    const p = K.aim(k),
      armed = k.count === 2,
      available = k.count - k.spent;
    const hero = g.h,
      t = K.cue(k),
      hold = p === g.target;
    const caption = armed ? (available ? "破防引燃追击" : "已点亮双灯") : p ? t : "等候下一波";
    const update = (part, value) => {
      const item = el.querySelector(part);
      if (item.textContent !== value) item.textContent = value;
    };
    const help = k.help && k.age - k.boost < 2.2;
    update("strong", caption);
    update("b", armed ? "×" + available : k.count + "/2");
    const why = armed
      ? k.damage
        ? "追击伤害 " + k.damage
        : "击败首领取回船灯"
      : p
        ? hold
          ? "正前往灯圈"
          : k.zone === 1 && k.occupied
            ? "持盾压阀更快"
            : help
              ? "小队扩大了灯圈"
              : Math.hypot(p.x - hero.x, p.z - hero.z).toFixed(1) + " 米　点击寻路"
        : "守卫已至";
    update("span", why);
    const tip = p ? "点击前往　·　" + K.briefs[k.zone] : "守灯人手记　F1";
    if (el.title !== tip) el.title = tip;
    if (el.dataset.armed !== String(armed)) el.dataset.armed = String(armed);
    const mark = el.querySelector("#lightBearing");
    const e = view?.camera?.matrixWorld?.elements;
    if (p && e) {
      const x = p.x - hero.x,
        z = p.z - hero.z;
      const right = x * e[0] + z * e[2],
        near = (x * e[8] + z * e[10]) / Math.hypot(e[8], e[10]);
      mark.style.transform = "rotate(" + Math.round((180 * Math.atan2(right, -near)) / Math.PI) + "deg)";
    }
    mark.style.visibility = p ? "visible" : "hidden";
    const bar = el.querySelector("i");
    const level = armed
      ? available * 0.5
      : k.zone === 1
        ? k.heat
        : k.zone === 2
          ? k.mirror / K.span(k)
          : k.count * 0.5;
    bar.style.transform = "scaleX(" + level.toFixed(3) + ")";
  }
  return { routes, plans, prep, page, bind, key, report, lightOrder };
})();
if (typeof module !== "undefined") module.exports = FrostCrossroads;
