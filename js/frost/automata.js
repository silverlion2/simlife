"use strict";
// A clockwork trade sign on a ridge, built around a common bronze shoe.
// The street, blueprint and first-person walk all advance the same object
// from the town clock. Nothing here advances an industry or the calendar.
Art.automata = (() => {
  const { Form, pi, tau, alloy, lit } = Art;
  const names = [
    "经纬天球",
    "锻炉落锤",
    "风铃摆",
    "排齿圆锯",
    "升矿斗",
    "星轨药瓶",
    "猎风弩",
    "摆钟",
    "谷风轮",
    "烤炉铲",
    "商秤",
    "扬水轮",
    "穿梭机",
    "陶轮",
    "摇帆船",
  ];
  const sides = [-1, 1];
  const red = alloy(0xbf4637),
    sea = alloy(0x318883),
    ivory = alloy(0xffedc5);
  const coal = alloy(0x3b2b2a),
    ore = alloy(0xb3cadd);
  const radial = (a, r, w, z) => [r * Math.sin(a) + w * Math.cos(a), r * Math.cos(a) - w * Math.sin(a), z];

  // This tiny ornament must still read at district scale. Each moving
  // piece uses one metal draw, with enamel applied by vertex colour.
  function make(f, type, y, z, [rim, frame, steel], light) {
    const p = (x, h, d = 0) => [x, y + h, z + d];
    const rod = (m, h, w, t) => f.rod(m, ...p(0, h), w, t, w);
    const box = (m, x, h, d, w, t, v) => f.box(m, ...p(x, h, d), w, t, v);
    const link = (m, a, b, w) => f.beam(m, p(...a), p(...b), w);
    rod(steel, 0, 0.92, 0.11);
    rod(frame, 0.084, 0.752, 0.133);
    rod(rim, 0.153, 0.81, 0.058);
    if (f.shuttered) {
      // Storm protocol. The sign is lowered and a riveted vent cover
      // seals the mounting. The shelter never owns a moving group.
      f.turn(
        frame,
        ...p(0, 0.17),
        [
          [0, 0.404],
          [0.141, 0.285],
          [0.184, 0.003],
        ],
        1,
        8,
      );
      f.rock(rim, ...p(0, 0.357), 0.164, 0.18, 0.165);
      return;
    }
    const m = new Form();
    let pivot = [0, 0.79, 0];
    let move, peak;
    const shaft = (h, offset = 0, spread = 0.079) => {
      link(steel, [0, 0.102, offset], [0, h, offset], spread);
      f.rock(rim, ...p(0, h, offset), 0.198, 0.183, 0.181);
    };
    const arms = (w, h, t) => {
      box(frame, 0, 0.205, 0, w * 2 + 0.221, 0.101, 0.344);
      for (const s of sides) {
        link(steel, [s * w, 0.197], [s * w, h], 0.083);
        link(rim, [s * w, 0.446], [s * w * 0.54, 0.193], 0.06);
      }
      if (t) box(rim, 0, h, 0, w * 2 + 0.195, 0.095, 0.172);
    };
    if (type === 0 || type === 5) {
      // The equatorial hoop turns on a real meridian. A retort and a
      // droplet share the alchemists' orbit, clear of the glass core.
      const retort = type === 5;
      shaft(0.756);
      pivot = [0, 0.85, 0];
      f.hoop(frame, ...p(...pivot), 0.673, 0.045, 0, 0, 0, 18);
      f.rock(lit(light), ...p(...pivot), 0.53, 0.595, 0.53);
      m.hoop(rim, 0, 0, 0, 0.508, 0.042, 1.215, 0, 0, 16);
      m.hoop(retort ? sea : frame, 0, 0, 0, 0.439, 0.035, 0.19, 0.41, 0, 16);
      if (retort) {
        m.turn(
          sea,
          -0.473,
          -0.192,
          0,
          [
            [0, 0.095],
            [0.113, 0.159],
            [0.246, 0.054],
            [0.32, 0.054],
          ],
          1,
          8,
        );
        m.rock(ivory, -0.473, 0.127, 0, 0.176, 0.08, 0.176);
        m.rock(red, 0.494, 0, 0, 0.15, 0.294, 0.15);
      } else for (const s of sides) m.rock(rim, s * 0.511, 0, 0, 0.19, 0.19, 0.191);
      move = (q, t) => (q.rotation.y = t * (retort ? 1.517 : 0.791));
    } else if (type === 1) {
      pivot = [-0.508, 0.583, 0];
      box(steel, 0, 0.208, 0, 1.485, 0.094, 0.472);
      box(frame, -0.508, 0.405, -0.163, 0.185, 0.417, 0.17);
      box(steel, 0.362, 0.307, 0, 0.273, 0.216, 0.308);
      box(rim, 0.363, 0.371, 0, 0.631, 0.11, 0.35);
      f.rod(frame, ...p(...pivot), 0.252, 0.536, 0.252, pi / 2);
      m.box(rim, 0.308, 0, 0, 1.139, 0.103, 0.116);
      m.box(steel, 0.863, 0.021, 0, 0.283, 0.353, 0.304);
      for (const k of sides) m.box(ore, 0.863, 0.021 + k * 0.151, 0, 0.326, 0.07, 0.327);
      m.rock(red, -0.236, 0, 0, 0.176, 0.18, 0.183);
      peak = 0.59 / 0.794;
      move = (q, t) => {
        const u = (t * 0.794) % 1;
        // Slow wind-up, accelerating fall, then a short rebound on the anvil.
        q.rotation.z =
          u < 0.59
            ? 1.097 * Math.sin(((u / 0.59) * pi) / 2)
            : u < 0.88
              ? 1.097 * (1 - ((u - 0.59) / 0.29) ** 2)
              : 0.088 * Math.sin(((u - 0.88) / 0.12) * pi);
      };
    } else if (type === 2 || type === 7) {
      const bell = type === 7;
      const h = bell ? 1.421 : 1.249;
      pivot = [0, h - 0.041, 0];
      arms(0.595, h, true);
      f.tip(rim, ...p(0, h + 0.14), 0.291, 0.257, 0.294);
      m.rod(steel, 0, 0, 0, 0.196, 0.367, 0.196, pi / 2);
      if (bell) {
        m.turn(
          rim,
          0,
          0,
          0,
          [
            [-0.736, 0.376],
            [-0.65, 0.347],
            [-0.551, 0.262],
            [-0.24, 0.209],
            [-0.142, 0.09],
            [-0.062, 0.069],
          ],
          1,
          12,
        );
        m.rod(frame, 0, -0.727, 0, 0.781, 0.081, 0.781);
        m.rock(red, 0, -0.845, 0, 0.215, 0.246, 0.215);
      } else {
        m.box(frame, 0, -0.26, 0, 0.673, 0.083, 0.126);
        m.box(steel, 0, -0.133, 0, 0.056, 0.242, 0.084);
        for (let j = -1; j < 2; j++) {
          const h = j ? 0.431 : 0.59;
          m.rod(j ? sea : rim, j * 0.245, -0.26 - h * 0.5, 0, 0.12, h, 0.118);
          m.rock(j ? rim : red, j * 0.245, -0.274 - h, 0, 0.157, 0.137, 0.156);
        }
      }
      move = (q, t) =>
        (q.rotation.z = bell
          ? 0.245 * Math.sin(2.894 * t)
          : 0.197 * Math.sin(3.03 * t) + 0.088 * Math.sin(4.519 * t));
    } else if ([3, 8, 11].includes(type)) {
      const saw = type === 3,
        mill = type === 8;
      pivot = [0, 0.839, 0.119];
      shaft(0.842, -0.082, 0.162);
      const count = saw ? 13 : mill ? 6 : 8;
      for (let i = 0; i < count; i++) {
        const p = (r, u, d = 0) => radial((tau * i) / count, r, u, d);
        if (saw) {
          m.face(ore, [p(0.457, -0.128), p(0.457, 0.129), p(0.662, 0.103)]);
          continue;
        }
        m.beam(frame, p(0.042, 0), p(0.645, 0), 0.067, 0.081);
        if (mill) {
          m.face(i % 2 ? ivory : red, [p(0.212, 0), p(0.342, 0.125), p(0.622, 0.295), p(0.734, 0)]);
          m.beam(rim, p(0.727, 0), p(0.626, 0.302), 0.036);
        } else m.beam(i % 2 ? sea : rim, p(0.581, -0.04), p(0.681, 0.116), 0.096, 0.29);
      }
      if (saw) m.rod(steel, 0, 0, 0, 1.049, 0.099, 1.049, pi / 2);
      if (!mill) m.hoop(rim, 0, 0, saw ? 0.05 : 0.082, saw ? 0.323 : 0.516, 0.037, 0, 0, 0, 16);
      m.rod(frame, 0, 0, 0, 0.268, 0.317, 0.268, pi / 2);
      m.rock(rim, 0, 0, 0.163, 0.146, 0.128, 0.075);
      move = (q, t) => (q.rotation.z = t * (saw ? -2.408 : mill ? 1.49 : -1.082));
    } else if (type === 4) {
      arms(0.503, 1.394, true);
      pivot = [0, 0.357, 0];
      f.rod(steel, ...p(0, 1.405), 0.242, 0.361, 0.242, pi / 2);
      f.rod(rim, ...p(0, 1.403, 0.184), 0.12, 0.021, 0.12, pi / 2);
      link(frame, [0, 1.027], [0, 1.399], 0.074);
      m.box(steel, 0, 0.614, 0, 0.047, 0.335, 0.047);
      m.turn(
        frame,
        0,
        0,
        0,
        [
          [0, 0.207],
          [0.275, 0.291],
          [0.29, 0.286],
        ],
        1,
        8,
      );
      m.rod(rim, 0, 0.246, 0, 0.599, 0.064, 0.599);
      for (const s of sides) {
        m.rock(s > 0 ? coal : ore, s * 0.099, 0.305, 0, 0.247, 0.223, 0.212);
        m.beam(steel, [s * 0.264, 0.173, 0], [0, 0.508, 0], 0.045);
      }
      peak = pi / (2 * 2.275);
      move = (q, t) => (q.position.y = y + 0.501 + 0.209 * Math.sin(2.275 * t));
    } else if (type === 6) {
      shaft(0.81, 0, 0.132);
      rod(rim, 0.614, 0.265, 0.123);
      m.box(steel, 0, 0, 0, 1.472, 0.094, 0.096);
      m.tip(rim, 0.716, 0, 0, 0.368, 0.381, 0.323, 0, 0, -pi / 2);
      for (const s of sides) {
        m.beam(rim, [0.336, 0, 0], [0.098, s * 0.439, 0], 0.072);
        m.beam(frame, [0.098, s * 0.439, 0], [-0.419, 0, 0], 0.037);
        m.face(red, [
          [-0.475, 0, 0],
          [-0.668, 0, 0],
          [-0.873, s * 0.254, 0],
          [-0.634, s * 0.254, 0],
        ]);
      }
      m.rock(rim, 0, 0, 0, 0.252, 0.257, 0.248);
      move = (q, t) => (q.rotation.y = 0.843 * Math.sin(1.113 * t) + 0.29 * Math.sin(2.176 * t));
    } else if (type === 9) {
      // A baker turns the loaf on an oven peel.
      pivot = [-0.557, 0.607, 0];
      arms(0.565, 0.512, false);
      f.rod(rim, ...p(...pivot), 0.243, 0.352, 0.242, pi / 2);
      m.box(frame, 0.484, 0, 0, 1.461, 0.072, 0.097);
      m.box(steel, 0.905, 0.054, 0, 0.922, 0.049, 0.478);
      m.rock(rim, 0.921, 0.221, 0, 0.841, 0.35, 0.417);
      for (const dx of [-0.159, 0.026, 0.204])
        m.beam(ivory, [0.833 + dx, 0.154, 0.201], [0.965 + dx, 0.346, 0.123], 0.045);
      peak = pi / (2 * 2.218);
      move = (q, t) => (q.rotation.z = 0.104 + 0.339 * Math.max(0, Math.sin(2.218 * t)) ** 4);
    } else if (type === 10) {
      pivot = [0, 1.253, 0];
      shaft(1.286, -0.084, 0.153);
      m.box(rim, 0, 0, 0, 1.47, 0.081, 0.105);
      m.rock(red, 0, 0, 0.078, 0.235, 0.251, 0.122);
      const pans = sides.map((s) => {
        const tray = new Form();
        for (const sign of sides) tray.beam(frame, [0, 0, 0], [sign * 0.242, -0.569, 0], 0.026);
        tray.turn(
          s > 0 ? rim : sea,
          0,
          0,
          0,
          [
            [-0.733, 0.046],
            [-0.663, 0.192],
            [-0.567, 0.273],
          ],
          1,
          8,
        );
        const group = tray.bake();
        group.position.set(s * 0.619, 0, 0);
        m.group.add(group);
        return group;
      });
      move = (q, t) => {
        q.rotation.z = 0.218 * Math.sin(1.989 * t);
        for (const tray of pans) tray.rotation.z = -q.rotation.z + 0.047 * Math.sin(3.978 * t);
      };
    } else if (type === 12) {
      arms(0.772, 1.214, true);
      for (let i = -4; i <= 4; i++) {
        link(i % 2 ? red : ivory, [i * 0.139, 0.211, -0.081], [i * 0.139, 1.202, -0.081], 0.055);
        if (i % 2 === 0) link(sea, [i * 0.139, 0.211, 0.161], [i * 0.139, 0.431, 0.092], 0.051);
      }
      pivot = [0, 0.686, 0.139];
      m.rock(rim, 0, 0, 0, 0.756, 0.277, 0.233);
      m.box(sea, 0, 0, 0.094, 0.309, 0.112, 0.042);
      move = (q, t) => (q.position.x = 0.381 * Math.sin(3.522 * t));
    } else if (type === 13) {
      pivot = [0, 0.222, 0];
      m.rod(frame, 0, 0, 0, 1.141, 0.096, 1.142);
      m.turn(
        sea,
        0,
        0,
        0,
        [
          [0.044, 0.214],
          [0.149, 0.274],
          [0.418, 0.401],
          [0.619, 0.354],
          [0.845, 0.169],
          [0.988, 0.241],
        ],
        1,
        12,
      );
      m.rod(rim, 0, 0.999, 0, 0.532, 0.075, 0.532);
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8;
        m.rock(i % 2 ? ivory : red, Math.sin(a) * 0.383, 0.43, Math.cos(a) * 0.383, 0.123, 0.319, 0.127);
      }
      m.hoop(rim, -0.292, 0.683, 0, 0.185, 0.046, 0, 0, 0, 12);
      move = (q, t) => (q.rotation.y = 1.48 * t);
    } else {
      // A shallow-cambered hull and bent sails on the warehouse gimbal.
      pivot = [0, 0.588, 0];
      shaft(0.405, 0, 0.143);
      for (const s of sides) {
        link(sea, [0, 0.174], [s * 0.214, 0.266], 0.107);
        link(sea, [s * 0.214, 0.266], [s * 0.488, 0.158], 0.109);
      }
      const stations = [
        [-0.77, 0.117, 0.021, -0.618, -0.041],
        [-0.411, 0.064, 0.144, -0.423, -0.182],
        [-0.058, 0.041, 0.179, -0.023, -0.201],
        [0.331, 0.079, 0.157, 0.34, -0.182],
        [0.818, 0.211, 0.018, 0.632, -0.017],
      ];
      const rail = (j, s) => {
        const [x, h, w] = stations[j];
        return [x, h, s * w];
      };
      for (let j = 1; j < stations.length; j++) {
        const back = stations[j - 1],
          front = stations[j];
        m.face(steel, [rail(j - 1, -1), rail(j, -1), rail(j, 1), rail(j - 1, 1)]);
        for (const side of sides) {
          m.face(frame, [rail(j - 1, side), rail(j, side), [front[3], front[4], 0], [back[3], back[4], 0]]);
          m.beam(rim, rail(j - 1, side), rail(j, side), 0.059);
        }
      }
      for (const j of [0, stations.length - 1]) {
        const a = stations[j];
        m.face(frame, [rail(j, -1), rail(j, 1), [a[3], a[4], 0]]);
        m.beam(frame, rail(j, 1), [-0.083, 0.89, 0], 0.021);
      }
      for (const s of sides)
        for (const x of [-0.323, -0.065, 0.206])
          m.rock(ore, x, -0.025, s * (0.149 - Math.abs(x) * 0.119), 0.079, 0.079, 0.064);
      m.box(steel, -0.083, 0.502, 0, 0.062, 0.893, 0.068);
      m.face(ivory, [
        [-0.051, 0.201, 0],
        [0.622, 0.267, 0.039],
        [0.315, 0.562, 0.133],
        [-0.051, 0.839, 0],
      ]);
      m.face(red, [
        [-0.614, 0.195, 0],
        [-0.148, 0.216, 0],
        [-0.153, 0.432, -0.063],
        [-0.144, 0.753, 0],
      ]);
      m.face(rim, [
        [-0.086, 0.82, 0],
        [-0.53, 0.934, 0],
        [-0.086, 0.983, 0],
      ]);
      move = (q, t) => (q.rotation.z = 0.171 * Math.sin(2.119 * t) + 0.058 * Math.cos(3.976 * t));
    }
    const moving = m.bake();
    moving.name = "trade-sign";
    moving.position.set(...p(...pivot));
    moving.userData.animate = (t) => move(moving, t + type * 0.326);
    moving.userData.animate(0);
    // A hammer, ore skip or baker's peel rises well above its resting
    // silhouette. Let the editor frame the apex without advancing time.
    if (peak !== undefined)
      moving.userData.atPeak = (inspect) => {
        const position = moving.position.clone();
        const rotation = moving.quaternion.clone();
        try {
          move(moving, peak);
          moving.updateMatrixWorld(true);
          moving.traverse(inspect);
        } finally {
          moving.position.copy(position);
          moving.quaternion.copy(rotation);
          moving.updateMatrixWorld(true);
        }
      };
    f.group.add(moving);
    f.group.userData.clockwork = moving;
  }

  function mount(view, house, b) {
    const moving = house.userData.clockwork;
    if (!moving || moving.parent !== house || !FrostCivic.status(b)) return;
    const hub = new Art.T.Group();
    hub.position.copy(house.position);
    hub.rotation.copy(house.rotation);
    hub.userData.site = b.site;
    hub.userData.animate = moving.userData.animate;
    hub.add(moving);
    view.machines.add(hub);
  }
  function advance(hub, t) {
    if (hub.userData.stopped) return;
    if (hub.userData.animate) hub.userData.animate(t);
    else hub.children[0].rotation.z = 0.633 + t * hub.userData.speed;
  }
  return { names, make, mount, advance };
})();
