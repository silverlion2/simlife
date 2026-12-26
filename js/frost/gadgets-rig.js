"use strict";
// The waist fitting, the moving instrument and the inspection bench use
// the same castings. +Z is the engraved front, dimensions are in metres.
FrostFX.gadgets = (() => {
  const { T, Form, alloy, chased, lit, lacquer, hide, release, pi, tau } = Art;
  const { mount, leaf } = Art.craft;
  const { sin, cos, max, min, abs, hypot, exp } = Math;
  const { Strokes } = FrostFX;
  const clamp = (k) => max(0, min(1, k));
  const smooth = (k) => {
    const t = clamp(k);
    return t * t * (3 - 2 * t);
  };
  const sides = [-1, 1];
  const tints = [0x65ff9f, 0xff9948, 0x69daff];
  function palette(p) {
    const color = tints[p.id];
    return {
      color,
      light: lit(color),
      fire: lit([0xd2ff8f, 0xffe799, 0xb9ffff][p.id]),
      enamel: lacquer([0x157c60, 0xaa3521, 0x2759a2][p.id]),
      body: chased([0x304b3b, 0x56292c, 0x33416c][p.id]),
      edge: alloy([0xaedbbb, 0xef9956, 0x98cfff][p.id]),
      rim: alloy(p.level >= 3 ? 0xffde87 : p.level >= 2 ? 0xe0efff : 0xe0a858),
      brass: chased(p.level >= 3 ? 0xd78434 : 0x9e5629),
      black: alloy(0x222535),
      steel: alloy(0x657799),
      bevel: alloy(0xe7f5ff),
      leather: hide(p.id === 1 ? 0x743426 : 0x47261c),
    };
  }
  function pin(f, paint, x, y, z, r, height) {
    f.rod(paint, x, y, z, r * 2, height, r * 2, 0.5 * pi);
  }
  function screw(f, m, x, y, z, r, fine) {
    pin(f, m.rim, x, y, z, r, 0.7 * r);
    if (fine) {
      pin(f, m.brass, x, y, z + r * 0.41, r * 0.67, r * 0.2);
      f.box(m.black, x, y, z + r * 0.54, r, r * 0.24, 0.002, 0, 0, x * 5 - y * 3);
    }
  }
  function cog(f, m, x, y, z, r, count, fine) {
    const thickness = r * 0.26;
    pin(f, m.brass, x, y, z, r * 0.9, thickness);
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count;
      f.box(
        m.brass,
        x + r * 0.92 * sin(a),
        y + r * 0.92 * cos(a),
        z,
        (2.48 * r) / count,
        r * 0.245,
        thickness * 0.83,
        0,
        0,
        -a,
      );
    }
    if (fine) {
      f.hoop(m.rim, x, y, z + thickness * 0.5, r * 0.722, r * 0.042, 0, 0, 0, count * 2);
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5;
        pin(
          f,
          m.black,
          x + r * 0.497 * sin(a),
          y + r * 0.497 * cos(a),
          z + thickness * 0.51,
          r * 0.14,
          0.002,
        );
      }
    }
    screw(f, m, x, y, z + thickness * 0.59, r * 0.23, fine);
  }
  // The cutting edge and spine are facets, not a flat silhouette. The
  // running bevel picks up a different highlight on each half of a turn.
  function blade(f, m, path, leading, fine, inlay = m.enamel) {
    const stations = path.map(([x, y, z, w], i) => {
      const a = path[max(0, i - 1)],
        b = path[min(path.length - 1, i + 1)];
      const d = hypot(b[0] - a[0], b[1] - a[1]);
      const dx = ((b[1] - a[1]) * w) / d,
        dy = (-(b[0] - a[0]) * w) / d;
      const point = (t, h) => [x + dx * t, y + dy * t, z + h * w];
      return [
        point(-1, 0),
        point(-0.63, 0.27),
        point(0, 0.42),
        point(0.63, 0.27),
        point(1, 0),
        point(0, -0.32),
      ];
    });
    const colors = [
      m.bevel,
      leading > 0 ? m.body : m.edge,
      leading > 0 ? m.edge : m.body,
      m.bevel,
      m.steel,
      m.body,
    ];
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1],
        b = stations[i];
      for (let j = 0; j < 6; j++) {
        const k = (j + 1) % 6;
        f.face(colors[j], [a[j], a[k], b[k], b[j]]);
      }
    }
    if (fine)
      f.sweep(
        inlay,
        path.map(([x, y, z, r]) => [x, y, z + r * 0.42, min(0.013, r * 0.112)]),
        5,
      );
  }
  function spring(f, m, x, y, z, d, loops = 5) {
    const wire = [];
    for (let i = 0; i <= loops * 8; i++) {
      const a = (pi * i) / 4;
      wire.push([x + (d * 0.177 * i) / (loops * 8), y + 0.035 * cos(a), z + 0.035 * sin(a), 0.009]);
    }
    f.sweep(m.rim, wire, 5);
  }
  // The lugs match the rank on the drawing. Stamped into the reverse
  // cap, they remain visible when inspecting a mechanism from behind.
  function cap(f, m, p, radius, z, fine) {
    pin(f, m.black, 0, 0, z, radius, 0.064);
    pin(f, m.body, 0, 0, z - 0.032, radius * 0.91, 0.027);
    f.hoop(m.brass, 0, 0, z - 0.042, radius * 0.88, 0.017, 0, 0, 0, fine ? 28 : 12);
    if (fine) {
      f.hoop(m.rim, 0, 0, z - 0.049, radius * 0.69, 0.005, 0, 0, 0, 22);
      for (let i = 0; i < 8; i++)
        screw(
          f,
          m,
          radius * 0.79 * sin((i * pi) / 4),
          radius * 0.79 * cos((i * pi) / 4),
          z - 0.046,
          0.013,
          false,
        );
    }
    for (let i = 0; i < p.level; i++) {
      const x = (i - (p.level - 1) / 2) * 0.046;
      f.box(m.rim, x, 0, z - 0.051, 0.021, radius * (i === 1 ? 0.86 : 0.62), 0.017, 0, 0, -0.25);
    }
  }
  function snare(root, p, m, fine) {
    const body = new Form(),
      disk = new Form(),
      springs = [],
      gears = [];
    const pivot = p.style ? 0.132 : 0.18;
    cap(body, m, p, 0.311, -0.059, fine);
    pin(body, m.body, 0, 0, 0.021, 0.352, 0.104);
    body.hoop(m.brass, 0, 0, 0.079, 0.31, 0.028, 0, 0, 0, fine ? 32 : 16);
    body.hoop(m.rim, 0, 0, 0.098, 0.28, 0.011, 0, 0, 0, fine ? 32 : 16);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      body.box(m.enamel, 0.327 * sin(a), 0.327 * cos(a), 0.079, 0.069, 0.086, 0.061, 0, 0, -a);
      screw(body, m, 0.337 * sin(a), 0.337 * cos(a), 0.112, 0.023, fine);
    }
    pin(disk, m.black, 0, 0, 0, 0.259, 0.07);
    pin(disk, m.enamel, 0, 0, 0.038, 0.218, 0.031);
    disk.hoop(m.edge, 0, 0, 0.055, 0.202, 0.012, 0, 0, 0, fine ? 32 : 16);
    disk.hoop(m.light, 0, 0, 0.036, 0.239, 0.008, 0, 0, 0, fine ? 28 : 12);
    // A pair of fir boughs on a sprung pressure plate.
    for (const d of sides) {
      for (let i = 0; i < 3; i++) {
        const y = 0.099 - i * 0.076;
        leaf(disk, m.brass, m.rim, [d * 0.008, y, 0.057], [d * (0.099 + i * 0.021), y - 0.074, 0.064], 0.029);
      }
    }
    leaf(disk, m.light, m.fire, [0, -0.167, 0.058], [0, 0.173, 0.077], 0.044);
    const plate = mount(root, disk, 0, 0, 0.109);
    for (const d of sides) {
      const jaw = new Form(),
        drive = new Form();
      const path = [];
      const size = p.style ? 0.85 : 1;
      for (let i = 0; i <= 10; i++) {
        const a = -1.049 + i * 0.217;
        path.push([
          d * (size * 0.431 * cos(a) - pivot),
          0.282 + 0.442 * sin(a),
          0.016,
          0.071 * (0.66 + sin((pi * i) / 10) * 0.48),
        ]);
      }
      blade(jaw, m, path, d, fine, m.rim);
      const count = p.style ? 3 : 5;
      for (let i = 0; i < count; i++) {
        const a = (i / (count - 1) - 0.5) * 1.62,
          x = d * (size * 0.427 * cos(a) - pivot),
          y = 0.282 + 0.444 * sin(a);
        const tooth = p.style ? 0.194 : 0.134;
        leaf(
          jaw,
          m.steel,
          m.bevel,
          [x, y, 0.036],
          [x - d * tooth * cos(a), y - tooth * sin(a) + 0.051, 0.192],
          p.style ? 0.055 : 0.039,
        );
        if (fine) screw(jaw, m, x, y, 0.058, 0.014, false);
      }
      const last = path.at(-1);
      leaf(jaw, m.brass, m.rim, last.slice(0, 3), [last[0] - d * 0.139, last[1] + 0.055, 0.083], 0.059);
      const arm = mount(root, jaw, d * pivot, -0.282, 0.168);
      springs.push({ d, arm });
      cog(drive, m, 0, 0, 0, 0.092, 10, fine);
      gears.push({ d, gear: mount(root, drive, d * pivot, -0.282, 0.221) });
      body.box(m.body, d * pivot, -0.288, 0.088, 0.182, 0.174, 0.18);
      if (fine) spring(body, m, 0.018 * d, -0.34, 0.112, d);
    }
    mount(root, body);
    return (open, drive, pulse) => {
      plate.position.z = 0.096 + open * 0.046 - pulse * 0.035;
      plate.rotation.z = 0.32 * (1 - open);
      for (const { arm, d } of springs) {
        arm.rotation.z = -d * (0.25 * open - 0.07 * pulse);
        arm.rotation.y = d * (0.23 - 0.23 * open - 0.33 * pulse);
      }
      for (const { gear, d } of gears) gear.rotation.z = d * (0.23 * drive + open * 1.66 - pulse * 0.35);
    };
  }
  // Each copper shutter hinges up from a separate lug; the hot core
  // remains fixed while the draft regulator rotates around it.
  function aegis(root, p, m, fine) {
    const f = new Form(),
      vent = new Form(),
      core = new Form(),
      shields = [];
    const count = p.style ? 6 : 4;
    cap(f, m, p, 0.339, -0.133, fine);
    pin(f, m.body, 0, 0, -0.053, 0.38, 0.117);
    pin(f, m.brass, 0, 0, 0.026, 0.305, 0.092);
    pin(f, m.black, 0, 0, 0.083, 0.24, 0.067);
    f.hoop(m.rim, 0, 0, -0.043, 0.381, 0.014, 0, 0, 0, fine ? 36 : 18);
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) * tau) / count,
        bracket = new Form(),
        louver = new Form();
      const half = p.style ? 0.121 : 0.152;
      const socket = new T.Group();
      socket.rotation.z = -a;
      root.add(socket);
      bracket.box(m.body, 0, 0.316, 0.043, half * 1.52, 0.142, 0.163);
      bracket.rod(m.black, 0, 0.304, 0.091, 0.078, half * 1.94, 0.074, 0, 0, pi * 0.5);
      bracket.box(m.brass, 0, 0.39, -0.036, half * 1.19, 0.098, 0.114);
      if (fine) {
        spring(bracket, m, -0.087, 0.303, 0.093, 1, 7);
        for (const d of sides) screw(bracket, m, d * 0.045, 0.397, 0.021, 0.015, false);
      }
      mount(socket, bracket);
      const h = p.style ? 0.22 : 0.276;
      const flare = [
        [0, -0.043, 0, half * 0.43],
        [0, 0.043, 0.025, half * 0.72],
        [0, h * 0.7, 0.034, half],
        [0, h, 0.08, half * 0.63],
      ];
      blade(louver, m, flare, 1, fine, m.brass);
      leaf(louver, m.enamel, m.brass, [0, 0, 0.056], [0, h + 0.039, 0.12], half * 0.51);
      leaf(louver, m.fire, m.light, [0, 0.073, 0.113], [0, h - 0.01, 0.134], half * 0.167);
      for (const d of sides) {
        louver.sweep(
          m.rim,
          [
            [d * half * 0.37, 0, 0.052, 0.009],
            [d * half * 0.73, h * 0.7, 0.065, 0.011],
            [d * half * 0.48, h, 0.094, 0.007],
          ],
          5,
        );
        screw(louver, m, d * half * 0.51, h * 0.7, 0.07, 0.017, fine);
      }
      shields.push(mount(socket, louver, 0, 0.293, 0.084));
      const a1 = (i * tau) / count;
      const small = new Form();
      small.box(m.black, 0, 0.304, 0.019, 0.104, 0.206, 0.132);
      for (let j = 0; j < 3; j++)
        small.box(j === 1 ? m.light : m.rim, 0, 0.262 + j * 0.052, 0.074, 0.116, 0.024, 0.064);
      small.box(m.brass, 0, 0.412, -0.012, 0.118, 0.031, 0.137);
      mount(root, small).rotation.z = -a1;
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      vent.box(m.brass, 0.216 * sin(a), 0.216 * cos(a), 0.116, 0.048, 0.088, 0.078, 0, 0, 0.29 - a);
      if (fine) screw(vent, m, 0.218 * sin(a), 0.218 * cos(a), 0.159, 0.011, false);
    }
    vent.hoop(m.rim, 0, 0, 0.146, 0.196, 0.013, 0, 0, 0, 24);
    vent.hoop(m.enamel, 0, 0, 0.111, 0.248, 0.011, 0, 0, 0, 24);
    const ring = mount(root, vent);
    core.rock(m.light, 0, 0, 0.172, 0.324, 0.361, 0.393);
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3,
        x = sin(a),
        y = cos(a);
      core.sweep(
        m.rim,
        [
          [x * 0.18, y * 0.18, 0.129, 0.02],
          [x * 0.168, y * 0.168, 0.272, 0.012],
          [x * 0.084, y * 0.084, 0.351, 0.015],
        ],
        fine ? 7 : 4,
      );
    }
    pin(core, m.brass, 0, 0, 0.35, 0.091, 0.041);
    core.hoop(m.rim, 0, 0, 0.371, 0.082, 0.012, 0, 0, 0, 12);
    core.rock(m.fire, 0, 0, 0.371, 0.142, 0.152, 0.102);
    const heart = mount(root, core);
    mount(root, f);
    return (open, drive, pulse) => {
      ring.rotation.z = drive * 0.98;
      heart.position.z = -0.069 * (1 - open) + pulse * 0.035;
      heart.rotation.z = drive * -0.44;
      for (let i = 0; i < shields.length; i++) {
        shields[i].rotation.x = 0.625 - 0.84 * open + 0.51 * pulse;
        shields[i].rotation.y = 0.079 * (i % 2 ? -1 : 1) * open;
      }
    };
  }
  function shuttle(root, p, m, fine) {
    const shell = new Form(),
      spinner = new Form(),
      hub = new Form(),
      wheel = new Form();
    const count = p.style ? 3 : 2;
    cap(shell, m, p, 0.187, -0.077, fine);
    shell.hoop(m.rim, 0, 0, -0.047, 0.216, 0.016, 0, 0, 0, 24);
    shell.hoop(m.enamel, 0, 0, 0.024, 0.213, 0.032, 0, 0, 0, 24);
    shell.hoop(m.light, 0, 0, 0.052, 0.21, 0.009, 0, 0, 0, 24);
    cog(wheel, m, 0, 0, 0, 0.186, fine ? 19 : 12, fine);
    const flywheel = mount(root, wheel, 0, 0, 0.071);
    const arms = [];
    for (let j = 0; j < count; j++) {
      const wing = new Form();
      // Opposed arcuate blades taper into swept tips. Folded blades
      // overlap the rim, then spread on their own radial pins at speed.
      const path = [],
        length = p.style ? 1.88 : 2.79;
      for (let i = 0; i <= 15; i++) {
        const t = i / 15,
          a = -0.89 + length * t;
        const r = 0.2 + 0.333 * (1 - (1 - t) ** 2) + 0.049 * t - (p.style ? 0.046 : 0);
        path.push([
          sin(a) * r,
          cos(a) * r - 0.245,
          0.014 + 0.021 * sin(t * pi),
          0.056 * (1 - t) + 0.069 * sin(pi * t) + 0.003,
        ]);
      }
      blade(wing, m, path, 1, fine, m.light);
      for (let i = 2; i < 11; i += 3) {
        const [x, y, z, r] = path[i];
        if (fine) screw(wing, m, x, y, z + r * 0.49, 0.014, false);
      }
      const a1 = path[2],
        a2 = path[7];
      leaf(wing, m.brass, m.rim, [a1[0], a1[1], 0.077], [a2[0], a2[1], 0.079], 0.029);
      const grip = new T.Group();
      grip.rotation.z = (j * tau) / count - 0.827;
      spinner.group.add(grip);
      const pinion = mount(grip, wing, 0, 0.245, 0);
      arms.push(pinion);
      const joint = new Form();
      leaf(joint, m.steel, m.edge, [0, 0.063, -0.022], [0, 0.345, 0.031], 0.099);
      pin(joint, m.brass, 0, 0.245, 0, 0.061, 0.132);
      screw(joint, m, 0, 0.245, 0.08, 0.047, fine);
      mount(grip, joint);
    }
    const rotor = mount(root, spinner);
    pin(hub, m.black, 0, 0, 0.11, 0.119, 0.064);
    hub.hoop(m.rim, 0, 0, 0.149, 0.109, 0.012, 0, 0, 0, 16);
    for (let j = 0; j < 4; j++) {
      const a = (pi * j) / 2;
      leaf(hub, m.bevel, m.edge, [0, 0, 0.158], [0.171 * sin(a), 0.171 * cos(a), 0.145], 0.042);
    }
    hub.rock(m.light, 0, 0, 0.176, 0.131, 0.175, 0.136);
    hub.rock(m.fire, -0.009, 0.017, 0.23, 0.049, 0.072, 0.035);
    const heart = mount(root, hub);
    mount(root, shell);
    return (open, drive, pulse) => {
      flywheel.rotation.z = -0.43 * drive;
      rotor.rotation.z = drive;
      for (const joint of arms) joint.rotation.z = (1 - open) * 1.04;
      heart.position.z = pulse * 0.033;
    };
  }
  function instrument(p, fine) {
    const root = new T.Group(),
      m = palette(p);
    const pose = [snare, aegis, shuttle][p.id](root, p, m, fine);
    pose(0.24, 0, 0);
    return { root, pose, m };
  }
  function study(p) {
    const { root, pose } = instrument(p, true);
    const update = Art.articulate(root, true);
    root.userData.pose = ({ progress = 0 } = {}) => {
      const k = clamp(progress);
      const open = smooth((k - 0.054) / 0.28) * (1 - smooth((k - 0.69) / 0.23));
      const strike = Math.sin(pi * smooth((k - 0.44) / 0.232));
      const turns = smooth((k - 0.08) / 0.85) * (p.id === 2 ? tau * 2 : tau);
      pose(0.437 + 0.563 * open - Number(p.id === 0) * strike * 0.93, turns + 0.14 * sin(tau * k), strike);
      update();
    };
    root.userData.pose();
    return root;
  }
  // Two clips sit below the left edge of the quiver, away from the
  // heraldic clasp and the front talisman. Pin after the final cloth
  // solve, so the case never drifts a frame behind a sprint or turn.
  function bind(cape, p, studio) {
    const { root, pose, m } = instrument(p, studio);
    const clips = new Form(),
      spindle = new Form(),
      latch = new Form();
    const grade = studio ? 24 : 12;
    const wire = m.rim;
    pin(clips, m.leather, 0, 0, -0.08, 0.365, 0.082);
    clips.hoop(m.brass, 0, 0, -0.05, 0.359, 0.021, 0, 0, 0, grade);
    for (const d of sides) {
      clips.sweep(
        m.leather,
        [
          [d * 0.208, 0.062, -0.134, 0.05],
          [d * 0.26, 0.273, -0.136, 0.052],
          [d * 0.217, 0.393, -0.109, 0.053],
          [d * 0.185, 0.457, -0.198, 0.053],
        ],
        6,
      );
      clips.box(m.brass, d * 0.235, 0.335, -0.096, 0.15, 0.096, 0.108, 0, 0, d * 0.28);
      screw(clips, m, d * 0.232, 0.332, -0.04, 0.032, false);
      clips.sweep(
        wire,
        [
          [d * 0.274, -0.159, -0.087, 0.027],
          [d * 0.339, -0.276, -0.01, 0.027],
          [d * 0.233, -0.376, 0.006, 0.027],
          [d * 0.149, -0.32, 0.089, 0.026],
        ],
        6,
      );
    }
    cog(spindle, m, 0, 0, 0, 0.233, 11, studio);
    latch.hoop(m.black, 0, 0, 0, 0.302, 0.029, 0, 0, 0, grade);
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5;
      latch.box(m.light, 0.292 * sin(a), 0.292 * cos(a), 0.011, 0.078, 0.032, 0.058, 0, 0, -a);
    }
    const bracket = mount(cape, clips),
      winding = mount(bracket, spindle),
      dial = mount(bracket, latch);
    bracket.add(root);
    root.position.z = 0.119;
    const stock = 0.357;
    // The cloth is not load-bearing. A split leather sling goes from
    // the belt to the two lugs. At full stride the cape can flip above
    // the belt entirely while the case stays attached to the waist.
    const links = sides.map((d) => {
      const leather = new Form();
      leather.box(m.leather, 0, 0.5, 0, 0.052, 1, 0.019);
      for (const side of sides) leather.box(m.brass, side * 0.027, 0.5, 0, 0.005, 1, 0.02);
      return {
        band: mount(cape, leather),
        pin: new T.Vector3(-0.223 + 0.042 * d, 1.348 + 0.046 * d, -0.119),
        lug: new T.Vector3(0.185 * d, 0.448, -0.19).multiplyScalar(stock),
      };
    });
    const pos = cape.geometry.attributes.position;
    const stride = cape.geometry.parameters.widthSegments + 1,
      center = 4 * stride + 4;
    const worldUp = new T.Vector3(0, 1, 0),
      rear = new T.Vector3(-0.59, 0.103, -0.805);
    const frame = new T.Matrix4(),
      right = worldUp.clone(),
      up = worldUp.clone(),
      normal = worldUp.clone();
    const tmp = worldUp.clone(),
      pivot = new T.Group();
    const prior = cape.userData.pinMark;
    let sway = 0,
      pitch = 0,
      walk = 0;
    cape.userData.pinMark = () => {
      prior?.();
      right.fromBufferAttribute(pos, center - 1).sub(tmp.fromBufferAttribute(pos, center + 1));
      up.fromBufferAttribute(pos, center - stride)
        .sub(tmp.fromBufferAttribute(pos, center + stride))
        .normalize()
        .lerp(worldUp, 0.79)
        .normalize();
      normal.crossVectors(right, up).normalize().lerp(rear, 0.82).normalize();
      right.crossVectors(up, normal).normalize();
      up.crossVectors(normal, right).normalize();
      const q = bracket.position;
      q.fromBufferAttribute(pos, center).addScaledVector(normal, 0.094);
      q.x = min(-0.318, max(-0.388, q.x));
      q.y = 1.338 + max(-0.072, min(0.072, (q.y - 1.338) * 0.291));
      q.z = min(-0.426, q.z);
      // Backing clearance from the actual fold, rather than a flat
      // rest-pose estimate. Ignore loose tails flying below the waist.
      for (let j = 3; j <= 7; j++)
        for (let i = 0; i <= 9; i++) {
          const k = j * stride + i;
          if (abs(pos.getY(k) - q.y) > 0.196 || abs(pos.getX(k) - q.x) > 0.197) continue;
          const error = tmp.fromBufferAttribute(pos, k).sub(q).dot(normal) + 0.055;
          if (error > 0) q.addScaledVector(normal, error);
        }
      pivot.rotation.set(pitch, 0, sway + 0.129 + walk);
      bracket.quaternion.setFromRotationMatrix(frame.makeBasis(right, up, normal)).multiply(pivot.quaternion);
      bracket.scale.setScalar(stock);
      if (q.z < -0.569) {
        q.x = max(-0.472, q.x - (abs(q.z) - 0.569) * 0.61);
        q.z = -0.569;
      }
      for (const { band, pin, lug } of links) {
        band.position.copy(pin);
        tmp.copy(lug).applyQuaternion(bracket.quaternion).add(q).sub(pin);
        band.scale.y = tmp.length();
        band.quaternion.setFromUnitVectors(worldUp, tmp.normalize());
      }
    };
    let t0 = 0,
      lastYaw = 0,
      velocity = 0;
    function animate(unit, t, step, g) {
      const u = g?.gadget;
      const age = u?.uses ? g.time - u.fired : 99;
      const last = u?.uses && u.caught >= 0 ? g.time - u.caught : 99;
      const aiming = u?.aim?.guide ? smooth((g.time - u.aim.time - 0.14) / 0.166) : 0;
      const recoil = age >= 0 && age < 0.54 ? sin(age * 23) * exp(-age * 7) : 0;
      const catchup = last >= 0 && last < 0.34 ? sin(last * 27) * exp(-last * 9) : 0;
      const dt = max(0, min(0.054, t - t0)),
        yaw = unit.angle || 0;
      if (t0 && dt && !studio) {
        const delta = Math.atan2(sin(yaw - lastYaw), cos(yaw - lastYaw));
        velocity = (velocity - delta * 0.67 - sway * 72 * dt) * exp(-7.72 * dt);
        sway = max(-0.218, min(0.218, sway + velocity * dt));
      }
      lastYaw = yaw;
      t0 = t;
      walk = -0.111 * step;
      pitch = -0.092 - 0.088 * abs(step) - recoil * 0.72 + catchup * 0.61;
      // When fired only the cradle and winding drum stay behind.
      const deployed = !!u?.action && !(u.action.retired >= 0);
      const returning = p.id === 2 && last >= 0 && last < age;
      const open = deployed
        ? 1 - smooth(age / 0.12)
        : returning
          ? smooth(last / 0.135)
          : smooth((age - (u?.p.reload || 0) + 1.26) / 1.19);
      const fraction = u ? clamp(age / p.reload) : 1;
      dial.rotation.z = fraction * tau;
      winding.rotation.z = -fraction * tau * 2.3;
      root.position.z = 0.119 + recoil * 0.094 + aiming * 0.036;
      root.scale.setScalar(0.012 + open * 0.988);
      pose(0.12 + 0.27 * aiming, 0.13 * sin(1.81 * t) + 0.55 * recoil + aiming * 1.2, max(0, recoil));
    }
    cape.userData.pinMark();
    return { bracket, socket: root, links, animate };
  }
  // A reusable ribbon buffer. Vertices are moved along real, simulated
  // paths. No per-frame geometry creation or invisible line hitboxes.
  function ribbon(capacity, steps, color) {
    const strokes = new Strokes();
    const profile = [
      [-1, color, 0],
      [-0.32, color, 0.51],
      [-0.086, color, 0.88],
      [0, 0xffffec, 1],
      [0.086, color, 0.88],
      [0.32, color, 0.51],
      [1, color, 0],
    ];
    for (let j = 0; j < capacity; j++) strokes.band(steps, profile, () => [0, 0, 0]);
    const mesh = strokes.mesh(),
      geo = mesh.geometry;
    mesh.frustumCulled = false;
    const position = geo.attributes.position.setUsage(T.DynamicDrawUsage);
    function point(j, i, x, y, z, dx, dy, dz) {
      const offset = ((steps + 1) * j + i) * profile.length;
      for (let k = 0; k < profile.length; k++) {
        const width = profile[k][0];
        position.setXYZ(offset + k, x + width * dx, y + width * dy, z + width * dz);
      }
    }
    function flush(used, opacity = 1) {
      geo.setDrawRange(0, used * steps * (profile.length - 1) * 6);
      position.needsUpdate = true;
      mesh.visible = used > 0;
      mesh.material.opacity = opacity;
    }
    return { mesh, point, flush };
  }
  function rim(r, color, segments = 0, wide = 1) {
    const s = new Strokes();
    const line = [
      [-0.077 * wide, color, 0],
      [-0.017 * wide, color, 0.67],
      [0, 0xffffe6, 0.85],
      [0.021 * wide, color, 0.71],
      [0.057 * wide, color, 0],
    ];
    if (segments) {
      for (let i = 0; i < segments; i++) {
        const a = (tau * i) / segments;
        s.ring(r, line, a + 0.39 / segments, (tau - 1.1) / segments);
        const h = r - 0.166 * wide;
        s.triangle(
          [sin(a) * h, 0, cos(a) * h],
          [sin(a + 0.042 / r) * r, 0, cos(a + 0.042 / r) * r],
          [sin(a - 0.042 / r) * r, 0, cos(a - 0.042 / r) * r],
          color,
          0.74,
        );
      }
    } else s.ring(r, line);
    const mesh = s.mesh();
    mesh.position.y = 0.061;
    return mesh;
  }
  function trapField(field, p, m) {
    const trigger = rim(p.trigger, m.color, 7, 0.87),
      reach = rim(p.radius, m.color, 12, 0.78);
    const cords = ribbon(10, 10, m.color);
    field.add(trigger, reach, cords.mesh);
    return (a, elapsed, mount, model, pose, shadow, launch) => {
      const k = clamp(a.age / a.landing),
        rise = sin(k * pi) * 0.742;
      const y = 0.132 + (launch.y - 0.132) * (1 - k) + rise;
      mount.position.set((launch.x - a.x) * (1 - k), y, (launch.z - a.z) * (1 - k));
      mount.rotation.set(-pi * 0.5 + tau * (1 - k), a.angle, 0, "YXZ");
      const d = elapsed - a.landing;
      const tremor = d < 0 ? 0 : sin(d * 47) * exp(-19 * d);
      const open = smooth(d / (a.armed - a.landing));
      const snap = a.sprung >= 0 ? a.age - a.sprung : -1;
      const closing = snap < 0 ? 0 : smooth(snap / 0.09);
      const clutch = snap >= 0 ? sin(snap * 34) * exp(-11 * snap) : 0;
      const fade =
        snap < 0 ? smooth((a.armed + p.life - a.age) / 0.26) : smooth((p.lock + 0.213 - snap) / 0.28);
      const size = (0.371 + smooth(k) * 0.397) * fade;
      model.scale.setScalar(max(0.001, size));
      mount.position.y += tremor * 0.067;
      pose(open - closing + 0.093 * clutch, a.age * 1.2, clutch);
      shadow.position.set(mount.position.x, 0.023, mount.position.z);
      shadow.scale.setScalar(0.272 + 0.568 * k);
      const t = clamp(d / 0.24);
      trigger.visible = reach.visible = d >= 0;
      trigger.scale.setScalar(0.16 + 0.84 * t);
      reach.scale.setScalar(0.44 + 0.56 * t);
      trigger.material.opacity = (0.55 + 0.16 * cos(elapsed * 6)) * (1 - closing) * t * fade;
      trigger.rotation.y = 0.191 * elapsed;
      const mature = p.mastered && elapsed - a.armed >= 1.2;
      reach.material.opacity = t * (snap < 0 ? (mature ? 0.771 : 0.318) : 0.8 * exp(-7 * snap)) * fade;
      if (snap < 0) {
        cords.flush(0);
        return;
      }
      let j = 0;
      for (const q of a.snares) {
        if (j >= 10) break;
        const held = q.tied && q.e.hp > 0;
        if (!held && snap > 0.3) continue;
        const dx = (held ? q.e.x : q.x) - a.x,
          dz = (held ? q.e.z : q.z) - a.z;
        const w = 0.081 / max(0.1, hypot(dx, dz)),
          arc = 0.097 + 0.3 * exp(-6 * snap);
        const length = smooth(snap / 0.104) * (held ? 1 : smooth((0.3 - snap) / 0.147));
        for (let i = 0; i <= 10; i++) {
          const v = i / 10,
            t = v * length;
          const curve = sin(v * pi) * (0.14 + 0.066 * cos(a.age * 21 + v * 5));
          const h = 0.212 + sin(v * pi) * arc - 0.087 * t;
          cords.point(j, i, t * dx + curve * dz * w, h, t * dz - curve * dx * w, dz * w, 0.042, -dx * w);
        }
        j++;
      }
      cords.flush(j, fade);
    };
  }
  function shelter(field, p, m) {
    const outer = rim(p.radius, m.color, 14),
      inner = p.mastered ? rim(p.radius * 0.5, m.color, 9, 0.65) : null;
    const fuel = rim(0.698, m.color, 0, 1.36);
    const facets = new Strokes(),
      surface = new Strokes();
    // A double rim makes the active half-radius legible without
    // painting over the enemy's telegraph or the party beneath.
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14;
      facets.band(
        9,
        [
          [0, m.color, 0],
          [0.19, m.color, 0.492],
          [0.49, m.color, 0.192],
          [0.91, m.color, 0.032],
          [1, m.color, 0],
        ],
        (u, h) => {
          const t = a + u * 0.404;
          const r = p.radius - 0.114 + 0.114 * h;
          return [r * sin(t), 0.053 + h * (0.63 + 0.45 * sin(u * pi)), r * cos(t)];
        },
      );
      // Repeat the folded brass shield in shallow relief on each facet.
      // Raised edges distinguish it from a hostile circular warning even
      // against copper floors. The centres stay open for telegraphs.
      const projection = (u, y, inset = 0) => {
        const t = a + 0.202 + u,
          r = p.radius - inset;
        return [sin(t) * r, y, cos(t) * r];
      };
      for (const side of sides) {
        const shoulder = 0.103 * side;
        facets.ribbon(
          [
            [...projection(0, 0.447), 0.065],
            [...projection(shoulder, 0.354), 0.07],
            [...projection(shoulder * 0.83, 0.181), 0.055],
            [...projection(0, 0.073), 0.054],
          ],
          0xffbc59,
          0.815,
        );
        facets.triangle(
          projection(0, 0.347, 0.023),
          projection(side * 0.043, 0.241, 0.019),
          projection(0, 0.162, 0.016),
          side === 1 ? 0xffcc74 : 0xff8f35,
          0.628,
        );
      }
    }
    const edge = facets.mesh();
    for (let i = 0; i < 5; i++) {
      const a = -1.023 + 0.414 * i;
      surface.band(
        8,
        [
          [0, m.color, 0],
          [0.07, m.color, 0.86],
          [0.175, m.color, 0.33],
          [0.48, m.color, 0.166],
          [0.92, m.color, 0.49],
          [1, 0xfff9be, 0.93],
          [1.015, m.color, 0],
        ],
        (u, h) => {
          const t = a + u * 0.394,
            r = 0.74 + 0.158 * sin(pi * h);
          return [sin(t) * r, 0.25 + 1.42 * h + (sin(u * pi) - 0.5) * 0.166, cos(t) * r];
        },
      );
    }
    const flare = surface.mesh();
    field.add(outer, edge, fuel, flare);
    if (inner) field.add(inner);
    return (a, elapsed, mount, model, pose, shadow, launch, g) => {
      const charge = a.left / a.capacity,
        rise = smooth(a.age / 0.283);
      const end =
        smooth((p.life - a.age) / 0.41) * (charge > 0 ? 1 : smooth((a.strike + 0.24 - a.age) / 0.24));
      const wear = a.strike < 0 ? 99 : a.age - a.strike;
      const hit = wear < 0.46 ? exp(-7.81 * wear) : 0;
      const cover = FrostGadgets.cover(g);
      const base = cover ? 0.72 : 0.35;
      mount.position.set(
        (launch.x - a.x) * (1 - rise),
        0.144 + (launch.y - 0.144) * (1 - rise),
        (launch.z - a.z) * (1 - rise),
      );
      mount.rotation.set(-0.5 * pi + (1 - rise) * pi * 0.66, a.angle, 0, "YXZ");
      model.scale.setScalar(max(0.001, (0.32 + rise * 0.449) * end));
      pose(rise * (0.88 + 0.095 * sin(elapsed * 3.739)), elapsed * 1.284, hit);
      shadow.position.set(0, 0.022, 0);
      shadow.scale.setScalar(0.931 * end);
      outer.material.opacity = (base + 0.137 * sin(3.85 * elapsed)) * end;
      edge.material.opacity = (base + hit * 0.5) * end;
      outer.scale.setScalar(rise);
      edge.scale.setScalar(rise);
      if (inner) {
        inner.scale.setScalar(rise);
        inner.material.opacity = (cover > p.reduction ? 0.931 : 0.437) * end;
      }
      fuel.geometry.setDrawRange(0, Math.round(charge * 96) * 24);
      fuel.material.opacity = rise * end;
      flare.visible = hit > 0;
      if (hit > 0) {
        flare.rotation.y = a.direction;
        flare.position.set(g.h.x - a.x, 0, g.h.z - a.z);
        flare.material.opacity = hit;
      }
    };
  }
  function flight(field, p, m) {
    const wake = ribbon(2, 13, m.color);
    field.add(wake.mesh);
    return (a, elapsed, mount, model, pose, shadow, launch, g) => {
      const age = a.age,
        at = 1.027 + 0.098 * sin(age * 5);
      const k = smooth(age / 0.089),
        interrupted = a.retired >= 0;
      const spent = interrupted ? 1 - smooth((age - a.retired) / 0.166) : 1;
      const returning = a.back ? 1 - smooth(hypot(g.h.x - a.x, g.h.z - a.z) / 0.95) : 0;
      const catchAt = g.h.angle;
      const x = (launch.x - a.x) * (1 - k) + 0.46 * returning * (-cos(catchAt) - sin(catchAt));
      const z = (launch.z - a.z) * (1 - k) + 0.46 * returning * (sin(catchAt) - cos(catchAt));
      const y = launch.y + (at - launch.y) * k;
      mount.position.set(x, y, z);
      mount.rotation.set(-1.373 + sin(age * 11) * 0.176, 0, 0);
      model.scale.setScalar(max(0.001, spent * 0.42));
      const spark = a.spark >= 0 ? exp(-23 * (age - a.spark)) : 0;
      pose(0.2 + 0.8 * k, age * (p.style ? 26 : 19), spark);
      shadow.position.set(x, 0.022, z);
      shadow.scale.setScalar(0.384 * spent);
      const path = a.tail;
      if (path.length < 2) {
        wake.flush(0);
        return;
      }
      for (let j = 0; j < 2; j++)
        for (let i = 0; i <= 13; i++) {
          const t = i / 13,
            q = t * (path.length - 1),
            from = min(path.length - 2, Math.floor(q));
          const b = path[from],
            c = path[from + 1],
            f = q - from;
          const dx = c.x - b.x,
            dz = c.z - b.z,
            s = hypot(dx, dz) || 1;
          const offset = (j ? -1 : 1) * p.radius * (0.37 + 0.57 * t);
          const width = (0.156 + 0.038 * spark) * t;
          wake.point(
            j,
            i,
            b.x + dx * f - a.x + (offset * dz) / s,
            1.027 + 0.098 * sin((b.age + (c.age - b.age) * f) * 5),
            b.z + dz * f - a.z - (offset * dx) / s,
            (width * dz) / s,
            0.08 * t,
            (-width * dx) / s,
          );
        }
      wake.flush(2, spent);
    };
  }
  function deploy(v, p) {
    const group = new T.Group(),
      mount = new T.Group();
    const { root: model, pose, m } = instrument(p, false);
    const shadow = Art.shadow(1.39, 1.06, 0.76);
    const field = [trapField, shelter, flight][p.id](group, p, m);
    const update = Art.articulate(model, false);
    mount.add(model);
    group.add(mount, shadow);
    v.scene.add(group);
    const launch = new T.Vector3();
    function animate(a, g) {
      group.position.set(a.x, 0, a.z);
      field(a, a.age, mount, model, pose, shadow, launch, g);
      update();
    }
    return { group, launch, animate, p };
  }
  // Show where the case will physically land or the free outbound lane,
  // including walls. A held key never paints over the entire hazard area.
  function sight(v, p) {
    const group = new T.Group(),
      marker = new T.Group(),
      launch = new T.Vector3();
    const snare = p.id === 0,
      color = tints[p.id];
    const path = ribbon(snare ? 1 : 2, 18, color);
    const outer = rim(p.radius, color, snare ? 12 : 0, 0.87);
    const inner = snare ? rim(p.trigger, color, 7, 1.1) : null;
    const stop = new Strokes(),
      tip = new Strokes();
    for (const d of sides) {
      const x = d * 0.268;
      stop.ribbon(
        [
          [x, 0.101, -0.15, 0.114],
          [0, 0.101, 0.05, 0.114],
          [-x, 0.101, 0.25, 0.114],
        ],
        0xff6f37,
      );
      tip.triangle([x, 0.08, -0.319], [0, 0.08, 0.133], [0, 0.08, -0.065], color);
    }
    const cross = stop.mesh(),
      head = tip.mesh();
    marker.add(outer, cross, head);
    if (inner) marker.add(inner);
    group.add(marker, path.mesh);
    v.scene.add(group);
    function update(g, guide) {
      const dx = cos(guide.angle),
        dz = -sin(guide.angle);
      const dist = hypot(g.h.x - guide.x, g.h.z - guide.z);
      marker.position.set(guide.x, 0, guide.z);
      marker.rotation.y = guide.angle;
      head.visible = !guide.blocked;
      cross.visible = guide.blocked;
      outer.material.opacity = snare ? 0.574 : 0.906;
      if (inner) inner.material.opacity = 0.836 + 0.137 * cos(4.7 * g.time);
      const socket = v.hero.userData.gadget?.socket;
      if (snare && socket) socket.getWorldPosition(launch);
      else launch.set(g.h.x, 1.03, g.h.z);
      for (let i = 0; i <= 18; i++) {
        const k = i / 18;
        const x = launch.x + (guide.x - launch.x) * k,
          z = launch.z + (guide.z - launch.z) * k;
        const w = (0.074 + 0.022 * cos(26 * k - 11 * g.time)) * (0.45 + 0.55 * k);
        if (snare) {
          const y = 0.132 + (launch.y - 0.132) * (1 - k) + sin(pi * k) * 0.742;
          path.point(0, i, x, y, z, 1.57 * w * dx, 0.067, 1.57 * w * dz);
        } else {
          for (let j = 0; j < 2; j++) {
            const offset = sides[j] * p.radius;
            path.point(j, i, x + offset * dx, 0.071, z + offset * dz, w * dx, 0, w * dz);
          }
        }
      }
      path.flush(snare ? 1 : 2, clamp(dist * 2) * (snare ? 0.937 : 0.823));
    }
    return { p, group, update };
  }
  function dismiss(v) {
    if (!v?.gearAim) return;
    release(v.gearAim.group);
    v.gearAim = null;
  }
  function draw(v) {
    const g = v.game,
      u = g.gadget,
      a = u?.action;
    const guide = u?.aim?.guide;
    if (v.gearAim && (!guide || v.gearAim.p !== u.p)) dismiss(v);
    if (guide) {
      if (!v.gearAim) v.gearAim = sight(v, u.p);
      v.gearAim.update(g, guide);
    }
    let fx = v.gearwork;
    if (fx && (fx.p !== u?.p || !a)) {
      release(fx.group);
      v.gearwork = fx = null;
    }
    if (!a) return;
    if (!fx) {
      v.gearwork = fx = deploy(v, u.p);
      const socket = v.hero.userData.gadget?.socket;
      if (socket) socket.getWorldPosition(fx.launch);
      else fx.launch.set(a.start.x, 1.03, a.start.z);
    }
    fx.animate(a, g);
  }
  function event(v, p) {
    const hue = tints[p.id];
    if (p.cue === "snap") {
      const radius = v.game.gadget.p.radius;
      const ring = rim(radius, hue, 9, 1.42);
      ring.position.set(p.x, 0.115, p.z);
      v.timed(ring, 0.33, (k) => {
        ring.scale.setScalar(0.09 + 0.91 * (1 - (1 - k) ** 4));
        ring.material.opacity = 1 - k;
      });
    } else if (p.cue === "brace" || p.cue === "cut") {
      if (p.feature) v.sparks(p, hue, 7);
      return;
    } else if (p.cue === "turn") {
      if (p.feature) v.sparks(p, hue, 6);
      return;
    } else if (p.cue !== "launch" && p.cue !== "catch") return;
    // Slender sparks rather than big screen-filling bursts. All share
    // a ballistic drop and stop before passing through the floor.
    const ground = p.cue === "snap",
      spokes = ground ? 13 : 6;
    const s = new Strokes();
    for (let i = 0; i < spokes; i++) {
      const a = (i * tau) / spokes;
      const d = 0.52 + (i % 3) * 0.206;
      const h = 0.18 + (i % 4) * 0.08;
      s.triangle(
        [sin(a) * d, h, cos(a) * d],
        [sin(a + 0.049) * (d - 0.26), h * 0.53, cos(a + 0.049) * (d - 0.26)],
        [sin(a - 0.049) * (d - 0.26), h * 0.53, cos(a - 0.049) * (d - 0.26)],
        i % 2 ? hue : 0xffedc4,
        0.9,
      );
    }
    const flecks = s.mesh(),
      y = ground ? 0.162 : 1.053;
    flecks.position.set(p.x, y, p.z);
    flecks.rotation.y = p.angle;
    v.timed(flecks, ground ? 0.38 : 0.22, (t) => {
      const k = 0.12 + t * (ground ? 1.84 : 0.78);
      flecks.scale.set(k, 0.14 + t, k);
      flecks.position.y = y + 0.54 * t - 0.69 * t * t;
      flecks.material.opacity = 1 - t * t;
    });
  }
  // One-shot mechanical transients, following actual contacts.
  function sound(p, note) {
    if (p.cue === "launch") {
      note(632, 137, 0.086, "triangle", 0.041);
      note([149, 108, 319][p.id], [488, 64, 893][p.id], 0.21, "sine", 0.044, 0.014);
    } else if (p.cue === "snap") {
      note(96, 38, 0.138, "triangle", 0.077);
      note(1453, 264, 0.068, "triangle", 0.046, 0.018);
      note(363, 89, 0.147, "sine", 0.047, 0.032);
    } else if (p.cue === "brace") {
      note(213, 97, 0.21, "sine", 0.053);
      note(804, 341, 0.117, "triangle", 0.031, 0.013);
    } else if (p.cue === "turn") {
      note(497, 129, 0.237, "sine", 0.039);
    } else if (p.cue === "catch") {
      note(812, 174, 0.083, "triangle", 0.041);
    }
  }
  return { tints, bind, study, draw, dismiss, event, sound };
})();
