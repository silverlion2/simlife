"use strict";
// Preferences belong to the current computer. An active order is never
// restored on reload or sent to another character through a copied save.
const FrostAutoBattleUI = (() => {
  const A = FrostAutoBattle;
  const crests = [
    "M16 2 27 7v9q0 7-11 14Q5 23 5 16V7Z M16 7v17M10 13h12m-10 6 4-6 4 6",
    "M5 27 23 9l5-5-1 7-14 13M7 17l8 8M5 6l6 1 6 7-4 4-7-7ZM19 20l8 7m-2-10-9 9",
    "m18 2-12 16h8l-2 12 14-17h-9Z M7 6 4 10m21 16 3-5M8 24 6 22m18-16 2 3",
    "m5 6 9 10-9 10M13 6l9 10-9 10M21 6l9 10-9 10",
  ];
  function create(storageKey, $) {
    let options = A.defaults();
    try {
      options = A.settings(JSON.parse(localStorage.getItem(storageKey)));
    } catch {}
    const director = FrostSpectator.controller(storageKey + ".watch", $);
    return { storageKey, options, director, draft: null };
  }
  function open(g, state, gate) {
    FrostRehearsalUI.reset(state);
    state.offer = null;
    state.cargo = null;
    state.risk = false;
    if (gate) {
      const selected = [gate.zone, 0, 1, 2].find(
        (i) => Number.isInteger(i) && i >= 0 && i < 3 && g.accessible(i, gate.rank)
      );
      const offer = FrostSorties.offer(g, selected, gate.rank);
      if (!offer) return false;
      state.offer = offer;
    } else if (!A.available(g)) return false;
    FrostSortiesUI.open(g, state);
    state.watch = state.director.enabled();
    state.draft = A.settings(A.current(g)?.options || state.options);
    return true;
  }
  function returnToGate(state) {
    FrostRehearsalUI.reset(state);
    const gate = state.offer;
    state.offer = null;
    state.cargo = null;
    state.risk = false;
    return gate;
  }
  function depart(g, state, stow = false) {
    const o = state.offer;
    if (!FrostSorties.validOffer(g, o)) return "stale";
    const { room, free } = FrostSorties.reserve(o);
    if (free < room && !state.risk) {
      state.risk = true;
      state.cargo = FrostSorties.packing(o);
      return "review";
    }
    const ok = stow
      ? state.risk && FrostSorties.launchPacked(g, o, state.draft, state.plan, state.cargo)
      : FrostSorties.launch(g, o, state.draft, state.plan, state.risk);
    if (!ok) return "stale";
    returnToGate(state);
    return "started";
  }
  function warning(g, state, { title, btn }) {
    const { room, free, locker } = FrostSorties.reserve(g);
    const need = room - free;
    const manifest = state.cargo?.indices;
    const note =
      locker < need
        ? `私库还差 ${need - locker} 格，无法一次寄存。`
        : "可寄存的装备不足。锁定、配装、已铸魂和带战徽的装备会保留。";
    const proposal = !manifest
      ? `<p>留出 ${need} 格就能带回本场所有装备。私库还剩 ${locker} 格。<br>${note}<br>直接出发可能自动分解背包装不下的新旧装备。</p>`
      : `<div class="ab-ship">
      <div><b>建议寄存 ${need} 件</b><span>按品质从低到高　·　私库剩 ${locker} 格</span></div>
      <ol>${manifest
        .map((i) => {
          const p = g.bag[i];
          return `<li data-slot="${i}" data-tier="${p.tier}"><small>背包 ${i + 1}</small>${FrostArmory.icon(p, g.s.tide)}<strong>${Frost.tiers[p.tier]}</strong><span title="${Frost.gearName(p)}">${Frost.gearName(p)}</span></li>`;
        })
        .join("")}</ol>
      <p>只寄存上列装备，跳过锁定、配装、已铸魂和带战徽的装备。<br>不寄存直接出发，背包装满后可能自动分解新旧装备。</p>
      </div>`;
    title(
      "出发前整理　·　" + Frost.zones[g.zone].name,
      `<div class="ab-orders ab-risk">
      <div class="ab-line"><strong>背包可能放不下本场掉落</strong><span>余 ${free} 格　·　最多 ${room} 件</span></div>
      ${proposal}
      <div class="ab-actions${manifest ? " ab-ready" : ""}">${btn("abEdit", "返回调整　Esc")}${btn("abBag", "整理背包", manifest ? "" : "primary")}${btn("abApply", "直接出发　F7")}${manifest ? btn("abStow", "寄存并出发　V", "primary") : ""}</div>
    </div>`
    );
  }
  function save(state) {
    const saved = state.director.preference(state.watch);
    state.options = A.settings(state.draft);
    try {
      localStorage.setItem(state.storageKey, JSON.stringify(state.options));
      return saved;
    } catch {
      return false;
    }
  }
  function update(g, state, cmd, value) {
    const p = state.draft;
    if (!p) return false;
    if (state.risk) {
      if (cmd !== "abEdit") return false;
      state.risk = false;
      state.cargo = null;
      return true;
    }
    if (cmd === "abZone" && state.offer) {
      const o = FrostSorties.offer(g, Number(value), state.offer.rank);
      if (!o) return false;
      state.offer = o;
      return true;
    }
    if (FrostSortiesUI.update(g, state, cmd, Number(value))) return true;
    g = state.offer || g;
    if (cmd === "abMode" && A.modes[value]) p.mode = value;
    else if (cmd === "abPot" && A.medicine[value] != null) p.medicine = value;
    else if (cmd === "abWatch" && !state.series) state.watch = !state.watch;
    else if (cmd === "abWindow" && !state.series) state.across = !state.across;
    else if (cmd === "abReset") {
      state.across = false;
      state.watch = false;
      state.draft = A.defaults();
      state.plan = FrostSorties.defaults();
    } else if (cmd === "abFlag" && ["dodge", "guard", "aid", "light"].includes(value)) {
      if ((value === "light" && !g.kindling) || (value === "aid" && !g.s.saga.ship)) return false;
      p[value] = !p[value];
    } else return false;
    return true;
  }
  function panel(world, state, { title, btn }) {
    if (state.test) return FrostRehearsalUI.panel(state, { title, btn });
    const gate = state.offer;
    const g = gate || world;
    if (gate && state.risk) return warning(g, state, { title, btn });
    const p = state.draft,
      s = A.current(g),
      a = g.attributes;
    const group = (cmd, inner, active, disabled = false) =>
      `<button data-act="${cmd}" aria-pressed="${active && !disabled}"${disabled ? " disabled" : ""}>${inner}</button>`;
    if (state.series) return FrostSortiesUI.panel(g, state, { title, btn }, group);
    const places = gate
      ? `<div class="ab-four sr-three ab-gates" role="group" aria-label="主线秘境">${Frost.zones
          .slice(0, 3)
          .map((z, i) => group("abZone:" + i, z.name, i === gate.zone, !world.accessible(i, gate.rank)))
          .join("")}</div>`
      : "";
    const flags = [
      ["guard", "迎面架挡", "近战与飞弹"],
      ["dodge", "疾步闪避", "避开地面预警"],
      ["light", "引路双灯", g.kindling ? FrostKindling.titles[g.zone] : "本场无灯", !g.kindling],
      [
        "aid",
        "船队支援",
        !g.s.saga.ship
          ? "尚未造船"
          : g.s.tide.sailing || g.s.route === 3
            ? "低血量时救援"
            : "信号充满即呼叫",
        !g.s.saga.ship,
      ],
    ];
    const stamp = s
      ? `已托管 ${Math.floor(g.time - s.since)} 秒　架挡 ${s.raised}　闪避 ${s.dodged}　饮药 ${s.potions}`
      : state.plan.count > 1
        ? "本次连战 " + state.plan.count + " 场"
        : "只执行本场，结算后停止";
    const threshold = p.medicine
      ? "生命 ≤ " + Math.floor(a.hp * A.medicine[p.medicine]) + " 时饮用"
      : "留给自己使用";
    title(
      gate
        ? "托管出发　·　" + (g.kindling ? "循灯" : "速战") + "　第 " + gate.rank + " 阶"
        : "战斗托管　·　" + Frost.zones[g.zone].name,
      `<div class="ab-orders">
      ${places || `<div class="ab-line"><strong>战术</strong><span>${stamp}</span></div>`}
      <div class="ab-four ab-modes">${A.modes.map(({ name }, i) => group("abMode:" + i, `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${crests[i]}"/></svg>${name}<kbd>${i + 1}</kbd>`, p.mode === i)).join("")}</div>
      <div class="ab-help${gate ? " rh-open" : ""}"><span>${A.modes[p.mode].help}</span>${gate ? `<button data-act="abTry" title="用当前装备试打四种战术，比较胜场、用时、最低生命和饮药。不会消耗物资。" aria-keyshortcuts="C">试战择策 <kbd>C</kbd></button>` : ""}</div>
      <div class="ab-four ab-flags">${flags.map(([id, label, note, locked]) => group("abFlag:" + id, `<i aria-hidden="true"></i>${label}<small>${note}</small>`, p[id], locked)).join("")}</div>
      <div class="ab-line"><strong>随身血瓶 × ${g.h.pots}</strong><span>${threshold}</span></div>
      <div class="ab-four">${A.medicine.map((x, i) => group("abPot:" + i, x ? Math.round(x * 100) + "%" : "不饮药", p.medicine === i)).join("")}</div>
      ${FrostSortiesUI.menu(g, state, btn)}
      <div class="ab-actions">${btn("abReset", "恢复默认")}${btn("abBack", gate ? "回秘境门　Esc" : "取消　Esc")}${btn("abApply", state.plan.count > 1 ? "连战 " + state.plan.count + " 场　F7" : gate ? "出发并托管　F7" : s ? "更新并继续　F7" : "保存并托管　F7", "primary")}</div>
    </div>`
    );
  }
  function key(e, act, state, g) {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return false;
    if (FrostRehearsalUI.key(e, state, act)) return true;
    if (state.risk && state.cargo && e.code === "KeyV") {
      e.preventDefault();
      if (!e.repeat) act("abStow");
      return true;
    }
    if (state.risk && !["F7", "F8", "Escape"].includes(e.code)) return false;
    if (state.offer && !state.series && ["ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
      const step = e.code === "ArrowLeft" ? -1 : 1;
      for (let n = 1; n < 3; n++) {
        const i = (state.offer.zone + n * step + 3) % 3;
        if (g.accessible(i, state.offer.rank)) {
          act("abZone:" + i);
          break;
        }
      }
      return true;
    }
    const cmd =
      FrostSortiesUI.key(e, state) ||
      {
        F10: state.series ? "ignore" : "abWatch",
        F7: "abApply",
        F8: "abBack",
        Escape: "abBack",
        Digit1: "abMode:0",
        Digit2: "abMode:1",
        Digit3: "abMode:2",
        Digit4: "abMode:3",
      }[e.code];
    if (!cmd) return false;
    e.preventDefault();
    if (!e.repeat && cmd !== "ignore") act(cmd);
    return true;
  }
  function hud(g, $) {
    const root = $("#battleAssist"),
      enabled = A.available(g);
    if (root.hidden === enabled) root.hidden = !enabled;
    if (!enabled) {
      A.current(g);
      return;
    }
    const s = A.current(g);
    const main = $("#autoBattle"),
      order = $("#battleOrder");
    const value = !!s;
    if (main.getAttribute("aria-pressed") !== String(value)) {
      main.setAttribute("aria-pressed", String(value));
      main.title = value ? "停止本场托管　F7" : "托管本场战斗　F7";
      main.querySelector("b").textContent = value ? "接管" : "托管";
    }
    if (order.hidden === value) order.hidden = !value;
    const plan = $("#battlePlan b");
    const name = s ? FrostSortiesUI.tag(g, A.modes[s.options.mode].name) : "战术";
    if (plan.textContent !== name) plan.textContent = name;
    if (s) {
      const label = s.label;
      if (order.textContent !== label) order.textContent = label;
    }
  }
  function seconds(ms) {
    return ms > 0 && ms < 100 ? "不足 0.1 秒" : (ms / 1000).toFixed(1) + " 秒";
  }
  function counters(o) {
    return `架挡 ${o.raised}　闪避 ${o.dodged}　饮药 ${o.potions}　支援 ${o.signals}`;
  }
  function receipt(g) {
    const o = FrostOrderLog.receipt(g);
    if (!o) return "";
    const time = seconds(FrostOrderLog.total(o));
    return `<div class="ab-receipt"><b>本场托管　${time}</b><span>${counters(o)}</span><small>回港按 F9 比较战术用时</small></div>`;
  }
  function usages(r, caption) {
    const o = r.orders;
    if (!o) return `<div class="ab-log-empty">${caption}　无托管记录</div>`;
    const auto = FrostOrderLog.total(o);
    const rows = [...o.ms, r.ms - auto]
      .map((ms, i) => ({
        ms,
        i,
        name: A.modes[i]?.name || "未托管",
      }))
      .filter((x) => x.ms > 0);
    const switched = o.taken ? `接管 ${o.taken} 次　末次在 ${seconds(o.last)}` : "";
    return `<div class="ab-run">
    <div class="ab-log-title"><b>${caption}　托管 ${seconds(auto)}</b><span>${switched}</span></div>
    <div class="ab-time" aria-hidden="true">${rows.map((x) => `<i data-mode="${x.i}" style="flex:${x.ms}"></i>`).join("")}</div>
    <div class="ab-split">${rows.map((x) => `<span data-mode="${x.i}">${x.name} ${seconds(x.ms)}</span>`).join("")}</div>
    <div class="ab-counts">${counters(o)}</div>
    </div>`;
  }
  function history(r, b) {
    if (!r.orders && !b?.orders) return "";
    return `<section class="ab-log" aria-label="战术用时">
      <div class="ab-log-top"><strong>战术用时</strong><span>按时长占比　·　架挡记出手次数</span></div>
      ${usages(r, "本场")}${b ? usages(b, "对照") : ""}
    </section>`;
  }
  return { create, open, save, update, panel, key, hud, receipt, history, returnToGate, depart };
})();
