"use strict";
// Render the live town as a scale plan. The ordinary lot, camera and building
// data stay untouched while the player compares possible locations.
const FrostDistrict = (() => {
  const { plans, plots, trades, district, resources } = Frost;
  const position = ({ x, z }) => {
    const column = Math.round(x / 7.6),
      row = Math.round((z + 13.3) / 7.5);
    return {
      x: 50 + Math.sign(column) * (Math.abs(column) === 1 ? 15.5 : 38.5),
      y: 10 + row * 20,
      name: (column < 0 ? "西" : "东") + (Math.abs(column) === 1 ? "内街" : "外街") + (row + 1) + "号",
    };
  };
  const spot = plots.map(position);
  // Slot order here is north to south, then west to east for keyboard input.
  const ordered = plots.map((p, site) => ({ site, ...p })).sort((a, b) => a.z - b.z || a.x - b.x);
  const at = (x, y) => 'style="left:' + x + "%;top:" + y + '%"';
  const compass = `<svg viewBox="0 0 50 100" preserveAspectRatio="xMidYMid" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width=".8"><circle cx="25" cy="50" r="17"/>
    <circle cx="25" cy="50" r="19" stroke-dasharray="2.1 2.1"/>
    <path d="M25 19 30 45 49 50 30 55 25 81 20 55 1 50 20 45Z"/></g>
    <path fill="currentColor" d="M25 19 30 45 25 50 49 50 30 55 25 50 25 81 20 55 25 50 1 50 20 45 25 50Z"/>
    <circle cx="25" cy="50" r="4" fill="#142935" stroke="currentColor"/>
    <text x="25" y="15" fill="currentColor" font-size="13" font-family="Georgia,serif" text-anchor="middle">N</text></svg>`;
  function panel(game, from, to, { title, btn, maquette, resource }) {
    const u = desks.get(game);
    if (u) return seasonal(game, u, { title, btn, maquette, resource });
    const buildings = game.s.buildings,
      find = (i) => buildings.find((b) => b.site === i);
    const next = game.layout(from, to);
    const town = next || buildings;
    const current = district(buildings),
      result = next ? district(next) : current;
    const source = find(from),
      target = find(to);
    const active = new Set(result.links.flatMap((link) => [link.from, link.to]));
    const tiles = ordered
      .map(({ site, need }) => {
        const { x, y, name } = spot[site];
        const i = town.findIndex((b) => b.site === site);
        const b = town[i],
          sealed = need > game.hall;
        const cls = [
          "quarter",
          sealed ? "sealed" : b ? "built" : "vacant",
          active.has(site) ? "linked" : "",
          site === from ? "origin" : site === to ? "receiving" : "",
        ].join(" ");
        const caption = sealed ? "议事厅 Lv." + need : b ? plans[b.type].name + " Lv." + b.level : "空地";
        // When previewing a swap use the miniature at the original location.
        const model = b
          ? maquette(b.type, buildings[i].site)
          : sealed
            ? '<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="7" y="14" width="18" height="13" rx="2"/><path d="M10 14V9A6 6 0 0 1 22 9V14M16 19V23"/></g></svg>'
            : '<em aria-hidden="true">◇</em>';
        return `<button data-act="parcel:${site}" aria-label="${name} · ${caption}" title="${name} · ${caption}" ${at(x, y)}
        aria-pressed="${site === from || site === to}" class="${cls}" ${sealed || (!b && !source) ? "disabled" : ""}>
        ${model}<span>${caption}</span></button>`;
      })
      .join("");
    const lines = result.links
      .map(({ from, to, resource: i, amount }) => {
        const a = spot[from],
          b = spot[to],
          vertical = a.x === b.x;
        return `<div class="trade-line ${vertical ? "vertical" : "horizontal"}" ${at((a.x + b.x) / 2, (a.y + b.y) / 2)}
        title="${resources[i]} +${amount}" aria-hidden="true"><i></i></div>`;
      })
      .join("");
    const key = source ? plans[source.type].name : "";
    const text = !source
      ? "选择要搬迁的建筑"
      : next
        ? key + (target ? " 与 " + plans[target.type].name + " 互换" : " 迁至" + spot[to].name)
        : key + "　·　选择目的地";
    const rates = trades
      .map(({ producer, partner, resource: i, rate }) => {
        const diff = result.income[i] - current.income[i];
        const relevant = source && [producer, partner].includes(source.type);
        const delta = diff
          ? `<em class="${diff < 0 ? "loss" : "gain"}">${diff > 0 ? "+" : ""}${diff}</em>`
          : "";
        return `<li class="${relevant ? "potential" : ""}">
        ${resource(i)}<span>${plans[producer].name}<i> ↔ </i>${plans[partner].name}
        <small>每级增加 ${rate} ${resources[i]}</small></span>
        <strong class="${result.income[i] ? "earning" : ""}">+${result.income[i]}${delta}</strong></li>`;
      })
      .join("");
    const sourceDetail = !source
      ? "移到空地或与其他建筑互换。保留等级和外观。"
      : next
        ? spot[from].name + (target ? " ⇄ " : " → ") + spot[to].name + " · 免费，不升级"
        : spot[from].name + "　·　可选空地或其他建筑";
    const change = next
      ? btn("moveParcel", target ? "确认互换" : "确认搬迁", "primary")
      : source
        ? btn("lot:" + from, "管理建筑")
        : btn("city", "城镇总览");
    const buttons = change + (source ? btn("clearParcel", next ? "取消换址" : "重新选择") : btn("build", "查看地块"));
    title(
      "街区规划",
      `<div class="district">
      <div class="district-map">
        <div class="avenue">${compass}</div>
        <div class="quarter gateway" ${at(65.5, 30)}><i aria-hidden="true"></i><span>秘境之门</span></div>
        ${tiles}${lines}
      </div>
      <section class="trade-ledger">
        <div class="trade-command"><h3>${text}</h3><small>${sourceDetail}</small>
        <div class="pair">${buttons}</div></div>
        <div class="trade-revenue"><strong>${next ? "调整后" : "当前"}每轮加成</strong><span>${result.links.length} 条商路</span></div>
        <ul>${rates}</ul>
        <small>沿街相邻才能通商。左列各取最高等级邻居，以两者较低等级计，每胜一场收取。</small>
        ${btn("wardOpen", "四季推演　·　" + (next ? "带入换位草案" : "供水、餐食与税收"), "ward-entry")}
      </section></div>`,
      true,
    );
  }
  // The seasonal desk is disposable. Neither its edit stack nor the test
  // route enters the save. Keeping the quick map separate preserves the
  // free swap flow for players who do not want to sign a charter.
  const desks = new WeakMap();
  const S = FrostCivic;
  const issue = (home) => (home.short ? 2 : home.improve ? 1 : 0);
  const service = (h) =>
    !h.short && h.missing.includes("宜居度 3")
      ? 2
      : h.water?.active && (!h.market?.active || h.missing.includes("市集") || h.missing.includes("面包或鱼"))
        ? 1
        : 0;
  function start(game, origin = "", from = -1, to = -1) {
    desks.delete(game);
    if (!origin || !game.town) return;
    const draft = FrostWardplan.start(game);
    const copied = game.layout(from, to) && !FrostWardplan.edit(game, draft, "swap", from, to);
    const site = copied ? to : from;
    const year = game.s.civic.festival ? 4 : 1;
    desks.set(game, {
      draft,
      origin,
      site,
      horizon: year * S.quarter,
      index: 0,
      trial: -1,
      review: false,
      moving: false,
      service: 0,
      notice: "",
      seek: site < 0,
    });
  }
  function jump(u, chart, kind = 0, again = false) {
    const hot = chart.next.history.flatMap((d, index) =>
      d.homes.flatMap((h) => ((kind ? issue(h) === kind : !!issue(h)) ? [{ index, h }] : [])),
    );
    if (!again && !kind) hot.sort((a, b) => issue(b.h) - issue(a.h));
    const n = again ? 1 + hot.findIndex((x) => x.index === u.index && x.h.site === u.site) : 0;
    const target = hot[n] || hot[0];
    if (!target) return false;
    u.index = target.index;
    u.site = target.h.site;
    u.service = service(target.h);
    return true;
  }
  function key(game, e, act) {
    const u = desks.get(game);
    if (!u || e.altKey || e.isComposing) return false;
    const ctrl = e.ctrlKey || e.metaKey;
    let action = "";
    if (u.board) {
      if (e.code !== "Escape" || ctrl) return false;
      action = "wardResume";
    } else if (!ctrl && e.code === "Escape") action = u.review || u.moving ? "wardCancel" : "wardBack";
    else if (!u.review && ctrl && ["KeyZ", "KeyY"].includes(e.code))
      action = e.code === "KeyY" || e.shiftKey ? "wardRedo" : "wardUndo";
    else if (!u.review && !ctrl && ["ArrowRight", "ArrowLeft"].includes(e.code)) {
      const index = Math.max(0, Math.min(u.horizon - 1, u.index + (e.code === "ArrowRight" ? 1 : -1)));
      action = "wardDay:" + index;
    }
    if (!action) return false;
    e.preventDefault();
    if (!e.repeat || action.startsWith("wardDay")) act(action);
    return true;
  }
  function act(game, cmd, n, { redraw, back, applied }) {
    const u = desks.get(game);
    if (!u || !game.town) return;
    const W = FrostWardplan,
      d = u.draft;
    if (!W.live(game, d)) {
      start(game, u.origin);
      desks.get(game).notice = "街区已变动，草案重新起算";
      return redraw();
    }
    const pick = (site) => Number.isInteger(site) && plots[site]?.need <= game.hall;
    const chart = u.chart;
    if (!chart) return;
    u.notice = "";
    const choose = (site) => {
      u.site = site;
      const h = chart.next.history[u.index].homes.find((x) => x.site === site);
      if (h) u.service = service(h);
    };
    const edit = (op, a, b) => !(u.notice = W.edit(game, d, op, a, b));
    if (u.board) {
      if (cmd === "wardResume") u.board = null;
      else if (cmd === "wardRotate") u.board.turn = (u.board.turn + 1) % 4;
      else if (cmd === "wardInk" && (n === 0 || FrostCouncil.drawing(game.s, n))) u.board.look = n;
      else if (cmd === "wardTake") {
        const next = FrostCouncil.accept(game, d, u.board.paper, n, u.board.look, u.board.turn);
        if (next) {
          u.draft = next;
          u.site = u.board.paper.choices[n].home;
          u.horizon = FrostCouncil.year;
          u.index = 0;
        } else u.notice = "街况刚有变动，请重新请街坊画图";
        u.board = null;
      } else return;
      return redraw();
    }
    if (cmd === "wardBack") {
      if (u.review || u.moving) return;
      desks.delete(game);
      return back(u.origin);
    }
    if (cmd === "wardCancel") {
      u.review = u.moving = false;
      return redraw();
    }
    if (u.review) {
      if (cmd !== "wardApprove" && cmd !== "wardSign") return;
      if (!W.commit(game, d, chart.q, cmd === "wardSign")) {
        u.review = false;
        u.notice = "账册已更新，请重新核对";
        return redraw();
      }
      desks.delete(game);
      return applied(u.site, chart.q);
    }
    switch (cmd) {
      case "wardCouncil":
        if (u.moving) return;
        u.board = { look: 0, turn: 0 };
        break;
      case "wardPlot":
        if (!pick(n)) return;
        if (u.moving && u.site !== n && !edit("swap", u.site, n)) break;
        choose(n);
        u.moving = false;
        break;
      case "wardMove":
        u.moving = chart.q.copy.buildings.some((b) => b.site === u.site) && !u.moving;
        break;
      case "wardPave":
        edit("pave", u.site);
        break;
      case "wardStaff":
        edit("staff", u.site, n);
        break;
      case "wardTax":
        edit("tax", n);
        break;
      case "wardAdd":
        edit("build", u.site, n);
        break;
      case "wardUndo":
      case "wardRedo":
        W.step(game, d, cmd === "wardUndo" ? -1 : 1);
        u.moving = false;
        break;
      case "wardHorizon":
        if (![S.quarter, S.quarter * 4].includes(n)) return;
        u.horizon = n;
        u.seek = true;
        u.index = 0;
        u.moving = false;
        break;
      case "wardTrial":
        if (![-1, 0, 1, 2, 3].includes(n)) return;
        u.trial = n;
        u.moving = false;
        break;
      case "wardReview":
        if (!chart.q.diff.changed) return;
        u.review = true;
        u.previewed = u.trial >= 0;
        u.trial = -1;
        u.moving = false;
        break;
      case "wardService":
        if (n === 0 || n === 1 || n === 2) u.service = n;
        break;
      case "wardDay":
        if (!Number.isInteger(n) || !chart.next.history[n]) return;
        u.index = n;
        // Retain a manually pinned service overlay while paging through the year.
        break;
      case "wardFocus":
        if (n !== 1 && n !== 2) return;
        jump(u, chart, n, true);
        u.moving = false;
        break;
      default:
        return;
    }
    redraw();
  }
  // Street-node paths run at the kerb. Draw side-street crossings in the
  // gap between thumbnails and keep the avenue available for through traffic.
  function ribbon(path, kind) {
    if (!path || path.nodes.length < 2) return "";
    const line = path.nodes.map((i) => {
      const { x, y } = position(S.street[i]);
      return { x: x < 20 ? 23 : x < 50 ? 45 : x < 80 ? 55 : 77, y };
    });
    const points = [line[0]];
    for (let j = 1; j < line.length; j++) {
      const a = line[j - 1],
        b = line[j];
      if (a.x !== b.x && (a.x - 50) * (b.x - 50) > 0) {
        const y = Math.max(1, Math.min(99, a.y + (a.y < 50 ? -10 : 10)));
        points.push({ x: a.x, y }, { x: b.x, y });
      }
      points.push(b);
    }
    const start = points[0],
      end = points.at(-1);
    return `<svg class="ward-ribbon ${path.active ? "live" : "missing"} ${kind ? "market" : "water"}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
   <polyline points="${points.map(({ x, y }) => x + "," + y).join(" ")}"/>
   <circle cx="${start.x}" cy="${start.y}" r="0.88"/>
   <circle cx="${end.x}" cy="${end.y}" r="0.88"/></svg>`;
  }
  function map(game, u, day, api) {
    const { buildings } = u.chart.q.copy,
      paved = u.chart.q.copy.civic.paving;
    const h = day.homes.find((x) => x.site === u.site);
    const surroundings = h && !u.moving && u.service === 2 ? S.surroundings(buildings, u.site) : null;
    const path = u.moving || surroundings ? null : u.service ? h?.market : h?.water;
    const tiles = ordered
      .map(({ site, need }) => {
        const { x, y, name } = spot[site];
        const index = buildings.findIndex((b) => b.site === site),
          b = buildings[index],
          old = game.s.buildings[index];
        const locked = need > game.hall;
        const home = day.homes.find((x) => x.site === site);
        const marker = home ? issue(home) : 0;
        const caption = locked
          ? "议事厅 Lv." + need
          : b
            ? plans[b.type].name + (b.level > 1 ? " " + b.level : "")
            : "空地";
        const icon = b
          ? api.maquette(b.type, old?.site ?? -1)
          : `<em aria-hidden="true">${locked ? "◇" : "＋"}</em>`;
        const effect = surroundings?.noise.includes(b) ? -1 : surroundings?.culture.includes(b) ? 1 : 0;
        const badge =
          effect === 1
            ? "+1"
            : effect === -1
              ? "−1"
              : marker === 2
                ? "缺"
                : marker === 1
                  ? "!"
                  : b && !old
                    ? "新"
                    : b && old.site !== site
                      ? "迁"
                      : home
                        ? "✓"
                        : "";
        const title =
          name +
          " · " +
          caption +
          (home?.missing.length ? " · 缺少" + home.missing.join("、") : "") +
          (paved[site] ? " · 石板路" : "") +
          (effect === 1 ? " · 文化 +1" : effect === -1 ? " · 噪声 −1" : "");
        const cls = [
          locked ? "sealed" : b ? "built" : "vacant",
          site === u.site ? "origin" : "",
          path?.site === site ? "source" : "",
          path?.nodes.includes(site) ? "along" : "",
          effect === 1 ? "culture" : effect === -1 ? "need noise" : "",
          marker === 2 ? "need" : marker === 1 ? "wish" : "",
          paved[site] ? "paved" : "",
        ].join(" ");
        return `<button data-act="wardPlot:${site}" aria-label="${title}" title="${title}" ${at(x, y)}
    aria-pressed="${site === u.site}" class="quarter ${cls}" ${locked ? "disabled" : ""}>
     ${icon}<span>${caption}</span>${badge ? `<b aria-hidden="true">${badge}</b>` : ""}</button>`;
      })
      .join("");
    return `<div class="district-map ward-map ${u.moving ? "moving" : ""}">
    <div class="avenue">${compass}</div>
    <div class="quarter gateway" ${at(65.5, 30)}><i aria-hidden="true"></i><span>秘境之门</span></div>
    ${tiles}${ribbon(path, u.service)}</div>`;
  }
  const arrow = (a, b, up = true) =>
    a === b ? `<b>${b}</b>` : `<s>${a}</s> → <b class="${b > a === up ? "up" : "down"}">${b}</b>`;
  const costText = (arr) =>
    arr
      .map((n, i) => (n ? resources[i] + n : ""))
      .filter(Boolean)
      .join(" · ") || "免费";
  const button = (cmd, label, on = false, title = "", off = false) =>
    `<button data-act="${cmd}" ${title ? `title="${title}"` : ""} ${off ? "disabled" : ""} aria-pressed="${on}">${label}</button>`;
  function totals(u) {
    const { old, next } = u.chart;
    const total = (
      id,
      kind,
      label,
      help,
    ) => `<button data-act="wardFocus:${id}" ${!next.summary[kind] || u.review ? "disabled" : ""} title="${help}">
   ${label}<span>${arrow(old.summary[kind], next.summary[kind], false)}</span></button>`;
    return `<div class="ward-totals">
   ${total(2, "short", "缺水断粮 (次)", "缺水或断粮，每户每天算一次。点击定位。")}
   ${total(1, "improve", "其他缺项 (次)", "水粮送达后仍缺物资、宜居或停税，每户每天算一次。点击定位。")}
   <div title="期间城政金库净增额，含南堤和商船，不含小队战利品">金库净增<span>${arrow(old.profit, next.profit)}</span></div></div>`;
  }
  function timeline(u, day) {
    const { history } = u.chart.next;
    const dates = history
      .map((d, i) => {
        const n = Math.max(0, ...d.homes.map(issue));
        const title = `${S.seasons[d.season]} 第 ${d.day} 日 · ${d.feast ? "庆典 · " : ""}${["水粮齐备", "其他缺项", "缺水或断粮"][n]}`;
        return `<button data-act="wardDay:${i}" aria-label="${title}" aria-pressed="${i === u.index}" title="${title}"
    class="weather${d.season} ${["", "wish", "need"][n]}">${i + 1}</button>`;
      })
      .join("");
    const feast = day.feast ? " · 庆典" : u.index && history[u.index - 1].feast ? " · 节后首日" : "";
    const goods = day.incoming.map((j) => `${S.goods[j.kind]}+${j.received}`).join(" ");
    return `<div class="ward-dates">
   <div class="ward-when"><b>${S.seasons[day.season]} · 第 ${day.day} 日${feast}</b><span>到货　${goods}${day.lost ? `<em> 满仓 −${day.lost}</em>` : ""}</span></div>
   <div class="ward-ticks">${dates}</div></div>`;
  }
  function advice(h, day) {
    const supply = h.missing;
    if (!h.water?.active && !h.market?.active)
      return "跨街太远。试把住户迁近议事厅，或在邻地试建水塔和市集。";
    if (!h.water?.active) return "供水超程。试铺沿线土路、调班或迁近引水塔。";
    if (!h.market?.active) return "餐车送不到。试迁近议事厅，或在邻地试建市集。";
    if (h.food < h.need) return "有路却缺口粮。试算月沉鲜鱼，或把麦田和面包坊配齐。";
    if (supply.includes("市集")) return "学徒只送主食。让市集接管此街，才能配送布匹等货物。";
    if (supply.includes("宜居度 3")) {
      const { noise, culture } = h.amenity;
      return `宜居须达 3。文化 +${culture}，噪声 −${noise}。${noise ? "迁开铁匠铺、矿场或陶窑。" : "试铺门前石板路，或迁近炼金塔、钟楼、哨兵营。"}`;
    }
    if (supply.some((x) => x.endsWith("停税"))) return "警情未解，暂停收税。到 O 巡务署调动队伍。";
    if (supply.includes("布匹")) return "试算松影亚麻并确保织造坊有人，或在港口补购布匹。";
    if (supply.includes("陶器")) return "试算沉铁黏土并确保陶窑有人，或在港口补购陶器。";
    if (supply.includes("香料")) return "试算星语香料，或在港口补购香料。";
    if (day.feast) return "庆典代供奢侈品，宜居 +1。点选节后的日期，检查库存与邻居。";
    return h.grade < 3
      ? "水粮已送达。保持供应，减税有助住户更快晋升。"
      : "供应齐备。可试算重税，再看一整年的住户需求。";
  }
  function nearby(u, h, day) {
    const { copy } = u.chart.q;
    const { noise, culture } = S.surroundings(copy.buildings, h.site);
    const names = (a) => [...new Set(a.map((b) => plans[b.type].name))].join("、");
    const parts = [
      copy.civic.paving[h.site] ? "铺路" : "",
      h.water?.active ? "供水" : "",
      h.market?.active && h.market.main ? "市集" : "",
      day.feast ? "庆典" : "",
    ].filter(Boolean);
    const own = parts.length ? parts.join("、") + "各 +1" : "这里还缺铺路、供水和市集";
    const gains = culture.length ? `，${names(culture)} +${culture.length}` : "";
    const losses = noise.length ? `，${names(noise)} −${noise.length}` : "";
    const goal =
      h.amenity.score >= 3
        ? "达到工匠宅要求。"
        : noise.length
          ? "迁开红标邻居，或搬近钟楼。"
          : "邻近钟楼、哨兵营或炼金塔可加分。";
    return `${own}${gains}${losses}。${goal}`;
  }
  function household(h, u, day) {
    const reach = (service, n) => {
      const source = service?.main ? (n ? "市集" : "水塔") : n ? "派餐" : "公井";
      const value = service ? `${source} ${service.cost}/${service.range}` : "未接通";
      const desc =
        (n ? "配送" : "供水") +
        "，路程 / 服务范围。" +
        (service?.active ? "正在服务" : "虚线为尝试接通的线路");
      return button("wardService:" + n, `${service?.active ? "" : "× "}${value}`, u.service === n, desc);
    };
    const missing = h.missing.join("、");
    return `<div class="ward-delivery">
   ${reach(h.water, 0)}${reach(h.market, 1)}
   ${button("wardService:2", "宜居 " + h.amenity.score, u.service === 2, "查看周围的噪声与文化来源")}</div>
   <div class="ward-report"><b>${S.homes[h.start]}${h.grade !== h.start ? " → " + S.homes[h.grade] : ""}</b>
   <span class="${h.short ? "down" : h.improve ? "pending" : "up"}">${missing ? "缺 " + missing : "供给满足"}</span>餐 ${h.food}/${h.need} · 税金 ${h.tax}</div>
   <p>${u.service === 2 ? nearby(u, h, day) : advice(h, day)}</p>
   <div class="ward-standing" title="积分达 4、8、12 时分别晋升安居宅、工匠宅、商人府">
    住户积分　${arrow(h.standing - h.delta, h.standing)}<div><i style="width:${(h.standing / 15) * 100}%"></i></div>
    ${u.horizon} 日后 · ${S.homes[u.chart.next.history.at(-1).homes.find((p) => p.id === h.id).grade]}
   </div>`;
  }
  function focus(game, u, day) {
    const { site, chart } = u;
    const { q } = chart;
    const b = q.copy.buildings.find((b) => b.site === site);
    const home = day.homes.find((h) => h.site === site);
    const hire = day.staff.find((x) => x.site === site);
    const paved = q.copy.civic.paving[site];
    const move = b
      ? button("wardMove", u.moving ? "取消换位" : "迁移 / 换位", u.moving, "搬迁免费，原有地面铺装留在原地")
      : "";
    const road = button(
      "wardPave",
      paved ? "已铺路" : "铺路",
      false,
      "仅铺本段，需 " + costText(S.pavingCost),
      paved || u.moving,
    );
    let body = "";
    if (u.moving)
      body = `<div class="ward-tip"><b>在图上点选目的地</b><p>选空地直接迁入，选另一栋即可互换。等级、住户和设计随屋搬迁，石板路留在原地。</p></div>`;
    else if (!b) {
      const picks = FrostWardplan.types.map((i) => {
        const p = plans[i],
          price = costText(p.cost);
        return button("wardAdd:" + i, p.name, false, price + " · " + p.effect);
      });
      body = `<div class="ward-select">${picks.join("")}</div><p>默认外观，可在 B 精修。余 ${q.hands} 名常住工。民居添 4 人，其余用 2 人。</p>`;
    } else if (home) body = household(home, u, day);
    else if (hire) {
      const priority = S.priority.map((name, i) =>
        button(
          "wardStaff:" + i,
          name,
          hire.priority === i,
          "先保证各处两人，再按优先级加班",
          hire.priority === i,
        ),
      );
      body = `<div class="ward-staff"><b>上工 ${hire.assigned}/${hire.cap}</b>${priority.join("")}</div>
   <p>${plans[b.type].effect}。${!hire.assigned && hire.priority ? "警情或人手短缺会停工。" : "优先级决定加班次序。"}</p>`;
    } else {
      const noise = [1, 4].includes(b.type);
      const benefit =
        b.type === 0
          ? "公井与派餐从这里出发。迁址会同时改变供水、派餐和民居商路。"
          : noise
            ? "邻近民居宜居 −1。注意噪声与商路之间的取舍。"
            : [5, 6, 7].includes(b.type)
              ? "邻近民居宜居 +1，可帮助工匠宅晋升。"
              : "挨着哨兵营可开通木材商路。";
      body = `<div class="ward-tip"><b>${plans[b.type].effect}</b><p>${benefit}</p></div>`;
    }
    return `<section class="ward-focus">
    <div class="ward-actions"><h3>${b ? plans[b.type].name + " " + b.level : "空地"}<i>${spot[site].name}</i></h3>${move}${road}</div>
    ${body}</section>`;
  }
  function stock(u, day, api) {
    const { old, next } = u.chart;
    const then = old.history[u.index];
    const stats = day.goods
      .map((g, i) => {
        const d = day.out;
        const source = `${S.shops[i]} · 开仓 ${day.opening[i]} · 产出 ${d.harvest[i]} · 消耗 ${d.used[i]} · 余货售出 ${d.sold[i]} · 超仓 ${d.waste[i]}`;
        return `<div title="${source}" class="${!g ? "bare" : ""}">${S.goods[i]} <span>${arrow(then.goods[i], g)}</span></div>`;
      })
      .join("");
    const pay = resources
      .map((_, i) => {
        const a = old.trade.income[i],
          b = next.trade.income[i];
        return a || b ? `<span>${api.resource(i)}${arrow(a, b)}</span>` : "";
      })
      .join("");
    const shift = next.final.tideworks?.shift;
    const pace = next.bridge ? ` · 引桥 ${arrow(old.bridge[shift].pace, next.bridge[shift].pace)}` : "";
    const town = day.south ? `南堤缺供 ${arrow(then.south.unhealthy, day.south.unhealthy, false)} 户` : "";
    const alerts = day.watch ? `警情 ${arrow(old.summary.alarm, next.summary.alarm, false)} 次` : "";
    return `<section class="ward-stock">
   <div class="ward-capacity"><b>当晚余货</b>每类上限 ${day.capacity}<span>轮休 ${day.free} 人　${town}</span></div>
   <div class="ward-shelves">${stats}</div>
   <div class="ward-trade">每胜商路 ${pay || "暂无"}${pace}<i>${alerts}</i></div>
  </section>`;
  }
  function toolbar(game, u) {
    const { draft, trial, horizon } = u;
    const old = u.origin === "civic" ? "城政厅" : "商路图";
    const roll = (n) => button("wardHorizon:" + n, n + " 日", horizon === n, "每胜五场结算一天");
    const route = (n, label) =>
      button(
        "wardTrial:" + n,
        label,
        trial === n,
        n < 0 ? "现役路线，含所有剩余路书" : "只推演此路线，不改小队 · " + S.shops[S.routeGoods[n]],
      );
    const e = route(-1, game.s.company.itinerary ? "随 P 路书" : "随 P 路线");
    const undo = button("wardUndo", "撤销", false, "Ctrl + Z", !draft.count),
      redo = button("wardRedo", "重做", false, "Ctrl + Y", !draft.ahead);
    return `<div class="ward-bar">${button("wardBack", "‹ " + old)}
   <div>${roll(S.quarter)}${roll(S.quarter * 4)}</div>
   <div>${e}${["松影 · 麻", "沉铁 · 泥", "星语 · 香", "月沉 · 鱼"].map((t, i) => route(i, t)).join("")}</div>
   <div>${undo}${redo}</div></div>`;
  }
  function taxes(u) {
    const current = u.chart.q.copy.civic.tax;
    const values = S.taxes.map((name, i) =>
      button(
        "wardTax:" + i,
        name,
        current === i,
        ["每级 2 金，住户晋升较快", "每级 4 金，住户稳定晋升", "每级 7 金，住户晋升较慢"][i],
        i === current,
      ),
    );
    return `<div class="ward-taxes"><b>试调税率</b>${values.join("")}</div>`;
  }
  function banner(game, u) {
    const { q } = u.chart;
    const tags = [];
    if (q.opens) tags.push("未开市 · 仅推演");
    if (game.s.paused) tags.push("按结束休整后计");
    if (u.trial >= 0) tags.push("实况 → 试算，不改 P");
    if (!tags.length) tags.push(`再胜 ${S.pace - game.s.civic.tick} 场过夜`);
    return tags.join("　");
  }
  function desk(game, u, api) {
    const { q, next } = u.chart,
      day = next.history[u.index];
    const note = u.notice || banner(game, u);
    const sum = q.diff.changed
      ? `草案 ${u.draft.count} 步　${q.afford ? costText(q.cost) : "尚缺 " + costText(q.short)}`
      : "选地试建、换位或铺路";
    return `<article class="ward-desk">
    ${toolbar(game, u)}
    <div class="ward-body">
     <div class="ward-left">${map(game, u, day, api)}${timeline(u, day)}</div>
     <div class="ward-right">${totals(u)}${focus(game, u, day)}${stock(u, day, api)}${taxes(u)}</div>
    </div>
    <div class="ward-foot"><span role="status" class="${u.notice ? "down" : ""}">${note}</span>
     ${api.btn("wardCouncil", "请街坊画图", "ward-entry", u.moving || u.draft.count >= FrostWardplan.maximum)}
     <span class="${q.afford ? "" : "down"}">${sum}</span>
     ${api.btn("wardReview", "核对草案", "primary", !q.diff.changed)}
    </div></article>`;
  }
  function review(game, u, api) {
    const { q, old, next } = u.chart;
    const { built, moved, staff, paved, tax } = q.diff;
    const rows = [
      ...built.map((b) => ["新建", plans[b.type].name, spot[b.site].name + " · " +
        FrostCouncil.title(game.s, q.copy.buildings.find((x) => x.site === b.site))]),
      ...moved.map((b) => ["迁移", plans[b.type].name, spot[b.from].name + " → " + spot[b.site].name]),
      ...staff.map((b) => [
        "调班",
        plans[b.type].name + " · " + spot[b.site].name,
        S.priority[b.from] + " → " + S.priority[b.to],
      ]),
      ...paved.map((i) => ["铺路", spot[i].name, "土路 → 石板路"]),
      ...(tax !== null ? [["税率", "全城", S.taxes[game.s.civic.tax] + " → " + S.taxes[tax]]] : []),
    ]
      .map(([label, name, place]) => `<li><b>${label}</b>${name}<i>${place}</i></li>`)
      .join("");
    const changes = old.trade.income
      .map((n, i) => (n !== next.trade.income[i] ? `${resources[i]} ${arrow(n, next.trade.income[i])}` : ""))
      .filter(Boolean);
    const mark = (quantity, legend) => (quantity ? `<b>${legend} ${quantity}</b>` : "");
    const headline = [
      mark(built.length, "新建"),
      mark(moved.length, "迁移"),
      mark(staff.length, "调班"),
      mark(paved.length, "铺路"),
      tax !== null ? "<b>调税</b>" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const additional = q.opens
      ? "同时开市，每五胜结算。首批赠货仅一次，不计入产量。"
      : "迁移不收费，等级、设计和住户随建筑保留。";
    const balance = q.cost
      .map((n, i) =>
        n
          ? `<div>${api.resource(i)} ${resources[i]} <b>−${n}</b><span class="${q.short[i] ? "down" : ""}">现有 ${game.s.stock[i]}${q.short[i] ? " · 缺 " + q.short[i] : ""}</span></div>`
          : "",
      )
      .join("");
    return `<article class="ward-desk ward-review">
   <div class="ward-review-main">
    <section><h3>${headline}</h3>
     <ul data-scroll tabindex="0" aria-label="逐项变动">${rows}</ul>
     <p>${built.length ? "新建 " + built.length + " 栋，之后可按 B 精修。" : "现有建筑保留全部细部设计。"}石板路留在原地。</p></section>
    <section><h3>实施时扣除</h3>
     <div class="ward-lines">${balance || "<b>免费，无需材料</b>"}</div>
     <p class="ward-important">${additional}</p>
     <p>${u.previewed ? "已恢复实际路线。" : ""}按现有小队路线推演 ${u.horizon} 日${game.s.paused ? "，从结束休整算起" : ""}。</p>
     ${totals(u)}
     <p>每胜商路　${changes.join("　") || "不变"}</p>
    </section>
   </div>
   <div class="ward-foot">${api.btn("wardCancel", "‹ 返回修改")}
     <span class="ward-important">仅草案可撤销，实施后自动保存。</span>
     ${api.btn(q.opens ? "wardSign" : "wardApprove", q.opens ? "签署开市并实施" : "确认实施", "primary", !q.afford)}</div>
   </article>`;
  }
  function seasonal(game, u, api) {
    const chart = FrostWardplan.compare(game, u.draft, u.board ? FrostCouncil.year : u.horizon, u.trial);
    if (!chart) {
      desks.delete(game);
      return panel(game, -1, -1, api);
    }
    u.chart = chart;
    if (u.board) {
      u.board.paper = FrostCouncil.offer(game, u.draft, u.site, u.trial);
      return api.title("街坊画图", FrostCouncilUI.panel(game, u.board, api), true);
    }
    if (u.seek) {
      if (!jump(u, chart) && u.site < 0)
        u.site = chart.next.history[0].homes[0]?.site ?? game.s.buildings[0].site;
      u.seek = false;
    }
    return api.title(
      u.review ? "复核营造草案" : "四季推演",
      u.review ? review(game, u, api) : desk(game, u, api),
      true,
    );
  }
  return { panel, spot, ordered, compass, at, act, key, start, active: (game) => desks.has(game) };
})();
