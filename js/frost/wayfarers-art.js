"use strict";
// The walkers, animals and roadside keeper all live in the same metre
// coordinates as the campaign. Only the simulation advances the caravan.
Art.wayfarers = (() => {
  const { T, Form, pi, tau, alloy, hide, pelt, lit, chased } = Art;
  const { sin, cos, atan2, abs, min, max, hypot, floor } = Math;
  const W = FrostWayfarers;
  const sides = [-1, 1];
  const gold = alloy(0xe6b65d),
    copper = chased(0xb46e39),
    iron = alloy(0x33353e);
  const bronze = alloy(0x906138),
    brass = alloy(0xffda89),
    black = alloy(0x211e27);
  const tar = hide(0x341f1b),
    brown = hide(0x703819),
    thong = hide(0xb58c57);
  const cream = pelt(0xdfc68f);
  const silks = [pelt(0x276651), pelt(0xbd4926), pelt(0x643261)];
  const skin = [
    [Art.complexion(0xba805c), 0x775349, 0xb38d6b, 0x305c48, 0xf5c36b, 0x2b272a, 0x424b39, 1.01, 0.992],
    [Art.complexion(0xdd9b6e), 0x48242a, 0x8e5748, 0x903728, 0xd6b078, 0x472027, 0x455871, 1.035, 0.972],
    [Art.complexion(0xd9ab83), 0x241b2a, 0x67415c, 0x483755, 0xffcb78, 0x271d38, 0x355748, 0.984, 0.981],
  ];
  const craft = [4, 3, 5];
  const records = new WeakMap();
  const clamp = (n, a = 0, b = 1) => min(b, max(a, n));
  const wrap = (a) => atan2(sin(a), cos(a));
  function mount(parent, f, name, x = 0, y = 0, z = 0) {
    const group = f.bake();
    group.name = name;
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }

  // A folding map and an oilskin bedroll hang on the same joints as
  // the coat. The keeper instead wears a smaller leather compass pouch.
  function load(actor, id) {
    const f = new Form(),
      walker = id < 2;
    const y = walker ? 1.231 : 1.081;
    const w = walker ? 1 : 0.661;
    const depth = walker ? -0.214 : -0.174;
    f.turn(
      walker ? brown : tar,
      0,
      y,
      depth,
      [
        [-0.195, 0],
        [-0.19, 0.146],
        [-0.164, 0.191],
        [-0.086, 0.199],
        [0.115, 0.186],
        [0.165, 0.164],
        [0.176, 0.097],
        [0.178, 0],
      ],
      0.492,
      10,
    );
    f.turn(
      silks[id],
      0,
      y,
      depth,
      [
        [-0.017, 0.207],
        [0.002, 0.21],
        [0.113, 0.199],
        [0.17, 0.181],
        [0.198, 0.121],
        [0.206, 0],
      ],
      0.532,
      10,
    );
    for (const d of sides) {
      const x = d * 0.098;
      f.sweep(
        tar,
        [
          [x, y - 0.183, depth, 0.013],
          [x, y - 0.164, depth - 0.081, 0.012],
          [x, y + 0.008, depth - 0.108, 0.016],
          [x, y + 0.154, depth - 0.092, 0.014],
          [x, y + 0.201, depth - 0.029, 0.01],
          [x, y + 0.176, -0.08, 0.01],
        ],
        6,
      );
      f.box(gold, x, y - 0.044, depth - 0.102, 0.042, 0.045, 0.014);
      f.box(tar, x, y - 0.044, depth - 0.11, 0.029, 0.024, 0.009);
      if (walker) {
        f.sweep(
          brown,
          [
            [d * 0.146, 1.102, -0.131, 0.013],
            [d * 0.15, 1.378, -0.127, 0.015],
            [d * 0.139, 1.451, -0.06, 0.018],
            [d * 0.128, 1.462, 0.041, 0.016],
            [d * 0.107, 1.373, 0.141, 0.014],
            [d * 0.13, 1.278, 0.089, 0.011],
          ],
          6,
        );
        f.rod(tar, d * 0.134, 1.475, -0.234, 0.167, 0.031, 0.167, 0, 0, pi / 2);
        f.rod(silks[id], d * 0.213, 1.475, -0.234, 0.109, 0.009, 0.109, 0, 0, pi / 2);
        f.rod(cream, d * 0.219, 1.475, -0.234, 0.073, 0.01, 0.073, 0, 0, pi / 2);
      }
    }
    if (walker) f.rod(cream, 0, 1.475, -0.234, 0.153, 0.42, 0.153, 0, 0, pi / 2);
    f.hoop(gold, 0, y + 0.078, depth - 0.105, 0.044, 0.006, 0, 0, 0, 12);
    f.box(brass, 0, y + 0.078, depth - 0.11, 0.041, 0.041, 0.011, 0, 0, pi / 4);
    const bag = mount(actor.userData.coat, f, walker ? "商旅 · 油布行囊" : "守灯人 · 罗盘");
    if (!walker) {
      bag.position.set(0.074, (1 - w) * y, (1 - w) * depth);
      bag.scale.setScalar(w);
    }
  }

  // Brass frames are opaque whether the wick is lit or not. A separate
  // flame, glass and glow make the repaired state readable at a distance.
  function lantern(parent, x, y, z, scale, hue) {
    const f = new Form(),
      glass = new Form(),
      wick = new Form();
    f.hoop(bronze, 0, -0.041, 0, 0.044, 0.009, 0, 0, 0, 10);
    f.turn(
      copper,
      0,
      0,
      0,
      [
        [-0.162, 0.125],
        [-0.153, 0.145],
        [-0.137, 0.153],
        [-0.115, 0.092],
        [-0.082, 0.057],
        [-0.071, 0.039],
        [-0.073, 0],
      ],
      1,
      8,
    );
    f.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.493, 0],
        [-0.479, 0.034],
        [-0.449, 0.064],
        [-0.434, 0.128],
        [-0.418, 0.139],
        [-0.403, 0.11],
        [-0.401, 0],
      ],
      1,
      8,
    );
    for (const v of [-0.422, -0.151]) f.rod(gold, 0, v, 0, 0.283, 0.015, 0.283);
    for (let k = 0; k < 8; k++) {
      const a = (k * pi) / 4;
      const b = sin(a),
        c = cos(a);
      f.sweep(
        k % 2 ? gold : bronze,
        [
          [b * 0.096, -0.423, c * 0.096, 0.009],
          [b * 0.147, -0.278, c * 0.147, 0.011],
          [b * 0.124, -0.142, c * 0.124, 0.009],
        ],
        5,
      );
      f.rock(brass, b * 0.134, -0.273, c * 0.134, 0.022, 0.054, 0.022);
    }
    const dome = [
      [-0.417, 0.092],
      [-0.388, 0.104],
      [-0.293, 0.128],
      [-0.166, 0.113],
      [-0.145, 0.086],
    ];
    glass.turn(alloy(0x314455), 0, 0, 0, dome, 1, 8);
    wick.turn(lit(hue), 0, 0, 0, dome, 1, 8);
    const aura = wick.glow(0, -0.272, 0, hue, 1.55, 0.63);
    const hot = wick.glow(0, -0.282, 0, 0xffdfa1, 0.631, 0.71);
    const root = mount(parent, f, "提梁风灯", x, y, z);
    root.scale.setScalar(scale);
    const dark = mount(root, glass, "熄灯");
    const bright = mount(root, wick, "灯芯");
    return (t, on, motion) => {
      dark.visible = !on;
      bright.visible = on;
      root.rotation.z = motion * (0.037 * sin(t * 1.77) + 0.058 * sin(t * 4.52));
      root.rotation.x = motion * 0.064 * cos(t * 2.71);
      aura.material.opacity = 0.577 + motion * (0.096 * sin(t * 5.56) + 0.052 * cos(t * 7.17));
      hot.material.opacity = 0.73 + motion * 0.074 * cos(t * 8.114);
    };
  }

  // A loop carries the same wheel distances, gait clock and hoof targets
  // as a supply run in the city. The outer hoop supports a swing lamp.
  function wagon(root, id, fine) {
    const cart = new T.Group();
    root.add(cart);
    cart.name = id ? "白檀 · 东路驴车" : "温樵 · 西路驴车";
    const rig = Art.graintrain.team(cart, { kind: id ? 1 : 6, amount: 2 }, W.roads[id], fine);
    const f = new Form();
    for (const d of sides) {
      const x = d * 0.314;
      f.sweep(
        brown,
        [
          [x, 0.486, -0.316, 0.031],
          [x, 0.867, -0.316, 0.028],
          [x, 0.979, -0.306, 0.025],
          [d * 0.249, 1.062, -0.289, 0.021],
          [d * 0.133, 1.129, -0.276, 0.019],
          [0, 1.149, -0.272, 0.017],
        ],
        8,
      );
      for (const h of [0.556, 0.644, 0.872, 0.958]) f.rod(gold, x, h, -0.315, 0.067, 0.022, 0.067);
      f.sweep(
        thong,
        [
          [x, 0.93, -0.316, 0.011],
          [x, 0.729, 0.004, 0.008],
          [x, 0.565, 0.314, 0.01],
        ],
        5,
      );
      f.hoop(brass, d * 0.172, 1.098, -0.294, 0.033, 0.007, 0, 0, 0, 10);
    }
    f.sweep(
      iron,
      [
        [-0.314, 0.624, -0.316, 0.016],
        [-0.348, 1.092, -0.32, 0.021],
        [-0.368, 1.237, -0.32, 0.024],
        [-0.438, 1.3, -0.32, 0.02],
        [-0.542, 1.289, -0.32, 0.018],
        [-0.574, 1.237, -0.32, 0.012],
        [-0.55, 1.208, -0.32, 0.01],
      ],
      7,
    );
    f.rod(gold, -0.342, 1.044, -0.32, 0.061, 0.041, 0.061);
    f.rod(tar, 0, 1.144, -0.273, 0.046, 0.421, 0.046, 0, 0, pi / 2);
    f.rod(silks[id], 0, 1.144, -0.273, 0.083, 0.296, 0.083, 0, 0, pi / 2);
    f.box(silks[id], 0, 1.036, -0.313, 0.276, 0.195, 0.035);
    f.box(silks[id], 0, 0.95, -0.313, 0.189, 0.189, 0.031, 0, 0, pi / 4);
    f.hoop(gold, 0, 1.006, -0.336, 0.071, 0.009, 0, 0, 0, 10);
    f.rock(brass, 0, 1.006, -0.342, 0.049, 0.121, 0.022);
    mount(cart, f, "车蓬 · 双扣彩幡");
    const light = lantern(cart, -0.551, 1.232, -0.317, 0.72, id ? 0xff8941 : 0x79e6b7);
    return { cart, rig, light };
  }

  function milestone(root, p) {
    const { oak, granite, pine, post } = Art.townKit;
    const f = new Form();
    f.turn(
      granite,
      0,
      0,
      0,
      [
        [0, 0.389],
        [0.074, 0.384],
        [0.113, 0.309],
        [0.281, 0.261],
        [0.311, 0.278],
        [0.347, 0.278],
        [0.375, 0.214],
        [0.378, 0],
      ],
      1,
      8,
    );
    f.turn(
      post,
      0,
      0,
      0,
      [
        [0.347, 0.162],
        [0.42, 0.171],
        [0.504, 0.146],
        [1.79, 0.082],
        [2.102, 0.105],
        [2.891, 0.074],
        [2.924, 0.062],
        [2.924, 0],
      ],
      1,
      10,
    );
    for (const [y, d] of [
      [0.413, 0.351],
      [0.535, 0.318],
      [1.79, 0.192],
      [2.296, 0.215],
      [2.701, 0.183],
    ]) {
      f.rod(iron, 0, y, 0, d, 0.091, d);
      for (const sign of sides) f.rod(bronze, 0, y + sign * 0.038, 0, d + 0.017, 0.016, d + 0.017);
    }
    // The crook leaves an open silhouette above the wick. Its inside
    // rim and finials stay readable even against the dark pine ridge.
    f.sweep(
      iron,
      [
        [0, 2.271, 0, 0.061],
        [0.148, 2.326, 0, 0.048],
        [0.251, 2.569, 0, 0.047],
        [0.379, 2.773, 0, 0.046],
        [0.537, 2.832, 0, 0.04],
        [0.72, 2.814, 0, 0.031],
        [0.814, 2.717, 0, 0.024],
        [0.786, 2.631, 0, 0.021],
        [0.721, 2.634, 0, 0.014],
      ],
      9,
    );
    f.sweep(
      gold,
      [
        [0.015, 2.697, 0, 0.031],
        [0.171, 2.721, 0, 0.027],
        [0.297, 2.862, 0, 0.024],
        [0.556, 2.942, 0, 0.021],
        [0.932, 2.953, 0, 0.018],
        [1.097, 3.079, 0, 0.005],
      ],
      8,
    );
    f.hoop(gold, 0.748, 2.606, 0, 0.048, 0.012, 0, pi / 2);
    f.rod(bronze, 0, 2.931, 0, 0.219, 0.098, 0.219);
    f.turn(
      gold,
      0,
      3.098,
      0,
      [
        [-0.154, 0.048],
        [-0.067, 0.114],
        [0.078, 0.063],
        [0.229, 0],
      ],
      1,
      6,
    );
    for (const d of sides) {
      f.box(oak, -0.143, 1.52, d * 0.141, 0.758, 0.201, 0.073, 0, 0, -0.06);
      f.box(copper, -0.146, 1.46, d * 0.189, 0.695, 0.017, 0.021, 0, 0, -0.06);
      f.box(brass, -0.181, 1.545, d * 0.19, 0.436, 0.021, 0.022, 0, 0, -0.06);
      for (const sign of sides)
        f.box(brass, -0.375, 1.561 + sign * 0.029, d * 0.187, 0.107, 0.028, 0.032, 0, 0, sign * 0.543);
      f.rod(iron, 0, 1.546, d * 0.196, 0.071, 0.022, 0.071, pi / 2);
    }
    const shade = Art.shadow(2.41, 1.67, 0.708);
    f.group.add(shade);
    // Pegs and a low windbreak mark the old keeper's station.
    for (const d of sides) {
      f.box(post, -0.275, 0.247, 0.27 * d, 0.106, 0.5, 0.106);
      f.box(bronze, -0.275, 0.488, 0.27 * d, 0.123, 0.057, 0.123);
    }
    for (let i = 0; i < 3; i++) f.box(pine, -0.297, 0.131 + 0.124 * i, 0, 0.069, 0.112, 0.591);
    const postNode = mount(root, f, "北门外 · 野灯", p.x - 1.441, 0, p.z - 0.742);
    postNode.rotation.y = -0.436;
    const light = lantern(postNode, 0.747, 2.606, 0, 1.62, 0xffb048);
    const chimes = new Form();
    chimes.sweep(
      iron,
      [
        [0, 2.67, 0, 0.029],
        [-0.166, 2.754, 0, 0.023],
        [-0.366, 2.78, 0, 0.026],
        [-0.525, 2.72, 0, 0.022],
        [-0.591, 2.61, 0, 0.009],
      ],
      7,
    );
    for (let i = 0; i < 4; i++) {
      const x = -0.544 + i * 0.106,
        h = 0.247 + i * 0.083;
      chimes.rod(thong, x, 2.592, 0, 0.011, 0.266, 0.011);
      chimes.turn(
        i % 2 ? gold : copper,
        x,
        2.49,
        0,
        [
          [-h, 0.032],
          [-h, 0.041],
          [-h + 0.04, 0.032],
          [-0.041, 0.031],
          [-0.019, 0.023],
          [0, 0.018],
        ],
        1,
        8,
      );
      chimes.rock(brass, x, 2.443 - h, 0, 0.044, 0.078, 0.044);
    }
    const chime = mount(postNode, chimes, "听潮 · 铜哨");
    const stove = new Form();
    stove.turn(
      iron,
      0,
      0,
      0,
      [
        [0.044, 0.111],
        [0.108, 0.197],
        [0.21, 0.196],
        [0.384, 0.269],
        [0.419, 0.254],
        [0.415, 0.232],
        [0.34, 0.199],
        [0.318, 0],
      ],
      1,
      10,
    );
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      stove.rock(lit(j % 2 ? 0xff622e : 0xffb949), 0.096 * sin(a), 0.399, 0.096 * cos(a), 0.124, 0.121, 0.11);
      stove.rod(bronze, 0.181 * sin(a), 0.096, 0.181 * cos(a), 0.053, 0.218, 0.053);
    }
    stove.hoop(brass, 0, 0.36, 0, 0.263, 0.014, pi / 2);
    const fire = stove.glow(0, 0.438, 0, 0xff8d42, 1.432, 0.7);
    const hearth = mount(postNode, stove, "归巢 · 暖炉", 0.56, 0, -0.161);
    return { postNode, light, chime, hearth, fire };
  }

  // Hide the part that would be between the camera and the player's
  // chest. This works in overhead and follow cameras, and never changes
  // movement or a conversation target.
  function masks(view, x, z, radius, height) {
    // In flight the camera never drops to wagon height. A parked rider
    // on the other bank must not punch a hole through the procession.
    if (view.game.range?.scout) return false;
    const h = view.game.h,
      eye = view.camera.position;
    const dx = eye.x - h.x,
      dz = eye.z - h.z;
    const u = x - h.x,
      v = z - h.z;
    const k = clamp((dx * u + dz * v) / max(0.01, dx * dx + dz * dz));
    const y = 1.06 + k * (eye.y - 1.06);
    return y < height && (u - dx * k) ** 2 + (v - dz * k) ** 2 < radius * radius;
  }
  function positionCart(view, p, row, t, steady) {
    const m = p.haul;
    const { cart, light, rig } = row.wagon;
    const u = sin(m.yaw),
      v = cos(m.yaw);
    cart.position.set(m.x, 0.014, m.z);
    cart.rotation.y = m.yaw;
    cart.visible =
      !masks(view, m.x, m.z, 0.59, 1.423) &&
      !masks(view, m.x + u * 0.823, m.z + v * 0.823, 0.431, 1.128) &&
      !masks(view, m.x + u * 1.426, m.z + v * 1.426, 0.382, 1.237);
    if (!cart.visible) return;
    rig.pose(m, steady);
    light(t, true, steady ? 0 : 0.29 + clamp(m.walk) * 0.77);
  }
  function dress(p, root, fine) {
    const person = Art.neighbor(craft[p.id], skin[p.id], false, true);
    person.name = p.name;
    load(person, p.id);
    root.add(person);
    const values = {
      person,
      wagon: p.haul ? wagon(root, p.id, fine) : null,
      lamp: p.haul ? null : milestone(root, p),
      phase: p.id * 2.11,
      time: -1,
      yaw: p.yaw,
      stride: 0,
      waved: 0,
      wave: 0,
      walked: p.walked,
    };
    return values;
  }
  function animate(view, row, p, t, distance, steady) {
    const { person } = row;
    const h = view.game.h;
    const dt = row.time < 0 ? 0 : min(0.166, max(0, t - row.time));
    const approach = clamp((6.124 - distance) * 0.715);
    const face = atan2(h.x - p.x, h.z - p.z);
    const turn = wrap(face - p.yaw);
    const desired = p.yaw + turn * approach;
    const delta = wrap(desired - row.yaw);
    const spin = row.time < 0 ? delta : clamp(delta * (1 - Math.exp(-8.8 * dt)), -3.16 * dt, 3.16 * dt);
    row.yaw += spin;
    const watching = wrap(face - row.yaw);
    const near = distance < 5.02;
    // A single greeting on arrival, a nod when the parcel changes
    // hands. Wind and the animal keep moving during an idle glance.
    if (!near) row.waved = 0;
    else if (abs(watching) < 1.21) row.waved += dt;
    const hello = near && row.waved < 1.478 && abs(watching) < 1.21 && distance > 1.11;
    row.wave += (Number(hello) - row.wave) * min(1, dt * 5.11);
    const move = p.walked - row.walked;
    const pivot = dt ? min(0.42, (abs(spin) * 0.117) / dt) : 0;
    const pace = p.speed ? clamp(0.217 + p.speed * 0.751) : pivot;
    row.stride += (pace - row.stride) * (row.time < 0 ? 1 : min(1, dt * 10.75));
    const step = 1.094 * person.scale.y * Art.neighbor.stepReach[craft[p.id]];
    if (move > 0) row.phase += (tau * move) / (step * max(0.33, row.stride));
    else if (pivot) row.phase += abs(spin) * 2.163;
    row.time = t;
    row.walked = p.walked;
    person.position.set(p.x, 0.009, p.z);
    person.rotation.y = row.yaw;
    person.visible = !masks(view, p.x, p.z, 0.477, 1.927);
    if (person.visible) {
      const handover = p.hail ? 0.47 * sin(pi * clamp(p.hail / 1.73)) : 0;
      person.userData.champion = distance < 6;
      person.userData.stride(
        t,
        row.phase + pi / 2,
        row.stride,
        clamp(watching, -1, 1) * approach,
        steady ? 0 : row.wave,
        handover,
      );
    }
    if (p.haul) positionCart(view, p, row, t, steady);
    else {
      const { postNode, light, chime, hearth, fire } = row.lamp;
      const { x, z } = postNode.position;
      const { trips } = view.game.s.wayfarers;
      postNode.visible = !masks(view, x, z, 0.522, 3.341) && !masks(view, x + 0.65, z + 0.356, 0.344, 2.894);
      chime.visible = trips >= 2;
      hearth.visible = trips >= 3;
      fire.material.opacity = steady ? 0.71 : 0.719 + 0.111 * sin(8.1 * t) + 0.056 * cos(13 * t);
      light(t, trips > 0, steady ? 0 : 0.47);
    }
  }
  function build(view) {
    const group = new T.Group();
    group.name = "野灯 · 两路行旅";
    const rows = W.list(view.game).map((p) => {
      const root = new T.Group();
      root.name = "行旅 · " + p.name;
      group.add(root);
      return { root, frame: -1, rig: null };
    });
    records.set(group, rows);
    return group;
  }
  function step(view, group, dt) {
    const g = view.game,
      c = g.range?.convoy;
    const rows = records.get(group);
    if (!c || !rows) return;
    const coarse = view.quality === "fast" || (view.software && view.quality !== "fine");
    const steady = view.feedback === false;
    const scout = g.range.scout,
      focus = scout || g.h;
    // Use the slant range for detail and animation rate, so a pass high
    // over the carts never requests a close portrait's animation budget.
    const reach = scout ? (coarse ? 58 : 69) : coarse ? 32 : 45;
    for (const p of c.actors) {
      const row = rows[p.id];
      const d = hypot(p.x - focus.x, p.z - focus.z, scout?.y || 0);
      const was = row.root.visible;
      row.root.visible = d <= reach;
      if (!row.root.visible) continue;
      if (!row.rig) row.rig = dress(p, row.root, !coarse);
      if (!was) {
        row.rig.walked = p.walked;
        row.rig.time = -1;
      }
      const rate = d < 11 ? (coarse ? 32 : 72) : d < 22 ? (coarse ? 16 : 32) : coarse ? 9 : 17;
      const frame = floor(c.time * rate);
      if (was && row.aloft === !!scout && frame === row.frame && d > 8 && dt > 0) continue;
      row.frame = frame;
      row.aloft = !!scout;
      // Faces and greetings still respond only to the physical rider.
      const visitor = scout ? hypot(p.x - g.h.x, p.z - g.h.z) : d;
      animate(view, row.rig, p, c.time, visitor, steady);
    }
  }
  return { build, step };
})();
