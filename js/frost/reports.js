"use strict";
// The party, offline receipt and encounter share a treasury. All numbers on
// this screen have already been settled, except the explicitly marked forecast.
const FrostReports = (() => {
  const tabs = ["本次在线", "最近离线", "本场支援", "一小时预估", "战斗回放"];
  const names = [...Frost.resources, "潮晶"];
  const columns = [0, 1, 2, 4, 5];
  const quantity = (n) => n.toLocaleString("zh-CN");
  const count = (record, i) => (i === 5 ? record.glass : record.cargo[i]);
  const gem =
    '<svg class="resource" aria-hidden="true" viewBox="0 0 24 27"><path d="M12 1 22 9 16 24 8 26 2 13Z" fill="#117589" stroke="#a9fcff"/><path d="M12 1 14 12 8 26 4 13Z" fill="#6ff3eb"/><path d="M14 12 22 9 8 26Z" fill="#2884ad"/><path d="M4 13 12 1 11 10Z" fill="#e1fff0"/></svg>';
  function mark(i, resource) {
    return (i === 5 ? gem : resource(i)) + names[i];
  }
  function duration(seconds) {
    const h = Math.floor(seconds / 3600),
      m = Math.floor(seconds / 60) % 60,
      r = seconds % 60;
    if (!seconds) return "不足 1 秒";
    return [h ? h + " 小时" : "", m ? m + " 分" : "", !h && r ? r + " 秒" : ""].filter(Boolean).join(" ");
  }
  const stamps = (things) => things.map((v) => `<span>${v}</span>`).join("　");
  // The next delivery is limited per good. A full clay bin does not
  // prevent the same party from collecting iron, spoils or pennants.
  function liveGoods(s, el) {
    if (!el || !s.civic.open) return;
    const i = FrostCivic.routeGoods[Frost.route(s)],
      name = FrostCivic.goods[i],
      stock = s.civic.goods[i],
      capacity = FrostCivic.room(s),
      full = stock >= capacity;
    el.textContent = name + (full ? " 仓满" : " +1");
    el.classList.toggle("warning", full);
    el.title = `${name} ${stock}/${capacity}。每战送来 1 份，满仓时其余物资照常结算。` +
      (full ? "可消耗库存，或建造、升级港口商栈来扩容。" : "");
  }
  // The market can open only in town, so forecasts and a single fight
  // have a known delivery rate. Never infer it for mixed online history.
  function town(record, orders = null, market = false) {
    const details = record.delivered
      .map((amount, i) => {
        const route = FrostCivic.routeGoods.indexOf(i);
        const limited = market && route >= 0 && amount < record.runs[route];
        if (!amount && !limited) return "";
        return FrostCivic.goods[i] + " +" + quantity(amount) + (limited ? "（仓位受限）" : "");
      })
      .filter(Boolean);
    const items = record.spoils
      .map((amount, i) => (amount ? FrostCompany.names[i] + " +" + quantity(amount) : ""))
      .filter(Boolean);
    if (record.explored) {
      items.push(
        "寻宝 " +
          quantity(record.explored) +
          " 室 · 宝库 " +
          quantity(record.plundered) +
          " · 撤退 " +
          quantity(record.retreated),
      );
      for (const [i, n] of record.shards.entries())
        if (n) items.push(FrostRelics.sites[i].gem + " +" + quantity(n));
    }
    if (record.hunts) {
      items.push(`悬赏 ${quantity(record.catches)} / ${quantity(record.hunts)}`);
      for (const [i, n] of record.marks.entries())
        if (n) items.push(FrostQuarry.beasts[i].mark + " +" + quantity(n));
    }
    if (orders?.issued) {
      items.push("随队令 " + quantity(orders.won) + "/" + quantity(orders.issued));
      items.push("帆布 +" + quantity(orders.cloth) + (orders.cloth < orders.won + orders.bonus ? "（满仓）" : ""));
    }
    const loot = items.length ? `<small class="supply-extra">远征　${stamps(items)}</small>` : "";
    if (record.cityDays) details.push(record.cityDays + " 天 · 金库 +" + quantity(record.revenue));
    return loot + (details.length ? `<small class="supply-extra">城镇　${stamps(details)}</small>` : "");
  }
  function forecast(game, resource) {
    const active = Frost.route(game.s);
    // Compare real deposits after warehouse limits. A four-way tie,
    // including a full storehouse, has no leading route.
    const offers = Frost.jobs.map((_, i) => game.forecast(i));
    const best = columns.map((c) => {
      const values = offers.map((row) => count(row, c));
      const peak = Math.max(...values);
      return values.every((v) => v === peak) ? 0 : peak;
    });
    const tips = "按当前编队、建筑和仓库余量估算，含商路及每五战的首领奖励。";
    const orders =
      (game.s.paused ? "休整中，按恢复后计算。" : "") +
      (game.s.company.itinerary ? "仅比较单线，不模拟路书。" : "预览不会换线。");
    return `<div class="supply-grid">${Frost.jobs
      .map((j, i) => {
        const record = offers[i];
        const n = Frost.runCount(record);
        const loads = FrostPennants.tally(game.s, i, n, record);
        const bin = FrostCivic.routeGoods[i];
        const limited = game.s.civic.open && record.delivered[bin] < n;
        const full = record.capped && !limited ? " · 仓库受限" : "";
        const cloth = loads.issued
          ? `<span class="pn-quote">帆布 +${quantity(loads.cloth)}${loads.cloth < loads.won + loads.bonus ? "（满仓）" : ""}</span>`
          : "";
        return `<section class="supply-forecast ${i === active ? "current" : ""}">
        <div class="supply-art"><canvas data-route-art="${i}" width="840" height="336" aria-hidden="true"></canvas>
        <h3>${j.name} ${i === active ? "<small>当前路线</small>" : ""}</h3></div>
        <div class="supply-amounts">${columns
          .map((c, k) => {
            const n = count(record, c);
            const high = n && n === best[k];
            const unit = c === 5 && i !== 3 ? "—" : quantity(n);
            return `<div${high ? ' class="supply-best" title="本项预计入库最多"' : ""}>${mark(c, resource)} <b>${high ? "◆ " : ""}${unit}</b></div>`;
          })
          .join("")}</div>
        <small class="supply-laps">${quantity(n)} 战 · 首领 ${quantity(record.leaders)} 次${full}${cloth}</small>
      ${town(record, null, game.s.civic.open)}</section>`;
      })
      .join("")}</div>
    <small class="supply-note">${best.some(Boolean) ? "◆ 本项入库最多。" : ""}${tips}${orders}</small>`;
  }
  function entries(record, resource) {
    return columns
      .map(
        (i) =>
          `<tr><th scope="row">${mark(i, resource)}</th><td>${quantity(count(record, i))}</td><td>${record.trade[i] ? "＋" + quantity(record.trade[i]) : "—"}</td></tr>`,
      )
      .join("");
  }
  function receipt(record, tab, resource, orders, market) {
    const n = record ? Frost.runCount(record) : 0;
    if (!n)
      return `<div class="supply-empty">
      <h3>${["等待小队首胜", "暂无离线收获", "等待小队支援"][tab]}</h3>
      <p>${["小队获胜后，本次载入以来的在线入库量会显示在这里。", "下次回到游戏时可查看最近一笔离线入库。结算上限为 8 小时，休整时没有收益。", "进入 3D 秘境后，横版小队在本场带回的资源和刷新的护盾将记在这里。"][tab]}</p>
    </div>`;
    const index = record.runs.indexOf(Math.max(...record.runs));
    const routes = record.runs
      .map((v, i) => (v ? caption(i, v) : ""))
      .filter(Boolean)
      .join("　");
    const date = new Date(record.end);
    const when =
      tab === 1
        ? `${date.getMonth() + 1} 月 ${date.getDate()} 日　${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} 结算　·　${duration(record.seconds)}${record.seconds === 28800 ? "（已达上限）" : ""}`
        : "";
    const note =
      tab === 1
        ? when + "。"
        : tab === 2
          ? "只统计本次进入秘境后的小队收入，含切到后台的时段。"
          : "从载入本次进度开始统计，不含离线入库和骑士的 3D 战利品。";
    return `<div class="supply-art"><canvas data-route-art="${index}" width="1500" height="600" aria-hidden="true"></canvas>
      <h3>${quantity(n)} 战　<small>首领 ${quantity(record.leaders)} 次　·　护盾刷新 ${quantity(record.wards)} 次</small></h3>
      <span>${routes}</span>
      </div>
      <table class="supply-table"><thead><tr><th scope="col">物资</th><th scope="col">已入库</th><th scope="col">其中商路</th></tr></thead>
      <tbody>${entries(record, resource)}</tbody></table>
      ${town(record, orders, market)}<small class="supply-note">${note}${record.capped ? " 仓库已满的部分未计入。" : ""}商路收入已经包含在入库量中。</small>`;
  }
  // One read-only view for an ordered mixed receipt. Every figure below
  // comes from the deposited batch, never the present formation or stock.
  function header(voyage) {
    const date = new Date(voyage.end);
    const clock = [date.getHours(), date.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":");
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日 ${clock}　·　${duration(voyage.seconds)}${voyage.seconds === 28800 ? "（已达上限）" : ""}`;
  }
  const segment = (part) => part.runs.findIndex((n) => n > 0);
  const caption = (i, n) => `${Frost.jobs[i].name} ${quantity(n)} 战`;
  function archive(voyage, index, picks, resource, orders) {
    const whole = index < 0,
      part = whole ? voyage : voyage.legs[index];
    const i = whole ? voyage.runs.indexOf(Math.max(...voyage.runs)) : segment(part);
    const clips = picks && (whole ? "逐段回看" : "回看" + picks[index].moment);
    const n = Frost.runCount(part);
    const tabs = voyage.legs
      .map((leg, j) => {
        const r = segment(leg);
        const trophies = leg.spoils[r];
        const highlight = leg.hunts
          ? `悬赏 ${quantity(leg.catches)}/${quantity(leg.hunts)}`
          : leg.explored
            ? `宝库 ${quantity(leg.plundered)}`
            : `首领 ${quantity(leg.leaders)}`;
        return `<button type="button" data-part="${j}" aria-pressed="${index === j}" style="--route:${FrostCompany.colors[r]}">
        <canvas data-route-art="${r}" width="650" height="260" aria-hidden="true"></canvas>
        <b><i>${j + 1}</i>${Frost.jobs[r].name}</b><strong>${quantity(leg.runs[r])} 战</strong>
        <small>${FrostCompany.names[r]} +${quantity(trophies)}</small><small>${highlight}</small>
      </button>`;
      })
      .join("");
    const sequence = whole
      ? voyage.legs.map((leg) => caption(segment(leg), Frost.runCount(leg))).join(" → ")
      : `${Frost.jobs[i].name}　·　第 ${index + 1} 段`;
    const title = whole ? "全部入库" : "本段入库";
    return `<section class="rb-history">
      <header><h3>离线结算　·　${voyage.legs.length} 段</h3><small>${header(voyage)}</small></header>
      <nav aria-label="分段收获"><button type="button" data-part="-1" aria-pressed="${whole}"><b>全部行程</b><strong>${quantity(Frost.runCount(voyage))} 战</strong></button>${tabs}</nav>
      <article>
      <div class="supply-art">
        <canvas data-route-art="${i}" width="1100" height="440" aria-hidden="true"></canvas>
        <div><h3>${quantity(n)} 战　<small>首领 ${quantity(part.leaders)} 次　·　护盾刷新 ${part.wards} 次</small></h3>
        ${clips ? `<button type="button" data-reel>${clips}　›</button>` : ""}</div>
        <span>${sequence}</span>
      </div>
      <table class="supply-table"><thead><tr><th scope="col">物资</th><th scope="col">${title}</th><th scope="col">其中商路</th></tr></thead>
      <tbody>${entries(part, resource)}</tbody></table>
      ${town(part, whole ? orders : null)}
      <small class="supply-note">${part.capped ? "仓满部分未计入。" : ""}商路已含在入库量中。${picks ? "回放不重复结算。" : "旧账单仅可查阅入库记录。"}</small>
      </article>
    </section>`;
  }
  const stacks = new WeakMap();
  function mixed(game, root, resource, feedback) {
    const voyage = game.s.offline;
    const picks = FrostDispatches.crossing(game)?.map((row) => ({
      ...row,
      label: Frost.jobs[row.route].name,
    }));
    const pinned = { game, voyage, showing: false };
    stacks.set(root, pinned);
    function select(part, focus = true) {
      if (game.s.offline !== voyage) {
        root.onclick = null;
        root.onkeydown = null;
        stacks.delete(root);
        return refresh(game, 1, resource, feedback);
      }
      pinned.showing = false;
      root.innerHTML = archive(voyage, part, picks, resource, game.s.pennants.away);
      paintings(root);
      if (focus) root.querySelector(`[data-part="${part}"]`)?.focus({ preventScroll: true });
      root.onkeydown = (e) => {
        const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"];
        const route = e.target.closest("[data-part]");
        if (!route || e.altKey || e.metaKey || e.ctrlKey || !keys.includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const last = voyage.legs.length - 1;
        const delta = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
        const next =
          e.key === "Home"
            ? -1
            : e.key === "End"
              ? last
              : Math.max(-1, Math.min(last, +route.dataset.part + delta));
        if (next !== part) select(next);
      };
      root.onclick = (e) => {
        const target = e.target.closest("button");
        if (!target || target.disabled || game.s.offline !== voyage) return;
        if (target.hasAttribute("data-reel") && picks) {
          pinned.showing = true;
          root.onclick = null;
          root.onkeydown = null;
          FrostReprise.mount(game, root, feedback, resource, {
            picks,
            start: Math.max(part, 0),
            back: select,
          });
          root.querySelector(".re-paint")?.focus({ preventScroll: true });
          return;
        }
        const n = Number(target.dataset.part);
        if (Number.isInteger(n) && n >= -1 && n < voyage.legs.length) select(n);
      };
    }
    select(-1, false);
  }
  function paintings(root) {
    for (const el of root.querySelectorAll("[data-route-art]"))
      Expedition.postcard(el, Number(el.dataset.routeArt));
  }
  function refresh(game, tab, resource, feedback = 1) {
    const root = document.getElementById("supplyReport");
    if (!root) return;
    const last = stacks.get(root);
    if (tab === 1 && last?.game === game && (last.showing || last.voyage === game.s.offline)) return;
    if (last) {
      stacks.delete(root);
      root.onclick = null;
      root.onkeydown = null;
    }
    if (tab === 4) return FrostReprise.mount(game, root, feedback, resource);
    if (tab === 1 && game.s.offline?.legs) return mixed(game, root, resource, feedback);
    root.innerHTML =
      tab === 3
        ? forecast(game, resource)
        : receipt(
            [game.online, game.s.offline, game.support][tab],
            tab,
            resource,
            tab === 0 ? FrostPennants.online(game.s) : tab === 1 ? game.s.pennants.away : game.supportOrders,
            tab === 2 && game.s.civic.open,
          );
    paintings(root);
  }
  function panel(game, tab, { title, btn, resource, feedback }) {
    const navigation = tabs
      .map((label, i) => (i === 2 && game.town ? "" : btn("logTab:" + i, label, tab === i ? "active" : "")))
      .join("");
    title(
      "远征战报",
      `<div class="tabs report-tabs">${navigation}</div><div id="supplyReport"></div>
    ${btn("party", "返回横版远征", "cta")}`,
      tab === 4 || (tab === 1 && !!game.s.offline?.legs),
    );
    refresh(game, tab, resource, feedback);
  }
  function support(game) {
    const record = game.support,
      n = Frost.runCount(record);
    if (!n) return "";
    const total = columns
      .filter((i) => count(record, i))
      .map((i) => names[i] + " +" + quantity(count(record, i)))
      .join("　");
    return `<div class="run-supply"><b>横版远征　·　${quantity(n)} 战${record.wards ? "　·　护盾刷新 " + quantity(record.wards) + " 次" : ""}${record.capped ? "　·　部分仓位受限" : ""}</b><small>${total || "物资仓库已满"}</small>${town(record, game.supportOrders, game.s.civic.open)}</div>`;
  }
  return { panel, refresh, support, liveGoods };
})();
