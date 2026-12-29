"use strict";
// The foam and gold edging pick out the predicted contacts. The mesh
// represents a locked path in arena metres. It is never a damage source.
const FrostGaleArt = (() => {
  const { T, tau } = Art,
    { Strokes } = FrostFX,
    G = FrostGale;
  const { sin, cos, atan2, hypot, PI, min, max } = Math;
  const tone = { ram: 0xff6225, tail: 0xffa727, vortex: 0x29d3d2, bolt: 0xb36aff, breach: 0xff382c };
  const pearl = 0xc9fcff,
    amber = 0xffd276;
  const tip = (color, w = 1) => [
    [-0.12 * w, color, 0],
    [-0.041 * w, color, 0.8],
    [0, 0xfffbdd, 1],
    [0.033 * w, color, 0.94],
    [0.13 * w, color, 0],
  ];
  const point = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r];
  const sector = (a, w, r, h = 0) => [sin(a) * r + cos(a) * w, h, cos(a) * r - sin(a) * w];
  const cap = (x) => max(0, min(1, x));
  const dist = (p, q) => hypot(q.x - p.x, q.z - p.z);
  const blend = (a, b, u) => a + (b - a) * u;
  function mesh(root, f, name, y = 0.072, glow = true) {
    const o = f.mesh(glow);
    o.position.y = y;
    o.name = name;
    root.add(o);
    return o;
  }
  function front(f, a, r, sign, tint) {
    f.triangle(sector(a, -0.16, r), sector(a, 0.16, r), point(a, r - 0.42 * sign), tint);
    for (const w of [-1, 1])
      f.band(1, tip(tint, 0.41), (u, d) => sector(a, w * 0.276 * u, r - 0.19 * sign + 0.4 * u * sign + d));
  }
  function lane(a, root) {
    const ram = a.motion === "ram",
      ink = tone[a.motion],
      r = G.range[a.motion];
    const start = ram ? G.offset(a.start, a.bearing, 1.48) : a.origin;
    const end = ram ? G.offset(a.end, a.bearing, 1.48) : a.end;
    const span = max(0.01, dist(start, end));
    root.position.set(start.x, 0, start.z);
    root.rotation.y = atan2(end.x - start.x, end.z - start.z);
    const bank = new Strokes(),
      shine = new Strokes(),
      crest = new Strokes(),
      pursuit = new Strokes();
    bank.band(
      1,
      [
        [-r, ink, 0.37],
        [-r * 0.78, ink, 0.195],
        [0, ink, 0.072],
        [r * 0.78, ink, 0.195],
        [r, ink, 0.37],
      ],
      (u, w) => [w, 0, span * u]
    );
    // Rounded ends are the same swept circles used by the simulation,
    // not the much larger span between the far ends of its wings.
    for (const d of [-1, 1]) {
      const z = d === 1 ? span : 0,
        arc = d === 1 ? -PI / 2 : PI / 2;
      shine.band(36, tip(ink, 0.94), (t, w) => {
        const p = point(arc + PI * t, r + w);
        p[2] += z;
        return p;
      });
      bank.band(
        36,
        [
          [0, ink, 0.07],
          [r, ink, 0.34],
        ],
        (t, w) => {
          const p = point(arc + PI * t, w);
          p[2] += z;
          return p;
        }
      );
      shine.band(1, tip(ink, 0.88), (u, w) => [d * r + w, 0, u * span]);
      shine.band(1, tip(ink, 0.27), (u, w) => [d * (r - 0.18) + w, 0, u * span]);
      for (let z = 1.28; z < span; z += 1.42) {
        shine.band(1, tip(ink, 0.51), (t, w) => [d * (r - 0.29) * t, 0, z - 0.414 * t + w]);
      }
    }
    if (!ram)
      shine.band(24, tip(ink, 0.46), (u, w) => [w + 0.106 * sin(67 * u) * sin(PI * u), 0.014, u * span]);
    mesh(root, bank, "Wake", 0.07, false);
    const line = mesh(root, shine, "Locked course", 0.076);
    crest.band(1, tip(ink, 1.3), (u, w) => [(u * 2 - 1) * r, 0, w]);
    const marker = mesh(root, crest, "Collision front", 0.122);
    pursuit.band(
      1,
      [
        [-r, ink, 0.21],
        [0, ink, 0.09],
        [r, ink, 0.21],
      ],
      (u, w) => [w, 0, u]
    );
    const rising = mesh(root, pursuit, "Tide of the charge", 0.08);
    const drag = new Strokes();
    if (ram)
      for (const sign of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          drag.band(
            12,
            [
              [-0.09, 0x81dffb, 0],
              [0, pearl, 0.79],
              [0.06, 0x44eef7, 0],
            ],
            (t, w) => [
              sign * (0.86 + i * 0.33 + 0.84 * t + w),
              0.12 + sin(0.47 * i + t * PI) * (0.22 + i * 0.08),
              -1.05 - (3.04 - i * 0.22) * t,
            ]
          );
        }
      }
    const spray = ram ? mesh(root, drag, "Spray", 0.03) : null;
    return (e, f, flow) => {
      line.material.opacity = 0.64 + 0.34 * f;
      const run = a.beat === 1 && ram;
      const z = run ? min(span, dist(e, a.start)) : span * f;
      marker.position.z = z;
      marker.material.opacity = 0.69 + 0.29 * f;
      rising.scale.z = max(0.001, z);
      rising.material.opacity = run ? 0.51 : 1;
      if (spray) {
        spray.position.z = z;
        spray.visible = run && flow;
        spray.material.opacity = sin(PI * e.u);
      }
    };
  }
  function disc(a, root) {
    const tail = a.motion === "tail",
      eddy = a.motion === "vortex";
    const r = G.range[a.motion],
      ink = tone[a.motion],
      p = a.end;
    root.position.set(p.x, 0, p.z);
    const band = new Strokes(),
      warn = new Strokes(),
      ticks = new Strokes(),
      swell = new Strokes();
    band.ring(0, [
      [0, ink, 0.14],
      [r * 0.68, ink, 0.058],
      [r * 0.9, ink, 0.159],
      [r, ink, 0.26],
    ]);
    mesh(root, band, "Storm rim", 0.061, false);
    warn.ring(r, tip(ink, 0.95));
    for (let i = 0; i < 12; i++) {
      const ang = (i * PI) / 6;
      warn.ring(r - 0.187, tip(ink, 0.31), ang + 0.078, 0.368);
      if (eddy && i % 2 === 0) front(warn, ang, r - 0.31, 1, pearl);
      if (!eddy && !tail && i % 3 === 0) front(warn, ang, r - 0.33, -1, amber);
      if (tail && i % 3 === 0) {
        ticks.band(1, tip(amber, 0.54), (t, w) => point(ang + a.side * t * 0.21, r - 0.32 + w));
        ticks.triangle(
          point(ang + a.side * 0.222, r - 0.41),
          point(ang + a.side * 0.222, r - 0.23),
          point(ang + a.side * 0.341, r - 0.32),
          amber,
          1
        );
      }
      if (eddy && i % 3 === 0) {
        ticks.band(
          33,
          [
            [-0.059, 0x55a3db, 0],
            [-0.015, 0x56c9d9, 0.42],
            [0, pearl, 0.77],
            [0.14, 0x52c5e1, 0],
          ],
          (t, w) => point(ang + 1.75 * t, r - 0.7 - (r - 1.07) * t + w, 0.52 * sin(t * PI))
        );
      }
    }
    if (!eddy && !tail) {
      warn.ring(0.5, tip(ink, 0.58));
      for (let i = 0; i < 4; i++)
        ticks.band(1, tip(ink, 0.37), (t, w) => sector((i * PI) / 2, w, 0.3 + 1.24 * t));
    }
    if (tail) {
      for (const d of [-1, 1]) ticks.band(10, tip(ink, 0.51), (t, w) => [d * 0.65 + w, 0, -2.82 * t]);
      ticks.ring(0.65, tip(ink, 0.58));
      ticks.band(23, tip(ink, 0.61), (t, w) => [
        (0.65 + w) * cos(PI * t),
        0,
        -2.82 - (0.65 + w) * sin(PI * t),
      ]);
      ticks.band(
        1,
        [
          [-0.64, ink, 0.42],
          [0, 0xffffff, 0.19],
          [0.64, ink, 0.42],
        ],
        (t, w) => [w, 0, -2.82 * t]
      );
    }
    const rim = mesh(root, warn, "Impact area", 0.081);
    const spin = mesh(root, ticks, "Weather vane", 0.122);
    swell.ring(r, tip(ink, 0.64));
    const surge = mesh(root, swell, "Pressure wave", 0.09);
    return (e, f, flow) => {
      rim.material.opacity = 0.69 + 0.3 * f;
      spin.rotation.y = tail ? e.angle : eddy ? 3.1 * f * a.side * (flow ? 1 : 0) : PI / 4;
      spin.material.opacity = tail && a.beat === 1 ? 1 : 0.74;
      const radius = eddy ? 1 - 0.932 * f : 0.08 + 0.92 * f;
      surge.scale.set(radius, 1, radius);
    };
  }
  function mount(view) {
    view.galeFx = { group: null, action: null, paint: null };
  }
  function update(view) {
    const r = view.game.gale,
      fx = view.galeFx;
    const a = r?.action;
    if (!fx) return;
    if (r?.tide || fx.surf) FrostTidewallArt.update(view);
    if (fx.action !== a) {
      if (fx.group) Art.release(fx.group);
      fx.action = a;
      fx.group = null;
      fx.paint = null;
      if (a) {
        const root = (fx.group = new T.Group());
        root.name = "Storm path";
        fx.paint = a.motion === "ram" || a.motion === "bolt" ? lane(a, root) : disc(a, root);
        view.scene.add(root);
      }
    }
    if (!a) return;
    fx.group.visible = !view.game.result && a.beat !== 2 && !a.fired && !a.hit;
    if (!fx.group.visible) return;
    // The vane reaches the outer rim right at the hit. The wind-up and
    // the visible part of the attack both count towards this warning.
    const t = r.t.wind * (1 - r.phase * 0.047) * a.meta.wind;
    const duration = t + (G.contact[a.motion] || 0) * a.meta.strike;
    const u = cap((a.beat ? t + a.t : a.t) / duration);
    fx.paint(r.owner, u, view.feedback !== 0);
  }
  // Use the instantaneous hook position only for the visible origin of
  // the arc. Its centre line and terminal point are fixed by the model.
  function lightning(view, p) {
    const o = view.units.get(view.game.gale.owner);
    const socket = o?.userData.hooks?.[p.side < 0 ? 0 : 1];
    const origin = socket
      ? socket.getWorldPosition(new T.Vector3())
      : new T.Vector3(p.origin.x, 1.56, p.origin.z);
    const target = p.end,
      span = dist(origin, target);
    const arcing = new Strokes(),
      n = max(4, Math.ceil(span * 2.68));
    const beam = [];
    for (let j = 0; j <= n; j++) {
      const f = j / n,
        k = sin(PI * f);
      const x = blend(origin.x, target.x, f) + k * 0.125 * sin(17.762 * j);
      const y = blend(origin.y, 0.186, f) + k * (0.19 * cos(4.8 * j) + 0.09 * sin(114 * f));
      const z = blend(origin.z, target.z, f) + k * 0.095 * cos(26.197 * j);
      beam.push([x, y, z, 0.114 + 0.21 * k]);
      if (j > 0 && j % 4 === 0) {
        const d = sin(j * 8.231);
        arcing.ribbon(
          [
            [x, y, z, 0.124],
            [x + 0.39 * d, y + 0.16, z - 0.13, 0.079],
            [x + 0.3 * d, y * 0.67, z - 0.33, 0.065],
            [x + 0.66 * d, 0.06, z - 0.63, 0.02],
          ],
          0x99ceff,
          0.82
        );
      }
    }
    arcing.ribbon(beam, tone.bolt);
    const m = arcing.mesh();
    m.name = "Harpoon thunderbolt";
    view.timed(
      m,
      0.383,
      (t) => (m.material.opacity = (1 - t * t) * (t < 0.272 || (t > 0.48 && t < 0.63) ? 1 : 0.31))
    );
  }
  function foam(view, p) {
    const release = p.name === "break",
      death = p.name === "death",
      hit = p.name === "hit";
    const r = release ? 2.36 : death ? 4.48 : hit ? G.range[p.motion] : 3.45;
    const ink = release ? amber : p.motion === "breach" && hit ? 0xff8951 : 0x6cd8ff;
    const root = new T.Group(),
      crest = new Strokes(),
      spray = new Strokes();
    root.name = release ? "Snapped clasps" : "Breaker";
    root.position.set(p.x, 0, p.z);
    crest.ring(r, tip(ink, 1.19));
    const count = release ? 11 : death ? 47 : 32;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996,
        b = r * (0.41 + 0.39 * sin(13 * a)),
        d = 0.09 + 0.067 * cos(11 * a),
        h = 1.04 + 0.87 * cos(3.72 * a);
      if (i % 2) crest.ring(b + 0.81, tip(ink, 0.62), a, 0.49);
      spray.band(
        5,
        [
          [-d, ink, 0],
          [-0.37 * d, ink, 0.71],
          [0.1 * d, pearl, 0.92],
          [d, ink, 0],
        ],
        (u, w) => sector(a, w * (1.27 - u), b + 0.26 + 0.49 * u, h * sin(1.84 * u) + 0.12)
      );
      for (let k = 0; k < 3; k++) {
        const v = 0.59 + 0.42 * k,
          H = h + v * 0.32;
        spray.triangle(
          sector(a, -0.031, b + v, H),
          sector(a, 0.033, b + v, H),
          sector(a, 0.024, b + v + 0.16, H + 0.18),
          release ? amber : pearl,
          0.89
        );
      }
    }
    const ring = mesh(root, crest, "Foam", 0.147),
      salt = mesh(root, spray, "Spray", 0);
    const animate = (u) => {
      const v = 1 - (1 - u) * (1 - u),
        s = 0.35 + v * 0.92;
      ring.material.opacity = (1 - v) * 0.99;
      ring.scale.set(s, 1, s);
      salt.material.opacity = cap(1.26 - u * 1.37);
      const radius = 0.49 + v * 0.76;
      salt.scale.set(radius, 0.13 + sin(u * PI) * 0.92, radius);
      salt.rotation.y = u * 0.4;
    };
    animate(0.001);
    view.timed(root, death ? 1.24 : release ? 0.78 : 0.657, animate);
  }
  function event(view, p) {
    if (p.motion === "tide") return FrostTidewallArt.splash(view, p);
    if (p.name === "hit" && p.motion === "bolt") {
      lightning(view, p);
      return;
    }
    if (view.feedback === 0) return;
    if (["hit", "break", "change", "death"].includes(p.name)) foam(view, p);
  }
  return { mount, update, event };
})();
if (typeof module !== "undefined") module.exports = FrostGaleArt;
