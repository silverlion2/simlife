"use strict";
// Three independent skeletons. A rigid palette merges the hide, etched trim,
// eyes and moving limbs into one actor draw. Local coordinates face +Z.
Art.creature = (() => {
  const { T, Form, alloy, chased, lacquer, lit, pi, tau } = Art,
    { mount, leaf, chain, brooch } = Art.craft;
  const sides = [-1, 1],
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const black = 0x100f17,
    ivory = 0xffe9be;
  const bronze = alloy(0x92613a),
    gold = alloy(0xe4ad57),
    pale = alloy(0xffdf98);
  const attach = (parent, x = 0, y = 0, z = 0) => {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  };
  // A tapered, keeled tuft/feather in an arbitrary plane. The root shares a
  // shadow, while the two halves of the blade reflect different directions.
  function tuft(f, dark, light, a, b, spread, width, rise = 0.38, k = 0.46) {
    const line = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const side = new T.Vector3().fromArray(spread);
    side.addScaledVector(line, -side.dot(line)).normalize();
    const normal = line.clone().cross(side).normalize();
    const mid = new T.Vector3().fromArray(a).lerp(new T.Vector3().fromArray(b), k);
    const left = mid.clone().addScaledVector(side, width).toArray();
    const right = mid.clone().addScaledVector(side, -width).toArray();
    const ridge = mid
      .clone()
      .addScaledVector(normal, width * rise)
      .toArray();
    const back = mid
      .clone()
      .addScaledVector(normal, -width * rise * 0.681)
      .toArray();
    for (const [center, l, r] of [
      [ridge, left, right],
      [back, right, left],
    ]) {
      f.face(dark, [a, center, l], undefined, [0.54, 0.93, 0.82]);
      f.face(light, [b, l, center], undefined, [1, 0.87, 1]);
      f.face(light, [a, r, center], undefined, [0.43, 0.89, 0.96]);
      f.face(dark, [b, center, r], undefined, [1, 0.92, 0.87]);
    }
  }
  function canine(actor, studio) {
    const body = attach(actor),
      spine = new Form(),
      neck = new Form(),
      face = new Form(),
      jaw = new Form();
    const coat = 0x403b36,
      coal = 0x23222a,
      rust = 0x875438,
      mink = 0xb18457,
      cream = 0xead7ac,
      bone = 0xe7c287,
      moss = 0x42725a,
      wild = 0x9dff70;
    const collar = chased(0x937035),
      bark = 0x60402e;
    spine.turn(
      coal,
      0,
      0,
      0,
      [
        [-0.852, 0.04],
        [-0.73, 0.27],
        [-0.537, 0.354],
        [-0.346, 0.328],
        [-0.171, 0.286],
        [0.128, 0.344],
        [0.391, 0.386],
        [0.542, 0.355],
        [0.741, 0.27],
        [0.84, 0.081],
      ],
      1.26,
      14,
      pi / 2,
    );
    spine.orb(coat, 0, 0.096, -0.051, 0.618, 0.655, 1.537, 0.043);
    spine.orb(cream, 0, -0.139, 0.531, 0.566, 0.623, 0.643);
    spine.orb(rust, 0, 0.156, 0.398, 0.778, 0.676, 0.823);
    for (const d of sides) {
      // Lapped saddle scales. Gold clasps follow the slope of the back.
      for (let j = 0; j < 4; j++) {
        const z = 0.278 - 0.196 * j,
          y = 0.321 - 0.034 * j;
        tuft(
          spine,
          chased(0x223e3f),
          alloy(0x4d7770),
          [0, y + 0.11, z + 0.123],
          [d * 0.381, y - 0.184, z - 0.237],
          [0, 0, 1],
          0.167,
          0.42,
          0.52,
        );
        spine.sweep(
          gold,
          [
            [d * 0.046, y + 0.116, z + 0.128, 0.019],
            [d * 0.241, y + 0.062, z + 0.023, 0.02],
            [d * 0.353, y - 0.134, z - 0.157, 0.008],
          ],
          6,
        );
        spine.rock(pale, d * 0.317, y - 0.048, z - 0.053, 0.047, 0.051, 0.056);
      }
      for (let j = 0; j < 8; j++) {
        const z = 0.36 - j * 0.135;
        tuft(
          spine,
          j % 3 ? coat : bark,
          j % 3 ? rust : mink,
          [d * 0.233, 0.09, z + 0.213],
          [d * (0.332 + Math.sin(j * 1.143) * 0.041), -0.156, z - 0.101],
          [0, 0, 1],
          0.124,
          0.56,
        );
      }
    }
    for (let j = 0; j < 10; j++) {
      const z = 0.467 - 0.123 * j,
        y = 0.458 - 0.019 * j;
      spine.sweep(
        j % 2 ? coat : coal,
        [
          [0, y - 0.145, z, 0.092],
          [0, y + 0.051, z - 0.057, 0.069],
          [0, y + 0.151, z - 0.192, 0.003],
        ],
        5,
      );
    }
    mount(body, spine);
    neck.orb(coat, 0, 0.018, 0.046, 0.836, 0.981, 0.841, -0.351);
    const rand = Art.random(79);
    for (let layer = 0; layer < 3; layer++) {
      const n = layer === 1 ? 19 : 16;
      for (let j = 0; j < n; j++) {
        const a = ((j + layer * 0.417) * tau) / n,
          x = Math.sin(a),
          y = Math.cos(a);
        const r = 0.535 - 0.034 * layer + rand() * 0.102;
        const snowy = y < -0.467,
          fur = snowy ? mink : y > 0.36 ? coal : rust;
        tuft(
          neck,
          fur,
          snowy ? cream : j % 3 ? (y > 0.53 ? bark : mink) : coat,
          [x * 0.263, y * 0.332, 0.317 + layer * 0.083],
          [x * r, y * (r + 0.038) + (layer - 1) * 0.082, -0.352 + layer * 0.214 - rand() * 0.137],
          [y, -x, 0],
          0.136 - layer * 0.011,
          0.78,
          0.54,
        );
      }
    }
    const throat = mount(body, neck, 0, 0.211, 0.426);
    const armor = new Form();
    armor.hoop(collar, 0, 0.011, 0.066, 0.501, 0.059, -0.568, 0, 0, 24);
    for (const q of [-1, 1])
      armor.hoop(pale, 0, 0.011 + q * 0.024, 0.066 + q * 0.041, 0.533, 0.014, -0.568, 0, 0, 24);
    for (const d of sides) {
      for (let j = 0; j < 4; j++) {
        const a = 0.283 + 0.381 * j;
        const x = d * Math.sin(a) * 0.559,
          y = 0.011 - Math.cos(a) * 0.462,
          z = 0.066 + Math.cos(a) * 0.293;
        armor.rock(gold, x, y, z, 0.094, 0.12, 0.088, 0.18, 0, 0.33);
      }
      chain(armor, gold, [d * 0.509, 0.124, 0.081], [0, -0.427, 0.462], 0.15, 0.018, 9);
    }
    brooch(armor, bronze, wild, 0, -0.427, 0.462, 0.118);
    mount(throat, armor);
    Art.plates.wolf(actor, throat);
    actor.userData.tack = body;
    face.orb(coat, 0, 0.051, 0.019, 0.714, 0.679, 0.667, -0.079);
    face.orb(rust, 0, 0.038, 0.076, 0.58, 0.496, 0.692, -0.231);
    face.orb(coal, 0, -0.086, 0.372, 0.342, 0.209, 0.574, -0.097);
    face.orb(cream, 0, -0.102, 0.436, 0.353, 0.19, 0.451);
    face.rock(black, 0, -0.034, 0.643, 0.276, 0.142, 0.144);
    face.orb(0x302a28, 0, -0.017, 0.624, 0.237, 0.079, 0.14);
    jaw.orb(0x361d22, 0, 0, 0.219, 0.299, 0.104, 0.497);
    jaw.orb(cream, 0, -0.049, 0.194, 0.293, 0.123, 0.534);
    jaw.orb(0xa54c42, 0, 0.044, 0.248, 0.211, 0.044, 0.27);
    for (const d of sides) {
      // Broad cheeks, a swept eye, fluted ears and a bifurcated antler rack.
      for (let j = 0; j < 4; j++) {
        const x = d * (0.121 + j * 0.037);
        tuft(
          face,
          j < 1 ? cream : rust,
          j < 1 ? ivory : j === 3 ? coat : mink,
          [x, -0.095 + j * 0.067, 0.309 - j * 0.021],
          [d * (0.306 + j * 0.063), -0.324 + j * 0.107, -0.061 - j * 0.034],
          [0, 1, 0],
          0.108,
          0.8,
        );
      }
      face.orb(coal, d * 0.16, 0.071, 0.309, 0.238, 0.132, 0.128, -0.23, d * 0.52, d * 0.313);
      face.orb(lit(wild), d * 0.167, 0.063, 0.359, 0.137, 0.053, 0.073, -0.31, d * 0.45, d * 0.35);
      face.rock(black, d * 0.164, 0.065, 0.396, 0.017, 0.048, 0.023, 0, d * 0.19, 0);
      face.sweep(
        cream,
        [
          [d * 0.065, 0.079, 0.4, 0.029],
          [d * 0.161, 0.129, 0.357, 0.041],
          [d * 0.294, 0.171, 0.274, 0.001],
        ],
        6,
      );
      face.sweep(
        coal,
        [
          [d * 0.153, 0.036, 0.366, 0.021],
          [d * 0.25, -0.045, 0.331, 0.021],
          [d * 0.321, -0.081, 0.186, 0.006],
        ],
        6,
      );
      face.orb(0x342624, d * 0.091, -0.045, 0.685, 0.047, 0.043, 0.047);
      face.glow(d * 0.167, 0.067, 0.41, wild, 0.269, 0.77);
      for (let j = 0; j < 4; j++) {
        face.tip(
          ivory,
          d * (0.128 - 0.011 * j),
          -0.181,
          0.331 + 0.067 * j,
          0.045,
          j === 3 ? 0.161 : 0.073,
          0.051,
          pi - 0.131,
        );
        jaw.tip(bone, d * 0.105, 0.05, 0.193 + 0.065 * j, 0.033, j === 3 ? 0.103 : 0.069, 0.036, 0.17);
      }
      const ear = new Form();
      tuft(
        ear,
        coal,
        coat,
        [-d * 0.041, -0.174, 0.043],
        [d * 0.218, 0.406, -0.125],
        [1, 0, 0],
        0.151,
        0.749,
        0.401,
      );
      tuft(ear, rust, mink, [0, -0.098, 0.123], [d * 0.2, 0.362, -0.074], [1, 0, 0], 0.093, 0.55, 0.444);
      ear.hoop(gold, d * 0.135, 0.13, 0.018, 0.066, 0.012, 0.051, pi / 3, 0, 10);
      mount(face.group, ear, d * 0.233, 0.222, -0.103);
      const horn = [
        [d * 0.126, 0.213, 0.012, 0.083],
        [d * 0.2, 0.353, 0.053, 0.069],
        [d * 0.377, 0.516, 0.003, 0.048],
        [d * 0.531, 0.703, -0.151, 0.037],
        [d * 0.681, 0.862, -0.19, 0.001],
      ];
      face.sweep(bone, horn, 9);
      face.sweep(
        cream,
        [
          [d * 0.289, 0.44, 0.027, 0.049],
          [d * 0.27, 0.616, 0.129, 0.029],
          [d * 0.304, 0.815, 0.099, 0.002],
        ],
        7,
      );
      face.sweep(
        mink,
        [
          [d * 0.44, 0.589, -0.059, 0.044],
          [d * 0.638, 0.58, 0.047, 0.028],
          [d * 0.766, 0.659, 0.097, 0.003],
        ],
        6,
      );
      face.sweep(
        bone,
        [
          [d * 0.551, 0.729, -0.155, 0.033],
          [d * 0.515, 0.829, -0.162, 0.024],
          [d * 0.568, 0.963, -0.223, 0.001],
        ],
        7,
      );
      for (let j = 1; j < 4; j++) {
        const [x, y, z, r] = horn[j];
        face.hoop(j === 2 ? gold : bronze, x, y, z, r + 0.004, 0.011, pi / 2, 0.03, -d * 0.716, 10);
        if (j > 1) leaf(face, moss, 0x94bc64, [x, y, z], [x + d * 0.114, y + 0.098, z + 0.109], 0.051);
      }
      leaf(face, bronze, gold, [d * 0.301, 0.161, 0.25], [d * 0.017, 0.163, 0.367], 0.05);
      leaf(face, alloy(0x294841), gold, [d * 0.196, 0.332, 0.057], [d * 0.016, 0.151, 0.341], 0.084);
      for (let j = 0; j < 3; j++)
        face.rock(pale, d * (0.154 + j * 0.043), 0.18 + j * 0.009, 0.335 - j * 0.029, 0.026, 0.032, 0.027);
    }
    brooch(face, gold, wild, 0, 0.198, 0.334, 0.064);
    face.sweep(
      gold,
      [
        [0, 0.23, 0.317, 0.036],
        [0, 0.131, 0.36, 0.021],
        [0, 0.01, 0.521, 0.006],
      ],
      7,
    );
    const head = mount(throat, face, 0, 0.177, 0.326);
    const mouth = mount(head, jaw, 0, -0.172, 0.153);
    const tail = [];
    let node = body;
    for (let j = 0; j < 5; j++) {
      const f = new Form(),
        w = [0.137, 0.17, 0.188, 0.129, 0.063][j],
        tip = j === 4;
      f.sweep(
        tip ? cream : coal,
        [
          [0, 0, 0.058, w * 0.76],
          [0, 0, -0.126, w],
          [0, 0, -0.266, w * (tip ? 0.02 : 0.79)],
        ],
        9,
      );
      for (let i = 0; i < 7; i++) {
        const a = ((i + j * 0.46) * tau) / 7,
          x = Math.sin(a),
          y = Math.cos(a);
        tuft(
          f,
          tip ? cream : j % 2 ? coat : coal,
          tip ? ivory : y < -0.34 ? mink : rust,
          [x * w * 0.65, y * w * 0.65, 0.05],
          [x * w * 1.23, y * w * 1.26, -0.327],
          [y, -x, 0],
          w * 0.55,
          0.63,
          0.44,
        );
      }
      node = mount(node, f, 0, j ? 0 : 0.067, j ? -0.219 : -0.649);
      tail.push(node);
    }
    const legs = [];
    for (const front of [true, false])
      for (const d of sides) {
        const upper = new Form(),
          lower = new Form(),
          paw = new Form();
        const high = front ? 0.456 : 0.481,
          low = front ? 0.406 : 0.382,
          ankle = front ? 0.142 : 0.191;
        const color = front ? rust : coat;
        upper.orb(color, 0, -0.055, 0.009, 0.318, 0.557, front ? 0.329 : 0.461, front ? 0.091 : -0.291);
        upper.sweep(
          color,
          [
            [0, -0.074, 0, 0.139],
            [0, -high * 0.689, 0, 0.115],
            [0, -high, 0, 0.087],
          ],
          8,
        );
        upper.rock(mink, 0, -high + 0.049, 0.008, 0.193, 0.191, 0.212);
        lower.sweep(
          front ? mink : rust,
          [
            [0, 0, 0, 0.09],
            [0, -low * 0.39, 0, 0.092],
            [0, -low * 0.81, 0, 0.051],
            [0, -low, 0, 0.067],
          ],
          9,
        );
        lower.turn(
          chased(0x875831),
          0,
          -low * 0.526,
          0,
          [
            [-0.097, 0.078],
            [-0.091, 0.085],
            [0.081, 0.103],
            [0.112, 0.105],
          ],
          1,
          9,
        );
        const cuff = new Form();
        cuff.sweep(
          coat,
          [
            [0, 0.08, 0, 0.084],
            [0, -0.017, 0, 0.086],
            [0, -ankle, 0, 0.067],
          ],
          8,
        );
        cuff.sweep(
          cream,
          [
            [0, -ankle * 0.642, 0, 0.079],
            [0, -ankle, 0, 0.076],
          ],
          8,
        );
        for (let i = 0; i < 3; i++) {
          const y = -0.06 * i;
          tuft(lower, mink, cream, [0, y, -0.062], [0.022, y - 0.131, -0.202], [1, 0, 0], 0.066, 0.66);
          lower.rock(gold, d * 0.089, -low * 0.31 + y, 0.031, 0.042, 0.044, 0.044);
        }
        for (const y of [-0.098, 0.076])
          lower.hoop(gold, 0, -low * 0.566 + y, 0, 0.095, 0.012, pi / 2, 0, 0, 10);
        if (front) {
          upper.orb(chased(0x315046), d * 0.115, 0.025, 0, 0.276, 0.399, 0.471);
          upper.hoop(bronze, d * 0.21, 0.055, 0, 0.146, 0.033, 0, pi / 2, 0, 12);
          upper.rock(lit(0x8edc67), d * 0.264, 0.051, 0, 0.056, 0.112, 0.112);
        }
        paw.orb(cream, 0, -0.012, 0.044, 0.211, 0.145, 0.28);
        for (let j = -1; j <= 1; j++) {
          paw.orb(mink, j * 0.07, -0.039, 0.127, 0.082, 0.096, 0.114);
          paw.sweep(
            black,
            [
              [j * 0.069, -0.028, 0.152, 0.027],
              [j * 0.074, -0.045, 0.19, 0.021],
              [j * 0.079, -0.084, 0.218, 0.001],
            ],
            6,
          );
        }
        const a = mount(actor, upper, d * (front ? 0.263 : 0.228), 0, front ? 0.433 : -0.505),
          b = mount(a, lower, 0, -high, 0),
          c = mount(b, cuff, 0, -low, 0),
          foot = mount(c, paw, 0, -ankle, 0);
        legs.push({ d, front, high, low, ankle, a, b, c, foot });
      }
    return ({ unit, t, pre, burst, progress, m, buckle, run, fall, side }) => {
      const leap = Math.sin(progress * pi),
        gait = unit.walk || 0;
      const h =
        1.034 - 0.266 * pre + 0.36 * leap - 0.237 * buckle + 0.051 * Math.sin(gait * 2) * run - 0.626 * fall;
      const nose = 0.147 * pre + Math.sin(progress * tau) * -0.283 + 0.113 * m.along + 0.12 * buckle;
      body.position.set(0, h, -0.088 * pre + 0.076 * burst);
      body.rotation.set(
        nose,
        0.076 * run * Math.sin(gait) + 0.164 * m.twist,
        side * 1.132 * fall - 0.226 * m.side,
      );
      throat.rotation.set(
        -0.163 * pre + 0.121 * Math.sin(gait) * run - 0.141 * leap - 0.238 * m.along + 0.49 * fall,
        m.twist * 0.24,
        0.213 * m.side,
      );
      head.rotation.set(
        0.132 + 0.041 * Math.sin(t * 3.91) - 0.351 * burst + 0.104 * m.along,
        -0.089 * Math.sin(t * 1.61) + 0.275 * m.twist,
        -0.159 * m.side,
      );
      mouth.rotation.x = 0.066 + 0.019 * Math.cos(t * 5.28) + 0.266 * pre + 0.57 * burst + 0.147 * m.k;
      tail.forEach((joint, j) => {
        joint.rotation.set(
          j ? -0.112 + 0.154 * Math.cos(t * 4 + j) : -0.42 + 0.654 * pre + 0.25 * leap,
          0.211 * Math.sin(t * 2.01 - j * 0.536) + 0.13 * run * Math.sin(gait - j * 0.61) + 0.139 * m.side,
          0,
        );
      });
      // Two-link inverse kinematics. Keep the diagonal pair in stance planted
      // while the opposite paws clear the ground and advance to the next step.
      for (const l of legs) {
        const { a, b, c, foot, front, d, high, low, ankle } = l;
        const f = front ? 1 : -1;
        const phase = gait + (f * d > 0 ? pi : 0),
          lift = Math.max(0, Math.sin(phase)) * run;
        const y = h - 0.153 * f * nose + (front ? 0 : -0.026) + side * fall * d * 0.117;
        a.position.y = y;
        a.position.z = (front ? 0.433 : -0.505) + body.position.z;
        const tilt = front ? -0.083 : -0.319;
        const z =
          (front ? 0.097 : -0.067) +
          0.229 * Math.cos(phase) * run +
          f * 0.448 * leap +
          f * 0.133 * pre -
          0.138 * fall;
        const down = y - 0.091 - ankle * Math.cos(tilt) - 0.185 * lift - 0.512 * leap - 0.128 * fall;
        const dist = clamp(Math.hypot(z, down), 0.193, high + low - 0.005);
        const flex = Math.acos(clamp((high * high + low * low - dist * dist) / (2 * high * low), -1, 1));
        const shoulder = Math.acos(clamp((dist * dist + high * high - low * low) / (2 * high * dist), -1, 1));
        a.rotation.set(
          -Math.atan2(z, down) + f * shoulder,
          0,
          d * (0.027 + 0.125 * pre + 0.196 * buckle) + side * 1.055 * fall,
        );
        b.rotation.x = -f * (pi - flex);
        c.rotation.x = -a.rotation.x - b.rotation.x + tilt - 0.715 * leap * f;
        foot.rotation.x = -tilt + 0.391 * lift + 0.517 * leap;
      }
    };
  }
  function create(id, studio = false, tack = null) {
    const actor = new T.Group();
    const routine = [canine, automaton, raptor][id - 1](actor, studio);
    const tackPose = tack?.(actor.userData.tack);
    const footprint = Art.shadow(
      ...[
        [1.96, 3.19, 0.875],
        [3.28, 2.68, 0.78],
        [1.93, 1.45, 0.711],
      ][id - 1],
    );
    actor.add(footprint);
    const skin = Art.articulate(actor, studio);
    let step = 0,
      speed = 0,
      clock = 0;
    actor.userData.pose = (unit, t) => {
      const p = unit.hunt;
      const dead = (unit.fall || 0) > 0;
      const progress = dead || !p || p.time > 0 ? 0 : FrostWild.progress(p);
      const pre = dead || !p ? 0 : Math.sin(pi * 0.5 * FrostWild.charge(p)) * (1 - clamp(progress * 3.61));
      const burst = Math.sin(progress * pi);
      const m = Art.motion.sample(actor, unit, id === 2 ? 1.45 : 0.971);
      const buckle = unit.breach > 0 ? Math.min(1, unit.breach * 2.52) : 0;
      actor.position.set(unit.x || 0, -m.sink * 1.72, unit.z || 0);
      actor.rotation.y = unit.angle || 0;
      const target = unit.walk && unit.walk !== step && !unit.stun && !dead ? 1 : 0;
      speed += (target - speed) * (1 - Math.exp(-clamp(t - clock, 0, 0.12) * 23));
      step = unit.walk;
      clock = t;
      const side = (unit.reaction?.hit.side ?? 1) < 0 ? -1 : 1;
      routine({ t, unit, progress, pre, burst, m, buckle, run: speed, side, fall: m.fall });
      footprint.material.opacity = (id === 3 ? 0.52 : 0.817) * (1 - burst * 0.327) * (1 - m.sink);
      Art.plates.pose(actor, unit);
      tackPose?.(t, speed, burst);
      skin();
    };
    actor.userData.pose({ x: 0, z: 0, angle: 0, walk: 0, hp: 1, max: 1 }, 0);
    return actor;
  }
  function automaton(actor, studio) {
    const iron = alloy(0x303444),
      carbon = alloy(0x171b29),
      copper = chased(0xb66330),
      carmine = lacquer(0x942b22),
      silk = alloy(0x678191),
      heat = lit(0xff571f),
      core = lit(0xffcf5e);
    const frame = attach(actor),
      boiler = new Form(),
      engine = new Form(),
      visor = new Form();
    const base = new Form();
    base.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.407, 0.226],
        [-0.276, 0.432],
        [-0.097, 0.514],
        [0.134, 0.495],
        [0.238, 0.307],
      ],
      1.419,
      14,
    );
    for (const [y, r] of [
      [-0.282, 0.463],
      [-0.156, 0.528],
      [0.109, 0.522],
    ]) {
      base.turn(
        y === -0.156 ? bronze : copper,
        0,
        y,
        0,
        [
          [-0.059, r * 0.912],
          [-0.044, r],
          [0.035, r],
          [0.056, r * 0.943],
        ],
        1.426,
        14,
      );
    }
    mount(frame, base);
    // Heavy cast housing with six crossed ribs, molten seams and a geared
    // pressure valve on top. Most of the crown is visible from the play camera.
    boiler.turn(
      carmine,
      0,
      0,
      0,
      [
        [-0.411, 0.213],
        [-0.35, 0.407],
        [-0.176, 0.553],
        [0.156, 0.592],
        [0.376, 0.449],
        [0.498, 0.197],
      ],
      1.143,
      16,
    );
    for (let j = 0; j < 14; j++) {
      const a = (tau * j) / 14;
      const rib = (r, y, w) => [Math.sin(a) * r, y, Math.cos(a) * r * 1.154, w];
      boiler.sweep(
        j % 2 ? iron : copper,
        [
          rib(0.4, -0.329, 0.039),
          rib(0.574, -0.133, 0.051),
          rib(0.604, 0.127, 0.06),
          rib(0.443, 0.411, 0.048),
          rib(0.197, 0.531, 0.034),
        ],
        6,
      );
      if (j % 2) {
        boiler.sweep(heat, [rib(0.586, -0.136, 0.021), rib(0.627, 0.123, 0.022), rib(0.466, 0.42, 0.017)], 5);
      }
      const [x, y, z] = rib(0.446, 0.421, 0.029);
      boiler.rock(pale, x, y, z, 0.086, 0.064, 0.082);
    }
    for (const y of [-0.092, 0.152, 0.186]) {
      boiler.turn(
        y === 0.152 ? heat : bronze,
        0,
        y,
        0,
        [
          [-0.039, 0.587],
          [-0.021, 0.622],
          [0.023, 0.622],
          [0.041, 0.594],
        ],
        1.152,
        18,
      );
    }
    boiler.rod(iron, 0, 0.52, 0, 0.57, 0.158, 0.57);
    boiler.rod(heat, 0, 0.604, 0, 0.44, 0.026, 0.44);
    for (const d of sides) {
      // Stacks open into the central heat exchanger through curved pipes.
      const x = 0.396 * d;
      boiler.turn(
        iron,
        x,
        0.326,
        -0.262,
        [
          [-0.345, 0.143],
          [-0.202, 0.189],
          [-0.133, 0.212],
          [-0.036, 0.128],
          [0.219, 0.118],
          [0.431, 0.148],
          [0.491, 0.176],
          [0.527, 0.151],
          [0.527, 0.101],
          [0.443, 0.098],
        ],
        1,
        12,
        0,
        0,
        -d * 0.173,
      );
      for (let i = 0; i < 4; i++) {
        const y = 0.297 + i * 0.118;
        boiler.rod(
          i % 2 ? copper : heat,
          x + d * (y - 0.311) * 0.188,
          y,
          -0.262,
          i % 2 ? 0.294 : 0.257,
          i % 2 ? 0.046 : 0.023,
          i % 2 ? 0.294 : 0.257,
          0,
          0,
          -d * 0.173,
        );
      }
      boiler.hoop(gold, x + d * 0.084, 0.816, -0.262, 0.147, 0.024, pi / 2, 0, -d * 0.173, 14);
      boiler.rod(core, x + d * 0.077, 0.788, -0.262, 0.224, 0.027, 0.224, 0, 0, -d * 0.173);
      boiler.glow(x + d * 0.102, 0.874, -0.262, 0xff4c10, 0.549, 0.76);
      for (const q of [-1, 1]) {
        boiler.sweep(
          q === 1 ? gold : copper,
          [
            [x, 0.361, -0.31, 0.038],
            [x + d * 0.196, 0.326, -0.18, 0.046],
            [x + d * 0.303, 0.142, 0.087 + q * 0.097, 0.037],
            [x + d * 0.244, 0.016, 0.297 + q * 0.071, 0.049],
            [x, -0.016, 0.414 + q * 0.024, 0.044],
          ],
          8,
        );
      }
    }
    const chamber = mount(frame, boiler, 0, 0.262, -0.314);
    engine.hoop(gold, 0, 0, 0, 0.258, 0.041, pi / 2, 0, 0, 21);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      if (i % 2) engine.beam(bronze, [0, 0, 0], [0.241 * Math.sin(a), 0, 0.241 * Math.cos(a)], 0.042);
      engine.box(
        i % 2 ? gold : copper,
        0.266 * Math.sin(a),
        0,
        0.266 * Math.cos(a),
        0.077,
        0.062,
        0.074,
        0,
        a,
        0,
      );
    }
    engine.rod(copper, 0, 0, 0, 0.177, 0.116, 0.177);
    engine.rod(core, 0, 0.067, 0, 0.109, 0.031, 0.109);
    const rotor = mount(chamber, engine, 0, 0.667, 0);
    visor.turn(
      iron,
      0,
      0,
      0,
      [
        [-0.418, 0.228],
        [-0.266, 0.372],
        [0.115, 0.446],
        [0.241, 0.389],
        [0.318, 0.278],
        [0.327, 0.021],
      ],
      0.862,
      14,
      pi / 2,
    );
    visor.turn(
      copper,
      0,
      0.022,
      0.291,
      [
        [-0.056, 0.289],
        [0, 0.321],
        [0.038, 0.31],
        [0.076, 0.282],
      ],
      1.04,
      16,
      pi / 2,
    );
    visor.hoop(pale, 0, 0.021, 0.357, 0.246, 0.022, 0, 0, 0, 17);
    visor.rod(carbon, 0, 0.018, 0.363, 0.441, 0.061, 0.441, pi / 2);
    visor.orb(heat, 0, 0.017, 0.398, 0.379, 0.382, 0.183);
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10;
      visor.rock(iron, Math.sin(a) * 0.285, 0.016 + Math.cos(a) * 0.285, 0.355, 0.054, 0.054, 0.066);
    }
    const pupil = new Form();
    pupil.orb(core, 0, 0.014, 0.039, 0.154, 0.237, 0.063);
    pupil.rock(0xfffcdb, 0, 0.011, 0.068, 0.056, 0.186, 0.044);
    pupil.glow(0, 0, 0.084, 0xff4010, 0.768, 0.71);
    const lens = mount(visor.group, pupil, 0, 0, 0.431);
    const mandibles = [];
    for (const d of sides) {
      visor.rock(carmine, d * 0.303, 0.081, 0.128, 0.318, 0.404, 0.423);
      visor.sweep(
        gold,
        [
          [d * 0.435, 0.061, 0, 0.029],
          [d * 0.367, 0.182, 0.227, 0.037],
          [d * 0.189, 0.291, 0.333, 0.021],
        ],
        6,
      );
      for (let i = 0; i < 2; i++) {
        const x = d * (0.339 + 0.05 * i),
          y = 0.064 - 0.139 * i;
        visor.rod(bronze, x, y, 0.258, 0.121, 0.186, 0.121, pi / 2, d * 0.127, 0);
        visor.rock(core, x + d * 0.011, y, 0.356, 0.096, 0.104, 0.081);
      }
      const tooth = new Form();
      tooth.rock(copper, 0, 0, 0, 0.211, 0.193, 0.232);
      tooth.sweep(
        silk,
        [
          [0, 0, 0, 0.086],
          [d * 0.061, -0.132, 0.196, 0.079],
          [-d * 0.037, -0.141, 0.391, 0.046],
          [-d * 0.164, -0.083, 0.489, 0.002],
        ],
        7,
      );
      tooth.sweep(
        heat,
        [
          [0, 0.036, 0.047, 0.016],
          [d * 0.067, -0.051, 0.203, 0.019],
          [-d * 0.019, -0.094, 0.373, 0.011],
        ],
        5,
      );
      mandibles.push([d, mount(visor.group, tooth, d * 0.263, -0.218, 0.176)]);
    }
    const head = mount(frame, visor, 0, 0.089, 0.514);
    Art.plates.spider(actor, chamber, head);
    actor.userData.tack = chamber;
    const legs = [];
    for (const d of sides)
      for (const n of [-1, 0, 1]) {
        const hip = attach(actor),
          humerus = new Form(),
          shin = new Form(),
          pincer = new Form();
        const femur = 0.616,
          tibia = 1.184;
        for (const q of [-1, 1]) {
          humerus.beam(q > 0 ? bronze : iron, [0, q * 0.071, 0], [d * femur, q * 0.071, 0], 0.118, 0.156);
          humerus.beam(
            q > 0 ? gold : silk,
            [d * 0.219, q * 0.139, -0.011],
            [d * 0.46, q * 0.139, -0.011],
            0.044,
            0.071,
          );
        }
        for (const x of [0, d * femur]) {
          humerus.rod(carbon, x, 0, 0, 0.331, 0.317, 0.33, pi / 2);
          humerus.rod(copper, x, 0, 0, 0.238, 0.348, 0.238, pi / 2);
          humerus.rod(gold, x, 0, 0, 0.137, 0.365, 0.137, pi / 2);
          humerus.rod(iron, x, 0, 0, 0.087, 0.377, 0.087, pi / 2);
        }
        humerus.sweep(
          heat,
          [
            [d * 0.063, 0.154, 0, 0.026],
            [d * 0.158, 0.21, 0, 0.019],
            [d * 0.433, 0.221, 0, 0.026],
            [d * 0.582, 0.162, 0, 0.021],
          ],
          5,
        );
        shin.sweep(
          iron,
          [
            [0, 0, 0, 0.116],
            [d * 0.171, 0, 0, 0.131],
            [d * 0.657, 0, 0, 0.089],
            [d * 0.911, 0, 0, 0.055],
            [d * tibia, 0, 0, 0.088],
          ],
          8,
        );
        shin.sweep(
          carmine,
          [
            [d * 0.103, d * 0.021, 0, 0.115],
            [d * 0.182, d * 0.044, 0, 0.175],
            [d * 0.453, d * 0.041, 0, 0.15],
            [d * 0.728, d * 0.011, 0, 0.043],
          ],
          7,
        );
        for (let i = 0; i < 3; i++) {
          const x = 0.204 + i * 0.159;
          shin.hoop(i === 2 ? gold : bronze, d * x, d * 0.035, 0, 0.173 - 0.019 * i, 0.024, 0, pi / 2, 0, 10);
        }
        shin.sweep(
          gold,
          [
            [d * 0.123, d * 0.176, 0, 0.025],
            [d * 0.21, d * 0.221, 0, 0.034],
            [d * 0.48, d * 0.191, 0, 0.026],
            [d * 0.779, d * 0.038, 0, 0.008],
          ],
          6,
        );
        for (const k of [-1, 1]) {
          shin.beam(copper, [d * 0.362, 0, k * 0.116], [d * 0.976, 0, k * 0.067], 0.057, 0.035);
          shin.beam(heat, [d * 0.219, 0.034, k * 0.159], [d * 0.633, 0.061, k * 0.097], 0.032, 0.041);
        }
        shin.rock(gold, d * (tibia - 0.098), 0, 0, 0.24, 0.197, 0.183);
        pincer.rock(carbon, 0, 0, 0, 0.185, 0.172, 0.197);
        pincer.sweep(
          bronze,
          [
            [0, 0, 0.003, 0.075],
            [d * 0.087, -0.094, 0.009, 0.06],
            [d * 0.168, -0.127, 0.057, 0.003],
          ],
          6,
        );
        pincer.sweep(
          iron,
          [
            [0, 0, 0.003, 0.08],
            [-d * 0.043, -0.074, 0.046, 0.064],
            [-d * 0.1, -0.125, 0.114, 0.002],
          ],
          6,
        );
        const a = mount(hip, humerus),
          b = mount(a, shin, d * femur),
          foot = mount(b, pincer, d * tibia);
        legs.push({ d, n, femur, tibia, hip, a, b, foot });
      }
    return ({ unit, t, progress, pre, burst, m, buckle, run, fall, side }) => {
      const gait = unit.walk || 0,
        drop = progress > 0 ? (1 - progress) ** 2 * 0.379 : 0;
      const y =
        0.833 +
        0.023 * Math.cos(4 * t) +
        0.046 * Math.sin(2 * gait) * run +
        0.161 * pre -
        drop -
        0.152 * buckle -
        0.592 * fall;
      const pitch = 0.115 * m.along + 0.043 * run * Math.sin(gait) + 0.16 * buckle;
      frame.position.y = y;
      frame.rotation.set(pitch, 0.19 * m.twist, -0.239 * m.side + side * 0.544 * fall);
      chamber.position.y = 0.294 + 0.053 * Math.sin(5.8 * t) + pre * 0.165 + 0.133 * burst;
      chamber.rotation.z = 0.062 * Math.sin(t * 3) + pre * Math.sin(t * 34.7) * 0.043;
      rotor.rotation.y = 1.67 * t + pre * 2.69 + progress * 3.644;
      lens.position.x = Math.sin(t * 3.33) * 0.047 * (1 - pre);
      head.rotation.y = 0.096 * Math.sin(t * 2.114) + m.twist * 0.427;
      head.rotation.x = 0.057 * run * Math.cos(gait) - 0.277 * pre + 0.183 * burst + 0.423 * fall;
      for (const [d, j] of mandibles)
        j.rotation.y = d * (0.061 + 0.09 * Math.sin(t * 6.94) + 0.645 * pre - 0.237 * burst);
      for (const l of legs) {
        const { d, n, hip, a, b, foot, femur, tibia } = l;
        const phase = gait + (d > 0 ? 0 : pi) + pi * n;
        const lift = run * 0.311 * Math.max(0, Math.sin(phase));
        const h = y - 0.069 * n - pitch * n * 0.44 + d * side * fall * 0.131;
        hip.position.set((n ? 0.311 : 0.389) * d, h, n * 0.459);
        hip.rotation.y = -d * (n * 0.734 + 0.271 * run * Math.cos(phase));
        const radius =
          0.912 +
          Math.abs(n) * 0.033 +
          0.115 * run * Math.sin(phase) -
          0.093 * pre +
          0.256 * burst +
          0.251 * fall;
        const vertical = 0.126 + lift - h;
        const distance = clamp(Math.hypot(radius, vertical), tibia - femur + 0.001, tibia + femur - 0.001);
        const rise = Math.acos(
          clamp((femur * femur + distance * distance - tibia * tibia) / (2 * femur * distance), -1, 1),
        );
        const bend = Math.acos(
          clamp((distance * distance - femur * femur - tibia * tibia) / (2 * femur * tibia), -1, 1),
        );
        a.rotation.z = d * (Math.atan2(vertical, radius) + rise) - side * fall * 0.166;
        b.rotation.z = -d * bend;
        foot.rotation.z = -a.rotation.z - b.rotation.z - 0.236 * lift;
      }
    };
  }
  function raptor(actor, studio) {
    const navy = 0x172549,
      sky = 0x327399,
      dusk = 0x47527a,
      white = 0xf9f4d9,
      snow = 0xbbdbec,
      teal = 0x83fff6,
      steel = chased(0x295380),
      rim = alloy(0x95d6f4),
      jewel = lit(teal);
    const breast = new Form(),
      mask = new Form(),
      body = attach(actor),
      fan = new Form();
    // Rounded torso and a scalloped mantle. Coverts overlap the feather roots
    // at the shoulders so neither wing exposes a crack during the downstroke.
    breast.orb(navy, 0, 0, 0, 0.86, 1.305, 0.847, 0.359);
    breast.orb(snow, 0, 0.01, 0.145, 0.811, 1.117, 0.735, 0.346);
    for (let row = 0; row < 5; row++) {
      const count = 10 + row;
      for (let j = 0; j < count; j++) {
        const a = (tau * (j + 0.28 * row)) / count,
          x = Math.sin(a),
          z = Math.cos(a);
        const y = 0.263 - 0.137 * row,
          r = 0.393 - 0.016 * row;
        const chest = z > 0.33;
        const dark = chest ? (j % 2 ? snow : dusk) : j % 3 ? navy : sky,
          light = chest ? white : j % 3 ? dusk : sky;
        tuft(
          breast,
          dark,
          light,
          [x * r, y, z * r + y * 0.289 + 0.054],
          [x * (r + 0.087), y - 0.339, z * (r + 0.073) + y * 0.361 - 0.033],
          [z, 0, -x],
          0.156 - 0.012 * row,
          0.62,
          0.47,
        );
        if (chest && j % 2 === 0)
          tuft(
            breast,
            dusk,
            sky,
            [x * r, y - 0.121, z * (r + 0.095) + y * 0.289 + 0.04],
            [x * (r + 0.071), y - 0.268, z * (r + 0.123) + y * 0.288 + 0.013],
            [z, 0, -x],
            0.039,
            0.24,
          );
      }
    }
    for (const d of sides) {
      chain(breast, gold, [d * 0.421, 0.226, 0.174], [0, -0.094, 0.624], 0.09, 0.014, 8);
      for (let i = 0; i < 4; i++) {
        const x = (0.164 + 0.092 * i) * d;
        tuft(
          breast,
          steel,
          rim,
          [d * 0.173, 0.276, 0.196],
          [x, 0.115 - 0.089 * i, 0.536 - 0.069 * i],
          [0.758, 1, -0.34],
          0.117,
          0.62,
        );
      }
    }
    brooch(breast, rim, teal, 0, -0.067, 0.592, 0.091);
    leaf(breast, steel, rim, [0, -0.085, 0.557], [0, -0.378, 0.496], 0.078, jewel);
    mount(body, breast);
    Art.plates.owl(actor, body);
    actor.userData.tack = body;
    // Concave facial disks, nested irises, ear tufts and a hooked brass beak.
    mask.orb(navy, 0, 0, 0, 0.921, 0.869, 0.826);
    for (const d of sides) {
      mask.orb(snow, d * 0.172, -0.024, 0.183, 0.551, 0.681, 0.464, 0.03, d * 0.2, -d * 0.061);
      for (let j = 0; j < 15; j++) {
        const a = (j * tau) / 15,
          x = Math.sin(a),
          y = Math.cos(a);
        const radial = 0.31 + 0.038 * Math.sin(2 * a);
        tuft(
          mask,
          j % 3 ? white : snow,
          j % 3 ? snow : dusk,
          [(0.201 + 0.108 * x) * d, y * 0.14, 0.361],
          [(0.224 + radial * x) * d, -0.017 + 0.389 * y, 0.226 - 0.068 * Math.abs(x)],
          [d * y, -x, 0],
          0.103,
          0.51,
          0.65,
        );
      }
      mask.orb(black, d * 0.197, 0, 0.372, 0.369, 0.361, 0.179, 0, d * 0.13, 0);
      mask.hoop(bronze, d * 0.192, 0.003, 0.428, 0.138, 0.022, 0, d * 0.14, 0, 17);
      mask.rod(lit(0x299ebc), d * 0.192, 0, 0.451, 0.249, 0.023, 0.251, pi / 2, d * 0.133, 0);
      mask.orb(jewel, d * 0.196, -0.006, 0.469, 0.19, 0.201, 0.052);
      mask.orb(navy, d * 0.193, -0.009, 0.495, 0.099, 0.129, 0.031);
      mask.rock(white, d * 0.168, 0.03, 0.513, 0.036, 0.044, 0.017);
      mask.glow(d * 0.196, 0.021, 0.528, 0x4cefff, 0.309, 0.48);
      for (let j = 0; j < 4; j++) {
        const root = [d * (0.211 - 0.052 * j), 0.064 + 0.051 * j, 0.201 + 0.023 * j];
        const tip = [d * (0.732 - 0.086 * j), 0.196 + 0.184 * j, -0.186 + j * 0.04];
        tuft(mask, navy, sky, root, tip, [1, -d * 0.934, 0], 0.163 - 0.015 * j, 0.46, 0.57);
        const b = tip.map((x, i) => root[i] + (x - root[i]) * 0.702);
        tuft(
          mask,
          steel,
          rim,
          b,
          [tip[0], tip[1] + 0.043, tip[2]],
          [1, -d * 0.593, 0],
          0.092 - 0.01 * j,
          0.44,
        );
      }
      leaf(mask, navy, steel, [d * 0.028, 0.081, 0.488], [d * 0.531, 0.341, 0.187], 0.119);
      leaf(mask, gold, rim, [d * 0.045, 0.052, 0.501], [d * 0.417, 0.242, 0.309], 0.045);
      leaf(mask, snow, rim, [d * 0.102, -0.109, 0.37], [d * 0.394, -0.369, 0.207], 0.051);
      mask.sweep(
        rim,
        [
          [d * 0.14, -0.168, 0.392, 0.021],
          [d * 0.366, -0.104, 0.321, 0.013],
          [d * 0.463, 0.053, 0.194, 0.007],
        ],
        6,
      );
    }
    mask.sweep(
      gold,
      [
        [0, 0.043, 0.409, 0.081],
        [0, -0.068, 0.483, 0.088],
        [0, -0.162, 0.517, 0.054],
        [0, -0.225, 0.477, 0.006],
      ],
      8,
    );
    mask.sweep(
      0xb67733,
      [
        [0, -0.098, 0.406, 0.061],
        [0, -0.182, 0.463, 0.044],
        [0, -0.204, 0.473, 0.007],
      ],
      7,
    );
    leaf(mask, steel, gold, [0, 0.067, 0.418], [0, 0.557, 0.157], 0.113);
    brooch(mask, gold, teal, 0, 0.251, 0.371, 0.071);
    mask.sweep(
      jewel,
      [
        [0, 0.301, 0.358, 0.026],
        [0, 0.477, 0.266, 0.021],
        [0, 0.603, 0.189, 0.001],
      ],
      6,
    );
    const face = mount(body, mask, 0, 0.422, 0.138);
    for (let i = -5; i <= 5; i++) {
      const root = [i * 0.026, 0, 0],
        end = [i * 0.132, -0.297, -0.933 + Math.abs(i) * 0.069];
      tuft(fan, navy, i % 2 ? sky : dusk, root, end, [1, 0, 0], 0.113, 0.46, 0.611);
      const a = end.map((v) => v * 0.62);
      tuft(
        fan,
        snow,
        i % 2 ? white : rim,
        a,
        [end[0], end[1] - 0.026, end[2] - 0.033],
        [1, 0, 0],
        0.072,
        0.46,
        0.48,
      );
    }
    const tail = mount(body, fan, 0, -0.303, -0.304);
    const feet = [],
      wings = [];
    for (const d of sides) {
      const foot = new Form();
      foot.orb(snow, 0, 0.013, 0, 0.21, 0.41, 0.281, -0.447);
      foot.sweep(
        bronze,
        [
          [0, 0, 0, 0.067],
          [0, -0.191, 0.073, 0.054],
          [0, -0.291, 0.196, 0.041],
        ],
        7,
      );
      foot.hoop(gold, 0, -0.184, 0.086, 0.064, 0.021, pi / 2 - 0.381, 0, 0, 11);
      for (const j of [-1, 0, 1]) {
        foot.sweep(
          gold,
          [
            [0, -0.257, 0.164, 0.041],
            [0.076 * j, -0.269, 0.301, 0.03],
            [0.102 * j, -0.346, 0.343, 0.016],
            [0.114 * j, -0.38, 0.303, 0.002],
          ],
          6,
        );
      }
      feet.push([d, mount(body, foot, 0.203 * d, -0.354, 0.128)]);
      const arm = new Form(),
        wing = new Form();
      arm.sweep(
        navy,
        [
          [0, 0, 0, 0.171],
          [d * 0.372, 0.106, 0.046, 0.137],
          [d * 0.728, 0.058, 0.093, 0.079],
        ],
        8,
      );
      wing.sweep(
        steel,
        [
          [0, 0, 0, 0.083],
          [d * 0.333, 0.013, 0.063, 0.058],
          [d * 0.673, 0.082, 0.066, 0.021],
        ],
        7,
      );
      for (let j = 0; j < 10; j++) {
        const t = j / 9;
        const base = [d * (0.067 + 0.614 * t), 0.044, 0.068],
          end = [d * (0.131 + t * 0.991), -0.168, -0.871 + 0.048 * t];
        tuft(arm, navy, j % 2 ? sky : dusk, base, end, [1, 0, 0], 0.131, 0.435, 0.721);
        tuft(
          arm,
          white,
          rim,
          end.map((v, i) => base[i] + (v - base[i]) * 0.701),
          [end[0] + d * 0.033, end[1] - 0.009, end[2] - 0.061],
          [1, 0, 0],
          0.081,
          0.39,
          0.47,
        );
        tuft(
          arm,
          sky,
          j % 2 ? steel : snow,
          [d * (0.107 + 0.543 * t), 0.146, 0.054],
          [d * (0.307 + 0.539 * t), 0.049, -0.576],
          [1, 0, 0],
          0.118,
          0.521,
          0.569,
        );
      }
      for (let j = 0; j < 11; j++) {
        const q = j / 10;
        const a = [d * (0.03 + 0.41 * q), 0, 0.074 * q];
        const b = [d * (0.438 + 0.849 * Math.sin(q * 1.385)), -0.186 + 0.162 * q, -0.934 + 0.925 * q * q];
        const spread = [1 - q * 0.56, 0.287, q];
        tuft(wing, navy, j % 2 ? sky : dusk, a, b, spread, 0.131, 0.411, 0.71);
        const end = b.map((x, i) => x + (x - a[i]) * 0.106);
        const top = b.map((x, i) => a[i] + 0.611 * (x - a[i]));
        tuft(wing, rim, j % 2 ? snow : white, top, end, spread, 0.084, 0.69, 0.539);
        wing.sweep(
          j % 2 ? rim : gold,
          [...[a, top, end].map((p, i) => [p[0], p[1] + 0.045 - i * 0.011, p[2], i === 2 ? 0.003 : 0.012])],
          4,
        );
        if (j % 2 === 0) wing.rock(jewel, b[0], b[1] + 0.043, b[2], 0.046, 0.049, 0.093, 0.03, -d * q, 0);
        if (j < 9)
          tuft(
            wing,
            steel,
            rim,
            [a[0], 0.088, a[2]],
            [top[0], top[1] + 0.069, top[2]],
            spread,
            0.108,
            0.46,
            0.541,
          );
      }
      for (let j = 0; j < 5; j++) {
        const x = d * (0.182 + 0.111 * j);
        tuft(
          arm,
          steel,
          rim,
          [0, 0.101, 0],
          [x, 0.234 - 0.019 * j, 0.241 - j * 0.14],
          [0.21, 0.19, 1],
          0.113,
          0.39,
        );
      }
      arm.sweep(
        gold,
        [
          [d * 0.019, 0.113, 0.146, 0.039],
          [d * 0.376, 0.211, 0.186, 0.031],
          [d * 0.741, 0.128, 0.116, 0.017],
        ],
        7,
      );
      wing.hoop(gold, 0, 0.049, 0.045, 0.141, 0.023, pi / 2, 0, 0, 13);
      wing.rock(jewel, 0, 0.057, 0.034, 0.198, 0.116, 0.207);
      const shoulder = mount(body, arm, d * 0.309, 0.172, -0.042);
      const wrist = mount(shoulder, wing, d * 0.717, 0.064, 0.072);
      wings.push([d, shoulder, wrist]);
    }
    return ({ t, unit, pre, progress, burst, m, buckle, run, side, fall }) => {
      const beat = Math.sin(t * 5.663),
        lag = Math.sin(t * 5.663 - 0.728),
        shock = m.k;
      const hover = (unit.stun > 0 ? 0.15 : 1) * (1 - fall);
      const dive = progress > 0 ? Math.sin(progress * pi) : 0;
      const lift = 1.398 + 0.089 * lag * hover + 0.309 * pre - 0.216 * dive - 0.345 * buckle - 1.028 * fall;
      body.position.set(0.073 * Math.sin(t * 1.91) * hover, lift, 0.172 * burst);
      body.rotation.set(
        0.247 +
          0.078 * lag * hover +
          0.271 * run +
          0.414 * burst -
          0.218 * pre +
          0.34 * m.along +
          0.416 * buckle,
        0.089 * Math.sin(t * 1.732) + 0.216 * m.twist,
        0.078 * Math.sin(t * 2.068) - 0.443 * m.side + side * 1.16 * fall,
      );
      face.rotation.set(
        -0.198 - 0.217 * run - 0.211 * burst + 0.212 * pre - 0.117 * m.along - 0.018 * beat,
        0.162 * Math.sin(t * 2.7) - 0.18 * m.twist,
        0.047 * beat + 0.12 * m.side,
      );
      tail.rotation.set(-0.39 + 0.194 * lag - 0.323 * pre + 0.37 * burst, -0.139 * beat, 0.267 * m.twist);
      for (const [d, j] of feet)
        j.rotation.set(0.148 - 0.534 * pre - 0.591 * burst + 0.1 * lag, d * 0.14, d * (0.128 + 0.194 * pre));
      for (const [d, upper, lower] of wings) {
        const active = hover * (1 - pre) * (1 - burst);
        const fold = 0.373 * buckle + 0.931 * fall;
        const downstroke = 0.462 * beat * active + 0.771 * pre - 0.843 * burst;
        upper.rotation.set(
          -0.144 + 0.179 * lag * active + shock * 0.114,
          d * (0.176 + 0.144 * lag * active + 0.33 * fold - 0.266 * pre),
          d * (0.13 + downstroke - 0.181 * buckle - 0.184 * fall) + 0.293 * m.side,
        );
        lower.rotation.set(
          0.093 - 0.254 * beat * active + 0.334 * burst,
          d * (0.139 + 0.371 * fold - 0.154 * pre - 0.471 * dive),
          d * (-0.237 + 0.497 * lag * active - 0.751 * fold + 0.096 * pre + 0.29 * burst) + 0.311 * m.side,
        );
      }
    };
  }
  return create;
})();
