"use strict";
// Camera-facing ribbons, impact meshes and timed ground hazards. Only the simulation
// determines hits. These draw their shapes in the same world units as the hit tests.
const FrostFX = (() => {
  const { T, pi, tau, lit, Form, halo } = Art;
  const colors = [0xffaa42, 0x69e7ff, 0xff6e15, 0xc071ff, 0x5effd0, 0xff374d];
  const tint = new T.Color();
  const cameraDirection = new T.Vector3(0, 0.621, 0.784);
  function onFloor(a, r, h = 0) {
    return [Math.sin(a) * r, h, Math.cos(a) * r];
  }
  // A single indexed draw supports per-vertex emissive colour AND alpha. Fade both
  // edges to avoid the flat, clipped silhouette of a plane with a uniform opacity.
  class Strokes {
    positions = [];
    colors = [];
    indices = [];
    point(p, c, a) {
      this.positions.push(...p);
      tint.set(c);
      this.colors.push(tint.r, tint.g, tint.b, a);
    }
    triangle(a, b, c, color, alpha = 1) {
      const n = this.positions.length / 3;
      this.point(a, color, alpha);
      this.point(b, color, alpha);
      this.point(c, color, alpha);
      this.indices.push(n, n + 1, n + 2);
    }
    band(n, profile, sample) {
      const start = this.positions.length / 3,
        count = profile.length;
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j < count; j++) {
          const [w, color, alpha] = profile[j];
          this.point(sample(i / n, w, i), color, alpha);
          if (j && i) {
            const k = start + i * count + j;
            this.indices.push(k - count - 1, k - count, k, k - count - 1, k, k - 1);
          }
        }
      }
    }
    ring(radius, profile, start = 0, length = tau) {
      this.band(Math.ceil((96 * length) / tau), profile, (a, w) => onFloor(start + a * length, radius + w));
    }
    // The path contains [x,y,z,width] positions, independent of the camera zoom.
    ribbon(path, color, opacity = 1) {
      const offsets = path.map((p, i) => {
        const tangent = new T.Vector3()
          .fromArray(path[Math.min(i + 1, path.length - 1)])
          .sub(new T.Vector3().fromArray(path[Math.max(i - 1, 0)]));
        return tangent.cross(cameraDirection).normalize().multiplyScalar(p[3]);
      });
      this.band(
        path.length - 1,
        [
          [-1, color, 0],
          [-0.3, color, opacity * 0.4],
          [-0.078, color, opacity],
          [0, 0xffffff, opacity],
          [0.078, color, opacity],
          [0.3, color, opacity * 0.4],
          [1, color, 0],
        ],
        (a, w, i) => new T.Vector3().fromArray(path[i]).addScaledVector(offsets[i], w).toArray(),
      );
    }
    mesh(additive = true) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 4));
      geo.setIndex(this.indices);
      return new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          forceSinglePass: true,
          blending: additive ? T.AdditiveBlending : T.NormalBlending,
        }),
      );
    }
  }
  function strike(view, p, heavy) {
    const strokes = new Strokes();
    const back = p.combo === 1 ? -1 : 1;
    const edge = heavy ? 0xff4810 : 0xff9128,
      bright = heavy ? 0xffb42d : 0xffed95;
    for (let j = 0; j < 3; j++) {
      const mult = j ? 0.35 - j * 0.08 : 1;
      strokes.band(
        44,
        [
          [-0.99, 0xff3706, 0],
          [-0.34, edge, mult * 0.3],
          [-0.12, bright, mult * 0.7],
          [0, 0xfffbdf, mult],
          [0.05, edge, mult * 0.94],
          [0.24, edge, 0],
        ],
        (u, w) => {
          const v = Math.sin(u * pi),
            a = (u - 0.5) * (j ? 2.64 : 3.26) - j * 0.34;
          return onFloor(
            a,
            2.86 - j * 0.18 + w * v * (heavy ? 1.44 : 1),
            (heavy ? 0.811 - 1.22 * u : back * (0.29 - 0.57 * u)) - 0.087 * j - 0.33 * w * v,
          );
        },
      );
    }
    const blade = strokes.mesh();
    blade.position.set(p.x, 1.08, p.z);
    view.timed(blade, heavy ? 0.42 : 0.34, (t) => {
      blade.scale.setScalar(0.68 + 0.39 * Math.sin(t * pi * 0.7));
      blade.rotation.y = p.angle + back * (0.54 - t * 1.2);
      blade.material.opacity = 1 - t * t;
    });
  }
  function lightning(view, p) {
    const bounce = p.rebound && FrostFX.surface.clashes.get(p.rebound);
    const strokes = new Strokes(),
      a = bounce || p.a,
      b = p.b;
    const y1 = bounce ? bounce.y : a.kind === 2 ? 2.45 : 1.35,
      y2 = b.kind === 2 ? 2.45 : 1.35;
    const distance = Frost.distance(a, b);
    const count = Math.max(5, Math.ceil(distance * 3.1));
    const rand = () => Math.random() - 0.5;
    const path = [];
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        d = Math.sin(u * pi);
      const x = a.x + (b.x - a.x) * u + rand() * 0.44 * d;
      const y = y1 + (y2 - y1) * u + rand() * 0.86 * d;
      const z = a.z + (b.z - a.z) * u + rand() * 0.61 * d;
      path.push([x, y, z, 0.32 + rand() * 0.16]);
      if (i % 4 === 2 && i !== count) {
        const dx = rand() * 1.68,
          dz = rand() * 1.77;
        strokes.ribbon(
          [
            [x, y, z, 0.14],
            [x + dx * 0.43, y - 0.28, z + dz * 0.45, 0.102],
            [x + dx * 0.3, y - 0.47, z + dz * 0.61, 0.081],
            [x + dx, y - 0.69, z + dz, 0.002],
          ],
          0xc380ff,
        );
      }
    }
    strokes.ribbon(path, 0x9c40ff);
    const core = path.map(([x, y, z, w]) => [x, y + 0.021, z, w * 0.39]);
    strokes.ribbon(core, 0xf2cdff);
    const arc = strokes.mesh();
    const flash = halo(0xad65ff, 2.9, 0.81);
    flash.position.set(b.x, y2, b.z);
    arc.add(flash);
    view.timed(arc, 0.51, (t) => {
      const d = (1 - t * t) * (0.84 + 0.16 * Math.cos(t * 31));
      arc.material.opacity = d;
      flash.material.opacity = d * 0.83;
    });
  }
  function frost(view, p) {
    const ring = new Strokes(),
      shards = new Strokes();
    ring.ring(5.4, [
      [-1.51, 0x308fff, 0],
      [-0.3, 0x299dff, 0.24],
      [-0.062, 0x81faff, 0.71],
      [-0.021, 0xffffff, 0.94],
      [0, 0x8fdaff, 0.38],
      [0.32, 0x5fbfff, 0],
    ]);
    for (let j = 0; j < 6; j++) {
      const a = (j * pi) / 3;
      ring.ring(
        4.88,
        [
          [-0.066, 0x4d9fff, 0],
          [0, 0xb2f5ff, 0.85],
          [0.044, 0x385fff, 0],
        ],
        a + 0.09,
        0.87,
      );
      ring.triangle(onFloor(a - 0.074, 4.86), onFloor(a + 0.074, 4.86), onFloor(a, 4.01), 0x5ad8ff, 0.67);
    }
    for (let j = 0; j < 39; j++) {
      const a = (j * tau) / 39,
        rad = 3.91 + Math.random() * 0.67;
      const peak = onFloor(a, rad + 0.62, 0.44 + Math.random() * 1.1);
      const left = onFloor(a - 0.048, rad),
        right = onFloor(a + 0.048, rad);
      const mid = onFloor(a, rad + 0.27);
      shards.triangle(left, mid, peak, 0x348fd3, 0.71);
      shards.triangle(mid, right, peak, 0x9feeff, 0.84);
      shards.ribbon(
        [
          [...mid, 0.052],
          [...peak, 0.014],
        ],
        0x9afcff,
      );
    }
    const nova = ring.mesh(),
      ice = shards.mesh();
    for (const m of [nova, ice]) m.position.set(p.x, 0.123, p.z);
    view.timed(nova, 0.64, (t) => {
      nova.scale.setScalar(1 - (1 - t) ** 4);
      nova.rotation.y = t * 1.06;
      nova.material.opacity = 1 - t * t;
    });
    view.timed(ice, 0.75, (t) => {
      const r = 1 - (1 - t) ** 4;
      ice.scale.set(r, Math.sin(pi * t) * 1.24, r);
      ice.material.opacity = 1 - t * t;
    });
  }
  function eruption(view, p, meteor) {
    const radius = meteor ? 4 : p.r;
    const fire = new Strokes(),
      h = meteor ? 1.92 : 0.95;
    const n = meteor ? 54 : 17;
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        r = radius * (0.03 + 0.85 * Math.random());
      const peak = onFloor(a, r + 0.442, h * (0.25 + 1.08 * Math.random()));
      const u = onFloor(a, r);
      fire.ribbon(
        [
          [...u, 0.44],
          [...peak, 0.03],
        ],
        j % 3 ? 0xff5c0b : 0xffbc31,
        0.95,
      );
      if (meteor) fire.triangle(u, onFloor(a + 0.069, r - 0.21), peak, 0xff872b, 0.48);
    }
    const flames = fire.mesh();
    flames.position.set(p.x, 0.11, p.z);
    view.timed(flames, meteor ? 0.67 : 0.48, (t) => {
      const k = 1 - (1 - t) ** 3;
      flames.scale.set(k, 0.16 + 0.84 * Math.sin(t * pi), k);
      flames.material.opacity = 1 - t * t;
    });
    if (!meteor) return;
    const tail = new Strokes();
    for (let j = 0; j < 10; j++) {
      const dx = (Math.random() - 0.5) * 2.1,
        dz = (Math.random() - 0.5) * 1.5;
      tail.ribbon(
        [
          [dx * 0.18, 0.2, dz * 0.18, 1],
          [dx + 1.72, 3.8, dz - 0.87, 0.6],
          [3.8 + dx, 8, dz - 1.77, 0.05],
        ],
        j ? 0xff5316 : 0xffdb69,
        0.63,
      );
    }
    const plume = tail.mesh();
    plume.position.set(p.x, 0.08, p.z);
    view.timed(plume, 0.32, (t) => {
      plume.material.opacity = (1 - t) ** 1.3;
    });
  }
  function dash(view, p) {
    const streaks = new Strokes();
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12,
        x = Math.cos(a) * 0.47,
        y = 0.89 + 0.71 * Math.sin(a);
      streaks.ribbon(
        [
          [x * 0.3, y, 0, 0.01],
          [x, y, 1.37, 0.11],
          [x, y, 3.84, 0.003],
        ],
        0x52e9c3,
        0.82,
      );
    }
    const glide = streaks.mesh();
    glide.rotation.y = p.angle;
    glide.position.set(p.x, 0, p.z);
    view.timed(glide, 0.34, (t) => {
      const d = Math.min(1, t * 1.9);
      glide.scale.z = Math.min(d, Frost.distance(p, view.game.h) / 3.84);
      glide.material.opacity = 1 - t * t;
    });
  }
  function cast(view, p) {
    const i = p.i,
      color = colors[i];
    if (i === 0) return strike(view, p, p.combo === 2);
    if (i === 1) frost(view, p);
    else if (i === 2) eruption(view, p, true);
    else if (i === 4) dash(view, p);
    if (i !== 1) view.pulse(p, color, [0, 0, 4, 1.8, 1.24, 1.31][i]);
    view.sparks(p, color, i === 2 ? 65 : 33);
    const flash = halo(color, i === 2 ? 9 : 5, 0.82);
    flash.position.set(p.x, 1, p.z);
    view.timed(flash, 0.42, (t) => (flash.material.opacity = 0.88 * (1 - t)));
  }
  function warning(p) {
    // The outer rim marks the exact damage radius throughout the telegraph.
    // The inner ring reaches it exactly at expiry. No frame-count based clock.
    const lines = new Strokes();
    const r = p.r;
    lines.ring(r, [
      [-r, 0x88101c, 0.042],
      [-0.28, 0xdf1314, 0.22],
      [-0.092, 0xff2707, 0.72],
      [-0.041, 0xffb948, 0.99],
      [0, 0xff3612, 0.97],
    ]);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      lines.triangle(
        onFloor(a - 0.053, r - 0.106),
        onFloor(a + 0.053, r - 0.106),
        onFloor(a, r - 0.35),
        0xff9839,
        0.93,
      );
    }
    const base = lines.mesh(false);
    const wheel = new Strokes();
    wheel.ring(r, [
      [-0.54, 0xff180c, 0],
      [-0.102, 0xff2511, 0.55],
      [0, 0xff6f31, 0.88],
    ]);
    const fill = wheel.mesh();
    base.add(fill);
    base.userData.animate = () => {
      const t = 1 - p.t / p.max;
      base.material.opacity = 0.81 + 0.19 * Math.sin(t * pi * 4);
      fill.scale.setScalar(0.05 + 0.95 * t);
    };
    return base;
  }
  function missile(p, zone) {
    const m = new Strokes(),
      c = zone === 3 ? 0x2fe7ff : zone === 2 ? 0xff4a75 : 0xff5121;
    for (let i = 0; i < 4; i++) {
      const a = i * pi * 0.5;
      m.ribbon(
        [
          [Math.sin(a) * 0.23, Math.cos(a) * 0.23, -1.09, 0.002],
          [Math.cos(a) * 0.114, Math.sin(a) * 0.133, -0.58, 0.128],
          [0, 0, 0.051, 0.336],
        ],
        c,
        0.85,
      );
    }
    const g = m.mesh();
    const gem = new Form();
    gem.rock(lit(0xffefba), 0, 0, 0, 0.287, 0.256, 0.621, pi * 0.09, 0, 0.46);
    g.add(gem.bake(), halo(c, 1.65, 0.93));
    g.rotation.y = Math.atan2(p.vx, p.vz);
    return g;
  }
  function drop(gear) {
    const c = [0xe7dec5, 0x47b7ff, 0xd795ff, 0xffad2b][gear.tier];
    const fx = new Strokes();
    fx.ring(0.395, [
      [-0.13, c, 0],
      [-0.024, c, 1],
      [0.021, c, 0.6],
      [0.106, c, 0],
    ]);
    for (let j = 0; j <= gear.tier; j++) {
      const a = (j * tau) / 3,
        r = j ? 0.15 : 0;
      fx.ribbon(
        [
          [r * Math.cos(a), 0.017, r * Math.sin(a), j ? 0.061 : 0.296],
          [r * Math.cos(a), j ? 0.99 : 1.84, r * Math.sin(a), 0.001],
        ],
        c,
        j ? 0.51 : 0.87,
      );
    }
    const g = fx.mesh(),
      part = new Form(),
      gilt = 0xb48c47,
      silver = 0x536178;
    const skin = gear.imprint?.skin || 0;
    // Loot shares the silhouette of its actual slot even before collection.
    // Keep these miniatures cheap, since a room can hold many at once.
    if (gear.slot === 0 && skin) {
      part.rod(0x5a2f1a, 0, 0, 0, 0.053, 0.84, 0.059);
      for (const y of [-0.399, -0.133, 0.114, 0.398]) part.rod(gilt, 0, y, 0, 0.081, 0.044, 0.081);
      if (skin === 1) {
        for (const d of [-1, 1]) {
          const p = d * 0.147;
          for (const z of [-0.018, 0.018]) {
            part.face(silver, [
              [0, 0.214, z],
              [p, 0.113, z],
              [p * 1.73, 0.26, z],
              [0, 0.342, z],
            ]);
            part.face(gilt, [
              [p, 0.113, z],
              [p, 0.063, z],
              [p * 1.833, 0.264, z],
              [p * 1.73, 0.26, z],
            ]);
            part.face(silver, [
              [0, 0.214, z],
              [p * 1.73, 0.26, z],
              [p, 0.418, z],
              [0, 0.342, z],
            ]);
          }
        }
      } else {
        part.box(silver, 0, 0.261, 0, 0.56, 0.261, 0.235);
        for (const d of [-1, 1]) part.box(gilt, d * 0.216, 0.261, 0, 0.043, 0.287, 0.266);
      }
      part.rock(lit(c), 0, 0.265, 0, 0.126, 0.191, 0.297);
    } else if (gear.slot === 0) {
      part.sweep(
        silver,
        [
          [0, -0.182, 0, 0.076],
          [0, 0.328, 0, 0.066],
          [0, 0.501, 0, 0.001],
        ],
        4,
      );
      part.box(gilt, 0, -0.173, 0, 0.416, 0.066, 0.074);
      part.rod(0x923f26, 0, -0.303, 0, 0.071, 0.281, 0.071);
      part.rock(lit(c), 0, -0.462, 0, 0.111, 0.123, 0.111);
    } else if (gear.slot === 1) {
      part.turn(
        silver,
        0,
        0,
        0,
        [
          [-0.276, 0.224],
          [-0.129, 0.193],
          [0.085, 0.312],
          [0.246, 0.259],
          [0.285, 0.133],
        ],
        0.7,
        10,
      );
      part.rod(0x12151f, 0, 0.277, 0, 0.29, 0.066, 0.235);
      part.rod(gilt, 0, -0.267, 0, 0.46, 0.053, 0.341);
      for (const d of [-1, 1]) {
        part.beam(gilt, [0, 0.019, 0.224], [0.247 * d, 0.167, 0.127], 0.026);
        part.beam(gilt, [0, 0.019, -0.224], [0.247 * d, 0.167, -0.127], 0.026);
      }
      for (let j = 0; j < 3; j++)
        part.rod(
          j === 1 ? gilt : 0x333645,
          0,
          -0.207 + j * 0.059,
          0,
          0.452 + j * 0.019,
          0.028,
          0.344 + j * 0.016,
        );
      for (const s of [-1, 1]) part.rock(gilt, 0.317 * s, 0.155, 0, 0.25, 0.243, 0.354);
      part.rock(lit(c), 0, 0.057, 0.223, 0.136, 0.201, 0.135);
    } else if (gear.slot === 2) {
      part.hoop(gilt, 0, 0, 0, 0.209, 0.053);
      part.rock(lit(c), 0, 0.236, 0, 0.209, 0.203, 0.218);
    } else if (gear.slot === 4) {
      part.turn(
        silver,
        0,
        0,
        0,
        [
          [-0.198, 0.188],
          [0.039, 0.219],
          [0.168, 0.138],
          [0.21, 0.029],
        ],
        1.08,
        9,
      );
      part.box(0x1a1923, 0, -0.034, 0.203, 0.28, 0.069, 0.054);
      part.box(gilt, 0, -0.072, 0.229, 0.049, 0.252, 0.038);
      part.rock(lit(c), 0, 0.059, 0.238, 0.095, 0.098, 0.043);
      if (skin === 0) part.rock(lit(c), 0, 0.274, -0.073, 0.073, 0.216, 0.353);
      else
        for (const d of [-1, 1])
          part.sweep(
            gilt,
            [
              [d * 0.155, 0.083, 0, 0.054],
              [d * 0.271, 0.196, -0.044, 0.064],
              [d * (skin === 1 ? 0.351 : 0.253), 0.34, 0, 0.006],
            ],
            6,
          );
    } else if (gear.slot === 5) {
      for (let i = 0; i < 3; i++) {
        const r = 0.303 - i * 0.038;
        part.turn(
          i === 1 ? gilt : silver,
          0,
          i * 0.077 - 0.178,
          0,
          [
            [0, r],
            [0.049, r],
            [0.173, r * 0.711],
            [0.221, 0.013],
          ],
          0.771,
          8,
        );
      }
      for (let j = -1; j <= 1; j++)
        part.tip(gilt, j * 0.175, 0.218 - 0.039 * Math.abs(j), 0, 0.139, 0.271, 0.124, -0.26, 0, -0.536 * j);
      part.rock(lit(c), 0, 0.015, 0.208, 0.171, 0.158, 0.134);
    } else if (gear.slot === 6 || gear.slot === 11) {
      part.turn(
        silver,
        0,
        0,
        0,
        [
          [-0.188, 0.104],
          [0.098, 0.147],
          [0.213, 0.183],
        ],
        0.94,
        9,
      );
      for (const y of [-0.143, 0.176])
        part.rod(gilt, 0, y, 0, y > 0 ? 0.351 : 0.25, 0.046, y > 0 ? 0.341 : 0.246);
      if (gear.slot === 6) {
        part.rock(silver, 0, -0.199, 0.025, 0.269, 0.201, 0.223);
        for (let i = 0; i < 4; i++) part.box(gilt, i * 0.053 - 0.08, -0.241, 0.066, 0.036, 0.093, 0.096);
        part.rock(silver, -0.136, -0.153, 0.068, 0.095, 0.16, 0.111);
      } else part.rock(gilt, 0, 0.189, 0.122, 0.271, 0.297, 0.133);
      part.rock(lit(c), 0, 0.145, 0.182, 0.139, 0.176, 0.061);
    } else if (gear.slot === 7) {
      part.turn(
        0x743e25,
        0,
        0,
        0,
        [
          [-0.081, 0.31],
          [0.081, 0.31],
        ],
        0.749,
        16,
      );
      for (const y of [-0.072, 0.072])
        part.turn(
          gilt,
          0,
          y,
          0,
          [
            [0, 0.311],
            [0.019, 0.311],
          ],
          0.751,
          16,
        );
      part.box(gilt, 0, 0, 0.248, 0.196, 0.209, 0.048);
      part.rock(lit(c), 0, 0, 0.278, 0.144, 0.134, 0.054);
    } else if (gear.slot === 8) {
      const cloth = FrostArsenal.dyes[gear.imprint?.dye || 0][4];
      for (let i = -2; i <= 2; i++) {
        const x = 0.116 * i;
        part.beam(cloth, [x * 0.61, 0.248, 0], [x, -0.237 + 0.039 * Math.abs(i), -0.087], 0.147, 0.102);
        part.beam(gilt, [x, -0.237 + 0.039 * Math.abs(i), -0.032], [x * 0.61, 0.197, 0.045], 0.016);
      }
      part.rock(silver, 0, 0.239, 0, 0.431, 0.123, 0.213);
      part.rock(lit(c), 0, 0.21, 0.098, 0.179, 0.173, 0.123);
    } else if (gear.slot === 9) {
      part.rod(silver, 0, 0.042, 0, 0.539, 0.101, 0.521, pi / 2);
      part.hoop(gilt, 0, 0.042, 0.051, 0.243, 0.037);
      if (skin !== 1) part.tip(gilt, 0, -0.201, 0, 0.411, 0.352, 0.109, 0, 0, pi);
      part.rock(lit(c), 0, 0.046, 0.071, 0.141, 0.224, 0.107);
      for (const d of [-1, 1]) part.beam(gilt, [0, -0.119, 0.074], [d * 0.177, 0.119, 0.081], 0.029);
    } else if (gear.slot === 10) {
      for (const d of [-1, 1])
        part.sweep(
          gilt,
          [
            [0, 0.293, -0.078, 0.014],
            [d * 0.256, 0.214, 0, 0.019],
            [d * 0.144, 0.019, 0.084, 0.014],
            [0, -0.091, 0.113, 0.019],
          ],
          6,
        );
      part.hoop(gilt, 0, -0.157, 0.121, 0.111, 0.024, 0, 0, 0, 6);
      part.rock(lit(c), 0, -0.157, 0.121, 0.14, 0.203, 0.119);
    } else {
      part.turn(
        silver,
        0,
        0.01,
        0,
        [
          [-0.206, 0.129],
          [0.16, 0.183],
          [0.253, 0.19],
        ],
        1,
        8,
      );
      part.box(gilt, 0, -0.183, 0.105, 0.288, 0.168, 0.451);
      part.rod(lit(c), 0, 0.184, 0, 0.42, 0.049, 0.42);
    }
    const token = part.bake(),
      light = halo(c, 2.16, 0.7);
    g.add(token, light);
    g.material.opacity = 0.63 + gear.tier * 0.092;
    light.position.y = 0.42;
    token.rotation.z = gear.slot === 0 ? -0.57 : -0.16;
    g.userData.animate = (t) => {
      token.rotation.y = t * 1.43;
      token.position.y = 0.63 + 0.085 * Math.sin(t * 3);
      light.material.opacity = 0.29 + 0.066 * gear.tier + 0.095 * Math.sin(t * 3);
    };
    return g;
  }

  function binding() {
    const f = new Form(),
      rand = Art.random(712);
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11,
        dx = Math.sin(a),
        dz = Math.cos(a);
      Art.crystal(
        f,
        dx * 0.361,
        0,
        dz * 0.361,
        0.414 + rand() * 0.493,
        0.122 + rand() * 0.085,
        dx * 0.18,
        dz * 0.18,
        rand,
      );
    }
    const group = f.bake();
    const glow = halo(0x59d7ff, 2.1, 0.55);
    glow.position.y = 0.37;
    group.add(glow);
    return group;
  }
  function weather(zone, pots = []) {
    const snow = zone === 2,
      fire = zone === 1;
    const rand = Art.random(533 + zone),
      n = snow ? 756 : fire ? 371 : 284;
    const count = n + pots.length * 14;
    const attr = new T.BufferAttribute(new Float32Array(count * 3), 3);
    const seeds = Array.from({ length: n }, () => [
      rand() * 38 - 19,
      rand() * 11,
      rand() * 38 - 19,
      0.63 + rand(),
    ]);
    const embers = Array.from({ length: count - n }, (_, i) => [
      pots[i % pots.length],
      rand(),
      rand() * tau,
      0.6 + rand() * 0.78,
    ]);
    const geo = new T.BufferGeometry();
    const shades = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("color", shades);
    tint.set(fire ? 0xff9a31 : zone === 0 ? 0xc2ffba : 0xfff9f0);
    for (let i = 0; i < n; i++) shades.setXYZW(i, tint.r, tint.g, tint.b, 0.894);
    const emberTint = new T.Color([0xa4ffad, 0xff9b39, 0x6addff, 0xffac57][zone] ?? 0xffffff);
    geo.setAttribute("position", attr.setUsage(T.DynamicDrawUsage));
    const points = new T.Points(
      geo,
      new T.PointsMaterial({
        map: Art.haze,
        transparent: true,
        vertexColors: true,
        size: fire ? 6.9 : snow ? 5.7 : 4.8,
        sizeAttenuation: false,
        opacity: fire ? 0.93 : snow ? 0.84 : 0.73,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    points.userData.advance = (t) => {
      for (let i = 0; i < n; i++) {
        const [x, y, z, k] = seeds[i],
          u = t * k;
        const travel = (y + u * (fire ? 1.64 : snow ? 1.04 : 0.54)) % 11;
        attr.setXYZ(
          i,
          x + Math.sin(u * 0.88 + y) * 0.58,
          (fire || zone === 0 ? travel : 11 - travel) - 0.09,
          z + Math.cos(u * 0.67 + x) * 0.48,
        );
      }
      for (let i = 0; i < embers.length; i++) {
        const [p, start, a, k] = embers[i],
          u = (start + t * k * 0.73) % 1;
        const r = 0.282 + 0.141 * Math.sin(11 * u + a);
        attr.setXYZ(i + n, p.x + Math.sin(a) * r + u * 0.234, p.y + u * 1.624, p.z + Math.cos(a) * r);
        shades.setXYZW(i + n, emberTint.r, emberTint.g, emberTint.b, 1 - u * u);
      }
      attr.needsUpdate = shades.needsUpdate = true;
    };
    return points;
  }
  function smoke(position) {
    const n = 11,
      geo = new T.BufferGeometry();
    const vertices = new T.BufferAttribute(new Float32Array(n * 12), 3).setUsage(T.DynamicDrawUsage);
    const shades = new T.BufferAttribute(new Float32Array(n * 16), 4).setUsage(T.DynamicDrawUsage);
    const uv = [],
      indices = [];
    for (let i = 0; i < n; i++) {
      const k = i * 4;
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    }
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("position", vertices);
    geo.setAttribute("color", shades);
    geo.setIndex(indices);
    geo.boundingSphere = new T.Sphere(new T.Vector3(0.41, 1.39, 0), 3.5);
    const plume = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, map: Art.haze, depthWrite: false, transparent: true }),
    );
    plume.position.copy(position);
    const right = new T.Vector3(),
      up = new T.Vector3();
    plume.userData.advance = (t, camera) => {
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      for (let i = 0; i < n; i++) {
        const a = (i / n + t * 0.41) % 1;
        const r = 0.35 + 1.17 * a;
        const x = (i % 2 ? 1 : -1) * 0.18 + a * (0.94 + 0.26 * Math.sin(t * 1.3 + i));
        for (let j = 0; j < 4; j++) {
          const dx = j === 1 || j === 2 ? r : -r,
            dy = j < 2 ? -r : r;
          vertices.setXYZ(
            i * 4 + j,
            x + dx * right.x + dy * up.x,
            a * 2.8 + dy * up.y,
            -0.37 * a + dx * right.z + dy * up.z,
          );
          shades.setXYZW(i * 4 + j, 0.365, 0.401, 0.476, 0.41 * (1 - a));
        }
      }
      vertices.needsUpdate = shades.needsUpdate = true;
    };
    return plume;
  }
  return { Strokes, binding, weather, smoke, cast, lightning, eruption, warning, missile, drop };
})();
