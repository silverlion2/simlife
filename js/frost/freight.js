"use strict";
// Timber, staves and brass are baked by material while intact. The same
// construction plan supplies every moving piece when the joints give.
Art.freight = (() => {
  const { T, Form, tile, lit, alloy, pi } = Art;
  const { sin, cos, min, max, hypot, abs } = Math;
  const shades = [0xbf753b, 0xa45f32, 0xb96a34, 0x9b542c, 0xc27d46, 0xaa6131].map((n) => tile(0, n));
  const edge = tile(0, 0xe7a768),
    old = tile(0, 0x623525),
    red = tile(0, 0x712d22);
  const iron = alloy(0x38404a),
    patina = alloy(0x688584),
    brass = alloy(0xbb833c);
  const gild = alloy(0xffcc76),
    light = lit(0xffca61),
    seal = 0xab3120;
  const sides = [-1, 1];
  function build(q, part) {
    function chest(x, base, z, w, h, d, num, stamp) {
      const beam = num ? 0.089 : 0.098;
      const y = base + h * 0.5;
      for (let i = 0; i < 4; i++) {
        const a = (pi * i) / 2;
        const s = sin(a),
          c = cos(a),
          width = i % 2 ? d : w;
        const t = (i % 2 ? w : d) * 0.5;
        const f = part("wood");
        const pt = (u, v, k) => [x + u * c + k * s, v + y, z - u * s + k * c];
        const plank = (wood, u, v, k, r, b, e) => f.box(wood, ...pt(u, v, k), r, b, e, 0, a);
        const count = num ? 5 : 4,
          dh = (h - beam * 0.61) / count;
        const half = width / 2 - beam * 0.72;
        for (let j = 0; j < count; j++) {
          const v = (j - count * 0.5 + 0.5) * dh;
          plank(
            shades[(j + i * 2 + num) % 6],
            0,
            v,
            t - 0.086 - (j % 2) * 0.006,
            width - beam,
            dh - 0.008,
            0.095,
          );
          plank(old, 0, v - dh * 0.486, t - 0.097, width - beam, 0.018, 0.037);
        }
        for (const u of sides) {
          plank(edge, 0, (u * (h - beam)) / 2, t - 0.034, width, beam, 0.067);
          plank(shades[4], u * half, 0, t - 0.032, beam, h - 2 * beam, 0.066);
          for (const j of sides) {
            const v = j * (h / 2 - 0.084);
            plank(iron, half * u, v, t + 0.004, beam + 0.045, 0.175, 0.023);
            plank(patina, half * u, v + j * 0.054, t + 0.016, beam + 0.047, 0.024, 0.012);
            f.rod(
              brass,
              ...pt(half * u, v, t + 0.032),
              0.052,
              0.031,
              0.052,
              new T.Quaternion().setFromUnitVectors(up, new T.Vector3(s, 0, c)),
            );
            f.box(iron, ...pt(half * u, v, t + 0.049), 0.039, 0.006, 0.005, 0, a, 0.648 * (i % 2 ? -1 : 1));
          }
        }
        const k = num ? -1 : 1;
        const x1 = half - beam * 0.5,
          y1 = h / 2 - beam * 0.917;
        f.beam(shades[0], pt(-x1, -k * y1, t - 0.003), pt(x1, k * y1, t - 0.003), beam * 1.19, 0.077);
        f.beam(edge, pt(-x1, -k * y1 + 0.032, t + 0.037), pt(x1, k * y1 + 0.032, t + 0.037), 0.014, 0.018);
        if (stamp) {
          plank(red, 0, 0, t + 0.048, 0.155, h - 0.146, 0.018);
          for (const u of sides) plank(brass, 0.073 * u, 0, t + 0.06, 0.013, h - 0.144, 0.013);
          f.box(brass, ...pt(0, 0, t + 0.071), 0.237, 0.237, 0.036, 0, a, pi * 0.25);
          f.box(seal, ...pt(0, 0, t + 0.092), 0.189, 0.189, 0.024, 0, a, pi * 0.25);
          f.box(light, ...pt(0, 0, t + 0.107), 0.091, 0.091, 0.013, 0, a, pi * 0.25);
        }
      }
      for (const b of sides) {
        const f = part("wood");
        const v = y + (h * 0.5 - 0.049) * b,
          n = num ? 5 : 7;
        for (let i = 0; i < n; i++)
          f.box(
            shades[(i + 2) % 6],
            x + (w - 0.14) * ((i + 0.5) / n - 0.5),
            v,
            z,
            (w - 0.14) / n - 0.009,
            0.098,
            d - 0.144,
          );
        if (b > 0) {
          for (const sign of sides) {
            f.box(iron, x, v + 0.056, z + sign * d * 0.281, w - 0.087, 0.024, 0.068);
            f.box(patina, x, v + 0.071, z + sign * d * 0.281, w - 0.087, 0.006, 0.017);
          }
          if (stamp) {
            f.box(red, x, v + 0.07, z, 0.158, 0.022, d - 0.077);
            f.box(gild, x, v + 0.083, z, 0.281, 0.041, 0.281, 0, pi / 4);
            f.box(seal, x, v + 0.113, z, 0.229, 0.026, 0.229, 0, pi / 4);
            f.box(light, x, v + 0.137, z, 0.105, 0.021, 0.105, 0, pi / 4);
          }
        }
      }
    }
    chest(0, 0.047, 0, 1.453, 0.721, 1.457, 0, q.sealed);
    chest(-0.358, 0.785, 0, 0.736, 1.027, 1.41, 1, q.sealed);
    for (const sign of sides) {
      const x = 0.369,
        z = 0.357 * sign,
        y = 1.297;
      // Two opposing half-shells retain their iron hoops as they fall.
      for (let half = 0; half < 2; half++) {
        const f = part("wood");
        for (let i = 0; i < 8; i++) {
          const a = ((i + 0.5) * pi) / 8 + half * pi,
            s = sin(a),
            c = cos(a);
          const m = shades[(i + half * 2 + (sign > 0 ? 1 : 3)) % 6];
          f.box(m, x + 0.285 * s, y, z + 0.285 * c, 0.126, 0.472, 0.094, 0, a);
          for (const b of sides) {
            f.box(
              m,
              x + 0.264 * s,
              y + b * 0.357,
              z + 0.264 * c,
              0.119,
              0.288,
              0.097,
              new T.Quaternion().setFromEuler(new T.Euler(-b * 0.16, a, 0, "YXZ")),
            );
            for (const v of [0.15, 0.426]) {
              const r = v === 0.15 ? 0.339 : 0.312;
              f.box(
                v === 0.15 ? iron : brass,
                x + r * s,
                y + b * v,
                z + r * c,
                r * 0.398,
                0.067,
                0.021,
                0,
                a,
              );
              f.box(
                v === 0.15 ? patina : gild,
                x + (r + 0.011) * s,
                y + b * (v + 0.021),
                z + (r + 0.011) * c,
                r * 0.398,
                0.011,
                0.007,
                0,
                a,
              );
              if (i % 2 === 0) {
                // Recessed strap pins face the stave normal.
                f.rod(
                  v === 0.15 ? brass : iron,
                  x + (r + 0.014) * s,
                  y + b * v,
                  z + (r + 0.014) * c,
                  0.036,
                  0.019,
                  0.036,
                  new T.Quaternion().setFromUnitVectors(up, new T.Vector3(s, 0, c)),
                );
              }
            }
          }
        }
      }
      const cap = part("wood");
      cap.rod(old, x, y + 0.461, z, 0.575, 0.05, 0.575);
      for (let i = -2; i <= 2; i++) {
        const r = 0.109;
        cap.box(
          shades[i + 2],
          x + i * r,
          y + 0.486,
          z,
          r - 0.008,
          0.044,
          2 * Math.sqrt(0.276 ** 2 - (abs(i) + 0.234) ** 2 * r * r),
        );
      }
      cap.rod(brass, x + 0.111, y + 0.514, z - 0.074, 0.117, 0.016, 0.117);
      cap.rod(old, x + 0.111, y + 0.524, z - 0.074, 0.081, 0.01, 0.081);
    }
  }
  const up = new T.Vector3(0, 1, 0),
    forward = new T.Vector3(0, 0, 1);
  const ray = new T.Raycaster();
  // Find the visible facet, including the curved stave shell behind
  // the edge of the walkable square. Store it in the rocking joint.
  function trace(b, x, y, z, yaw) {
    b.hinge.updateWorldMatrix(true, true);
    const cast = (dx, dz) => {
      ray.ray.direction.set(dx, 0, dz).normalize();
      ray.ray.origin.set(x, y, z).addScaledVector(ray.ray.direction, -0.421);
      return ray.intersectObject(b.timber, true)[0];
    };
    const h = cast(sin(yaw), cos(yaw)) || cast(b.q.x - x, b.q.z - z);
    if (!h) return null;
    const normal = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    const local = b.hinge.worldToLocal(h.point.clone());
    const inv = b.hinge.getWorldQuaternion(new T.Quaternion()).invert();
    const axis = normal.applyQuaternion(inv);
    return { local, axis, world: h.point };
  }
  function wound(b, mark, t) {
    const { q } = b;
    const spot = b.last || trace(b, q.x + mark.x, mark.y, q.z + mark.z, mark.yaw);
    b.last = null;
    if (!spot) return;
    const { local, axis } = spot;
    const f = new Form();
    const r = mark.n >= 45 ? 0.158 : mark.arm === 3 ? 0.059 : 0.109;
    const crush = mark.body || mark.arm === 2;
    const burn = mark.arm === 4;
    const dark = burn ? 0x21161a : 0x341810;
    const raw = burn ? 0xee6227 : 0xffcd86;
    const seed = mark.face + mark.rank * 1.316;
    const twist = crush ? seed : mark.heavy ? 1.583 : mark.rank % 2 ? -0.523 : 0.644;
    f.rock(dark, 0, 0, 0.008, r * 1.58, r * (crush ? 1.24 : 0.721), 0.036, 0, 0, twist);
    if (burn) f.rock(lit(0xfc8b39), 0, 0, 0.024, 0.039, 0.051, 0.021);
    const count = crush ? 6 : burn ? 5 : 2;
    for (let i = 0; i < count; i++) {
      const u = twist + (i * 2 * pi) / count;
      const l = r * (1.02 + 0.421 * sin(seed + i * 2.31)) * (crush || burn ? 1 : 2.13);
      let p = [0, 0, 0.019];
      for (let j = 1; j <= 3; j++) {
        const d = (l * j) / 3,
          v = 0.146 * sin(i * 2.4 + j * 2.61);
        const e = [d * cos(u + v), d * sin(u + v), 0.011];
        const width = 0.041 - 0.009 * j;
        f.beam(dark, p, e, width, 0.014);
        if ((i + j) % 2)
          f.beam(
            raw,
            [p[0], p[1] - width * 0.64, p[2] + 0.006],
            [e[0], e[1] - width * 0.58, e[2] + 0.004],
            width * 0.33,
            0.011,
          );
        p = e;
      }
    }
    const scar = f.bake();
    scar.quaternion.setFromUnitVectors(forward, axis);
    scar.position.copy(local);
    b.hinge.add(scar);
    if (mark.arm === 3 && mark.head !== 3) {
      const pin = FrostFX.surface.arrow(0, mark.head ?? 0);
      pin.position.copy(local);
      const rest = new T.Quaternion().setFromUnitVectors(
        up,
        new T.Vector3(-sin(mark.yaw), 0.064 + 0.057 * sin(seed), -cos(mark.yaw)).normalize(),
      );
      pin.quaternion.copy(rest);
      pin.userData.shaft = true;
      b.pins.push({ pin, rest, t });
      b.hinge.add(pin);
    }
  }
  function split(view, b, mark, drive) {
    const { q, hinge } = b;
    hinge.updateWorldMatrix(true, true);
    const parts = [];
    build(q, (material) => {
      const f = new Form();
      parts.push({ f, material });
      return f;
    });
    const pieces = parts.map(({ f, material }) => ({ mesh: f.bake(), material }));
    // Pins detach with the board at their actual world transform.
    for (const { pin } of b.pins) pieces.push({ mesh: pin, material: "wood" });
    const strength = min(1.23, mark.body ? drive * 0.19 : drive * (mark.heavy ? 1.13 : 0.914));
    let i = 0;
    for (const { mesh, material } of pieces) {
      if (mesh.parent) mesh.removeFromParent();
      mesh.applyMatrix4(hinge.matrixWorld);
      const centre = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
      const x = centre.x - q.x,
        z = centre.z - q.z;
      const angle = Math.atan2(
        x * 1.71 + 0.694 * sin(mark.yaw) + 0.368 * cos(i * 5.369),
        z * 1.71 + 0.694 * cos(mark.yaw) + 0.368 * sin(i * 4.131),
      );
      const u = sin(i * 3.541 + 1.174);
      const high = min(1, centre.y / 1.63);
      const power = (1.124 + strength * 1.347) * (0.737 + high * 0.39);
      const speed = power * (1.027 + u * 0.327);
      const spin = (i % 2 ? -1 : 1) * power * (1.752 + high * 1.383 + u * 0.61);
      mesh.userData.freight = true;
      FrostFX.loose.throwPiece(view, mesh, q, {
        angle,
        speed,
        lift: power * (0.521 + high * 0.827 - 0.32 * u),
        spin,
        side: 1.3 * sin(i * 4.631),
        material,
      });
      i++;
    }
  }
  function render(view) {
    const root = new T.Group(),
      entries = new Map(),
      g = view.game;
    const data = root.userData;
    for (const q of FrostCrates.stacks(g)) {
      if (!q.hp) continue;
      const f = new Form();
      build(q, () => f);
      const timber = f.bake(),
        hinge = new T.Group();
      const shade = Art.shadow(2.77, 2.973, 0.728);
      shade.position.set(q.x, 0.033, q.z);
      hinge.position.set(q.x, 0, q.z);
      hinge.add(timber);
      const b = { q, hinge, timber, shade, pins: [], last: null, t: -2, scale: 0, yaw: 0 };
      entries.set(q, b);
      root.add(hinge, shade);
      for (const m of q.marks) wound(b, m, -2);
    }
    data.contact = (p) => {
      if (p.material !== "wood") return null;
      const q = FrostCrates.near(g, p.x, p.z, 0.187);
      const b = entries.get(q);
      if (!b) return null;
      const result = (b.last = trace(b, p.x, p.y, p.z, p.angle + pi));
      if (!result) return p;
      if (p.point) Art.longarms.constrain(g, p.point, result.world);
      const { x, y, z } = result.world;
      return { x, y, z, facet: true };
    };
    data.impact = ({ q, mark, drive, hp }) => {
      const b = entries.get(q);
      if (!b) return;
      b.t = view.t;
      b.yaw = mark.yaw;
      b.scale = min(0.118, 0.019 + 0.0014 * mark.n);
      wound(b, mark, view.t);
      if (!hp) {
        split(view, b, mark, drive);
        Art.release(b.shade);
        Art.release(b.hinge);
        entries.delete(q);
        view.gl.shadowMap.needsUpdate = true;
        if (view.pc?.numbers !== 2 && !q.sealed)
          view.text.push({ x: q.x, z: q.z, s: "破拆", t: 0, c: "#ffe4a6", side: 0, echo: true });
      }
    };
    data.pick = (cast, depth, x, y) => {
      let target = null;
      for (const b of entries.values()) {
        if (!b.hinge.visible) continue;
        const t = b.tag;
        if (t && depth === Infinity && abs(t.x - x) < t.hw && abs(t.y - y) < 14) return b.q;
        const hit = cast.intersectObject(b.timber, true)[0];
        if (hit && hit.distance < depth) {
          depth = hit.distance;
          target = b.q;
        }
      }
      return target;
    };
    data.advance = (t, h) => {
      for (const b of entries.values()) {
        const { q, hinge, shade } = b;
        const known = !g.delve || g.delve.map.rooms[g.delve.map.owners[q.id]]?.known;
        const show = known && hypot(q.x - h.x, q.z - h.z) < (view.chase ? 38 : 24);
        hinge.visible = shade.visible = !!show;
        if (!show) continue;
        const dt = t - b.t;
        const a = dt < 0 || dt > 1 ? 0 : sin(31 * dt) * Math.exp(-7.72 * dt) * b.scale;
        hinge.rotation.set(a * cos(b.yaw), 0, -a * sin(b.yaw));
        for (const p of b.pins) {
          const age = t - p.t;
          if (age > 1.17) continue;
          p.pin.quaternion
            .copy(p.rest)
            .multiply(
              new T.Quaternion().setFromAxisAngle(forward, 0.192 * sin(65 * age) * Math.exp(-10.2 * age)),
            );
        }
      }
    };
    data.labels = (label) => {
      let best = null,
        r = 6.18;
      for (const b of entries.values()) {
        b.tag = null;
        if (!b.hinge.visible) continue;
        const q = b.q,
          dist = hypot(g.h.x - q.x, g.h.z - q.z);
        if (dist > r && g.target !== q) continue;
        if (FrostPhysics.obstacle(g, g.h, q, 0.061)?.crate !== q) continue;
        best = b;
        r = g.target === q ? 0 : dist;
      }
      if (!best) return;
      const q = best.q,
        [x, py] = view.project(q, 2.101);
      const y = py - 7;
      if (x < 56 || x > view.w - 56 || y < 54 || y > view.h - 63) return;
      const c = view.ctx;
      const name = q.sealed ? "封蜡箱 · 灯髓" : "木货堆";
      const hint = q.hp === 100 ? (g.delve ? "点击破拆" : "点击试击") : q.hp + " / 100";
      const size = view.pc?.ink ? 15 : 12;
      const width = (q.sealed ? 9.61 : 7.84) * size;
      best.tag = { x, y, hw: width / 2 };
      c.save();
      c.fillStyle = "rgba(14,13,11,.88)";
      c.fillRect(x - width / 2, y - 12, width, 25);
      c.strokeStyle = q.sealed ? "#ecb657" : "#92734c";
      c.strokeRect(x - width / 2, y - 12, width, 25);
      c.fillStyle = "#51392c";
      c.fillRect(x - width / 2 + 2, y + 9, width - 4, 2);
      c.fillStyle = q.hp > 50 ? "#f2c871" : "#e48444";
      c.fillRect(x - width / 2 + 2, y + 9, ((width - 4) * q.hp) / 100, 2);
      label(name + "  " + hint, x, y + 4, q.sealed ? "#ffe193" : "#f2e0bd", size);
      c.restore();
    };
    return root;
  }
  return render;
})();
