"use strict";
// All selections refer to indices in the original bag. Filtering never sorts
// or mutates the save, so the preview, lock and confirm target the same item.
const FrostLoot = (() => {
  const lock = `<svg viewBox="0 0 22 24" width="15" height="16" aria-label="已锁定" class="item-lock">
    <path d="M5 10V7a6 6 0 0 1 12 0v3" stroke="currentColor" stroke-width="2" fill="none"/>
    <rect x="2" y="9" width="18" height="14" rx="3" fill="currentColor"/>
    <path d="M11 13v6" stroke="#2b2723" stroke-width="2"/></svg>`;
  const first = (s, filter) => s.bag.findIndex((g) => filter < 0 || g.slot === filter);
  function changes(game, preview) {
    const base = game.attributes,
      trial = game.assess(preview);
    const metrics = [
      ["attack", "攻击", 1, 0],
      ["hp", "生命", 1, 0],
      ["crit", "暴击", 100, 1],
      ["speed", "移速", 1, 2],
    ];
    const diffs = metrics
      .map(([key, label, k, digits]) => {
        const diff = Number(((trial[key] - base[key]) * k).toFixed(digits));
        return diff
          ? `<b class="${diff < 0 ? "down" : "up"}">${label} ${diff > 0 ? "+" : ""}${diff}${key === "crit" ? "%" : ""}</b>`
          : "";
      })
      .join("");
    const g = preview.find((item, i) => item !== game.s.equip[i]);
    let relic = "";
    if (g && (g.tier === 3) !== (game.s.equip[g.slot].tier === 3)) {
      relic = g.tier === 3 ? '<b class="up">获得传说特效</b>' : '<b class="down">失去传说特效</b>';
    }
    return '<div class="trial-stats">' + (diffs || "面板属性相同") + relic + "</div>";
  }
  function grid(game, tab, selected, filter, { gear, btn }) {
    const items = tab ? game.s.bag : game.s.equip;
    const tiles = items
      .map((item, i) => {
        if (tab && filter >= 0 && item.slot !== filter) return "";
        return btn(
          "select:" + i,
          gear(item) + (item.locked ? lock : ""),
          "tile" + (selected === i ? " active" : ""),
        );
      })
      .join("");
    if (!tab) return `<div class="grid">${tiles}</div>`;
    const num = game.salvageQuote(-1).targets.length;
    const filters = ["全部", ...Frost.slots]
      .map((label, i) => btn("category:" + (i - 1), label, i - 1 === filter ? "active" : ""))
      .join("");
    return `<div class="loot-controls">${filters}${btn("scrap:-1", "批量分解", "", !num)}</div>
    ${tiles ? '<div class="grid loot-grid">' + tiles + "</div>" : '<p class="center">' + (items.length ? "没有这个部位的装备。" : "尚无战利品，秘境中会掉落随机装备。") + "</p>"}
    <small>批量分解只处理未锁定、未强化的精制和魔法装备。背包满时，系统优先替换未锁定、未强化且品质较低的旧装备，再考虑属性相同但数值较低的同类装备。没有合适的旧装备时会分解新掉落。</small>`;
  }
  function quote(game, index, { btn, gear, title, row, resource }) {
    const { targets, income } = game.salvageQuote(index);
    const batch = index === -1;
    const list = targets.map((g) => row(gear(g), "")).join("");
    const total = [1, 4].map((i) => resource(i) + Frost.resources[i] + " +" + income[i]).join("　");
    title(
      batch ? "批量分解" : "分解装备",
      `<div class="center scrap-total"><h3>${targets.length} 件装备　·　回收所得</h3>
      <p>${total}</p>
      <small>${batch ? "检查整个背包，保留稀有、传说、已锁定或已强化的装备。" : "分解后无法找回装备，强化材料不会全部返还。"}</small></div>
      <div class="scrap-list" tabindex="0" role="region" aria-label="待分解装备">${list}</div>
      <div class="pair">${btn("backLoot", "取消")}${btn("confirmScrap", "确认分解 " + targets.length + " 件", "primary", !targets.length)}</div>`,
    );
  }
  function prize(game, { row, gear }) {
    const best = game.trophies
      .filter((item) => game.s.bag.includes(item) || game.s.equip.includes(item))
      .sort((a, b) => b.tier - a.tier || Frost.power(b) - Frost.power(a))[0];
    const found = best ? `<div class="best-drop">${row(gear(best), "<small>本场精选</small>")}</div>` : "";
    const scrap = game.recycled ? "<small>背包已满，本场自动分解 " + game.recycled + " 件装备</small>" : "";
    return found + scrap;
  }
  return { grid, changes, quote, first, prize };
})();
