"use strict";
// Tactics stay on this computer. Duration and the optional hunt target
// belong only to this series, so an ordinary F7 always means one encounter.
const FrostSortiesUI = (() => {
  const S = FrostSorties;
  // Window behaviour is a choice for this order, not a combat preference.
  // A series keeps the same identity through the roll call and next room.
  // A single-room pilot is replaced on takeover, reload or a new departure.
  const unattended = new WeakSet(),
    held = new WeakSet();
  function order(g) {
    const b = S.current(g);
    if (b?.phase === "wait") return b;
    const pilot = FrostAutoBattle.current(g);
    if (!pilot) return null;
    return b?.phase === "fight" && b.pilot === pilot ? b : pilot;
  }
  function continues(g) {
    return unattended.has(order(g));
  }
  function apply(g, state) {
    const active = order(g);
    if (!active) return;
    if (state.across) unattended.add(active);
    else unattended.delete(active);
  }
  function paused(g) {
    return held.has(S.current(g));
  }
  function focus(g, scope, active) {
    const b = S.current(g);
    if (b?.phase !== "wait" || unattended.has(b)) return;
    if (active) held.delete(b);
    else held.add(b);
    // The focus event can arrive between pointerdown and click. Keep
    // the existing buttons and keyboard focus intact.
    const label = scope.querySelector("[data-sr-label]");
    if (label) label.textContent = active ? "下一场" : "已暂停";
  }
  function open(g, state) {
    state.across = continues(g);
    state.series = false;
    state.plan = S.copy(S.current(g)?.plan || S.defaults());
  }
  function update(g, state, cmd, n) {
    const p = state.plan;
    if (!p) return false;
    if (cmd === "abSeries") state.series = !state.series;
    else if (cmd === "abCount" && [1, 3, 5].includes(n)) {
      if (n !== 1 && n <= (S.current(g)?.rows.length || 0)) return false;
      p.count = n;
    } else if (cmd === "abStore" && p.count > 1) p.store = !p.store;
    else if (cmd === "abQuality" && p.count > 1 && [0, 2, 3].includes(n)) p.quality = n;
    else if (
      cmd === "abSlot" &&
      p.count > 1 &&
      p.quality &&
      Number.isInteger(n) &&
      n >= -1 &&
      n < Frost.slots.length
    )
      p.slot = n;
    else return false;
    return true;
  }
  function headline(p) {
    return p.quality && p.count > 1
      ? (p.quality === 2 ? "稀有以上" : "传说") + " · " + (Frost.slots[p.slot] || "任意部位")
      : "按场次结束";
  }
  function menu(g, state, btn) {
    const p = state.plan;
    const planned = p.count === 1 ? "仅本场" : p.count + " 场 · " + headline(p);
    const { room, free } = S.reserve(g);
    const hint = state.offer ? `余 ${free} 格 · 需 ${room} 格` : "战斗键接管";
    const scope = `<button class="ab-window" data-act="abWindow" aria-keyshortcuts="P" aria-pressed="${state.across}" aria-label="切窗后继续托管" title="仅本次托管有效。切到另一个窗口且游戏仍可见时继续战斗和连战倒计时。最小化或隐藏标签页时暂停 3D。">${state.across ? "切窗继续" : "切窗暂停"} <kbd>P</kbd></button>`;
    return `<div class="sr-door">${btn("abSeries", "连战 · " + planned + "　R")}<button class="ab-watch" data-act="abWatch" aria-keyshortcuts="F10" aria-pressed="${!!state.watch}" title="收起技能栏与飘字，首领出现时自动跟近。F2 可自行切换视角。">${state.watch ? "观战 · 开" : "观战 · 关"} <kbd>F10</kbd></button>${scope}<small>${hint}</small></div>`;
  }
  function panel(g, state, { title, btn }, group) {
    const p = state.plan;
    const { free, room, locker } = S.reserve(g);
    const b = S.current(g);
    const done = b?.rows.length || 0;
    const single = p.count === 1,
      end = single || p.count <= done + 1;
    const active = !single && p.quality > 0;
    const prefix = done ? "已打 " + done + " 场，" : "含本场，";
    const remaining = end ? "本场后停止" : prefix + "最多再开 " + (p.count - done - 1) + " 场";
    const count = [1, 3, 5]
      .map((i) =>
        group("abCount:" + i, i === 1 ? "仅本场" : i + " 场", p.count === i, i !== 1 && i <= done)
      )
      .join("");
    const quality = [0, 2, 3]
      .map((i) =>
        group("abQuality:" + i, i ? (i === 2 ? "稀有以上" : "传说") : "不限掉落", p.quality === i, single)
      )
      .join("");
    const slots = Frost.slots
      .map((v, i) => group("abSlot:" + i, FrostArmory.icon(i) + v, i === p.slot, !active))
      .join("");
    const stop = active ? "拿到" + headline(p) + "即停" : "背包不足或战败即停";
    title(
      "连战安排　·　" + Frost.zones[g.zone].name + (state.offer ? "　第 " + g.rank + " 阶" : ""),
      `<div class="ab-orders sr-orders">
   <div class="ab-line"><strong>同阶连战</strong><span>${remaining}</span></div>
   <div class="ab-four sr-three">${count}</div>
   <div class="ab-line"><strong>提前收队</strong><span>${stop}</span></div>
   <div class="ab-four sr-three">${quality}</div>
   <div class="ab-four sr-slots">${group("abSlot:-1", "任意部位", p.slot === -1, !active)}${slots}</div>
   <div class="sr-require"><span>背包余 <b>${free}</b> 格　下场需留 ${room} 格　私库余 ${locker} 格</span>
    ${group("abStore", (p.store && !single ? "已开" : "关闭") + " · 缺位时存本轮新装备", p.store, single)}</div>
   <p>胜利后等 ${S.delay} 秒。战败、空间不足、存档失败或接管时停止。<br>${p.store && !single ? "出发前按拾取顺序存入私库，只移出腾位置所需的件数。" : "连战仅本次有效，不自动补装口粮。关闭游戏后停止连战。"}</p>
   <div class="ab-actions">${btn("abSeries", "回战术　R")}${btn("abBack", state.offer ? "回秘境门　Esc" : "取消　Esc")}${btn("abApply", end ? "托管本场　F7" : "连战 " + p.count + " 场　F7", "primary")}</div>
  </div>`
    );
  }
  function key(e, state) {
    if (e.code === "KeyR") return "abSeries";
    if (e.code === "KeyP" && !state.series) return "abWindow";
    if (!state.series) return "";
    if (["Digit1", "Digit3", "Digit5"].includes(e.code)) return "abCount:" + e.code.at(-1);
    if (e.code === "Digit2" || e.code === "Digit4") return "ignore";
    return "";
  }
  function tag(g, label) {
    const b = S.current(g);
    return b && b.phase === "fight" && b.plan.count > b.rows.length
      ? label + " " + (b.rows.length + 1) + "/" + b.plan.count
      : label;
  }
  function reason(g, b) {
    if (b.reason === "goal") {
      const found = b.match;
      return "已取得" + Frost.tiers[found.tier] + Frost.slots[found.slot] + "　·　连战结束";
    }
    return (
      {
        manual: "你已停止连战",
        defeat: "战败，连战停止",
        quota: "预定场次已完成",
        room: "背包需留 " + S.reserve(g).room + " 格，连战停止",
        route: "出战条件已变，连战停止",
        recycle: "本场发生自动分解，连战停止",
        save: "存档失败，连战停止",
        pinned: "拾取清单有标记，连战停止",
      }[b.reason] || "连战结束"
    );
  }
  function receipt(g) {
    const b = S.current(g);
    if (!b || b.phase === "fight") return "";
    const t = S.totals(b);
    const target = Math.max(b.plan.count, b.rows.length);
    const waiting = b.phase === "wait";
    const next = waiting
      ? `<span class="sr-counter"><span data-sr-label>${held.has(b) ? "已暂停" : "下一场"}</span> <b data-sr-time>${Math.ceil(b.left)}</b> 秒</span><button data-act="srStop">停止　F7</button><button data-act="srNext">立即继续</button>`
      : `<b class="sr-reason">${reason(g, b)}</b>`;
    return `<div id="srReceipt" role="status" data-reason="${b.reason || "wait"}" aria-label="本次连战总计">
      <div class="sr-summary"><strong>连战 ${b.rows.length} / ${target}</strong>
      <span>${t.wins} 胜　魂核 ${t.core}　金币 ${t.gold}　留存 ${t.gear} 件　传说 ${t.legends}</span>${b.upcoming.length || b.stored ? `<small>已入库 ${b.stored} 件${b.upcoming.length ? "　下场前再存 " + b.upcoming.length + " 件" : ""}</small>` : ""}</div>
      <div class="sr-end">${next}</div>
      ${waiting ? `<div class="sr-track"><i></i></div>` : ""}
    </div>`;
  }
  function redraw(g, scope) {
    const host = scope.querySelector("#srReceipt");
    if (host) host.outerHTML = receipt(g);
  }
  function stop(g, scope) {
    if (!S.halt(g)) return false;
    redraw(g, scope);
    return true;
  }
  function frame(g, scope, dt) {
    const b = S.current(g);
    if (b?.phase !== "wait" || held.has(b)) return false;
    const host = scope.querySelector('#srReceipt[data-reason="wait"]');
    if (!host) return false;
    const ready = S.tick(g, dt),
      t = host.querySelector("[data-sr-time]");
    const time = String(Math.ceil(b.left));
    if (t.textContent !== time) t.textContent = time;
    host.querySelector(".sr-track i").style.transform = "scaleX(" + Math.max(0, b.left / S.delay) + ")";
    return ready;
  }
  return {
    open,
    update,
    menu,
    panel,
    key,
    tag,
    receipt,
    redraw,
    stop,
    frame,
    apply,
    continues,
    focus,
    paused,
  };
})();
