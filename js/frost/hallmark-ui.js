"use strict";
// One contextual view in the inventory. The dressing room receives only
// a copy of the actual item; no hypothetical stats enter the live build.
const FrostHallmarkUI = (() => {
  const H = FrostHallmark,
    A = FrostArsenal;
  const { zones, slots } = Frost;
  const active = (v) => (v ? "active" : "");
  const tint = (n) => "#" + n.toString(16).padStart(6, "0");
  const facets = [
    '<path d="M31 48 18 35 12 20 13 11 M18 35l-8 -5 -3 -8 M18 33l3 -12 -2 -6 M31 48 25 31 M33 48 46 35 52 20 51 11 M46 35l8 -5 3 -8 M46 33l-3 -12 2 -6 M33 48 39 31"/><path class="cut" d="m32 16 5 11 -5 13 -5 -13Z"/>',
    '<path d="M21 53 10 37 13 21 18 29 21 15 26 20 35 6 35 20 42 16 45 28 51 23 54 37 43 53 32 57 Z"/><path class="cut" d="M32 49 21 36 30 40 28 30 35 22 36 36 43 32 41 41Z"/>',
    '<path d="M32 6V58M10 19l44 26M10 45l44 -26M25 13l7 7 7 -7M25 51l7 -7 7 7M12 28l10 -2 -3 -10M45 48l-3 -10 10 -2M12 36l10 2 -3 10M45 16l-3 10 10 2"/><path class="cut" d="m32 21 9 11 -9 11 -9 -11Z"/>',
    '<path d="M28 39 10 33 5 16 15 23 13 11 26 26 32 49 38 26 51 11 49 23 59 16 54 33 36 39M15 23l13 11m21 -11 -13 11"/><path class="cut" d="m32 11 4 10 -4 11 -4 -11Z"/><circle cx="32" cy="52" r="3"/>',
    '<circle cx="32" cy="32" r="17"/><path d="M32 6v12M32 46v12M6 32h12M46 32h12M13 13l7 7M44 44l7 7M13 51l7 -7M44 20l7 -7M26 21l6 11 10 -3"/><circle class="cut" cx="32" cy="32" r="3"/>',
  ];
  function badge(zone) {
    const mark = H.marks[zone];
    return `<svg viewBox="0 0 64 64" class="hm-crest" aria-hidden="true" style="--hm-stone:${tint(mark.stone)};--hm-metal:${tint(mark.rim)}">
      <path class="ground" d="m32 2 19 7 10 19 -5 21 -24 13 -24 -13 -5 -21 10 -19Z"/>
      <g fill="none" stroke="var(--hm-metal)" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6">${facets[zone]}</g></svg>`;
  }
  function itemLine(piece) {
    const m = piece.imprint;
    if (!m?.hallmark || !m.huntWin) return "";
    const zone = m.hallmark - 1;
    return `<div class="hm-item" title="${H.marks[zone].detail}。战徽随装备保留。">${badge(zone)}<span>${zones[zone].boss} · 第 ${m.huntWin} 次通关</span></div>`;
  }
  function draft(g, slot = 0) {
    const order = g.s.arsenal.hunt;
    const zone =
      order?.zone ??
      H.marks
        .map((_, i) => i)
        .reverse()
        .find((i) => g.clears(i) > 0 && g.accessible(i)) ??
      0;
    const mod = H.options(slot)[0].id;
    return { zone, slot, mod, ...order, rank: 1, inspect: true, ask: null };
  }
  function launch(g, btn) {
    if (!g.town) return "";
    const order = g.s.arsenal.hunt;
    return btn("markHunt", order ? "追猎 " + order.wins + "/2" : "追猎令", "hm-launch");
  }
  function boss(g, zone) {
    if (g.zone === zone) {
      if (g.raid) return FrostRaid.names[2];
      if (g.abbey) return FrostAbbey.boss;
      if (g.prism) return FrostPrism.boss;
      if (g.boarding) return FrostBoarding.names[0];
      if (g.caravan) return FrostRoadborn.names[zone];
      if (g.trail) return FrostTrail.regions[zone].keeper;
      if (g.delve) return FrostHollows.names[zone + 3];
      if (g.vigil) return FrostNightfall.nights[g.vigil.chapter].boss;
    }
    return zones[zone].boss;
  }
  function gains(g, stats, mode) {
    const p = H.forecast(g, stats);
    const metric = (key, label, id) => {
      const from = p.before[key],
        to = p.after[key];
      const style = to === from ? "" : to > from ? "up" : "down";
      const title = mode === id ? "恢复原序" : "按" + label + "从高到低排列";
      return `<button class="${active(mode === id)}" data-act="sortFit:${id}" aria-pressed="${mode === id}" title="${title}"><small>${label} ${mode === id ? "↓" : "⇅"}</small><span>${from} → <b class="${style}">${to}</b></span></button>`;
    };
    return `<div class="hm-metrics">
      <small title="按满血、护甲完好的首领估算普攻秒伤，不含阶段减伤。有效生命是满血时可承受的该类伤害总量，不含格挡、回复与临时护盾。">${boss(g, p.zone)} · ${p.rank} 阶试算</small>
      ${metric("dps", "对首领秒伤", 4)}${metric("life", A.schools[p.school] + "有效生命", 5)}
    </div>`;
  }
  function receipt(g) {
    const run = g.hunt;
    if (!run?.settled || g.result !== "victory") return "";
    const { zone, slot, mod } = run.order;
    const taken = g.trophies.includes(run.gear);
    const held = g.s.kits.chest.includes(run.gear);
    const title =
      run.step === 1
        ? "追猎 1 / 2 · 再胜一次"
        : taken
          ? "追猎完成 · " + (held ? "已存私库" : "已收入背包")
          : "背包和私库均满 · 追猎令已保留";
    const line =
      run.step === 2 && taken
        ? slots[slot] + " · " + A.describe(run.gear.imprint.mods.find((m) => m.id === mod)) + "　已锁定"
        : slots[slot] + " · " + A.table[mod].label;
    return `<div class="hm-receipt">${badge(zone)}<div><b>${title}</b><small>${line}</small></div></div>`;
  }
  const spread = (lo, hi) => (lo === hi ? lo : lo + "–" + hi);
  function affix(mod) {
    const low = A.quality(mod, 0),
      high = A.quality(mod, 100),
      value = A.quality(mod);
    const capped = value === high;
    const fill = capped ? 100 : Math.round((100 * (value - low)) / (high - low));
    const band = low === high ? low : low + "–" + high;
    const hint =
      A.table[mod.id].name +
      " · 词缀 T" +
      mod.rank +
      " · " +
      (capped ? "已达本阶上限" : "原始掷值 " + mod.roll + "/100，本阶仍可提升");
    return `<li title="${hint}"><span>${A.describe(mod)}</span><small class="hm-roll ${capped ? "max" : ""}" style="--hm-roll:${fill}%">${band}　T${mod.rank}</small></li>`;
  }
  function cost(g, zone) {
    const n = H.fee(zone),
      have = g.s.stock[2];
    return have >= n ? "消耗 " + n + " 符文 · 现有 " + have : "缺 " + (n - have) + " 符文 · 横版远征可得";
  }
  // Expedition delivery can enable a purchase without rebuilding the
  // live Three.js subject or upsetting keyboard focus.
  function supply(g, u) {
    const button = document.querySelector('.hm-sign [data-act="markSign"]');
    if (!button) return;
    const label = button.previousElementSibling;
    label.textContent = cost(g, u.zone);
    button.disabled = g.s.stock[2] < H.fee(u.zone) || !g.accessible(u.zone, u.rank);
  }
  function redraw(g, u, btn) {
    const panelNode = document.querySelector(".hm-hall");
    if (!panelNode || !u) return false;
    const old = panelNode.querySelector(".hm-mods").scrollTop;
    const action = document.activeElement?.dataset.act;
    panelNode.outerHTML = panel(g, u, btn);
    const ready = document.querySelector(".hm-hall");
    ready.querySelector(".hm-mods").scrollTop = old;
    const next =
      Array.from(ready.querySelectorAll("button")).find((b) => b.dataset.act === action && !b.disabled) ||
      ready.querySelector(u.ask ? '[data-act="markCancel"]' : ".hm-sign button.primary");
    next?.focus({ preventScroll: true });
    return true;
  }

  function panel(g, u, btn) {
    const { zone, slot, mod, rank } = u;
    const current = g.s.arsenal.hunt;
    const signed = H.same(current, u);
    const mark = H.marks[zone];
    const target = zones[zone];
    const max = 1 + g.clears(zone);
    const locked = max === 1;
    const ready = g.accessible(zone, rank);
    const room = H.room(g, zone);
    const enough = room && g.s.stock[2] >= H.fee(zone);
    const soul = FrostHeritage.bySlot[slot];
    const family = A.sets[Math.min(4, zone + 1)];
    const range = H.range(zone, rank, mod);
    const picked = A.table[mod];
    const rankLine = "T" + spread(range.low, range.high);
    const place = H.marks
      .map(
        (_, i) =>
          `<button data-act="markZone:${i}" class="${active(i === zone)}" aria-pressed="${i === zone}" title="${zones[i].boss} · ${g.clears(i) ? "已首通" : "需先通关"}">${badge(i)}<span>${zones[i].name}</span></button>`,
      )
      .join("");
    const parts = slots
      .map(
        (name, i) =>
          `<button data-act="markSlot:${i}" aria-pressed="${slot === i}" class="${active(slot === i)}">${name}</button>`,
      )
      .join("");
    const options = H.options(slot);
    const mods = options
      .map((q) => {
        const { min, max } = H.range(zone, rank, q.id);
        return `<button data-act="markMod:${q.id}" class="${active(q.id === mod)}" aria-pressed="${q.id === mod}" title="${q.name} · ${q.label} +${spread(min, max)}${q.unit}"><span>${q.label}</span><b>+${spread(min, max)}${q.unit}</b></button>`;
      })
      .join("");
    const banner = current
      ? `<button class="hm-current" data-act="markRecall" title="返回已签追猎令">${badge(current.zone)} <span>${zones[current.zone].boss} · ${slots[current.slot]} · ${A.table[current.mod].label}</span><b>${current.wins} / 2</b></button>`
      : "<small>签令后再胜两场，第二场首领奖励锁定部位和一条词缀。</small>";
    const packed = g.s.bag.length === FrostKits.carry && g.s.kits.chest.length === FrostKits.capacity;
    const offer = signed
      ? packed
        ? "背包与私库均满，建议先腾出一格"
        : current.wins
          ? "再胜一次，战利品将自动锁定"
          : "已签令 · 任意阶常规秘境均可"
      : locked
        ? "首次通关后可签此令"
        : room
          ? cost(g, zone)
          : "该区通关数已达签令上限";
    const action =
      signed || locked
        ? btn("markGo", !ready ? "尚未解锁" : locked ? "前往首通" : "挑战首领", "primary", !ready)
        : btn("markSign", current ? "更换追猎令" : "签下追猎令", "primary", !enough || !ready);
    const footer = u.ask
      ? `<div class="hm-sign hm-confirm">${btn("markReplace", "确认换令", "primary", !enough || !ready)}<span>失去原追猎进度，另付 ${H.fee(zone)} 符文。</span>${btn("markCancel", "取消")}</div>`
      : `<div class="hm-sign">${btn("markBack", "返回背包")}<span>${offer}</span>${action}</div>`;
    return `<section class="hm-hall" style="--hm-accent:${tint(mark.stone)};--hm-gold:${tint(mark.rim)}">
      <div class="hm-title"><h3>追猎令</h3>${banner}</div>
      <div class="hm-lands" role="group" aria-label="追猎首领">${place}</div>
      <div class="hm-lead"><div>${badge(zone)}<div><h3>${mark.name}<i>·</i>${slots[slot]}</h3><small>${target.boss}　·　${mark.detail}</small></div></div>
      ${btn("markFocus", u.inspect ? "查看全身" : "战徽特写")}</div>
      <div class="hm-columns">
        <section>
          <div class="hm-meta"><strong>部位</strong><small>造型预览 · 形制随机</small></div>
          <div class="hm-slots" role="group" aria-label="锁定部位">${parts}</div>
          <div class="hm-rank"><button data-act="markRank:-1" aria-label="降低难度" ${rank === 1 ? "disabled" : ""}>−</button><b>第 ${rank} 阶</b><button data-act="markRank:1" aria-label="提高难度" ${rank === max ? "disabled" : ""}>＋</button></div>
          <div class="hm-origin">
            <small>有机会获得 <b style="color:${family.color}">${family.name}</b></small>
            <small>${soul.school === Math.min(3, zone) ? "附带魂印 <b>" + soul.name + "</b>" : "该部位在此处不附带魂印"}</small>
          </div>
        </section>
        <section>
          <div class="hm-meta"><strong>词缀 · ${picked.name}</strong><small title="提高难度可提升词缀阶级">${rankLine} · ${options.length} 选 1 ↕</small></div>
          <div class="hm-mods" role="group" aria-label="锁定词缀">${mods}</div>
        </section>
      </div>
      <small class="hm-note">品质、孔数与数值照常随机。仅常规秘境胜利计入进度。</small>
      ${footer}
    </section>`;
  }
  function act(g, wardrobe, cmd, n, { say, chime, changeScene }) {
    const u = wardrobe.hunt;
    if (!g.town || !u) return;
    const order = g.s.arsenal.hunt;
    if (cmd !== "markReplace") u.ask = null;
    switch (cmd) {
      case "markGo":
        if (!H.same(order, u) && g.clears(u.zone)) return;
        if (!g.enter(u.zone, u.rank)) return;
        changeScene();
        return;
      case "markBack":
        wardrobe.hunt = null;
        return "reset";
      case "markFocus":
        u.inspect = !u.inspect;
        return "geometry";
      case "markRecall":
        wardrobe.hunt = draft(g, u.slot);
        return "reset";
      case "outfit":
      case "markSlot":
        if (!Number.isInteger(n) || !slots[n]) return;
        u.slot = n;
        if (!A.table[u.mod].allowed.includes(n)) u.mod = H.options(n)[0].id;
        return "reset";
      case "markZone":
        if (!Number.isInteger(n) || !H.marks[n]) return;
        u.zone = n;
        u.rank = 1;
        return "reset";
      case "markMod":
        if (!Number.isInteger(n) || !A.table[n]?.allowed.includes(u.slot)) return;
        u.mod = n;
        return "refresh";
      case "markRank":
        if (Math.abs(n) !== 1 || !g.accessible(u.zone, u.rank + n)) return;
        u.rank += n;
        return "refresh";
      case "markCancel":
        return "refresh";
      case "markSign":
      case "markReplace":
        if (cmd === "markSign" && order) {
          u.ask = order;
          return "refresh";
        }
        if (cmd === "markReplace" && (!order || order !== u.ask)) return;
        if (!H.sign(g, u, u.ask ?? undefined)) {
          say("请先通关所选秘境并备足符文");
          return "refresh";
        }
        u.ask = null;
        chime();
        say("追猎令已签 · " + zones[u.zone].boss + " · " + slots[u.slot]);
        return "save";
    }
  }
  return { badge, itemLine, affix, launch, boss, gains, draft, receipt, panel, supply, redraw, act };
})();
