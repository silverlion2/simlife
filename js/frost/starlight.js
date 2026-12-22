"use strict";
// Marks are attached to the enemy root, while bursts keep the position
// of the original strike. Strokes merge the facets into a single draw.
FrostFX.starlight = (() => {
  const { T, pi, tau, random, release } = Art,
    { Strokes } = FrostFX;
  const hue = [0xffbf52, 0xff5523, 0x4bdfff, 0xc884ff];
  const light = [0xfff0ab, 0xffc445, 0xcdffff, 0xf9daff];
  const polar = (angle, r, y) => [Math.sin(angle) * r, y, Math.cos(angle) * r];
  function emblem(id) {
    const f = new Strokes(),
      n = [4, 5, 6, 3][id];
    const c = hue[id],
      pale = light[id];
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      f.ring(
        0.852,
        [
          [-0.03, c, 0],
          [0, pale, 0.78],
          [0.032, c, 0],
        ],
        a + 0.124,
        tau / n - 0.253,
      );
      const tip = polar(a, 0.937, 0.005);
      const left = polar(a - 0.071, 0.822, 0.021),
        right = polar(a + 0.071, 0.822, 0.021);
      f.triangle(left, right, tip, pale, 0.947);
      f.triangle(left, right, polar(a, 0.653, 0.021), c, 0.781);
      f.band(
        8,
        [
          [0, c, 0],
          [0.212, c, 0.313],
          [0.814, pale, 0.654],
          [1, c, 0],
        ],
        (t, r) => polar(a + 0.37 * t, 0.81 + 0.064 * r, 0.045 + (0.321 * r + 0.09) * (1 - t) ** 2),
      );
    }
    return f.mesh();
  }
  function track(actor, e, g, t) {
    const rig = actor.userData,
      id = e.star?.id;
    if (rig.trace && rig.trace.userData.path !== id) {
      release(rig.trace);
      rig.trace = null;
    }
    if (id == null) return;
    if (!rig.trace) {
      rig.trace = emblem(id);
      rig.trace.userData.path = id;
      actor.add(rig.trace);
    }
    const ring = rig.trace;
    ring.position.y = 0.133;
    ring.rotation.y = t * 0.767 - e.angle;
    ring.scale.setScalar(e.kind === 2 ? 1.51 : e.elite ? 1.226 : 1.056);
    ring.material.opacity = Math.min(1, 3 * (e.star.until - g.time)) * (0.82 + 0.153 * Math.cos(8.26 * t));
  }
  function flash(id) {
    const f = new Strokes();
    const ink = hue[id],
      pale = light[id];
    const count = [8, 13, 9, 15][id];
    const seed = random(721 + 389 * id);
    f.ring(0.957, [
      [-0.32, ink, 0],
      [-0.12, ink, 0.29],
      [0, pale, 0.961],
      [0.051, ink, 0],
    ]);
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count;
      if (id === 0) {
        // A ring of iron fins driven into the ground at an angle.
        const tip = polar(a, 1.06, 0.094);
        for (const d of [-1, 1]) {
          f.triangle(
            tip,
            polar(a + 0.112 * d, 0.821, 0.046),
            polar(a, 0.744, 0.401),
            d < 0 ? pale : ink,
            0.93,
          );
          f.triangle(tip, polar(a + 0.079 * d, 0.898, 0.052), polar(a, 1.421, 0.028), ink, 0.51);
        }
        f.ring(
          0.623,
          [
            [-0.027, ink, 0],
            [0, pale, 0.827],
            [0.046, ink, 0],
          ],
          a + 0.056,
          0.56,
        );
      } else if (id === 1) {
        const r = 0.753 + 0.177 * seed(),
          h = 0.582 + 0.391 * seed();
        f.band(
          10,
          [
            [-1, ink, 0],
            [-0.39, 0xff5b0d, 0.744],
            [0, pale, 0.898],
            [0.318, ink, 0.643],
            [1, ink, 0],
          ],
          (k, x) =>
            polar(
              a + x * 0.169 * (1 - k) + k * 0.267,
              r + 0.108 * Math.sin(pi * k),
              0.026 + h * k * (1 - 0.51 * x * x),
            ),
        );
        f.ring(
          r,
          [
            [-0.166, ink, 0],
            [0, pale, 0.659],
            [0.039, ink, 0],
          ],
          a,
          0.395,
        );
      } else if (id === 2) {
        const y = 0.72 + seed() * 0.91;
        const point = polar(a, 1.26, y);
        for (const d of [-1, 1]) {
          const side = polar(a + 0.138 * d, 0.815, 0.18);
          f.triangle(side, polar(a, 0.981, 0.07), point, d === 1 ? 0x288acb : pale, d === 1 ? 0.679 : 0.955);
          f.triangle(side, polar(a, 0.543, 0.07), point, ink, 0.731);
        }
        f.ribbon(
          [
            [...polar(a, 0.965, 0.07), 0.059],
            [...point, 0.013],
          ],
          pale,
          0.843,
        );
      } else {
        const start = 0.171 + 0.134 * seed();
        const bolts = Array.from({ length: 8 }, (_, j) => {
          const n = j / 7;
          return [
            ...polar(
              a + 0.12 * (seed() - 0.5) + 0.281 * n,
              start + 0.849 * n,
              0.042 + 0.203 * seed() + (i % 3 ? 0.634 : 2.113) * n * n,
            ),
            0.072 * (1 - n) + 0.011,
          ];
        });
        f.ribbon(bolts, ink);
      }
    }
    return f.mesh();
  }
  function erupt(view, { unit, id, contact }) {
    const p = FrostLattice.paths[id],
      x = contact.x,
      z = contact.z;
    const r = [1.616, 3.8, 1.388, 1.819][id] * (unit.kind === 2 && id !== 1 ? 1.38 : 1);
    const effect = flash(id);
    effect.position.set(x, 0.075, z);
    effect.rotation.y = contact.angle;
    const scale = view.feedback === 0 ? 0.54 : 0.898;
    view.timed(effect, [0.383, 0.527, 0.482, 0.347][id], (u) => {
      const pct = 1 - (1 - u) ** 4;
      effect.scale.set(
        0.28 + pct * (r - 0.28),
        (0.25 + 0.79 * Math.sin(Math.sqrt(u) * pi)) * (unit.kind === 2 ? 1.471 : 1),
        0.28 + pct * (r - 0.28),
      );
      effect.rotation.y = contact.angle + [0, 0.798, 0.116, 1.511][id] * u;
      effect.material.opacity = scale * (1 - u * u) ** 2 * (id === 3 ? 0.797 + 0.203 * Math.sin(46 * u) : 1);
    });
    if (view.pc?.numbers !== 2)
      view.text.push({ x, z, t: 0, side: contact.yaw * 26, s: p.title, c: p.color, title: true });
  }
  function badge(ctx, x, y, e, time) {
    const info = FrostLattice.paths[e.star.id],
      color = info.color;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#100f18";
    ctx.beginPath();
    ctx.arc(0, 0, 10.8, 0, tau);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.713;
    ctx.beginPath();
    ctx.arc(0, 0, 10, -pi * 0.5, -pi * 0.5 + (tau * Math.max(0, e.star.until - time)) / FrostLattice.life);
    ctx.stroke();
    ctx.font = "bold 12px 'Noto Serif CJK SC','SimSun',serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(info.name, 0, 0);
    ctx.restore();
  }
  return { track, erupt, badge };
})();
