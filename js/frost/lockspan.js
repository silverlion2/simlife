"use strict";
// The same timber, trusses, bearings and moving linkage appear on the north
// breakwater and in the bridge inspector. Local +X points towards Lantern Reef.
Art.lockspan = (() => {
  const { T, pi, tau, Form, tile, alloy, lit } = Art;
  const { ashlar, granite, block, post, char, oak, pine, iron, bronze, trim, crate, barrel, lamp } =
    Art.townKit;
  const W = FrostTideworks;
  const both = [-1, 1],
    dark = alloy(0x243143),
    rim = alloy(0xe4b776),
    canvas = tile(1, 0xffdbab);
  const colors = [0x347556, 0xa34330, 0x385c97],
    lanterns = [0x7dffbf, 0xff9745, 0x71d4ff];
  const deck = 1.32,
    axle = 1.17,
    high = 3.77,
    pivot = -2.42,
    length = 4.84,
    stop = 4.06;
  const x0 = -10.63,
    z0 = -26.25,
    clamp = (n, l = 0, h = 1) => Math.max(l, Math.min(n, h));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const along = (t, a, b) => smooth((t - a) / (b - a));
  const bind = (group, item, x = 0, y = 0, z = 0) => {
    const child = item instanceof Form ? item.bake() : item;
    child.position.set(x, y, z);
    group.add(child);
    return child;
  };
  const stamp = (s) => {
    const w = s.tideworks;
    return w?.stage ? "/bridge/" + [w.stage, w.frame, w.weight, w.hook, w.shift, ...w.built].join("") : "";
  };
  // Cut limestone caissons, chain rails, rubbing posts and a run of stairs
  // connecting to the city's existing seawall, never covering a building lot.
  function pier(f, d) {
    for (let i = 0; i < 3; i++) {
      const x = (2.92 + 0.94 * i) * d;
      for (let j = -2; j <= 2; j++) {
        const z = j * 0.617;
        f.box((j + i) % 2 ? block : granite, x, 0.174, z, 0.928, 0.837, 0.604);
        f.box((j + i) % 2 ? granite : ashlar, x, 0.783, z, 0.925, 0.376, 0.602);
      }
      for (const side of both) {
        f.rod(post, x, 0.459, 1.57 * side, 0.214, 1.43, 0.213);
        for (const y of [0.25, 0.9]) f.rod(iron, x, y, 1.57 * side, 0.226, 0.079, 0.228);
      }
    }
    f.box(char, 3.9 * d, 1.064, 0, 2.95, 0.181, 3.3);
    for (let i = 0; i < 13; i++) {
      const x = d * (2.585 + i * 0.22);
      f.box(i % 3 ? oak : pine, x, 1.233, 0, 0.214, 0.165, 3.5);
      for (const side of both) f.rod(iron, x, 1.317, side * 1.336, 0.052, 0.023, 0.054);
    }
    for (const side of both) {
      const z = 1.699 * side;
      f.box(bronze, 3.89 * d, 1.134, z, 2.938, 0.132, 0.126);
      for (let i = 0; i < 4; i++) {
        const x = d * (2.63 + i * 0.846);
        f.rod(post, x, 1.526, z, 0.136, 0.73, 0.136);
        f.rod(rim, x, 1.858, z, 0.154, 0.091, 0.153);
        if (i < 3)
          f.sweep(
            char,
            [
              [x, 1.78, z, 0.021],
              [x + d * 0.42, 1.6, z, 0.023],
              [x + d * 0.846, 1.78, z, 0.021],
            ],
            5,
          );
      }
    }
    if (d < 0)
      for (let i = 0; i < 6; i++) {
        f.box(i % 2 ? oak : pine, -5.41 - i * 0.22, 1.137 - 0.193 * i, 0, 0.233, 0.256, 1.77);
        for (const s of both) f.rod(rim, -5.41 - i * 0.22, 1.278 - 0.193 * i, s * 0.722, 0.049, 0.028, 0.049);
      }
  }
  function wheel(r, teeth, face, m) {
    const f = new Form();
    for (const d of both) {
      f.hoop(d === 1 ? rim : bronze, 0, 0, d * 0.035, r, 0.04, 0, 0, 0, teeth);
      f.hoop(iron, 0, 0, d * 0.024, r * 0.8, 0.021, 0, 0, 0, teeth);
    }
    for (let i = 0; i < teeth; i++) {
      const a = (tau * i) / teeth;
      f.box(
        m,
        Math.sin(a) * r * 1.043,
        Math.cos(a) * r * 1.043,
        0,
        (r * 2.77) / teeth,
        0.139,
        0.106,
        0,
        0,
        -a,
      );
      if (i % 3 === 0) {
        const u = Math.sin(a),
          v = Math.cos(a);
        f.beam(bronze, [0, 0, 0], [r * u, r * v, 0], 0.065, 0.075);
        f.rod(trim, u * r * 0.83, v * r * 0.83, 0, 0.051, 0.143, 0.051, pi / 2);
      }
    }
    f.rod(iron, 0, 0, 0, 0.274, 0.252, 0.274, pi / 2);
    f.rod(trim, 0, 0, 0, 0.193, 0.308, 0.193, pi / 2);
    f.rod(face, 0, 0, 0, 0.106, 0.327, 0.106, pi / 2);
    return f;
  }
  function brasswork(f, i) {
    const paint = tile(1, colors[i]);
    for (const s of both) {
      const z = s * 1.283;
      f.box(post, pivot, 2.58, z, 0.289, 2.883, 0.28);
      f.box(iron, pivot, 1.372, z, 0.491, 0.591, 0.46);
      f.beam(oak, [pivot - 0.835, deck, z], [pivot, 2.86, z], 0.188, 0.21);
      for (const y of [1.54, 1.67, 2.88, 3.62, 3.99]) {
        f.box(y === 3.62 ? iron : bronze, pivot, y, z, 0.339, 0.104, 0.347);
        f.rod(trim, pivot, y, z + s * 0.182, 0.063, 0.078, 0.064, pi / 2);
      }
      f.box(bronze, pivot, 4.091, z, 0.413, 0.119, 0.412);
      f.tip(paint, pivot, 4.405, z, 0.511, 0.603, 0.515);
      f.orb(rim, pivot, 4.731, z, 0.134, 0.188, 0.137);
      f.rod(trim, pivot, high, z, 0.416, 0.694, 0.416, pi / 2);
      f.rod(iron, pivot, high, z, 0.249, 0.796, 0.249, pi / 2);
      f.rod(lit(lanterns[i]), pivot, high, z, 0.153, 0.83, 0.153, pi / 2);
      f.box(paint, pivot - 0.008, 2.562, z + s * 0.151, 0.187, 1.115, 0.04);
      for (let j = 0; j < 3; j++)
        f.box(trim, pivot, 2.277 + j * 0.269, z + s * 0.182, 0.105, 0.105, 0.057, 0, 0, pi / 4);
      f.box(post, 2.61, 1.73, z, 0.217, 0.945, 0.213);
      f.box(trim, 2.61, 2.184, z, 0.251, 0.115, 0.241);
      lamp(f, 2.61, 2.413, z, 0.815);
    }
    f.rod(iron, pivot, axle, 0, 0.207, 3.526, 0.207, pi / 2);
    f.rod(iron, pivot, high, 0, 0.189, 2.653, 0.189, pi / 2);
  }
  // All three alternatives fit the same abutments. Truss silhouettes,
  // infill, rivets and undersides remain distinct even in silhouette.
  function leaf(i) {
    const f = new Form(),
      paint = tile(1, colors[i]);
    for (let j = 0; j < 22; j++) {
      const x = ((j + 0.5) * length) / 22;
      f.box(j % 3 === 2 ? pine : oak, x, 0.069, 0, length / 22 - 0.005, 0.152, 1.881);
      for (const s of both) f.rod(iron, x, 0.146, s * 0.624, 0.046, 0.018, 0.047);
    }
    f.box(rim, length - 0.068, 0.064, 0, 0.101, 0.191, 2.007);
    for (const s of both) {
      const z = s * 0.918;
      f.box(post, length / 2, -0.061, z, length, 0.216, 0.181);
      f.box(bronze, length / 2, -0.172, z, length, 0.049, 0.217);
      f.box(paint, length / 2, 0.145, z, length, 0.079, 0.154);
      for (let j = 0; j <= 8; j++) {
        const x = 0.115 + (j * (length - 0.23)) / 8;
        const h = i === 0 ? 0.548 + 0.56 * Math.sin((j * pi) / 8) : i === 1 ? 0.822 : 0.604;
        f.box(i === 1 ? iron : post, x, h * 0.5, z, 0.092, h, 0.112);
        f.rod(trim, x, 0.074, z, 0.081, 0.245, 0.081, pi / 2);
        f.rod(i === 2 ? rim : bronze, x, h, z, 0.12, 0.164, 0.12, pi / 2);
        if (i === 0 && j < 8) {
          const h2 = 0.548 + 0.56 * Math.sin(((j + 1) * pi) / 8);
          const x2 = x + (length - 0.23) / 8;
          for (const adj of [0, 0.162])
            f.beam(
              adj ? paint : pine,
              [x - 0.009, h - adj, z],
              [x2 + 0.009, h2 - adj, z],
              adj ? 0.071 : 0.101,
              0.131,
            );
          f.beam(oak, [x, h - 0.13, z], [x2, 0.16, z], 0.049);
        } else if (i === 1 && j < 8) {
          const x2 = x + (length - 0.23) / 8;
          for (const d of both)
            f.beam(
              d === 1 ? paint : bronze,
              [x, d > 0 ? 0.197 : h, z + d * 0.034],
              [x2, d > 0 ? h : 0.197, z + d * 0.034],
              0.095,
              0.059,
            );
          f.box(dark, (x + x2) / 2, h, z, x2 - x, 0.112, 0.133);
          f.box(rim, (x + x2) / 2, h + 0.058, z, x2 - x, 0.027, 0.074);
        } else if (i === 2) {
          const rise = 0.679 + 0.618 * ((j - 4) / 4) ** 2;
          f.beam(trim, [x, 0.162, z], [x, rise, z], j % 8 ? 0.043 : 0.1);
          if (j < 8) {
            const x2 = x + (length - 0.23) / 8,
              h2 = 0.679 + 0.618 * ((j - 3) / 4) ** 2;
            f.beam(bronze, [x, rise, z], [x2, h2, z], 0.081, 0.081, true);
            f.beam(lit(0x6acbed), [x, rise + 0.049, z], [x2, h2 + 0.049, z], 0.02);
          }
          if (j % 4 === 0) {
            f.rock(lit(0x80ddff), x, rise + 0.062, z, 0.116, 0.304, 0.11);
            f.rod(trim, x, rise, z, 0.149, 0.075, 0.151);
          }
        }
      }
    }
    for (let j = 0; j < 5; j++) f.box(char, ((j + 0.5) * length) / 5, -0.111, 0, 0.119, 0.104, 1.763);
    return f;
  }
  // Parallel four-bar linkage. The main leaf and both balance beams rotate
  // through the same angle, keeping the two long tie rods exactly vertical.
  function linkage(root, w) {
    const span = bind(root, leaf(w.frame), pivot, axle);
    const f = new Form(),
      ropes = new Form(),
      hinges = new Form();
    const reach = 4.302;
    for (const s of both) {
      const z = s * 1.063;
      f.box(oak, 1.303, 0, z, 6.378, 0.179, 0.155);
      f.box(bronze, 1.303, 0.102, z, 6.377, 0.035, 0.17);
      f.box(iron, 0, 0, z, 0.39, 0.297, 0.196);
      f.beam(post, [-0.318, 0, z], [0.298, 0.406, z], 0.094);
      f.beam(trim, [0.298, 0.406, z], [reach, 0, z], 0.047);
      for (let j = 0; j < 6; j++) {
        const x = 0.32 + j * 0.661;
        f.beam(iron, [x, 0, z], [x, 0.414 - j * 0.067, z], 0.033);
      }
      for (let k = 1; k <= 4; k++) {
        const x = -0.417 * k;
        f.rod(dark, x, 0, z, 0.133, 0.182, 0.133, pi / 2);
        f.rod(k === w.hook ? lit(0xffdc72) : rim, x, 0, z, 0.079, 0.208, 0.079, pi / 2);
      }
      ropes.rod(iron, 0, (high - axle) / 2, z, 0.054, high - axle, 0.054);
      for (const h of [0, 0.22, high - axle - 0.214, high - axle]) {
        ropes.rod(trim, 0, h, z, 0.098, 0.095, 0.098);
      }
      for (const h of [0, high - axle]) {
        ropes.rod(iron, 0, h, z, 0.22, 0.19, 0.22, pi / 2);
        ropes.rod(rim, 0, h, z, 0.106, 0.222, 0.106, pi / 2);
      }
      const hoop = s * 1.954;
      hinges.beam(trim, [0, 0, z], [0, 0, hoop], 0.083);
      hinges.rod(iron, 0, -0.247, hoop, 0.049, 0.536, 0.049);
      hinges.rod(rim, 0, 0, hoop, 0.114, 0.151, 0.114, pi / 2);
      for (let j = 0; j < w.weight; j++) {
        const y = -0.362 - j * 0.128;
        hinges.box(j % 2 ? bronze : dark, 0, y, hoop, 0.384, 0.118, 0.326);
        hinges.box(trim, 0, y, hoop + s * 0.171, 0.308, 0.028, 0.028);
      }
      hinges.box(rim, 0, -0.306 - w.weight * 0.128, hoop, 0.439, 0.056, 0.341);
    }
    const boom = bind(root, f, pivot, high),
      ties = bind(root, ropes),
      ballast = bind(root, hinges);
    span.name = "Bascule leaf";
    boom.name = "Balance beams";
    ties.name = "Lift rods";
    ballast.name = "Counterweights";
    const gears = both.map((s) =>
      bind(root, wheel(0.528, 24, lit(lanterns[w.frame]), iron), pivot, axle, s * 1.721),
    );
    const pawls = both.map((s) => bind(root, wheel(0.279, 12, bronze, trim), pivot - 0.914, axle, s * 1.722));
    return (angle) => {
      boom.rotation.z = span.rotation.z = angle;
      ties.position.set(pivot + Math.cos(angle) * reach, axle + Math.sin(angle) * reach, 0);
      const r = -0.417 * w.hook;
      ballast.position.set(pivot + Math.cos(angle) * r, high + Math.sin(angle) * r, 0);
      for (const gear of gears) gear.rotation.z = angle;
      for (const pawl of pawls) pawl.rotation.z = pi / 12 - 2 * angle;
    };
  }
  // Pushcart grips, the driver's hands and the rolling wheels share one
  // travelled distance. Workmen stop at the quay while the lock is open.
  function dockhand(root, color, working = false) {
    const group = bind(root, new T.Group()),
      body = new Form(),
      skin = 0xcb8757;
    body.turn(
      tile(1, color),
      0,
      0,
      0,
      [
        [0.362, 0.165],
        [0.477, 0.139],
        [0.67, 0.176],
        [0.78, 0.19],
        [0.841, 0.111],
      ],
      0.775,
      9,
    );
    body.rod(post, 0, 0.534, 0, 0.352, 0.055, 0.282);
    body.box(trim, 0, 0.537, 0.146, 0.075, 0.061, 0.041);
    body.orb(skin, 0, 0.963, 0.043, 0.273, 0.337, 0.289);
    body.orb(0x482e27, 0, 0.902, 0.098, 0.251, 0.232, 0.201);
    body.orb(skin, 0, 0.966, 0.183, 0.072, 0.089, 0.067);
    body.rod(char, 0, 1.073, 0.04, 0.373, 0.048, 0.352);
    body.orb(tile(1, color), 0, 1.094, 0.031, 0.329, 0.193, 0.286);
    body.rod(bronze, 0, 1.081, 0.039, 0.338, 0.035, 0.313);
    body.rod(canvas, 0, 0.842, 0.04, 0.266, 0.067, 0.212);
    const legs = [];
    for (const s of both) {
      body.orb(dark, s * 0.055, 0.996, 0.166, 0.031, 0.031, 0.03);
      body.beam(tile(1, color), [s * 0.154, 0.742, 0], [s * 0.227, 0.614, 0.121], 0.112, 0.113, true);
      body.beam(skin, [s * 0.227, 0.613, 0.121], [s * 0.221, 0.689, 0.273], 0.078, 0.079, true);
      body.orb(post, s * 0.226, 0.687, 0.293, 0.106, 0.112, 0.123);
      const leg = new Form();
      leg.rod(0x313338, 0, -0.124, 0, 0.142, 0.248, 0.147);
      leg.rod(post, 0, -0.323, 0, 0.139, 0.192, 0.133);
      leg.rod(bronze, 0, -0.269, 0, 0.155, 0.043, 0.145);
      leg.box(char, 0, -0.434, 0.043, 0.139, 0.093, 0.221);
      legs.push(bind(group, leg, s * 0.081, 0.481, 0));
    }
    if (working) {
      body.rod(oak, 0, 0.791, 0.317, 0.048, 0.629, 0.048, 0, 0, pi * 0.5);
      body.box(iron, 0.29, 0.803, 0.32, 0.173, 0.115, 0.242);
    }
    const torso = bind(group, body);
    group.userData.act = (distance, moving = 1) => {
      const q = Math.sin(10 * distance) * moving;
      torso.position.y = 0.016 * q * q;
      if (working) {
        torso.rotation.x = 0.174 + 0.151 * q;
        torso.position.z = -torso.rotation.x * 0.51;
      } else {
        legs[0].rotation.x = q * 0.505;
        legs[1].rotation.x = -q * 0.505;
      }
    };
    return group;
  }
  function carrier(root, i) {
    const group = bind(root, new T.Group(), 0, deck);
    group.name = "Freight cart";
    const cart = bind(group, Art.traffic.trolley(["wheat", "goods", "cloth"][i]), 0, 0, 0.37);
    bind(group, Art.shadow(1.538, 2.231, 0.84), 0, 0.024, 0.3);
    bind(group, Art.shadow(0.841, 0.993, 0.821), 0, 0.023, -0.995);
    const worker = dockhand(group, colors[i]);
    worker.position.z = -0.955;
    worker.rotation.x = 0.036;
    const cargo = new Form();
    if (i === 1) {
      for (let j = 0; j < 4; j++) {
        cargo.beam(
          post,
          [-0.199 + j * 0.115, 0.721, -0.125],
          [-0.199 + j * 0.115, 1.272, 0.747],
          0.036,
          0.036,
          true,
        );
        cargo.rock(trim, -0.199 + j * 0.115, 1.276, 0.753, 0.074, 0.085, 0.196, 0.608);
      }
    } else {
      for (const s of both) cargo.box(bronze, s * 0.187, 0.81, 0.432, 0.047, 0.063, 0.813);
    }
    bind(group, cargo);
    return (x, angle, moving, dist) => {
      group.position.x = x;
      group.rotation.y = angle;
      worker.userData.act(dist, moving);
      cart.userData.roll(dist);
    };
  }
  function construction(root, f) {
    const x = -3.13,
      z = -0.948;
    for (const d of both) {
      f.beam(post, [x + 0.71 * d, deck, z], [x, 4.29, z], 0.153);
      f.box(bronze, x + 0.71 * d, deck + 0.075, z, 0.31, 0.194, 0.313);
    }
    f.box(oak, -2.728, 4.25, z, 4.76, 0.129, 0.193);
    f.beam(char, [x, 2.17, z], [-1.46, 4.25, z], 0.141);
    f.rod(oak, x, 4.652, z, 0.143, 1.044, 0.152);
    for (const v of [-4.929, -0.432]) {
      f.beam(iron, [x, 5.039, z], [v, 4.252, z], 0.038);
      f.rod(trim, v, 4.173, z, 0.261, 0.231, 0.261, pi / 2);
    }
    for (let j = 0; j < 3; j++) f.box(iron, -4.76, 4.056 - j * 0.123, z, 0.458, 0.107, 0.442);
    for (let j = 0; j < 6; j++)
      f.box(
        j % 2 ? pine : oak,
        3.994,
        1.383 + Math.floor(j / 3) * 0.143,
        -0.836 + (j % 3) * 0.247,
        2.073,
        0.139,
        0.222,
      );
    crate(f, -4.177, 0.712, deck, 0.814);
    barrel(f, 4.91, 0.967, deck, 0.286);
    const bundle = new Form();
    for (let i = -1; i <= 1; i++) bundle.rod(oak, 0, 0, i * 0.212, 0.232, 2.75, 0.23, 0, 0, pi / 2);
    for (const d of both) {
      bundle.beam(char, [0, 1.066, 0], [d * 0.956, 0, 0], 0.039);
      bundle.box(iron, d * 0.956, 0, 0, 0.063, 0.25, 0.731);
    }
    const beam = bind(root, bundle, -0.432, 2.145, z);
    const rope = new Form();
    rope.rod(char, 0, -0.5, 0, 0.048, 1, 0.048);
    const cable = bind(root, rope, -0.432, 4.19, z);
    cable.name = "Lifting cable";
    beam.name = "Timber bundle";
    const wheelA = bind(root, wheel(0.481, 18, bronze, iron), -3.034, 1.993, -0.793);
    const worker = dockhand(root, 0x7f4130, true);
    worker.position.set(3.188, deck, 0.287);
    worker.rotation.y = pi;
    return (t) => {
      beam.position.y = 2.055 + 0.645 * Math.sin(t * 0.85);
      beam.rotation.y = Math.sin(t * 0.92) * 0.117;
      cable.scale.y = 4.19 - beam.position.y - 1.066;
      wheelA.rotation.z = beam.position.y * 2.6;
      worker.userData.act(t * 0.317);
    };
  }
  function addons(f, built) {
    if (built[0]) {
      const x = 3.826,
        z = 1.787;
      f.box(oak, x, 1.192, z, 2.127, 0.187, 1.035);
      for (let j = 0; j < 6; j++)
        f.box(
          j % 2 ? canvas : tile(1, 0x5d936a),
          x + (j - 2.5) * 0.365,
          2.651,
          z,
          0.368,
          0.095,
          1.242,
          0.221,
        );
      for (const d of both) {
        f.rod(post, x + d * 0.846, 1.876, z, 0.116, 1.584, 0.124);
        f.rod(trim, x + d * 0.846, 2.722, z, 0.141, 0.216, 0.141);
        crate(f, x + d * 0.365, z, deck, 0.611);
      }
      for (let j = 0; j < 9; j++)
        f.rock(
          0xf3b85d,
          x + ((j % 3) - 1) * 0.267,
          1.964,
          z + (Math.floor(j / 3) - 1) * 0.159,
          0.199,
          0.197,
          0.209,
        );
    }
    if (built[1]) {
      const x = 4.744;
      for (const d of both) {
        const z = d * 1.538;
        for (let k = 0; k < 6; k++)
          f.box(k % 2 === 0 ? granite : ashlar, x, 1.503 + k * 0.343, z, 0.436, 0.333, 0.414);
        for (const y of [1.397, 3.199, 3.368]) {
          f.box(bronze, x, y, z, 0.495, 0.101, 0.469);
          f.rod(rim, x, y, z, 0.063, 0.512, 0.064, 0, 0, pi / 2);
        }
        f.box(tile(1, 0xb3402f), x - 0.232, 2.761, z, 0.046, 0.752, 0.274);
        f.beam(iron, [x, 2.689, z], [x, 3.464, 0.811 * d], 0.176, 0.161);
        f.beam(bronze, [x, 2.733, z], [x, 3.462, 0.866 * d], 0.187, 0.049);
        f.box(char, x, 3.622, z, 0.595, 0.436, 0.574);
        f.box(rim, x, 3.874, z, 0.627, 0.079, 0.615);
        f.tip(tile(1, 0xa94229), x, 4.191, z, 0.821, 0.616, 0.823);
        f.rod(rim, x, 4.514, z, 0.061, 0.296, 0.063);
        f.orb(trim, x, 4.682, z, 0.118, 0.159, 0.113);
        lamp(f, x - 0.321, 3.627, z, 0.501);
      }
      f.box(oak, x, 3.515, 0, 0.526, 0.292, 3.296);
      for (let j = -3; j <= 3; j++) f.box(0xb89371, x, 3.776, j * 0.412, 0.423, 0.274, 0.212);
      for (const y of [3.39, 3.682]) f.box(bronze, x, y, 0, 0.561, 0.062, 3.318);
      for (const [r, h, m] of [
        [0.862, 0.576, iron],
        [0.754, 0.612, trim],
        [0.646, 0.677, 0x8f3524],
      ])
        f.rod(m, x, 3.652, 0, r, h, r, 0, 0, pi / 2);
      for (const d of both) {
        const xx = x + d * 0.356;
        f.box(rim, xx, 3.576, 0, 0.046, 0.358, 0.061);
        f.box(rim, xx, 3.718, 0, 0.046, 0.061, 0.419);
        f.box(rim, xx, 3.881, 0, 0.045, 0.128, 0.128, pi / 4);
      }
    }
    if (built[2]) {
      const x = 3.691,
        z = -1.496;
      f.turn(
        ashlar,
        x,
        deck,
        z,
        [
          [0, 0.459],
          [0.167, 0.427],
          [1.537, 0.314],
          [1.598, 0.419],
        ],
        1,
        8,
      );
      for (const y of [deck + 0.093, 2.88, 3.481]) f.rod(bronze, x, y, z, 0.961, 0.121, 0.961);
      f.rod(lit(0x81e3ff), x, 3.198, z, 0.679, 0.498, 0.677);
      for (let i = 0; i < 6; i++)
        f.rod(
          iron,
          x + 0.359 * Math.sin((i * pi) / 3),
          3.197,
          z + 0.359 * Math.cos((i * pi) / 3),
          0.069,
          0.579,
          0.069,
        );
      f.tip(tile(1, 0x2b5673), x, 3.887, z, 1.249, 0.854, 1.249);
      f.rod(rim, x, 4.337, z, 0.048, 0.673, 0.049);
      f.glow(x, 3.221, z, 0x50cfff, 2.427, 0.838);
    }
  }
  // Cloth strips share each edge. A travelling fold leaves the luff fixed
  // to its staff and remains smooth when a player freezes the inspection.
  function pennant(root, i, elevated) {
    const pole = elevated ? [3.071, deck + 0.536, -1.692] : [4.982, deck + 0.484, 1.666];
    const mast = new Form();
    mast.rod(bronze, 0, 0.512, 0, 0.049, 1.025, 0.049);
    mast.orb(rim, 0, 1.04, 0, 0.126, 0.139, 0.127);
    bind(root, mast, ...pole);
    const cloth = new Form(),
      paint = tile(1, colors[i]);
    const point = (k, j) => [-k * 0.125 + j * 0.006, 0.974 - j * 0.087, 0];
    for (let k = 0; k < 8; k++)
      for (let j = 0; j < 6; j++) {
        if (k > 5 + Math.abs(j - 2.5)) continue;
        const mark =
          i === 0
            ? Math.abs(j - 2.5) + Math.abs(k - 2.5) < 2
            : i === 1
              ? k === 2 || j === 2
              : k === 1 || k === 4;
        cloth.face(j === 5 || j === 0 ? rim : mark ? canvas : paint, [
          point(k, j),
          point(k + 1, j),
          point(k + 1, j + 1),
          point(k, j + 1),
        ]);
      }
    const b = bind(root, cloth, ...pole);
    const strips = b.children.map((o) => {
      o.castShadow = false;
      const p = o.geometry.attributes.position;
      p.setUsage(T.DynamicDrawUsage);
      return { p, origin: p.array.slice() };
    });
    return (t) => {
      for (const { p, origin } of strips) {
        for (let j = 0; j < p.count; j++) {
          const x = origin[3 * j],
            y = origin[3 * j + 1],
            v = -Math.min(x, 0);
          p.setXYZ(
            j,
            x,
            y - v * (0.083 + 0.067 * Math.sin(v * 6 - t * 2.1)),
            v * (0.119 + 0.136 * Math.sin(8 * v - t * 4.1 + y)),
          );
        }
        p.needsUpdate = true;
      }
    };
  }
  function packet(root, i) {
    const f = new Form(),
      paint = tile(1, colors[i]);
    // A curved lapstrake hull, assembled from ruled surfaces between ribs.
    const point = (r, a, d) => {
      const v = (r - 5) / 5;
      return [(0.277 + 0.21 * a) * (1 - v * v * 0.947) * d, -0.097 + 0.533 * a + v * v * 0.172, v * 1.083];
    };
    for (const side of both) {
      for (let r = 0; r < 10; r++) {
        for (let j = 0; j < 4; j++) {
          const a = j / 4,
            b = a + 0.25;
          f.face([char, oak, paint, pine][j], [
            point(r, a, side),
            point(r, b, side),
            point(r + 1, b, side),
            point(r + 1, a, side),
          ]);
        }
        f.beam(bronze, point(r, 1, side), point(r + 1, 1, side), 0.041);
        if (side === 1)
          f.face(oak, [
            point(r, 0.61, side),
            point(r + 1, 0.61, side),
            point(r + 1, 0.61, -side),
            point(r, 0.61, -side),
          ]);
      }
    }
    for (const d of both) f.box(pine, 0, 0.43, d * 0.373, 0.789, 0.061, 0.182);
    f.rod(oak, 0, 1.202, 0, 0.073, 2.433, 0.076);
    f.rod(bronze, 0, 2.447, 0, 0.106, 0.174, 0.106);
    f.beam(post, [0.505, 0.75, -0.72], [-0.505, 0.75, 0.701], 0.048);
    const sheet = (a, b) => [
      ((0.5 - a) * 0.969 + Math.sin(pi * a) * 0.17) * (1 - b),
      0.783 + 1.463 * b,
      (a - 0.5) * 1.39 * (1 - b),
    ];
    for (let j = 0; j < 7; j++)
      for (let k = 0; k < 6; k++) {
        const a = k / 6,
          b = j / 7;
        f.face(k === 1 || k === 4 || j === 0 ? paint : canvas, [
          sheet(a, b),
          sheet(a + 1 / 6, b),
          sheet(a + 1 / 6, b + 1 / 7),
          sheet(a, b + 1 / 7),
        ]);
      }
    for (const d of both) f.beam(char, [0, 2.313, 0], [0, 0.567, 1.067 * d], 0.016);
    f.face(paint, [
      [0, 2.361, 0],
      [0, 2.494, 0],
      [0.158, 2.427, -0.581],
    ]);
    for (let j = 0; j < 3; j++)
      f.box(j % 2 ? oak : pine, -0.071 + j * 0.21, 0.553, -0.413, 0.182, 0.228, 0.313);
    lamp(f, 0, 0.749, 0.933, 0.56);
    const hull = bind(root, f, 0.785, 0, 0),
      wake = new Form();
    hull.name = "Mail boat";
    for (const d of both)
      for (let j = 0; j < 2; j++) {
        wake.sweep(
          lit(j ? 0x729fa7 : 0xa4dcd7),
          [
            [0.093 * d, 0, 0.857, 0.009],
            [0.378 * d, 0, 0.393, 0.019],
            [0.53 * d, 0, -0.11, 0.024],
            [(0.715 + j * 0.163) * d, 0, -0.902, 0.019],
            [(0.861 + j * 0.153) * d, 0, -1.315, 0.002],
          ],
          4,
        );
      }
    const foam = bind(root, wake, 0.785, 0.025, 0);
    return (t, z, angle, sail) => {
      hull.position.set(0.785, 0.04 + 0.025 * Math.sin(t * 2.3), z);
      hull.rotation.set(Math.sin(t * 2.081) * 0.034, angle, Math.sin(t * 1.629) * 0.051, "YXZ");
      foam.position.z = z;
      foam.rotation.y = angle;
      foam.visible = sail > 0.01;
      foam.scale.z = 0.677 + 0.316 * sail;
    };
  }
  // Leave a full clearing interval between the last wheel and the rising
  // leaf. The launch travels athwart the bridge only after the booms lift.
  function traffic(root, w, inspection) {
    const cart = carrier(root, w.shift),
      boat = packet(root, w.shift);
    const waiting = [];
    const flutter = pennant(root, w.shift, w.built[0] || w.built[1]);
    const reflection = bind(root, Art.shadow(1.41, 2.68, 0.69), 0.785, 0.024, 0);
    for (let k = 0; k < 5; k++) {
      const cargo = new Form();
      crate(cargo, 0, 0, 0, 0.339);
      cargo.box(lit(lanterns[w.shift]), 0, 0.179, 0.188, 0.083, 0.091, 0.025);
      waiting.push(bind(root, cargo, 3.031 + (k % 3) * 0.361, deck + Math.floor(k / 3) * 0.345, -1.139));
    }
    return (q, w) => {
      flutter(q * 11.6);
      const direction = q >= 1 ? -1 : 1,
        u = q % 1;
      const reverse = direction === 1 ? 0 : pi;
      const drive = along(u, 0.045, 0.355);
      const sailing = along(u, 0.425, 0.867);
      const land = (2 * drive - 1) * direction;
      const dist = 2 * stop * (drive + (direction < 0 ? 1 : 0));
      cart(land * stop, pi / 2 + reverse + pi * along(u, 0.367, 0.49), Math.sin(drive * pi), dist);
      boat(
        q * 11.6,
        (2 * sailing - 1) * direction * (inspection ? 2.48 : 4.23),
        reverse + pi * along(u, 0.874, 0.995),
        Math.sin(sailing * pi),
      );
      reflection.position.z = (2 * sailing - 1) * direction * (inspection ? 2.48 : 4.23);
      const count = W.ready(w);
      waiting.forEach((o, k) => (o.visible = k < count));
      return (along(u, 0.36, 0.513) - along(u, 0.791, 0.955)) * 1.087;
    };
  }
  // A cutaway sea bed for the drafting table. The water's wave slopes drive
  // the reflected stripe, shore foam and copper glints around the foundations.
  function water(root) {
    const f = new Form(),
      wall = tile(2, 0x26343d);
    const corners = [
      [-6.945, -2.04],
      [-5.883, -3.782],
      [5.683, -3.782],
      [6.231, -2.79],
      [6.231, 2.79],
      [5.683, 3.782],
      [-5.883, 3.782],
      [-6.945, 2.04],
    ];
    const shape = new T.Shape();
    corners.forEach(([x, z], i) => {
      if (i) shape.lineTo(x, -z);
      else shape.moveTo(x, -z);
      const [a, b] = corners[(i + 1) % corners.length];
      f.face(wall, [
        [x, -0.701, z],
        [a, -0.701, b],
        [a, 0.006, b],
        [x, 0.006, z],
      ]);
      f.beam(bronze, [x, -0.521, z], [a, -0.521, b], 0.068);
      f.beam(rim, [x, 0.006, z], [a, 0.006, b], 0.048);
      f.rod(iron, x, -0.351, z, 0.164, 0.72, 0.163);
      f.rod(rim, x, 0.016, z, 0.126, 0.043, 0.125);
    });
    shape.closePath();
    const ocean = new T.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      vertexShader: `varying vec2 p;
        void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;
        uniform float clock;
        void main(){
          float a=sin(p.y*6.2+p.x*1.6+clock*1.3);
          float b=sin(p.y*15.1-p.x*3.7-a*2.+clock*1.47);
          float c=sin(p.y*33.7+p.x*7.8+b*2.-clock*2.4);
          float rough=a*.3+b*.4+c*.3;
          float dx=abs(abs(p.x)-3.87)-1.464;
          float dy=abs(p.y)-1.534;
          float d=length(max(vec2(dx,dy),vec2(0.)));
          float depth=smoothstep(0.,1.4,d+.148*rough);
          float shade=smoothstep(.12,1.6,abs(p.y+.2));
          float foam=1.-smoothstep(.04,.14,abs(d-.084*rough));
          vec3 ocean=mix(vec3(.035,.254,.263),vec3(.008,.084,.137),depth);
          ocean+=rough*vec3(.019,.058,.064)+smoothstep(.67,.91,rough)*vec3(.2,.375,.435);
          ocean+=vec3(.33,.521,.49)*foam;
          ocean+=vec3(.301,.156,.026)*max(0.,1.-abs(p.x-2.6-rough*.7))*smoothstep(.5,.92,rough);
          gl_FragColor=vec4(ocean*(.58+.42*shade),1.);
          #include <colorspace_fragment>
        }`,
    });
    const surface = bind(root, new T.Mesh(new T.ShapeGeometry(shape), ocean));
    surface.rotation.x = -pi / 2;
    const rand = Art.random(907);
    for (const d of both)
      for (let i = 0; i < 15; i++) {
        let x = d * (5.306 + rand() * 0.382),
          z = (rand() - 0.5) * 3.051;
        const size = 0.354 + rand() * 0.582;
        if (d < 0 && Math.abs(z) < 0.931) z = Math.sign(z) * 1.384;
        f.rock(
          rand() < 0.5 ? granite : block,
          x,
          rand() * 0.332 - 0.034,
          z,
          size,
          size * (d > 0 ? 1.504 : 1.033),
          size * 0.887,
          0,
          rand() * pi,
        );
      }
    bind(root, f);
    return (t) => (ocean.uniforms.clock.value = t);
  }
  function create(w, inspection = false) {
    const root = new T.Group(),
      base = new Form();
    const surf = inspection ? water(root) : null;
    for (const d of both) {
      pier(base, d);
      bind(root, Art.shadow(5.41, 5.46, 0.65), 3.7 * d, 0.023, 0);
    }
    if (w.stage === 1) {
      const crane = construction(root, base);
      bind(root, base);
      root.userData.move = (t) => {
        crane(t);
        surf?.(t);
      };
    } else {
      brasswork(base, w.frame);
      addons(base, w.built);
      bind(root, base);
      const shadow = bind(root, Art.shadow(6.83, 3.55, 0.648), 0, 0.018, 0);
      const pose = linkage(root, w);
      const work = w.stage === 3 ? traffic(root, w, inspection) : null;
      const beacon = both.map((d) => {
        const signals = [];
        for (const c of [0x6effba, 0xff723c]) {
          const f = new Form();
          f.orb(lit(c), 0, 0, 0, 0.163, 0.166, 0.169);
          f.glow(0, 0, 0, c, 0.917, 0.731);
          signals.push(bind(root, f, pivot, 3.199, 1.462 * d));
        }
        return signals;
      });
      root.userData.move = (t, live = w) => {
        surf?.(t);
        let angle;
        if (work) angle = work((((t / (w.shift === 2 ? 9.787 : 11.6)) % 2) + 2) % 2, live);
        else {
          // The under-test leaf rests on cribbing. A balanced span settles
          // flush with the pier, heavy weights tip the beam up.
          const bias = w.weight * w.hook - W.frames[w.frame].moment;
          angle = bias === 0 ? 0 : clamp(0.144 + 0.051 * bias, 0.034, 0.842) + 0.014 * Math.sin(2 * t);
        }
        shadow.position.x = pivot + Math.cos(angle) * length * 0.5;
        shadow.scale.x = Math.cos(angle);
        pose(angle);
        const closed = angle < 0.019;
        for (const [go, stop] of beacon) {
          go.visible = closed;
          stop.visible = !closed;
        }
        root.userData.angle = angle;
      };
    }
    root.userData.move(2.234, w);
    return root;
  }
  function service(view) {
    const s = view.game.s,
      w = s.tideworks;
    const previous = view.people.children.find((p) => p.userData.bridge);
    const schedule = w?.stage === 3 ? W.itinerary(s, w.shift) : null;
    const key = schedule ? [w.shift, ...schedule.nodes].join("/") : "";
    if (previous) {
      if (previous.userData.bridge === key) return;
      if (view.stroll?.inspect === previous) view.stroll.inspect = null;
      Art.release(previous);
      Art.streetcraft?.prune(view.people);
    }
    if (!schedule) {
      if (previous) view.people.userData.refreshBerths();
      return;
    }
    const { nodes, from, to } = schedule,
      way = FrostCivic.path(nodes);
    way.push({ x: -11.4, z: -17.05 }, { x: x0, z: -17.64 }, { x: x0, z: -18.28 });
    const porter = Art.residents.porter(
      {
        from,
        to,
        nodes,
        way,
        bridge: true,
        kind: ["wheat", "goods", "cloth"][w.shift],
        cargo: [1, 16, 8][w.shift],
        coat: colors[w.shift],
        lane: 0.122,
        speed: schedule.cost <= 3 ? 1.77 : 1.325,
      },
      21 + w.shift,
    );
    porter.userData.bridge = key;
    view.people.add(porter);
    view.people.userData.refreshBerths();
  }
  function install(view) {
    service(view);
    const old = view.lockspan,
      s = view.game.s,
      sig = stamp(s);
    view.planSignature = FrostCivic.panorama(s, view.civicSignature) + sig;
    // reset() already released an old, detached scene. Do not release its
    // shared visual resources a second time when a new save is restored.
    if (old && (old.parent === view.scene || old.parent === view.landscape)) {
      if (old.userData.signature === sig) return;
      Art.release(old);
    }
    view.lockspan = null;
    if (!sig) return;
    const span = (view.lockspan = create(s.tideworks));
    span.userData.signature = sig;
    span.rotation.y = pi / 2;
    span.position.set(x0, 0, z0);
    view.scene.add(span);
    view.gl.shadowMap.needsUpdate = true;
  }
  function animate(view, t) {
    const o = view.lockspan;
    // Panoramas on software renderers bake distant moving parts with the
    // surrounding roofs for correct occlusion. The close-up stays live.
    const bake = view.software && !view.stroll && view.vantage !== 6;
    const parent = bake ? view.landscape : view.scene;
    if (o.parent !== parent) parent.add(o);
    if (!bake || view.needsBackdrop) o.userData.move(bake ? 2.238 : t, view.game.s.tideworks);
  }
  const defaults = () => ({ yaw: 0.38, pitch: 0.437, scale: 1, hold: false, clock: 2.245 });
  // Borrow the existing inspection renderer, including its context and
  // disposal path. Replacing a manifest never creates a competing GL canvas.
  function preview(view, canvas, w, camera) {
    const object = create(w, true);
    const scene = view.studioScene(canvas, object, 0x78bcfd);
    const cam = new T.OrthographicCamera(-8, 8, 5, -5, 0.05, 73);
    const ctx = canvas.getContext("2d");
    const lights = scene.children.filter((o) => o.isDirectionalLight);
    lights[0].position.set(-4, 7, 4);
    lights[0].intensity = 2.087;
    lights[1].intensity = 2.41;
    const start = performance.now();
    let frame = 0,
      prev = start,
      drag = null,
      stopped = false,
      next = null,
      signature = stamp({ tideworks: w });
    let model = object,
      settings = w;
    const fit = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const dpi = view.software
        ? Math.min(1, 790 / width)
        : Math.min(Math.max(1.35, devicePixelRatio), 1700 / width);
      const ww = Math.max(2, Math.round(width * dpi)),
        hh = Math.max(2, Math.round(height * dpi));
      if (canvas.width !== ww || canvas.height !== hh) {
        canvas.width = ww;
        canvas.height = hh;
        view.studio.setSize(ww, hh, false);
      }
    };
    const render = () => {
      const aspect = canvas.width / canvas.height;
      const hw = Math.max(7.579, aspect * 4.648) / camera.scale;
      Object.assign(cam, { left: -hw, right: hw, top: hw / aspect, bottom: -hw / aspect });
      const a = camera.yaw,
        b = camera.pitch;
      cam.updateProjectionMatrix();
      model.userData.move(camera.clock, settings);
      const cy = 1.373 + Math.max(0, (model.userData.angle || 0) - 0.417) * 1.45;
      cam.position.set(Math.sin(a) * 21 * Math.cos(b), cy + 21 * Math.sin(b), Math.cos(a) * 21 * Math.cos(b));
      cam.lookAt(0, cy, 0);
      view.studio.render(scene, cam);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(view.studio.domElement, 0, 0);
      canvas.dataset.pose = (model.userData.angle || 0).toFixed(3);
    };
    const draw = (now) => {
      if (stopped || view.inspection?.scene !== scene) return;
      const dt = Math.max(0, now - prev),
        live = !camera.hold && !document.hidden && !canvas.hidden;
      if (next || (live && dt > (view.software ? 106 : 27))) {
        if (live) camera.clock += Math.min(dt, 250) * 0.001;
        prev = now;
        next = null;
        render();
      } else if (!live) prev = now;
      frame = requestAnimationFrame(draw);
    };
    const adjust = (yaw = 0, pitch = 0, scale = 0) => {
      camera.yaw += yaw;
      camera.pitch = clamp(camera.pitch + pitch, 0.099, 1.233);
      camera.scale = clamp(camera.scale + scale, 0.787, 2.215);
      next = true;
    };
    const reset = () => {
      Object.assign(camera, defaults());
      next = true;
    };
    const stop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    canvas.onpointerdown = (e) => {
      if (e.button !== 0) return;
      stop(e);
      canvas.focus({ preventScroll: true });
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add("turning");
    };
    canvas.onpointermove = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      adjust((drag.x - e.clientX) * 0.0085, (e.clientY - drag.y) * 0.0064);
      drag.x = e.clientX;
      drag.y = e.clientY;
    };
    canvas.onlostpointercapture = () => {
      drag = null;
      canvas.classList.remove("turning");
    };
    canvas.onwheel = (e) => {
      stop(e);
      adjust(0, 0, -Math.sign(e.deltaY) * 0.134);
    };
    canvas.ondblclick = reset;
    canvas.onkeydown = (e) => {
      const dir = {
        ArrowLeft: [-0.177],
        ArrowRight: [0.177],
        ArrowUp: [0, 0.126],
        ArrowDown: [0, -0.126],
        Equal: [0, 0, 0.15],
        Minus: [0, 0, -0.15],
      }[e.code];
      if (dir) {
        stop(e);
        adjust(...dir);
      } else if (e.code === "Digit0") {
        stop(e);
        reset();
      }
    };
    view.inspection = {
      scene,
      turn: (yaw) => adjust(yaw),
      magnify: (k) => adjust(0, 0, k * 0.126),
      resize: () => {
        fit();
        next = true;
      },
      detach: () => {
        stopped = true;
        cancelAnimationFrame(frame);
      },
      update: (packet) => {
        const sig = stamp({ tideworks: packet });
        settings = packet;
        if (sig !== signature) {
          const old = model;
          model = create(settings, true);
          scene.add(model);
          Art.release(old);
          signature = sig;
        }
        next = true;
      },
    };
    fit();
    render();
    frame = requestAnimationFrame(draw);
  }
  return { install, animate, stamp, defaults, create, preview };
})();
