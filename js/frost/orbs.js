"use strict";
// Elemental projectiles. Charge at the staff's actual jewel, then follow
// the trajectory chosen by the world. World-space tails continue to follow
// the curve when the camera orbits a paused fight.
FrostFX.orbs = (() => {
  const { T, pi, tau, Form, lit, halo } = Art;
  const { Strokes } = FrostFX;
  const M = FrostMissiles;
  const { sin, cos, min, max } = Math;
  const palettes = [
    [0x58ff8b, 0xecffae, 0x24764b],
    [0xff610f, 0xfff998, 0xb0220e],
    [0x67cfff, 0xf1fcff, 0x5144de],
  ];
  function wind(view, e) {
    const w = e.wind,
      q = w.orb;
    const [tone, white] = palettes[q.zone];
    const mark = new Strokes();
    const r = q.high ? q.r : 0.518;
    mark.ring(r, [
      [-0.248, 0xff4534, 0],
      [-0.082, 0xf95216, 0.526],
      [-0.031, 0xffe3b2, 0.97],
      [0, 0xff5621, 0.91],
    ]);
    if (q.high) {
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        mark.ring(
          r - 0.189,
          [
            [-0.037, 0xff681f, 0.31],
            [0, white, 0.664],
          ],
          a + 0.18,
          0.357,
        );
        const wedge = (w, d) => [sin(a + w) * d, 0, cos(a + w) * d];
        mark.triangle(wedge(-0.065, r - 0.19), wedge(0.065, r - 0.19), wedge(0, r - 0.46), 0xffb969, 0.959);
      }
    } else {
      for (const d of [-1, 1])
        mark.ribbon(
          [
            [d * 0.188, 0, 0.443, 0.084],
            [d * 0.133, 0, w.range * 0.71, 0.048],
            [d * 0.073, 0, w.range, 0.021],
          ],
          0xff6536,
          0.651,
        );
      for (let i = 0; i < 6; i++) {
        const a = 1.16 + i * 1.1;
        mark.triangle([0, 0, a + 0.247], [-0.091, 0, a], [0.091, 0, a], 0xff834d, 0.713);
      }
    }
    const reticle = mark.mesh(false);
    reticle.rotation.y = w.angle;
    reticle.position.set(q.high ? q.x : e.x, 0.084, q.high ? q.z : e.z);
    const root = new T.Group();
    const power = halo(tone, 1.335, 0.916);
    const bands = new Strokes();
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3;
      bands.ring(
        0.279,
        [
          [-0.062, tone, 0],
          [-0.013, tone, 0.87],
          [0, white, 0.915],
        ],
        a,
        0.981,
      );
      const points = [];
      for (let j = 0; j <= 16; j++) {
        const u = j / 16,
          d = 0.232 + 0.251 * u,
          b = a + u * 2.43;
        points.push([sin(b) * d, 0.117 * cos(a + 0.71) + 0.266 * u, cos(b) * d, 0.046 * (1 - u)]);
      }
      bands.ribbon(points, white, 0.733);
    }
    const coil = bands.mesh();
    const charge = new T.Group();
    charge.add(power, coil);
    root.add(charge, reticle);
    view.timed(root, w.max + 0.109, () => {
      root.visible = e.hp > 0 && e.wind === w;
      if (!root.visible) return;
      const u = 1 - w.t / w.max;
      const actor = view.units.get(e);
      const hilt = actor?.userData.hilt;
      charge.visible = !!hilt;
      if (hilt) {
        charge.position.set(0, M.gem, 0);
        hilt.localToWorld(charge.position);
        charge.scale.setScalar(0.232 + 0.848 * u);
        coil.rotation.set(u * 2.371, u * 6.731, u * 3.912);
        coil.material.opacity = min(1, u * 4);
      }
      reticle.material.opacity = 0.553 + 0.447 * u;
    });
  }
  function projectile(p) {
    const high = p.shape === "lob",
      zone = high ? p.zone : p.comet.zone;
    const [tone, white, shade] = palettes[zone];
    const root = high ? FrostFX.warning(p) : new T.Group();
    const mark = root.userData.animate;
    const ball = new T.Group(),
      core = new Form();
    const cut = zone === 1;
    core.rock(lit(white), 0, 0, 0, 0.254, 0.254, high ? 0.286 : 0.442, 0.076, 0.181, 0.092);
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      const b = cos(a),
        c = sin(a);
      const d = i % 2 ? 0.094 : 0.145;
      // Alternating hot flakes, splinters, or crystal tips around a
      // single solid centre. Keep the outline legible at port-camera scale.
      core.rock(
        lit(i % 3 ? tone : shade),
        b * d,
        c * d,
        -0.081,
        cut ? 0.116 : 0.069,
        0.09,
        cut ? 0.225 : 0.366,
        -c * 0.367,
        b * 0.367,
        a,
      );
      if (!cut)
        core.rock(lit(white), b * d * 0.71, c * d * 0.71, 0.073, 0.044, 0.031, 0.146, -c * 0.31, b * 0.31, a);
    }
    const shell = core.bake();
    ball.add(shell, halo(tone, high ? 1.516 : 1.299, 0.86));
    root.add(ball);
    const layers = 3,
      n = 16;
    const tail = new Strokes();
    for (let i = 0; i < layers; i++)
      tail.band(
        n,
        [
          [-1, tone, 0],
          [-0.414, tone, 0.24],
          [0, white, 0.835],
          [0.417, tone, 0.24],
          [1, tone, 0],
        ],
        () => [0, 0, 0],
      );
    const trail = tail.mesh();
    trail.name = "Elemental stream";
    trail.frustumCulled = false;
    const attr = trail.geometry.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    root.add(trail);
    const up = new T.Vector3(0, 0, 1),
      velocity = new T.Vector3();
    const shadow = new Strokes();
    shadow.ring(0.18, [
      [-0.18, 0x100815, 0.48],
      [-0.091, 0x170e0b, 0.264],
      [0.147, 0x120d0f, 0],
    ]);
    const underside = shadow.mesh(false);
    root.add(underside);
    const widths = [-1, -0.414, 0, 0.417, 1];
    root.userData.animate = () => {
      mark?.();
      const age = high ? p.max - p.t : p.comet.age;
      const head = high
        ? M.path(p)
        : {
            x: p.x,
            y: p.y,
            z: p.z,
            vx: p.vx,
            vz: p.vz,
            vy: (-2 * (p.comet.start.y - 1.095) * max(0, 1 - age / 0.39)) / 0.39,
          };
      const x = head.x - root.position.x,
        y = head.y - root.position.y,
        z = head.z - root.position.z;
      ball.position.set(x, y, z);
      ball.quaternion.setFromUnitVectors(up, velocity.set(head.vx, head.vy, head.vz).normalize());
      ball.scale.setScalar((high ? 1.29 : 1) * (1 + 0.057 * sin(age * 34.6)));
      shell.rotation.z = age * (zone === 0 ? 12.5 : zone === 1 ? 7.63 : -5.41);
      underside.position.set(x, 0.046 - root.position.y, z);
      underside.material.opacity = max(0.092, 0.703 - head.y * 0.152);
      underside.scale.setScalar(0.796 + 0.324 * head.y);
      const angle = Math.atan2(head.vx, head.vz),
        sn = sin(angle),
        cs = cos(angle);
      const span = min(age, high ? 0.241 : 0.194);
      for (let j = 0; j <= n; j++) {
        const q = j / n,
          b = span * q;
        const h = high ? M.path(p, age - b) : null;
        const xx = h ? h.x - root.position.x : x - b * p.vx;
        const yy = h ? h.y - root.position.y : M.height(p.comet, age - b) - root.position.y;
        const zz = h ? h.z - root.position.z : z - b * p.vz;
        for (let i = 0; i < layers; i++) {
          const a = i * (tau / layers) + q * 6.864 - age * 9.716;
          const w = (i === 0 ? 0.126 : 0.068) * (1 - q * q);
          const u = cos(a),
            v = sin(a);
          const d = i === 0 ? 0 : (0.093 + 0.092 * sin(q * pi)) * (1 - q * 0.81);
          const start = ((n + 1) * i + j) * widths.length;
          for (let k = 0; k < widths.length; k++) {
            const side = d + w * widths[k];
            attr.setXYZ(start + k, xx + cs * u * side, yy + side * v, zz - sn * u * side);
          }
        }
      }
      attr.needsUpdate = true;
      trail.material.opacity = min(1, age * 12);
    };
    return root;
  }
  function burst(view, p) {
    const floor = p.shape === "lob",
      zone = p.zone;
    const [tone, white] = palettes[zone];
    const rays = new Strokes(),
      count = view.quality === "fast" ? 9 : 19;
    const rand = Art.random(511 + zone);
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        d = (0.333 + rand() * 0.849) * (floor ? p.r : 0.584);
      const h = floor ? 0.34 + rand() * 1.26 : (rand() - 0.48) * 1.25;
      const x = sin(a) * d,
        z = cos(a) * d;
      rays.ribbon(
        [
          [x * 0.11, h * 0.064, z * 0.11, 0.026],
          [x * 0.38, h * 0.647, z * 0.38, 0.055 + rand() * 0.095],
          [x, h, z, 0.002],
        ],
        i % 3 ? tone : white,
        0.763,
      );
    }
    const m = rays.mesh();
    const flash = halo(tone, floor ? 3.36 : 1.38, 0.866);
    m.add(flash);
    m.position.set(p.x, floor ? 0.134 : p.y, p.z);
    view.timed(m, floor ? 0.442 : 0.267, (u) => {
      const fade = (1 - u) ** 2;
      m.scale.setScalar(0.238 + 0.762 * (1 - fade));
      flash.material.opacity = fade;
      m.material.opacity = 1 - u * u;
      m.rotation.y = u * (floor ? 0.412 : 0.239);
    });
    if (floor) {
      view.pulse(p, tone, p.r);
      view.sparks(p, tone, count);
    } else if (p.stray && view.pc?.numbers !== 2) {
      view.text.push({ x: p.x, z: p.z, t: 0, side: -8, s: "引火", c: "#ffcb7a", title: true });
    }
  }
  return { wind, projectile, burst };
})();
