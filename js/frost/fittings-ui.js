"use strict";
// A fitting session is local to the collections page. Trial choices,
// comparison targets and undo handles never become part of a save.
const FrostFittingsUI = (() => {
  const T = FrostFittings,
    A = FrostArsenal,
    H = FrostHallmark,
    L = FrostLivery;
  const { gearName, zones } = Frost;
  const pick = (cmd, label, on, title = "", cls = "") =>
    `<button data-act="${cmd}" aria-pressed="${on}" class="${cls}${on ? " active" : ""}" ${title ? `title="${title}"` : ""}>${label}</button>`;
  const range = (v, arr) => Number.isInteger(v) && v >= 0 && v < arr.length;
  const arrow = (cmd, label, text) =>
    `<button class="tf-arrow" data-act="${cmd}" aria-label="${label}" title="${label}">${text}</button>`;
  const emblem = (
    i,
  ) => `<svg aria-hidden="true" viewBox="0 0 32 32" class="tf-emblem" style="color:${A.sets[i].color}">
    <path d="${A.sets[i].motif}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="none"/></svg>`;
  function entry(g, stock, btn) {
    const distinct = stock.slots.map((v, i) => (v.some(Boolean) ? A.slots[i] : "")).filter(Boolean);
    const tip = "已有部位　" + (distinct.join("、") || "暂无");
    const missing = stock.next - stock.count;
    const status =
      missing > 0
        ? `距 ${stock.next} 件套还差 ${missing} 个部位`
        : stock.reachable < stock.next
          ? `给旧兵装预留 ${stock.next - stock.reachable} 格背包`
          : stock.worn >= 6
            ? "检查同部位替换与套装混搭"
            : `可凑出 ${stock.next} 件套`;
    return `<div class="tf-entry"><small title="${tip}">${stock.count} 个不同部位　背包 ${stock.held[1]} · 私库 ${stock.held[2]}</small>
      ${T.active(g) ? btn("tailorOpen", "<b>套装试搭</b><span>" + status + "</span><i>›</i>", "tf-link") : "<small>回到霜港可在这里试搭。</small>"}</div>`;
  }

  const stamp = (row) => T.origins[row.from] + (row.from ? " " + (row.at + 1) : "");
  const note = (row) =>
    [stamp(row), row.item.locked ? "已锁定" : "", row.item.kit ? "配装保护" : ""].filter(Boolean).join(" · ");
  const itemName = (piece) => `<b class="t${piece.tier}">${gearName(piece)}</b>`;
  const titleFor = (q, i) => ["普攻秒伤", "战技秒伤", A.schools[q.school] + "有效生命"][i];
  const size = (n) => (n >= 1000000 ? (n / 1e4).toFixed(n < 1e7 ? 1 : 0) + "万" : String(n));
  const change = (from, to) => {
    if (from === to) return '<em class="tf-equal">持平</em>';
    const delta = to - from,
      percent = Math.abs(delta / from) * 100;
    const text =
      percent < 0.1 ? "&lt;0.1%" : percent > 999 ? size(Math.abs(delta)) : Number(percent.toFixed(1)) + "%";
    return `<em class="${delta > 0 ? "up" : "down"}">${delta > 0 ? "↑" : "↓"}${text}</em>`;
  };
  function metrics(q, left, right, interactive = false) {
    const cells = left
      .map((a, i) => {
        const b = right[i],
          name = titleFor(q, i);
        const label = `<span>${name}${change(a, b)}</span><strong>${size(a)} <i>→</i> ${size(b)}</strong>`;
        const hint = `${name} ${a} → ${b}${interactive ? "。按此项优先试搭" : ""}`;
        return interactive
          ? pick("tailorFocus:" + i, label, q.focus === i, hint)
          : `<div title="${hint}">${label}</div>`;
      })
      .join("");
    return `<div class="tf-metrics${interactive ? " tf-options" : ""}" aria-label="${interactive ? "点击优先提升的指标" : "相同首领下的比较"}">${cells}</div>`;
  }

  function summary(g, u, btn) {
    const q = u.q;
    const f = A.sets[q.family],
      i = T.goals.indexOf(q.target);
    const choices = A.sets
      .map((set, id) =>
        set
          ? pick(
              "tailorFamily:" + id,
              emblem(id) + set.name + `<b>${q.after.counts[id]}</b>`,
              q.family === id,
              set.name + " · 试搭穿戴 " + q.after.counts[id] + " 件",
            )
          : "",
      )
      .join("");
    const canHold = q.selected.some((v) => v.family === q.family && q.pins[v.slot] < 0);
    const goals = T.goals
      .map((n) =>
        pick(
          "tailorGoal:" + n,
          n + " 件",
          n === q.target,
          "尝试凑齐至少 " + n + " 件。固定部位与已穿同套优先保留。",
        ),
      )
      .join("");
    const header = `<div class="tf-sets tf-options" aria-label="试搭套装">${choices}</div>
      <div class="tf-line tf-goal"><span>目标</span><div class="tf-options">${goals}</div>
        <strong style="color:${f.color}">穿戴 ${q.available.worn} → ${q.counted}</strong>
        ${btn("tailorHold", "固定本套", "", !canHold)}
        ${btn("tailorFree", "解开 " + q.held + " 件", "", !q.held)}</div>
      <div class="tf-perk ${q.counted >= q.target ? "up" : ""}"><b>${q.target} 件${q.counted >= q.target ? "已生效" : "效果"}</b> · ${f.powers[i][0]}</div>`;
    if (u.page === 2) return header;
    return (
      header +
      `<div class="tf-line tf-enemy"><span>同套优先</span><b>${titleFor(q, q.focus)}</b><i></i>
        ${arrow("tailorZone:-1", "上一位首领", "‹")}
        <strong title="${zones[q.zone].name} · 第 1 阶">${g.accessible(q.zone) ? "" : "模拟 · "}${zones[q.zone].boss} · ${A.schools[q.school]}</strong>
        ${arrow("tailorZone:1", "下一位首领", "›")}</div>
      ${metrics(q, q.current, q.scores, true)}`
    );
  }

  function coverage(q) {
    const held = q.available.count - q.maximum - q.blocked;
    const pieces = [];
    if (q.available.count < q.target) pieces.push(`缺 ${q.target - q.available.count} 个部位`);
    if (held > 0) pieces.push(held + " 个部位已固定成别套");
    if (q.blocked && q.target > q.maximum)
      pieces.push("旧兵装须留在背包，需再空出 " + Math.min(q.blocked, q.target - q.maximum) + " 格");
    return pieces.join("。");
  }
  function labels(q, effects = q.effects, all = false) {
    // The first two lines from Arsenal may mention a reference sentry.
    // The trial always targets the boss displayed above the metrics.
    const list = effects.filter(({ text }) =>
      all ? !text.startsWith("普攻秒伤") && !text.startsWith("第三击 ") : /^(?:获得|失去|魂印 · )/.test(text),
    );
    return list.map((e) => `<span class="${e.positive ? "up" : "down"}">${e.text}</span>`).join("");
  }
  function rowList(g, q, ui, receipt = false) {
    return q.changes
      .map((v) => {
        const slot = v.slot,
          old = q.worn[slot].item;
        const to = T.origins[v.reserve ? 1 : v.from],
          desc = note(v);
        const line = `<span class="tf-slot">${A.slots[slot]}</span>
        <span>${itemName(old)}<small>${receipt ? "换出至 " + to : q.pins[slot] >= 0 ? "固定试搭" : "原穿戴"}</small></span>
        <i>→</i>${ui.icon(v.item, g.s.tide)}
        <span>${itemName(v.item)}<small>${receipt ? "来自 " : ""}${desc}</small></span>`;
        return receipt
          ? `<div>${line}</div>`
          : `<button title="${desc} · 比较${A.slots[slot]}实物" data-act="outfit:${slot}">${line}<i aria-hidden="true">›</i></button>`;
      })
      .join("");
  }
  function switchNote(q) {
    const old = q.previous,
      next = q.style;
    if (old.id === next.id) return "";
    const guard =
      old.guard === next.guard
        ? ""
        : next.guard
          ? ' · <span class="up">可持续举盾</span>'
          : ' · <span class="down">仅短架挡，无法持续举盾</span>';
    return `<b>${old.name} → ${next.name}</b> · 武技${next.style}${guard}`;
  }
  function technique(q) {
    const old = q.previous,
      next = q.style;
    const detail = [next.detail];
    if (next.reach)
      detail.push(`重心命中 ${next.reach.low} 至 ${next.reach.high} 米，破防力 +${next.reach.pressure}%。`);
    if (next.tipMax) detail.push(`戟尖基础伤害 ${next.tipMin} 至 ${next.tipMax}，额外增伤未计入普通连击。`);
    const branch = (a, b) =>
      b && (!a || a[1] !== b[1])
        ? `<small><b>${a && a[0] !== b[0] ? a[0] + " → " : ""}${b[0]}</b>　${b[1]}</small>`
        : "";
    const state = (v) => (v.guard ? "臂力 " + v.stamina : "仅短架挡");
    const val = (key, f = (v) => v) =>
      f(old[key]) === f(next[key]) ? f(next[key]) : f(old[key]) + " → " + f(next[key]);
    const seconds = (t) => Number(t.toFixed(3)) + " 秒";
    return `<section class="tf-class">
      <div class="tf-line"><strong>${val("name")} · ${val("weight")}</strong>
      <span class="${old.guard && !next.guard ? "down" : ""}">${state(old) === state(next) ? state(next) : state(old) + " → " + state(next)}</span></div>
      <small><b>普攻 · ${val("attack")}</b>　锁定 ${val("distance")} 米　间隔 ${val("step", seconds)}</small>
      <small>${detail.join(" ")}</small>
      <small><b>武技 · ${val("style")}</b>　蓄力 ${val("wind", seconds)}　冷却 ${val("cooldown", seconds)}</small>
      <small>${next.action}</small>
      ${branch(old.strike, next.strike)}${branch(old.chain, next.chain)}
      ${next.idleLeech ? `<small class="tf-alert">远程普攻无法触发身上的 ${next.idleLeech}% 近战吸血。</small>` : ""}
    </section>`;
  }
  function parts(g, u, ui) {
    const q = u.q;
    const short = q.counted < q.target;
    const search = q.manual
      ? "手动试搭"
      : q.exact
        ? "试算 " + q.visits + " 种"
        : "候选试算 " + q.visits + " 种";
    const minor = short ? coverage(q) : "";
    const recent = labels(q),
      swap = switchNote(q);
    const pins = q.selected.filter((v) => q.pins[v.slot] >= 0);
    return `<div class="tf-line tf-status">
      <span>${q.manual && swap ? swap : search + " · " + (swap || "点左侧部位比较实物")}</span>
      ${q.manual ? ui.btn("tailorRetry", "重算未固定部位") : ""}</div>
      ${minor ? `<div class="tf-alert">${minor}。</div>` : ""}
      ${recent ? `<div class="tf-badges">${recent}</div>` : ""}
      ${q.changes.length ? `<div class="tf-rows">${rowList(g, q, ui)}</div>` : "<small>无需换装。点击左侧部位，或选择其他套装试搭。</small>"}
      ${pins.length ? `<div class="tf-pins"><span>已固定</span>${pins.map((v) => ui.btn("outfit:" + v.slot, A.slots[v.slot])).join("")}</div>` : ""}
      <small>固定想保留的部位，再选另一套混搭。只有确认穿戴才会移动实物。</small>`;
  }
  function carryover(left, right) {
    const terms = [...new Set([...left, ...right].map((v) => v.name))];
    if (!terms.length) return "";
    const v = (a, k) => a.find((x) => x.name === k)?.extra || 0;
    return `<div class="tf-limit"><strong>超出上限的部分不生效</strong><div class="tf-badges">${terms
      .map((key) => {
        const a = v(left, key),
          b = v(right, key);
        return `<span class="${a === b ? "" : b > a ? "down" : "up"}">${key} ${a}% → ${b}%</span>`;
      })
      .join("")}</div></div>`;
  }
  function opening(q) {
    const current = q.familiar,
      next = q.proposed;
    if (!current || !next) return "";
    const best = next[next.best];
    const guide = best.hits.map(({ id }) => Frost.skills[id].name).join(" › ");
    const rows = ["frost", "fire"]
      .map((key) => {
        const a = current[key],
          b = next[key];
        return `<tr class="${key === next.best ? "tf-favored" : ""}"><th scope="row">${Frost.skills[b.first].name}先手</th>
        <td>${size(a.total)}</td><td>${size(b.total)}</td><td>${change(a.total, b.total)}</td></tr>`;
      })
      .join("");
    const split = [next.frost, next.fire]
      .map((route) => {
        const names = route.hits
          .map(({ id, damage }) => Frost.skills[id].name + " " + size(damage))
          .join("　");
        return `<small>${names}${route.burst ? "　含星痕 " + size(route.burst) : ""}</small>`;
      })
      .join("");
    const from = current[next.best].total;
    return `<section class="tf-opener">
      <div><strong>${guide}</strong><span>${next.cost} 魔力</span>
        <span>三击估算　${size(from)} → ${size(best.total)}　${change(from, best.total)}</span></div>
      <small>${next.tip}${q.changes.length ? "换装后" : ""}按 K 可在演武场试招。</small>
      <details><summary>对比起手与逐击明细　·　${zones[q.zone].boss}（一阶满血，护甲完好）</summary>
        <table aria-label="首领起手预估">
          <thead><tr><th>三击估算</th><th>身上</th><th>试搭</th><th>变化</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        ${split}
        <small>轻点出招，每 ${next.interval} 秒命中一次。冻结 ${next.duration} 秒。热裂后雷链导电增伤 20%。</small>
        <small>按直击和星痕的平均伤害估算，含暴击，不计援助、破防、灼烧与追击。</small>
      </details>
    </section>`;
  }
  function effects(q) {
    const positive = A.sets
      .map((set, id) => {
        if (!set) return "";
        const a = q.before.counts[id],
          b = q.after.counts[id];
        if (a < 2 && b < 2) return "";
        return set.powers
          .map(([line], i) => {
            const n = T.goals[i];
            if (n > a && n > b) return "";
            const style = n > a ? "up" : n > b ? "down" : "",
              label = n > a ? "获得" : n > b ? "失去" : "保留";
            return `<div class="tf-boost ${style}"><b style="color:${set.color}">${set.name} ${n} 件</b> ${label} · ${line}</div>`;
          })
          .join("");
      })
      .join("");
    const all = labels(q, q.effects, true);
    const badges = positive
      ? "<small>默认披风两侧会绣上套装图案。每两件添一道金线，最多三道。自选绣边或纹章优先。</small>"
      : "";
    return `${opening(q)}${carryover(q.oldWaste, q.waste)}${positive}${badges}${technique(q)}
      <div class="tf-values">${all || "属性无变化"}</div>
      <small>按${zones[q.zone].boss}一阶满血、未破防估算。普攻按持续三击。战技按霜旋、天陨与雷链的未蓄力首轮直击除以各自冷却，假设魔力充足。有效生命按${A.schools[q.school]}减伤折算，不含闪避、格挡或临时护盾。估算不计战斗援助、后续追击及持续伤害。</small>`;
  }

  function route(g, u, { btn, pay }) {
    const q = u.q,
      current = g.s.arsenal.hunt;
    const r = T.route(g, q, u.route),
      where = zones[r.zone].name;
    const label = r.family.name + " · " + A.slots[r.slot];
    const path = r.open
      ? "已解锁"
      : r.available
        ? "按 M 选择秘境，通关解锁"
        : r.zone === 3
          ? "先通关永夜王庭并点亮灯塔"
          : "先通关" + zones[r.zone - 1].name;
    const slots = q.available.slots
      .map((counts, i) => {
        const n = counts.reduce((a, b) => a + b, 0),
          sub = n ? `身上 ${counts[0]} · 背包 ${counts[1]} · 私库 ${counts[2]}` : "尚未持有";
        return pick(
          "tailorSource:" + i,
          A.slots[i] + `<span class="${n ? "up" : ""}">${n || "缺"}</span>`,
          r.slot === i,
          A.slots[i] + " · " + sub,
        );
      })
      .join("");
    const forge = `<section>
      <div class="tf-line"><strong>${label}</strong> ${btn("tailorForge", "查看锻造图样")}</div>
      <small>定向锻造必出此套装与部位，品质与词缀随机。</small>
      <div class="tf-dues">${pay(r.cost).replaceAll("　", "")}</div>
      ${g.s.bag.length >= FrostKits.carry ? "<small class='tf-alert'>先腾出一格背包再锻造。</small>" : ""}</section>`;
    const contract = `<section><div class="tf-line">
      <strong>${current ? "在途 · " + zones[current.zone].name : "追猎 · " + A.slots[r.slot]}</strong>
      ${btn("tailorHunt", current ? "查看现有追猎令" : "查看追猎令", "", !current && (!r.open || !r.available))}</div>
      <small>${current ? "已签下" + A.slots[current.slot] + " · " + A.table[current.mod].label + "，进度 " + current.wins + "/2。" : T.styles[q.focus] + "优先 · " + r.mod.label + "，符文 " + r.fee + "。"}</small>
      <small>签令后在该地常规冒险再胜两次，指定部位与词缀，套装归属随机。</small></section>`;
    return `<div class="tf-route">
      <div class="tf-line"><strong>${where} · ${path}</strong><span>点击部位查看来源</span></div>
      <div class="tf-options tf-parts">${slots}</div>${forge}${contract}
      <small>跳转会结束试搭，不会购买物品或更改追猎令。</small></div>`;
  }
  function main(g, u, ui) {
    const q = u.q;
    const tabs = ["换装 " + q.changes.length, "套效与属性", "锻造与追猎"]
      .map((x, i) => pick("tailorPage:" + i, x, u.page === i))
      .join("");
    return `${summary(g, u, ui.btn)}
      <div class="tf-line tf-topics"><div class="tf-options">${tabs}</div>
        <small>${q.available.count} 个不同部位 · 私库 ${q.available.held[2]} 件</small></div>
      <div class="tf-scroll" data-scroll tabindex="0" aria-label="方案详情">
        ${u.page === 2 ? route(g, u, ui) : u.page === 1 ? effects(q) : parts(g, u, ui)}
      </div>
      <div class="tf-line tf-actions">${ui.btn("tailorBack", "‹ 套装")}
        ${ui.btn("tailorActual", u.old ? "返回试搭" : "对照身上", u.old ? "active" : "", !q.changes.length)}
        ${ui.btn("tailorSwing", "试招")}
        <i></i>${ui.btn("tailorCheck", q.changes.length ? "核对换装 · " + q.changes.length + " 件" : "暂无更换", "primary", !q.changes.length)}</div>`;
  }

  const perPage = 6;
  const partsFor = (q, slot) =>
    q.bySlot[slot].slice().sort((a, b) => {
      const place = (v) => (v.from ? (v.family === q.family ? 1 : 2) : 0);
      return place(a) - place(b) || a.id - b.id;
    });
  function piece(g, u, ui) {
    const q = u.q,
      slot = u.slot,
      selected = q.selected[slot];
    const options = partsFor(q, slot),
      index = options.indexOf(u.row);
    const row = options[index],
      n = options.length,
      start = Math.floor(index / perPage) * perPage;
    const preview = u.compare,
      from = preview.baseline;
    const status = q.pins[slot] === row.id ? "已固定" : row === selected ? "当前试搭" : "挑选中";
    const line = options
      .slice(start, start + perPage)
      .map((v) => {
        const active = v === row,
          cls = v === selected ? "tf-in" : "";
        const body = ui.icon(v.item, g.s.tide) + `<span>${v === selected ? "试搭" : stamp(v)}</span>`;
        return pick("tailorPick:" + v.id, body, active, gearName(v.item) + " · " + note(v), cls);
      })
      .join("");
    const tags = labels(q, preview.effects);
    const free = q.pins[slot] < 0;
    const delta = labels(q, preview.effects, true);
    const warning = preview.fits
      ? row.reserve
        ? "为保留兵装快捷键，换下的" + A.slots[slot] + "将回到背包。"
        : ""
      : "换下的兵装须留在背包。请先为它腾出一格。";
    const data = (v, name) =>
      `<section><strong>${name} · ${note(v)}</strong>${ui.info(v.item, false, g.s.tide)}</section>`;
    const compare =
      from === row
        ? data(row, "当前试搭") +
          `<section class="tf-solo">${n === 1 ? "该部位只有这一件。点击「查看来源」，选择锻造或追猎。" : "所选实物已在身上。点击其他实物，或用左右键翻看同部位的装备。"}</section>`
        : data(from, from.from ? "试搭" : "对照") + data(row, "所选");
    return `<div class="tf-line tf-title"><strong>${A.slots[slot]} · ${status}</strong>
        <span>${index + 1} / ${n}　← → 切换</span>
        ${ui.btn("tailorZoom", u.zoom ? "全身试穿" : "部位特写")}
        ${ui.btn("tailorFind", "查看来源")}</div>
      <div class="tf-line tf-strip">
       ${ui.btn("tailorTurn:-1", "‹", "tf-arrow", n === 1)}<div>${line}</div>${ui.btn("tailorTurn:1", "›", "tf-arrow", n === 1)}
      </div>
      <div class="tf-line tf-note"><span>${zones[q.zone].boss} · 仅换本件，其他 11 件不变</span>
        <i></i>${ui.btn("tailorSwing", "试招", "", u.zoom)}
        ${ui.btn("tailorPick:" + selected.id, "回到试搭", "", row === selected)}</div>
      ${metrics(q, preview.current, preview.scores)}
      <div class="tf-scroll" data-scroll tabindex="0" aria-label="试穿物品与属性">
        ${tags ? `<div class="tf-badges">${tags}</div>` : ""}
        <div class="tf-compare">${compare}</div>
        ${slot === 0 ? technique(preview) : ""}
        ${carryover(preview.oldWaste, preview.waste)}
        ${delta ? `<div class="tf-values">${delta}</div>` : ""}
      </div>
      ${warning ? `<small class="${preview.fits ? "" : "tf-alert"}">${warning}</small>` : ""}
      <div class="tf-line tf-actions">
        ${ui.btn("tailorBack", "‹ 返回")}
        ${ui.btn("tailorRelease", "解除该部位", "", free)}
        <i></i>${ui.btn("tailorKeep", "保留身上", "", q.pins[slot] === slot)}
        ${ui.btn("tailorPin", q.pins[slot] === row.id ? "已固定" : "固定此件", "primary", !preview.fits || q.pins[slot] === row.id)}
      </div>`;
  }
  function checkout(g, u, ui) {
    const q = u.q,
      done = !!u.ticket;
    const extra = q.changes.filter((v) => v.reserve).length;
    const oldRoom = FrostKits.carry - q.room;
    const chest = g.s.kits.chest.length + (done ? extra : 0);
    const hint = extra ? `为保留兵装快捷键，${extra} 件旧兵装回到背包。` : "旧装备回到对应来源的原格。";
    const lost = labels(q),
      swap = switchNote(q);
    return `<div class="tf-line tf-title">
      <strong>${done ? "已穿戴" : u.automatic ? "自动配装核对" : "确认穿戴"} · ${q.changes.length} 件</strong>
      <span>${zones[q.zone].boss} · ${A.schools[q.school]}</span></div>
      ${metrics(q, q.current, q.scores)}
      <div class="tf-line tf-rooms">
        <span>背包 ${oldRoom} → ${oldRoom + extra} / ${FrostKits.carry}</span>
        <span>私库 ${chest} → ${chest - extra} / ${FrostKits.capacity}</span></div>
      <small>${hint}锁定、配装绑定、造型册与魂阶保留。</small>
      <div class="tf-scroll" data-scroll tabindex="0" aria-label="实物去向">
        ${swap ? `<div class="tf-switch-note">${swap}</div>` : ""}
        ${lost ? `<div class="tf-badges">${lost}</div>` : ""}
        <div class="tf-rows">${rowList(g, q, ui, true)}</div>
        ${carryover(q.oldWaste, q.waste)}
      </div>
      <div class="tf-line tf-actions">
        ${
          done
            ? "<small>离开本页后不可撤销</small><i></i>" +
              ui.btn("tailorUndo", "撤销穿戴") +
              ui.btn("tailorBack", "完成", "primary")
            : ui.btn("tailorApply", "确认穿戴", "primary") +
              "<small>不消耗材料，不分解物品</small><i></i>" +
              ui.btn("tailorBack", "返回试搭")
        }
      </div>`;
  }
  function board(g, u, ui) {
    if (u.stage === "piece") return piece(g, u, ui);
    if (u.stage === "check" || u.ticket) return checkout(g, u, ui);
    return main(g, u, ui);
  }

  const preview = (g, u) => (u.stage === "piece" ? u.compare.equip : u.old ? g.s.equip : u.q.equip);
  const focus = (u) => (u.stage === "piece" && u.zoom ? u.slot : -1);
  function caption(g, u) {
    const tag = u.ticket ? "已穿戴" : u.stage === "piece" ? "单件试穿" : u.old ? "身上装备" : "试搭预览";
    if (!L.active(g.s)) return tag + " · " + A.slots[u.slot];
    const text = u.raw ? "看造型" : "看原装";
    return tag + pick("tailorOriginal", text, u.raw, "仅切换预览，不改动造型册", "tf-raw");
  }
  function mark(g, u) {
    const host = document.querySelector(".tailor");
    host.dataset.stage = u.stage;
    host.querySelector(".level-banner span").innerHTML = caption(g, u);
    for (const b of host.querySelectorAll(".rack button")) {
      const i = Number(b.dataset.act.split(":")[1]);
      const active = i === u.slot;
      const move = !!u.q.selected[i].from && !u.old && u.stage !== "check";
      const hold = u.q.pins[i] >= 0 && u.stage !== "check";
      b.classList.toggle("tf-switch", move);
      b.classList.toggle("tf-pinned", hold);
      b.classList.toggle("chosen", active);
      b.setAttribute("aria-pressed", String(active));
      b.disabled = u.stage === "check";
      b.title = b.getAttribute("aria-label") + (hold ? " · 试搭固定" : "") + (move ? " · 将换上" : "");
    }
    for (const list of host.querySelectorAll(".tf-options,.tf-strip>div")) {
      const buttons = [...list.querySelectorAll("button")];
      const on = buttons.find((b) => b.classList.contains("active")) || buttons[0];
      for (const button of buttons) button.tabIndex = button === on ? 0 : -1;
    }
  }
  function panel(g, view, state, ui) {
    const s = g.s,
      u = state.fitting,
      parts = preview(g, u),
      look = L.active(s);
    // Pass a distinct array even for the current loadout. View.preview
    // applies the wardrobe automatically when given the live array.
    const visible = u.raw || !look ? parts.slice() : L.wear(s, parts, look);
    const mode = focus(u),
      raw = u.raw;
    const prior = view.inspection?.tailor === mode ? view.inspection : null;
    const crop = prior?.crop?.(),
      angle = u.angle ?? prior?.angle?.();
    const display = ui.paperdoll(s, u.slot, parts, ui.detailTools, caption(g, u), s.tide, false, true);
    ui.title(
      "套装试搭",
      `<div class="display-case armory tailor">${display}
      <section class="gear-list tf-tools">${board(g, u, ui)}</section></div>`,
      true,
    );
    mark(g, u);
    FrostSparringUI.bind(() => ({
      equip: u.stage === "piece" ? u.compare.equip : u.q.equip,
      slot: u.slot,
      label: "套装试搭",
    }));
    view.preview(
      document.getElementById("mannequin"),
      mode >= 0 ? { part: mode } : null,
      visible,
      s.tide,
      angle,
      crop,
    );
    if (view.inspection) view.inspection.tailor = mode;
    u.angle = null;
    const pieces = parts.slice();
    // Redrawing an explanation, a confirmation or a second list of the
    // very same equipment must not upload another copy of the knight.
    u.redraw = () => {
      const host = document.querySelector(".tf-tools");
      if (!host || u.angle !== null || u.raw !== raw || focus(u) !== mode || L.active(s) !== look)
        return false;
      const current = preview(g, u);
      if (!pieces.every((item, i) => current[i] === item)) return false;
      host.innerHTML = board(g, u, ui);
      mark(g, u);
      return true;
    };
  }

  function start(g, state, trial = null) {
    const family = state.family,
      target = T.stock(g.s, family).next;
    const q = trial || T.design(g, { family, target });
    if (!q) return null;
    const slot = q.changes[0]?.slot ?? state.slot;
    return {
      q,
      slot,
      stage: "main",
      page: q.available.count ? 0 : 2,
      old: false,
      raw: state.original,
      ticket: null,
      angle: null,
      zoom: false,
      route: q.available.missing >= 0 ? q.available.missing : slot,
    };
  }
  function mainPage(u, page = u.page) {
    u.stage = "main";
    u.zoom = u.old = false;
    u.page = page;
    u.row = u.compare = null;
  }
  function install(u, plan) {
    if (!plan) return false;
    if (u.q.family !== plan.family) u.route = plan.available.missing >= 0 ? plan.available.missing : u.slot;
    u.q = plan;
    u.automatic = false;
    mainPage(u, u.page);
    return true;
  }
  function inspect(g, u, row) {
    const selected = u.q.selected[row.slot];
    const comparison = T.compareOne(g, u.q, row, row === selected ? u.q.worn[row.slot] : selected);
    if (!comparison) return false;
    if (!u.zoom && row.slot !== u.slot && (row.slot === 8 || u.slot === 8))
      u.angle = row.slot === 8 ? Math.PI : 0;
    u.stage = "piece";
    u.slot = row.slot;
    u.row = row;
    u.old = false;
    u.compare = comparison;
    return true;
  }
  function choose(g, u, cmd, n) {
    const q = u.q,
      pins = q.pins.slice();
    if (cmd === "tailorZoom") {
      u.zoom = !u.zoom;
      return true;
    }
    if (cmd === "tailorPick") {
      if (!range(n, q.all) || q.all[n].slot !== u.slot) return false;
      return inspect(g, u, q.all[n]);
    }
    if (cmd === "tailorTurn") {
      const list = partsFor(q, u.slot),
        at = list.indexOf(u.row);
      if (!Number.isInteger(n) || !n || list.length < 2) return false;
      return inspect(g, u, list[(at + (n % list.length) + list.length) % list.length]);
    }
    if (cmd === "tailorFind") {
      u.route = u.slot;
      mainPage(u, 2);
      return true;
    }
    if (cmd === "tailorRelease" && pins[u.slot] >= 0) {
      pins[u.slot] = -1;
      return install(u, T.design(g, { ...q, pins }));
    }
    if (cmd === "tailorPin" || cmd === "tailorKeep") {
      const row = cmd === "tailorKeep" ? q.worn[u.slot] : u.row;
      if (pins[u.slot] === row.id) return false;
      if (!install(u, T.tailor(g, q, row))) return false;
      u.page = 0;
      return true;
    }
    return false;
  }
  function edit(g, state, u, cmd, n, env) {
    const q = u.q;
    const change = (patch) => install(u, T.design(g, { ...q, ...patch }));
    if (cmd === "tailorFamily" && range(n, A.sets) && n > 0) {
      if (!change({ family: n, target: T.stock(g.s, n).next })) return false;
      state.family = n;
      u.page = u.q.available.count ? 0 : 2;
    } else if (cmd === "tailorGoal" && T.goals.includes(n)) return change({ target: n });
    else if (cmd === "tailorFocus" && range(n, T.styles)) return change({ focus: n });
    else if (cmd === "tailorZone" && Math.abs(n) === 1)
      return change({ zone: (q.zone + n + H.marks.length) % H.marks.length });
    else if (cmd === "tailorFree" && q.held) return change({ pins: T.empty() });
    else if (cmd === "tailorRetry" && q.manual) return change({});
    else if (cmd === "tailorHold" && q.counted) {
      const pins = q.pins.slice();
      for (const v of q.selected) if (v.family === q.family) pins[v.slot] = v.id;
      return install(
        u,
        T.design(
          g,
          { ...q, pins },
          q.selected.map((v) => v.id),
        ),
      );
    } else if (cmd === "tailorActual" && q.changes.length) u.old = !u.old;
    else if (cmd === "tailorPage" && range(n, [0, 1, 2])) u.page = n;
    else if (cmd === "tailorSource" && u.page === 2 && range(n, A.slots)) u.slot = u.route = n;
    else if (cmd === "tailorForge" && u.page === 2) {
      state.slot = u.route;
      state.fitting = null;
    } else if (cmd === "tailorHunt" && u.page === 2) {
      const r = T.route(g, q, u.route);
      const existing = g.s.arsenal.hunt;
      if (!existing && (!r.open || !r.available)) return false;
      const draft = FrostHallmarkUI.draft(g, r.slot);
      if (!existing) {
        draft.zone = r.zone;
        draft.mod = r.mod.id;
      }
      state.fitting = null;
      env.hunt(draft);
    } else if (cmd === "tailorCheck" && q.changes.length) {
      u.stage = "check";
      u.old = false;
    } else return false;
    return true;
  }
  function transition(g, view, state, u, cmd, n, env) {
    if (cmd === "tailorOpen") {
      if (u) return false;
      state.fitting = start(g, state);
      if (!state.fitting) env.say("装备清单变动，请重新打开行装");
      return !!state.fitting;
    }
    if (!u) return false;
    if (cmd === "tailorBack") {
      if (u.stage === "main" || u.ticket) {
        state.slot = u.slot;
        state.fitting = null;
      } else mainPage(u);
      return true;
    }
    if (cmd === "tailorOriginal" && L.active(g.s)) {
      u.raw = !u.raw;
      return true;
    }
    if (u.ticket) {
      if (cmd !== "tailorUndo") return false;
      if (T.undo(g, u.ticket)) {
        view.dress();
        env.save();
        env.chime();
        env.say("已撤销穿戴，装备回到原位");
      } else env.say("装备已变动，无法撤销本次穿戴");
      state.fitting = null;
      return true;
    }
    if (!T.fresh(g, u.q)) {
      state.fitting = null;
      env.say("装备或属性已变动，请重新试搭");
      return true;
    }
    if (u.stage === "check") {
      if (cmd !== "tailorApply") return false;
      const ticket = T.apply(g, u.q);
      if (!ticket) return false;
      u.ticket = ticket;
      view.dress();
      env.save();
      env.chime();
      return true;
    }
    if (cmd === "tailorSwing" && !u.zoom && view.inspection?.replay) {
      const pieces = preview(g, u),
        stats = g.assess(pieces);
      view.inspection.trial = {
        id: A.profile(pieces[0]).skin,
        interval: A.interval(stats, 0, Frost.skills[0].cd),
        wide: g.s.discipline.path[0] === 2,
        beat: stats.balance.beat,
      };
      FrostArmory.cut(view);
      return false;
    }
    if (cmd === "outfit" && range(n, A.slots)) {
      const selected = u.q.selected[n];
      const first = selected.from ? selected : partsFor(u.q, n)[1] || selected;
      return inspect(g, u, first);
    }
    return u.stage === "piece" ? choose(g, u, cmd, n) : edit(g, state, u, cmd, n, env);
  }

  function act(g, view, state, cmd, n, env) {
    if (!T.active(g)) return;
    const host = env.content;
    const previous = state.fitting;
    const y = host.scrollTop,
      panel = host.querySelector(".tf-scroll");
    const inner = panel?.scrollTop || 0;
    const old = previous?.stage;
    const button = document.activeElement?.dataset?.act;
    if (!transition(g, view, state, previous, cmd, n, env)) return;
    const u = state.fitting;
    if (!u?.redraw?.()) env.display();
    host.scrollTop = !u || cmd === "tailorOpen" ? 0 : y;
    const list = host.querySelector(".tf-scroll");
    if (
      list &&
      u?.stage === old &&
      ["tailorActual", "tailorSource", "tailorOriginal", "tailorZoom"].includes(cmd)
    )
      list.scrollTop = inner;
    let aim = button;
    if (!u) aim = cmd === "tailorHunt" ? "markBack" : "tailorOpen";
    else if (cmd === "tailorCheck" || u.ticket) aim = "tailorBack";
    else if (cmd === "tailorOpen") aim = "tailorFamily:" + u.q.family;
    else if (u.stage === "piece" && ["outfit", "tailorPick", "tailorTurn"].includes(cmd))
      aim = "tailorPick:" + u.row.id;
    else if (cmd === "tailorFind") aim = "tailorSource:" + u.route;
    else if (u.stage === "main" && old === "piece") aim = "outfit:" + u.slot;
    else if (cmd === "tailorBack") aim = "tailorCheck";
    const buttons = [...host.querySelectorAll("button:not(:disabled)")];
    const active =
      buttons.find((b) => b.dataset.act === aim) ||
      buttons.find((b) => b.dataset.act === "tailorPage:" + u?.page);
    active?.focus({ preventScroll: true });
    if (list?.contains(active)) {
      const inner = FrostViewport.box(list),
        outer = FrostViewport.box(active);
      if (outer.top < inner.top) list.scrollTop -= inner.top - outer.top;
      else if (outer.bottom > inner.bottom) list.scrollTop += outer.bottom - inner.bottom;
    }
  }

  function key(e, u, dispatch) {
    if (!u || u.stage === "check" || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return false;
    if (e.target?.closest?.("#mannequin,.rotate,.detail-tools")) return false;
    const offset = { ArrowLeft: -1, ArrowRight: 1, PageUp: -perPage, PageDown: perPage }[e.code];
    if (!offset) return false;
    if (u.stage === "piece") {
      if (Math.abs(offset) > 1 && e.target?.closest?.(".tf-scroll")) return false;
      e.preventDefault();
      if (!e.repeat)
        dispatch("tailorTurn:" + (e.shiftKey && Math.abs(offset) === 1 ? offset * perPage : offset));
      return true;
    }
    const row = e.target?.closest?.(".tf-options");
    if (!row || Math.abs(offset) !== 1) return false;
    const buttons = [...row.querySelectorAll("button:not(:disabled)")];
    const at = buttons.indexOf(e.target);
    if (at < 0) return false;
    e.preventDefault();
    const next = buttons[(at + offset + buttons.length) % buttons.length];
    next.focus({ preventScroll: true });
    if (!e.repeat) dispatch(next.dataset.act);
    return true;
  }
  function review(g, state, q) {
    if (!q?.changes.length || !T.fresh(g, q)) return false;
    state.family = q.family;
    const u = start(g, state, q);
    u.stage = "check";
    u.raw = true;
    u.page = 0;
    u.automatic = true;
    state.fitting = u;
    return true;
  }
  return { entry, panel, act, key, review };
})();
