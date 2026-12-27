"use strict";
// The workshop never creates an item. It inspects the same recipe used by
// the belt, deployed mechanisms and cooldown display.
const FrostGadgetsUI = (() => {
  const G = FrostGadgets;
  const stages = ["图样", "一阶", "二阶", "三阶"];
  const colors = ["#93e6af", "#ffb671", "#83dbff"];
  const notes = [
    ["广域绊锁", "集中破防"],
    ["长时驻守", "短时抗压"],
    ["往返穿透", "遇敌即返"],
  ];
  function state() {
    return { id: 0, from: "", body: false, quote: null };
  }
  function open(g, u, from, id = -1) {
    const a = g.s.gadgets;
    const selected =
      Number.isInteger(id) && G.types[id]
        ? id
        : a.active >= 0
          ? a.active
          : Math.max(0, a.level.findIndex(Boolean));
    Object.assign(u, state(), { id: selected, from });
  }
  // Etched stamps repeat the actual silhouette on the small combat key.
  function icon(id) {
    const parts = [
      '<path d="M12 5C3 9 2 28 16 33L9 23l6 2-6-9 6 3Zm16 0c9 4 10 23-4 28l7-10-6 2 6-9-6 3Z"/><path d="M20 9v18m-6-7 6-5 6 5m-10 4 4-3 4 3"/><circle cx="20" cy="30" r="3"/>',
      '<path d="m20 3 14 9-2 15-12 10L8 27 6 12Zm0 5L11 14l1 10 8 7 8-7 1-10Z"/><path d="M20 12c4 7-1 7 2 9l3-4c3 10-4 11-5 11-4 0-8-6-4-10l2 3c-1-4 2-6 2-9Z" fill="currentColor"/>',
      '<path d="M4 23C1 9 14-1 27 6 16 4 9 12 14 20l-2 7Zm32-6c3 14-10 24-23 17 11 2 18-6 13-14l2-7Z"/><path d="m20 10 2.5 7.5L30 20l-7.5 2.5L20 30l-2.5-7.5L10 20l7.5-2.5Z" fill="currentColor" stroke="none"/>',
    ];
    return `<svg aria-hidden="true" viewBox="0 0 40 40" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" style="color:${colors[id]}">${parts[id]}</svg>`;
  }
  function tabs(a, selected) {
    return `<div class="gw-tabs" role="group" aria-label="选择机关">${G.types
      .map((t, id) => {
        const acquired = !!a.level[id],
          worn = a.active === id;
        return `<button style="--gw-hue:${colors[id]}" data-act="gearworksPick:${id}" aria-pressed="${selected === id}">
        ${icon(id)}<strong>${t.name}</strong>
        <small>${t.route} · ${worn ? "已携带" : acquired ? stages[a.level[id]] : "未获得"}</small></button>`;
      })
      .join("")}</div>`;
  }
  function line(label, value) {
    return `<span class="gw-pair"><span>${label}</span><b>${value}</b></span>`;
  }
  const percent = (v) => Math.round(100 * v) + "%";
  function settings(g, id, k) {
    const a = g.s.gadgets,
      lvl = a.level[id],
      t = G.types[id];
    const p = G.recipe(id, Math.max(k ? 2 : 1, lvl), k);
    const damage = (v) => Math.round(v * g.attributes.attack);
    const active = k === a.style[id],
      disabled = lvl < 2;
    let data;
    if (id === 0) {
      data =
        line("触发 / 波及半径", p.trigger + " / " + p.radius + " 米") +
        line("绊锁时间", p.lock + " 秒") +
        line("物伤 / 冲击", damage(p.power) + " / " + p.pressure + " 倍");
    } else if (id === 1) {
      data =
        line("保护半径", p.radius + " 米") +
        line("持续时间", p.life + " 秒") +
        line("分摊伤害", p.reduction + "%");
    } else {
      data =
        line("射程", p.reach + " 米") +
        line("每程命中", p.targets + " 人") +
        line("去 / 回物伤", damage(p.power) + " / " + damage(p.returning));
    }
    const tag = active ? (lvl ? "现用" : "初始") : disabled ? "二阶可换" : "切换";
    return `<button class="gw-style" data-act="gearworksTune:${k}" ${disabled ? "disabled" : ""}
      aria-pressed="${active}" title="${id === 0 ? "物伤为攻击的 " + percent(p.power) : id === 1 ? "只分摊实际受到的伤害" : "每段分别造成 " + percent(p.power) + " 和 " + percent(p.returning) + " 攻击，冲击 " + p.pressure + " 倍"}">
      <span class="gw-label"><strong>${t.modes[k]}</strong> · ${notes[id][k]}<em>${tag}</em></span>
      ${data}
    </button>`;
  }
  function stats(g, u, hot) {
    const id = u.id,
      t = G.types[id],
      level = g.s.gadgets.level[id];
    const p = G.recipe(id, Math.max(1, level), g.s.gadgets.style[id]);
    const extra =
      id === 0
        ? `可投 ${p.reach} 米 · 待机 ${p.life} 秒`
        : id === 1
          ? `吸收上限 ${Math.round((g.attributes.hp * p.capacity) / 100)} · 生命的 ${p.capacity}%`
          : `飞速 ${p.speed} 米/秒 · 折返停顿 ${G.pause} 秒`;
    return `<div class="gw-sheet">
      <div class="gw-line"><strong>${t.kind}　·　${stages[level]}</strong>
        <span><kbd>${hot(18)}</kbd> ${id === 1 ? "原地架设" : "按住瞄准"}　冷却 ${p.reload} 秒</span>
      </div>
      <p>${t.tactic}</p>
      <small>${extra}</small>
    </div>
    <div class="gw-styles" role="group" aria-label="更换结构">${settings(g, id, 0)}${settings(g, id, 1)}</div>
    <div class="gw-talent${p.mastered ? " mastered" : ""}">
      <strong>${p.mastered ? "已精制" : "三阶"} · ${t.mastery}</strong><span>${t.note}</span>
    </div>`;
  }
  function price(g, u, resource) {
    const id = u.id,
      level = g.s.gadgets.level[id],
      need = G.cost(id, level);
    if (!need) return "";
    return `<div class="gw-price" aria-label="改造材料">${need
      .map((n, i) => {
        if (!n) return "";
        const lack = n > g.s.stock[i];
        return `<span class="${lack ? "warning" : ""}" data-mat="${i}" title="现有 ${g.s.stock[i]}">${resource(i)}${Frost.resources[i]} <b>${n}</b></span>`;
      })
      .join("")}</div>`;
  }
  function payable(g, id) {
    const need = G.cost(id, g.s.gadgets.level[id]);
    return !!need && need.every((n, i) => g.s.stock[i] >= n);
  }
  function controls(g, u, btn, resource) {
    const id = u.id,
      t = G.types[id],
      a = g.s.gadgets,
      lvl = a.level[id],
      worn = a.active === id;
    const back = btn("gearworksBack", u.quote ? "取消" : "返回");
    if (!lvl) {
      const town = FrostPostroad.districts[id].town;
      return `<section class="gw-order"><div class="gw-line"><span>护送灯车穿过${t.route}，抵达${town}后获得。</span>
         <div>${back}${btn("gearworksRoad", "北境驿路", "cta")}</div></div></section>`;
    }
    const wear = btn("gearworksCarry:" + (worn ? -1 : id), worn ? "卸下" : "携带", worn ? "" : "cta");
    if (lvl === 3) {
      return `<section class="gw-order"><div class="gw-line"><span>已精制 · 回城可免费切换两种结构</span>
        <div>${back}${wear}</div></div></section>`;
    }
    const effect = lvl === 1 ? "解锁" + t.modes[1] + "，回城可免费切换" : "获得" + t.mastery;
    const heading = u.quote ? "确认消耗以下材料" : "升至" + stages[lvl + 1] + " · " + effect;
    return `<section class="gw-order${u.quote ? " gw-ask" : ""}">
       <div class="gw-order-title"><strong>${heading}</strong></div>
       <div class="gw-line">${price(g, u, resource)}
        <div>${back}${btn(u.quote ? "gearworksConfirm:" + lvl : "gearworksUpgrade", u.quote ? "确认改造" : "改造", u.quote ? "cta gw-pay" : "gw-pay", !payable(g, id))}
        ${u.quote ? "" : wear}</div></div></section>`;
  }
  function guide(g, u) {
    const id = u.id,
      lvl = g.s.gadgets.level[id];
    if (u.quote) return "只改造所选机关，保留当前结构与携带状态。";
    if (lvl > 0 && lvl < 3 && !payable(g, id)) {
      const needed = G.cost(id, lvl)
        .map((n, i) => (n > g.s.stock[i] ? Frost.resources[i] + " " + (n - g.s.stock[i]) : ""))
        .filter(Boolean);
      return "还差 " + needed.join("、") + "。横版远征产出铁矿与符文，三维首领掉落魂核。";
    }
    if (!lvl) return "图样可预览。首次送达后，到这里选择携带。";
    if (id === 1) return "护阵分摊护盾未能抵消的伤害，离开阵地后无法继续吸收。";
    return "点按速发，按住瞄准，松开发射，右键取消。物伤按当前攻击估算。";
  }
  function supply(g, u) {
    const status = document.querySelector(".gearworks .gw-help");
    if (!status) return;
    status.textContent = guide(g, u);
    const id = u.id,
      need = G.cost(id, g.s.gadgets.level[id]);
    if (!need) return;
    for (const span of document.querySelectorAll(".gearworks [data-mat]")) {
      const i = Number(span.dataset.mat);
      span.title = "现有 " + g.s.stock[i];
      span.classList.toggle("warning", g.s.stock[i] < need[i]);
    }
    const button = document.querySelector(".gearworks .gw-pay");
    if (button) button.disabled = !payable(g, id);
  }
  function panel(g, view, u, { title, btn, hot, detailTools, resource }) {
    const s = g.s,
      id = u.id,
      t = G.types[id],
      a = s.gadgets;
    const p = G.recipe(id, Math.max(1, a.level[id]), a.style[id]);
    const signature = id + ":" + Number(u.body);
    const crop = view.inspection?.gearwork === signature ? view.inspection.crop() : undefined;
    const text = !a.level[id] ? "图样预览" : a.active === id ? "已携带" : "未携带";
    title(
      "随身机关",
      `<div class="display-case gearworks" style="--gw-hue:${colors[id]}">
      <section class="showpiece">
        ${detailTools}
        <div class="gw-caption"><b>${t.name}</b> · ${text}</div>
        <canvas id="gearBench" width="912" height="912" tabindex="0" aria-label="三维机关预览，拖动或按方向键旋转"></canvas>
        <div class="gw-tools">
          <button data-act="spin:-1" aria-label="向左旋转">↶</button>
          ${btn("gearworksDemo", "运转演示")}
          ${btn("gearworksBody", u.body ? "查看机关" : "试背")}
          <button data-act="spin:1" aria-label="向右旋转">↷</button>
        </div>
      </section>
      <section class="gw-data">
        ${tabs(a, id)}
        ${stats(g, u, hot)}
        ${controls(g, u, btn, resource)}
        <small role="status" class="gw-help">${guide(g, u)}</small>
      </section>
    </div>`,
      true,
    );
    const angle = crop?.angle ?? (u.body ? 2.67 : -0.284);
    view.preview(
      document.getElementById("gearBench"),
      u.body ? { carrier: p } : { gearwork: p },
      s.equip,
      s.tide,
      angle,
      crop,
    );
    if (view.inspection) view.inspection.gearwork = signature;
  }
  function act(g, view, u, cmd, n, { save, say, chime, display, back, show }) {
    if (!g.town || g.result || !G.valid(g.s)) return;
    const a = g.s.gadgets,
      id = u.id;
    let changed = false,
      focus = document.activeElement?.dataset.act;
    switch (cmd) {
      case "gearworksBack":
        if (!u.quote) return back();
        focus = "gearworksUpgrade";
        u.quote = null;
        break;
      case "gearworksRoad":
        return show("depot", u.id);
      case "gearworksPick":
        if (!Number.isInteger(n) || !G.types[n]) return;
        u.id = n;
        u.quote = null;
        focus = "gearworksPick:" + n;
        break;
      case "gearworksBody":
        u.body = !u.body;
        break;
      case "gearworksDemo":
        if (u.body) {
          u.body = false;
          display();
        }
        view.inspection?.replay((progress) => ({ progress }), 2.24);
        return;
      case "gearworksUpgrade":
        if (!payable(g, id)) return;
        u.quote = { id, level: a.level[id] };
        focus = "gearworksBack";
        break;
      case "gearworksConfirm":
        if (u.quote?.id !== id || u.quote?.level !== n || !G.upgrade(g, id, n)) return;
        focus = "gearworksPick:" + id;
        say(G.types[id].name + " · " + (n === 1 ? "可切换结构" : "已精制"));
        changed = true;
        break;
      case "gearworksTune":
        if (u.quote || !G.tune(g, id, n)) return;
        changed = true;
        break;
      case "gearworksCarry":
        if (u.quote || (n !== id && (n !== -1 || a.active !== id)) || !G.carry(g, n)) return;
        say((n < 0 ? "已卸下" : "已携带") + " · " + G.types[id].name);
        focus = "gearworksCarry:" + (n < 0 ? id : -1);
        changed = true;
        break;
      default:
        return;
    }
    if (changed) {
      u.quote = null;
      if (cmd === "gearworksCarry" || a.active === id) view.dress();
      save();
      chime();
    }
    display();
    if (focus) {
      const button = Array.from(document.querySelectorAll(".gearworks button")).find(
        (el) => el.dataset.act === focus,
      );
      button?.focus({ preventScroll: true });
    }
  }
  function key(e, u, dispatch) {
    if (e.target?.id === "gearBench" || e.altKey || e.ctrlKey || e.metaKey || u.quote) return false;
    const delta = e.code === "ArrowLeft" ? -1 : e.code === "ArrowRight" ? 1 : 0;
    if (!delta) return false;
    e.preventDefault();
    dispatch("gearworksPick:" + ((u.id + 3 + delta) % 3));
    return true;
  }
  function hud(g, button, hot) {
    const u = g.gadget;
    button.hidden = !u || g.town || !!g.practice || !!g.result;
    if (button.hidden) return;
    const p = u.p,
      id = p.id,
      t = G.types[id],
      a = u.action,
      left = G.remaining(g);
    const key = hot(18),
      signature = [id, p.level, p.style, key].join(":");
    if (button.dataset.device !== signature) {
      button.dataset.device = signature;
      button.style.setProperty("--gw-hue", colors[id]);
      button.innerHTML = `${icon(id)}<kbd data-keycap="18">${key}</kbd><b>${t.name}</b><small></small><i></i>`;
      button.title =
        t.name +
        " · " +
        t.modes[p.style] +
        "　" +
        key +
        " 使用\n" +
        t.tactic +
        (id === 1 ? "" : "\n点按速发，按住瞄准，松开发射，右键取消。");
    }
    const ready = G.ready(g) && !u.aim,
      secondary = G.alternate(g);
    button.classList.toggle("gw-long", key.length > 1 || id === 1);
    const cue = u.aim
      ? u.aim.guide?.blocked
        ? "有遮挡"
        : "瞄准中"
      : secondary === "recall"
        ? "可折返"
        : secondary === "snap"
          ? p.mastered && a.age - a.armed >= 1.2
            ? "伏击收索"
            : "可收索"
          : !a
            ? left > 0
              ? left.toFixed(1) + " 秒"
              : ready
                ? "可用"
                : "待战"
            : id === 0
              ? a.sprung >= 0
                ? "已触发"
                : a.age < a.armed
                  ? "布设"
                  : p.mastered && a.age - a.armed >= 1.2
                    ? "伏击"
                    : "待发"
              : id === 1
                ? !a.left
                  ? "耗尽"
                  : G.cover(g) > 0
                    ? "护阵 " + a.left
                    : "阵外"
                : a.retired >= 0
                  ? "收束"
                  : a.back
                    ? "返程"
                    : a.turn >= 0
                      ? "折返"
                      : "去程";
    button.disabled = !ready && !secondary;
    button.classList.toggle("gw-ready", !button.disabled);
    button.classList.toggle("gw-again", !!secondary);
    button.classList.toggle("gw-live", !!a || !!u.aim);
    button.classList.toggle("gw-aim", !!u.aim);
    button.classList.toggle("gw-blocked", !!u.aim?.guide?.blocked);
    const status = button.querySelector("small");
    if (status.textContent !== cue) {
      status.textContent = cue;
      button.setAttribute("aria-label", t.name + " · " + key + " · " + cue);
    }
    const value = a && id === 1 ? a.left / a.capacity : 1 - left / p.reload;
    button.querySelector("i").style.width = Math.max(0, Math.min(100, value * 100)) + "%";
  }
  return { state, open, panel, act, key, hud, supply, icon, stages, notes };
})();
