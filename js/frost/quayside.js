"use strict";
// The construction desk only reads the draft and next-day ledger.
// No UI button can directly spend goods, mutate a resident or grant a prize.
const FrostQuayside = (() => {
  const B = FrostBorough,
    C = FrostCivic,
    F = B.curtain;
  const layers = [
    ["", "街景"],
    ["road", "道路"],
    ["home", "安居"],
    ["labor", "派工"],
    ["fire", "火险"],
    ["fort", "城防"],
    ["2", "供水"],
    ["3", "配餐"],
    ["7", "巡防"],
    ["8", "浴场"],
    ["9", "授课"],
    ["14", "巡演"],
  ];
  const skies = ["暮色", "晴昼", "夜色"];
  const glyph = {
    north: "M12 2 20 21 12 16 4 21Z M12 3V16",
    city: "M3 21V8L7 5 11 8V21M11 12 16 8 21 12V21M2 21H22 M7 15V17 M16 14V16 M16 3V7",
    reset: "M21 12A9 9 0 1 1 17 4 L20 7M20 2V7H15",
    plus: "M4 12H20M12 4V20",
    minus: "M4 12H20",
    eye: "M2 12Q12 -1 22 12Q12 25 2 12 M15 12A3 3 0 1 1 9 12 3 3 0 1 1 15 12Z",
    grid: "M2 4H22V20H2Z M8.6 4V20 M15.3 4V20 M2 9.3H22M2 14.6H22",
    layer: "M2 8 12 3 22 8 12 13Z M2 12 12 17 22 12M2 16 12 21 22 16",
    sun: "M17 12A5 5 0 1 1 7 12 5 5 0 1 1 17 12ZM12 2V4 M12 20V22 M2 12H4 M20 12H22 M4 4L6 6 M18 18L20 20 M20 4L18 6M6 18L4 20",
    undo: "M9 5 3 11 9 17 M3 11H14Q21 11 21 19",
    redo: "M15 5 21 11 15 17 M21 11H10Q3 11 3 19",
    crane: "M2 20H15 M6 20V5H10V20 M3 5H22L7 2Z M19 6V13 Q23 18 18 19 Q16 19 16 16",
    rotate: "M4 12A8 8 0 1 1 12 20 M4 5V12H11",
    paper: "M3 4 9 2 15 5 21 3V20L15 22 9 19 3 21Z M9 2V19M15 5V22",
    snap: "M2 7H7L9 4H15L17 7H22V20H2Z M16 13A4 4 0 1 1 8 13 4 4 0 1 1 16 13",
    pick: "M4 2 20 13 13 14 10 21Z",
    rise: "M4 13 12 5 20 13 M4 20 12 12 20 20",
    cut: "M3 8 12 2 21 8 12 14Z M3 8V16L12 22 21 16V8 M12 14V22 M6 13L18 13",
    remove: "M3 8 11 4 20 6 22 10 17 12 15 10 8 10 4 13Z M10 10 9 21 13 21 14 10",
    cross: "M5 5 19 19M5 19 19 5",
    crest: "M12 2 21 6 20 15 12 22 4 15 3 6Z M7 11 11 15 17 8",
    arrow: "M5 12H19 M12 4 20 12 12 20",
    back: "M5 12H19 M12 4 4 12 12 20",
    store: "M2 8 12 2 22 8 M4 7V21H20V7 M8 21V13H16V21 M8 17H16",
  };
  const sigil = (id, extra = "") =>
    `<svg class="sq-mark ${extra}" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph[id]}"/></svg>`;
  const icon = (k) => k === 21 ? '<i class="sq-icon st-garden"></i>' :
    `<i class="sq-icon" style="background-position:${(100 * (k % 4)) / 3}% ${20 * Math.floor(k / 4)}%"></i>`;
  const key = (s) => `<kbd>${s}</kbd>`;
  const btn = (act, html, cls = "", hint = "", off = false) =>
    `<button type="button" data-sq="${act}" class="${cls}" ${hint ? 'title="' + hint + '" aria-label="' + hint + '"' : ""} ${off ? "disabled" : ""}>${html}</button>`;
  const action = (act, id, hint, on = false, off = false) =>
    btn(act, sigil(id), "sq-tool" + (on ? " on" : ""), hint, off);
  const title = (text, help = "") => `<h3>${text}${help ? "<small>" + help + "</small>" : ""}</h3>`;
  const money = (d, i, n, warn = false) =>
    `<span class="sq-money ${warn ? "short" : ""}" title="${Frost.resources[i]} ${String(n)}">${d.api.resource(i)}${n}</span>`;
  const signed = (n) => (n > 0 ? "+" + n : "" + n);
  const moneyList = (d, payment, zero = "免费") =>
    payment
      .map((n, i) => (n ? money(d, i, n < 0 ? "+" + -n : n, n > d.view.game.s.stock[i]) : ""))
      .join("") || zero;
  const gap = (n) =>
    n >= 1000000 ? (n / 1000000).toFixed(1) + "M" : n >= 10000 ? (n / 1000).toFixed(1) + "k" : n;
  const stat = (name, n, cls = "") =>
    `<div class="sq-pair"><span>${name}</span><b class="${cls}">${n}</b></div>`;
  const pair = (a, b) => `<div class="sq-pair">${a}${b}</div>`;
  const caption = (body, cls = "") => `<p class="${cls}">${body}</p>`;
  const choices = (prefix, list, selected, off = false) =>
    `<div class="sq-picks">${list.map((name, i) => btn(prefix + ":" + i, name, i === selected ? "on" : "", "", off)).join("")}</div>`;
  const dots = (d, id) =>
    `<div class="sq-roofs">${B.colors.map((c, i) => btn("dye:" + i, '<i style="background:#' + c.toString(16).padStart(6, "0") + '"></i>', i === id ? "on" : "", B.paint[i])).join("")}</div>`;
  const plotName = (t) => t.k===21 && t.craft ? B.architect.label(t) : t.k===1 && t.l>1 ? B.deeds.roof(t) :
    t.k ? B.rankName(t) : t.l === 2 ? "石板路" : "泥土路";
  const marks = (k) => `<span class="sq-count">${k}</span>`;
  const occupants = (d) => d.work.homes.reduce((n, l) => n + B.population(l.t), 0);
  function top(d) {
    const g = d.view.game,
      c = g.s.civic;
    const q = d.q,
      w = d.work;
    const time = c.open ? (g.s.paused ? "远征休整" : c.comfort && FrostSouth.designing(d) ? "营造 · 暂缓入夜" : C.pace - c.tick + " 战入夜") : "落成即开市";
    return `<div class="sq-brand">${sigil("city")}<strong>南堤街区</strong><small>${C.seasons[d.season]} · 第 ${c.day + 1} 日</small></div>
      <div class="sq-stock">${g.s.stock.map((n, i) => (i === 3 ? "" : money(d, i, gap(n), q.payment[i] > n))).join("")}</div>
      <div class="sq-day" title="横版小队每胜五场推进一天">${time}</div>
      <div class="sq-manpower" title="街区人口 · 在岗人数 / 可用劳力">人口 <b>${occupants(d)}</b>　派工 <b class="${w.vacancies ? "short" : ""}">${w.workers - w.left}/${w.workers}</b></div>
      ${btn("sally", "南堤守城 " + key("F5"), "sq-drums", "潮线之围 · 在自己的街区布防 (F5)")}
      ${c.south ? btn("walk", "步行巡城 " + key("J"), "sq-trek", "从当前地块步行巡城 (J)") : ""}
      ${btn("exit", "返回霜港 " + key("F6"), "sq-leave", "返回霜港 (F6)")}`;
  }
  function tools(d) {
    const a = (d.pose.a * 180) / Math.PI;
    return `<div class="sq-compass" title="重置北向 (0)">
       ${btn("north", `<span style="transform:rotate(${-a}deg)">${sigil("north")}</span><small>北</small>`, "", "正北向上 (0)")}</div>
      <div class="sq-tools">
      ${action("zoom:-1", "plus", "拉近 (+)")}
      ${action("zoom:1", "minus", "拉远 (−)")}
      ${action("fit", "reset", "全区取景 (Home)")}
      ${action("light", "sun", skies[d.view.mood] + "，切换光照 (L)")}
      ${action("grid", "grid", "显示网格 (G)", d.grid)}
      ${action("cut", "cut", "隐藏遮挡选址的建筑 (X)", d.cut)}
      ${action("snap", "snap", "保存无界面原图 (F)")}
      ${action("clean", "eye", "隐藏界面 (H)")}
      ${btn("help", "?", "", "操作说明 (F1)")}
      </div>`;
  }
  function filters(d) {
    const selected = layers.find((t) => t[0] === d.layer);
    const door = d.api.visiting == null ? -1 : FrostHearthTales.door(d.q.tiles, d.api.visiting);
    const hints = {
      road: "绿色通桥头 · 红色断路",
      home: "绿为满足 · 黄为待改善 · 红为缺餐水",
      labor: "在岗人数 / 需求人数",
      fire: "红为高危 · 绿为有巡防",
      3: "绿为足额 · 红为缺餐",
      fort: "绿已连通 · 红缺补给 · 蓝为烽塔照看",
    };
    return `<div class="sq-filters">${btn("layers", sigil("layer") + (d.layer ? selected[1] : "服务图层") + "　▾", d.layer ? "on" : "", "切换服务图层 (Tab)")}
      ${d.layer ? btn("map:", "关闭 ×") : btn("comfort", d.view.game.s.civic.comfort?"安居模式":"标准模式","sq-policy","切换经营难度，查看夜间救济")}
      ${!d.layer || door < 0 ? btn("works", "街区改善 " + key("I"), "sq-trek", "评估当前街区与未建图纸 (I)") : ""}
      ${door < 0 ? "" : btn("revisit", "回访 " + B.address(door) + " " + key("退格"), "sq-trek", "回到受访住户门口 (Backspace)")}
      ${d.layer ? `<span>${hints[d.layer] || "绿为送达 · 红为未送达"}</span>` : ""}</div>
      ${d.menu ? `<div class="sq-menu">${layers.map(([id, label]) => btn("map:" + id, label, d.layer === id ? "on" : "")).join("")}</div>` : ""}`;
  }
  function heading(k, name, sub, action = "clear") {
    return `<div class="sq-heading">${icon(k)}<div><strong>${name}</strong><small>${sub}</small></div>${action ? btn(action, sigil("cross"), "", "取消选择 (Esc)") : ""}</div>`;
  }
  function bookends(d) {
    const count = B.challenges.filter((a) => d.b.achieved & ~d.b.claim & (1 << a.id)).length;
    return `<div class="sq-bookends">${btn("goods", "仓库 " + key("O"), "", "共用仓库、今夜粮票与人手")}${btn("awards", sigil("crest") + "契约" + (count ? marks(count) : ""))}</div>`;
  }
  const levelText = (t) =>
    t.k === 1 ? B.population(t) + " 位居民" : "等级 " + t.l + " / " + B.types[t.k].top;
  function batteries(d) {
    const fort = d.net.fort;
    const lines = F.names.map((name, i) => {
      const row = fort?.lanes[i];
      const state = "+" + (row?.hp || 0) + " 耐久　+" + (row?.power || 0) + "%";
      return stat(name + " · " + ["A–F", "G–K", "L–Q"][i], state, row?.hp || row?.power ? "good" : "muted");
    });
    return title("外闸增援", d.q.changed ? "图纸试算" : "F4 守城") + lines.join("") +
      stat("烽塔减火险", (fort?.cover.size || 0) + " 处", fort?.cover.size ? "good" : "muted");
  }
  function fortInfo(d) {
    const fort = d.net.fort;
    const locked = FrostBastion.requirement(d.view.game.s, 1);
    const first = fort?.parts.find((t) => fort.source[t.at] < 0);
    const status = first ? btn("locate:" + first.at,  B.address(first.at) + " " +
      B.rankName(first) + " 缺补给　›", "wide short") : "";
    return title("南堤城防", (fort?.live || 0) + " / " + (fort?.parts.length || 0) + " 处连通") +
      status +
      caption("先从桥头 I1 铺路。在路上架城门，从门边拖出城墙，墙边建烽塔。") +
      btn("raid", (FrostRaidSurvey.has(d) ? "勘查粮道" : "亲守粮仓") + "　" + key("B"), "wide", "黑帆劫粮 · 查看敌军与街图") +
      btn("sally", "潮线之围　" + key("F5"), "wide sq-primary", "按现有街区迎战海兽") +
      btn("yard", "军械坊　" + key("P"), "wide", "生产弹药，架设抛石机") +
      btn("place:0", "铺街道　›", "wide") +
      batteries(d) + caption("墙加耐久，塔增器械威力与修补。断开补给，烽火熄灭。", "muted") +
      btn("bastion", "查看三闸布防　" + key("F4"), "wide") +
      (locked ? caption("出战需" + locked, "gold") : "") +
      (d.layer === "fort" ? "" : btn("map:fort", sigil("layer") + "查看城防分区", "wide"));
  }
  function fireAlert({ now, next }) {
    if (!now.length && !next.length) return "";
    const fresh = next.filter((at) => !now.includes(at)).length;
    const label = !now.length
      ? `今夜起火预警 · ${fresh} 处`
      : `当前火情 ${now.length} 处 · ` + (fresh ? `今夜新增 ${fresh} 处` : `夜后 ${next.length} 处`);
    const address = B.address(now[0] ?? next[0]);
    return btn("issue:fire", label + "　›", "wide short",
      `定位 ${address}，查看火险与巡防。当前起火 ${now.length} 处，今夜结束后预计有 ${next.length} 处。`);
  }
  function summary(d) {
    if (d.tab === 4 || d.layer === "fort") return fortInfo(d);
    const c = d.view.game.s.civic,
      work = d.work,
      n = d.future.south.last;
    const lost = work.stages.filter((l) => !l.linked && !F.fort(l.t)).length;
    const empty = d.q.tiles.length === 1;
    const intro = !d.b.ticks && d.b.tiles.length === 1;
    if (empty)
      return `<div class="sq-hero">${icon(7)}${icon(1)}${icon(3)}</div>${title("从一座桥开始")}
      ${caption("把街道接到桥头 I1，再沿街放下民居、井亭和街市。")}
      ${btn("village", sigil("paper") + "试铺桥头聚落", "sq-primary wide", "放入一张可以继续编辑的图纸")}
      ${d.view.game.hall >= 3 ? btn("metropolis", sigil("city") + "试铺港口新城", "wide") : ""}
      ${btn("larder","预览储粮街　"+key("Y"),"wide","建设常平仓，沿街送粮")}
      ${caption("图纸可自由修改，确认施工才扣除材料。", "muted")}`;
    let note = "";
    if (d.fires.now.length || d.fires.next.length) note = fireAlert(d.fires);
    else if (lost) note = btn("issue:road", lost + " 座建筑没有接通街道　›", "wide short");
    else if (d.net.fort && d.net.fort.live < d.net.fort.parts.length)
      note = btn("map:fort", "城防缺补给　›", "wide short");
    else if (work.vacancies) note = btn("issue:labor", "缺少 " + work.vacancies + " 名工人　›", "wide short");
    else if (n.unhealthy) note = btn("issue:home", n.unhealthy + " 户缺基本供应　›", "wide short");
    else if (intro) note = caption("聚落将迎来第一批住户。点击施工确认费用。", "good");
    else if (n.pop > occupants(d))
      note = caption("今晚预计迁入 " + (n.pop - occupants(d)) + " 名居民。", "good");
    else note = caption("点击建筑查阅住户需求、配送路线和升级方案。", "muted");
    const data = c.south?.last, forecastAid = d.ticket.army.aid;
    const paid = c.edict?.last?.day === data?.tick ? c.edict?.last?.aid || 0 : 0;
    // Opening a crate and eating it can fall on two different nights.
    const eaten = data?.supper ? (data.supper.loaves + data.supper.fish) / 2 : data?.used;
    const forecast =
      title("入夜预报", d.q.changed ? "图纸试算" : "已含远征补给") +
      stat("人口", occupants(d) + " → " + n.pop) +
      stat("有水有餐", n.served + " / " + work.homes.length + " 户") +
      stat("南堤实收", "+" + (n.coin - forecastAid) + " 金币", "good") +
      (forecastAid ? stat("其中已扣军饷", forecastAid + " 金币", "gold") : "") +
      stat("巡防到户", n.watched + " 户") +
      stat("麦收 · 烤制", n.harvest + " 袋 · " + n.bread + " 份");
    return `<div class="sq-titleline"><strong>${d.q.changed ? "待建方案" : "南堤总览"}</strong><small>${work.stages.length} 栋 · ${d.net.roads.length} 街</small></div>
    ${note}${d.tab===1||work.homes.some(B.supper.short)?btn("larder","常平仓 · 开仓赈粮　"+key("Y"),"wide"):""}${forecast}
    ${
      data?.tick
        ? `<div class="sq-ledger">${title("上夜实收", "第 " + data.tick + " 日")}
      ${stat("送餐 · 实收", eaten + " 份 · " + (data.coin - paid) + " 金币")}
      ${paid ? stat("其中已扣军饷", paid + " 金币", "gold") : ""}
      ${data.extinguished ? stat("扑灭火情", data.extinguished + " 处") : ""}
      ${data.launch ? stat("交付船舶", data.launch + " 艘") : ""}</div>`
        : ""
    }
    ${btn("help", "查看经营指南　›", "sq-plain")}`;
  }
  function placing(d) {
    const spec = B.types[d.k],
      moving = d.mode === "move";
    const [w, h] = B.sizeOf(d.k, d.r);
    const cost = moving ? "免费搬迁" : moneyList(d, spec.cost);
    const info = moving ? "将保留等级、住户和火险。" : spec.tip;
    const below = spec.waterfront ? "至少一格要临海" : "连接桥头 I1 的街道";
    if (F.fort(spec)) {
      return heading(d.k, (moving ? "迁移" : "建造") + spec.name, "1 × 1 · 自动接角") +
        `<div class="sq-quote">${cost}</div>` + caption(spec.tip) +
        (d.k === F.gate ? btn("place:0", "先从桥头铺路　›", "wide") : "") + batteries(d) +
        (moving ? "" : title("旗色", B.paint[d.color]) + dots(d, d.color));
    }
    return (
      heading(
        d.k,
        (moving ? "迁移" : "建造") + spec.name,
        "占地 " + w + " × " + h + " · " + (spec.jobs ? spec.jobs + " 人" : "免派工"),
      ) +
      `<div class="sq-quote">${cost}</div>${caption(info)}${caption(below, "gold")}
      ${d.k ? btn("rotate", sigil("rotate") + "转向　" + ["南", "东", "北", "西"][d.r] + " " + key("R"), "wide") : ""}
      ${spec.radius ? stat("服务脚程", spec.radius + " 格泥土路") : ""}
      ${!d.k ? caption("拖动铺路，或点断路建筑接到桥头。自动借用旧街，优先少铺新路。", "good") : moving ? "" : title("屋顶与装饰", B.paint[d.color]) + dots(d, d.color)}
      ${caption(moving ? "左键落位，右键取消。" : "左键放置，右键退出建造。", "muted")}`
    );
  }
  function trip(d) {
    const run = d.dispatch;
    if (!run) return "";
    if (run.to === B.gate) {
      const label = run.k === 15 ? "本车从老城仓库取货" : "本车前往老城仓库";
      return btn("goods", label + "　›", "sq-plain sq-trip", "查看今夜库存");
    }
    const stop = d.work.by.get(run.to);
    const job =
      run.k === 3
        ? ({ 2:"面包", 64:"鲜鱼",66:"面包与鱼" }[stop.plate.market] || "空载")
        : { 2: stop.open ? "清水" : "空载", 7: "巡防", 8: "洗浴", 9: "授课", 14: "巡演" }[run.k];
    const address = B.address(run.to);
    return btn(
      "locate:" + run.to,
      "本车　" + job + " → " + address + "　›",
      "sq-plain sq-trip",
      "查看 " + B.rankName(stop.t) + " " + address,
    );
  }
  function inspectors(d) {
    const t = d.net.cells[d.selected],
      l = d.work.by.get(d.selected);
    if (!t) {
      return (
        title(B.address(d.selected) + " · 空地") +
        stat("地理", B.options[d.selected].length < 4 ? "临海" : "内街") +
        stat("相邻街道", B.options[d.selected].filter((n) => F.road(d.net.cells[n])).length + " 条") +
        caption("用下方的建造栏选择图纸，左键放置。") +
        btn("clear", sigil("back") + "返回总览", "wide")
      );
    }
    const spec = B.types[t.k],
      k = t.k,
      jobs = B.staffed(t),
      address = B.address(t.at);
    const protectedGate = t.at === B.gate;
    const titleline = heading(t.k, protectedGate ? "桥头街" : plotName(t), address + " · " + levelText(t));
    const family=k===10?"court":B.architect.family(k);
    const style=family?btn("studio",sigil("paper")+(t.craft?B.architect.label(t):"自选"+B.architect.families[family].name+"样式")+" "+key("N"),"wide sq-custom"):"";
    const branch=B.deeds.supported(k);
    const deed=t.permit?B.deeds.branches(t,t.l)[t.permit-1][0]:"";
    const tree=branch?btn("advance",sigil("rise")+(t.l<spec.top?"建筑升级":"查看等级")+
      " · "+t.l+"/"+spec.top+(deed?"　"+deed:" "+key("U")),"wide sq-improve"):"";
    const canRise = !branch && t.l < spec.top;
    const needHall = !F.road(t) && B.deeds.hallFor(t,t.l+1) > d.view.game.hall;
    const extra = canRise ? (F.road(t) ? B.pavingCost : k===21 ? B.types[10].cost.map((n,i)=>n-spec.cost[i]) : spec.cost.map((n) => n * (t.l + 1))) : [];
    const rise = canRise
      ? btn(
          "improve",
          sigil("rise") +
            (F.road(t) ? "铺石" : k===21 ? "开放庭园" : "升级") +
            (needHall ? "　需议事厅 " + (t.l + 1) + " 级" : moneyList(d, extra)),
          "wide sq-improve",
          "将升级费用加入图纸",
          !!needHall,
        )
      : "";
    const move = !F.road(t) ? btn("move", "搬迁") : "",
      rotate = k && !F.fort(t) ? btn("spin", "转向 " + key("R")) : "";
    const actions =
      rise +
      (!protectedGate
        ? `<div class="sq-picks">${move}${rotate}${btn("demolish", k === F.gate ? "拆门保留街道" : "拆除", "short")}</div>`
        : "");
    if(k===21) {
      const park=t.l===2, open=park&&l.linked;
      const neighbors=d.work.homes.filter(home=>home.surroundings.includes(t.at)).length;
      return titleline+style+caption(park?"公共庭园 · 道路通到桥头时，为两格内的住户各添一处景观。":"私人庭院 · 不用临街，不占工人。付费开放并接通桥头，可为两格内的住户增加景观。")+
        (park ? stat("服务住户",open?neighbors+" 户":"未接通桥头",open?"good":"short"):"")+
        caption("守城时收起摆件，保留铺地。","muted")+dots(d,t.c)+actions;
    }
    if (F.fort(t)) {
      const fort = d.net.fort, src = fort.source[t.at];
      const sub = k === F.gate ? t.l === 2 ? "石板路" : "泥土路" : F.names[F.lane(B.xy(t.at)[0])];
      return heading(k, plotName(t), address + " · " + sub) +
        caption(src < 0 ? l.need[0] : "补给畅通 · " + B.address(src) + " 城门", src < 0 ? "short" : "good") +
        style + actions + batteries(d) + caption(spec.tip, "muted") + dots(d, t.c) +
        btn("map:fort", sigil("layer") + "查看城防分区", "wide");
    }
    if (!l) {
      const cost = d.net.bridge.cost[t.at];
      return (
        titleline + style +
        caption(protectedGate ? "唯一的老城入口。道路、派工与物流都从这里开始。" : spec.tip) +
        stat("距桥头", cost >= 32767 ? "未接通" : cost * 0.5 + " 脚程", cost >= 32767 ? "short" : "good") +
        actions +
        btn("issue:road", sigil("layer") + "查看路网", "wide")
      );
    }
    // One hold can be full while the other still takes cargo. Show both
    // sides of the same forecast beside the selected workshop.
    const made = l.made.length ? "今夜 " + l.made.join(" · ") : "",
      need = l.linked ? l.need.join(" · ") : "断路 · 按 1 打开街巷，选「街道」再点建筑接路。";
    const message =
      made && need
        ? caption(`<span class="good">${made}</span><span class="short">${need}</span>`, "sq-tally")
        : made || need
          ? caption(made || need, made ? "good" : "short")
          : "";
    const burning = B.danger(t), after = d.fires.next.includes(t.at);
    const risk = stat(
      burning ? "火情停用" : "火险 " + t.risk + "%",
      burning
        ? after ? "明日仍停用" : "夜后恢复"
        : after ? "今夜将起火" : l.warded || (k === 7 && l.open) ? "巡防保护" : "未巡防",
      t.risk >= 78 ? "short" : l.warded ? "good" : "gold",
    );
    const service = B.services.includes(k)
      ? stat("服务名额", l.targets.length + " / " + B.capacity(t)) +
        stat("可达脚程", B.reach(t) + " 格泥土路")
      : "";
    const job = jobs
      ? stat("派工顺序", l.team + " / " + jobs + " 人") +
        choices("priority", ["停工", "普通", "优先"], t.priority)
      : "";
    let home = "";
    if (k === 1) {
      const next = d.future.south.tiles.find((p) => p.at === t.at);
      const routes = B.services.map((kind) => {
        const id=kind===3&&l.from[20]?20:kind;
        const src = l.from[id],
          label = ["水", "食", "巡", "浴", "学", "戏"][B.services.indexOf(kind)];
        return btn(
          "path:" + id,
          label,
          (d.path === id ? "on " : "") + (src ? "good" : "muted"),
          src ? B.types[id].name + " " + B.address(src.at) + " · 查看路线" : "缺" + B.types[id].name,
          !src,
        );
      });
      home =
        stat("安居", t.h + " → " + next.h + " / 19") +
        `<div class="sq-bar"><i style="width:${(100 * t.h) / 19}%"></i></div>` +
        stat("景观减去噪声",signed(l.score),l.score>0?"good":l.score<0?"short":"")+
        stat("今晚口粮", l.plate.food + " / " + l.plate.need + " 份", B.supper.short(l) ? "short" : "good") +
        (l.plate.food ? caption(B.supper.label(l),"muted") : "") +
        `<div class="sq-paths">${routes.join("")}</div>`;
      const src = l.from[d.path],
        route = src && (d.path===20?src.visits.find(v=>v.at===l.at):d.work.walks.find((w) => w.from === src.at && w.to === l.at));
      if (route)
        home += btn(
          "locate:" + src.at,
          B.types[d.path].name + " " + B.address(src.at) + " · " + route.cost * 0.5 + " 脚程　›",
          "sq-plain good",
        );
    }
    return (
      titleline + tree + style +
      trip(d) +
      message +
      home +
      service +
      FrostGrainDesk.selected(d,t,btn,stat) +
      FrostFoundry.selected(d,t,btn,stat) +
      job +
      (k === 15 ? stat("全港船材", d.b.keels + " / 4") + stat("已交付", d.b.ships + " 艘") : "") +
      (k === 10 ? "" : risk) +
      (d.net.fort?.cover.has(t.at) ? caption("烽塔照看 · 火险每日增幅减 3", "good") : "") +
      actions +
      dots(d, t.c) +
      caption(spec.tip, "muted")
    );
  }
  function stamping(d){
    const g=B.architect.families[d.brush];
    const label=B.architect.label({k:d.k,craft:d.craft});
    const methods={
      house:"左键新建，点已有民居只改外观。",
      court:"左键拖出一片庭院。相邻浅水池可连成一片。选中后可升级为公共庭园。",
      street:"沿街拖动，空地铺路，旧路换装。保留原来的铺石等级。",
      yard:"在已有的工坊或公共建筑上拖动，统一装修门前。"
    };
    return heading(d.k,label,g.name+" · 连续施工") +
      caption(methods[d.brush]) +
      stat("改造", "免费 · 保留等级","good")+
      (d.brush==="yard"?"":stat("新建每格",moneyList(d,B.types[d.k].cost)))+
      dots(d,d.color)+
      (["court","house"].includes(d.brush)?btn("rotate","转向 · "+FrostStudio.turn[d.r]+" "+key("R"),"wide"):"")+
      btn("studio","继续设计 "+key("N"),"wide sq-custom")+
      btn("clear","收起工具 "+key("Esc"),"wide");
  }
  function panel(d) {
    const main =
      d.mode === "stamp" ? stamping(d) :
      d.mode === "place" || d.mode === "move"
        ? placing(d)
        : d.mode === "remove" || d.mode === "rise"
          ? title(d.mode === "remove" ? "拆除工具" : "升级工具") +
            caption(
              d.mode === "remove"
                ? "点击建筑或街道加入拆除计划。拆除旧屋会迁出住户，并返还部分物资。"
                : "点击建筑升一级。沿街拖动，整段铺石，每格 1 铁 1 金。跳过已有石板，保留城门和花砖。",
            ) +
            btn("clear", "取消 " + key("Esc"), "wide")
          : B.land(d.selected)
            ? inspectors(d)
            : summary(d);
    return `<div class="sq-scroll">${main}</div>${bookends(d)}`;
  }
  function palette(d) {
    const level = d.view.game.hall;
    const items = B.types.filter((p) => p.group === d.tab);
    const cards = items.map((spec) => {
      const locked = spec.hall > level;
      const active = d.mode === "place" && d.k === spec.k;
      const hint =
        spec.k === 0
          ? "按住拖动铺路"
          : spec.k === 1
            ? "供水配餐入户"
            : spec.k === 10
              ? "改善邻里景观"
              : ["进口远洋货物", "巡演减免开销", "建船赚取港印", "拖动接墙", "架在街上", "接墙守望", "生产投石弹药", "仓储和放粮"][spec.k - 13];
      const label =
        items.length === 3
          ? `<div class="sq-legend"><b>${spec.name}</b><em>${hint}</em>
        <span>${spec.w} × ${spec.d}　·　${spec.jobs ? spec.jobs + " 人" : "免派工"}</span></div>`
          : `<span>${spec.name}</span>`;
      return btn(
        "place:" + spec.k,
        `${icon(spec.k)}${label}${locked ? "<small>厅 " + spec.hall + " 级</small>" : ""}`,
        "sq-card" + (active ? " on" : ""),
        spec.name + " · " + (locked ? "需议事厅 " + spec.hall + " 级" : spec.tip),
        locked,
      );
    });
    return `<div class="sq-palette">
      <div class="sq-toolbar">
      ${B.sets.map((text, k) => btn("tab:" + k, text + " " + key(k + 1), d.tab === k ? "on" : "")).join("")}
      ${btn("studio","营造 "+key("N"),"sq-draw"+(d.mode==="stamp"?" on":""),"营造所 · 自选建筑和庭院 (N)")}
      <i></i>${action("clear", "pick", "查看建筑 (Esc)", d.mode === "inspect")}
      ${action("riser", "rise", "批量升级 (U)", d.mode === "rise")}
      ${action("wreck", "remove", "拆除工具 (Delete)", d.mode === "remove")}
      </div>
      <div class="sq-cards ${cards.length === 3 ? "sq-wide" : ""}">${cards.join("")}</div></div>`;
  }
  function budget(d) {
    const q = d.q;
    const rate = q.changed ? `<span class="sq-cost">${moneyList(d, q.payment)}</span>` : "";
    const choices =
      action("undo", "undo", "撤销 (Ctrl+Z)", false, !d.history.length) +
      action("redo", "redo", "重做 (Ctrl+Y)", false, !d.futureOps.length);
    return `<div class="sq-total">
      <div class="sq-pair">${q.changed ? "<b>待建 " + (q.built + q.moved + q.removed + q.improved) + " 项</b>" : btn("folio:desk", "图册 " + key("K"), "short", "查看赠图、框选街区、带走图纸和收藏")}<div>${choices}</div></div>
      ${rate}
      ${
        q.changed
          ? btn(
              "confirm",
              sigil("crane") + (q.afford ? "确认施工" : "查看短缺") + " " + key("↵"),
              "wide sq-primary",
            )
          : btn("plans", sigil("paper") + (d.stored ? "街区图纸 · 续建" : "街区图纸"), "wide")
      }
    </div>`;
  }
  const lesson = `<div class="sq-lessons">
    <section><h3>一条街养活两户人家</h3>
    <p>选「街道」拖动铺路，或点断路建筑，沿旧路接回 I1 桥头，优先少铺新路。按 U 沿已有街道拖动，沿最短街段铺石。蓝线指路，绿格施工。泥土路每格 1 脚程，石板路只要 0.5。</p>
    <p>井亭供水、街市分餐。谷田供小麦，面包窑用两袋小麦做三份面包。临水渔栈能补鲜鱼。南堤每户默认一份。治城令可改两岸同粮。</p>
    <h3>营造与扩建</h3>
    <p>按 I 查看街区改善。用左右键比较接路、铺石和增建设施的入夜效果。回车把这一项加入图纸，按 I 可接着试算，Ctrl+Z 整项撤销。最终核价后才会施工。</p>
    <p>未施工时按 F6 选「暂存回港」，可以去冒险、等远征送货。回港按 F6 续建，撤销和重做记录都会保留。每位角色本次游玩只暂存一张，读档或重载后失效。</p>
    <p>K 翻开营造图册看赠图。拖框选一片街区，按 R 转向，点击新址，按回车试铺。按 O 可读入别的图册。</p>
    <p>N 设计房屋、庭院、路面或门前。选中建筑按 N 只改这座，也能拿同款连刷。拖框铺庭院，拖线铺街。图纸可撤销，回车核对再施工。</p>
    <p>营造所按 G 绘门牌或花砖。左绘右擦，Z 近看。点「拓样」后切换到另一页，点「印上」沿用图案。G 返回构件。换战旗不会改变已建的街道。</p>
    <p>设计民居时按 V 布置屋子，按 R 转家具。保留内装、核价施工后，选这户按 J 上街，走近门口按 U 进屋。</p>
    <p>点选住宅、工坊或服务建筑按 U 查看扩建。住宅安居达 4、9、14 点后可以依次扩建，第一次扩建选工匠户或商户。阁楼层数只是外观。</p>
    <h3>晋升与消防</h3>
    <p>安居达到 5、10、15 时住户晋阶。安排浴场、授课、巡防和花园，留意布、陶器和香料。窑炉紧邻住宅会影响安居。</p>
    <p>给望火楼留人手。火险达到 100 会停工，巡防优先赶往危险地块。可在图层中查看断路与空缺。</p>
    <h3>城防与外闸</h3><p>按 5 切到城防。门架在通往 I1 的街道上，墙从门接出，塔需贴墙。断开一段就可能失去补给。拖动筑墙，到路口先架门。烽塔照看两格内的楼房，仍需望火楼灭火。</p>
    <p>西 A–F、中 G–K、东 L–Q。各段每墙增 4 耐久，上限 24。每塔器械威力与修补增 5%，上限 10%。F4 开战时以已施工的布局为准。</p></section>
    <section><h3>电脑操作</h3>
    <dl>${[
      ["左键", "选中、放置，按住拖动铺路"],
      ["右键 / Esc", "取消工具或返回上一级"],
      ["中键拖动", "环绕并调节俯仰角"],
      ["左键拖动", "查看模式下平移"],
      ["WASD / 方向键", "平移镜头"],
      ["滚轮 · Q / E", "围绕指针缩放 · 转动"],
      ["双击 · Home", "拉近查看 · 全区取景"],
      ["1 至 5 · R", "切换图纸 · 转向"],
      ["U · Delete", "升级 · 拆除"],
      ["Ctrl+Z / Y", "撤销 / 重做"],
      ["Tab · G · X", "图层 · 网格 · 遮挡处理"],
      ["L · H · F", "光照 · 隐藏界面 · 原图"],
      ["J · 到街上", "选中楼房后从临街侧步行巡城"],
      ["O · 仓库", "看粮票、军饷与派工，核对七日库存"],
      ["Y · 常平仓", "存粮、开仓、试算未来七夜"],
      ["B · 黑帆劫粮", "施工前勘查，建成后守仓"],
      ["F5 · P", "守城 · 军械坊排产"],
      ["F4 · 三闸", "查看城防与布置器械"],
      ["K", "营造图册 · 框选与换机"],
      ["Enter · F6", "确认施工 · 离开南堤"],
    ]
      .map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`)
      .join("")}</dl></section></div>`;
  function ticket(d) {
    const { old, army, south, half } = d.ticket, w = d.work;
    const remnant=(name,n)=>n?name+"柜台留有半份"+(n===1?"面包":"鱼")+"。":"";
    const remaining=remnant("老城",half)+remnant("南堤",south.tray?.half);
    const row = (label, r, need, tax) => `<tr><td>${label}</td><td>${r.bread}</td><td>${r.fish}</td>
      <td class="${r.bread + r.fish < need ? "short" : "good"}">${r.bread + r.fish} / ${need}</td><td>${signed(tax)}</td></tr>`;
    const homes = row("老城", old, old.need, old.tax), quay = row("南堤", south, south.need, south.tax);
    const guards = row("闸卫", army, army.need, -army.wage);
    const joint = army.joint && army.bridge;
    const notice = old.cut ? "老城有 " + old.cut + " 户缺水或无人送餐。南堤井亭和街市只服务本区。" :
      old.short ? old.short + " 户老城住户缺粮。查看余粮或安排小队运鱼。" :
      w.vacancies ? "有 " + w.vacancies + " 个岗位缺人。调整优先级，或让更多住户安家。" :
      south.bread + south.fish < south.need ? "南堤缺餐。查看街市的配送范围和仓库预留。" :
      south.tray?.dry ? "南堤有 "+south.tray.dry+" 户未接水，检查井亭的覆盖范围和用工。" :
      south.tray?.quay ? "两岸同粮 · 南堤每户 "+(south.tray.units/2)+" 份。缺水和缺粮都会影响民心。" :
      "南堤每户用一份口粮。老城居民依照治城令领粮。";
    const fund = joint ? "两岸合饷 · 南堤代付 " + army.aid + " / " + army.grant + " 金" :
      army.joint ? "城门未通桥头 · 今夜仍由老城发饷" : "老城独支军饷";
    const policy = joint ? "两岸住户先领粮。南堤仅用当晚住户税补军饷，交船款除外。" :
      army.joint ? "按 5 选城防，在通往 I1 的路上架门，让南堤分担军饷。" :
      "签发两岸合饷并打通城门后，南堤可用住户税补足军饷。";
    const gap = !army.call || army.call === army.duty ? "" :
      army.call > army.hands ? "留足老城底班后人手不足。" :
      army.reserve < army.need ? "军粮不足，每两名闸卫需一份粮。" :
      old.tax + army.grant < army.need ? "当夜税款不足，每两名闸卫需一金。" :
      "每晚用一匹布训练一名新卫。";
    return `<section class="sq-ticket">
      ${title("今夜粮票", d.q.changed ? "图纸试算" : "预计发放")}
      <table><thead><tr><th>分发</th><th>面包</th><th>鱼</th><th>领粮 / 所需</th><th>税饷</th></tr></thead>
        <tbody>${homes}${joint ? quay + guards : guards + quay}</tbody></table>
      ${caption(notice + remaining, old.cut || old.short ? "short" : "")}
      <div class="sq-picks">
        ${btn("ward", "老城四季推演　›", "", "在老城规划供水与送餐")}
        ${d.view.game.s.civic.open || d.q.changed ? btn("edict", "治城令　›", "", "调整征调与军饷") : ""}
      </div>
      ${title(fund)}
      ${caption(policy, army.joint && !joint ? "short" : "muted")}
      ${title("南堤派工", (w.workers - w.left) + " / " + w.workers + " 人")}
      ${stat("常工 " + w.regulars + "　住户帮工 " + w.residents, "老城支援 " + w.spare)}
      ${stat("老城征调 " + army.hands + " 人　已训 " + army.trained, "当值 " + army.duty + " / " + army.call + " 人", army.duty < army.call ? "short" : "")}
      ${caption(gap || "老城留足底班、征卫和加班人手，余下的支援南堤。", gap ? "short" : "muted")}
    </section>`;
  }
  function goods(d) {
    const s = d.view.game.s,
      c = s.civic,
      b = c.south;
    const today = d.baseStock,
      tomorrow = d.future.goods;
    const week = d.week;
    const rows = B.provisions.map(
      (name, i) =>
        `<tr><td>${name}</td><td>${today[i]}</td><td>${tomorrow[i]}</td><td class="${today[i] > tomorrow[i] ? "short" : "good"}">${signed(tomorrow[i] - today[i])}</td><td>${week.goods[i]}</td></tr>`,
    );
    return `<p>南堤与老城共用仓库。每类容量 ${C.room(s)}，金库 ${c.bank}，港印 ${c.seals}。</p>
      <table><thead><tr><th>货物</th><th>今日</th><th>入夜</th><th>增减</th><th>七日后</th></tr></thead><tbody>${rows.join("")}</tbody></table>
      ${title("老城储备", b ? "立即生效" : "首次施工后可调整")}
      ${choices("rule", B.rules, d.b.rules, !b)}
      <p>老城居民先用货物。预留比例保护剩余库存，南堤当日新产出可直接使用。</p>
      ${caption((s.paused ? "小队恢复后，" : "") + (s.company.itinerary ? "按路书" : "按路线") + "和图纸推演，不含手动交易。七日后 " + week.south.last.pop + " 人，交船共 " + week.south.ships + " 艘。", "good")}
      ${!c.open ? caption("首次施工开市，赠货仅一次，不计入产量。", "muted") : ""}
      ${btn("office", "前往老城城政厅　›", "wide")}`;
  }
  function awards(d) {
    const b = d.b;
    const relief = d.work.homes.filter((l) => l.plate?.relief).length;
    const forecast = d.q.changed ? "图纸试算" : "入夜预报";
    const rule = "领救济的住户当夜不计入契约户数，安居和税收照常。";
    const notice = caption(`<b class="gold">${forecast} · 救济 ${relief} 户</b>　${rule}`);
    return `${notice}<div class="sq-awards">${B.challenges
      .map((a) => {
        const taken = b.claim & (1 << a.id),
          ready = b.achieved & (1 << a.id);
        return `<div>${icon([1, 5, 7, 9, 13, 15, 14][a.id])}
       <section><strong>${a.title}</strong><small>${a.desc}</small></section><div>
       ${btn("claim:" + a.id, taken ? "已领取" : ready ? "领取" : "待达成", ready && !taken ? "sq-primary" : "", "", !!taken || !ready)}
       <small>${a.seals} 港印 · ${a.gold} 金币</small></div></div>`;
      })
      .join("")}</div>`;
  }
  function supperBand(w, legend) {
    const { base, week, report } = w;
    if (base.length !== 7 || (w.pick && week?.length !== 7)) return legend;
    const rows = week || base;
    const now = report.draft ? "现图" : "现状";
    const loss = week ? week.findIndex((r, i) => r.fed < base[i].fed) : -1;
    const drop = rows.findIndex((r, i) => i > 0 && r.fed < rows[i - 1].fed);
    const short = rows.findIndex((r) => r.fed < r.homes);
    const alert = loss >= 0 ? loss : drop >= 0 ? drop : short;
    const relief = rows.filter((r) => r.relief).length;
    const day = (i) => (i ? "第" + (i + 1) + "夜" : "今夜");
    const total = (i) => day(i) + " " + (week ? base[i].fed + " → " : "") + rows[i].fed + " 户";
    let note = rows[6].dry ? "七夜足餐 · 第7夜仍有 " + rows[6].dry + " 户缺水" : "七夜均足餐";
    if (!rows[0].homes) note = "沿街画民居后可查看配送";
    if (alert >= 0) {
      const row = rows[alert];
      const gap =
        loss >= 0
          ? "比" + now + "少 " + (base[alert].fed - row.fed) + " 户"
          : drop >= 0
            ? "比上夜少 " + (rows[alert - 1].fed - row.fed) + " 户"
            : row.homes - row.fed + " 户缺餐";
      note = day(alert) + " " + gap + (row.issue ? " · " + row.issue : "");
    }
    const details = (r, i) =>
      day(i) +
      " · 足餐 " +
      r.fed +
      " / " +
      r.homes +
      " 户，有水有餐 " +
      r.served +
      " 户，领救济 " +
      r.relief +
      " 户。公共仓余小麦 " +
      r.wheat +
      "、面包 " +
      r.bread +
      "、鲜鱼 " +
      r.fish +
      (r.issue ? "。" + r.issue : "");
    const line = (name, list, compare = false) =>
      '<tr><th scope="row">' +
      name +
      "</th>" +
      list
        .map((r, i) => {
          const color = !compare || r.fed === base[i].fed ? "" : r.fed > base[i].fed ? "good" : "short";
          const info = details(r, i);
          return `<td class="${color}" title="${info}" aria-label="${info}">${r.fed}</td>`;
        })
        .join("") +
      "</tr>";
    return `<section class="sq-works-week" id="sqWorkWeek" aria-label="南堤七夜足餐推演">
        <div class="sq-works-explainer">
          <div class="sq-works-sum"><b>足餐</b><span>${total(0)}</span><span>${total(6)}</span></div>
          <p class="${loss >= 0 ? "short" : alert >= 0 ? "gold" : "good"}">${note}</p>
          ${legend}
        </div>
        <div><table aria-label="逐夜足餐户数">
          <thead><tr><th scope="col">夜次</th>${rows.map((_, i) => '<th scope="col" class="' + (i === alert ? "gold" : "") + '">' + (i + 1) + "</th>").join("")}</tr></thead>
          <tbody>${line(now, base)}${week ? line("改善", week, true) : ""}</tbody></table>
          <small>沿用当前路书、派工和仓规${relief ? " · 含救济 " + relief + " 夜" : ""}</small>
        </div></section>`;
  }
  function improvement(d) {
    const { report, pick, index, changed } = d.works;
    const { before, offers, hall, locks } = report;
    const swap = offers.length > 1;
    const book = before
      ? title("入夜试算", (report.draft ? "当前图纸" : "当前街区") + (pick ? " → 改善后" : ""))
      : "";
    const missing = locks.map((k) => B.types[k].name).join("、");
    const locked =
      (missing ? caption("议事厅 2 级解锁" + missing, "muted") : "") +
      (report.idle.length
        ? caption(
            "可检查停工派单　" + report.idle.map((at) => B.address(at) + B.types[d.net.cells[at].k].name).join("、"),
            "gold"
          )
        : "");
    const numbers = (to) => {
      const rows = [
        ["cut", "断路建筑", "处"],
        ["served", "有水有餐", "户"],
        ["water", "送水", "户"],
        ["fed", "足餐", "户"],
        ["watch", "巡防覆盖", "户"],
        ["risk", "高危未巡防", "处"],
        ["fire", "夜末火情", "处"],
        ["bath", "浴场", "户"],
        ["school", "授课", "户"],
        ["relief", "其中领救济", "户"],
        ["pop", "南堤人口", "人"],
        ["hands", "在岗", "人"],
        ["spare", "余工", "人"],
        ["missing", "缺工", "人"],
      ];
      return (
        '<div class="sq-works-numbers">' +
        rows
          .map(([k, label, unit]) => {
            const same = !to || before[k] === to[k];
            if (
              same &&
              !["served", "spare", "hands"].includes(k) &&
              (to || !["water", "fed", "cut", "watch", "risk", "fire", "missing"].includes(k))
            )
              return "";
            return stat(
              label,
              before[k] + (same ? "" : " → " + to[k]) + " " + unit,
              same ? "" : k === "hands" || k === "spare" || k === "relief" ? "gold" : "good"
            );
          })
          .join("") +
        "</div>"
      );
    };
    let body = "",
      legend = "";
    if (pick) {
      const o = pick,
        at = B.address(o.at);
      const roads = o.ops.filter((op) => op.op === "place" && !op.k).length;
      const stones = o.ops.filter((op) => op.op === "rise").length;
      const name =
        o.kind === "start"
          ? "桥头聚落"
          : o.kind === "supply"
            ? "补齐供餐"
            : o.kind === "build"
              ? "增建" + B.types[o.k].name
              : [roads && "接路 " + roads + " 格", stones && "铺石 " + stones + " 格"].filter(Boolean).join(" · ");
      const bill = (amounts) =>
        amounts
          .map((n, i) => (n ? ["木", "铁", "符文", "魂核", "金"][i] + (n < 0 ? " +" + -n : " " + n) : ""))
          .filter(Boolean)
          .join("　") || "无";
      const short = o.payment.map((n, i) => Math.max(0, n - d.view.game.s.stock[i]));
      const addresses = [...o.homes, ...o.sites].map(B.address).join(" · ");
      const gains = [o.homes.length && o.homes.length + " 户", o.sites.length && o.sites.length + " 处设施"]
        .filter(Boolean)
        .join("、");
      const explanation =
        o.kind === "start"
          ? "两户民居、井亭、街市、谷田、面包窑、望火楼和花园"
          : o.kind === "supply"
            ? o.ops.map((op) => B.address(op.at) + B.types[op.k].name).join(" · ")
            : o.kind === "build"
              ? at + " · " + (roads ? "含延街 " + roads + " 格" : "利用现有街道")
              : stones
                ? B.types[o.k].name + "可达 " + at
                : "桥头可达 " + at;
      const updated = changed ? caption("供需或报价已更新，请重新核对。", "gold") : "";
      const left = o.after;
      const pending = [
        left.cut && "断路 " + left.cut + " 处",
        left.homes - left.water && "缺水 " + (left.homes - left.water) + " 户",
        left.homes - left.fed && "缺餐 " + (left.homes - left.fed) + " 户",
        left.risk && "高危 " + left.risk + " 处",
      ].filter(Boolean);
      body =
        updated +
        '<div class="sq-works-name">' +
        icon(o.kind === "build" || o.kind === "supply" ? o.k : o.kind === "start" ? 1 : 0) +
        "<div><strong>" +
        name +
        "</strong><small>" +
        explanation +
        "</small></div></div>" +
        caption("受益 " + gains + "　" + addresses, "gold") +
        '<div class="sq-works-price">' +
        stat("本项造价", bill(o.cost)) +
        (report.draft ? stat("全图实付", bill(o.payment)) : "") +
        (!o.afford ? stat("全图尚缺", bill(short), "short") : "") +
        stat("议事厅 " + hall + " 级", o.required + " 级可建") +
        "</div>" +
        book +
        numbers(o.after) +
        (pending.length ? caption("仍有 " + pending.join(" · "), "gold") : "") +
        locked +
        caption("加入后按 I 再评估。Ctrl+Z 整项撤销，核价并确认施工后才扣款。", "muted");
      legend =
        '<div class="sq-works-legend"><b class="good">绿格 · 施工</b>' +
        (o.paths.length ? "<b>蓝线 · 街道</b>" : "") +
        '<b class="gold">金框 · 受益</b></div>';
    } else if (before) {
      const note =
        report.issue ||
        (report.blocked || before.missing
          ? "当前派工紧张。先补足劳力，或暂停次要工坊后再试。"
          : before.cut
            ? "留出通往桥头的空地。城墙和烽塔需要接通城门。"
            : report.idle.length
              ? "附近有停工的设施。点选楼房，可恢复派工后再看效果。"
              : !before.homes
                ? "沿街画几户民居，再来核对供水与送餐。"
                : before.fed < before.homes
                  ? "未找到能补餐的空地或路段。按 Y 查看存粮、配送与预留。"
                  : before.water < before.homes || before.risk
                    ? "给井亭或望火楼留出临街空地，再检查派工。"
                    : "现有住户水餐齐备。扩建街区后可重新评估。");
      body = title("暂无合适的增建或接路") + caption(note) + locked + book + numbers(null);
    } else body = caption(report.issue, "short");
    const band = supperBand(d.works, legend);
    return `<div class="sq-cardbox" role="dialog" aria-modal="true" aria-label="街区改善" data-name="works" ${band!==legend?'aria-describedby="sqWorkWeek"':""}>
        <header><strong>街区改善</strong>${action("dismiss", "cross", "关闭 (Esc)")}</header>
        ${
          swap
            ? '<div class="sq-works-steps">' +
              action("worksStep:-1", "back", "上一项 (←)") +
              "<b>方案 " +
              (index + 1) +
              " / " +
              offers.length +
              "</b>" +
              action("worksStep:1", "arrow", "下一项 (→)") +
              "</div>"
            : ""
        }
        <main aria-live="polite">${body}</main><footer>
        ${pick && !pick.afford ? btn("supply", "远征备料 " + key("R"), "sq-primary") : btn("dismiss", "返回 " + key("Esc"))}${pick ? btn("worksUse", "加入图纸 " + key("Enter"), "sq-primary", "", !pick.afford) : ""}
        </footer></div>${band}`;
  }
  const draftLimit = "暂存只在本角色本次游玩有效。重载游戏或读档后失效。";
  const stashButton = (d, main) => btn(
    "stash",
    (d.destination ? "暂存并离开" : "暂存回港") + (main ? " " + key("Enter") : ""),
    main ? "sq-primary" : "",
    "保留图纸和撤销记录，不施工、不扣料。" + draftLimit,
    !!d.q.error
  );
  function drawing(day, steps, redo, q) {
    return '<div class="sq-draft-summary">' +
      title("第 " + (day + 1) + " 日图纸", "可撤销 " + steps + " 组　可重做 " + redo + " 组") +
      caption("新建 " + q.built + "　改造 " + q.improved + "　搬迁 " + q.moved + "　拆除 " + q.removed) +
      "</div>";
  }
  function recover(d) {
    const p = d.paper;
    if (!p) return { heading: "暂存已失效", text: caption("当前街区没有待恢复的图纸。"), buttons: btn("dismiss", "返回") };
    const q = p.current, old = p.saved;
    let text = drawing(p.day, p.steps, p.redo, old);
    if (d.dialog === "dropDraft")
      return {
        heading: "放弃暂存图纸？",
        text: text + caption("将清除这份暂存和撤销记录。已建街区和远征安排不变，放弃后无法找回。"),
        buttons: btn("dropNow", "确认放弃", "short") + btn("dismiss", "保留图纸 " + key("Esc"), "sq-primary"),
      };
    if (d.dialog === "replaceDraft")
      return {
        heading: "替换原来的暂存图纸？",
        text: title("原暂存", "替换后无法找回") + text +
          title("当前图纸", "只暂存，不施工") + drawing(d.day, d.history.length, d.futureOps.length, d.q) +
          caption(draftLimit, "muted"),
        buttons: btn("replaceNow", d.destination ? "替换并离开" : "替换并回港", "short") +
          btn("dismiss", "继续编辑 " + key("Esc"), "sq-primary"),
      };
    if (q && !q.built && !q.improved && !q.moved && !q.removed) {
      text += caption("当前没有待建项目。续建后按 Ctrl+Y 恢复已撤销的修改。", "gold");
    } else if (q) {
      const short = q.payment.map((n, i) => n > d.view.game.s.stock[i]
        ? Frost.resources[i] + " " + (n - d.view.game.s.stock[i]) : "").filter(Boolean);
      if (old.payment.some((n, i) => n !== q.payment[i]))
        text += stat("暂存时估价", moneyList(d, old.payment));
      text += stat("按当前街区核算", moneyList(d, q.payment)) +
        stat("预计迁出", old.displaced === q.displaced ? q.displaced + " 人" : old.displaced + " → " + q.displaced + " 人", q.displaced ? "short" : "") +
        (q.capped ? caption("仓库余量有限，已扣除放不下的回收材料。", "short") : "") +
        (short.length ? caption("尚缺 " + short.join("、") + "。续建后可按 Enter 核价，再按 R 备料。", "short") :
          caption("物资已齐。续建后仍可编辑，确认施工才会扣料。", "good"));
    } else {
      text += caption("暂时无法续建 · " + p.error, "short") +
        caption("原稿仍在，未套用任何修改。可以先查看街区，处理冲突后再试。");
    }
    return {
      heading: "南堤有一张暂存图纸",
      text: text + caption("选「暂不恢复」可从已建街区开始，稍后从「街区图纸」取回。" + draftLimit, "muted"),
      buttons: btn("dropDraft", "放弃暂存", "short") + btn("dismiss", "暂不恢复 " + key("Esc")) +
        btn("restore", sigil("paper") + "续建图纸 " + key("Enter"), "sq-primary", "", !q),
    };
  }
  function dialog(d) {
    if (d.requisition) return FrostRequisitionUI.card(d, { btn, action, key });
    const q = d.q;
    let text = "",
      buttons = "",
      heading = "";
    switch (d.dialog) {
      case "resume":
      case "dropDraft":
      case "replaceDraft":
        ({ heading, text, buttons } = recover(d));
        break;
      case "works": return improvement(d);
      case "folio": return FrostFolioDesk.panel(d,{btn,key,sigil,money,action});
      case "studio": return FrostStudio.studio(d);
      case "advance": return FrostStudio.advance(d);
      case "comfort": {
        const c=d.view.game.s.civic;
        heading="经营难度 · "+(c.comfort?"安居":"标准");
        text=title("安居","适合专心造城")+
          caption("前十夜优先留出应急口粮，以后只在缺餐时补。全城每夜最多补两份，送到能收到食物的人家，不能出售。")+
          caption("南堤火险增长减缓。编辑老城建筑、在南堤营造或有待施工图纸时，城镇暂缓入夜，横版小队仍可带货。离线照常结算。")+
          title("标准","原有经营节奏")+
          caption("按原有火险和口粮结算。施工期间，远征仍会推进入夜。")+
          caption("可随时切换，保留建筑、等级和资源。两种模式的副本战斗难度相同。","muted")+
          stat("上一夜的救济",(c.last?.relief||0)+" 份");
        buttons=btn("dismiss","返回")+btn("restMode:0","用标准模式",!c.comfort?"on":"","",!c.comfort)+btn("restMode:1","用安居模式",c.comfort?"on":"sq-primary","",!!c.comfort);
        break;
      }
      case "survey":
        ({heading,text,buttons}=FrostRaidSurvey.dialog(d,{btn,key,stat,caption,moneyList}));
        break;
      case "larder":
        ({heading,text,buttons}=FrostGrainDesk.dialog(d,{btn,title,caption,icon,key,moneyList}));
        break;
      case "yard":
        ({heading,text,buttons}=FrostFoundry.dialog(d,{btn,title,caption,icon,key}));
        break;
      case "swapWard":
      case "enlist": {
        const move = d.dialog === "swapWard";
        const g = d.view.game;
        const q = d.offer = FrostSallyCharter.review(g, move);
        heading = move ? "打通老城送餐线" : "首班闸卫　·　两岸合饷";
        buttons = move&&d.wardStore!=null?btn("larder","返回常平仓"):btn("sally","返回守城");
        if(!q){
          text = caption("这项建议已不适用。可在老城四季推演里自行调换地块。");
        }else if(move){
          text = caption("把旧城民居移到桥西，把铁匠铺换到桥东。两栋建筑会一起搬迁，原有等级和外观保留。") +
            stat("本次费用", "免费","good")+
            stat("老城缺水", q.before.thirsty+" 户　→　"+q.after.thirsty+" 户","good")+
            stat("老城缺餐", q.before.hungry+" 户　→　"+q.after.hungry+" 户","good")+
            caption("确认后立即搬迁并存档。若有自己的规划，可以跳过这一步。","muted");
          buttons += btn("submitWard","确认对调","sq-primary");
        }else{
          const {policy,change,first,second}=q;
          const issue=FrostSallyCharter.cause(second);
          text = caption("两岸先供住户，再用老城和南堤的税粮供养闸卫。每天最多用一匹布训练一人，每两人共领一份口粮和一金。") +
            stat("征卫上限", policy.watch+" 人　→　"+change.watch+" 人")+
            stat("军饷", FrostOrdinance.funding[policy.joint]+"　→　两岸合饷")+
            stat("预计今晚", first.duty+" 人 · "+first.wage+" 金 · "+first.wage+" 粮")+
            stat("预计明晚", second.duty+" 人 · "+second.wage+" 金 · "+second.wage+" 粮",issue?"short":"good")+
            caption(issue || "横版小队每胜 5 场入夜。换班后再来布防。","gold")+
            caption(q.changed?"其余税率、配给、食谱和麦酒政策都保持不变。":"已按这份班表当值。","muted");
          if(q.changed)buttons+=btn("submitWard","签发治城令","sq-primary");
          buttons+=btn("edict","自行调整");
        }
        break;
      }
      case "sally": {
        heading = "潮线之围　·　南堤守城";
        const s = d.view.game.s, count = FrostGatewatch.count(s);
        const log = FrostSally.ledger(s), need = FrostSally.need(s);
        const plan = d.q.changed ? [] : FrostSally.ground.gatePlan(s);
        const food = !d.q.changed && FrostSally.ground.quarterPlan(s);
        const sign = !d.q.changed && s.civic.open && count < 2;
        const transfer = sign && FrostSallyCharter.review(d.view.game,true);
        const paid = s.civic.edict?.last;
        const roster = s.bastion.muster.order.slice(0, count).map(id => FrostGatewatch.roles[s.bastion.muster.roles[id]].name);
        text = `<div class="sq-watch">${icon(18)}<section>${title("守住桥头 I1", "三波 · 战术暂停")}${caption("守军和烽塔自动迎敌。调人、开闸、抢修，让兽群绕进交叉火力。")}</section></div>` +
          stat("本班 " + count + " 人", roster.join(" · ") || "未领饷", count >= 2 ? "good" : "short") +
          (d.q.changed ? caption("先确认施工。布防只采用已经完工的街区。", "gold") :
          food?.length&&!s.civic.open ? caption("预览粮仓防线并确认施工，同时开市。", "gold") :
          need ? caption(need + "。", "gold") : caption("布防时锁定本班人手，下一次换班照常结算。", "muted")) +
          (food?.length && need ? btn("quarterPlan", icon(5)+"预览粮仓防线　·　民居、面包窑与城防", "wide sq-plan sq-primary") : "") +
          (sign ?
            (transfer?btn("swapWard","老城缺水缺餐　·　查看对调建议","wide","核对旧城铁匠铺与民居的位置"):"") +
            (paid ? stat("今晚还需 " + (C.pace-s.civic.tick) + " 次远征胜利", "已训 " + paid.trained + " 人") : "")+
            btn("enlist",s.civic.edict?.watch>=2&&s.civic.edict?.joint?"核对两日粮饷":"试排首班闸卫　·　征两人，合饷","wide sq-primary") : "")+
          (d.q.changed ? btn("confirm", "核对施工清单", "wide sq-primary") : need ? "" :
          `<div class="sq-waves">${FrostSally.fronts.map((f, i) => {
            const locked = FrostSally.need(s, i+1);
            const entry = log.wins[i] ? (log.best[i]/1000).toFixed(1) +  " 秒 · 无破口 "  + log.intact[i] + " 次" :
              (i && !log.wins[i-1] ? "先守住上一关" : "首胜可得 1 港印");
            return btn("garrison:"+(i+1),`<b>${["Ⅰ","Ⅱ","Ⅲ"][i]}</b><section><strong>${f.name}</strong><small>${entry}</small></section><span>${locked ? "未解锁" : "布防 ›"}</span>`,
              locked ? "" : "sq-trek",locked || f.hint,!!locked);
          }).join("")}</div>`)+
          (d.view.game.hall>=2 ? btn("yard",icon(19)+"军械库　"+key("P")+"　"+B.engine.read(s.civic).bins.join(" / ")+"　›","wide fy-open","生产弹药，架设抛石机") : "")+
          caption("每关首胜和首次无建筑倒塌各奖 1 港印。战损仅留在本局，征用的粮布与弹药即时出库。", "muted");
        buttons =
          (plan.length && need ? btn("gatePlan", "只修城防", food?.length ? "" : "sq-primary", "只补空地，施工前可撤销") : "") +
          (s.civic.open ? btn("edict", "治城令 · 征兵") : btn("office", "城政厅 · 开市")) +
          (count ? btn("posts", "闸卫换岗") : "") +
          btn("dismiss", "返回图纸");
        break;
      }
      case "help":
        heading = "南堤经营指南";
        text = lesson;
        break;
      case "awards":
        heading = "南堤发展契约";
        text = awards(d);
        break;
      case "goods":
        heading = "全城仓库 · 七日预报";
        text = goods(d);
        buttons = btn("larder","常平仓 · 七夜送粮　"+key("Y")) + btn("dismiss","返回图纸");
        break;
      case "plans": {
        heading = "街区图纸";
        if (d.b.tiles.length > 1) {
          text =
            caption("保存建筑外观、街道、派工与工坊方向。套用只补空地，新住户需自行达标扩建。") +
            btn("blueprintSave", "保存当前布局", "sq-primary wide");
        } else {
          text =
            btn("village", icon(1) + "桥头聚落　·　适合开局", "wide sq-plan") +
            btn("metropolis", icon(14) + "港口新城　·　议事厅三级", "wide sq-plan", "", d.view.game.hall < 3);
        }
        if (d.library)
          text += btn(
            "blueprintUse",
            icon(13) + "套用本机图纸　·　" + d.library.length + " 处",
            "wide sq-plan",
          );
        else text += caption("已建街区可保留一份本机图纸，在其他角色或重建时使用。", "muted");
        text+=btn("folio",sigil("store")+"营造图册　·　赠图与换机　"+key("K"),"wide");
        if (d.stored) text = (d.history.length || d.futureOps.length
          ? caption("另有暂存图纸。离开后按 F6 可重新选择续建。", "gold")
          : btn("resume", sigil("paper") + "续建暂存图纸", "wide sq-primary")) + text;
        break;
      }
      case "leave":
        heading = q.changed ? "图纸尚未施工" : "保留编辑记录？";
        text = drawing(d.day, d.history.length, d.futureOps.length, q) +
          (q.error ? caption("图纸已变化 · " + q.error + "。请先撤销失效的步骤。", "short") :
            caption((d.view.game.s.paused ? "小队正在休整，暂存不会派出远征。" : "暂存后可等小队送货或先去冒险。") +
              "街区按已建布局结算，回港按 F6 续建。")) +
          (d.stored ? caption("已有另一张暂存图纸，替换前会请你确认。", "gold") : "") +
          caption("只留草稿，不施工、不扣料。" + draftLimit, "muted");
        buttons = btn("discard", "放弃本稿并离开", "short") + btn("dismiss", "继续编辑 " + key("Esc")) +
          (q.afford && q.changed && !q.error ? btn("confirm", "核对施工") : "") + stashButton(d, true);
        break;
      case "confirm": {
        heading = q.afford ? "核对施工" : "物资不足";
        const c = d.view.game.s.civic;
        text = `<div class="sq-report">
          ${stat("新建", q.built + " 项")}${stat("改造 · 搬迁", q.improved + " · " + q.moved)}
          ${stat("拆除", q.removed + " 项")}${stat("迁出", q.displaced + " 人", q.displaced ? "short" : "")}
          <hr>${stat("造价", moneyList(d, q.cost, "无"))}
          ${stat(
            "回收",
            moneyList(
              d,
              q.credit.map((n) => -n),
              "无",
            ),
          )}
          ${stat("实际支出", moneyList(d, q.payment))}
          ${stat("入夜人口 · 南堤实收", d.future.south.last.pop + " 人 · " + (d.future.south.last.coin - d.ticket.army.aid) + " 金币", "good")}
          ${d.net.fort || c.south?.tiles.some(F.fort) ? batteries(d) : ""}
          ${d.net.fort && d.net.fort.live < d.net.fort.parts.length ? caption("有 " + (d.net.fort.parts.length - d.net.fort.live) + " 处城防缺补给，接通后才生效。", "short") : ""}
          ${q.capped ? caption("回收材料先用于本次施工。仓库放不下的部分已从回收量中扣除。", "short") : ""}
          ${q.displaced ? caption("将迁出 " + q.displaced + " 位居民。迁移工具可保留住户。", "short") : ""}
          ${
            !q.afford
              ? caption(
                  "尚缺 " +
                    q.payment
                      .map((n, i) =>
                        n > d.view.game.s.stock[i]
                          ? Frost.resources[i] + " " + (n - d.view.game.s.stock[i])
                          : "",
                      )
                      .filter(Boolean)
                      .join("、"),
                  "short",
                )
              : ""
          }
          ${!c.open ? caption("施工即开市，每五胜结算。赠货仅一次，不计入产量。", "gold") : ""}
          ${caption("施工后立即存档，无法撤销。", "muted")}</div>`;
        buttons =
          btn("dismiss", "返回图纸") +
          (q.changed && !q.error ? stashButton(d, false) : "") +
          (!q.afford && q.changed ? btn("supply", "远征备料 " + key("R"), "sq-primary") : "") +
          (FrostRaidSurvey.has(d) ? btn("raid", "勘查粮道 " + key("B")) : "") +
          btn("build", sigil("crane") + "开始施工", "sq-primary", "", !q.afford || !q.changed);
        break;
      }
      default:
        return "";
    }
    if (d.dialog === "goods" || d.dialog === "confirm")
      text = `<div class="sq-settlement"><section class="sq-books">${text}</section>${ticket(d)}</div>`;
    return `<div class="sq-cardbox" role="dialog" aria-modal="true" aria-label="${heading}" data-name="${d.dialog}">
      <header><strong>${heading}</strong>${d.dialog==="yard"&&d.yardNote?.day===d.day?'<span class="good" role="status">'+d.yardNote.text+'</span>':""}${action("dismiss", "cross", "关闭 (Esc)")}</header>
      <main>${text}</main>${buttons ? `<footer>${buttons}</footer>` : ""}</div>`;
  }
  function hints(d) {
    const selected = d.net.cells[d.selected];
    const abbr =
      d.mode === "inspect"
        ? selected
          ? B.address(selected.at) + " · " + plotName(selected)
          : "查看"
        : d.mode === "move"
          ? "搬迁"
          : d.mode === "remove"
            ? "拆除"
            : d.mode === "rise"
              ? "升级"
              : B.types[d.k].name;
    return `<b>${abbr}</b><span>${d.mode === "inspect" ? "左键拖动平移 · 双击拉近" : "左键放置 · 右键取消"}</span>
      <span>滚轮缩放 · 中键环绕</span><span>${key("F1")} 帮助</span>`;
  }
  function setup(d) {
    const root = d.root;
    root.innerHTML = `<header class="sq-top"></header><aside class="sq-panel"></aside>
      <div class="sq-service"></div><div class="sq-rail"></div><div class="sq-bottom">
      <div class="sq-hints"></div><div class="sq-dock"></div></div>
      <div class="sq-modal" hidden></div>`;
    root.hidden = false;
  }
  const content = new WeakMap();
  function render(d, only = "") {
    const root = d.root;
    const draw = (id, html) => {
      const box = root.querySelector(".sq-" + id);
      if (content.get(box) === html) return;
      const scroll = box.querySelector(".sq-scroll,main");
      const before = scroll?.scrollTop || 0;
      const same = d.current === d.selected && d.previousMode === d.mode &&
        (id !== "modal" || d.lastSupply === !!d.requisition) &&
        (d.dialog !== "works" || id !== "modal" || d.previousOffer === d.works.index);
      box.innerHTML = html;
      content.set(box, html);
      const next = box.querySelector(".sq-scroll,main");
      if (next && same) next.scrollTop = before;
    };
    // Retain the same buttons between ticks, including pointer capture and focus.
    if (only === "rail") {
      draw("rail", tools(d));
      return;
    }
    root.classList.toggle("sq-hidden", d.clean);
    draw("top", top(d));
    draw("dock", palette(d) + budget(d));
    if (only === "stock") return;
    draw("panel", panel(d));
    draw("rail", tools(d));
    draw("service", filters(d));
    draw("hints", hints(d));
    const modal = root.querySelector(".sq-modal");
    modal.hidden = !d.dialog;
    for (const o of root.children) if (o !== modal) o.inert = !!d.dialog;
    draw("modal", dialog(d));
    d.lastSupply = !!d.requisition;
    if(d.dialog==="folio") FrostFolioDesk.mount(d);
    if(d.dialog==="studio" || d.dialog==="advance" || d.stand) FrostStudio.mount(d);
    d.previousMode = d.mode;
    d.previousOffer = d.works?.index;
    d.current = d.selected;
  }
  return { setup, render, layers, skies, plotName };
})();
