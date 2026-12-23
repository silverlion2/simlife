"use strict";
const FrostSoulbook = (() => {
  const H = FrostHeritage;
  const tint = (i) => "#" + H.colors[i].toString(16).padStart(6, "0");
  const steps = (v) => ["未铸", "Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ"][v];
  function art(id) {
    return `<i class="soul-icon" aria-hidden="true" style="background-position:${((id % 4) * 100) / 3}% ${Math.floor(id / 4) * 50}%"></i>`;
  }
  function pips(level, cap, forecast = 0) {
    return `<span class="soul-pips" aria-label="魂阶 ${level}，装备上限 ${cap}">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= level ? "lit" : n <= forecast ? "soon" : n <= cap ? "vacant" : "capped"}"></i>`).join("")}</span>`;
  }
  function itemTitle(item) {
    const a = H.bySlot[item.slot];
    return H.rank(item) ? a.name + " " + steps(H.rank(item)) : "";
  }
  function itemLine(item) {
    const f = H.bySlot[item.slot];
    return H.rank(item)
      ? `<div class="soul-note" style="--echo:${tint(f.school)}" title="${f.condition} · ${f.describe(item.soul)}">${art(f.id)}<span>${itemTitle(item)}　${f.condition}</span></div>`
      : "";
  }
  function list(s, u) {
    const materials = H.ores
      .map(
        ([name, where], i) =>
          `<div style="--echo:${tint(i)}" title="${where} · 击败首领或精英"><b>${name}</b> ${s.heritage.ore[i]}</div>`,
      )
      .join("");
    const read = H.roles
      .map((name, row) => {
        const selected = s.heritage.active[row];
        const on = H.equipped(s, selected);
        return `<div class="seal-track">
       <div class="seal-role${on ? " attuned" : ""}"><i></i><b>${name}</b><small>${on ? "共鸣" : selected < 0 ? "空闲" : "休眠"}</small></div>
       ${H.forms
         .slice(4 * row, 4 * row + 4)
         .map((f) => {
           const level = H.wear(s, f.id),
             part = s.equip[f.slot];
           return `<button type="button" style="--echo:${tint(f.school)}" class="seal-pick${selected === f.id ? " set" : ""}${u.id === f.id ? " current" : ""}${level ? " forged" : ""}"
            aria-label="${Frost.slots[f.slot]} · ${f.name} · ${steps(level)}" aria-pressed="${u.id === f.id}" data-act="soulPick:${f.id}"
            title="${Frost.slots[f.slot]} · ${f.condition}">${art(f.id)}
            <div><b>${f.name}</b><small>${Frost.slots[f.slot]}</small>${pips(level, H.limit(part))}</div>
            </button>`;
         })
         .join("")}
       </div>`;
      })
      .join("");
    const count = s.heritage.active.filter((id) => H.equipped(s, id)).length;
    return `<section class="seal-bench"><div class="seal-bar"><h3>十二魂印</h3><span>每行可引燃一件</span><b>已引燃　${count} / 3</b></div>
       <div class="seal-inlay"><div class="seal-materials">${materials}</div>${read}</div>
       <p class="seal-lesson">方向键选魂印　·　右键切换　·　魂阶随装备保留</p></section>`;
  }
  function cost(s, f, q) {
    if (!q) return "";
    const field = (name, n, held) =>
      n ? `<span class="${held < n ? "short" : ""}" title="持有 ${held}">${name} <b>${n}</b></span>` : "";
    return `<div class="soul-cost">${field(H.ores[f.school][0], q.ore, s.heritage.ore[f.school])}${field("潮晶", q.glass, s.tide.glass)}${q.cost.map((v, i) => field(Frost.resources[i], v, s.stock[i])).join("")}</div>`;
  }
  function explain(s, id, after) {
    const f = H.forms[id];
    const level = H.wear(s, id);
    return `<div class="soul-explain">
     <div><strong>${f.condition}</strong><span>冷却 ${f.delay} 秒</span></div>
     <p>${level || after ? "" : "初阶　"}${f.describe(after || level || 1)}</p>
     </div>`;
  }
  function receive(s, f, u, btn) {
    const list = H.donors(s, f.id);
    const rank = H.wear(s, f.id);
    return `<div class="soul-relay"><h3>转移${Frost.slots[f.slot]}魂印</h3>
     <p>同部位装备交换魂阶，其他属性不动。已锁定、加入配装或超过当前上限的装备不会列出。</p>
     <div>${list
       .map(
         (p, i) => `<button type="button" data-act="soulDonor:${i}" class="from-soul">
        ${FrostArmory.icon(p, s.tide)}<span><b class="t${p.tier}">${Frost.gearName(p)}</b><small>${s.bag.includes(p) ? "背包" : "仓库"}　${Frost.statText(p.slot, Frost.power(p))}</small></span><strong>${steps(p.soul)} → ${steps(rank)}</strong></button>`,
       )
       .join("")}</div>
     ${btn("soulBack", "返回魂印")}
    </div>`;
  }

  function ledger(g, u, btn) {
    const s = g.s,
      id = u.id,
      f = H.forms[id],
      item = s.equip[f.slot],
      rank = H.rank(item);
    const selected = s.heritage.active[f.group];
    const q = H.quote(s, id);
    const forecast = u.take?.expected || u.order?.next || 0;
    const limit = H.limit(item),
      next = forecast || rank;
    const available = H.donors(s, id).length;
    const charging = selected === id;
    const name = H.ores[f.school][0];
    const hint = `${name}来自${H.ores[f.school][1]}的首领与精英。`;
    const replace = selected >= 0 && selected !== id && H.equipped(s, selected);
    const atCap =
      rank === 5
        ? "此件装备的魂印已达满阶。"
        : limit === 4
          ? "将此件传说装备强化至 +4 可铸第五阶。"
          : "更换高品质装备可继续升阶。可交换同部位装备的魂阶。";
    const summary = `<div class="soul-binding">
      ${FrostArmory.icon(item, s.tide)}<span><b class="t${item.tier}">${Frost.gearName(item)}</b>
      <small>${Frost.tiers[item.tier]} · ${Frost.slots[f.slot]}　当前上限 ${steps(limit)}</small></span>
      ${pips(rank, limit, forecast)}</div>`;
    const action = forecast
      ? `<div class="soul-confirm">
      <strong>${u.take ? "交换魂印" : "确认铸魂"}　${steps(rank)} → ${steps(forecast)}</strong>
      <p>${u.take ? Frost.gearName(u.take.from) + " 将变为 " + steps(rank) + "。免费交换，保留原有强化与词缀。" : rank ? "原有效果　" + f.describe(rank) : "首次铸魂。" + (selected === -1 ? "将自动引燃。" : "保留同组的引燃选择。")}</p>
      ${u.order ? cost(s, f, q) : ""}
      <div class="soul-row">${btn("soulBack", "取消")}${btn("soulOK", u.take ? "确认交换" : q?.ready ? "确认铸魂" : "材料不足", "primary", !g.town || (!u.take && !q?.ready))}</div></div>`
      : `<div class="soul-detail">
       ${summary}
       ${q ? cost(s, f, q) : ""}
       <small>${!g.town ? "回到霜港后可以铸魂、转移与引燃。" : !q ? atCap : q.ready ? hint : `${hint} 红色为短缺材料。`}</small>
       <div class="soul-row">
       ${rank || charging ? btn("soulSet", charging ? "熄灭" : replace ? "替换「" + H.forms[selected].name + "」" : "引燃魂印", "", !g.town) : ""}
       ${available ? btn("soulReceive", "转移 · " + available, "", !g.town) : ""}
       ${q ? btn("soulAsk", rank ? "预览 " + steps(q.next) + " 阶" : "铸造魂印", "primary", !g.town) : ""}
       </div></div>`;
    return `<section class="seal-ledger" style="--echo:${tint(f.school)}">
     <div class="seal-banner">${art(id)}<div>
     <small>${H.roles[f.group]}　·　${Frost.slots[f.slot]}　·　${FrostArsenal.schools[f.school]}</small>
     <h3>${f.name} <em>${steps(next)}</em></h3>
     <b>${forecast ? "预览　·　未扣材料" : charging ? (rank ? "已引燃" : "休眠 · 此件未铸魂") : rank ? "未引燃" : "可铸入此件装备"}</b></div>
     </div>
     ${u.donors ? receive(s, f, u, btn) : explain(s, id, forecast) + action}
    </section>`;
  }
  function panel(g, u, nav, { title, btn, dispatch }) {
    title(
      "铸魂台",
      `<div class="armory seal-room">
      <div class="tabs gear-nav">${nav}</div>
      <div class="seal-layout">${list(g.s, u)}${ledger(g, u, btn)}</div>
    </div>`,
      true,
    );
    const root = document.querySelector(".seal-room");
    for (const b of root.querySelectorAll(".seal-pick")) {
      b.oncontextmenu = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (g.town) dispatch("soulQuick:" + b.dataset.act.split(":")[1]);
      };
    }
  }
  const state = (id = 0) => ({ id, order: null, take: null, donors: false });
  function act(g, u, cmd, param, { say, chime }) {
    const s = g.s,
      n = Number(param),
      old = u.id;
    const current = H.forms[old],
      part = s.equip[current.slot];
    const reset = (next = old) => Object.assign(u, state(next));
    if (cmd === "soulPick" && H.forms[n]) reset(n);
    if (cmd === "soulBack") reset();
    if (!g.town) return false;
    if (cmd === "soulAsk") u.order = H.quote(s, old);
    if (cmd === "soulReceive") u.donors = true;
    if (cmd === "soulDonor" && u.donors) {
      const from = H.donors(s, old)[n];
      if (from) {
        reset();
        u.take = { from, to: part, level: H.rank(part), expected: H.rank(from) };
      }
    }
    if (cmd === "soulOK" && (u.take || u.order)) {
      const q = u.take;
      const success = q ? H.transfer(g, old, q.from, q.to, q.expected, q.level) : H.kindle(g, old, u.order);
      reset();
      if (!success) {
        say("装备或材料已变化，请重新查看");
        return false;
      }
      chime();
      say(current.name + "　·　" + steps(H.rank(part)) + " 阶");
      return true;
    }
    if (cmd === "soulSet" || cmd === "soulQuick") {
      const index = cmd === "soulQuick" ? n : old;
      const f = H.forms[index];
      if (!f) return false;
      const enable = s.heritage.active[f.group] !== index;
      reset(index);
      if (!H.select(g, index, enable)) {
        say("请先铸造此件装备的魂印");
        return false;
      }
      if (enable) chime();
      say(f.name + (enable ? " · 已引燃" : " · 已熄灭"));
      return true;
    }
    return false;
  }

  function receipt(g) {
    const z = g.echo;
    const sparks = H.forms
      .map((f) => {
        const i = f.id;
        if (!z.strikes[i]) return "";
        return `<div style="--echo:${tint(f.school)}">${art(i)}<span><b>${f.name}　× ${z.strikes[i]}</b><small>${z.damage[i] ? "伤害 " + z.damage[i] : ""}${z.spent[i] ? "　吸收 " + z.spent[i] : ""}${z.restored[i] ? "　回复 " + z.restored[i] : ""}${z.damage[i] || z.spent[i] || z.restored[i] ? "" : "已触发"}</small></span></div>`;
      })
      .join("");
    const material = z.earned
      .map((n, i) => (n ? `<span style="color:${tint(i)}">${H.ores[i][0]} +${n}</span>` : ""))
      .join("　")
      .trim();
    return (
      (sparks ? `<section class="soul-awards">${sparks}</section>` : "") +
      (material ? `<p class="soul-prize">铸魂材料　${material}　·　回城后在行装中铸魂</p>` : "")
    );
  }
  // Cache slot markup across combat frames. Update text and the veil angle in
  // place so recharging any socket never rebuilds the other icons.
  function hud(g, root) {
    const s = g.s,
      z = g.echo;
    const ids = g.town || g.result ? [] : s.heritage.active.filter((i) => H.equipped(s, i));
    const relic = g.town || g.result ? null : FrostTalismans.outfit(s);
    root.hidden = !ids.length && !relic;
    if (root.hidden) return;
    const key =
      ids.map((i) => i + "." + H.wear(s, i)).join("/") +
      (relic ? "@" + [relic.id, relic.form, relic.tier].join("/") : "");
    if (key !== root.dataset.order) {
      root.dataset.order = key;
      root.innerHTML =
        ids
          .map((i) => {
            const f = H.forms[i];
            return `<div style="--echo:${tint(f.school)}" aria-label="${f.name} ${steps(H.wear(s, i))} · ${f.condition}">${art(i)}<span><b>${f.name}</b><small></small></span></div>`;
          })
          .join("") + (relic ? FrostReliquary.indicator(g, relic) : "");
    }
    if (relic) FrostReliquary.cooldown(g, root.lastElementChild);
    ids.forEach((i, j) => {
      const node = root.children[j],
        inner = node.querySelector("small");
      const cd = z.cd[i];
      let state = cd > 0 ? (Math.ceil(cd * 10) / 10).toFixed(1) + "s" : "就绪";
      if (z.shield > 0 && i === z.guard) state = "盾" + Math.ceil(z.shield);
      if (i === 3 && z.mask) state = ["火", "冰", "雷"].filter((_, n) => z.mask & (2 << n)).join("");
      if (i === 9 && z.mark) state = "印 " + Math.ceil(z.mark.life);
      if (i === 11 && z.wing > 0) state = "追 " + Math.ceil(z.wing);
      if (inner.textContent !== state) inner.textContent = state;
      node.classList.toggle("ready", cd <= 0);
      const cover = Math.ceil((cd * 360) / H.forms[i].delay) + "deg";
      if (node.style.getPropertyValue("--cover") !== cover) node.style.setProperty("--cover", cover);
    });
  }
  return { act, panel, art, itemLine, itemTitle, state, receipt, tint, hud };
})();
