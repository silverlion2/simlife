"use strict";
// The left page is a routing table in the shape of the island. The right
// shows what the currently selected crew will do on the next settlement.
const FrostBrigade = (() => {
  const C = FrostCivic,
    W = FrostWatch,
    D = FrostDistrict;
  const who = (id) => W.services[id];
  const at = (s, i) => s.buildings.find((b) => b.site === i);
  const title = (s, i) => {
    const b = at(s, i);
    return b ? Frost.plans[b.type].name : "空地";
  };
  const portrait = (i) => `<i class="crew-face" aria-hidden="true" style="--face:${[8, 50, 91][i]}%"></i>`;
  const sum = (a) => a.reduce((v, k) => v + k, 0);
  const count = (s) => s.buildings.filter(W.closed).length;
  const display = (n) => (n >= 100 ? "停 " + (n - 99) + " 日" : n);
  function intro(g, btn) {
    const w = g.s.civic.watch;
    return `<section class="watch-letter"><div class="watch-print" role="img" aria-label="防火、医护与修缮队的三位队长"></div>
     <article><small>城政厅　/　巡务署</small><h2>长夜有人守</h2>
     <p>每晚三支巡队沿街出发。派防火队去熔炉旁，医护队去人多的旧街，再请石匠修补受冻的外墙。</p>
     <p>风险到 100 时，沿街工坊停产、住户停税，最多两天。巡队抵达可提前恢复，也可调用仓库物资。离线照常巡逻，不会自动花费物资。</p>
     <p>城内有民居且至少有四栋建筑时，平安夜可多收两成税和连守奖金。累计每五夜获一枚港印。</p>
     ${btn("portWatch:" + (w ? 0 : -1), g.hall < 2 ? "议事厅 2 级开放" : w ? "恢复巡务" : "设立巡务署　·　免费", "primary", g.hall < 2)}
     <small>${w ? "停签期间冻结风险与误工，恢复后续算。" : "可随时暂停。巡队使用街角岗亭，不占用建筑地块。"}</small>
     </article></section>`;
  }
  function map(g, u, ctx, { maquette, btn }) {
    const { s } = g,
      w = s.civic.watch,
      id = u.service;
    const patrol = ctx.patrol.patrols[id],
      crew = w.crews[id];
    const way = [...D.spot, { x: 65.5, y: 30 }];
    const tabs = W.services
      .map((spec, i) =>
        btn(
          "portCrew:" + i,
          `${portrait(i)}<b>${spec.name}<small>${spec.risk}　Lv.${w.crews[i].rank + 1}</small></b>`,
          id === i ? "active" : "",
        ),
      )
      .join("");
    const tiles = D.ordered
      .map(({ site, need }) => {
        const { x, y, name } = D.spot[site];
        const b = at(s, site),
          lock = g.hall < need,
          r = W.current(b, id);
        const covered = patrol.sites.includes(site),
          alarm = W.crisis(b);
        const tile = [
          "port-tile",
          lock ? "locked" : !b ? "empty" : "",
          site === u.site ? "chosen" : "",
          alarm >= 0 ? "incident" : r >= 75 ? "lacking" : covered ? "served" : "",
          patrol.nodes.includes(site) ? "visited" : "",
        ].join(" ");
        const pin = site === crew.post ? "驻" : site === patrol.to ? "终" : s.civic.paving[site] ? "◆" : "";
        const text = lock ? "厅 Lv." + need : alarm >= 0 ? who(alarm).alarm : title(s, site);
        return `<button data-act="portSite:${site}" class="${tile}" aria-pressed="${u.site === site}" ${D.at(x, y)} title="${name} · ${text}${b ? " · " + who(id).risk + " " + display(r) : ""}${covered ? " · 今夜照看" : ""}" ${lock ? "disabled" : ""}>
       ${b ? maquette(b.type, site) : ""}<span>${text}</span>${b ? `<em>${r >= 100 ? "!" : r}</em>` : ""}${pin && !lock ? `<b>${pin}</b>` : ""}</button>`;
      })
      .join("");
    const line = (nodes, cls) =>
      `<polyline class="${cls}" points="${nodes.map((i) => way[i].x + "," + way[i].y).join(" ")}"/>`;
    const preview = ctx.roads.route(crew.post, u.site);
    return `<section class="port-survey">
     <div class="watch-crews">${tabs}</div>
     <div class="district-map port-map watch-map"><div class="avenue">${D.compass}</div>
      <svg class="port-ways" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
      ${patrol.to !== u.site ? line(preview, "projected") : ""}${line(patrol.nodes, "active-line")}</svg>
      <div class="port-gate" ${D.at(65.5, 30)}>秘境门</div>${tiles}
     </div>
     <small>${who(id).risk} 0–100　·　绿底今夜照看　·　虚线试算　·　◆ 石板路</small>
    </section>`;
  }
  function panel(g, u, ctx, api) {
    const { s } = g,
      c = s.civic,
      w = c.watch,
      { btn } = api;
    if (!w?.active) return intro(g, btn);
    const i = u.site,
      id = u.service,
      b = at(s, i);
    const crew = w.crews[id],
      patrol = ctx.patrol.patrols[id],
      next = ctx.prediction.next;
    const spec = who(id),
      now = at(s, i),
      after = at(next, i),
      cost = ctx.roads.cost[crew.post][i];
    const far = cost > patrol.range;
    const train = W.cost(id, crew.rank);
    const y = w.yesterday;
    const condition = W.crisis(b);
    const alert = count(s);
    const service = ctx.patrol.risk.find((e) => e.site === i);
    const meters = W.services
      .map((o, k) => {
        const value = W.current(now, k);
        const end = W.current(after, k);
        return `<button data-act="portCrew:${k}" style="--bar:${o.tint};--percent:${Math.min(100, value)}%" class="watch-meter${id === k ? " reading" : ""}">
       <span>${o.risk}</span><b>${display(value)} <i>›</i> ${display(end)}</b></button>`;
      })
      .join("");
    const tomorrow = next.civic.watch.yesterday;
    return `<div class="port-body watch-body" style="--tone:${spec.tint}">
     ${map(g, u, ctx, api)}
     <section class="port-ledger watch-ledger">
       <div class="port-headline"><h3>${spec.title}</h3>${btn("portCharter", "巡务记录　›")}</div>
       <div class="watch-way"><b>${C.key(crew.post)}</b><i>→</i><b>${C.key(patrol.to)}</b><span>${patrol.cost} / ${patrol.range} 刻</span></div>
       <small>${patrol.fixed ? "定点巡逻" : crew.end < 0 ? "自动调度" : "原终点过远，暂时自动调度"}　·　覆盖 ${patrol.sites.length} 栋　·　${spec.risk} −${W.power(crew)}</small>
       <div class="watch-local">
         <div class="port-headline"><h3>${D.spot[i].name} · ${title(s, i)}</h3><span>${condition >= 0 ? who(condition).alarm : !cost ? "驻点" : far ? "超出巡程" : cost + " 刻"}</span></div>
         ${
           b
             ? `<div class="watch-meters">${meters}</div>
         <small>当前 › 明晨　·　日增 ${service.flow[id]}　·　${patrol.sites.includes(i) ? "今夜巡查" : "今夜未排班"}</small>`
             : `<small>空地可设街角岗亭。${spec.post}可使本队行程增加 4 刻。</small>`
         }
         <div class="watch-actions">
           ${btn("portPost:" + i, "迁驻此处", "", crew.post === i)}
           ${btn("portStop:" + i, "巡至此处", "", far || crew.end === i)}
           ${btn("portStop:-1", "自动调度", crew.end < 0 ? "active" : "", crew.end < 0)}
         </div>
       </div>
       <small>${spec.post}驻点 +4 刻。移动驻点后恢复自动调度。</small>
       <div class="watch-actions">
        ${btn("portAid:" + id + "," + i, "立即处理" + spec.risk + "<small>" + C.goods[spec.supply] + " ×1</small>", "", !W.current(b, id) || c.goods[spec.supply] < 1)}
        ${btn("portDrill:" + id + "," + crew.rank, train ? "训练 +4 刻<small>" + C.goods[train.item] + " ×" + train.goods + (train.seals ? "　港印 " + train.seals : "") + "</small>" : "训练已满", train ? "primary" : "", !train || c.seals < train.seals || c.goods[train.item] < train.goods)}
        ${btn("portPave", c.paving[i] ? "石板已铺" : `铺石板<small>${api.pay(C.pavingCost)}</small>`, "", !!c.paving[i] || !C.fits(s.stock, C.pavingCost))}
       </div>
       <div class="watch-result">
        <span>${alert ? "事故 " + alert + " 处" : "连守 " + w.streak + " 夜"}　·　昨夜 +${y.bonus} 金</span>
        ${sum(tomorrow.alarms) ? `<span class="ember">今夜预警 ${sum(tomorrow.alarms)} 处</span>` : `<span>预计 +${tomorrow.bonus} 金${tomorrow.seal ? "　港印 +1" : ""}</span>`}
       </div>
     </section></div>`;
  }

  function report(g, ctx, btn) {
    const s = g.s,
      w = s.civic.watch;
    const notes = ctx.patrol.risk
      .map(({ b, site }) => {
        const next = at(ctx.prediction.next, site);
        let id = W.crisis(b);
        if (id < 0) id = W.crisis(next);
        if (id < 0) return "";
        return btn("portLocate:" + id + "," + site, C.key(site) + " · " + who(id).alarm);
      })
      .join("");
    return `<section class="watch-letter report">
    <div class="watch-print" role="img" aria-label="巡务署三队队长"></div><article>
    <small>巡务 ${w.nights} 夜　·　平安 ${w.safe} 夜　·　连守 ${w.streak} 夜</small>
    <h2>霜港夜报</h2>
    <div class="watch-totals">${W.services.map((d, i) => `<div>${d.name}<b>出险 ${w.incidents[i]}</b><span>解危 ${w.averted[i]}</span></div>`).join("")}</div>
    <p>${notes ? "事故与预警 · 点击地名调度巡队" : "各街区平稳，今夜没有新增预警。"} </p>
    ${notes ? `<div class="watch-calls" data-scroll>${notes}</div>` : ""}
    <small>夏日高温和冶炼增加火险，缺水与人口增加疫疾，寒冬与重工业加快损耗。单项满 100 会波及邻街。经过训练后也能照看沿线相邻的全铺装街区。</small>
    <p>再守 ${5 - (w.safe % 5)} 个平安夜获得港印。需至少四栋建筑，含一座民居。停签时风险、收益和停工一并暂停。</p>
    <div class="watch-actions">${btn("portWatch:1", "暂停巡务")}${btn("portCharter", "返回调度", "primary")}</div>
    </article></section>`;
  }
  const commands = [
    "portWatch",
    "portDrill",
    "portPost",
    "portStop",
    "portAid",
    "portCrew",
    "portCharter",
    "portLocate",
  ];
  function act(g, u, cmd, n, m, confirm) {
    if (u.tab !== 5) return false;
    const s = g.s,
      c = s.civic;
    const valid = (id) => Number.isInteger(id) && !!W.services[id];
    const lot = (i) => Number.isInteger(i) && C.plots[i]?.need <= g.hall;
    if (cmd === "portWatch") {
      const changed = W.charter(g, n);
      if (changed) {
        u.chronicle = false;
        u.site = s.buildings[0].site;
      }
      return confirm(changed, n === 1 ? "巡务暂停" : "巡队已出发");
    }
    if (!W.running(s)) return false;
    if (cmd === "portCharter") {
      u.chronicle = !u.chronicle;
      return false;
    }
    if (cmd === "portLocate" && valid(n) && lot(m)) {
      u.chronicle = false;
      u.site = m;
      u.service = n;
      return false;
    }
    if (cmd === "portCrew" && valid(n)) {
      u.service = n;
      return false;
    }
    if (cmd === "portPost" || cmd === "portStop") {
      const post = cmd === "portPost";
      return confirm(
        W.deploy(g, u.service, n, post, C.plots, C.roadMap(c.paving)),
        post ? "已迁至" + C.key(n) : n < 0 ? "恢复自动调度" : "巡至" + C.key(n),
        "超出巡程或驻点已变动",
      );
    }
    if (cmd === "portDrill") return confirm(W.train(g, n, m), "巡队训练完毕");
    if (cmd === "portAid") return confirm(W.help(g, n, m), "本街风险已排除");
    return false;
  }
  return {
    panel: (g, u, ctx, api) =>
      W.running(g.s) && u.chronicle ? report(g, ctx, api.btn) : panel(g, u, ctx, api),
    count,
    commands,
    act,
  };
})();
