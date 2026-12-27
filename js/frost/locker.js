"use strict";
// Dressing-room controller. Previewing is read-only, including when an
// existing plan draws one of its twelve pieces from the private chest.
const FrostLocker = (() => {
  const A = FrostArsenal,
    D = FrostFencing,
    K = FrostKits;
  const numerals = ["Ⅰ", "Ⅱ", "Ⅲ"];
  const active = (on) => (on ? "active" : "");
  const state = () => ({ plan: 0, whole: true, mode: "", stored: false, query: "", order: 0 });
  const source = (s, u) => (u.stored ? s.kits.chest : s.bag);
  function listed(g, u, filter) {
    const items = source(g.s, u);
    const ids = K.find(items, filter, u.query, u.order, Frost.tiers);
    return u.order >= 4 ? FrostHallmark.ranked(g, items, ids, u.order === 4 ? "dps" : "life") : ids;
  }
  const preview = (g, u) => (u.mode === "write" ? null : K.preview(g, u.plan, u.whole));
  const references = (s, item) =>
    s.kits.plans
      .filter((p, i) => p && K.member(item, i))
      .map((p) => p.name)
      .join("、");
  function description(g, u, v, slot) {
    const s = g.s;
    const piece = (v?.equip || s.equip)[slot];
    const wt = A.profile(piece);
    const mark = v ? v.p.sigil : s.sigil;
    const choice = v || s;
    const stats = (v?.training || s.arsenal.points)
      .map((n, i) => `<span>${A.attributes[i][0]} <b>${n}</b></span>`)
      .join("");
    const skills = choice.talents
      .map((n, i) => {
        const path = D.variant(choice, i);
        const master = choice.discipline.master[i];
        return `<div title="${path ? path[1] : Frost.skills[i].desc}"><span>${Frost.skills[i].name}　${n}${master ? " +" + master : ""}</span><b>${path ? path[0] : "原式"}</b></div>`;
      })
      .join("");
    const part = v ? v.parts[slot].from : 0;
    const name = A.names[slot][wt.skin];
    const { active: id, auto } = v?.bond || s.quarry;
    const partner = !s.quarry.rank.some(Boolean)
      ? "点部位查看装备来源"
      : id === -1
        ? "未带战兽"
        : FrostQuarry.beasts[id].name + " Lv." + s.quarry.rank[id] + (auto ? " · 协攻" : " · 手动");
    const seals = (v?.seals || s.heritage.active)
      .map((i) => {
        if (i < 0) return "";
        const f = FrostHeritage.forms[i],
          rank = FrostHeritage.rank((v?.equip || s.equip)[f.slot]);
        const info = rank ? f.condition + " · " + f.describe(rank) : "所选装备未铸魂，当前休眠";
        return `<span title="${info}" style="--echo:${rank ? FrostSoulbook.tint(f.school) : "#b6afb0"}">${FrostSoulbook.art(i)}${f.name}${rank ? " " + rank : " 眠"}</span>`;
      })
      .join("");
    return `<div class="kit-facts">
      <div class="kit-detail">${FrostArmory.icon(piece, v?.tide || s.tide)}<div><strong class="t${piece.tier}">${Frost.gearName(piece)}</strong><small>${["身上", "背包", "私库"][part]} · ${name} · ${A.dyes[wt.dye][0]}</small></div></div>
      <div class="kit-points">${stats}</div>
      <div class="stats-block">${skills}<div><span>战印</span><b>${mark >= 0 ? Frost.sigils[mark].name : "未装备"}</b></div>
      ${FrostTalismans.outfit(s, v?.talisman) ? `<div><span>遗器</span><b>${FrostTalismans.label(s, v?.talisman)}</b></div>` : ""}
      ${s.tide.crest ? `<div><span>潮刃</span><b>${Frost.styles[(v?.tide || s.tide).style]}</b></div>` : ""}
      </div>
      <small>星痕盘　${(v?.stat || g.attributes).lattice.powered} 件接通　·　${partner}</small>
      ${seals ? `<div class="kit-souls">${seals}</div>` : ""}
    </div>`;
  }
  function mechanism(s, v) {
    if (!s.gadgets.level.some(Boolean)) return "";
    const G = FrostGadgets,
      ui = FrostGadgetsUI;
    const current = G.equipped(s);
    const chosen = v?.carrier === undefined ? current : v.carrier;
    const tag = !v
      ? "一并记录"
      : v.swap
        ? current
          ? "替换" + G.types[current.id].name
          : "挂上机关"
        : !v.p.gadget
          ? "此页未记 · 保留现状"
          : "保留现用";
    if (!chosen)
      return `<div class="kit-belt empty">${v?.swap ? "卸下" + G.types[current.id].name + " · 不带机关" : "未带机关 · " + tag}</div>`;
    const { id, level, style } = chosen,
      type = G.types[id];
    const label = type.name + " · " + type.modes[style];
    const scope =
      v?.swap && current?.id === id ? type.modes[current.style] + " → " + type.modes[style] : tag;
    const stats =
      id === 0
        ? `波及 ${chosen.radius} 米 · 绊锁 ${chosen.lock} 秒`
        : id === 1
          ? `分摊 ${chosen.reduction}% · 持续 ${chosen.life} 秒`
          : `射程 ${chosen.reach} 米 · 每程 ${chosen.targets} 人`;
    return `<button class="kit-belt" data-act="kitTurn" aria-pressed="false" title="${type.tactic} 点击近看背挂，再点还原取景">
      ${ui.icon(id)}<b>${label}</b><em>近看</em>
      <span>${scope} · ${ui.stages[level]} · ${ui.notes[id][style]}</span>
      <span>${stats}</span></button>`;
  }
  function book(g, u, v, btn) {
    const { s } = g,
      id = u.plan,
      p = s.kits.plans[id],
      mode = u.mode;
    const pair = (x, y) => `<div class="pair">${x}${y}</div>`;
    const confirm = (cmd, label) => pair(btn("kitCancel", "取消"), btn(cmd, label, "primary", !g.town));
    if (!p || mode === "write" || mode === "rename") {
      const renaming = mode === "rename";
      const name = p?.name || D.forms[D.weapon(s)].name + " " + (id + 1);
      const submit = renaming ? "kitName" : "kitWrite";
      const action = renaming ? "保存名称" : p ? "确认覆盖" : "记录身上配装";
      return `<h3>${renaming ? "重命名" : p ? "用身上配装替换" : "记录当前配装"}</h3>
       <label class="kit-label" for="kitName">方案名称　·　最多 12 个字</label>
       <input id="kitName" data-submit="${submit}" autocomplete="off" spellcheck="false" maxlength="12" value="${name}" ${g.town ? "" : "disabled"}>
       ${p ? confirm(submit, action) : btn(submit, g.town ? action : "回到霜港后记录", "primary cta", !g.town)}
       ${renaming ? "" : mechanism(s, null)}
       <p>${renaming ? "只变更方案名称，保留装备和战技。" : p ? "将覆盖「" + p.name + "」并解除它对旧装备的保护。物品仍会留在原处。" : "记录 12 个部位、造型、配色、属性点、战技、战印、星痕盘、遗器、魂印与战兽出战方式。先试穿再确认，切换需回城。"}</p>
       <small>方案共用实物，沿用最新的强化和镶嵌。${s.gadgets.level.some(Boolean) ? "整套切换会复原机关和结构，沿用现有阶级。副本内只换主手和盾牌。" : "副本中按方案旁的快捷键可换上身上或背包里的主手和盾牌。"}</small>`;
    }
    if (mode === "forget")
      return `<h3>删除「${p.name}」</h3><p>物品不会被删除。未被其他方案使用的装备将解除配装保护，已有的手动锁定会保留。</p>${confirm("kitForget", "确认删除")}`;
    if (!v)
      return `<p>当前技能点已达上限，请先分配多余点数。</p>${btn("kitEdit:forget", "删除方案", "", !g.town)}`;
    const costs = ["属性重置", "战技重置"]
      .map((name, i) => (v.fees[i] ? name + " " + v.fees[i] : ""))
      .filter(Boolean)
      .join(" · ");
    const free = (s.level - 1) * 2 - v.training.reduce((n, x) => n + x, 0);
    const tip = u.whole
      ? `切换后剩余 ${free} 属性点、${v.free} 技能点。`
      : "保留属性、战技、星痕盘、遗器、魂印与战兽。更换装备、造型、战印和潮刃颜色。";
    const H = FrostHeraldry,
      device = H.read(v.tide.device);
    const worn = FrostTalismans.label(s);
    const selected = FrostTalismans.label(s, v.talisman);
    const change = worn !== selected ? "<br>遗器 · " + worn + " → " + selected : "";
    const heraldry =
      v.tide.device === s.bastion.device
        ? ""
        : device
          ? "纹章 · " +
            H.threads[device.metal][0] +
            H.symbols[device.symbol] +
            "　" +
            ["披风", "盾牌", "城旗"].filter((_, i) => device.apply & (1 << i)).join("、")
          : "卸下纹章，恢复装备原有花纹和城旗。";
    const apply = mode === "confirm";
    const title = apply
      ? "确认切换 · " + p.name
      : !v.items && !v.looks && v.swap
        ? "装备不变 · 调整机关"
        : `换装 ${v.items} 件　·　变更外观 ${v.looks} 件`;
    const gearwork = mechanism(s, v);
    const details = `<p>${tip}${change}${heraldry ? `<br>${heraldry}` : ""}</p>
      ${v.cost ? `<div class="kit-price">${costs}　·　共 ${v.cost} 金币</div>` : ""}`;
    const compact = !!gearwork && !apply;
    return `${apply ? "" : pair(btn("kitWhole:1", "整套切换", active(u.whole)), btn("kitWhole:0", "只换装备", active(!u.whole)))}
     <h3>${title}</h3>
     ${gearwork}
     ${FrostLoot.delta(g, v.stat, v)}
     ${compact ? "" : details}
     ${
       apply
         ? confirm("kitApply", v.cost ? "支付并切换" : "确定切换")
         : btn(
             "kitEdit:confirm",
             !g.town
               ? "回城后切换"
               : !v.differs
                 ? "与当前一致"
                 : v.cost > s.stock[4]
                   ? "金币不足"
                   : compact && v.cost
                     ? "应用此方案 · " + v.cost + " 金币"
                     : "应用此方案",
             "primary cta",
             !v.differs || !g.town || v.cost > s.stock[4],
           )
     }
     ${compact ? details : ""}
     ${apply ? "" : `<div class="kit-options">${btn("kitEdit:write", "覆盖", "", !g.town)}${btn("kitEdit:rename", "改名", "", !g.town)}${btn("kitEdit:forget", "删除", "", !g.town)}</div>`}`;
  }
  function plans(g, u, v, slot, btn) {
    const { s } = g;
    const options = s.kits.plans
      .map((p, id) => {
        const skin = p ? p.looks[0][0] : 0;
        const [tool, style] = p?.gadget ?? [];
        const summary =
          tool === undefined
            ? D.forms[skin].name
            : tool < 0
              ? "空挂"
              : FrostGadgets.types[tool].modes[style];
        const detail = p
          ? A.weapons[skin].name + " · " + (K.hands(s, id)?.locked ? "武器在仓库" : summary)
          : "记录身上装备";
        return btn(
          "kitPick:" + id,
          `<span>${numerals[id]}<kbd data-keycap="${id + 15}">${id + 1}</kbd></span><b>${p ? p.name : "空位"}</b><small>${detail}</small>`,
          active(id === u.plan),
        );
      })
      .join("");
    return `<div class="kit-tabs">${options}</div><div class="locker plans">
    ${description(g, u, v, slot)}<div class="kit-right">${book(g, u, v, btn)}</div></div>`;
  }
  function beltLabel(room, button, home) {
    room.beltHome = home;
    button.setAttribute("aria-pressed", String(!!home));
    button.querySelector("em").textContent = home ? "还原" : "近看";
  }
  // Return "focus" to rotate in place or keep an invalid text field and its selection intact.
  function act(g, u, cmd, param, { say, chime, view }) {
    const i = u.plan;
    const n = Number(param);
    const p = g.s.kits.plans[i];
    if (cmd === "kitTurn") {
      const room = view.inspection;
      const button = document.querySelector('[data-act="kitTurn"]');
      if (room && button) {
        const home = room.beltHome ? null : room.crop();
        if (room.belt(room.beltHome)) beltLabel(room, button, home);
      }
      return "focus";
    }
    let message = "";
    if (cmd === "kitPick" && Number.isInteger(n) && n >= 0 && n < K.count) {
      u.plan = n;
      u.mode = "";
    } else if (cmd === "kitCancel") u.mode = "";
    else if (cmd === "kitWhole" && [0, 1].includes(n)) {
      u.mode = "";
      u.whole = !!n;
    } else if (!g.town) return;
    else if (cmd === "kitEdit" && p && ["confirm", "rename", "forget", "write"].includes(param))
      u.mode = param;
    else if (
      (cmd === "kitName" && u.mode === "rename") ||
      (cmd === "kitWrite" && (!p || u.mode === "write"))
    ) {
      const field = document.querySelector("#kitName");
      if (!field) return;
      const name = field.value.trim();
      if (!K.nameOK(name)) {
        field.focus();
        field.setCustomValidity("请输入 1 至 12 个汉字、字母、数字、空格或 · - _");
        field.reportValidity();
        field.oninput = () => field.setCustomValidity("");
        return "focus";
      }
      if ((cmd === "kitName" ? K.rename : K.save)(g, i, name)) message = "已保存 · " + name;
    } else if (cmd === "kitForget" && u.mode === "forget" && K.remove(g, i))
      message = "已移除方案 · 物品已保留";
    else if (cmd === "kitApply" && u.mode === "confirm" && K.apply(g, i, u.whole)) {
      if (u.whole && p.poses) u.board = null;
      view.dress();
      message = "已切换 · " + p.name;
    }
    if (message) {
      u.mode = "";
      say(message);
      chime();
      return "save";
    }
    return "draw";
  }
  // The field rack is an at-a-glance view of the same three bookmarks.
  // Rebuild its icons only when the equipment or its physical location changes.
  function rack(g, root, hot) {
    const s = g.s;
    root.hidden = g.town || !s.kits.plans.some(Boolean);
    if (root.hidden) return;
    const items = s.kits.plans.map((p, i) => p && K.hands(s, i));
    const code = JSON.stringify(
      items.map(
        (q, i) =>
          q && [
            q.name,
            q.worn,
            q.locked,
            q.keepGadget,
            hot(i + 15),
            ...q.pair.map((r) => [
              A.portrait(r.next, s.tide),
              r.next.imprint?.polish,
              r.next.imprint?.hallmark,
              r.next.imprint?.weight,
              r.next.tier,
            ]),
          ],
      ),
    );
    if (root.dataset.rack !== code) {
      root.dataset.rack = code;
      root.innerHTML = items
        .map((v, i) => {
          if (!v) return "";
          const [main, off] = v.pair.map((q) => FrostArmory.icon(q.next, s.tide));
          const desc = [
            v.name,
            A.names[0][v.id] +
              (v.pair[0].next.imprint?.weight === undefined
                ? ""
                : " · " + A.stations[v.pair[0].next.imprint.weight] + "配重"),
            A.names[9][v.shield],
            v.locked ? "需从仓库取出" : v.worn ? "已持用" : "切换武器和盾",
            ...(v.keepGadget ? ["机关仅能回港切换"] : []),
          ].join(" · ");
          return `<button data-arms="${i}" aria-pressed="${v.worn}" title="${desc}" aria-label="${desc}" ${v.locked ? "disabled" : ""}>
        ${main}${off}<kbd data-keycap="${15 + i}">${hot(15 + i)}</kbd><b ${v.locked ? "" : "hidden"}>${v.locked ? "仓" : ""}</b></button>`;
        })
        .join("");
    }
    const a = g.art;
    for (const button of root.children) {
      const i = Number(button.dataset.arms);
      if (items[i].locked) continue;
      const on = a.change?.i === i;
      button.classList.toggle("pending", on);
      const label = on
        ? a.change.ready
          ? "换"
          : "候"
        : a.drawWait > 0 && !items[i].worn
          ? a.drawWait.toFixed(1)
          : "";
      const fg = button.querySelector("b");
      if (fg.textContent !== label) fg.textContent = label;
      fg.hidden = !label;
    }
  }
  return { state, source, listed, preview, references, plans, act, rack, beltLabel };
})();
