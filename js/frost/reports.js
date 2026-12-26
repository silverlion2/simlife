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
  function town(record) {
    const details = record.delivered
      .map((amount, i) => (amount ? FrostCivic.goods[i] + " +" + quantity(amount) : ""))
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
    const loot = items.length ? `<small class="supply-extra">远征　${items.join("　")}</small>` : "";
    if (record.cityDays) details.push(record.cityDays + " 天 · 金库 +" + quantity(record.revenue));
    return loot + (details.length ? `<small class="supply-extra">城镇　${details.join("　")}</small>` : "");
  }
  function forecast(game, resource) {
    const active = Frost.route(game.s);
    return `<div class="supply-grid">${Frost.jobs
      .map((j, i) => {
        const record = game.forecast(i);
        return `<section class="supply-forecast ${i === active ? "current" : ""}">
        <div class="supply-art"><canvas data-route-art="${i}" width="840" height="336" aria-hidden="true"></canvas>
        <h3>${j.name} ${i === active ? "<small>当前路线</small>" : ""}</h3></div>
        <div class="supply-amounts">${columns
          .filter((c) => c !== 5 || i === 3)
          .map((c) => `<div>${mark(c, resource)} <b>${quantity(count(record, c))}</b></div>`)
          .join("")}</div>
        <small>${quantity(Frost.runCount(record))} 战　·　首领 ${quantity(record.leaders)} 次${record.capped ? "　·　仓库受限" : ""}</small>
      ${town(record)}</section>`;
      })
      .join("")}</div>
    <small class="supply-note">按当前小队、建筑和仓库余量，估算从现在起连续远征一小时的入库量。已含商路和每五战首领奖励。${game.s.paused ? "小队正在休整，按恢复后计算。" : ""}${game.s.company.itinerary ? "单条路线预估，不模拟路书。" : "预览不会换线。"}</small>`;
  }
  function receipt(record, tab, resource) {
    const n = record ? Frost.runCount(record) : 0;
    if (!n)
      return `<div class="supply-empty">
      <h3>${["等待小队首胜", "暂无离线收获", "等待小队支援"][tab]}</h3>
      <p>${["小队获胜后，本次载入以来的在线入库量会显示在这里。", "下次回到游戏时可查看最近一笔离线入库。结算上限为 8 小时，休整时没有收益。", "进入 3D 秘境后，横版小队在本场带回的资源和刷新的护盾将记在这里。"][tab]}</p>
    </div>`;
    const index = record.runs.indexOf(Math.max(...record.runs));
    const route = (i) => Frost.jobs[i].name + " " + quantity(record.runs[i]) + " 战";
    const routes = record.legs
      ? record.legs.map((p) => route(p.runs.findIndex((n) => n > 0))).join(" → ")
      : record.runs.map((v, i) => (v ? route(i) : "")).filter(Boolean).join("　");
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
      <tbody>${columns.map((i) => `<tr><th scope="row">${mark(i, resource)}</th><td>${quantity(count(record, i))}</td><td>${record.trade[i] ? "＋" + quantity(record.trade[i]) : "—"}</td></tr>`).join("")}</tbody></table>
      ${town(record)}<small class="supply-note">${note}${record.capped ? " 仓库已满的部分未计入。" : ""}商路收入已经包含在入库量中。</small>`;
  }
  function refresh(game, tab, resource, feedback = 1) {
    const root = document.getElementById("supplyReport");
    if (!root) return;
    if (tab === 4) return FrostReprise.mount(game, root, feedback, resource);
    root.innerHTML =
      tab === 3
        ? forecast(game, resource)
        : receipt([game.online, game.s.offline, game.support][tab], tab, resource);
    for (const el of root.querySelectorAll("[data-route-art]"))
      Expedition.postcard(el, Number(el.dataset.routeArt));
  }
  function panel(game, tab, { title, btn, resource, feedback }) {
    const navigation = tabs
      .map((label, i) => (i === 2 && game.town ? "" : btn("logTab:" + i, label, tab === i ? "active" : "")))
      .join("");
    title(
      "远征战报",
      `<div class="tabs report-tabs">${navigation}</div><div id="supplyReport"></div>
    ${btn("party", "返回横版远征", "cta")}`,
      tab === 4,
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
    return `<div class="run-supply"><b>横版远征　·　${quantity(n)} 战${record.wards ? "　·　护盾刷新 " + quantity(record.wards) + " 次" : ""}</b><small>${total || "物资仓库已满"}</small>${town(record)}</div>`;
  }
  return { panel, refresh, support };
})();
