"use strict";
// Street plan, shift ledger and shipping orders are read-only projections of
// the city model. Every mutating button rechecks a quote or a recipe on use.
const FrostGuild = (() => {
  const C = FrostCivic,
    D = FrostDistrict,
    { plans } = Frost;
  const state = () => ({
    tab: 0,
    overlay: 0,
    site: 4,
    plans: 0,
    qty: 1,
    offers: [],
    cargo: null,
    neighbor: 0,
    service: 0,
    wheel: -1,
    chronicle: false,
    edict: null,
    rivets: null,
  });
  const titles = ["街道与居民", "工坊与仓库", "港口贸易", "议事与备战"];
  const layers = ["送货路线", "供水", "市集", "宜居度"];
  const art = (i) =>
    `<i class="ware-art" aria-hidden="true" style="--sx:${((i % 4) * 100) / 3}%;--sy:${Math.floor(i / 4) * 100}%"></i>`;
  const signed = (n) => (n > 0 ? "+" + n : "" + n);
  const tint = (str, ok) => `<span class="${ok ? "river" : "ember"}">${str}</span>`;
  const tag = (str) => `<b class="charter-key">${str}</b>`;
  const num = (n) => (n >= 1e5 ? (n / 1e4).toFixed(1) + "万" : n);
  const find = (s, id) => s.buildings.find((b) => b.site === id);
  const group = (btn, cmd, labels, n, cls = "guild-pick") =>
    `<div class="${cls}">${labels.map((name, i) => btn(cmd + ":" + i, name, n === i ? "active" : "")).join("")}</div>`;
  const accepts = (stock, amount) => FrostCompany.credit(stock, amount) === amount;
  const charge = (c, cost, icons = true, packed = false) =>
    `<div class="order-cost">${cost.map((n, i) => (n ? `<span title="${C.goods[i]} × ${n} · 仓库 ${c.goods[i]}" class="${packed ? "river" : n > c.goods[i] ? "warning" : ""}">${icons ? art(i) : ""}${C.goods[i]} ${n}</span>` : "")).join("")}</div>`;
  const iconName = (i) => `<span class="ware-label">${art(i)}${C.goods[i]}</span>`;
  function welcome({ btn, maquette }) {
    return `<article class="charter-intro">
     <div class="charter-land">${[8, 10, 11].map((i) => maquette(i)).join("")}</div>
     <h2>港湾开市</h2>
     <p>港口迎来第一艘粮船。召集街坊，登记住户，让小队沿途带回的货物走进千家万户。</p>
     <div class="charter-steps">
       <div>${tag("壹")}办市与引水<small>先试算四季，请街坊画图。让民居靠近公井，也可建市集、引水塔送水送餐。</small></div>
       <div>${tag("贰")}安家与通商<small>小队每胜五场，城镇结算一天。保障居民用水和餐食，住户会带来税金和工人。</small></div>
       <div>${tag("叁")}物资与备战<small>交货换港印，出发前打包军需。留下前三场的松珀，到水轮坊建松风磨坊。</small></div>
     </div>
     <div class="ward-charter">${btn("wardOpen","试算四季","ward-entry")}${btn("winter","铁门之冬　›","winter-entry")}${btn("portFound", "签署开市令　·　领取首批货物", "primary")}</div>
     <small>建筑和装备保留。开市赠货仅一次，不计入产量。按 O 回城政厅。</small></article>`;
  }
  function manifest(g, ctx, { btn, resource }) {
    const { s } = g,
      c = s.civic,
      { team } = ctx;
    const route = Frost.route(s),
      season = C.season(c);
    const time = s.paused ? "小队休整" : `再胜 ${C.pace - c.tick} 场过夜`;
    const payable = FrostCompany.credit(s.stock[4], c.bank);
    const bank = `<span title="金库 ${c.bank} · 本次可提取 ${payable}">${c.bank && !payable ? "金币已满" : "提取 " + resource(4) + " " + num(payable)}</span>`;
    return `<div class="port-calendar">
     <div><b>${C.seasons[season]}</b>　${c.day + 1} 日　<span>${time}</span></div>
     <div>居民 <b>${team.population}</b>　轮休 <b>${team.free}</b>　港印 <b>${c.seals}</b>　${c.festival ? `<span class="river">庆典 ${c.festival} 天</span>` : ""}</div>
     <div>${btn("winter","铁门之冬 ›","winter-entry")}${btn("party", `小队 · ${C.goods[C.routeGoods[route]]} ›`)}${btn("portDraw", bank, payable ? "primary" : "", !payable)}</div>
   </div>
   <div class="port-stock">${c.goods
     .map((n, i) => {
       const next = ctx.prediction.next.civic.goods[i],
         delta = next - n;
       if(i===6) return `<div><button class="fm-visit" data-act="fishOpen" title="渔市 · 鱼拓与交货　G">${art(i)}<span>鲜鱼 <strong>G</strong><b class="${!n?"ember":n>=team.capacity?"river":""}">${n}<em> /${team.capacity}</em></b></span></button></div>`;
       return `<div title="主要来源 · ${C.shops[i]}　明日库存 ${next}，变化 ${signed(delta)}">${art(i)}<span>${C.goods[i]}<b class="${!n ? "ember" : n >= team.capacity ? "river" : ""}">${n}<em> /${team.capacity}</em></b></span></div>`;
     })
     .join("")}</div>`;
  }
  function streets(g, ui, ctx, { btn, maquette }) {
    const { s } = g,
      c = s.civic,
      { service, carriers } = ctx;
    const layer = ui.overlay,
      selected = ui.site;
    const tiles = D.ordered
      .map(({ site: i, need }) => {
        const b = find(s, i),
          locked = g.hall < need,
          { x, y, name } = D.spot[i];
        const score = service.amenities[i].score,
          w = service.water[i],
          m = service.market[i];
        const good = [null, !!w, !!m?.main, score >= 3][layer];
        const label = locked
          ? "厅 Lv." + need
          : !b
            ? "空地"
            : b.type === 2
              ? C.homes[C.band(b)]
              : plans[b.type].name;
        const badge = [
          c.paving[i] ? "◆" : "",
          w ? "泉" : "×",
          m?.main ? "市" : m ? "粮" : "×",
          signed(score),
        ][layer];
        const cls = [
          "port-tile",
          locked ? "locked" : !b ? "empty" : "",
          i === selected ? "chosen" : "",
          good === null ? "" : good ? "served" : "lacking",
        ].join(" ");
        return `<button data-act="portSite:${i}" aria-pressed="${i === selected}" class="${cls}" title="${name} · ${label}${c.paving[i] ? " · 已铺路" : ""}" ${D.at(x, y)} ${locked ? "disabled" : ""}>
       ${b ? maquette(b.type, i) : ""}<span>${label}</span>${badge && !locked ? `<em>${badge}</em>` : ""}</button>`;
      })
      .join("");
    const points = [...D.spot, { x: 65.5, y: 30 }];
    const lines = carriers
      .map(({ from, to, kind, nodes }) => {
        if (layer === 3 || (layer === 1 && kind !== "water") || (layer === 2 && kind !== "food")) return "";
        const active = from === selected || to === selected;
        return `<polyline class="${kind}${active ? " active-line" : ""}" points="${nodes.map((i) => points[i].x + "," + points[i].y).join(" ")}"/>`;
      })
      .join("");
    const legends = [
      "蓝线送水　金线送货　◆ 石板路",
      "泉水从引水塔或议事厅送出",
      "市集配送全品，议事厅只派餐",
      "铺路和邻近公共建筑加分，噪声减分",
    ];
    return `<div class="port-survey">${group(btn, "portLayer", layers, layer)}
     <div class="district-map port-map"><div class="avenue">${D.compass}</div>
     <svg class="port-ways" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">${lines}</svg>
     <div class="port-gate" ${D.at(65.5, 30)}>秘境门</div>${tiles}</div><small>${legends[layer]}</small></div>`;
  }
  function homeReport(b, ctx, c) {
    const ledger = ctx.prediction.result.ledger.ledgers.find((l) => l.site === b.site),
      tier = C.band(b);
    const { missing, food, need, tax, delta } = ledger;
    return `<div class="port-census">
     <div><b>${C.homes[tier]}　·　熟练工 +${tier}</b><span>安居 ${b.standing || 0}/15　${tint(signed(delta), delta >= 0)}</span></div>
     <div class="port-standing" title="安居达 4、8、12 分时民居外观和税额提升">${Array.from({ length: 15 }, (_, i) => `<i class="${i < (b.standing || 0) ? "lit" : ""}"></i>`).join("")}</div>
     <div>下次用餐 ${food}/${need}　交税 ${tax}　${ledger.extra.map((i) => C.goods[i] + " −1").join(" ")}</div>
     <small>${missing.length ? tint("缺少 " + missing.join("、"), false) : tint("住户需求已满足", true)}${c.festival ? " · 庆典代替奢侈品" : ""}</small>
     <small>${["供水并每天送餐，达到 4 分后入住安居宅。", "保持市集配送，布匹每三天消耗一次。8 分升级。", "布匹、香料和陶器需有库存，宜居度至少 3。12 分升级。", "保持宜居度 3，备好布匹、陶器和香料，维持商人府。"][tier]}</small>
     </div>`;
  }
  function staffReport(b, ctx, { btn }) {
    const t = ctx.team.hands.find((t) => t.b.site === b.site);
    return `<div class="port-census"><div><b>开工 ${t.load} 班</b><span>上工 ${t.assigned} / ${t.cap} 人</span></div>
    <small>${plans[b.type].effect}。先保证各处两人，再按优先级安排加班。</small>
    ${group(btn, "portStaff", C.priority, C.status(b))}</div>`;
  }
  function plot(g, ui, ctx, api) {
    const { s } = g,
      c = s.civic,
      i = ui.site,
      b = find(s, i),
      { service } = ctx,
      { btn, maquette, pay } = api;
    const paved = c.paving[i],
      { score, noise, culture } = service.amenities[i];
    const water = service.water[i],
      m = service.market[i];
    const reach = (src, type) =>
      src
        ? tint(`${src.main ? type : type === "引水塔" ? "公井" : "派餐"}　${src.cost} / ${src.range}`, true)
        : tint("未接通", false);
    const hint =
      water && m
        ? "铺路缩短运送距离，街道在建筑搬迁后保留。"
        : "升级或迁入附近的" + (!water ? "引水塔" : "市集") + "。路程过长时可为途经的街段铺路。";
    return `<section class="port-ledger plot-note">
     <div class="port-heading">${b ? maquette(b.type, i) : ""}<div><h3>${b ? plans[b.type].name + "　Lv." + b.level : "可建造的地块"}</h3><small>${C.key(i)} · ${paved ? "石板路" : "土路"}</small></div>
       ${btn("portLot:" + i, b ? "管理" : "新建", "primary")}</div>
     <div class="street-report">
       <div>水路　${reach(water, "引水塔")}</div><div>配送　${reach(m, "市集")}</div>
       <div>宜居度　<b>${score}</b>　文化 +${culture}　噪声 −${noise}</div>
     </div>
     ${b?.type === 2 ? homeReport(b, ctx, c) : b?.type >= 8 ? staffReport(b, ctx, api) : `<div class="port-census"><b>${b ? plans[b.type].effect : "经营新街区"}</b><small>${b ? "要调整位置，可前往街区规划免费搬迁。" : "新建民居可增加四名居民。市集配送物资，引水塔供水。相邻的铁匠铺、矿场和陶窑会产生噪声。"}</small></div>`}
     <small>${hint}</small>
     <div class="port-actions">${paved ? btn("district", "搬迁与商路") : btn("portPave", `铺石板路<small>${pay(C.pavingCost)}</small>`, "", !C.fits(s.stock, C.pavingCost))}
     ${btn("wardOpen", `四季推演<small>${b?.type === 2 && (!water || !m) ? "请街坊画图，接通水粮" : "试建、换位与供需"}</small>`, "ward-entry")}</div>
     </section>`;
  }
  function production(g, ui, ctx, api) {
    if (ui.rivets) return FrostSaddleryUI.panel(g, ui, { ...api, art });
    const { btn } = api;
    const { s } = g,
      c = s.civic,
      { team, prediction } = ctx;
    const next = prediction.result.ledger.out;
    const receipt = (out) =>
      `<span>税款 <b>${out.tax}</b>　出口 <b>${out.sales}</b>　满意 <b>${out.happy}</b> 户</span>`;
    const jobs = team.hands
      .map(
        ({ b, assigned, cap, load }) =>
          `<div><span><b>${plans[b.type].name}</b><small>${C.key(b.site)}</small></span>
     <span>${assigned}/${cap} 人　${load} 班</span>
     ${btn("portManage:" + b.site, C.priority[C.status(b)] + " ›")}</div>`,
      )
      .join("");
    const body = c.goods
      .map((n, i) => {
        const after = prediction.next.civic.goods[i],
          harvest = next.harvest[i] + prediction.incoming[i];
        return `<tr><td>${iconName(i)}</td><td>${n}</td><td>${harvest ? tint(signed(harvest), true) : "—"}</td>
       <td>${next.used[i] ? "−" + next.used[i] : "—"}</td><td>${next.sold[i] || "—"}</td><td><b>${after}</b></td>
       <td>${C.shops[i]}</td></tr>`;
      })
      .join("");
    const gone = next.waste.reduce((n, a) => n + a, prediction.lost);
    const duty = FrostFolk.duty(s, [1, 4]);
    return `<div class="port-body">
     <section class="port-ledger"><div class="port-headline"><h3 title="按小队当前行动和已签路书推演">换班预报</h3>${receipt(next)}</div>
     <table class="port-table"><thead><tr><th>货物</th><th>现存</th><th>入库</th><th>消耗</th><th>出口</th><th>结余</th><th>主要来源</th></tr></thead>
     <tbody>${body}</tbody></table>
     <small>${gone ? tint("满仓无法收下 " + gone + " 件。", false) : ""}${duty ? tint(duty + "。", true) : ""}商栈出口超出仓容 65% 的余货，每班最多五件。</small>
     <div class="port-headline">${c.last ? "昨日账册 " + receipt(c.last) : "首日结算后将记入账册"}</div></section>
     <section class="port-ledger port-factory">
       <div><div class="port-headline"><h3>排班表</h3><span>专职 ${team.trades}　住户帮工 ${team.guests}</span>${FrostSaddleryUI.entry(s, btn)}</div>
       <small>两人开工。升级后每多一名工人就多开一班。停工可以释放人手去别处加班。</small></div>
       <div class="port-shifts" data-scroll>${jobs || `<p>街区还没有生产设施。先建市集和引水塔，再用风车麦田和面包坊供应餐食。</p>${btn("portTab:0", "选择地块", "cta")}`}</div>
       <div><small>${C.seasons[C.season(c)]}麦田每班收获 ${C.harvest[C.season(c)]} 袋，${C.quarter - (c.day % C.quarter)} 天后换季。${s.paused ? "小队正在休整，换班暂停。" : "用远征小队补充原料。"}</small>
       <div class="port-actions">${btn("party", "安排远征")}${btn("portTab:2", "采购原料")}</div></div>
     </section>
     </div>`;
  }
  function market(g, ui, ctx, { btn, resource }) {
    const { s } = g,
      c = s.civic,
      { team } = ctx,
      qty = ui.qty;
    const open = !!team.level(10);
    ui.offers = [0, 1, 2].map((i) => C.order(s, i));
    if (!ui.offers.some((o) => o.ready && o.stamp === ui.cargo)) ui.cargo = null;
    const orders = ui.offers
      .map((o, i) => {
        const bulk = !o.remaining,
          checking = o.stamp === ui.cargo;
        const ref = ":" + i + "," + o.id;
        const status = !o.open
          ? "待" + plans[o.lock].name + "开工"
          : o.ready
            ? (bulk ? "散货出口" : "交货")
            : !C.fits(c.goods, o.cost)
              ? "缺货"
              : !accepts(c.bank, o.payout)
                ? "金库将满"
                : !accepts(c.seals, o.seals)
                  ? "港印将满"
                  : "订单已满";
        // Keep Cancel at the original click position. A double-click on
        // "bulk cargo" must never opt the player into the lower rate.
        const action = checking
          ? btn("portCargoSend" + ref, "确认出口", "primary") + btn("portCargoBack", "取消")
          : btn((bulk ? "portCargo" : "portDeliver") + ref, status, o.ready && !bulk ? "primary" : "", !o.ready);
        const earnings = bulk
          ? `<span class="ember">无港印</span><span>船额内 ${o.charter} 金 · 港印 +${i + 1}</span>`
          : `<span>港印 +${o.seals}</span>${c.works[2] ? '<span class="river">已含交易所加价 30%</span>' : ""}`;
        return `<div class="port-order${checking ? " port-check" : ""}">
          <div class="port-client"><h3>${o.name}</h3><span class="port-berth ${bulk ? "ember" : "river"}">船额 ${o.remaining}/${C.shipsPerLine}</span>${action}</div>
          ${charge(c, o.cost)}
          <small class="port-bill">${resource(4)}<b>${o.payout} 金</b>${earnings}</small></div>`;
      })
      .join("");
    const body = c.goods
      .map((n, i) => {
        const { buy, sell } = C.quote(c, i);
        return `<tr><td>${iconName(i)}</td><td>${n}</td><td>${buy} / ${sell}</td>
        <td>${btn("portDeal:" + i + "," + qty + "," + buy, "买入 " + buy * qty, "", !open || n + qty > team.capacity || s.stock[4] < buy * qty)}</td>
        <td>${btn("portDeal:" + i + ",-" + qty + "," + sell, accepts(s.stock[4], sell * qty) ? "卖出 " + sell * qty : "金币将满", "", !open || n < qty || !accepts(s.stock[4], sell * qty))}</td></tr>`;
      })
      .join("");
    return `<div class="port-body">
     <section class="port-ledger port-supplies">
      <div class="port-headline"><h3>${C.seasons[C.season(c)]}市价</h3>${group(btn, "portQty", ["每次 1 件", "每次 5 件"], qty === 5 ? 1 : 0)}</div>
      <table class="port-table"><thead><tr><th>货物</th><th>库存 /${team.capacity}</th><th>进价 / 售价</th><th colspan="2">金币合计</th></tr></thead><tbody>${body}</tbody></table>
      <small>${open ? "换季会影响单价。交易直接使用背包金币。" : tint("建造市集并安排工人后可以自由买卖。", false)}</small></section>
     <section class="port-ledger port-trade">
       <div class="port-headline"><h3>订单 · ${c.orders.reduce((a, b) => a + b, 0)} 单</h3>${btn("trade", "四海航会 F7 ›")}</div>
       ${orders}<small>每档每天 ${C.shipsPerLine} 个船额，入夜补满。散货无港印和交易所加价，仍计入街坊委托。酬金存入金库。</small>
     </section>
   </div>`;
  }
  function provisions(g, ui, ctx, { btn }) {
    const { s } = g,
      c = s.civic;
    const works = C.works
      .map((w, i) => {
        const done = !!c.works[i],
          locked = w.level > g.hall;
        return `<div class="port-work"><div><h3>${w.name}</h3>${btn("portWork:" + i, done ? "已落成" : locked ? "议事厅 Lv." + w.level : "建造 · " + w.seals + " 港印", "", done || locked || w.seals > c.seals || !C.fits(c.goods, w.cost))}</div>
       <small>${w.effect}</small>${done ? "" : charge(c, w.cost)}</div>`;
      })
      .join("");
    const meals = C.recipes
      .map((r, i) => {
        const picked = c.packed === i;
        const full = picked && r.cost.some((n, k) => n && c.goods[k] + n > ctx.team.capacity);
        return `<div class="port-work ${picked ? "packed" : ""}"><div><h3>${r.name}${picked ? " · 已装入" : ""}</h3>${btn(picked ? "portUnpack" : "portPack:" + i, picked ? (full ? "仓库将满" : "退回仓库") : "装入行囊", picked ? "" : "primary", full || (!picked && (c.packed >= 0 || !C.fits(c.goods, r.cost))))}</div>
       <small>${r.text}</small>${charge(c, r.cost, true, picked)}</div>`;
      })
      .join("");
    return `<div class="port-body port-works">
     <section class="port-ledger"><div class="port-headline"><h3>市政议案</h3>${btn("portTab:7", "治城令 ›", "edict-entry")}${group(btn, "portTax", C.taxes, c.tax)}</div>
     <small>${["轻税 · 税额减半，安居每日增加 2。", "常税 · 住户按标准缴税，安居每日增加 1。", "重税 · 老城加 75%，南堤加 50%。"][c.tax]}</small>
     ${works}
     ${FrostLockyard.entry(s, btn, "cta")}
     <div class="port-work"><div><h3>海港庆典</h3>${btn("portFeast", c.festival ? "还剩 " + c.festival + " 天" : "举办庆典", "", !!c.festival || !C.fits(c.goods, C.festivalCost))}</div>
     <small>宜居度 +1，免收奢侈品，安居增速加快，持续 ${c.works[2] ? 6 : 4} 天。</small>${charge(c, C.festivalCost, false)}</div></section>
     <section class="port-ledger"><div class="port-headline"><h3>行前军需</h3>${btn("gates", "前往秘境 ›")}</div>
     <small>仅带一种，出发时消耗，持续全场。训练、极光灯台与登舰战保留军需。</small>${meals}</section></div>`;
  }
  function panel(g, ui, api) {
    const { title, btn } = api,
      c = g.s.civic;
    if (!c.open) return title("霜港城政", welcome(api), true);
    const ctx = { ...C.inspect(g.s), prediction: C.outlook(g.s, Frost.route(g.s)) };
    const pending = FrostFolk.jobs(g.s);
    const alerts = FrostWatch.running(g.s) ? FrostBrigade.count(g.s) : 0;
    const boxes = C.wheel.total(c.wheel);
    const tabs = titles.concat(
      "街坊委托" + (pending ? " · " + pending : ""),
      "巡务署" + (alerts ? " · " + alerts : ""),
      "水轮坊" + (boxes ? " · " + boxes : ""),
      "治城令",
    );
    const content =
      ui.tab === 7
        ? FrostOrdinanceUI.panel(g, ui, ctx, { ...api, art })
        : ui.tab === 6
        ? FrostTidewheelUI.panel(g, ui, ctx, { ...api, art })
        : ui.tab === 0
        ? `<div class="port-body">${streets(g, ui, ctx, api)}${plot(g, ui, ctx, api)}</div>`
        : [null, production, market, provisions, FrostFolk.panel, FrostBrigade.panel][ui.tab](
            g,
            ui,
            ctx,
            api,
          );
    title(
      "霜港城政",
      `<div class="port${ui.tab === 6 ? " wheel-open" : ui.tab === 7 ? " edict-open" : ui.tab === 2 ? " market-open" : ""}">${manifest(g, ctx, api)}${group(btn, "portTab", tabs, ui.tab, "tabs port-nav")}${content}</div>`,
      true,
    );
  }
  function act(g, ui, cmd, param, { say, chime, view }) {
    const c = g.s.civic,
      [n, val, price] = (param || "").split(",").map(Number);
    const cargo = ui.cargo;
    ui.cargo = null;
    const confirm = (success, text, fail = "库存已变动，请查看最新账册") => {
      if (success) {
        chime();
        say(text);
      } else say(fail);
      return !!success;
    };
    if (["portAsk", "portHand", "portCaptain", "portMeet"].includes(cmd))
      return FrostFolk.act(g, ui, cmd, n, val, confirm);
    if (cmd.startsWith("portRivet")) return FrostSaddleryUI.act(g, ui, cmd, confirm);
    if (cmd.startsWith("portEdict"))
      return FrostOrdinanceUI.act(g, ui, cmd, n, val, confirm);
    if (cmd.startsWith("portWheel"))
      return FrostTidewheelUI.act(g, ui, cmd, n, val, confirm);
    if (FrostBrigade.commands.includes(cmd)) return FrostBrigade.act(g, ui, cmd, n, val, confirm);
    switch (cmd) {
      case "portFound":
        return confirm(C.found(g), "霜港开市 · 首船货物已入仓");
      case "portTab":
        if (!Number.isInteger(n) || n < 0 || n > 7) return false;
        if (n === 6 && ui.wheel < 0) ui.wheel = c.wheel?.active ?? 0;
        if (n === 5 && C.plots[ui.site]?.need > g.hall) ui.site = g.s.buildings[0].site;
        ui.chronicle = false;
        ui.rivets = null;
        ui.tab = n;
        break;
      case "portLayer":
        ui.overlay = n;
        break;
      case "portManage":
        ui.tab = 0;
        ui.site = n;
        break;
      case "portSite":
        ui.site = n;
        break;
      case "portQty":
        ui.qty = n ? 5 : 1;
        break;
      case "portDraw": {
        const amount = C.collect(g);
        return confirm(amount, "提取金币 × " + amount, "无法提取 · 请检查金币上限");
      }
      case "portPave":
        return confirm(C.pave(g, ui.site), "铺路完工 · 配送距离已更新", "铺路材料不足");
      case "portStaff":
        return C.staff(g, ui.site, n);
      case "portTax":
        return C.setTax(g, n);
      case "portCargoBack":
        return false;
      case "portCargo":
      case "portCargoSend":
      case "portDeliver": {
        const o = ui.offers[n];
        const charter = cmd === "portDeliver";
        if (ui.tab !== 2 || !o?.ready || val !== o.id || !!o.remaining !== charter)
          return false;
        if (cmd === "portCargo") {
          const fresh = C.order(g.s, n);
          if (fresh?.ready && fresh.stamp === o.stamp) ui.cargo = o.stamp;
          else say("货单已变，请核对船额和库存");
          return false;
        }
        if (cmd === "portCargoSend" && cargo !== o.stamp) return false;
        return confirm(
          C.fulfill(g, n, val, o.stamp),
          (o.remaining ? "已交货" : "散货已出口") + " · 入库 " + o.payout + " 金" + (o.seals ? " · 港印 +" + o.seals : ""),
          "货单已变，请核对船额和库存",
        );
      }
      case "portDeal":
        return confirm(
          C.trade(g, n, val, price),
          (val > 0 ? "买入" : "卖出") + C.goods[n] + " × " + Math.abs(val),
          "交易未完成 · 请检查时价、金币和仓容",
        );
      case "portWork":
        return confirm(C.construct(g, n), C.works[n].name + "落成");
      case "portFeast": {
        const tip = view?.stroll ? "街景按 L 调光" : view?.build ? "按 W 漫游" : "回城后按 B 再按 W";
        const show = view?.feedback === 0 ? "沿街赏灯" : "暮色到东港看礼花";
        return confirm(C.celebrate(g), "庆典开始 · " + tip + "，" + show);
      }
      case "portPack":
        return confirm(C.pack(g, n), C.recipes[n].name + "已装入行囊");
      case "portUnpack":
        return confirm(C.unpack(g), "物资已退回仓库", "货仓已满 · 腾出空位后可退回");
    }
    return false;
  }
  return { panel, state, act, art };
})();
