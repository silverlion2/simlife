"use strict";
// Reuse the rebindable world interaction button. It must be released
// completely on retreat, including the transient icon and progress lines.
const FrostReliefUI = (() => {
  const R = typeof module !== "undefined" ? require("./relief") : FrostRelief;
  const names = ["西闸", "中闸", "东闸"];
  const stamps = [
    "M0 12V-7M0 7Q-9 5 -8 -1Q-2 -1 0 7M0 7Q9 5 8 -1Q2 -1 0 7M0 1Q-8 -1 -7 -7Q-1 -6 0 1M0 1Q8 -1 7 -7Q1 -6 0 1M0 -4Q-4 -8 0 -13Q4 -8 0 -4",
    "M-8 -5L-3 -10L7 0L2 5ZM-2 1L-10 9L-7 12L1 4M4 3L8 -1L11 2L7 6Z",
    "M-7 -5H7L6 8H-6ZM-8 -5L0 -10L8 -5M-8 10H8M0 -10V-13M0 5Q-4 3 0 -2Q4 3 0 5Z",
  ];
  const ink = R.colors.map((c) => "#" + c.toString(16).padStart(6, "0"));
  const icons = [];
  function mini(ctx, g, point) {
    const c = g.siege.relief.cart;
    if (!c) return;
    const [x, y] = point(c);
    const top = point({ x: c.x, z: R.start })[1], end = point({ x: c.x, z: c.goal })[1];
    const live = c.outcome === "moving", lost = c.outcome === "lost";
    const fill = ink[c.load], danger = lost || c.hit > 0 || !!c.blocker;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = ctx.lineJoin = "round";
    // Completed and upcoming stretches share the gate's projected
    // lane. An unescorted cart can be found from the shoulder camera.
    ctx.strokeStyle = fill;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, top - y);
    ctx.lineTo(0, 0);
    ctx.stroke();
    if (live) {
      ctx.strokeStyle = "#ffefccca";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 9]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, end - y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = R.near(g, c) ? "#81ffd8ce" : "#ffeca376";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, point({ x: R.rules.radius, z: 0 })[0], 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = "#121d23";
    ctx.strokeStyle = danger ? "#ff7857" : live ? fill : "#83ffd8";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 2.65;
    const i = live ? c.load : lost ? 3 : 4;
    icons[i] ??= new Path2D(live ? stamps[i] : lost ? "M-6 -6L6 6M-6 6L6 -6" : "M-7 0L-2 5L7 -5");
    ctx.stroke(icons[i]);
    ctx.restore();
  }
  function guidance(g, key) {
    const c = g.siege.relief.cart;
    if (c.outcome === "lost") return c.reason + "　守住余闸";
    if (c.outcome === "arrived") return ["粮车入关", "工车入关", "灯车入关"][c.load] + "　继续守闸";
    if (g.intro > 0) return "靠近护车　" + key + " 冲刺";
    if (c.sprint > 0) return "冲刺中　" + c.sprint.toFixed(1) + " 秒";
    if (!R.near(g, c)) return "距车 " + R.distance(g.h, c).toFixed(1) + " 米　靠近护送";
    const action = c.cooldown > 0 ? c.cooldown.toFixed(1) + " 秒" : key + " 冲刺";
    if (c.blocker?.kind === 2) return "先击退巨螯";
    if (c.hit > 0 || c.blocker) return "受阻　" + action;
    return (c.repair ? "修车中　" : "护送中　") + action;
  }
  function order(g, view, el, key) {
    const q = g.siege?.relief, c = q?.cart;
    if (g.result || !c) {
      if (el.dataset.relief) {
        el.hidden = true;
        for (const k of ["relief", "wagon", "cargo"]) delete el.dataset[k];
        for (const k of ["aria-label", "aria-disabled", "title"]) el.removeAttribute(k);
        el.style.removeProperty("--distance");
        el.querySelector("[data-cart-icon]")?.remove();
        el.querySelector("#lightBearing").style.visibility = "";
      }
      return;
    }
    el.hidden = false;
    const live = c.outcome === "moving";
    const bearing = el.querySelector("#lightBearing"), bar = el.querySelector("i");
    if (el.dataset.cargo !== String(c.load)) {
      el.dataset.cargo = String(c.load);
      let icon = el.querySelector("[data-cart-icon]");
      if (!icon) {
        icon = document.createElementNS("http://www.w3.org/2000/svg", "path");
        icon.setAttribute("data-cart-icon", "");
        icon.setAttribute("stroke", "currentColor");
        icon.setAttribute("stroke-width", "1.69");
        icon.setAttribute("stroke-linejoin", "round");
        icon.setAttribute("stroke-linecap", "round");
        bearing.parentNode.insertBefore(icon, bearing);
      }
      icon.setAttribute("d", stamps[c.load]);
    }
    const state = !live ? c.outcome : c.hit || c.blocker ? "danger" : R.near(g, c) ? "guard" : "travel";
    if (el.dataset.relief !== state) el.dataset.relief = state;
    const title = names[c.lane] + " · " + R.names[c.load];
    const note = guidance(g, key), saved = q.saved + "/3";
    for (const [selector, value] of [["strong", title], ["b", saved], ["span", note]]) {
      const part = el.querySelector(selector);
      if (part.textContent !== value) part.textContent = value;
    }
    const status = live
      ? "耐久 " + c.hp + "/" + c.max + "　余 " + Math.ceil(c.goal - c.z) + " 米"
      : (c.outcome === "lost" ? "失陷" : "送达") + "　护送两车守两闸";
    if (el.dataset.wagon !== status) el.dataset.wagon = status;
    bearing.style.visibility = live ? "visible" : "hidden";
    if (live) {
      const m = view?.camera?.matrixWorld?.elements;
      const heading = m ? -Math.atan2(m[2], m[0]) : 0;
      const angle = heading + Math.PI - Math.atan2(c.x - g.h.x, c.z - g.h.z);
      bearing.style.transform = "rotate(" + Math.round(180 * angle / Math.PI) + "deg)";
    }
    el.style.setProperty("--distance", (100 * c.moved / (c.goal - R.start)).toFixed(1) + "%");
    bar.style.transform = "scaleX(" + c.hp / c.max + ")";
    const r = R.rules, goal = "至少送达两车并守住两闸";
    const help = goal + "。靠近 " + r.radius + " 米内减伤 " + r.guard + "%，车未受击时每秒修 " + r.mend +
      " 点，最多修 " + r.maxMend + "。按 " + key + " 或点击冲刺 " + r.duration + " 秒，可撞开小怪。";
    if (el.title !== help) el.title = help;
    const label = title + "，已送达 " + saved + "，" + status + "，" + note;
    const disabled = String(!R.canRush(g));
    if (el.getAttribute("aria-label") !== label) el.setAttribute("aria-label", label);
    if (el.getAttribute("aria-disabled") !== disabled) el.setAttribute("aria-disabled", disabled);
  }
  function receipt(c) {
    if (!c || c.outcome !== "arrived") return "";
    if (c.unopposed && c.load === 2) return "已无来敌";
    if (!c.received) return ["号令已满", "无需抢修", "已在加速"][c.load];
    if (c.received < 0.1) return c.load ? "加速不足 0.1 秒" : "号令不足 0.1";
    const amount = Number(c.received.toFixed(1));
    return ["号令 +" + amount, "修闸 +" + amount, "加速 " + amount + " 秒"][c.load];
  }
  function report(g) {
    const q = g.siege?.relief;
    if (!q) return "";
    const rows = R.names.map((name, i) => {
      const c = q.carts[i], lane = names[(q.lead + i) % 3];
      const state = !c ? "未发车" : c.outcome === "arrived" ? "送达" : c.outcome === "lost" ? c.reason : "未入闸";
      const cargo = receipt(c);
      const loss = c?.lost || [];
      const danger = Math.max(...loss);
      const source = danger > 0 ? ["钳击", "炮击", "冲撞"][loss.indexOf(danger)] + " −" + danger : "";
      const info = cargo || source || "—";
      return `<tr><th scope="row">${lane} · ${name}</th><td>${state}</td>
        <td>${c ? c.hp + "/" + c.max : "—"}</td><td>${info}</td></tr>`;
    }).join("");
    return `<details class="relief-report"><summary>运抵 ${q.saved} / 3 车　·　冲刺 ${q.orders} 次　·　修车 ${q.mended}</summary>
      <table><thead><tr><th>车道</th><th>结果</th><th>耐久</th><th>补给或损失</th></tr></thead>
        <tbody>${rows}</tbody></table><small>撞开 ${q.shoved} 次　护送减伤 ${q.guarded}</small></details>`;
  }
  return { order, report, guidance, mini };
})();
if (typeof module !== "undefined") module.exports = FrostReliefUI;
