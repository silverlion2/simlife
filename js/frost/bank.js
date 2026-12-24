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
  function guide(v, label) {
    const g = v.game;
    if (!g.practice?.range || v.frozen || g.result || FrostFencing.weapon(g.s) !== B.bow) return;
    const h = g.h;
    const focus = v.shotPoint?.() || R.board;
    const yaw = g.art.volley.draw?.yaw ?? B.choose(g, 3, focus).yaw;
    const path = R.guide(g, yaw);
    const c = v.ctx;
    const leg = (a, b, color, dotted) => {
      if (a[0] < -1000 || b[0] < -1000) return;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.setLineDash(dotted ? [5, 6] : []);
      c.lineWidth = 3.8;
      c.strokeStyle = "#142627ac";
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 1.55;
      c.stroke();
    };
    const start = v.project(h, 1.127),
      end = v.project(path.end, 1.042);
    c.save();
    c.lineCap = "round";
    if (path.at) {
      const at = v.project(path.at, 1.04);
      leg(start, at, "#ade0e9d7", true);
      leg(at, end, "#ffe38d", true);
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
      leg(start, end, "#f3cfc7a6", true);
      const [x, y] = v.project(R.board, 2.182);
      if (x >= 0 && x < v.w) label("点击铜板试射", x, y - 4, "#ffe2aa", v.pc?.ink ? 16 : 14);
    }
    c.restore();
  }
  function fall(v, p) {
    const cap = v.quality === "fast" ? 6 : 14;
    let count = v.fx.filter((f) => f.o.userData.shaft).length;
    const spot = FrostFX.surface.fixture(v, p);
    const z = spot.z - 0.201 * p.nz,
      x = spot.x - 0.201 * p.nx;
    const incoming = p.angle + PI;
    const bounce = Math.atan2(sin(incoming) - p.nx * p.dot * 1.61, cos(incoming) - p.nz * p.dot * 1.61);
    const thrust = p.speed * (0.097 + p.dot * 0.034);
    for (const side of p.split ? [1, 2] : [0]) {
      if (count++ >= cap) break;
      const shaft = FrostFX.surface.arrow(side, p.head ?? 0);
      shaft.userData.shaft = true;
      shaft.position.set(x, spot.y, z);
      shaft.quaternion.setFromUnitVectors(up, new T.Vector3(sin(p.angle), 0.066, cos(p.angle)).normalize());
      const sign = side === 1 ? 1 : -1;
      const angle = bounce + (side ? 0.482 : 0.151) * sign;
      FrostFX.loose.throwPiece(
        v,
        shaft,
        { x, z },
        {
          angle,
          speed: thrust * (side === 1 ? 0.481 : 0.867),
          lift: side === 1 ? 0.245 : 1.291,
          spin: (side === 1 ? 14.29 : 8.154) * sign,
          side: 0.734 * sign,
          material: side === 1 ? "plate" : "wood",
        },
      );
    }
  }
  function flash(v, p) {
    // Reset the long trail at the turn. Leave a short kink at the point
    // of incidence instead of drawing a straight streak through a wall.
    const f = new Form(),
      y = B.height(B.bow, p.age);
    const spot = [p.x, y, p.z];
    for (const [a, d] of [
      [p.prior, -0.614],
      [p.angle, 0.582],
    ]) {
      const t = [p.x + d * sin(a), y, p.z + d * cos(a)];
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
  return { point, guide, event };
})();
