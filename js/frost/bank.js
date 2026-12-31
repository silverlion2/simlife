"use strict";
// Mouse focus in the rehearsal bay uses the actual panel width.
// Only this lane previews the path. The flight owns every hit.
FrostFX.bank = (() => {
  const { T, Form, lit } = Art;
  const R = FrostRicochet,
    B = FrostBallistics;
  const { sin, cos, max, PI } = Math;
  const up = new T.Vector3(0, 1, 0);
  function point(v, mouse) {
    const floor = v.point(mouse.x, mouse.y);
    const board = R.board;
    const hit = v.cast.intersectObject(v.monuments, true).find((c) => c.object.userData.fixture === board);
    if (hit) return { x: hit.point.x, z: board.z + board.d + R.margin };
    return floor;
  }
  // A practice lane has its own aiming plane. In particular the
  // isometric ground projection lies well behind a moving chest.
  const sightPlane = new T.Plane(up, -1.29),
    markPoint = new T.Vector3();
  function leadPoint(v, mouse, priming = false) {
    const g = v.game,
      r = g.practice?.shooting;
    if (!mouse || !r) return null;
    const a = FrostFencing.lead(g, priming);
    if (a) {
      const [x, y] = v.project(a, 1.29);
      const radius = v.pc?.ink ? 24 : 20;
      if (Math.hypot(mouse.x - x, mouse.y - y) <= radius) return a;
    }
    v.cast.setFromCamera({ x: (2 * mouse.x) / v.w - 1, y: 1 - (2 * mouse.y) / v.h }, v.camera);
    if (!v.cast.ray.intersectPlane(sightPlane, markPoint)) return null;
    return { x: markPoint.x, z: markPoint.z };
  }
  function shooting(v, label) {
    const g = v.game,
      r = g.practice?.shooting;
    if (!r || v.frozen || g.result) return;
    const Q = FrostRange,
      e = Q.target(g);
    if (!e) return;
    const c = v.ctx;
    const [x, y] = v.project(e, 1.29),
      [tx, ty] = v.project(e, 2.93);
    const [fx, fy] = v.project(e, 0.034);
    const a = FrostFencing.lead(g);
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    if (fx > -1000) {
      const radius = max(13, Math.abs(v.project({ x: e.x + 0.636, z: e.z }, 0.034)[0] - fx));
      c.beginPath();
      c.ellipse(fx, fy, radius, radius * 0.41, 0, 0, 2 * PI);
      c.lineWidth = 5;
      c.strokeStyle = "#17130cc2";
      c.stroke();
      c.lineWidth = 1.7;
      c.strokeStyle = "#f6c266";
      c.stroke();
    }
    if (tx > 0 && tx < v.w && ty > 11)
      label(
        Q.names[e.runner] + " · 第 " + (r.trials.length + 1) + " 箭",
        tx,
        ty,
        "#ffe5a2",
        v.pc?.ink ? 17 : 14,
      );
    if (!a) {
      c.restore();
      return;
    }
    const [u, w] = v.project(a, 1.29);
    if (u <= 0 || u >= v.w || w < 0 || w >= v.h) {
      c.restore();
      return;
    }
    const caution = a.long || a.blocked;
    const color = caution ? "#ff9968" : "#c0fff1";
    const size = v.pc?.ink ? 16 : 13;
    if (x > -1000 && Math.hypot(x - u, y - w) > size * 1.5) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, w);
      c.strokeStyle = "#0d1524c4";
      c.lineWidth = 3.7;
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 1.7;
      c.setLineDash([3, 5]);
      c.stroke();
      c.setLineDash([]);
    }
    c.save();
    c.translate(u, w);
    c.beginPath();
    c.arc(0, 0, size, 0, PI * 2);
    c.fillStyle = "#111823af";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#0e141eaf";
    c.stroke();
    c.lineWidth = 1.75;
    c.strokeStyle = color;
    c.stroke();
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      c.moveTo(0, size * 0.62);
      c.lineTo(0, size + 4);
      c.rotate(PI / 2);
    }
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 2, 0, PI * 2);
    c.fillStyle = "#fff";
    c.fill();
    c.restore();
    if (caution || a.crossings)
      label(a.long ? "射程外" : a.blocked ? "前排挡箭" : "可贯穿", u, w + 35, color, v.pc?.ink ? 16 : 14);
    c.restore();
  }
  function guide(v, label) {
    const g = v.game;
    if (!g.practice?.range || v.frozen || g.result || FrostFencing.weapon(g.s) !== B.bow) return;
    const h = g.h;
    const focus = v.shotPoint?.() || R.board;
    const yaw = g.art.volley.draw?.yaw ?? B.choose(g, 3, focus).yaw;
    const path = R.guide(g, yaw);
    const c = v.ctx;
    const { points, turn } = R.trajectory(g, path);
    const screen = points.map((p) => v.project(p, p.y));
    function leg(start, end, color) {
      c.beginPath();
      let fresh = true;
      for (let i = start; i <= end; i++) {
        const [x, y] = screen[i];
        if (x < -1000) {
          fresh = true;
          continue;
        }
        if (fresh) c.moveTo(x, y);
        else c.lineTo(x, y);
        fresh = false;
      }
      c.setLineDash([5, 6]);
      c.lineWidth = 3.8;
      c.strokeStyle = "#142627ac";
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 1.55;
      c.stroke();
    }
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    if (path.at) {
      const at = screen[turn];
      leg(0, turn, "#ade0e9d7");
      leg(turn + 1, screen.length - 1, "#ffe38d");
      if (at[0] > 0 && at[0] < v.w) {
        c.setLineDash([]);
        c.translate(at[0], at[1]);
        c.rotate(PI / 4);
        c.fillStyle = "#53270ce0";
        c.strokeStyle = "#ffdf87";
        c.lineWidth = 1.5;
        c.fillRect(-5, -5, 10, 10);
        c.strokeRect(-5, -5, 10, 10);
        c.fillStyle = "#fff7bd";
        c.fillRect(-2, -2, 4, 4);
        c.rotate(-PI / 4);
        label("反弹 · 威力 " + Math.round(path.energy * 100) + "%", 0, -52, "#ffe096", v.pc?.ink ? 16 : 14);
      }
    } else {
      leg(0, turn, "#f3cfc7a6");
      const [x, y] = v.project(R.board, 2.182);
      if (x >= 0 && x < v.w) label("点击铜板试射", x, y - 4, "#ffe2aa", v.pc?.ink ? 16 : 14);
    }
    c.restore();
  }
  function fall(v, p) {
    const cap = v.quality === "fast" ? 6 : 14;
    let count = v.fx.filter((f) => f.o.userData.shaft).length;
    const spot = FrostFX.surface.fixture(v, p);
    const tail = new T.Vector3(sin(p.angle), p.slope ?? 0.066, cos(p.angle)).normalize();
    const incoming = p.angle + PI;
    let bounce = Math.atan2(sin(incoming) - p.nx * p.dot * 1.61, cos(incoming) - p.nz * p.dot * 1.61);
    const at = new T.Vector3(spot.x - 0.201 * p.nx, spot.y, spot.z - 0.201 * p.nz);
    let lift = 0,
      inside;
    if (spot.terrain) {
      // Both halves keep the local tip station of the flying arrow.
      // Rebound against the struck face, including a sloping ledge.
      const n = new T.Vector3(spot.nx, spot.ny, spot.nz);
      const incidence = tail.dot(n);
      const velocity = tail
        .clone()
        .negate()
        .addScaledVector(n, 1.61 * max(0.16, incidence));
      bounce = Math.atan2(velocity.x, velocity.z);
      lift = velocity.y * 1.68;
      at.copy(spot).addScaledVector(tail, 0.198);
      inside = (x, z, y) => {
        const dx = x - spot.x,
          dz = z - spot.z;
        if (dx * dx + dz * dz > 1.44) return true;
        return dx * n.x + dz * n.z + (y - spot.y) * n.y > -0.046;
      };
    }
    const thrust = p.speed * (0.097 + p.dot * 0.034);
    for (const side of p.split ? [1, 2] : [0]) {
      if (count++ >= cap) break;
      const shaft = FrostFX.surface.arrow(side, p.head ?? 0);
      shaft.userData.shaft = true;
      shaft.position.copy(at);
      shaft.quaternion.setFromUnitVectors(up, tail);
      const sign = side === 1 ? 1 : -1;
      const angle = bounce + (side ? 0.482 : 0.151) * sign;
      FrostFX.loose.throwPiece(v, shaft, at, {
        angle,
        inside,
        heightAt: spot.terrain ? v.rangeGround.userData.highlands.heightAt : undefined,
        speed: thrust * (side === 1 ? 0.481 : 0.867),
        lift: (side === 1 ? 0.245 : 1.291) + lift,
        spin: (side === 1 ? 14.29 : 8.154) * sign,
        side: 0.734 * sign,
        material: side === 1 ? "plate" : "wood",
      });
    }
  }
  function flash(v, p) {
    // Reset the long trail at the turn. Leave a short kink at the point
    // of incidence instead of drawing a straight streak through a wall.
    const f = new Form(),
      y = p.y ?? B.height(B.bow, p.age);
    const spot = [p.x, y, p.z];
    for (const [a, d] of [
      [p.prior, -0.614],
      [p.angle, 0.582],
    ]) {
      const vy = d < 0 ? p.vy : p.vy + p.kick;
      const dt = d / ((p.speed ?? 27.4) * (d < 0 ? 1 : p.ratio));
      const t = [
        p.x + d * sin(a),
        y + dt * ((vy || 0) - 0.5 * FrostFletching.gravity * dt),
        p.z + d * cos(a),
      ];
      f.beam(lit(0xfac66b), spot, t, 0.016);
    }
    const m = f.bake();
    m.position.set(p.x, y, p.z);
    for (const c of m.children) c.position.set(-p.x, -y, -p.z);
    v.timed(m, 0.177, (t) => m.scale.setScalar(max(0.004, 1 - t * t)));
  }
  function event(v, type, p) {
    if (type === "arrowFall") fall(v, p);
    if (type === "redirectArrow") flash(v, p);
    if (type === "bankHit" && v.pc?.numbers !== 2)
      v.text.push({ x: p.e.x, z: p.e.z, t: 0, side: 7, s: "反弹命中", c: "#ffde81", echo: true });
  }
  return { point, guide, event, shooting, leadPoint };
})();
