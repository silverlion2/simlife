"use strict";
// A small, split-tailed favour rather than a second battle standard.
// Only the woven ends and the chase lights move independently. The
// fittings, wound rope, casting line and track all use simulation metres.
const FrostStreamerArt = (() => {
  const { T, Form, tau, alloy, lit, release } = Art;
  const { Strokes } = FrostFX;
  const S = FrostStreamer;
  const { sin, cos, PI, min, max, abs } = Math;
  const clamp = (x) => max(0, min(1, x));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const sides = [-1, 1];
  const iron = alloy(0x302834),
    brass = alloy(0xb07539),
    gilt = alloy(0xf4c882),
    silver = alloy(0xceecee);
  const outline = 0xffce66,
    flax = 0xfff0b3,
    jade = 0x65ffbc,
    ice = 0xb9f8ff;
  const palette = [
    { cloth: 0x08785e, bright: 0x54e6ad, core: jade },
    { cloth: 0xb0411b, bright: 0xf09b36, core: 0xffcf4c },
    { cloth: 0x2557a4, bright: 0x75cfef, core: ice },
  ];
  const cache = new WeakMap();
  const polar = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r];
  function group(parent, name) {
    const o = new T.Group();
    o.name = name;
    parent.add(o);
    return o;
  }
  function bake(parent, f, name) {
    const o = f.bake();
    o.traverse((p) => (p.castShadow = p.receiveShadow = false));
    o.name = name;
    parent.add(o);
    return o;
  }
  function ink(parent, f, name, y = 0.082, glow = false) {
    const o = f.mesh(glow);
    o.name = name;
    o.position.y = y;
    o.renderOrder = 1;
    parent.add(o);
    return o;
  }
  // Two selvedges are woven into each strip. Integrate unit-length
  // sections down the hems. A gust can twist or lift a ribbon, never
  // stretch it. Phase lag keeps the tips moving after a reversal.
  function ribbons(parent, colors, small) {
    const rows = small ? 13 : 24;
    const widths = [-1, -0.83, -0.71, -0.23, 0, 0.23, 0.71, 0.83, 1];
    const stride = widths.length,
      count = (rows + 1) * stride;
    const geo = new T.BufferGeometry();
    const field = new T.BufferAttribute(new Float32Array(2 * count * 3), 3).setUsage(T.DynamicDrawUsage);
    const shades = [],
      faces = [],
      tint = new T.Color();
    for (let d = 0; d < 2; d++)
      for (let i = 0; i <= rows; i++)
        for (let j = 0; j < stride; j++) {
          const k = d * count + i * stride + j;
          const rim = abs(widths[j]);
          const gold = rim > 0.8 || i === rows - 2 || i === 1;
          const body = rim < 0.3 || (i + d) % 5 ? colors.cloth : colors.bright;
          const color = gold ? (rim > 0.9 ? 0x8c5228 : flax) : body;
          tint.setHex(color).multiplyScalar(gold ? 1.34 : 0.9 + 0.32 * cos(0.9 * i + 2 * widths[j]));
          shades.push(tint.r, tint.g, tint.b);
          if (i && j) faces.push(k - stride - 1, k - stride, k, k - stride - 1, k, k - 1);
        }
    geo.setIndex(faces);
    geo.setAttribute("position", field);
    geo.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    geo.boundingSphere = new T.Sphere(new T.Vector3(0, -0.31, 0), 1.31);
    const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    const mesh = new T.Mesh(geo, material);
    mesh.name = "Woven forked tails";
    parent.add(mesh);
    return (t, wind, flow, yaw) => {
      for (let d = 0; d < 2; d++) {
        const hand = sides[d],
          pitch = (0.719 + d * 0.124) / rows;
        let x = hand * 0.067 * cos(yaw),
          y = -0.174,
          z = -hand * 0.067 * sin(yaw);
        for (let i = 0; i <= rows; i++) {
          const v = i / rows,
            phase = 7.4 * t - 6.9 * v + d;
          const sway = 0.16 * sin(3.4 * t - 3.8 * v) + 0.13 * sin(phase);
          const spread = hand * (0.18 + 0.23 * v) + sway * v;
          const angle = 0.16 + wind * (0.89 + 0.28 * v) + flow * (0.09 + v * (0.17 + 0.31 * sin(phase)));
          if (i) {
            const curl = sin(spread),
              gust = -cos(spread) * sin(angle);
            const dx = curl * cos(yaw),
              dy = -cos(spread) * cos(angle),
              dz = gust - curl * sin(yaw);
            const unit = pitch / Math.hypot(dx, dy, dz);
            x += unit * dx;
            y += unit * dy;
            z += unit * dz;
          }
          const twist = hand * 0.26 + v * (0.4 + 0.54 * cos(phase - 0.98));
          const width = 0.058 + 0.034 * sin(PI * v) + 0.022 * v;
          for (let j = 0; j < stride; j++) {
            const w = widths[j],
              reach = w * width * 1.176;
            // Lift the selvedges around the inextensible centre thread.
            // Only the final short section is cut back into a swallowtail.
            const trough = 0.017 * w * w + reach * sin(twist);
            const cut = (1 - abs(w)) * 0.068 * smooth((v - 0.84) / 0.16);
            const u = reach * cos(twist),
              q = cut * sin(angle) - trough * cos(angle);
            field.setXYZ(
              d * count + i * stride + j,
              x + u * cos(yaw) + q * sin(yaw),
              y + trough * sin(angle) + cut * cos(angle),
              z - u * sin(yaw) + q * cos(yaw)
            );
          }
        }
      }
      field.needsUpdate = true;
      geo.computeVertexNormals();
    };
  }

  function charm(parent, zone, small, second = false) {
    const colors = second ? { cloth: 0x992618, bright: 0xf58a1d, core: outline } : palette[zone];
    const root = group(parent, second ? "Gold favour" : "Captured favour");
    const f = new Form(),
      bead = lit(colors.core),
      edge = zone === 2 && !second ? silver : gilt;
    f.hoop(iron, 0, 0, 0, 0.196, 0.038, 0, 0, 0, 18);
    f.hoop(edge, 0, 0, 0.017, 0.196, 0.022, 0, 0, 0, 18);
    f.hoop(lit(outline), 0, 0, 0.031, 0.225, 0.019, 0, 0, 0, 18);
    f.hoop(brass, 0, 0.236, 0, 0.049, 0.014, 0, PI / 2, 0, 10);
    f.rod(iron, 0, -0.185, 0, 0.276, 0.069, 0.111);
    f.rod(gilt, 0, -0.209, 0, 0.262, 0.019, 0.113);
    for (const sign of sides) {
      const north = [0, 0.181, 0],
        tip = [0.133 * sign, 0, 0];
      for (const z of sides) {
        const middle = [0, 0, 0.095 * z];
        f.face(z * sign > 0 ? bead : lit(flax), [north, tip, middle]);
        f.face(z * sign > 0 ? edge : bead, [tip, [0, -0.164, 0], middle]);
      }
      f.rock(edge, 0.198 * sign, 0, 0, 0.088, 0.098, 0.079);
      if (zone === 0) {
        f.sweep(edge, [
          [0.184 * sign, 0.023, 0, 0.044],
          [0.298 * sign, 0.113, 0, 0.028],
          [0.319 * sign, 0.24, -0.049, 0.019],
          [0.277 * sign, 0.354, -0.068, 0.002],
        ]);
        f.sweep(brass, [
          [0.29 * sign, 0.113, 0, 0.026],
          [0.385 * sign, 0.155, -0.032, 0.019],
          [0.433 * sign, 0.222, -0.05, 0.001],
        ]);
        f.rock(bead, 0.301 * sign, 0.243, -0.041, 0.044, 0.081, 0.036);
      }
    }
    if (zone === 1) {
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12;
        f.box(i % 2 ? brass : edge, 0.241 * sin(a), 0.241 * cos(a), 0, 0.079, 0.091, 0.084, 0, 0, -a);
        f.rock(bead, 0.249 * sin(a), 0.249 * cos(a), 0.041, 0.038, 0.037, 0.023);
      }
    } else if (zone === 2) {
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) * tau) / 6;
        f.rock(edge, 0.259 * sin(a), 0.259 * cos(a), 0, 0.09, 0.194, 0.057, 0, 0, -a);
        f.rock(bead, 0.279 * sin(a), 0.279 * cos(a), 0.031, 0.047, 0.121, 0.048, 0, 0, -a);
      }
    }
    const core = bake(root, f, "Chased clasp");
    const silk = ribbons(root, colors, small);
    const halo = Art.halo(colors.core, 1.79, 0.44);
    root.add(halo);
    // The clasp turns freely around the bail. Keep the stone visible
    // when the flight line is edge-on, without rotating the slipstream.
    const local = new T.Quaternion(),
      face = new T.Vector3();
    function fly(view, t, wind, active, flowing) {
      const pressure = flowing ? wind : 0.16;
      const camera = view.camera;
      if (camera) face.setFromMatrixColumn(camera.matrixWorld, 2);
      else face.set(0, 0, 1);
      face.applyQuaternion(root.getWorldQuaternion(local).invert());
      core.rotation.z = flowing ? 0.104 * sin(t * 4.31) - pressure * 0.116 : 0;
      core.rotation.y = Math.atan2(face.x, face.z) + (flowing ? 0.29 * sin(t * 2.97) : 0);
      halo.material.opacity = active ? (flowing ? 0.74 + 0.12 * sin(6.29 * t) : 0.52) : 0.16;
      silk(flowing ? t : 0, pressure, flowing ? 1 : 0, core.rotation.y);
    }
    return { root, core, fly };
  }
  // Inlaid floor marks have a dark lip as well as a luminous edge so
  // they stay legible on both ice and wet flagstones.
  function rim(tint = outline) {
    return [
      [-0.147, tint, 0],
      [-0.055, 0x171420, 0.76],
      [-0.031, tint, 1],
      [0.004, flax, 1],
      [0.027, tint, 0.99],
      [0.047, 0x131722, 0.78],
      [0.125, tint, 0],
    ];
  }
  function stamp(parent, radius, color) {
    const f = new Strokes();
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      f.ring(radius, rim(color), a - 0.653, 1.306);
      f.triangle(
        polar(a - 0.109, radius + 0.04),
        polar(a, radius + 0.26),
        polar(a + 0.109, radius + 0.04),
        outline,
        1
      );
      f.triangle(
        polar(a - 0.085, radius + 0.052),
        polar(a, radius + 0.197),
        polar(a + 0.085, radius + 0.052),
        color,
        1
      );
    }
    return ink(parent, f, "Haft mark");
  }
  function arrow(f, x, z, a, scale, color) {
    const p = (u, v) => [
      x + (cos(a) * u + sin(a) * v) * scale,
      0.008,
      z + (cos(a) * v - sin(a) * u) * scale,
    ];
    for (const d of sides) {
      f.triangle(p(0, 0.298), p(d * 0.373, -0.169), p(0, 0.007), 0x281122, 0.93);
      f.triangle(p(0, 0.231), p(d * 0.338, -0.144), p(0, 0.041), color, 1);
      f.triangle(p(0, 0.179), p(d * 0.227, -0.033), p(0, 0.073), flax, 1);
    }
  }
  function stake(f, z, forge) {
    const height = forge ? 1.28 : 1.38;
    f.turn(
      iron,
      0,
      0,
      z,
      [
        [0.014, 0.254],
        [0.091, 0.227],
        [0.131, 0.136],
        [0.287, 0.081],
        [height - 0.372, 0.063],
        [height - 0.167, 0.112],
        [height - 0.121, 0.136],
      ],
      1,
      8
    );
    for (const y of [0.164, 0.26, height - 0.228]) f.rod(brass, 0, y, z, 0.231, 0.043, 0.231);
    for (const d of sides) {
      f.beam(gilt, [0.061 * d, 0.278, z], [0.043 * d, height - 0.267, z], 0.026);
      if (forge) {
        f.sweep(brass, [
          [0.109 * d, 0.521, z, 0.026],
          [0.228 * d, 0.683, z, 0.024],
          [0.234 * d, height, z, 0.026],
        ]);
        f.rock(lit(outline), 0.234 * d, height, z, 0.071, 0.117, 0.077);
      } else {
        f.sweep(gilt, [
          [0.033 * d, height - 0.161, z, 0.045],
          [0.166 * d, height, z, 0.023],
          [0.144 * d, height + 0.197, z, 0.004],
        ]);
      }
    }
    f.hoop(gilt, 0, height, z, 0.143, 0.028, 0, 0, 0, 12);
    f.rock(lit(forge ? outline : jade), 0, height, z, 0.166, 0.24, 0.15);
  }
  function line(root, s, small) {
    const forge = s.kind === "shuttle";
    const device = group(root, forge ? "Shuttle line" : "Briar rope");
    device.position.set(s.a.x, 0, s.a.z);
    device.rotation.y = s.angle;
    const posts = new Form(),
      f = new Strokes(),
      runner = new Strokes();
    for (const z of [0, s.length]) stake(posts, z, forge);
    const color = forge ? outline : jade;
    f.band(1, rim(color), (u, w) => [w, 0, u * s.length]);
    if (forge) {
      for (const d of sides)
        f.band(
          1,
          [
            [-0.021, outline, 0],
            [0, outline, 0.74],
            [0.026, outline, 0],
          ],
          (u, w) => [d * 0.393 + w, 0, u * s.length]
        );
      for (let i = 0; i < 6; i++) arrow(runner, 0, ((i + 0.5) * s.length) / 6, 0, 0.96, outline);
    } else {
      const cord = Array.from({ length: 48 }, (_, i) => {
        const u = i / 47;
        return [0, 1.38 - 1.41 * u * (1 - u), u * s.length, 0.036];
      });
      posts.sweep(iron, cord, 7);
      for (const d of sides)
        posts.sweep(
          d < 0 ? lit(jade) : gilt,
          cord.map(([x, y, z], i) => [
            x + d * 0.031 * sin(i * 1.29),
            y + d * 0.031 * cos(i * 1.29),
            z,
            0.021,
          ]),
          5
        );
      for (let i = 0; i < 5; i++)
        for (const d of sides)
          arrow(runner, d * 0.387, ((i + 0.5) * s.length) / 5, (s.side * PI) / 2, 0.93, jade);
    }
    bake(device, posts, "Bronze catch staples");
    ink(device, f, "Flight bearing");
    const arrows = ink(device, runner, "Severing direction", 0.09);
    const eye = charm(root, s.zone, small);
    const base = stamp(root, forge ? 0.488 : s.radius, color);
    const seals = new Strokes();
    if (forge) for (let n = 0; n < 12; n++) seals.ring(0.71, rim(outline), (n * tau) / 12, tau / 14);
    const clock = forge ? ink(root, seals, "Shuttle spring") : null;
    let trail;
    if (forge) {
      const silk = new Strokes();
      for (const d of [0, -1, 1]) {
        const scale = d ? 0.052 : 0.173;
        silk.band(
          19,
          [
            [-1, outline, 0],
            [-0.264, outline, 0.84],
            [0, flax, 1],
            [0.264, outline, 0.84],
            [1, outline, 0],
          ],
          (u, w) => [0, (scale * w + 0.159 * d * cos(5.12 * u)) * u, u - 1]
        );
      }
      trail = ink(root, silk, "Spun fire", 0, true);
    }
    return (view, t, flow) => {
      const p = forge ? S.shuttle(s) : S.knot(s);
      eye.root.position.set(p.x, p.y, p.z);
      base.position.set(p.x, 0.084, p.z);
      eye.root.rotation.y = forge ? p.a : s.angle;
      if (forge) {
        const reverse = p.lap % 2;
        const turn = smooth(1 - p.wait / s.tell);
        eye.root.rotation.y = s.angle + (p.lap ? PI * (p.lap - 1 + turn) : 0);
        eye.core.scale.setScalar(1 + 0.217 * (p.wait ? turn : 1));
        arrows.rotation.y = reverse * PI;
        arrows.position.z = reverse ? s.length : 0;
        arrows.material.opacity = p.wait ? 0.403 + 0.597 * turn : 0.99;
        clock.visible = p.wait > 0;
        clock.position.set(p.x, 0.087, p.z);
        clock.scale.setScalar(1.61 - 0.811 * turn);
        clock.rotation.y = PI * 0.48 * turn;
        trail.visible = flow && !p.wait && p.u > 0;
        trail.position.copy(eye.root.position);
        trail.rotation.y = p.a;
        trail.scale.z = min(2.37, p.u * s.length);
      } else {
        base.rotation.y = flow ? 0.482 * t : 0;
        eye.root.rotation.y += PI * 0.5 * (1 - p.drift);
        arrows.material.opacity = flow ? 0.83 + 0.16 * sin(5.13 * t) : 1;
      }
      eye.fly(view, t, forge ? (p.wait ? 0.26 : 1.1) : 0.63, true, flow);
    };
  }
  function track(root, s, small) {
    const { radius: r, width, side, arc } = s;
    const table = group(root, "Silver course");
    table.position.set(s.center.x, 0, s.center.z);
    const rails = new Strokes();
    for (const d of sides)
      rails.ring(r + d * width, [
        [-0.04, ice, 0],
        [0, ice, 0.67],
        [0.04, ice, 0],
      ]);
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24;
      rails.ring(
        r,
        [
          [-0.059, ice, 0],
          [0, ice, 0.47],
          [0.059, ice, 0],
        ],
        a,
        0.152
      );
      for (const d of sides) {
        const edge = r + d * width;
        rails.triangle(
          polar(a - 0.024, edge),
          polar(a, edge + d * 0.145),
          polar(a + 0.024, edge),
          outline,
          0.76
        );
      }
    }
    ink(table, rails, "Chase rails", 0.081);
    const plate = new Strokes();
    plate.ring(
      r,
      [
        [-width, ice, 0.45],
        [-width * 0.91, 0x0665a6, 0.39],
        [0, 0x177fb4, 0.24],
        [width * 0.91, 0x0665a6, 0.39],
        [width, ice, 0.45],
      ],
      -arc,
      2 * arc
    );
    for (const d of sides) {
      plate.ring(r + d * width, rim(), -arc, 2 * arc);
      plate.band(1, rim(ice), (u, w) => polar(d * arc + w / r, r + (2 * u - 1) * width));
    }
    for (const i of [-1, 0, 1]) {
      const a = 0.634 * i * arc;
      arrow(plate, r * sin(a), r * cos(a), a + (side * PI) / 2, 2.17, outline);
    }
    const rotor = group(table, "Following wind");
    ink(rotor, plate, "Catch area", 0.093);
    const wing = charm(rotor, 2, small);
    // A runner aiming directly for the spindle should earn distance
    // on either side of the post. Keep the centre arrow in sight.
    const front = side * arc * 0.768;
    const outer = r + width * 0.654;
    wing.root.position.fromArray(polar(front, outer, 1.249));
    wing.root.rotation.y = front + (side * PI) / 2;
    const peg = new Form();
    peg.beam(brass, polar(front, outer, 0.043), polar(front, outer, 1.22), 0.05);
    peg.rock(lit(ice), ...polar(front, outer, 0.24), 0.211, 0.41, 0.211);
    bake(rotor, peg, "Spindle");
    const metre = new Strokes();
    metre.band(64, rim(), (u, w) => polar((2 * u - 1) * side * arc, r + width * 0.638 + w));
    const runner = ink(rotor, metre, "Recovered braid", 0.112);
    return (view, t, flow) => {
      rotor.rotation.y = S.gate(s).angle;
      const marks = Math.round(64 * clamp(s.run / s.goal));
      runner.geometry.setDrawRange(0, (marks * runner.geometry.index.count) / 64);
      wing.fly(view, t, 0.97, true, flow);
    };
  }
  function sector(root, s) {
    const boss = s.kind === "crown",
      a = s.arc,
      size = boss ? 2.23 : 1.81;
    const f = new Strokes(),
      color = boss ? palette[s.zone].core : outline;
    f.ring(
      0,
      [
        [0.47, color, 0],
        [1, 0x673722, 0.36],
        [size, color, 0.43],
      ],
      -a,
      a * 2
    );
    f.ring(size, rim(), -a, a * 2);
    for (const d of sides) f.band(1, rim(), (u, w) => polar(d * a + w / size, 0.51 + u * (size - 0.51)));
    for (const k of [-0.62, 0, 0.62]) {
      const b = k * a;
      arrow(f, sin(b) * (size - 0.389), cos(b) * (size - 0.389), b + PI, 1.46, color);
    }
    return ink(root, f, "Exposed side", 0.082);
  }
  function carrier(root, s, e, side, small, second = false) {
    const wolf = s.kind === "wolf",
      boss = s.kind === "crown";
    const pin = charm(root, s.zone, small, second);
    const scale = boss ? 1.227 : 0.918;
    const mark =
      boss || s.kind === "flank"
        ? null
        : stamp(root, wolf ? 1.06 : 0.791, second ? outline : palette[s.zone].core);
    // Socket on the antler or shoulder pauldron. The favour hangs under
    // gravity even as the pauldron pitches. Keep it out of the actor's
    // skeleton, injury surfaces, reflections and body collision tests.
    const link = new Form();
    const spur = boss ? 0.571 : 0.421;
    link.beam(brass, [0, 0, 0], [side * spur, -0.085, 0], 0.055);
    link.beam(gilt, [0, 0.022, 0], [side * spur, -0.063, 0], 0.027);
    link.hoop(gilt, side * spur, -0.092, 0, 0.058, 0.016, 0, 0, 0, 10);
    const clasp = bake(root, link, "Bail");
    const pivot = new T.Vector3(),
      last = new T.Vector3();
    let latched = false,
      facing = 0;
    return (view, t, flow) => {
      const selected = s.owner === e;
      const lost = selected && !!s.drop;
      const live = selected || (second && e.hp > 0);
      pin.root.visible = live;
      clasp.visible = live && !lost;
      if (mark) mark.visible = live && !lost;
      if (!live) {
        latched = false;
        return;
      }
      const actor = view.units?.get(e);
      const a = actor?.rotation.y ?? e.angle;
      if (lost) {
        // Save the final live socket, never chase a collapsing corpse or
        // restart the fall on a repeated frame. A late mount has no socket.
        const u = flow && latched ? clamp((t - s.drop.at) / 0.416) : 1;
        const v = smooth(u);
        pin.root.position.set(
          last.x * (1 - v) + s.drop.x * v,
          last.y * (1 - u * u) + 0.916 * u * u + 0.53 * u * (1 - u),
          last.z * (1 - v) + s.drop.z * v
        );
        pin.root.rotation.y = flow ? facing + 2.21 * v + (t - s.drop.at) * 0.613 : 0;
      } else {
        const joint = wolf
          ? actor?.userData.fangs?.head
          : actor?.userData.hitSurface?.parts.find(
              ({ site }) => site?.joint === "shoulder" && site.side === side
            )?.site.pivot;
        if (joint) {
          if (wolf) pivot.set(side * 0.531, 0.703, -0.151);
          else pivot.set(side * 0.169, 0.127, 0.097);
          joint.localToWorld(pivot);
        } else {
          const w = (boss ? 0.78 : 0.545) * side;
          pivot.set(e.x + w * cos(a), boss ? 2.34 : 1.74, e.z - w * sin(a));
        }
        clasp.position.copy(pivot);
        clasp.rotation.y = a;
        pin.root.rotation.y = a;
        pin.root.position.set(
          pivot.x + side * spur * cos(a),
          pivot.y - 0.092 - 0.254 * scale,
          pivot.z - side * spur * sin(a)
        );
        last.copy(pin.root.position);
        facing = a;
        latched = true;
        if (mark) {
          mark.position.set(e.x, 0.086, e.z);
          mark.rotation.y = flow ? side * 0.431 * t : 0;
          mark.material.opacity = selected ? 0.967 : 0.393;
          if (wolf) mark.scale.setScalar(e.hunt ? 1 + 0.319 * (e.hunt.time / e.hunt.max) : 1);
        }
      }
      // Crouching snouts should pull the silk aside, never under the floor.
      const moving = wolf && e.hunt?.time > 0;
      pin.root.scale.setScalar(min(scale, max(0.18, pin.root.position.y - 0.049)));
      pin.fly(view, t, lost ? 0.224 : moving ? 0.861 : 0.362, selected, flow);
    };
  }
  function carried(root, s, small) {
    const flip = s.kind === "twins";
    const pin = carrier(root, s, flip ? s.silver : s.owner, s.side, small);
    const gold = flip && carrier(root, s, s.gold, -s.side, small, true);
    const side = (s.kind === "crown" || s.kind === "flank") && sector(root, s);
    const fallen = s.kind !== "crown" && stamp(root, S.dropRadius(s), outline);
    return (view, t, flow) => {
      pin(view, t, flow);
      if (gold) gold(view, t, flow);
      if (side) {
        side.visible = !s.drop;
        side.position.set(s.owner.x, 0.082, s.owner.z);
        side.rotation.y = S.wing(s);
        const ready = s.kind !== "crown" || S.chase(s);
        side.material.opacity = !ready ? 0.39 : S.inside(s, view.game.h) ? 1 : 0.821;
      }
      if (fallen) {
        fallen.visible = !!s.drop;
        if (s.drop) {
          fallen.position.set(s.drop.x, 0.087, s.drop.z);
          fallen.rotation.y = flow ? t * 1.14 : 0;
        }
      }
    };
  }
  const active = (g, s) => s && !s.won && !g.town && !g.result && g.enemies.some((e) => e.hp > 0);
  const lite = (view) => view.quality === "fast" || (view.software && view.quality !== "fine");
  function update(view, dt) {
    const g = view.game,
      s = S.current(g);
    let rig = cache.get(view.scene);
    if (rig && rig.stage !== s) {
      release(rig.root);
      cache.delete(view.scene);
      rig = null;
    }
    if (!active(g, s)) {
      if (rig) rig.root.visible = false;
      return;
    }
    if (!rig) {
      const root = group(view.scene, "Stolen streamer");
      const build = s.kind === "cord" || s.kind === "shuttle" ? line : s.kind === "race" ? track : carried;
      rig = { root, stage: s, step: build(root, s, lite(view)) };
      cache.set(view.scene, rig);
    }
    rig.root.visible = true;
    rig.step(view, s.age, view.feedback !== 0);
  }
  function mount(view) {
    const rig = cache.get(view.scene);
    if (rig) {
      release(rig.root);
      cache.delete(view.scene);
    }
    update(view, 0);
  }
  // The liberated streamer returns to the knight. Keep a single ripple
  // at each staggered enemy's feet, independent of damage numbers.
  function event(view, p) {
    const g = view.game;
    const rig = cache.get(view.scene);
    // The slipknot can be at the opposite stake from the cut. Fly the
    // real clasp home but keep the ground wave at the point of contact.
    const name = p.kind === "twins" ? "Gold favour" : "Captured favour";
    const pin = rig?.stage === S.current(g) && rig?.root.visible && rig.root.getObjectByName(name);
    const from = pin?.visible ? pin.getWorldPosition(new T.Vector3()) : new T.Vector3(p.x, 1.219, p.z);
    if (rig) rig.root.visible = false;
    if (view.pc?.numbers !== 2)
      view.text.push({ x: p.x, z: p.z, t: 0, side: -18, title: true, s: "夺旗", c: "#ffdf86" });
    const flow = view.feedback !== 0;
    const small = lite(view);
    const burst = new T.Group();
    burst.name = "Recovered streamer";
    const wing = flow && charm(burst, p.zone, small, p.kind === "twins");
    const wave = stamp(burst, 1.78, palette[p.zone].core);
    wave.position.set(p.x, 0.103, p.z);
    const f = new Strokes();
    for (const e of p.struck) {
      for (let j = 0; j < 3; j++) {
        const a = (j * tau) / 3;
        f.band(11, rim(), (u, w) => [
          e.x + (0.911 + w) * sin(a + 1.6 * u),
          0,
          e.z + (0.911 + w) * cos(a + 1.6 * u),
        ]);
      }
    }
    const rings = p.struck.length && ink(burst, f, "Stagger ripples", 0.091);
    const tick = (u) => {
      u = clamp(u);
      burst.visible = g.zone === p.zone && g.wave === p.wave && !g.moot?.draft;
      if (wing) {
        const v = smooth(u);
        const rise = 4 * u * (1 - u);
        wing.root.position.set(
          from.x + (g.h.x - from.x) * v,
          from.y + (1.219 - from.y) * v + rise,
          from.z + (g.h.z - from.z) * v
        );
        wing.root.rotation.y = Math.atan2(g.h.x - from.x, g.h.z - from.z);
        wing.root.scale.setScalar(0.052 + 0.83 * (1 - smooth((u - 0.56) / 0.44)));
        wing.fly(view, u, rise, true, flow);
      }
      wave.material.opacity = 1 - u;
      wave.scale.setScalar(flow ? 1.54 - (1 - u) ** 2 : 0.928);
      if (rings) rings.material.opacity = 1 - smooth(u);
    };
    tick(0);
    view.timed(burst, flow ? 0.689 : 0.422, tick);
  }
  // A spider can stand across the flight line. Two opposing fins keep
  // the shuttle visible through a body without covering helmets or bars.
  function sight(view, c, s, reserve) {
    const p = S.shuttle(s);
    const [x, y] = view.project(p, p.y);
    const [u, v] = view.project({ x: p.x + sin(p.a), z: p.z + cos(p.a) }, p.y);
    const r = max(10, min(18, view.h / 53));
    if (!reserve(x, y, r + 4)) return;
    c.translate(x, y);
    c.rotate(Math.atan2(v - y, u - x));
    c.fillStyle = "#fff0b3";
    c.strokeStyle = "#392219";
    c.lineWidth = 2;
    for (const sign of sides) {
      c.beginPath();
      c.moveTo(r + 3, 0);
      c.lineTo(r * 0.31, sign * r);
      c.lineTo(r * 0.53, sign * r * 0.224);
      c.closePath();
      c.stroke();
      c.fill();
    }
    c.beginPath();
    c.moveTo(0, -r * 0.427);
    c.lineTo(r * 0.341, 0);
    c.lineTo(0, r * 0.427);
    c.lineTo(-r * 0.341, 0);
    c.closePath();
    c.stroke();
    c.fill();
  }
  // Behind a shoulder camera the projected point is intentionally
  // discarded. Use the same ground bearing as the enemy pointers, on
  // an inner ellipse so the gold favour never hides a warning arrow.
  function pointer(view, c, s, reserve) {
    const g = view.game,
      p = S.cue(g).point;
    if (!p || Math.hypot(p.x - g.h.x, p.z - g.h.z) < 0.35) return;
    const [u, v] = view.project(p, s.drop ? 0.916 : s.owner ? 1.47 : 1.14);
    if (u >= 18 && u < view.w - 18 && v >= 64 && v < view.h - 78) return;
    const angle = view.chase
      ? FrostChase.indicator(view.chase, g.h, p)
      : Math.atan2(u - view.w * 0.5, view.h * 0.5 - v);
    for (const ratio of [1, 0.8, 0.6]) {
      const x = view.w * (0.5 + 0.322 * sin(angle) * ratio);
      const y = view.h * (0.477 - 0.211 * cos(angle) * ratio);
      if (!reserve(x, y, 18)) continue;
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.strokeStyle = "#2c180f";
      c.fillStyle = "#ffd16a";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -16);
      c.lineTo(11, 10);
      c.lineTo(0, 4);
      c.lineTo(-11, 10);
      c.closePath();
      c.stroke();
      c.fill();
      c.fillStyle = s.next ? "#ffac4b" : ["#69ffc6", "#fff0ab", "#b1f6ff"][s.zone];
      c.beginPath();
      c.moveTo(0, -8);
      c.lineTo(4, 0);
      c.lineTo(0, 8);
      c.lineTo(-4, 0);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
      break;
    }
  }
  // Reserve a free slot next to the existing health bar, outside heads
  // and plates. Damage numerals are routed around the reserved slot.
  function paint(view, c, bars = [], drawn = []) {
    const g = view.game;
    const s = S.current(g);
    if (!active(g, s) || view.frozen) return;
    const wolf = s.kind === "wolf" && s.owner.hunt;
    function reserve(x, y, r) {
      if (
        x < r ||
        x > view.w - r ||
        y < 79 + r ||
        y > view.h - r ||
        bars.some((b) => abs(x - b.x) < b.half + r && y + r > b.y - b.top && y - r < b.y + b.bottom) ||
        drawn.some((b) => abs(x - b.x) < b.w + r && y + r > b.y - b.size && y - r < b.y)
      )
        return false;
      drawn.push({ x, y: y + r, w: r, size: 2 * r });
      return true;
    }
    pointer(view, c, s, reserve);
    if (!wolf && s.kind !== "twins" && s.kind !== "shuttle") return;
    const size = view.pc?.ink ? 15 : 13,
      r = size - 1;
    c.save();
    if (s.kind === "shuttle") {
      sight(view, c, s, reserve);
      c.restore();
      return;
    }
    c.font = "bold " + size + "px 'Noto Serif CJK SC',serif";
    c.textAlign = "center";
    c.lineWidth = 1.43;
    for (const e of wolf ? [s.owner] : [s.silver, s.gold]) {
      if (e.hp <= 0 || (e === s.silver && s.next)) continue;
      const at = bars.find((b) => b.e === e);
      if (!at) continue;
      const y = at.y + 2;
      for (const d of sides) {
        const x = at.x + d * (at.half + r + 1);
        if (!reserve(x, y, r)) continue;
        c.globalAlpha = e === s.owner ? 1 : 0.689;
        c.strokeStyle = wolf ? "#7fffc1" : e === s.silver ? "#bbf8ff" : "#ffce66";
        c.fillStyle = "#121420";
        c.beginPath();
        c.arc(x, y, r - 1, 0, tau);
        c.fill();
        c.stroke();
        c.fillStyle = c.strokeStyle;
        c.fillText(wolf ? (wolf.fired ? "挡" : "截") : e === s.silver ? "法" : "刃", x, y + size * 0.372);
        break;
      }
    }
    c.restore();
  }
  const root = (view) => cache.get(view.scene)?.root;
  return { mount, update, event, paint, root };
})();
