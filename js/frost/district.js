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
        ? (target ? "预览互换后的街区" : "预览搬迁后的街区") + "，确认后生效。"
        : spot[from].name + "　·　可选空地或其他建筑";
    const change = next
      ? btn("moveParcel", target ? "确认互换" : "确认搬迁", "primary")
      : source
        ? btn("lot:" + from, "管理建筑")
        : btn("city", "城镇总览");
    const buttons = change + (source ? btn("clearParcel", "重新选择") : btn("build", "查看地块"));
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
        <small>相邻建筑沿街连通，隔着中央大道或斜对角无法通商。每座左列建筑只取最高等级的邻居，产量按两者较低等级计算。小队每胜一场自动收取。</small>
      </section></div>`,
      true,
    );
  }
  return { panel, spot, ordered, compass, at };
})();
