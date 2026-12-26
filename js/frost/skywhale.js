"use strict";
Art.skywhale = (() => {
  const { T, pi, tau, Form, lit, alloy, rorqual } = Art;
  const { sin, cos } = Math;
  const bronze = alloy(0x925d2b),
    rim = alloy(0xffca6c),
    gold = alloy(0xd99136),
    old = alloy(0x533737),
    patina = alloy(0x296466),
    silver = alloy(0xfde9ad),
    amber = lit(0xff932d),
    white = lit(0xffef99);
  const sides = [-1, 1];
  function inset(f, parent) {
    const mount = f.bake();
    parent.add(mount);
    return mount;
  }
  function socket(parent, x, y, z) {
    const group = new T.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  // A broken chain is anchored at this eyelet, never at the origin of
  // the animal. The same transform locates the end of the chain in combat.
  function collar(animal, x, index, fine) {
    const [cy, h, w] = rorqual.section(x);
    const mount = animal.userData.socket(x),
      shell = new Form();
    const k = index === 2 ? 1.1 : 0.89;
    const W = w + 0.174,
      H = h + 0.17;
    const angle = (a, d = 0.001) => [sin(2 * a) * 0.089, (H + d) * cos(a), (W + d) * sin(a)];
    const ring = (u, offset) => angle(u * tau, offset);
    const n = fine ? 68 : 44;
    for (let i = 0; i < n; i++) {
      const u = i / n,
        v = (i + 1) / n;
      const point = (t, a, b) => {
        const [x, y, z] = ring(t, a);
        return [x + b * k, y, z];
      };
      const ribbon = (mat, a, b, d = 0.015) =>
        shell.face(mat, [point(u, d, a), point(v, d, a), point(v, d, b), point(u, d, b)]);
      ribbon(i % 5 === 3 ? patina : old, -0.133, 0.133);
      ribbon(i % 5 === 3 ? gold : bronze, -0.081, 0.081, 0.024);
      const tooth = (i + 2) % 4 === 0;
      if (tooth) {
        const face = point(u, 0.063, 0);
        shell.rock(gold, ...face, 0.281 * k, 0.182, 0.176);
        shell.rock(white, ...point(u, 0.141, 0), 0.085, 0.059, 0.058);
      }
    }
    for (const sign of sides) {
      const edge = Array.from({ length: n + 1 }, (_, i) => {
        const p = ring(i / n, 0.048);
        p[0] += 0.125 * sign * k;
        return [...p, 0.031];
      });
      shell.sweep(rim, edge, 6);
      const flute = [];
      for (let i = 0; i <= 40; i++) {
        const a = (0.44 + 0.132 * sin(0.43 * i)) * sin((i * pi) / 40);
        const p = angle((i * pi) / 20, 0.013);
        const [px, py, pz] = rorqual.at(
          x + sign * a,
          (i * pi) / 20 > pi ? (i * pi) / 20 - tau : (i * pi) / 20,
          0.18,
        );
        flute.push([px - x, py - cy, pz, 0.02 + 0.018 * cos(0.322 * i) ** 2]);
        if (i % 5 === 0) shell.beam(bronze, p, [px - x, py - cy, pz], 0.055);
      }
      shell.sweep(gold, flute, 6);
    }
    // Raised arches over the back carry a vent, a spire and an open ring.
    for (const sign of sides) {
      const arc = [];
      for (let j = 0; j <= 22; j++) {
        const a = (1.11 * j) / 22;
        const p = angle(sign * a, 0.22 * (1 - j / 22) + 0.42 * sin((pi * j) / 22));
        arc.push([...p, 0.048 + 0.032 * sin((pi * j) / 22)]);
        if (j === 11 || j === 17) shell.beam(gold, p, angle(sign * a, 0.03), 0.069);
      }
      shell.sweep(gold, arc, 7);
      const tooth = angle(sign * 0.48, 0.443);
      shell.tip(rim, ...tooth, 0.11, 0.61, 0.117, sign * 0.61);
      const eye = angle(sign * 2.15, 0.164);
      shell.hoop(bronze, ...eye, 0.171, 0.043, 0, -0.13, 0.15, 16);
      for (let j = 0; j < 4; j++) {
        shell.hoop(
          j % 2 ? gold : old,
          eye[0] + 0.072 * sin(j),
          eye[1] - 0.191 * (j + 1),
          eye[2] + sign * j * 0.015,
          0.139 - 0.009 * j,
          0.032,
          0,
          j % 2 ? 0.32 : 1.49,
          0,
          12,
        );
      }
      shell.rock(amber, eye[0], eye[1] - 1, eye[2] + sign * 0.042, 0.111, 0.226, 0.111);
    }
    shell.turn(
      old,
      0,
      H,
      0,
      [
        [0, 0.326],
        [0.091, 0.331],
        [0.136, 0.242],
        [0.325, 0.169],
        [0.39, 0.285],
        [0.525, 0.068],
      ],
      1,
      12,
    );
    for (const [y, r] of [
      [0.063, 0.321],
      [0.198, 0.218],
      [0.36, 0.295],
    ])
      shell.hoop(gold, 0, H + y, 0, r, 0.041, pi / 2);
    shell.hoop(rim, 0, H + 0.764, 0, 0.283, 0.044);
    shell.hoop(bronze, 0, H + 0.764, 0, 0.209, 0.033, 0.311, 0.217);
    shell.tip(rim, 0, H + 1.216, 0, 0.088, 0.66, 0.08);
    shell.rock(amber, 0, H + 0.761, 0, 0.137, 0.28, 0.139);
    shell.glow(0, H + 0.76, 0, 0xff9d3c, 0.97, 0.71);
    const helm = inset(shell, mount);
    const end = socket(helm, 0, -H - 0.114, 0.156);
    const finial = new Form();
    finial.hoop(gold, 0, 0, 0, 0.199, 0.069, 0, 0.49, 0, 17);
    finial.hoop(old, 0, -0.237, 0, 0.154, 0.049, 0, 1.748, 0, 13);
    inset(finial, end);
    return { mount, helm, end, x, h, w };
  }
  // The source of the sound is suspended inside a brass armillary sphere.
  // It hangs clear of the moving pectoral so the actor can bank and dive.
  function beacon(animal, s, fine) {
    const mount = animal.userData.socket(2.353);
    const g = socket(mount, 0, 0.584, s * 1.984);
    g.scale.setScalar(0.92);
    if (s < 0) g.rotation.y = pi;
    const base = new Form(),
      spinner = new Form();
    base.orb(old, 0, 0, -0.043, 1.93, 1.93, 0.58);
    // The two bronze vanes wrap behind the lantern and meet over the
    // shoulders. Keep the whole orbit clear of the animal's eye.
    for (const side of sides) {
      const arc = [],
        edge = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24,
          a = t * 1.29 + 0.25;
        const x = s * side * (0.57 + 0.619 * sin(a * 1.67));
        const y = -0.635 + 2.723 * sin(a);
        const z = -2.157 + 2.31 * cos(a);
        arc.push([x, y, z, 0.079 - 0.013 * t]);
        edge.push([x + 0.087 * s * side, y + 0.029, z + 0.027, 0.022]);
        if (i % 4 === 1) base.rock(gold, x, y + 0.044, z + 0.034, 0.172, 0.178, 0.172);
      }
      base.sweep(bronze, arc, 6);
      base.sweep(silver, edge, 5);
    }
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        px = cos(a),
        py = sin(a);
      base.rock(i % 2 ? rim : bronze, 1.07 * px, 1.07 * py, 0.008, 0.646, 0.23, 0.22, 0, -0.036, a);
      if (i % 2 === 0) base.rock(white, 1.209 * px, 1.209 * py, 0.066, 0.102, 0.107, 0.127);
      if (fine || i % 2) base.beam(silver, [px * 0.63, py * 0.63, 0.44], [px, py, 0.162], 0.052, 0.042);
      spinner.box(gold, px * 0.816, py * 0.816, 0.393, 0.142, 0.116, 0.132, 0, 0, a);
      spinner.rock(white, px * 0.811, py * 0.811, 0.475, 0.057, 0.056, 0.049);
    }
    base.hoop(bronze, 0, 0, 0.08, 1.06, 0.094, 0, 0, 0, 40);
    base.hoop(silver, 0, 0, 0.151, 1.046, 0.024, 0, 0, 0, 40);
    base.hoop(gold, 0, 0, 0.293, 0.921, 0.061, 0, 0, 0, 40);
    base.hoop(old, 0, 0, 0.313, 0.744, 0.136, 0, 0, 0, 36);
    base.hoop(rim, 0, 0, 0.434, 0.691, 0.047);
    base.orb(amber, 0, 0, 0.269, 1.2, 1.21, 1.05);
    base.orb(white, 0, 0, 0.467, 0.821, 0.838, 0.738);
    base.rock(lit(0xffffe7), 0, 0, 0.727, 0.516, 0.539, 0.289);
    spinner.hoop(rim, 0, 0, 0.428, 0.812, 0.026, 0, 0, 0, 32);
    spinner.hoop(gold, 0, 0, 0.332, 0.627, 0.034, 1.164, -0.516);
    spinner.hoop(gold, 0, 0, 0.332, 0.627, 0.028, -0.616, 1.01);
    spinner.hoop(silver, 0, 0, 0.332, 0.624, 0.019, 1.74, 0.37);
    const flare = base.glow(0, 0, 0.901, 0xffac3b, 3.978, 0.946);
    base.glow(0, 0, 1.015, 0xff6f17, 6.008, 0.341);
    inset(base, g);
    const face = inset(spinner, g);
    return (time, glow) => {
      face.rotation.z = 0.14 * time * s;
      flare.material.opacity = 0.794 + glow * 0.169 + 0.036 * sin(2.4 * time);
      face.rotation.x = 0.046 * sin(time * 1.384);
    };
  }

  function make(studio = false) {
    const fine = studio || Art.detail === "fine" || (!Art.software && Art.detail !== "fast");
    const root = new T.Group();
    root.name = "负灯巨鲸";
    const rib = rorqual.make(fine);
    root.add(rib);
    const bands = [0.538, -2.362, 5.954].map((x, i) => collar(rib, x, i, fine));
    const eyes = sides.map((s) => beacon(rib, s, fine));
    root.userData.ties = bands.map((b) => b.end);
    root.userData.pose = (u, t) => {
      const lift = u?.strain || 0,
        bank = u?.bank || 0;
      rib.userData.pose(t, bank, lift);
      for (const eye of eyes) eye(t, lift);
      for (let i = 0; i < 3; i++) {
        const q = u?.release?.[i] ?? 0,
          arm = bands[i];
        arm.helm.visible = q < 1;
        if (!arm.helm.visible) continue;
        const shake = (i === u?.active ? lift : 0) * 0.034;
        arm.helm.rotation.x = 0.042 * sin(1.61 * t + 0.723 * i) + shake * sin(16 * t) + q * q * 1.98;
        arm.helm.position.y = shake * cos(23.5 * t) - q * q * 6.146;
        arm.helm.scale.setScalar(1 + 0.63 * sin(q * pi) - q * q);
      }
    };
    root.userData.pose(null, 0);
    if (!studio)
      root.traverse((node) => {
        if (node.isMesh) node.castShadow = false;
      });
    return root;
  }
  make.study = () => {
    const rig = make(true),
      group = new T.Group();
    rig.scale.setScalar(0.527);
    rig.position.y = 2.831;
    group.add(rig);
    group.userData.pose = (u, t) => {
      const a = u.turning || 0;
      rig.rotation.set(0.106 + 0.46 * sin(a * tau), 0.13 * sin(t * 0.981), 0.084 + 0.15 * sin(t * 1.412));
      rig.position.y = 2.831 + 0.401 * sin(t * 2.34);
      rig.userData.pose(u, t);
    };
    return group;
  };
  return make;
})();
