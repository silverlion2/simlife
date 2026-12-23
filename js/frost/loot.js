"use strict";
// All selections refer to indices in the original bag. Filtering never sorts
// or mutates the save, so the preview, lock and confirm target the same item.
const FrostLoot = (() => {
  const first = (s, filter) => s.bag.findIndex((g) => filter < 0 || g.slot === filter);
  function changes(game, preview) {
    return delta(game, game.assess(preview), game.s);
  }
  function delta(game, stat, plan) {
    const list = FrostArsenal.compare(
      game.attributes,
      stat,
      FrostFencing.preview(game.s),
      FrostFencing.preview(plan),
    );
    if (!list.length) return '<div class="trial-stats">实战属性相同</div>';
    const rows = (entries) =>
      entries.map((e) => `<b class="${e.positive ? "up" : "down"}">${e.text}</b>`).join("");
    return (
      `<div class="trial-stats">${rows(list.slice(0, 4))}</div>` +
      (list.length > 4
        ? `<details class="inside tradeoffs"><summary>另有 ${list.length - 4} 项变化</summary><div class="trial-stats">${rows(list.slice(4))}</div></details>`
        : "")
    );
  }
  function quote(game, index, { btn, gear, title, row, resource }) {
    const { targets, income } = game.salvageQuote(index);
    const batch = index === -1;
    const list = targets.map((g) => row(gear(g), "")).join("");
    const stones = targets.flatMap((x) => x.imprint?.stones || []).map((i) => FrostArsenal.stones[i][0]);
    const returned = targets
      .filter((item) => item.soul)
      .map((p) => {
        const i = FrostHeritage.bySlot[p.slot].school,
          held = game.s.heritage.ore[i];
        return FrostHeritage.ores[i][0] + " +" + Math.min(FrostHeritage.value(p), 999999999 - held);
      });
    const total = [1, 4].map((i) => resource(i) + Frost.resources[i] + " +" + income[i]).join("　");
    title(
      batch ? "批量分解" : "分解装备",
      `<div class="center scrap-total"><h3>${targets.length} 件装备　·　回收所得</h3>
      <p>${total}</p>
      ${returned.length ? "<p>返还魂材　" + returned.join("　") + "</p>" : ""}
      ${stones.length ? "<p>返还符石　" + stones.join(" · ") + "</p>" : ""}
      <small>${batch ? "检查整个背包，保留稀有、传说、已锁定、配装引用、强化或加工过的装备。" : "分解后无法找回装备，强化材料不会全部返还。"}</small></div>
      <div class="scrap-list" tabindex="0" role="region" aria-label="待分解装备">${list}</div>
      <div class="pair">${btn("backLoot", "取消")}${btn("confirmScrap", "确认分解 " + targets.length + " 件", "primary", !targets.length)}</div>`,
    );
  }
  function prize(game, { row, gear }) {
    const best = game.trophies
      .filter(
        (item) =>
          game.s.bag.includes(item) || game.s.equip.includes(item) || game.s.kits.chest.includes(item),
      )
      .sort((a, b) => b.tier - a.tier || Frost.power(b) - Frost.power(a))[0];
    const found = best ? `<div class="best-drop">${row(gear(best), "<small>本场精选</small>")}</div>` : "";
    const scrap = game.recycled ? "<small>背包已满，本场自动分解 " + game.recycled + " 件装备</small>" : "";
    return found + scrap;
  }
  return { changes, delta, quote, first, prize };
})();
