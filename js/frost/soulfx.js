"use strict";
// Soul seals use the simulation's contact positions, ranges, angles and clocks.
// Keep each moving silhouette and its traces together in one indexed draw.
FrostFX.souls = (() => {
  const { pi, tau, random } = Art,
    { Strokes } = FrostFX,
    H = FrostHeritage;
  const light = [0xd4ffda, 0xffe998, 0xdbffff, 0xf7dfff];
  const ink = [0x0cb768, 0xff4d10, 0x23aaff, 0xb451ff];
  const polar = (a, r, h = 0) => [Math.sin(a) * r, h, Math.cos(a) * r];
  const bright = (v) => (v.feedback === 0 ? 0.53 : 0.968);
  const rim = (id, w) => [
    [-w * 2, ink[id % 4], 0],
    [-w * 0.52, ink[id % 4], 0.52],
    [0, light[id % 4], 0.973],
    [w, ink[id % 4], 0],
  ];
  const facets = (s, base, left, right, tip, c, d) => {
    s.triangle(base, left, tip, c, 0.926);
    s.triangle(base, right, tip, d, 0.622);
  };
  function crescent(s) {
    for (const a of [0, pi]) {
      // Two curved, asymmetrically ground cutting edges and a torn green wake.
      s.band(
        27,
        [
          [0, 0x06855a, 0],
          [0.39, 0x16ee93, 0.412],
          [0.72, 0x088661, 0.944],
          [0.93, 0x9affaa, 0.983],
          [1, 0xf7ffce, 1],
        ],
        (k, w) =>
          polar(
            a + 2.76 * k,
            0.491 + 0.472 * k - (1 - w) * Math.sin(pi * k) * (0.407 + 0.23 * k),
            0.043 * Math.sin(pi * k) * w,
          ),
      );
      s.band(23, rim(0, 0.154), (k, w) =>
        polar(a + 2.76 * k, 0.658 + 0.34 * k + w * Math.sin(pi * k), 0.002),
      );
      facets(
        s,
        polar(a, 0.213),
        polar(a - 0.179, 0.431),
        polar(a + 0.19, 0.452),
        polar(a + 0.293, 0.701),
        0xffe78b,
        0x2bfa99,
      );
    }
    s.ring(0.231, rim(0, 0.169));
  }
  function flight(s, id) {
    if (id === 8) {
      for (const d of [-1, 0, 1])
        s.band(18, rim(0, 0.091), (k, w) => [
          d * (0.23 + k * 0.13) + w * Math.sin(pi * k),
          Math.sin(k * 2.702) * 0.346,
          1.129 - 2.571 * k,
        ]);
      return;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3;
      facets(
        s,
        [0, 0.024, 0.012],
        polar(a - 0.47, 0.097),
        polar(a + 0.47, 0.097),
        polar(a, i % 2 ? 0.256 : 0.453),
        light[3],
        ink[3],
      );
    }
    for (const d of [-1, 1])
      s.band(18, rim(3, 0.115), (k, w) => [
        (Math.sin(9 * k) * 0.136 * d + w) * (1 - k),
        0.12 * d * Math.cos(8 * k) - k * 0.529,
        -k * 1.577,
      ]);
  }
  function apparition(s) {
    // A hollow helmet with a bright visor, asymmetrical pauldrons and a tattered cloak.
    for (const d of [-1, 1]) {
      const v = (x, y, z) => [d * x, y, z];
      facets(
        s,
        v(0, 2.09, 0),
        v(0.198, 1.96, 0.101),
        v(0.179, 1.991, -0.146),
        v(0, 1.894, 0.257),
        light[3],
        ink[3],
      );
      s.triangle(v(0.217, 1.96, 0.061), v(0.196, 1.714, 0.028), v(0, 1.614, 0.241), H.colors[3], 0.806);
      s.ribbon(
        [
          [...v(0, 1.834, 0.242), 0.054],
          [...v(0.208, 1.866, 0.127), 0.018],
        ],
        0xb567ff,
      );
      s.triangle(v(0.137, 1.945, -0.063), v(0.11, 2.06, 0.046), v(0.279, 2.46, -0.273), 0xd9b4ff, 0.83);
      for (let i = 0; i < 3; i++) {
        const y = 1.692 - i * 0.148;
        facets(
          s,
          v(0.417, y + 0.069, 0.164),
          v(0.199, y, 0.129),
          v(0.689, y - 0.184, 0.066),
          v(0.61, y + 0.167, -0.164),
          light[3],
          ink[3],
        );
        s.triangle(v(0.117, y - 0.18, 0.179), v(0.412, y, 0.168), v(0, y - 0.394, 0.202), ink[3], 0.624);
      }
      facets(
        s,
        v(0.609, 1.203, 0.207),
        v(0.401, 1.216, 0.118),
        v(0.602, 1.276, 0.123),
        v(0.63, 0.701, 0.316),
        H.colors[3],
        ink[3],
      );
      for (let i = 0; i < 5; i++)
        s.band(11, rim(3, 0.061), (k, w) =>
          v(
            0.044 + i * (0.091 + 0.127 * k) + w,
            1.593 - (1.519 - i * 0.095) * k,
            -0.166 - k * k * (0.654 + 0.091 * i),
          ),
        );
    }
  }
  function wings(s) {
    for (const d of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const k = i / 8,
          x = d * (1.53 - 0.186 * k),
          y = 2.56 - 1.71 * k;
        const root = [d * 0.294, 1.506, -0.293];
        const elbow = [x * 0.56, y * 0.69 + 0.478, -0.363];
        const tip = [x, y, -0.83];
        facets(
          s,
          elbow,
          root,
          [elbow[0] - 0.114 * d, elbow[1] - 0.252, -0.41],
          tip,
          i < 2 ? light[1] : 0xff8e25,
          ink[1],
        );
        s.ribbon(
          [
            [...root, 0.031],
            [...elbow, 0.109],
            [...tip, 0.013],
          ],
          0xff9d16,
          0.834,
        );
      }
  }
  function solar(s) {
    s.ring(0.46, rim(1, 0.092));
    s.ring(0.281, rim(1, 0.037));
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6;
      facets(
        s,
        polar(a, 0.451),
        polar(a - 0.105, 0.558),
        polar(a + 0.105, 0.558),
        polar(a, i % 2 ? 0.639 : 0.834),
        light[1],
        ink[1],
      );
    }
  }
  function mark(v, e) {
    const stamp = new Strokes(),
      mark = v.game.echo.mark;
    solar(stamp);
    const o = stamp.mesh();
    v.timed(o, 4.265, () => {
      if (v.game.echo.mark !== mark || v.game.result) {
        o.visible = false;
        return;
      }
      const y = e.kind === 2 ? 4.19 : e.elite ? 3.31 : 2.76;
      o.position.set(e.x, y + 0.068 * Math.sin(mark.life * 5.61), e.z);
      o.quaternion.copy(v.camera.quaternion);
      o.rotateX(pi / 2);
      o.rotateY(mark.life);
      o.scale.setScalar(0.693 + 0.05 * Math.cos(mark.life * 7));
      o.material.opacity = bright(v) * Math.min(1, mark.life * 4);
    });
  }
  function hovering(s, id, r) {
    s.ring(r, rim(id, 0.089));
    const count = id === 1 ? 7 : id === 3 ? 3 : 6;
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count;
      if (id === 1) {
        const seed = random(78 + i * 137);
        const path = Array.from({ length: 9 }, (_, n) => [
          ...polar(a + seed() * 0.241, r * (0.21 + n * 0.089), 0.02),
          0.057 + seed() * 0.074,
        ]);
        s.ribbon(path, 0xff6536, 0.872);
      } else if (id === 3) {
        s.ring(r * 0.62, rim(i + 1, 0.118), a + 0.281, 1.51);
        facets(
          s,
          polar(a, r * 0.63),
          polar(a - 0.147, r * 0.861),
          polar(a + 0.147, r * 0.861),
          polar(a, r * 1.103),
          ink[i + 1],
          light[i + 1],
        );
      } else {
        const foot = polar(a, r * 0.827),
          tip = polar(a, r * 0.498, 1.106);
        facets(
          s,
          foot,
          polar(a - 0.042, r * 0.749, 0.32),
          polar(a + 0.046, r * 0.749, 0.32),
          tip,
          ink[2],
          light[2],
        );
        for (const d of [-1, 1])
          s.ribbon(
            [
              [...polar(a + d * 0.198, r * 0.828, 0.86), 0.01],
              [...polar(a, r * 0.662, 0.58), 0.105],
              [...foot, 0.024],
            ],
            ink[2],
          );
      }
    }
  }
  function wind(v, p) {
    const id = p.id,
      s = new Strokes();
    if (id === 0) crescent(s);
    else if (id === 7) {
      apparition(s);
      s.ring(p.r, rim(3, 0.093));
    } else if (id === 5) wings(s);
    else if (id === 8 || id === 11) flight(s, id);
    else if (id === 1 || id === 3 || id === 10) hovering(s, id, p.r);
    else return; // Short impacts resolve within a few simulation steps.
    const life = id === 0 ? p.span * 2 : p.wait + (p.left - 1) * (p.delay || 0);
    const o = s.mesh(),
      g = v.game;
    v.timed(o, life + 0.213, () => {
      o.visible = g.echo.effects.includes(p) && !g.result;
      if (!o.visible) return;
      const clock = id === 0 ? p.t + p.beat * p.span : p.t;
      const u = clock / life;
      const pulse = id === 0 ? u : p.beat ? 1 - (p.wait - clock) / p.delay : p.t / p.wait;
      o.position.set(p.x, 0.093, p.z);
      o.material.opacity = bright(v);
      switch (id) {
        case 0:
          o.position.y = 1.106 + 0.37 * Math.sin(pi * u);
          o.rotation.set(0.413 * Math.cos(7.36 * u), p.yaw + 27 * u, 0.28 * Math.sin(8.14 * u), "YXZ");
          break;
        case 5:
          o.position.set(g.h.x, 0.056, g.h.z);
          o.rotation.y = g.h.angle;
          o.scale.set(1.06 + 0.172 * Math.sin(6.375 * pulse), 0.916 + 0.17 * Math.cos(pi * 2 * pulse), 1);
          o.material.opacity *= 0.545 + Math.pow(pulse, 3) * 0.42;
          break;
        case 7:
          o.rotation.y = p.yaw;
          o.position.y += 0.121 * u;
          o.material.opacity *= (0.828 + 0.154 * Math.cos(32 * u)) * (1 - u ** 6);
          break;
        case 8:
        case 11: {
          const a = p.origin,
            b = p.target;
          const angle = Math.atan2(b.x - a.x, b.z - a.z),
            lift = Math.sin(pi * u);
          const drift = id === 11 ? (p.index - 1) * 1.73 * lift : 0;
          o.position.set(
            a.x + (b.x - a.x) * u + Math.cos(angle) * drift,
            id === 11 ? 1.31 + lift * (2.47 - 0.543 * p.index) : 0.914 + 0.319 * lift,
            a.z + (b.z - a.z) * u - Math.sin(angle) * drift,
          );
          o.rotation.set(0, angle, id === 11 ? 17 * u : 0.57, "YXZ");
          break;
        }
        case 1:
          o.material.opacity *= 0.41 + 0.555 * pulse;
          break;
        case 3:
          o.rotation.y = u * 5.3;
          o.position.y += 0.457 * (1 - pulse);
          break;
        case 10:
          o.rotation.y = 2.49 * u * u;
          o.scale.y = 0.28 + 0.95 * u * u;
          o.material.opacity *= 0.687 + 0.264 * Math.cos(20 * u);
          break;
      }
    });
  }
  function needles(s, id, r, spin) {
    const frost = id !== 4;
    const count = id === 6 ? 12 : id === 10 ? 9 : 16;
    const aperture = id === 6 ? Math.acos(0.11) : pi;
    const c = id % 4,
      seed = random(993 + id * 79);
    s.ring(r, rim(id, 0.207), -aperture, 2 * aperture);
    for (let i = 0; i < count; i++) {
      const angle = aperture * ((2 * (i + 0.5)) / count - 1);
      const y = (id === 6 ? 1.14 : id === 10 ? 2.239 : 1.638) * (0.684 + seed() * 0.519);
      const d = r * (0.662 + 0.195 * seed()),
        a = angle + spin * ((i % 2) - 0.5);
      const base = polar(a, d, 0.037),
        tip = polar(angle, d + 0.216 * r, y);
      if (frost) {
        for (const k of [-1, 1]) {
          const side = polar(a + 0.062 * k, d + 0.023, 0.21);
          s.triangle(base, side, tip, k < 0 ? light[c] : 0x419dcc, 0.882);
          s.triangle(side, polar(a, d - 0.579, 0.021), tip, ink[c], 0.539);
        }
        s.ribbon(
          [
            [...polar(angle, d - 0.633, 0.057), 0.138],
            [...tip, 0.023],
          ],
          H.colors[c],
          0.861,
        );
      } else {
        // Thorned vines emerge from the strike and curl back out.
        const path = Array.from({ length: 12 }, (_, k) => {
          const u = k / 11;
          return [
            ...polar(a + 0.153 * Math.sin(6.283 * u), d * 0.45 + d * u * 0.8, 0.026 + y * u * u),
            0.241 * (1 - u) + 0.027,
          ];
        });
        s.ribbon(path, ink[c], 1);
        for (let k = 3; k < 10; k += 2) {
          const [x, h, z] = path[k];
          facets(
            s,
            [x, h, z],
            [x + 0.089, h + 0.154, z],
            [x - 0.087, h + 0.139, z],
            polar(a - 0.331, d * (0.31 + 0.099 * k), h + 0.523),
            light[c],
            ink[c],
          );
        }
      }
    }
  }
  function arcs(s, p, r) {
    const lifted = p.id === 3;
    const seed = random(9631 + 641 * p.beat + p.id);
    if (lifted) {
      const az = (p.beat * tau) / 3;
      const path = Array.from({ length: 18 }, (_, k) => [
        ...polar(az + seed() * 0.83, seed() * 0.513 + (1.732 * k) / 17, k * 0.484),
        0.504 - k * 0.019,
      ]);
      s.ribbon(path, 0x8b57ff);
      s.ribbon(
        path.map((t) => [t[0], t[1], t[2], t[3] * 0.377]),
        0xe9d9ff,
        0.973,
      );
    }
    for (let i = 0; i < (p.id === 11 ? 5 : 13); i++) {
      const a = (tau * i) / (p.id === 11 ? 5 : 13);
      const path = Array.from({ length: 10 }, (_, k) => {
        const u = k / 9;
        return [
          ...polar(
            a + 0.226 * (seed() - 0.5),
            u * r,
            0.095 + seed() * 0.274 + Math.sin(u * pi) * 0.765 * (lifted ? 0.317 : 1),
          ),
          0.187 - 0.106 * u,
        ];
      });
      s.ribbon(path, ink[3]);
      if (i % 2)
        s.ribbon(
          path
            .slice(4)
            .map(([x, y, z, w], j) => [
              x + Math.sin(a + pi / 3) * j * 0.145,
              y + j * 0.136,
              z + Math.cos(a + pi / 3) * j * 0.145,
              w * 0.63,
            ]),
          H.colors[3],
          0.858,
        );
    }
  }
  function flame(s, id, r, beat) {
    const n = id === 5 ? 6 : id === 9 ? 12 : 9;
    const seed = random(677 * id + beat * 32);
    s.ring(r, rim(1, 0.26));
    if (id === 9) solar(s);
    for (let i = 0; i < n; i++) {
      const angle = (i * tau) / n;
      const d = r * (0.71 + seed() * 0.224),
        h = (id === 5 ? 1.161 : 1.879) * (0.69 + seed() * 0.518);
      s.band(16, rim(1, 0.261), (u, w) => {
        const dir = angle + w * 0.624 * (1 - u);
        return polar(
          dir + 0.186 * u + 0.087 * Math.sin(6.7 * u),
          d + Math.sin(pi * u) * 0.172 - (id === 9 ? 0.932 : 0.32) * u,
          0.036 + h * u * (1 - w * w),
        );
      });
      if (id === 5) continue;
      if (id === 1) {
        // The mouth of the vent is visible from above. A bright curved core
        // gives each eruption depth when the shoulder camera is horizontal.
        const q = angle + 0.067;
        s.band(
          10,
          [
            [-1, 0xff3103, 0],
            [-0.44, 0xff6e0f, 0.678],
            [0, 0xffd258, 0.93],
            [0.52, 0xff6204, 0.578],
            [1, 0xff3d16, 0],
          ],
          (u, w) =>
            polar(
              q + 0.146 * w * (1 - u) + u * 0.199 + 0.104 * Math.sin(4.178 * u),
              d * (1 - 0.451 * u),
              0.057 + h * 1.32 * u,
            ),
        );
        s.ring(d * 0.924, rim(1, 0.387), angle - 0.162, 0.308);
        s.ribbon(
          [
            [...polar(q, d, 0.037), 0.162],
            [...polar(q + 0.136, 0.953 * d, h * 0.31), 0.128],
            [...polar(q + 0.285, 0.794 * d, h * 0.656), 0.091],
            [...polar(q + 0.084, 0.646 * d, h * 1.19), 0.012],
          ],
          0xff7121,
          0.911,
        );
      }
      if (id === 9) {
        facets(
          s,
          polar(angle, d * 0.364),
          polar(angle - 0.087, d * 0.69, 0.148),
          polar(angle + 0.087, d * 0.69, 0.148),
          polar(angle, d * 1.105, 0.077),
          light[1],
          ink[1],
        );
      } else
        for (let j = 0; j < 3; j++) {
          const height = seed() * h * 1.35;
          const a = angle + seed() * 0.498;
          s.ribbon(
            [
              [...polar(a, d * 0.827, height), 0.089],
              [...polar(a, d * 0.981, height + 0.541), 0.01],
            ],
            light[1],
          );
        }
    }
  }
  function burst(v, p) {
    const id = p.id,
      s = new Strokes(),
      r = p.r || (id === 5 ? 1.433 : 1.194);
    if (id % 4 === 1) flame(s, id, r, p.beat);
    else if (id === 8) {
      for (const d of [-1, 0, 1]) {
        s.band(18, rim(0, 0.173), (k, w) => [
          (k - 0.47) * 1.91 + d * 0.348 + w * Math.sin(pi * k),
          2.218 - 2.127 * k,
          0.706 * Math.sin(pi * k),
        ]);
      }
    } else if (id % 4 === 3) arcs(s, p, r);
    else needles(s, id, r, id === 6 ? 0.083 : 0.368);
    const o = s.mesh();
    o.position.set(p.x, 0.091, p.z);
    const life = id === 11 ? 0.214 : id % 4 === 3 ? 0.301 : id === 10 ? 0.683 : 0.496;
    v.timed(o, life, (t) => {
      const k = 1 - (1 - t) ** 5;
      const spread = id === 8 || id === 3 ? 0.981 : 0.259 + 0.741 * k;
      o.scale.set(spread, id === 3 ? 1 : 0.31 + 0.73 * Math.sin(pi * Math.sqrt(t)), spread);
      o.rotation.y = (p.angle || 0) + (id % 4 === 1 ? t * 0.521 : 0);
      o.material.opacity =
        bright(v) * (1 - t * t) ** 2 * (id % 4 === 3 ? 0.873 + 0.127 * Math.cos(51.6 * t) : 1);
    });
    if (v.feedback && id !== 11) v.sparks(p, H.colors[id % 4], id === 3 ? 5 : 10);
  }
  function event(v, type, p) {
    if (type === "soulWind") wind(v, p);
    else if (type === "soulFlash") burst(v, p);
    else if (type === "soulMark") mark(v, p);
    else {
      const loot = type === "ore",
        i = loot ? p.i : p.id % 4;
      if (loot) v.sparks(p, H.colors[i], 13);
      if (v.pc?.numbers !== 2) {
        const msg = loot ? H.ores[i][0] + " +" + p.n : H.forms[p.id].name;
        v.text.push({
          x: p.x,
          z: p.z,
          t: 0,
          side: loot ? -54 : 45,
          s: msg,
          c: "#" + H.colors[i].toString(16),
          title: true,
        });
      }
    }
  }
  return { event };
})();
