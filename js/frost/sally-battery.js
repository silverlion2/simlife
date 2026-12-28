"use strict";
// Gunners and town clerks read the same capacities and portraits.
const FrostSallyBattery = (() => {
  const F = typeof module !== "undefined" ? require("./foundry") : FrostFoundry;
  const S = typeof module !== "undefined" ? require("./sally") : FrostSally;
  const B = typeof module !== "undefined" ? require("./borough") : FrostBorough;
  const W = typeof module !== "undefined" ? require("./counterweight") : FrostCounterweight;
  const D = S.ground,
    M = S.war.bombard,
    plans = B.engine.plans;
  const gun = (b) => b.r.guns[b.yard];
  function setup(b, btn, key) {
    const list = b.r.guns;
    b.yard = Math.max(
      0,
      list.findIndex((g) => g.online)
    );
    b.shell = -1;
    if (!list.length) return "";
    return (
      '<aside class="ss-yard"><div class="ss-yard-head">' +
      btn("gun", '<span data-id="barrel"></span>', list.length > 1 ? "切换炮位 (P)" : "查看军械坊 (P)") +
      '<small data-id="loaded"></small></div><div class="ss-rounds">' +
      plans
        .map((p, i) =>
          btn(
            "ammo:" + i,
            F.icon(i) + '<span data-id="bin:' + i + '"></span>' + key(p.key),
            p.name + " (" + p.key + ") · " + p.desc
          )
        )
        .join("") +
      '</div><small data-id="order"></small></aside>'
    );
  }
  function update(b, put, over) {
    const g = gun(b);
    if (!g) return;
    const r = b.r;
    put(
      "barrel",
      B.address(g.at) +
        " 抛石机" +
        (r.guns.length > 1 ? "　" + (b.yard + 1) + "/" + r.guns.length + " ›" : "")
    );
    put(
      "loaded",
      !g.online ? "停机" : g.cool > 0.01 ? "装填 " + g.cool.toFixed(1) + "s" : "8–" + g.far + " 米"
    );
    const p = plans[b.shell];
    put(
      "order",
      !g.online
        ? M.status(r, g, 0)
        : p
          ? p.name + " · " + (b.shell === 0 ? "重击破招" : b.shell === 1 ? "持续灼烧" : "减速易伤")
          : r.ammo.some(Boolean)
            ? "选弹瞄准　·　下令即出库"
            : "南堤按 P 生产弹药"
    );
    for (let i = 0; i < 3; i++) {
      put("bin:" + i, "×" + r.ammo[i]);
      const el = b.actions.get("ammo:" + i);
      el.disabled = over || !g.online || !r.ammo[i];
      el.setAttribute("aria-pressed", String(b.shell === i));
    }
  }
  const summary = (r) =>
    r.guns
      .map((g) => {
        const fired = g.fired.reduce((a, n) => a + n, 0);
        return (
          "<span>" +
          B.address(g.at) +
          " 抛石机　" +
          fired +
          " 发 · " +
          g.damage +
          " 伤害 · " +
          g.kills +
          " 击退" +
          (g.delayed ? " · 缚敌 " + g.delayed.toFixed(1) + " 秒" : "") +
          "</span>"
        );
      })
      .join("");
  function target(d, x, y, ground) {
    const b = d.sally,
      q = ground(d, x, y);
    return M.sight(b.r, gun(b)?.at, b.shell, q?.x, q?.z);
  }
  // A short lead, not a guaranteed hit. Use the same movement costs as
  // the assault. Do not plan through an obstacle or an ongoing attack.
  function lead(r, e, eta) {
    const points = [{ x: e.x, z: e.z }];
    if (!e.speed || e.action || e.stun) return points;
    const pace = S.war.enemyStats[e.kind].speed;
    const at = e.next >= 0 ? e.next : e.at;
    const projected = r.fields.has(e.kind) ? r : { ...r, fields: new Map() };
    for (const i of D.trail(projected, at, e.kind)) {
      if (D.blocked(r, i)) break;
      const a = points[points.length - 1],
        p = B.point(i);
      const speed = (pace * (e.snared ? (e.kind === 2 ? 0.52 : 0.28) : 1)) / D.toll(r, i);
      const cost = D.length(a, p) / speed;
      if (cost < 0.001) continue;
      if (cost > eta) {
        points.push({ x: a.x + ((p.x - a.x) * eta) / cost, z: a.z + ((p.z - a.z) * eta) / cost });
        break;
      }
      points.push(p);
      eta -= cost;
    }
    return points;
  }
  function paint(d, ctx, scale, tilt, { pt, ring, path, label, ground }) {
    const b = d.sally,
      g = gun(b),
      r = b.r;
    if (!g || !S.active(r)) return;
    const colours = ["#f5dda1", "#ff8c46", "#87efe9"],
      flat = (q) => pt(d, q);
    for (const q of r.guns) {
      const act = q.action;
      if (!act || act.fired || !q.online) continue;
      const pos = flat(act.impact);
      const c = colours[act.kind];
      ring(ctx, pos, plans[act.kind].radius * scale, tilt, c, 1.1, 0.058);
      ring(ctx, pos, plans[act.kind].radius * scale, tilt, c, 2.55, 0, act.t / act.wind);
    }
    for (const p of r.salvos) {
      const c = colours[p.kind],
        pos = flat(p.impact);
      ring(ctx, pos, plans[p.kind].radius * scale, tilt, c, 1.55, 0.083);
      ring(ctx, pos, Math.max(3, plans[p.kind].radius * scale * (1 - p.t / p.until)), tilt, c, 2);
    }
    if (b.shell < 0 || !g.online) return;
    const c = colours[b.shell],
      h = b.hover;
    const muzzle = pt(d, g, 5.42);
    label(ctx, { x: muzzle.x, y: muzzle.y - 11 }, B.address(g.at), c);
    ctx.setLineDash([8, 5]);
    ring(ctx, flat(g), scale * g.near, tilt, "#f49172cc", 1.4, 0.056);
    ring(ctx, flat(g), scale * g.far, tilt, c + "a3", 1.65);
    ctx.setLineDash([]);
    if (!h || b.drag) return;
    const { dist, error, line } = target(d, h.x, h.y, ground);
    if (!line) {
      label(ctx, { x: h.x, y: h.y - 22 }, error, "#ffb18b");
      return;
    }
    const pos = flat(line.impact),
      goal = flat(line.goal);
    const ok = !error || (r.phase === "plan" && dist >= g.near && dist <= g.far);
    const col = ok ? c : "#ff9873";
    const q = plans[b.shell],
      size = q.radius * scale,
      eta = line.until + W.wind;
    if (ok)
      for (const e of r.foes) {
        if (!e.hp || D.length(e, line.impact) > q.radius + 21) continue;
        const trail = lead(r, e, eta);
        if (trail.length < 2) continue;
        const aim = trail[trail.length - 1],
          inside = D.length(aim, line.impact) < q.radius;
        path(ctx, trail.map(flat), inside ? "#ffcc8e" : "#d8e2ef90", 1.37, [3, 4]);
        ring(ctx, flat(aim), Math.max(scale * 0.5, 4), tilt, inside ? "#ffdcac" : "#d8e2efab", 1.8, 0.17);
      }
    const curve = Array.from({ length: 49 }, (_, i) => flat(W.at(line, (line.until * i) / 48)));
    path(ctx, curve, "#041219ab", 3.6);
    path(ctx, curve, col, 1.86, [7, 4]);
    ring(ctx, pos, size, tilt, col, 2, 0.12);
    ring(ctx, pos, 5, tilt, col, 1.8, 0.37);
    for (let i = 0; i < 4; i++) {
      const u = i * Math.PI * 0.5;
      path(
        ctx,
        [0.8, 1.11].map((r) => ({
          x: pos.x + Math.cos(u) * r * size,
          y: pos.y + Math.sin(u) * r * size * tilt,
        })),
        col,
        1.88
      );
    }
    if (line.impact !== line.goal) path(ctx, [goal, pos], "#ffb08b", 2, [4, 4]);
    const warning = !ok
      ? error
      : (line.impact === line.goal ? "" : "撞墙 · ") +
        dist.toFixed(1) +
        " 米 · " +
        eta.toFixed(1) +
        " 秒落地";
    label(ctx, { x: pos.x, y: pos.y - size * tilt - 16 }, warning, col);
  }
  return { setup, update, summary, gun, target, paint, lead };
})();
if (typeof module !== "undefined") module.exports = FrostSallyBattery;
