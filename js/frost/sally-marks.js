"use strict";
// Tactical ink is projected by the same orthographic camera that picks
// the paving. Screen-sized trim stays legible over the furthest road.
const FrostSallyMarks = (() => {
  const S = FrostSally,
    K = S.war,
    D = S.ground,
    B = FrostBorough,
    A = Art.survey;
  const { sin, cos, min, max, abs, hypot, round, PI, atan2 } = Math;
  const floor = Art.parcels.worldY;
  const gold = "#ffe099",
    mint = "#87f0de",
    rose = "#ff8f66",
    blue = "#90d3ff",
    shadow = "#071114";
  const pt = (d, q, lift = 0) => A.project(d, q.x, q.z, floor + (q.y ?? 0.1) + lift);
  const land = (d, i) => pt(d, B.point(i));
  const goal = (d, u, at, high = true) => pt(d, D.stand(d.sally.r, u, at, high));
  const ring = (ctx, p, r, tilt, color, w = 1, fill = 0, progress = 1) => {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, max(0.1, r * tilt), 0, -PI / 2, -PI / 2 + PI * 2 * progress);
    if (fill && progress === 1) {
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * fill;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = a;
    }
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  function path(ctx, points, stroke, width = 1, dashes = []) {
    if (points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.setLineDash(dashes);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function head(ctx, p, yaw, col, r = 5) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(yaw);
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.8);
    ctx.lineTo(r, 0);
    ctx.lineTo(-r, r * 0.8);
    ctx.lineTo(-r * 0.4, 0);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  }
  function label(ctx, p, s, color, tag = true) {
    const x = round(p.x),
      y = round(p.y);
    ctx.font = '600 12px "Noto Sans CJK SC", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (tag) {
      const w = ceilHalf(ctx.measureText(s).width) + 6;
      ctx.fillStyle = "#061017e0";
      ctx.fillRect(x - w, y - 10, w * 2, 20);
      ctx.lineWidth = 1;
      ctx.strokeStyle = color + "af";
      ctx.strokeRect(x - w + 0.5, y - 9.5, w * 2 - 1, 19);
    } else {
      ctx.lineWidth = 3;
      ctx.strokeStyle = shadow;
      ctx.strokeText(s, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  const ceilHalf = (w) => Math.ceil(w / 2);
  function health(ctx, p, q, color, width = 29, thick = 3) {
    const x = round(p.x - width / 2),
      y = round(p.y);
    ctx.fillStyle = "#010b14e6";
    ctx.fillRect(x - 1, y - 1, width + 2, thick + 2);
    ctx.fillStyle = "#3a3031";
    ctx.fillRect(x, y, width, thick);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(1, round((width * q.hp) / q.max)), thick);
  }
  function routes(d, b, ctx, scale, tilt) {
    const r = b.r,
      painted = new Set(),
      sides = new Set();
    for (const e of r.preview) {
      const tag = e.trail.join("/");
      if (painted.has(tag)) continue;
      painted.add(tag);
      const edge = D.edge(r, e.at);
      const next = D.blocked(r, e.at);
      const points = [pt(d, edge)];
      let last = next;
      for (const at of e.trail) {
        points.push(land(d, at));
        last = D.blocked(r, at);
        if (last) break;
      }
      ctx.globalAlpha = 0.77;
      path(ctx, points, shadow, 3.6);
      path(ctx, points, rose, 2, [6, 5]);
      ctx.globalAlpha = 1;
      for (let j = 1; j < points.length; j += max(1, Math.ceil(72 / (scale * B.cell)))) {
        const a = points[j - 1],
          p = points[j];
        head(ctx, { x: (p.x + a.x) / 2, y: (p.y + a.y) / 2 }, atan2(p.y - a.y, p.x - a.x), rose, 4.5);
      }
      if (last) ring(ctx, points.at(-1), 1.04 * scale, tilt, rose, 1.82, 0.14);
      if (!sides.has(e.side)) {
        sides.add(e.side);
        const p = points[0];
        label(
          ctx,
          { x: p.x, y: p.y - 14 },
          D.names[e.side] + " ×" + r.preview.filter((q) => q.side === e.side).length,
          rose
        );
      }
    }
  }
  function paint(d) {
    const b = d.sally,
      r = b.r,
      v = d.view,
      ctx = v.ctx,
      h = b.hover;
    if (b.clean) return;
    const tilt = sin(d.pose.pitch),
      scale = v.h / d.pose.h;
    const u = FrostSallyUI.selected(b),
      plan = r.phase === "plan",
      overview = plan || r.paused;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    if (plan && d.pose.h > 15) routes(d, b, ctx, scale, tilt);
    if (r.guns.length)
      FrostSallyBattery.paint(d, ctx, scale, tilt, { pt, ring, path, label, ground: A.ground });
    if (u?.hp && S.active(r) && !(b.shell >= 0)) {
      if (!u.path.length && overview && d.pose.h > 15) {
        const a = pt(d, u);
        ctx.setLineDash([7, 6]);
        ring(ctx, a, K.reach(u) * scale, tilt, "#b5fbe39c", 1.2, 0.047);
        ctx.setLineDash([]);
      }
      const prospect = B.land(h?.at) && !h.enemy && !h.guard && h.trace;
      const line = prospect?.route || u.path;
      if (line.length) {
        const heights = prospect?.upper || u.upper;
        const points = [pt(d, u), ...line.map((at, i) => goal(d, u, at, heights[i]))];
        path(ctx, points, "#072936bb", 3.3);
        path(ctx, points, mint, 1.65, [4, 5]);
        ring(ctx, points.at(-1), max(7, 0.82 * scale), tilt, mint, 1.75, 0.199);
      }
      if (h && B.land(h.at) && !h.guard && !h.enemy && !b.drag) {
        const p = land(d, h.at),
          pos = B.point(h.at),
          c = B.cell * 0.467;
        const corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ].map(([x, z]) => pt(d, { x: pos.x + c * x, z: pos.z + c * z }));
        path(ctx, corners, prospect ? gold : rose, 1.64);
        if (!h.site)
          label(
            ctx,
            { x: p.x, y: p.y - scale * c * tilt - 15 },
            B.address(h.at) + (prospect ? "" : " · 不可达"),
            prospect ? gold : rose
          );
      }
    }
    const danger = (q, part) => {
      const p = pt(d, { x: q.x, z: q.z }),
        rad = scale * 2.86;
      ring(ctx, p, rad, tilt, "#ff5322", 1.85, 0.164);
      ring(ctx, p, rad, tilt, "#ffda89", 3, 0, part);
    };
    for (const e of r.foes) {
      const a = e.action;
      if (e.hp && a?.kind === "shoot" && !a.fired) danger(a.warning || a, (0.48 * a.t) / a.wind);
    }
    for (const q of r.shots)
      if (q.kind === "shell") danger(q.impact || q.goal, 0.48 + (0.52 * q.age) / q.until);
    for (const t of r.sites) {
      if (!t.hp) continue;
      if (t === r.core) {
        const x = pt(d, t);
        ring(ctx, x, max(11, 1.73 * scale), tilt, "#f3cd7acd", 1.75, 0.103);
        if (overview) label(ctx, { x: x.x, y: x.y - max(22, 1.6 * scale) }, "I1  桥头", gold);
        continue;
      }
      if (t.hp < t.max || h?.site === t) {
        const p = pt(d, t, A.crown(t.tile) + 0.26);
        health(ctx, p, t, t.hp < t.max * 0.4 ? rose : gold, 35);
      }
      if (t.k === 17 && ((overview && d.pose.h > 17) || h?.site === t)) {
        const p = pt(d, t, 5.13);
        const core = pt(d, r.core);
        const collision =
          overview && abs(core.x - p.x) < 73 && abs(core.y - max(22, 1.6 * scale) - p.y + 15) < 23;
        const offset = collision ? (p.x >= core.x ? 79 : -79) : 0;
        if (offset) path(ctx, [p, { x: p.x + offset * 0.79, y: p.y - 15 }], gold, 1);
        label(
          ctx,
          { x: p.x + offset, y: p.y - 15 },
          B.address(t.at) + (t.closed ? " · 闭" : " · 开"),
          t.closed ? gold : mint
        );
      }
    }
    const band = [];
    for (const e of r.foes) {
      if (!e.hp) continue;
      const p = pt(d, e, [1.23, 1.76, 2.6][e.kind]);
      const target = e.id === u?.target || h?.enemy === e;
      if (target)
        ring(ctx, pt(d, e), max(9, scale * 1.35 * K.enemyStats[e.kind].radius), tilt, rose, 2, 0.06);
      p.y -= 6;
      health(ctx, p, e, e.stun ? blue : rose, e.kind === 2 ? 44 : 28, e.kind === 2 ? 5 : 3);
      if (target || e.stun || e.snared)
        label(
          ctx,
          { x: p.x, y: p.y - 10 },
          e.stun ? "眩晕" : e.snared ? "缚网" : K.enemyStats[e.kind].name,
          e.snared ? mint : rose,
          false
        );
    }
    for (const a of r.guards) {
      if (!a.hp) continue;
      const active = a === u;
      const col = active ? gold : mint,
        q = pt(d, a);
      const p = pt(d, a, 2.18);
      if (active || overview || h?.guard === a)
        ring(ctx, q, max(7, 0.76 * scale), tilt, col, active ? 2 : 1.1, 0.116);
      p.y -= 6;
      for (const z of band) if (abs(z.x - p.x) < 34 && abs(z.y - p.y) < 17) p.y = z.y - 18;
      if (abs(p.y - q.y) > 2.18 * scale * cos(d.pose.pitch) + 13) path(ctx, [p, q], col + "86", 1);
      band.push(p);
      health(ctx, p, a, a.hp < a.max * 0.31 ? rose : col, 22);
      label(ctx, { x: p.x - 16, y: p.y + 1 }, String(a.order), col, false);
    }
    if (v.feedback !== 0)
      for (const e of r.events) {
        if (!["wound", "dent", "mend"].includes(e.kind)) continue;
        const age = r.time - e.time;
        if (age > 0.665) continue;
        const p = pt(d, e, 0.34);
        p.x += ((e.id % 3) - 1) * 7;
        p.y -= 12 + age * 45;
        ctx.globalAlpha = min(1, max(0, (0.665 - age) / 0.23));
        const good = e.kind === "mend";
        label(
          ctx,
          p,
          (good ? "+" : "−") + e.n,
          good ? mint : e.side === "foe" ? "#fff1ce" : "#ff9776",
          false
        );
      }
    ctx.restore();
  }
  // Test against projected torsos, not the tile far behind a high tower.
  function pick(d, x, y, facade = false) {
    const b = d.sally,
      r = b.r,
      u = FrostSallyUI.selected(b);
    let best = Infinity,
      guard,
      enemy;
    const scale = d.view.h / d.pose.h;
    for (const a of [...r.guards, ...r.foes]) {
      if (!a.hp) continue;
      const foe = a.side === "foe",
        c = foe ? K.enemyStats[a.kind] : null;
      const p = pt(d, a, c?.center || 1.13);
      const radius = max(12, scale * (c?.radius || 0.63));
      const dist = hypot((p.x - x) / radius, (p.y - y) / max(radius, scale * (foe ? 0.77 : 1.02)));
      if (dist > 1 || dist >= best) continue;
      best = dist;
      guard = foe ? null : a;
      enemy = foe ? a : null;
    }
    let at = guard?.at ?? enemy?.at ?? A.lot(d, x, y, facade);
    if (!guard && !enemy) {
      // The full parcel raycast is only necessary on button-up. A quick
      // post test keeps hovering an elevated parapet responsive.
      for (const p of r.sites) {
        if (!p.hp || !p.post) continue;
        const q = pt(d, p.post);
        const dist = hypot(q.x - x, q.y - y) / max(9, scale * 1.48);
        if (dist < 1 && dist < best) {
          best = dist;
          at = p.at;
        }
      }
    }
    const site = D.site(r, at);
    const trace = !guard && !enemy && u?.hp && B.land(at) ? D.path(r, u, at) : null;
    return { x, y, at, site, guard, enemy, trace };
  }
  return { paint, pick, pt };
})();
