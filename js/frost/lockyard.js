"use strict";
// The yard is an editor for the one bridge that stands in town. Unpaid
// refit previews and camera controls never alter the loaded character.
const FrostLockyard = (() => {
  const W = FrostTideworks,
    C = FrostCivic,
    Q = FrostCompany;
  const fragments = new WeakMap();
  const stages = ["筑桩", "架梁", "试车", "通航"];
  const digit = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  const state = () => ({
    tab: 0,
    design: 0,
    source: 0,
    weight: 1,
    hook: 1,
    projection: false,
    chart: false,
    lens: Art.lockspan.defaults(),
    api: null,
  });
  const stock = (v) => (v > 9999 ? Math.floor(v / 1000) + "千" : v);
  const frameName = (i) => W.frames[i].name + "桥";
  const ready = (w) => w.load.reduce((a, _, i) => a + W.ready(w, i), 0);
  function badge(s) {
    const w = s.tideworks;
    if (!w?.stage) return "北堤待建";
    if (w.stage < 3) return frameName(w.frame) + " · " + stages[w.stage];
    if (ready(w)) return ready(w) + " 单到港";
    return W.shifts[w.shift].name + "班 · " + w.load[w.shift] + "/" + W.shifts[w.shift].load;
  }
  const short = (s) => "潮轮引桥" + (s.tideworks?.stage === 3 && ready(s.tideworks) ? " ◆" : "");
  const entry = (s, btn, cls = "") =>
    btn("lockyard", cls === "lock-door" ? short(s) : "潮轮引桥　·　" + badge(s), cls);
  function open(g, u) {
    const w = g.s.tideworks;
    Object.assign(u, state(), { design: w.frame, source: Frost.route(g.s), weight: w.weight, hook: w.hook });
    if (w.stage === 1) u.lens.clock = 1.5;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) u.lens.hold = true;
  }
  const status = (text, good) => '<span class="' + (good ? "ly-good" : "ly-warn") + '">' + text + "</span>";
  function material(p, resource) {
    const names = { stock: Frost.resources, loot: Q.names, goods: C.goods, glass: ["潮晶"] };
    const icon =
      p.kind === "stock"
        ? resource(p.id)
        : p.kind === "loot"
          ? FrostCamp.art(p.id)
          : '<i class="ly-gem ' + p.kind + '"></i>';
    return (
      '<div class="ly-material">' +
      icon +
      names[p.kind][p.id] +
      " " +
      status(stock(p.have) + " / " + p.qty, p.have >= p.qty) +
      "</div>"
    );
  }
  const quote = (lines, api) =>
    '<div class="ly-cost">' + lines.map((p) => material(p, api.resource)).join("") + "</div>";
  const tabs = (u, list, current, cmd, extra = "") =>
    '<div class="ly-switch ' +
    extra +
    '">' +
    list.map((item, i) => u.api.btn(cmd + ":" + i, item, i === current ? "active" : "")).join("") +
    "</div>";
  function frames(u, w, idx) {
    return tabs(
      u,
      W.frames.map(
        (m, i) =>
          m.name +
          "<small>" +
          (w.stage === 3
            ? i === w.frame
              ? "服役中"
              : w.rigs[i]
                ? "可换装"
                : "待营造"
            : W.shifts[i].name + " +1") +
          "</small>",
      ),
      idx,
      "lockFrame",
      "ly-frames",
    );
  }
  function routeLine(s, i, btn) {
    const active = Frost.route(s) === i,
      name = Frost.jobs[i].name;
    const hint = active ? (s.paused ? "小队休整中" : "正在运回 " + Q.names[i]) : "换线会重开本战";
    const option =
      active && !s.paused
        ? btn("party", "查看远征 ›")
        : btn(
            "lockRoute:" + i,
            FrostRoadbook.redirect(s, i, active ? "继续远征" : s.paused ? "派队出发" : "派往此地", "派遣"),
          );
    return (
      '<div class="ly-route">' +
      FrostCamp.art(i) +
      "<div><b>" +
      name +
      "</b><small>" +
      hint +
      "</small></div>" +
      option +
      "</div>"
    );
  }
  const progress = (step) =>
    '<ol class="ly-road">' +
    stages
      .map(
        (label, i) =>
          '<li class="' +
          (step === i ? "now" : step > i ? "done" : "") +
          '"><i>' +
          (step > i ? "✓" : i + 1) +
          "</i>" +
          label +
          "</li>",
      )
      .join("") +
    "</ol>";
  function phase(s, u) {
    const { btn } = u.api,
      w = s.tideworks,
      i = w.frame;
    const cost = W.bill(s, w.stage, i),
      can = W.affordable(cost);
    const plan = frames(u, w, i);
    const buildLabel = "lockBuild:" + w.stage + "," + i;
    if (!w.stage) {
      return (
        "<h3>从北堤到灯礁</h3><p>先修两岸桥墩，再用小队带回的工料与秘境魂核架梁。开桥后，每场远征都能为港城装货。</p>" +
        plan +
        '<div class="ly-note"><b>' +
        W.frames[i].type +
        " · " +
        W.shifts[i].name +
        "专长</b><small>" +
        [
          "粮车优先，补充面包、布匹、陶器或鲜鱼。",
          "辎重优先，为下一次出征备好一份军需。",
          "海船优先，交换不同远征路线的小队材料。",
        ][i] +
        "所有桥型都能轮换班次。</small></div>" +
        '<div class="ly-heading"><b>桥墩用料</b><small>架梁前可免费改图</small></div>' +
        quote(cost, u.api) +
        btn(buildLabel, "在北堤筑桩", "primary ly-submit", !can) +
        (!can
          ? routeLine(s, cost[0].have < cost[0].qty ? 0 : 1, btn)
          : '<small class="ly-next">下一步需要魂核 1、' +
            Q.names[i] +
            " 4 和" +
            C.goods[C.routeGoods[i]] +
            " 2。" +
            Frost.jobs[i].name +
            "可带回后两种材料，开市后才会收货。</small>")
      );
    }
    if (w.stage === 1) {
      const core = s.stock[3] < 1;
      return (
        "<h3>选择桥跨</h3>" +
        plan +
        '<div class="ly-heading"><b>' +
        W.frames[i].type +
        " · " +
        frameName(i) +
        "</b><small>架梁时扣除</small></div>" +
        quote(cost, u.api) +
        routeLine(s, i, btn) +
        (!s.civic.open
          ? '<div class="ly-route"><div><b>需先签署开市令</b><small>赠货仅一次，不计产量。每五胜结算。</small></div>' +
            btn("lockFound", "同意开市") +
            "</div>"
          : "") +
        (core
          ? '<div class="ly-route"><div><b>缺少魂核</b><small>亲自通关任一 3D 秘境可得。</small></div>' +
            btn("gates", "选择秘境 ›") +
            "</div>"
          : "") +
        btn(buildLabel, "架设" + frameName(i), "primary ly-submit", !can || !s.civic.open)
      );
    }
    return calibrate(s, u, false);
  }
  function calibrate(s, u, refit) {
    const w = s.tideworks,
      { btn } = u.api;
    const i = refit ? u.design : w.frame,
      weight = refit ? u.weight : w.weight,
      hook = refit ? u.hook : w.hook;
    const torque = weight * hook,
      target = W.frames[i].moment,
      even = torque === target;
    const lines = W.bill(s, refit ? 3 : 2, i);
    const funded = W.affordable(lines);
    const label = refit ? "营造并换装" + frameName(i) : "锁紧配重 · 开桥";
    const hint = even ? "受力平衡" : torque < target ? "偏轻 · 加重或外移" : "偏重 · 减重或内移";
    return (
      (refit ? "" : "<h3>校准配重</h3><small>调节压铁数量和挂点距离，让两侧力矩相等。</small>") +
      '<div class="ly-gauge"><div class="ly-heading"><span>配重 <b>' +
      weight +
      " × " +
      hook +
      " = " +
      torque +
      "</b></span>" +
      status(hint, even) +
      "<span>桥面 <b>" +
      target +
      "</b></span></div>" +
      '<div class="ly-axis"><i style="left:' +
      Math.max(2, Math.min(98, 50 + (torque - target) * 3.5)) +
      '%"></i></div></div>' +
      '<div class="ly-setting"><b>压铁</b>' +
      tabs(u, [1, 2, 3, 4, 5], weight - 1, "lockWeight") +
      "</div>" +
      '<div class="ly-setting"><b>挂点</b>' +
      tabs(u, [1, 2, 3, 4], hook - 1, "lockHook") +
      "</div>" +
      quote(lines, u.api) +
      (!refit ? routeLine(s, 3, btn) : "") +
      btn("lockCommission:" + [i, weight, hook].join(","), label, "primary ly-submit", !even || !funded)
    );
  }
  function shiftPicker(u, w) {
    const names = W.shifts.map((shift, i) => {
      const n = W.ready(w, i),
        cap = W.capacity(w, i),
        over = n === cap;
      const p = over ? 100 : ((w.load[i] % shift.load) * 100) / shift.load;
      return (
        shift.name +
        "<small>" +
        n +
        " / " +
        cap +
        ' 单</small><span class="ly-track"><i style="width:' +
        p +
        '%"></i></span>'
      );
    });
    return tabs(u, names, w.shift, "lockAssign", "ly-freight");
  }
  function schedule(s, u) {
    const { btn } = u.api,
      w = s.tideworks,
      i = w.shift,
      shift = W.shifts[i],
      info = W.inspect(s, i);
    const cargo = info.full ? "已满舱" : s.paused ? "小队休整中" : "再胜 " + info.next + " 战到港";
    const route = info.matching ? Frost.route(s) : shift.routes[0];
    const transfer = info.full || (info.matching && !s.paused) ? "" : routeLine(s, route, btn);
    const explain = [
      "选一种成品入城政仓库，每次领取一单。",
      "选择一份装入行囊，与城政军需共用一个位置。",
      "交出四份小队材料，换回另一种材料三份。",
    ][i];
    const pickup = (label, j) => {
      const warning = W.problem(s, i, j, u.source);
      const small = warning && warning !== "等待到港" ? warning : label[1];
      return btn(
        "lockDeliver:" + [i, j, u.source, w.delivered[i]].join(","),
        label[0] + "<small>" + small + "</small>",
        warning ? "" : "ly-ready",
        !!warning,
      );
    };
    const options =
      i === 0
        ? W.baskets.map(({ kind, qty }) => [
            C.goods[kind] + " ×" + qty,
            "库存 " + stock(s.civic.goods[kind]) + " / " + C.room(s),
          ])
        : i === 1
          ? C.recipes.map((r) => [r.name, r.text])
          : Q.names.map((n, j) => [n + " ×3", "现有 " + stock(s.company.loot[j])]);
    const source =
      i === 2
        ? tabs(
            u,
            Q.names.map((name, j) => name + "<small>" + stock(s.company.loot[j]) + "</small>"),
            u.source,
            "lockSource",
            "ly-barter",
          )
        : "";
    const packed =
      i === 1 && s.civic.packed !== -1
        ? '<div class="ly-route"><div><b>已带 ' +
          C.recipes[s.civic.packed].name +
          "</b><small>可在城政议案退回。</small></div>" +
          btn("gates", "出征 ›") +
          "</div>"
        : "";
    return (
      shiftPicker(u, w) +
      '<div class="ly-heading"><b>' +
      cargo +
      "</b><small>每胜 +" +
      info.pace +
      "　装载 " +
      (info.full ? shift.load : w.load[i] % shift.load) +
      " / " +
      shift.load +
      "</small></div>" +
      "<small>仅当前班次装货，换班保留进度。" +
      explain +
      "</small>" +
      source +
      '<div class="ly-rewards meter-' +
      i +
      '">' +
      options.map(pickup).join("") +
      "</div>" +
      packed +
      (transfer ? "<small>匹配路线每战多装 1 点</small>" + transfer : "") +
      '<div class="ly-heading ly-ledger"><small>累计交付 ' +
      w.delivered[i] +
      " 单</small><small>" +
      (w.built[i]
        ? shift.addition + "已建成"
        : w.delivered[i] >= 3
          ? "可查看路网扩建"
          : "再交付 " + (3 - w.delivered[i]) + " 单可申请扩建") +
      "</small></div>"
    );
  }
  // Street numbers remain stable when the player moves a building. Follow
  // the same pair and kerb nodes as the porter in the live town, including
  // the permanently open square at the rift.
  function chart(g, u) {
    const s = g.s,
      w = s.tideworks,
      i = w.shift,
      link = W.itinerary(s, i);
    const xy = (site) => {
      const p = C.street[site];
      return { x: [-15.2, -7.6, 7.6, 15.2].indexOf(p.x), y: Math.round((p.z + 13.3) / 7.5) };
    };
    const draw = (nodes, cls) => {
      const coords = nodes.map((j) => {
        const { x, y } = xy(j);
        return x * 100 + 50 + "," + (y * 70 + 35);
      });
      return '<polyline class="' + cls + '" points="' + coords.join(" ") + '"/>';
    };
    const grid = C.street
      .map((p, j) => {
        const { x, y } = xy(j),
          valid = j < C.plots.length,
          locked = g.hall < p.need;
        const spot = s.buildings.find((b) => b.site === j),
          paving = s.civic.paving[j];
        const endpoint = link?.from === j || link?.to === j;
        const location = valid ? C.key(j) : "裂隙广场";
        const state = locked
          ? "议事厅 " + p.need + " 级"
          : !valid
            ? "公共街口"
            : spot && !C.status(spot)
              ? "停工"
              : paving
                ? "已铺路"
                : "普通路";
        const label = !valid ? location : spot ? Frost.plans[spot.type].name : locked ? location : "空地";
        const cls = [
          "ly-plot",
          endpoint ? "ly-hub" : "",
          link?.quay.includes(j) ? "ly-pier" : "",
          paving ? "ly-paved" : "",
        ].join(" ");
        return (
          '<button class="' +
          cls +
          '" data-act="lockLot:' +
          j +
          '" style="left:' +
          (x * 25 + 12.5) +
          "%;top:" +
          (y * 20 + 10) +
          '%" title="' +
          location +
          " · " +
          state +
          '" ' +
          (!valid || locked ? "disabled" : "") +
          ">" +
          label +
          "<small>" +
          state +
          "</small></button>"
        );
      })
      .join("");
    return (
      '<div class="ly-graph"><svg viewBox="0 0 400 350" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0V315 M150 35V315 M250 35V315 M350 35V315 M50 35H350 M50 105H350 M50 175H350 M50 245H350 M50 315H350"/>' +
      (link ? draw(link.quay, "ly-outbound") + draw(link.path, "ly-pair") : "") +
      "</svg>" +
      grid +
      '</div><div class="ly-legend">' +
      (link
        ? "<b>工坊联运</b>　<em>北堤支线</em>　·　点击街区管理和铺路"
        : "建造并启用两处配套建筑，路线将自动接通") +
      "</div>"
    );
  }
  function streets(s, u) {
    const w = s.tideworks,
      i = w.shift,
      shift = W.shifts[i],
      info = W.inspect(s, i);
    const { btn } = u.api,
      pair = shift.pair.map((n) => Frost.plans[n].name).join(" → ");
    const road = info.road;
    const distance = road
      ? C.key(road.from) + " → " + C.key(road.to) + " · 路耗 " + road.cost
      : "需两处建筑在岗";
    const lines = W.bill(s, 4, i);
    const row = (label, condition) =>
      '<div class="ly-line">' + label + status(condition ? "+1" : "—", condition) + "</div>";
    const built = w.built[i],
      can = info.nearby && w.delivered[i] >= 3 && W.affordable(lines);
    return (
      shiftPicker(u, w) +
      '<div class="ly-heading"><b>' +
      pair +
      "</b>" +
      btn("district", "搬迁 ›") +
      "</div><small>" +
      distance +
      "</small>" +
      '<div class="ly-bonuses">' +
      row("基础装载", true) +
      row(frameName(i), w.frame === i) +
      row(shift.routes.map((r) => Frost.jobs[r].name).join(" / "), info.matching) +
      row("路耗 ≤ 6", info.nearby) +
      row("路耗 ≤ 3", info.paved) +
      row(shift.addition, built) +
      "</div>" +
      "<small>两处在岗工坊相邻或铺路可降低路耗。加建须在本班交付 3 单且路耗不高于 6。</small>" +
      (built
        ? '<div class="ly-note"><b>' +
          shift.addition +
          "已落成</b><small>装载 +1　货位 +2　累计 " +
          w.delivered[i] +
          " 单</small></div>"
        : quote(lines, u.api) +
          btn(
            "lockImprove:" + i,
            "加建" + shift.addition + " · 已交 " + w.delivered[i] + " 单",
            "primary ly-submit",
            !can,
          ))
    );
  }
  function refit(s, u) {
    const w = s.tideworks,
      i = u.design,
      { btn } = u.api,
      active = i === w.frame;
    const chosen = w.rigs[i];
    return (
      frames(u, w, i) +
      (chosen
        ? '<div class="ly-note"><b>' +
          frameName(i) +
          " · " +
          W.frames[i].type +
          "</b><p>每战给" +
          W.shifts[i].name +
          "班增加一点装载。已完工的桥跨可免费换装，三班库存和扩建进度均保留。</p><small>已校准　" +
          Math.floor(chosen / 10) +
          " 块压铁 × 第 " +
          (chosen % 10) +
          " 挂点</small></div>" +
          btn("lockSwap:" + i, active ? "当前桥跨" : "换装" + frameName(i), "primary ly-submit", active)
        : calibrate(s, u, true))
    );
  }
  function desk(s, u) {
    const w = s.tideworks;
    if (w.stage < 3) return progress(w.stage) + phase(s, u);
    return (
      tabs(u, ["转运调度", "路网扩建", "桥跨工坊"], u.tab, "lockTab", "ly-tabs") +
      [schedule, streets, refit][u.tab](s, u)
    );
  }
  function preview(s, u) {
    const w = s.tideworks;
    if (!w.stage || u.projection) {
      const moment = W.frames[w.frame].moment,
        hook = moment === 15 ? 3 : 4;
      return { ...w, weight: moment / hook, hook, stage: 3, shift: w.frame };
    }
    if (w.stage === 3 && u.tab === 2 && w.frame !== u.design) {
      const rig = w.rigs[u.design];
      return {
        ...w,
        frame: u.design,
        stage: rig ? 3 : 2,
        weight: rig ? Math.floor(rig / 10) : u.weight,
        hook: rig ? rig % 10 : u.hook,
      };
    }
    return w;
  }
  function caption(s, u) {
    const w = s.tideworks,
      plan = preview(s, u);
    if (u.chart)
      return (
        "<div><small>北堤西口 · 点击地块</small><strong>" +
        W.shifts[w.shift].name +
        "运输线</strong></div><span>港城街图</span>"
      );
    const label = w === plan ? ["", "桥墩施工", "配重测试", "已通航"][w.stage] : "设计预览";
    const left =
      w.stage === 3
        ? W.shifts[w.shift].vehicle + " · " + (s.paused ? "小队休整" : Frost.jobs[Frost.route(s)].name)
        : "北堤西口　◆　灯礁";
    return (
      "<div><small>" +
      left +
      "</small><strong>" +
      frameName(plan.frame) +
      "</strong></div><span>" +
      label +
      "</span>"
    );
  }
  function panel(g, view, u, api) {
    u.api = api;
    const { title, btn } = api;
    title(
      "潮轮引桥",
      '<section class="ly-yard"><div class="ly-left">' +
        '<div class="ly-table"><div id="lockCaption">' +
        caption(g.s, u) +
        "</div>" +
        '<canvas id="lockModel" width="800" height="560" tabindex="0" aria-label="引桥模型。方向键旋转，加减键缩放，数字 0 复位。"></canvas>' +
        '<div id="lockChart" hidden></div><div id="lockOptics"></div></div>' +
        '<div class="ly-links">' +
        btn("party", "横版远征　P") +
        btn("civic", "霜港城政　O") +
        btn("build", "规划港城　B") +
        "</div></div>" +
        '<section id="lockDesk"></section></section>',
      true,
    );
    Art.lockspan.preview(view, document.getElementById("lockModel"), preview(g.s, u), u.lens);
    refresh(g, view, u);
  }
  function refresh(g, view, u, focus = "") {
    const target = document.getElementById("lockDesk");
    if (!target) {
      const button = document.querySelector(".lock-door");
      if (button) button.textContent = short(g.s);
      return;
    }
    const { s } = g,
      { btn } = u.api,
      w = s.tideworks;
    const active = document.activeElement,
      action = focus || active?.dataset?.act;
    const pressed = [target, document.getElementById("lockOptics")].some((node) => node.contains(active));
    const update = (node, html) => {
      if (fragments.get(node) !== html) {
        node.innerHTML = html;
        fragments.set(node, html);
      }
    };
    update(document.getElementById("lockCaption"), caption(s, u));
    const map = document.getElementById("lockChart"),
      canvas = document.getElementById("lockModel");
    map.hidden = !u.chart;
    canvas.hidden = u.chart;
    if (u.chart) update(map, chart(g, u));
    const tools = u.chart
      ? []
      : [btn("lockCamera:0", "复位"), btn("lockCamera:1", u.lens.hold ? "继续演示" : "定格")];
    if (w.stage === 3 && u.tab === 1) tools.push(btn("lockChart", u.chart ? "查看引桥" : "查看街图"));
    if (w.stage === 1) tools.push(btn("lockProjection", u.projection ? "查看施工" : "预览成桥"));
    if (w.stage) tools.push(btn("lockView", "实景观桥 ›"));
    update(
      document.getElementById("lockOptics"),
      (u.chart ? "<span>上北下南 · 金线为工坊路程</span>" : "<span>拖动旋转 · 滚轮缩放</span>") +
        tools.join(""),
    );
    update(target, desk(s, u));
    if (pressed && action && !active.isConnected) {
      const next = Array.from(document.querySelectorAll(".ly-yard button:not(:disabled)")).find(
        (b) => b.dataset.act === action,
      );
      (next || target.querySelector("button:not(:disabled)"))?.focus({ preventScroll: true });
    }
    if (!u.chart) view.inspection?.update?.(preview(s, u));
  }
  function act(g, view, u, cmd, param, { save, say, chime, show, wallet }) {
    if (!g.town) return;
    const nums = (param || "").split(",").map(Number),
      [i, a, b] = nums;
    const s = g.s,
      w = s.tideworks;
    let changed = false,
      success = "",
      focus = "",
      expected = false;
    switch (cmd) {
      case "lockLot":
        if (u.chart && digit(i, C.plots.length) && g.hall >= C.plots[i].need) return show("civic", i);
        return;
      case "lockChart":
        if (w.stage === 3 && u.tab === 1) u.chart = !u.chart;
        break;
      case "lockCamera":
        if (i === 0) {
          const hold = u.lens.hold;
          Object.assign(u.lens, Art.lockspan.defaults(), { hold });
        } else u.lens.hold = !u.lens.hold;
        break;
      case "lockProjection":
        if (w.stage === 1) u.projection = !u.projection;
        break;
      case "lockTab":
        if (!digit(i, 3)) return;
        u.tab = i;
        u.chart = i === 1;
        u.design = w.frame;
        break;
      case "lockFrame":
        if (!digit(i, 3)) return;
        if (w.stage === 3) {
          u.design = i;
          u.weight = 1;
          u.hook = 1;
        } else if (W.choose(g, i)) {
          changed = true;
          if (w.stage === 1) u.projection = true;
        }
        break;
      case "lockFound":
        if (C.found(g)) {
          view.city();
          changed = true;
          success = "已开市 · 商品送达城政仓库";
        }
        break;
      case "lockRoute": {
        if (!digit(i, 4)) return;
        const stopped = FrostRoadbook.disrupts(s, i);
        if (g.setRoute(i) || s.paused) {
          s.paused = false;
          changed = true;
          success = (stopped ? "路书已停 · " : "小队已出发 · ") + Frost.jobs[i].name;
        }
        break;
      }
      case "lockBuild":
        expected = true;
        if (W.build(g, i, a)) {
          changed = true;
          u.projection = false;
          success = i ? "桥梁合拢 · 调整挂点试车" : "北堤已筑桩 · 现在可选桥跨";
        }
        break;
      case "lockWeight":
      case "lockHook": {
        const iron = cmd === "lockWeight";
        if (!digit(i, iron ? 5 : 4)) return;
        if (w.stage === 2) changed = W.adjust(g, iron ? i + 1 : w.weight, iron ? w.hook : i + 1);
        else if (w.stage === 3) {
          if (iron) u.weight = i + 1;
          else u.hook = i + 1;
        }
        break;
      }
      case "lockCommission":
        expected = true;
        if (w.stage === 3 && (u.design !== i || u.weight !== a || u.hook !== b)) break;
        if (W.commission(g, i, a, b)) {
          changed = true;
          u.design = i;
          u.tab = 0;
          u.chart = false;
          u.lens.clock = 2.847;
          success = frameName(i) + "已通航 · " + W.shifts[w.shift].name + "班开始装货";
        }
        break;
      case "lockSwap":
        if (u.design === i && W.choose(g, i)) {
          changed = true;
          success = "已换装" + frameName(i);
        }
        break;
      case "lockAssign":
        if (W.assign(g, i)) {
          changed = true;
          u.lens.clock = 1.122;
        }
        break;
      case "lockSource":
        if (digit(i, 4)) u.source = i;
        break;
      case "lockDeliver":
        expected = true;
        if (w.shift === i && W.deliver(g, ...nums)) {
          changed = true;
          focus = "lockDeliver:" + [i, a, b, w.delivered[i]].join(",");
          success =
            i === 0
              ? C.goods[W.baskets[a].kind] + "已入仓"
              : i === 1
                ? C.recipes[a].name + "已装入行囊"
                : Q.names[b] + " −4　" + Q.names[a] + " +3";
        }
        break;
      case "lockImprove":
        expected = true;
        if (w.shift === i && W.improve(g, i)) {
          changed = true;
          success = W.shifts[i].addition + "落成 · 每战装载 +1　货位 +2";
        }
        break;
      default:
        return;
    }
    if (changed) {
      save();
      wallet();
      Art.lockspan.install(view);
      view.stampHarbor();
    }
    if (success) {
      chime();
      say(success);
    } else if (expected) say("货单或物资已变动，请核对后再试");
    refresh(g, view, u, focus);
  }
  return { state, open, badge, entry, panel, refresh, act };
})();
