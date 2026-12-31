"use strict";
// Views for the captain's log. Map selections and fittings stay tentative
// until the player commits them. Only World and Voyage settle rewards.
const FrostChronicle = (() => {
  const V = FrostVoyage,
    T = FrostTrail;
  const { zones } = Frost;
  const pins = [
    [14.9, 79.7, "霜港城", "✦"],
    [19.3, 34.8, zones[0].name, "Ⅰ"],
    [50.1, 29.5, zones[1].name, "Ⅱ"],
    [46.8, 77.2, zones[2].name, "Ⅲ"],
    [71.4, 60.7, zones[3].name, "Ⅳ"],
    [84.5, 34.7, zones[4].name, "Ⅴ"],
  ];
  const passages = [
    "第七艘船驶出湾口时，正午忽然变成了黑夜。三十天了，船钟的回声仍在冰下响。港口的铁匠替你修好了旧日的兵器。",
    "鹿角拱门下，独自守夜的领航员留下半页航志。被钟声惊醒的林兽，循着血迹守在那儿。",
    "熔炉里满是生锈的锚链。你听见有人在铁壁上敲击，三短一长。那是霜港船匠的求救声。",
    "王庭埋在蓝冰深处。每一本航海日志都停在同一天，只有一位抄谱师还记得回家的曲子。",
    "潮头掠过一双骨翼。旧日的守堤人说，只有龙鳞刻成的刀锋，才能割开这片静止的海。",
    "船队就在那一刻里。把船钟、钟锤和发条放回原位，让司辰者再也不能偷走清晨。",
  ];
  const fragments = [
    "铜壁上刻满了每一位新水手的名字。最后一个，是你的。",
    "钟锤深处藏着一封没有寄出的信。纸边有一行小字，写着等我回港。",
    "一圈刻痕，七个音符。拧紧发条，航线上结冰的秒针终于又动了一下。",
  ];

  const state = () => ({ index: 0, rank: 1, depth: 1, flag: 0, crest: 0, ship: 1, watch: false, pick: 0 });
  function next(g) {
    const s = g.s,
      a = s.saga;
    if (g.task[3]) return 0;
    if (s.quest < 6) return [0, 1, 0, 0, 2, 3][s.quest];
    if (!s.tide.crest) return 4;
    if (!a.ship) return 0;
    const missing = a.recovered.findIndex((n) => !n);
    return missing === -1 ? 5 : missing + 1;
  }
  function open(g, ui, screen, goal = -1) {
    const a = g.s.saga;
    if (screen === "atlas") {
      ui.index = goal < 0 ? next(g) : goal;
      ui.watch = false;
      ui.pick = 0;
      ui.rank = 1;
    } else if (screen === "ship") {
      ui.ship = Math.min(3, a.ship + 1);
      ui.flag = a.flag;
      ui.crest = a.crest;
    } else if (screen === "voyage") ui.depth = Math.min(V.maximum, a.best + 1);
  }
  function tool(btn, cmd, num, limit, word) {
    return `<div class="dial-setting">${btn(cmd + ":-1", "−", "", num === 1)}<b>第 ${num} ${word}</b>${btn(cmd + ":1", "＋", "", num >= limit)}</div>`;
  }
  function chart(g, ui, { btn, title, portrait }) {
    const s = g.s,
      a = s.saga,
      task = g.task;
    const j = ui.index,
      zone = j - 1,
      stage = zones[zone],
      side = T.regions[zone];
    const wins = j ? g.clears(zone) : 0,
      rank = ui.rank;
    const lights = [true, ...zones.slice(0, 5).map((_, i) => g.accessible(i))];
    const done = [false, ...s.wins.slice(0, 3).map(Boolean), !!s.tide.kills, !!a.wins];
    const voyage = a.ending;
    const sideCount = a.recovered.filter(Boolean).length;
    const pin = (p, i) => {
      const [x, y, name, n] = p;
      const color = i ? zones[i - 1].color : "#efc882";
      const badge = done[i] ? "✓" : lights[i] ? n : "·";
      return `<button class="chartPin ${j === i ? "is-here" : ""} ${!lights[i] ? "closed" : ""}" data-act="isle:${i}" aria-pressed="${j === i}" style="--x:${x}%;--y:${y}%;--tone:${color}">
     <i aria-hidden="true"><b>${badge}</b></i><span>${name}</span></button>`;
    };
    const front = btn(
      "logTask",
      `<span>${task[0]}</span><small>${task[3] ? "领取技能点和物资" : task[1]}　›</small>`,
      "log-task" + (task[3] ? " earned" : ""),
    );
    const bars = `<div class="pennants wall-charts">${btn("bastion", "外闸守城", "wall-link")}${btn("ship", "东岸船坞")}${btn("tide", "北港灯塔")}${btn(voyage ? "voyage" : "party", voyage ? "星潮远航" : "横版远征")}</div>`;
    const teaser = `<div class="chart-art" aria-label="霜港与海上五处航点">
       <svg viewBox="0 0 780 488" aria-hidden="true">
         <path d="M119 377 Q42 261 148 174 Q246 216 391 150 Q477 226 364 372 Q492 472 554 298 Q620 291 664 167"/>
       </svg>
       ${pins.map(pin).join("")}
    </div>`;
    let body;
    if (!stage) {
      body = `<div class="chart-town"><span>霜港历 · 长夜三十日</span><h2>七艘未归的船</h2></div>
       <p>${passages[0]}</p>
       <div class="log-count"><span>城内建筑 <b>${s.buildings.length}</b></span><span>船钟信物 <b>${sideCount}/3</b></span></div>
       <section class="chart-prompt">${front}</section>
       <div class="pair">${btn("build", "城建规划")}${btn("isle:1", "驶向暮林", "primary")}</div>
       ${btn("ledger", "船员与航海日志　›", "cta")}
       ${a.wins ? btn("ending", a.ending ? "回看归航之夜" : "去码头迎接船队", "cta primary") : ""}`;
    } else {
      const locked = !lights[j];
      const prize = zone === 3 ? "龙鳞" : "魂核";
      const guide = `<div class="chart-foe" style="--aura:${stage.color}"><div><span>${pins[j][3]}　${stage.name}</span><h2>${stage.boss}</h2><small>${wins ? "已胜 " + wins + " 次" : "首战"} · 建议 Lv.${stage.lv + rank - 1}</small></div>${portrait(zone)}</div>`;
      const intro = `${guide}<p>${passages[j]}</p>`;
      if (locked) {
        const req =
          zone === 3
            ? s.wins[2]
              ? "先在北港点亮潮汐灯塔。"
              : "先击败王庭的霜王，再建造灯塔。"
            : zone === 4
              ? "完成城镇委托、铭刻潮刃，造好船并找齐三件信物。"
              : "先击败" + zones[zone - 1].boss + "。";
        const needed =
          zone === 4
            ? `<div class="log-stamps">${T.regions.map((r, i) => btn("isle:" + (i + 1), (a.recovered[i] ? "✓ " : "") + r.heirloom, a.recovered[i] ? "found" : "")).join("")}</div>`
            : "";
        body =
          intro +
          `<p class="chart-warning">${req}</p>${needed}${zone === 4 ? front : btn(zone === 3 && s.wins[2] ? "tide" : "isle:" + zone, zone === 3 && s.wins[2] ? "前往灯塔" : "前往" + zones[zone - 1].name, "cta primary")}`;
      } else {
        const relic = side && a.recovered[zone];
        const go = btn(
          "chartEnter:" + zone,
          `${side && s.kindling.follow?"循灯 · ":wins ? "再战" : "挑战"}${stage.boss}　›`,
          "cta" + (!side || !wins || relic ? " primary" : ""),
        );
        let extra =
          zone === 4
            ? `<small>旋针扫过时疾步。日蚀时进圈，钟摆现身后先破盾。</small>${btn("clock", "观察司辰者　›", "cta")}`
            : btn("tide", "强化潮刃　›", "cta");
        if (side)
          extra = `<div class="relic-route"><small>${wins ? (relic ? "已取回 · " : "寻找 · ") + side.heirloom + "　" + (a.crew & (1 << zone) ? "船员已归队" : "可解救" + side.ally) : "击败首领先解锁九室遗迹"}</small>${FrostKnellUI.invite(g,zone,btn("explore:" + zone, "探索" + side.name + "　›", "cta" + (!relic ? " primary" : ""), !wins),btn)}</div>`;
        body =
          intro +
          `<div class="chart-rank">${tool(btn, "chartRank", rank, wins + 1, "阶")}<small>${prize}${" × " + (zone === 3 ? 1 : zone + 1) * rank}</small></div>${go}${extra}`;
      }
      if (zone === 4 && a.wins)
        body += btn("ending", a.ending ? "回看归航之夜" : "迎船归港", a.ending ? "cta" : "cta primary");
    }
    title(
      "归航者的海图",
      `<div class="sea-chart"><div class="chart-paper">${teaser}${bars}</div><article class="captains-log">${body}</article></div>
    <div class="chart-footer">${btn("ledger", "查看航海日志", "chart-back")}<span>${j ? stage.note : "选择海图上的地点，规划下一段航程。"}</span>${j ? btn("isle:0", "回到霜港", "chart-back") : ""}</div>`,
      true,
    );
  }
  function ledger(g, { title, btn }) {
    const s = g.s,
      a = s.saga;
    const codex = T.regions
      .map((r, i) => {
        const found = !!a.recovered[i],
          aboard = !!(a.crew & (1 << i));
        return `<article class="log-entry" style="--tone:${r.aura}">
       <div class="log-medal">${r.mark}</div>
       <div><h3>${r.heirloom}　·　${r.name}</h3>
        <p>${found ? fragments[i] : "沿桥寻找两盏引航灯。击败" + r.keeper + "，可以取回信物。"}</p>
        <small>${r.ally}　${aboard ? "「" + r.line + "」" : found ? "仍在等待救援" : "击败囚笼的守卫可以解救"}</small></div>
        ${btn("isle:" + (i + 1), found ? "重访" : "前往")}
       </article>`;
      })
      .join("");
    title(
      "航海日志",
      `<article class="log-intro"><h2>长夜三十日</h2><p>${passages[0]} 航线上有三座岛，找齐领航船丢失的信物，才能重敲船钟。</p></article>
      ${codex}
      <div class="log-count"><span>城镇委托 <b>${s.quest}/6</b></span><span>潮刃 <b>Lv.${s.tide.crest}</b></span><span>座舰 <b>${V.hulls[a.ship]}</b></span></div>
      <div class="pair">${btn("atlas", "回到海图")}${btn(a.wins ? "ending" : "isle:5", a.wins ? "归航之夜" : "日蚀钟庭", "primary")}</div>`,
      true,
    );
  }
  function studio(label, tools, caption = "") {
    return `<section class="showpiece">${tools}
       <canvas id="blueprint" width="1100" height="999" tabindex="0" aria-label="${label}，拖动或用方向键旋转"></canvas>
       <div class="rotate"><button data-act="spin:-1" aria-label="左转模型">↶</button><span>${caption || label}</span><button data-act="spin:1" aria-label="右转模型">↷</button></div>
      </section>`;
  }
  function crewText(g, index, lv) {
    const row = V.crew[index];
    return `<b style="color:${row.tone}">${row.name}</b>　${row.detail.replace("{n}", String(V.help(index, lv, V.boon(g, 5))))}`;
  }
  function dock(g, view, ui, { title, btn, detailTools, pay }) {
    const s = g.s,
      a = s.saga,
      plan = V.shipPlans[a.ship],
      level = ui.ship;
    const model = { ship: level, flag: ui.flag, crest: ui.crest };
    const choices = V.colors
      .map(
        (color, i) =>
          `<button data-act="flag:${i}" aria-pressed="${ui.flag === i}" style="--dye:${["#ad321c", "#15838a", "#f3deb6", "#855293"][i]}"><i></i>${color}</button>`,
      )
      .join("");
    const crests = V.blazons
      .map((crest, i) => btn("crest:" + i, crest, i === ui.crest ? "active" : ""))
      .join("");
    const stages = [1, 2, 3].map((n) => btn("hull:" + n, V.hulls[n], n === level ? "active" : "")).join("");
    let cost = "",
      upgrade = "";
    const needs = plan && g.hall < plan.hall;
    if (plan) {
      cost = `<small class="dock-cost">${a.ship ? "升级至" : "建造"}${V.hulls[a.ship + 1]}　·　议事厅 Lv.${plan.hall}<br>${pay(plan.cost)}${plan.glass ? `　<span class="${s.tide.glass < plan.glass ? "warning" : ""}">潮晶 ${s.tide.glass}/${plan.glass}</span>　<span class="${s.tide.scales < plan.scales ? "warning" : ""}">龙鳞 ${s.tide.scales}/${plan.scales}</span>` : ""}</small>`;
      upgrade = needs
        ? btn("council", "升级议事厅　›", "cta primary")
        : btn("commission", "建造" + V.hulls[a.ship + 1], "cta primary");
    } else cost = `<p class="dock-cost">座舰已达最高级 · 每场远征胜利即可再次呼叫支援。</p>`;
    const actions = a.ship
      ? `<div class="pair">${btn("paint", "应用涂装", "", ui.flag === a.flag && ui.crest === a.crest)}${btn("berth", "前往泊位")}</div>`
      : "";
    title(
      "东岸船坞",
      `<div class="display-case tide-case vessel-case">
      ${studio(V.hulls[level], detailTools, (level === a.ship ? "现役　" : "预览　") + V.hulls[level])}
      <div class="tide-ledger"><div class="tabs hulls">${stages}</div>
       <h3>帆色与纹章</h3><div class="dye-list">${choices}</div><div class="tabs">${crests}</div>
       <div class="signal-copy"><small>${crewText(g, Frost.route(s), level)}</small>
       <small>进场即可按 <span data-keycap="8">X</span> 支援。横版小队每胜 ${level === 3 ? 1 : 2} 场补满一次，换路线可更换支援。</small></div>
       ${cost}${upgrade}${actions}
       <div class="pair at-berth">${btn("pilot", "掌舵出海")}${btn("atlas", "航海图")}${btn("party", "远征路线")}</div>
      </div></div>`,
      true,
    );
    view.preview(document.getElementById("blueprint"), model);
  }
  function clock(g, view, ui, { title, btn, detailTools }) {
    const wins = g.s.saga.wins,
      rank = ui.rank;
    title(
      "日蚀钟庭",
      `<div class="display-case tide-case vessel-case">
      ${studio("司辰者", detailTools)}
      <article class="tide-ledger"><h2>最后一声钟</h2>
       <p>${passages[5]}</p><div class="tide-guide">
         <p><b>时针</b>先看金光的走向，疾步穿过指针。</p>
         <p><b>日蚀</b>先进青色圆心。红圈出现时立刻撤出。</p>
         <p><b>钟摆</b>打破场边的金色钟摆后才能伤到司辰者。</p>
       </div>${tool(btn, "chartRank", rank, wins + 1, "阶")}
       ${btn("chartEnter:4", "进入钟庭", "cta primary", !g.accessible(4, rank))}${btn("isle:5", "返回海图", "cta")}
      </article></div>`,
      true,
    );
    view.preview(document.getElementById("blueprint"), "keeper");
  }
  function gifts(r, btn) {
    const markers = ["➶", "◈", "❖", "ϟ", "≋", "✦", "◉", "✧", "⚔"];
    return `<div class="gift-offers">${V.offers(r)
      .map((id) => {
        const gift = V.gifts[id];
        return btn(
          "boon:" + id,
          `<i aria-hidden="true">${markers[id]}</i><b>${gift.name}</b><small>${gift.note}</small>`,
          "gift " + gift.mark,
        );
      })
      .join("")}</div>`;
  }
  function course(g, ui, { btn, title, portrait }) {
    const a = g.s.saga,
      r = a.voyage;
    const record = `<div class="log-count"><span>最高 <b>${a.best} 层</b></span><span>返航 <b>${a.completed} 次</b></span><span>星尘 <b>${a.dust}</b></span></div>`;
    const supplies = btn("gems", "星尘镶嵌");
    let html;
    if (!r) {
      html = `<article class="passage prologue">
        <span>霜港 · 远洋航路</span><h2>星潮远航</h2>
        <p>${a.best === V.maximum ? "最深处也留下了你的航标。随时可以挑一条不同的航线。" : "每次选择一条航线，穿越三片海域。第三程的尽头，海龙与司辰者在等你。"}</p></article>
        ${record}
        <div class="set-course">${tool(btn, "depth", ui.depth, Math.min(V.maximum, a.best + 1), "层")}${btn("weigh", "启航", "primary")}</div>
        <small>每次航行有两次机会，击败首领先取星尘，再选一项祝福。失去两次机会后本次航行结束，星尘和物资保留。最高十二层，远航中不享受援助难度加成。</small>
        <div class="pair">${btn("atlas", "航海图")}${supplies}</div>`;
    } else {
      const draw = V.offers(r).length > 0;
      const cards = draw
        ? gifts(r, btn)
        : `<div class="forks">${V.choices(r)
            .map((l) => {
              const foe = zones[l.zone],
                current = V.currents[l.curse];
              return `<section class="fork"><div class="chart-foe" style="--aura:${foe.color}"><div><span>${l.risk ? "险航" : "顺流"} · 星尘 +${l.dust}</span><h2>${foe.name}</h2><small>${foe.boss}</small></div>${portrait(l.zone)}</div>
          <p><b style="color:${current.tone}">${current.name}</b>　${current.note}</p>
          ${btn("leg:" + l.index, l.risk ? "挑战强敌　›" : "沿此路航行　›", l.risk ? "cta" : "cta primary")}</section>`;
            })
            .join("")}</div>`;
      html = `<div class="passage-head"><span>第 ${r.depth} 层　·　已过 ${r.path.length} / 3 程</span><span>机会 × ${r.lives}　·　星尘 ${a.dust}</span></div>
       <h2 class="center">${draw ? "选择一道祝福" : "下一程，去哪里？"}</h2>${cards}
       <p class="boons">${r.boons.length ? "生效中　" + r.boons.map((n) => V.gifts[n].name).join("　·　") : "祝福持续到本次远航结束。"} </p>
       <small>${r.lives === 1 ? "船身受损，再战败一次将结束航行。" : "右侧航线的敌人更强。"} 离开战场会重置本场，回城保留已完成的航程。</small>
       <div class="pennants">${btn("abandon", "结束本次")}${supplies}${btn("close", "回城整备")}</div>`;
    }
    title("星潮远航", html, !!r);
  }
  function gems(g, { title, btn, pay }) {
    const a = g.s.saga;
    const rows = V.gems
      .map((gem, i) => {
        const lv = a.gems[i],
          quote = V.gemCost(a, i),
          factor = i > 1 ? "%" : "";
        const price = quote
          ? `<small><span class="${quote.dust > a.dust ? "warning" : ""}">星尘 ${quote.dust}</span>　${pay(quote.cost)}</small>`
          : "";
        return `<div class="row stone"><i aria-hidden="true" style="--tone:${["#ff9c61", "#7fe9ff", "#ce98ff", "#80e6b3"][i]}"></i>
       <div><b>${gem.name}　${lv} / 6</b><small>${gem.effect} +${lv * gem.value}${factor}${quote ? "　→　+" + (lv + 1) * gem.value + factor : ""}</small>${price}</div>
       ${btn("socket:" + i, quote ? "镶嵌" : "已满", "", !quote)}</div>`;
      })
      .join("");
    title(
      "星尘镶嵌",
      `<h2 class="center">星尘　✦ ${a.dust}</h2>
    <p class="center">消耗星尘和物资强化骑士。更换装备后仍然生效。</p>${rows}
    <div class="pair">${btn("forge", "前往锻造")}${btn("voyage", "星潮远航", "primary")}</div>`,
    );
  }
  function finale(g, { title, btn }) {
    const s = g.s,
      a = s.saga;
    const names = T.regions.filter((_, i) => a.crew & (1 << i)).map((r) => r.ally);
    const crew =
      names.length === 3
        ? "诺拉辨认出第一面帆，索恩拉动钟绳，伊文跟着钟声轻轻哼唱。"
        : names.length
          ? names.join("、") + "和你一起站在码头上。"
          : "港口的铁匠陪你站在码头，听着远处的船钟。";
    const end = a.ending;
    title(
      "归航之夜",
      `<article class="finale">
      <div class="sunbreak" role="img" aria-label="黎明照亮冰海，绯色风帆重返港口"><div><span>霜港历 · 晨曦元日</span><h2>第七声钟</h2></div></div>
      <section><p>${crew} 六盏灯一盏接一盏穿过晨雾。你的座舰打出第七道灯号，冰面上的黑影终于散了。</p>
      <p>远处有人喊了一声你的名字。那声音和出航那天一样，仿佛他们只离开了一个下午。</p>
      <div class="log-count"><span>港城 <b>${s.buildings.length} 栋</b></span><span>船员 <b>${names.length}/3</b></span><span>座舰 <b>${V.hulls[a.ship]}</b></span><span>骑士 <b>Lv.${s.level}</b></span></div>
      ${
        end
          ? `<p class="center">主线终　·　霜港的航路依然敞开</p>
      <div class="pennants">${btn("credits", "制作名单")}${btn("berth", "东岸观景")}${btn("voyage", "星潮远航", "primary")}</div>`
          : btn("ringBell", "鸣钟接船　·　星尘 +4", "cta primary")
      }</section></article>`,
      true,
    );
  }
  function cleared(g, next) {
    const wins = g.clears(g.zone);
    if (g.zone === 3) {
      const tide = g.s.tide;
      return (
        `已讨伐 ${wins} 次　·　现有龙鳞 ${tide.scales} 枚。` +
        (tide.crest ? "潮刃铭文 Lv." + tide.crest + "。" : "返回灯塔可铭刻潮刃。")
      );
    }
    const progress = `已通关 ${wins} 次，最高可挑战第 ${wins + 1} 阶。`;
    if (wins === 1 && g.zone < 2 && g.accessible(g.zone + 1))
      return `已开启${zones[g.zone + 1].name}和${zones[g.zone].name}第 2 阶。`;
    if (g.zone === 2 && !g.s.tide.tower) return progress + "点亮潮汐灯塔可前往沉潮海堤。";
    if (g.zone === 2 && wins === 1 && g.accessible(3)) return progress + "已开启沉潮海堤。";
    return progress + (next ? `第 ${next} 阶胜利可得 ${next * (g.zone + 1)} 枚魂核。` : "");
  }
  function results(g, { btn, lesson = "" }) {
    const win = g.result === "victory",
      a = g.s.saga,
      trail = g.trail,
      leg = g.leg;
    let name = zones[g.zone].name + " · 第 " + g.rank + " 阶";
    const next = FrostLoot.nextRank(g);
    let desc = "回城升级战技、强化装备后再试。";
    let primary = btn("home", "返回霜港", "primary"),
      secondary = btn("retry", "再次挑战");
    if (g.wreck) {
      const w = g.wreck,
        ship = FrostConvoy.routes[w.port].nameplate;
      name = "断潮海眼 · 第 " + g.rank + " 阶";
      const saved = ship + " · 救回 " + w.count + " / 3 箱";
      desc = win
        ? saved + "，货船已脱险。返港卸货时结算船款、货物和港印。"
        : "货船仍在等待救援。战败会重置甲板货箱，已拾取的装备保留。";
      const recap = win
        ? "<b class='co-prize'>" + Frost.slots[w.slot] + "　·　" + w.loot + " · " + w.destination + "</b>"
        : "先抢火药削弱双腕，再击碎心钟。";
      primary = btn("coReport", win ? "追踪返航" : "回航会整备", "primary");
      secondary = win ? btn("home", "返回霜港") : btn("retry", "重试救援");
      desc = recap + "<br>" + desc + "<br>破招 " + w.stops + " 次　·　击断 " + w.downs + " / 2 腕";
    } else if (g.siege) {
      name = FrostBastion.fronts[g.rank - 1].name + "　·　第 " + g.rank + " 阶";
      desc = win
        ? g.siege.broken
          ? "闸墙保住了。下次三闸全守可多得一枚铜螺。"
          : "三闸全守。奖励已包含额外的铜螺。"
        : g.siege.broken > 1
          ? "两闸失守。用蓄力战技引开潮蟹，号令充满后按 F4 修补闸门。"
          : "骑士倒下了。可为一座闸门改装济潮所，靠近它接受治疗。";
      primary = btn("wallReport", "回城布防", "primary");
    } else if (trail) {
      const r = T.regions[g.zone];
      name = r.name + " · 探索 " + trail.visited + "/9";
      desc = win
        ? "取回了" +
          r.heirloom +
          "。" +
          (trail.rescued ? r.ally + " 回到霜港。" : "仍有船员等待救援，可以再次探索。")
        : "已收取的物资会保留。下次探索时，桥梁和房间的位置会变化。";
      if(trail.night){
        name="夜渡 · "+r.name+"　"+trail.visited+"/9";
        desc=FrostKnellUI.receipt(g);
      }
      if (win) primary = btn("nextChart", "查看海图", "primary");
    } else if (leg) {
      name = "远航 " + leg.depth + " 层 · 第 " + (leg.step + 1) + " 程";
      desc = win
        ? (leg.step < 2 ? "靠岸整备，挑选一道祝福。" : "航路已打通。") + "　星尘 +" + g.dustGained
        : a.voyage
          ? "失去一次机会，航线依然保留。"
          : "航行结束。已入库的星尘和战利品会保留。";
      primary = btn("continueRun", a.voyage ? "继续远航" : "查看航行记录", "primary");
      secondary = btn("home", "返回霜港");
    } else if (g.zone === 4 && win) {
      desc = "司辰者的指针坠落，海上的一刻重新开始流动。";
      primary = btn("watchEnd", a.ending ? "回到码头" : "迎接船队", "primary");
      if (a.ending) secondary = btn("home", "返回霜港");
    } else if (win) {
      desc = cleared(g, next);
      if (next) secondary += btn("nextRank", `挑战第 ${next} 阶`, "next-rank");
    } else if (lesson && g.result === "defeat" && g.zone >= 0 && g.zone < 3 && g.rank === 1) desc = lesson;
    if (!win && !leg && !a.aid) desc += " 也可在设置开启战斗援助。";
    const stats = `<small>击破防御 ${g.breaks} 次　完美闪避 ${g.parries} 次${a.ship ? "　船队支援 " + g.salutes + " 次" : ""}${trail ? "　引航灯 " + trail.lamps + " / 2" : ""}</small>`;
    return {
      name,
      summary: stats + "<p>" + desc + "</p>",
      actions: `<div class="pair">${secondary}${primary}</div>`,
    };
  }
  // Keep the physical spoils, combat trace and concurrent expedition on
  // one unbroken sheet. Only the footer leaves the completed encounter.
  function report(game, { btn, hot, portrait, prize, spoils, title, orders = "", series="" }) {
    const win = game.result === "victory",
      m = game.summary,
      s = game.s;
    const end = results(game, { btn, lesson: FrostDebrief.lesson(game, hot) });
    title(
      game.wreck
        ? win
          ? "商船脱险"
          : "救援受挫"
        : game.siege
          ? win
            ? "外闸守住了"
            : "守城失利"
          : win
            ? game.leg
              ? "航路打通"
              : game.trail
                ? "取回信物"
                : game.zone === 4
                  ? "长夜破晓"
                  : "秘境净化"
            : "战斗失利",
      `<div class="center outcome" style="--aura:${zones[game.zone].color}">${series}<div class="combat-spread" tabindex="0" aria-keyshortcuts="PageUp PageDown Home End" data-scroll role="region" aria-label="本场奖励与战斗记录"><section>
      <div class="battle-heading"><div class="effigy">${game.wreck ? '<div class="co-medal"></div>' : portrait(game.zone)}</div><h2>${end.name}</h2>
      <p class="battle-purse"><span>击杀 <b>${m.kills}</b></span> <span>经验 <b>+${m.xp}</b></span> <span>金币 <b>+${m.gold}</b></span> <span>留存装备 <b>${spoils.total}</b></span> <span>魂核 <b>+${m.core}</b></span></p></div>
      ${series ? prize : ""}
      ${game.kindling ? FrostCrossroads.report(game) : ""}
      ${game.trail ? "" : FrostSigils.notice(game)}
      ${game.triggers ? "<small>" + Frost.sigils[s.sigil].name + "　·　本场触发 " + game.triggers + " 次</small>" : ""}
      ${series ? "" : prize}
      ${FrostDefense.recap(game)}
      ${game.siege?.relief ? FrostWinterUI.receipt(game,btn) : ""}
      ${m.scales ? '<b class="seaInk">龙鳞 +' + m.scales + "</b>" : ""}
      </section><section>
      ${FrostArmory.recap(game)}
      ${orders}
      ${FrostReports.support(game)}
      ${end.summary}
      ${win && !game.leg && !game.trail && game.zone===0 && s.wins[0]===1 ? '<div class="winter-outcome"><span>暮林初胜</span>'+btn("chainFresh","断链修院 ›")+btn("winter","铁门之冬 ›")+"</div>" : ""}</section></div>${end.actions}</div>`,
      false,
      false,
    );
  }
  // The footer is outside the scroll region. Page keys must also work
  // when the player has tabbed down to Retry or Return.
  function reportKey(event, root) {
    const code = event.code;
    if (!["PageDown", "PageUp", "Home", "End"].includes(code)) return false;
    const sheet = root.querySelector(".outcome > .combat-spread");
    if (!sheet || sheet.scrollHeight <= sheet.clientHeight) return false;
    const jump = Math.max(1, sheet.clientHeight - 42);
    event.preventDefault();
    if (sheet.contains(document.activeElement) && sheet !== document.activeElement) {
      sheet.focus({ preventScroll: true });
    }
    if (code === "Home" || code === "End") sheet.scrollTop = code === "Home" ? 0 : sheet.scrollHeight;
    else sheet.scrollTop += code === "PageDown" ? jump : -jump;
    return true;
  }
  function panel(g, view, ui, type, h) {
    switch (type) {
      case "atlas":
        if(ui.watch && FrostKnell.available(g.s,ui.index-1)) FrostKnellUI.atlas(g,ui,h,tool);
        else chart(g, ui, h);
        break;
      case "rooms":
        FrostWaystones.panel(g, h);
        break;
      case "ledger":
        ledger(g, h);
        break;
      case "ship":
        dock(g, view, ui, h);
        break;
      case "clock":
        clock(g, view, ui, h);
        break;
      case "voyage":
        course(g, ui, h);
        break;
      case "gems":
        gems(g, h);
        break;
      case "ending":
        finale(g, h);
        break;
      case "abandon":
        h.title(
          "结束本次远航",
          `<p>将清除本次航程和祝福。已获得的星尘、物资和装备会保留。</p><div class="pair">${h.btn("voyage", "继续远航")}${h.btn("endRun", "确认结束")}</div>`,
        );
        break;
      case "credits":
        h.title(
          "烬誓 · 霜港",
          `<section class="acknowledge center"><h2>归航之夜</h2><p>献给每一位为远方留灯的人。</p><small>原作项目　silverlion2 / simlife<br>游戏开发、程序化建模、原创配乐　Codex<br>绘画与纹理　OpenAI 图像生成<br>图形引擎　Three.js · MIT<br>© 2010–2025 three.js authors</small><p>谢谢你带船队回家。</p>${h.btn("ending", "回到霜港", "cta")}</section>`,
        );
        break;
    }
  }
  return { open, panel, state, results, report, reportKey, crewText };
})();
