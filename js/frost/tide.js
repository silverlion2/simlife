"use strict";
// The route, landmark and engraving share a single set of requirements.
// Supply ticks update the quantities in place to preserve the player's camera.
const FrostTide = (() => {
  const tabs = ["灯塔营造", "海龙讨伐", "潮刃铭刻"];
  const names = ["潮汐灯塔", "覆潮海龙", "潮刃骑士"];
  const canvas = (id, w, h) => `<canvas aria-hidden="true" width="${w}" height="${h}" id="${id}"></canvas>`;
  function banner(game) {
    const { tide } = game.s;
    const info = game.accessible(3)
      ? "海堤已开放　·　龙鳞与魂核"
      : !tide.tower
        ? "建造北港灯塔　·　解锁龙鳞"
        : "击败永夜王庭的霜王后开放";
    return `<button class="sea-banner" data-act="tide">
      ${canvas("seaView", 1440, 576)}
      <span><strong>沉潮海堤</strong><small>${info}</small></span>
      <b>${game.accessible(3) ? "讨伐海龙" : "前往灯塔"}　›</b>
    </button>`;
  }
  // Geometric resource icons stay distinct from the four armour slots.
  const crystal = `<svg viewBox="0 0 24 28" aria-hidden="true"><path d="M13 1 22 8 17 24 7 27 2 14 7 4Z" fill="#107885" stroke="#9dfaff"/>
    <path d="m13 1 4 10-7 14-3-13Z" fill="#66f5ee"/><path d="M2 14 7 4 13 1 7 12Z" fill="#e0fff9"/><path d="m7 12 10-1-4-10Z" fill="#a9fffa"/><path d="M22 8 10 25 17 11Z" fill="#287499"/></svg>`;
  const scale = `<svg viewBox="0 0 24 28" aria-hidden="true"><path fill="#5c4c87" stroke="#dbb480" d="M12 1Q27 9 21 19Q18 24 12 27Q6 24 3 19Q-3 9 12 1Z"/>
    <path d="M12 2 19 13 12 24 5 13Z" fill="#be8cdc"/><path d="m12 2 7 11-7 11Z" fill="#683390"/>
    <path stroke="#f5d783" d="M2 13 12 22 22 13M6 7 12 16 18 7" fill="none"/></svg>`;
  function counters() {
    return `<div class="tide-wallet">
      <span>${crystal} 潮晶 <b id="glass"></b></span><span>${scale} 龙鳞 <b id="scales"></b></span>
    </div>`;
  }
  function price(plan) {
    if (!plan) return "";
    const missing = (label, q, id) => (q ? `<span data-for="${id}" data-need="${q}">${label} ${q}</span>` : "");
    return `<div class="tide-cost"><small>所需材料</small>
      ${missing("潮晶", plan.glass, "glass")}${missing("龙鳞", plan.scales, "scales")}
      ${plan.cost.map((n, i) => missing(Frost.resources[i], n, i)).join("")}</div>`;
  }
  function refresh(game) {
    const glass = document.getElementById("glass");
    if (!glass) return;
    const s = game.s;
    glass.textContent = s.tide.glass;
    document.getElementById("scales").textContent = s.tide.scales;
    let short = false;
    for (const entry of document.querySelectorAll(".tide-cost [data-need]")) {
      const id = entry.dataset.for;
      const available = s.tide[id] ?? s.stock[Number(id)];
      const low = Number(entry.dataset.need) > available;
      entry.classList.toggle("warning", low);
      short ||= low;
    }
    const button = document.querySelector(".tide-up");
    if (button) button.disabled = short;
  }
  function panel(game, view, index, rank, { btn, title, detailTools }) {
    const s = game.s,
      t = s.tide;
    const dragon = index === 1;
    const kind = index === 0 ? "tower" : "crest";
    const target = t[kind];
    const plan = Frost.tidePlans[kind][target];
    const preview = { ...t };
    const style = Art.beaconFinishes[t.style];
    const swatches = `<div class="dye-list" role="group" aria-label="灯火与盔甲配色">${Frost.styles
      .map((name, i) => {
        const color = Art.beaconFinishes[i].light.toString(16).padStart(6, "0");
        return `<button data-act="dye:${i}" aria-pressed="${t.style === i}" style="--dye:#${color}"><i></i>${name}</button>`;
      })
      .join("")}</div>`;
    const flag = !!t.sailing && !s.paused;
    const route = flag
      ? btn("party", "月沉海峡　·　远征中　›", "tide-route")
      : btn("sail", "派小队前往月沉海峡", "tide-route");
    let body = "",
      label = names[index];
    if (dragon) {
      const ready = game.accessible(3, rank);
      body = `<h2>沉潮海堤</h2>
        <small>推荐 Lv.${7 + rank}　·　已讨伐 ${t.kills} 次</small>
        <div class="tide-guide">
          <p><b>吐息</b>侧移出红色扇区</p>
          <p><b>俯冲</b>离开落点，避开弹幕</p>
          <p><b>浪墙</b>迎着海浪疾步穿过</p>
        </div>
        <div class="choice difficulty">${btn("rank:-1", "−", "", rank <= 1)}<b>难度 · 第 ${rank} 阶</b>${btn("rank:1", "＋", "", rank > t.kills)}</div>
        <p class="center seaInk">龙鳞 × ${rank}　·　魂核 × ${rank * 4}　·　装备</p>
        ${ready ? btn("enter:3", "出战　·　覆潮海龙", "primary cta") : !t.tower ? btn("tidePage:0", "先建造潮汐灯塔", "cta") : btn("gates", "先通关永夜王庭", "cta")}`;
    } else {
      const tower = index === 0;
      const next = Math.min(3, target + 1);
      const name = tower ? "灯塔" : "潮刃";
      const title = tower ? "北港灯塔" : "潮刃铭文";
      const action = (target ? "升级" : tower ? "点亮" : "铭刻") + name + "　Lv." + next;
      const stat = tower
        ? `在月沉海峡每胜一场，为秘境中的骑士刷新 <b>${12 * next} 点护盾</b>。`
        : `焰刃第三击释放潮汐斩，对周围 ${(4.8 + 0.55 * next).toFixed(2)} 米内的敌人追加 <b>${70 * next}%</b> 焰刃基础伤害。`;
      preview[kind] = next;
      label = (tower ? "灯塔" : "潮刃") + " Lv." + next + (plan ? " · 预览" : "");
      body = `<h2>${title}　<small>${target ? "Lv." + target : "尚未" + (tower ? "建造" : "铭刻")}</small></h2>
        <p>${plan ? "下一级　" : ""}${stat}</p>
        <small>${tower ? "北码头专用地基，不占城内地块。" : "铭文永久生效，更换武器后仍保留。"}</small>
        ${swatches}
        ${price(plan)}
        ${
          !tower && !t.tower
            ? btn("tidePage:0", "先点亮灯塔", "cta")
            : plan
              ? btn("improve:" + kind, action, "primary cta tide-up")
              : '<p class="center seaInk">已达最高等级</p>'
        }
        ${tower && t.tower ? btn("lookout", "前往北港观景　›", "cta") : ""}
        ${plan && plan.cost[3] > s.stock[3] ? btn("gates", "通关任意秘境获取魂核　›", "cta") : ""}
        ${plan && plan.scales > t.scales ? btn("tidePage:1", "讨伐海龙获取龙鳞　›", "cta") : ""}`;
    }
    const model = index === 0 ? "tower" : dragon ? "dragon" : null;
    const w = dragon ? 1232 : 866,
      h = dragon ? 808 : 928;
    title(
      "潮汐灯塔",
      `<div class="display-case tide-case ${dragon ? "dragon-case" : ""}" style="--glint:#${style.light.toString(16).padStart(6, "0")}">
      <section class="showpiece">${detailTools}
        <canvas id="blueprint" width="${w}" height="${h}" tabindex="0" aria-label="${names[index]}，拖动或用方向键旋转"></canvas>
        <div class="rotate"><button data-act="spin:-1" aria-label="左转模型">↶</button><span>${label}</span><button data-act="spin:1" aria-label="右转模型">↷</button></div>
      </section>
      <section class="tide-ledger">
        <div class="tabs">${tabs.map((n, i) => btn("tidePage:" + i, n, index === i ? "active" : "")).join("")}</div>
        ${counters()}
        ${body}
        ${route}
      </section>
    </div>`,
      true,
    );
    refresh(game);
    view.preview(document.getElementById("blueprint"), model, s.equip, preview);
  }
  return { panel, refresh, banner };
})();
