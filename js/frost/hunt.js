"use strict";
// Attack signals are attached to one live attack, never a second timer.
// Interruptions hide both the hot edge and the impending impact.
FrostFX.hunt = (() => {
  const W = FrostWild,
    { Strokes } = FrostFX,
    { pi, tau } = Art;
  const danger = 0xff5126,
    fire = 0xff8c3f,
    cream = 0xfff3c9,
    blue = 0x85f5ff;
  const at = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const edge = [
    [-0.144, danger, 0.158],
    [-0.044, fire, 0.462],
    [-0.017, cream, 0.984],
    [0, danger, 0.896],
    [0.046, danger, 0],
  ];
  function lane(s, length, r, angle, arrow, cap = r) {
    const x = Math.sin(angle),
      z = Math.cos(angle);
    const local = (a, b, y = 0) => [a * z + b * x, y, b * z - a * x];
    for (const d of [-1, 1]) {
      s.band(2, [[-r, danger, 0.197], [-0.37, danger, 0.136], ...edge], (u, w) =>
        local(d * (r + w), u * length),
      );
      if (arrow) {
        for (let j = 0; j < Math.max(1, Math.floor(length / 1.62)); j++) {
          const h = 1.62 * j;
          s.triangle(local(0, h + 0.644), local(d * 0.479, h + 0.165), local(0, h + 0.346), fire, 0.474);
        }
      }
    }
    s.band(24, edge, (u, w) =>
      local((r + w) * Math.sin(u * pi - pi / 2), length + (cap + w) * Math.cos(u * pi - pi / 2)),
    );
    s.band(24, edge, (u, w) =>
      local((r + w) * Math.sin(u * pi - pi / 2), -(cap + w) * Math.cos(u * pi - pi / 2)),
    );
  }
  function storm(s, p) {
    const width = p.r - p.inner;
    s.ring(p.r, [[-width, danger, 0.252], [-width + 0.061, danger, 0.157], [-0.4, danger, 0.124], ...edge]);
    s.ring(p.inner, [
      [-0.51, 0x02fcbf, 0.041],
      [-0.19, 0x02fcbf, 0.263],
      [-0.056, 0x02fcbf, 0.782],
      [-0.022, blue, 1],
      [0.021, cream, 0.958],
      [0.066, danger, 0.74],
      [0.267, danger, 0],
    ]);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8,
        r = p.inner;
      s.triangle(at(a - 0.123, r - 0.085), at(a + 0.123, r - 0.085), at(a, r - 0.328), blue, 0.637);
    }
    for (let i = 0; i < 19; i++) {
      const a = (tau * i) / 19;
      for (const r of [p.inner + 0.91, p.inner + 2.36]) {
        s.triangle(at(a - 0.107, r), at(a + 0.107, r), at(a, r + 0.321), fire, 0.22);
      }
    }
  }
  function warn(v, e) {
    const p = e.hunt;
    const s = new Strokes(),
      c = new Strokes(),
      id = p.id;
    const jaw = p.teeth ?? p.length,
      start = id === 1 ? Math.min(jaw, p.jawStart || 0) : 0;
    const x = p.x + Math.sin(p.angle) * start,
      z = p.z + Math.cos(p.angle) * start;
    if (id === 2) storm(s, p);
    else if (id === 1) lane(s, jaw - start, p.r, 0, true, p.cap);
    else for (const { a, length } of p.flights) lane(s, length, p.r, a, false);
    const m = s.mesh(),
      b = p.max + p.span + 1.32;
    m.position.set(x, 0.104, z);
    m.rotation.y = p.angle;
    v.timed(m, b, () => {
      m.visible = e.hunt === p && e.hp > 0 && (id === 2 || !p.fired);
      if (m.visible) m.material.opacity = p.fired ? 0.372 : 0.521 + 0.48 * W.charge(p);
    });
    if (id === 2) {
      c.ring(1, [
        [-0.197, danger, 0],
        [-0.041, danger, 0.95],
        [0, cream, 1],
        [0.049, fire, 0.82],
        [0.123, danger, 0],
      ]);
      for (let i = 0; i < 39; i++) {
        const a = (i * tau) / 39;
        c.triangle(
          at(a, 0.91, 0.017),
          at(a + 0.032, 1.014, 0.041),
          at(a + 0.027, 0.968, 0.144 + (i % 3) * 0.156),
          i % 3 ? fire : cream,
          0.792,
        );
      }
    } else {
      const traces = id === 1 ? [{ a: 0, length: jaw - start }] : p.flights;
      for (const { a, length } of traces) {
        c.ribbon(
          [
            [...at(a, 0.135), 0.229],
            [...at(a, length * 0.641), 0.132],
            [...at(a, length), 0.061],
          ],
          id === 1 ? cream : blue,
        );
      }
    }
    const cursor = c.mesh();
    cursor.position.set(x, 0.139, z);
    cursor.rotation.y = p.angle;
    v.timed(cursor, b, () => {
      cursor.visible = e.hunt === p && e.hp > 0 && !p.fired;
      if (!cursor.visible) return;
      const q = W.charge(p);
      if (id === 2) {
        const r = p.r - (p.r - p.inner) * q;
        cursor.scale.set(r, 0.326, r);
        cursor.material.opacity = 0.489;
      } else {
        cursor.scale.set(q, 1, q);
        cursor.material.opacity = 0.259 + q * 0.537;
      }
    });
  }
  // Keep the two rims a constant world-space distance apart. Scaling
  // a unit ring would widen the damaging belt as it reached the player.
  function wavefront(v, e, p) {
    const wave = new Strokes();
    const limit = FrostQuake.half;
    const chars = [
      [-limit, danger, 0],
      [-0.167, danger, 0.392],
      [-0.096, fire, 0.714],
      [-0.037, cream, 0.963],
      [0, cream, 1],
      [0.029, fire, 0.9],
      [0.121, danger, 0.441],
      [limit, danger, 0],
    ];
    const offsets = [],
      columns = v.quality === "fast" ? 64 : 96;
    wave.band(columns, chars, (u, w, i) => {
      const a = tau * u,
        ridge = Math.cos(a * 13) * Math.cos(a * 9);
      offsets.push({
        s: Math.sin(a),
        c: Math.cos(a),
        w,
        h: (0.187 + 0.063 * ridge) * Math.max(0, 1 - Math.abs(w + 0.052) / 0.133),
      });
      return [0, 0, 0];
    });
    const crest = wave.mesh();
    crest.userData.crest = p;
    const attr = crest.geometry.attributes.position;
    attr.setUsage(Art.T.DynamicDrawUsage);
    crest.frustumCulled = false;
    crest.position.set(p.x, 0.057, p.z);
    let at = 0;
    const spray = (x, z, yaw, size, force) => v.feedback && v.treads?.pound?.(x, z, yaw, size, force);
    spray(p.x, p.z, p.angle, 1.37, 1.269);
    v.timed(crest, p.span + 0.146, () => {
      crest.visible = e.hunt === p && e.hp > 0;
      if (!crest.visible) return;
      const r = W.ring(p);
      const gain = 1 - 0.367 * W.progress(p);
      let lift = gain;
      for (let i = 0; i < offsets.length; i++) {
        const { s, c, w, h } = offsets[i];
        if (i % chars.length === 0) {
          const ground = FrostTraction.paving(v.game, p.x + s * r, p.z + c * r);
          lift = ground === "ash" ? 0.623 * gain : gain;
        }
        const d = Math.max(p.inner, Math.min(p.r, r + w));
        attr.setXYZ(i, d * s, h * lift, d * c);
      }
      attr.needsUpdate = true;
      while (at < 18 && r >= p.inner + ((p.r - p.inner) * (at + 0.125)) / 18) {
        // Released grit trails the moving lip and lands under gravity.
        const yaw = p.angle + at * 2.39996;
        const d = p.inner + ((p.r - p.inner) * (at + 0.125)) / 18;
        const x = p.x + d * Math.sin(yaw),
          z = p.z + d * Math.cos(yaw);
        if (!v.game.trail || v.game.combatFloor(x, z))
          spray(x, z, yaw + pi, 0.676, FrostTraction.paving(v.game, x, z) === "ash" ? 0.849 : 0.523);
        at++;
      }
    });
  }
  function strike(v, e) {
    const s = new Strokes(),
      p = e.hunt;
    if (p.id === 1) {
      for (const d of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const stroke = [];
          for (let j = 0; j < 14; j++) {
            const r = j / 13;
            stroke.push([
              d * (0.58 + 0.071 * i + 0.21 * Math.sin(pi * r)),
              1.146 + 0.08 * i - 0.512 * r,
              -r * 2.476,
              0.078 * (1 - r) + 0.003,
            ]);
          }
          s.ribbon(stroke, i === 0 ? cream : 0xedb453, 0.39);
        }
    } else if (p.id === 2) {
      wavefront(v, e, p);
      v.sparks(e, 0xff7a26, 19);
      for (let i = 0; i < 18; i++) {
        const a = (tau * i) / 18;
        s.ribbon(
          [
            [...at(a, 0.438, 0.51), 0.231],
            [...at(a, 0.91, 0.889), 0.136],
            [...at(a, 1.819, 1.65 - (i % 5) * 0.17), 0.004],
          ],
          fire,
          0.79,
        );
      }
    } else {
      for (const a of W.volley) {
        s.ribbon(
          [
            [...at(a, 0.163, 1.76), 0.29],
            [...at(a, 1.71, 1.19), 0.107],
            [...at(a, 3.2, 0.93), 0.016],
          ],
          blue,
          0.782,
        );
      }
      v.sparks(e, blue, 14);
    }
    const m = s.mesh();
    m.rotation.y = p.angle;
    v.timed(m, p.span + 0.13, (u) => {
      // Rush lines only follow the advancing leap. Clear them at once
      // on a block, a bite or a knockdown, even during hit stop.
      m.visible = e.hp > 0 && (p.id !== 1 || e.hunt === p);
      m.position.set(e.x, 0.051, e.z);
      m.scale.setScalar(0.387 + 0.693 * Math.sin(pi * u * 0.835));
      m.material.opacity = 1 - u;
    });
  }
  function feather(p) {
    const f = new Art.Form(),
      s = new Strokes(),
      light = Art.lit(0xf1ffff),
      facet = Art.lit(0x368cd3),
      ice = Art.lit(blue);
    f.sweep(
      light,
      [
        [0, 0, -0.732, 0.006],
        [0, 0, -0.321, 0.051],
        [0, 0, 0.114, 0.092],
        [0, 0, 0.331, 0.003],
      ],
      6,
    );
    for (const d of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const u = 0.117 - 0.168 * j,
          x = 0.127 + 0.031 * j;
        f.sweep(
          j === 1 ? ice : facet,
          [
            [0, 0, u, 0.067],
            [d * x, 0.041, u - 0.123, 0.068],
            [d * (x + 0.069), 0.024, u - 0.392, 0.005],
          ],
          5,
        );
        s.ribbon(
          [
            [d * x, 0, u - 0.128, 0.164],
            [d * (x + 0.064), 0.023, u - 0.493, 0.104],
            [d * 0.066, 0.059, u - 1.28, 0.004],
          ],
          blue,
          0.78,
        );
      }
    }
    s.ribbon(
      [
        [0, 0, 0.315, 0.192],
        [0, 0, -0.436, 0.29],
        [0, 0.01, -1.718, 0.001],
      ],
      blue,
      0.997,
    );
    const radius = p.flight.r;
    s.band(
      46,
      [
        [-0.229, blue, 0],
        [-0.08, 0x5df4ff, 0.185],
        [-0.024, 0x5df4ff, 0.546],
        [0, cream, 0.871],
        [0.043, danger, 0],
      ],
      (a, w) => at(tau * a, radius + w, -0.838),
    );
    const g = s.mesh();
    g.rotation.y = Math.atan2(p.vx, p.vz);
    g.add(f.bake(), Art.halo(0x2aa5ff, 1.64, 0.79));
    return g;
  }
  function event(v, type, e) {
    if (type === "prowl") warn(v, e);
    else if (type === "pounce") strike(v, e);
    else if (type === "disrupt" && e.hp > 0) v.pulse(e, blue, 1.283);
  }
  return { event, feather };
})();
