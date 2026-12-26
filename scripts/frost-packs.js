"use strict";
// Silhouettes are assigned by occupation. The left flank is turned toward
// the camera, leaving the other side clear for the swinging lantern.
module.exports = function luggage(Art, job) {
  const { Form, alloy, pi, tau } = Art;
  const { sin, cos } = Math;
  const f = new Form();
  const hide = 0x553025,
    belt = 0x8e5032,
    piping = 0xb47c47,
    walnut = 0x71422b;
  const iron = alloy(0x36343c),
    pewter = alloy(0x889199),
    bronze = alloy(0x966534),
    brass = alloy(0xdab06e);
  const half = pi / 2;
  const pair = [-1, 1];
  const sack = job === "采药人" || job === "渔人";
  const long = ["矿工", "巡林人", "樵夫", "观星人"].includes(job);
  // Waxed hide over a willow frame with a turned-down flap. A bedroll
  // under the lashings balances the long-handled tools on the other side.
  f.turn(
    sack ? walnut : hide,
    0,
    0,
    -0.262,
    [
      [0.873, 0.004],
      [0.887, 0.17],
      [0.969, 0.228],
      [1.26, 0.233],
      [1.363, 0.186],
      [1.37, 0.002],
    ],
    0.683,
    14,
  );
  if (sack) {
    for (let j = 0; j < 13; j++)
      f.hoop(
        j % 2 ? 0x815431 : 0xb88652,
        0,
        0.929 + j * 0.033,
        -0.267,
        0.181 + j * 0.0024,
        0.014,
        half,
        0,
        0,
        14,
      );
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16;
      f.beam(
        belt,
        [0.193 * sin(a), 0.917, -0.267 + 0.193 * cos(a)],
        [0.215 * sin(a), 1.363, -0.267 + 0.215 * cos(a)],
        0.023,
        0.022,
        true,
      );
    }
    f.hoop(piping, 0, 1.353, -0.263, 0.217, 0.025, half, 0, 0, 16);
  } else {
    f.turn(
      belt,
      0,
      0,
      -0.276,
      [
        [1.159, 0.239],
        [1.26, 0.245],
        [1.328, 0.21],
        [1.387, 0.156],
        [1.387, 0.017],
      ],
      0.747,
      16,
    );
    f.turn(
      piping,
      0,
      0,
      -0.276,
      [
        [1.152, 0.24],
        [1.173, 0.245],
      ],
      0.759,
      16,
    );
  }
  for (const s of pair) {
    f.sweep(
      belt,
      [
        [0.134 * s, 0.957, -0.37, 0.024],
        [0.139 * s, 1.157, -0.436, 0.029],
        [0.141 * s, 1.342, -0.382, 0.03],
        [0.142 * s, 1.399, -0.22, 0.032],
        [0.15 * s, 1.414, -0.054, 0.027],
        [0.174 * s, 1.38, 0.061, 0.022],
        [0.153 * s, 1.224, 0.138, 0.014],
      ],
      6,
    );
    f.box(bronze, s * 0.137, 1.158, -0.454, 0.077, 0.065, 0.022);
    f.box(hide, s * 0.137, 1.158, -0.465, 0.052, 0.032, 0.016);
    f.rod(iron, s * 0.14, 0.912, -0.308, 0.044, 0.221, 0.037, -0.23, 0, 0.075 * s);
  }
  const roll = long ? 0.88 : 0.912;
  const yarn = job === "掌灯人" || job === "司钟人" ? 0x782e22 : sack ? 0x3c4937 : 0x36464c;
  f.rod(yarn, 0, roll, -0.311, 0.164, 0.5, 0.164, 0, 0, half);
  for (const s of pair) {
    f.hoop(belt, s * 0.147, roll, -0.311, 0.084, 0.016, 0, half, 0, 12);
    f.hoop(0x85715a, s * 0.25, roll, -0.311, 0.073, 0.009, 0, half, 0, 16);
    f.hoop(0x1d1516, s * 0.252, roll, -0.311, 0.044, 0.008, 0, half, 0, 14);
  }
  // Four roads, each with its own three trades.
  const ring = (paint, y, z, r, w = 0.012, x = -0.255) => f.hoop(paint, x, y, z, r, w, 0, half, 0, 18);
  const tool = (paint, y, z, w, h, tilt = 0, x = -0.207) => f.rod(paint, x, y, z, w, h, w, tilt, 0, 0);
  const shaft = (length = 0.917) => {
    tool(piping, 1.237, -0.364, 0.042, length, -0.395);
    for (const y of [1.077, 1.313, 1.521]) tool(iron, y, -0.364 - (y - 1.237) * 0.417, 0.054, 0.045, -0.395);
  };
  switch (job) {
    case "樵夫": {
      shaft(0.992);
      f.box(iron, -0.202, 1.588, -0.512, 0.091, 0.122, 0.133, -0.411);
      const flank = [
        [-0.45, 1.629],
        [-0.631, 1.698],
        [-0.716, 1.523],
        [-0.488, 1.553],
      ];
      for (const x of [-0.247, -0.165]) {
        f.face(
          pewter,
          flank.map(([z, y]) => [x, y, z]),
        );
        f.face(brass, [
          [x, 1.693, -0.63],
          [x, 1.528, -0.712],
          [x, 1.533, -0.675],
          [x, 1.68, -0.611],
        ]);
      }
      f.box(iron, -0.203, 1.61, -0.571, 0.078, 0.074, 0.178, 0.357);
      break;
    }
    case "巡林人": {
      tool(hide, 1.243, -0.415, 0.16, 0.616, -0.372);
      for (const y of [1.003, 1.098, 1.503])
        tool(bronze, y, -0.415 - (y - 1.243) * 0.393, 0.178, 0.028, -0.371);
      for (let j = 0; j < 7; j++) {
        const x = -0.226 + 0.037 * sin(j * 3.7),
          y = 1.723 + 0.034 * sin(j * 1.74),
          z = -0.592 + 0.021 * (j - 3);
        f.beam(0xc6a169, [x, 1.444, -0.492], [x, y, z], 0.012);
        f.beam(j % 2 ? 0xd7d4bf : 0x9c5746, [x, y - 0.121, z + 0.04], [x, y - 0.019, z], 0.018, 0.029);
      }
      break;
    }
    case "采药人": {
      for (let j = 0; j < 20; j++) {
        const a = j * 2.399,
          h = 1.525 + 0.109 * sin(j * 1.731),
          x = 0.195 * sin(a),
          z = -0.304 + 0.184 * cos(a);
        f.beam(0x52542b, [x * 0.65, 1.201, -0.293], [x, h, z], 0.015, 0.013, true);
        for (let i = 0; i < 3; i++)
          f.rock(
            [0x4e7141, 0x748637, 0xa9b576][i],
            x * (1 + 0.19 * i),
            h - 0.093 + i * 0.041,
            z,
            0.062,
            0.155,
            0.045,
            0.59 * cos(a),
            a,
            0.832 * sin(a),
          );
        if (j % 3 === 1) f.rock(0xedc562, x, h + 0.022, z, 0.055, 0.048, 0.064);
      }
      break;
    }
    case "矿工": {
      shaft();
      f.sweep(
        pewter,
        [
          [-0.19, 1.45, -0.792, 0.002],
          [-0.19, 1.559, -0.724, 0.031],
          [-0.197, 1.581, -0.528, 0.054],
          [-0.195, 1.514, -0.39, 0.039],
          [-0.18, 1.443, -0.3, 0.006],
        ],
        6,
      );
      tool(bronze, 1.572, -0.51, 0.106, 0.116, -0.395);
      break;
    }
    case "司炉工": {
      // Bellows with a compressed leather gusset and copper nozzle.
      for (let i = 0; i < 5; i++) {
        const x = -0.189 - 0.019 * i;
        f.rock(
          i === 0 || i === 4 ? 0xa35530 : i % 2 ? 0x3d1d19 : 0x6e3725,
          x,
          1.233,
          -0.382,
          0.049,
          0.582,
          0.339,
          -0.419,
        );
      }
      tool(bronze, 1.533, -0.515, 0.095, 0.147, -0.419);
      tool(pewter, 1.659, -0.573, 0.047, 0.144, -0.419);
      ring(brass, 1.204, -0.389, 0.062, 0.015, -0.294);
      break;
    }
    case "探井人":
    case "渔人": {
      const rope = job === "探井人";
      for (let j = 0; j < 6; j++)
        ring(
          rope ? (j % 2 ? 0xa17544 : 0xb8864d) : 0x8b9b86,
          1.136,
          -0.328,
          0.138 + 0.009 * j,
          0.016,
          -0.267 + 0.018 * j,
        );
      f.sweep(
        0xb19267,
        [
          [-0.254, 1.329, -0.349, 0.018],
          [-0.247, 1.351, -0.461, 0.017],
          [-0.241, 1.097, -0.561, 0.016],
          [-0.23, 0.887, -0.502, 0.016],
        ],
        6,
      );
      if (rope) {
        f.turn(
          pewter,
          -0.23,
          0.884,
          -0.502,
          [
            [-0.122, 0.006],
            [-0.023, 0.053],
            [0.004, 0.019],
          ],
          1,
          8,
        );
        f.rod(iron, 0, 1.395, -0.314, 0.14, 0.501, 0.14, 0, 0, half);
      } else {
        for (const s of pair) {
          const z = -0.323 + s * 0.089;
          tool(0xb1a790, 1.4, z, 0.122, 0.243, 0.14, -0.124);
          tool(0xb14328, 1.458, z + 0.008, 0.13, 0.067, 0.14, -0.124);
          f.rod(0xa4935c, -0.148, 1.357, z, 0.031, 0.503, 0.031, 0.16 * s, 0, 0.233 * s);
        }
      }
      break;
    }
    case "抄写员":
    case "信使": {
      if (job === "抄写员") {
        for (const j of [-1, 0, 1]) {
          const x = j * 0.127;
          tool(0xd6b887, 1.434, -0.335, 0.108, 0.317 + 0.091 * j, -0.303, x);
          tool(bronze, 1.487, -0.354, 0.121, 0.047, -0.303, x);
          tool(0x682b1b, 1.588 + 0.041 * j, -0.379, 0.077, 0.018, -0.303, x);
        }
        f.box(0x59231e, -0.203, 1.167, -0.301, 0.133, 0.324, 0.233, -0.16);
        for (const y of [1.037, 1.296]) f.box(bronze, -0.211, y, -0.312, 0.138, 0.023, 0.251, -0.16);
      } else {
        tool(walnut, 1.247, -0.413, 0.141, 0.664, -0.395);
        for (const d of [-1, 0, 1]) tool(brass, 1.247 + d * 0.278, -0.413 - d * 0.117, 0.156, 0.041, -0.395);
        tool(belt, 1.58, -0.553, 0.161, 0.075, -0.395);
        f.rock(0xa22e24, -0.295, 1.303, -0.441, 0.037, 0.099, 0.093);
        ring(brass, 1.303, -0.441, 0.033, 0.006, -0.31);
      }
      break;
    }
    case "司钟人": {
      f.turn(
        bronze,
        -0.188,
        1.35,
        -0.338,
        [
          [0.029, 0.137],
          [0.054, 0.144],
          [0.078, 0.121],
          [0.179, 0.081],
          [0.243, 0.073],
          [0.263, 0.035],
          [0.266, 0],
        ],
        1,
        14,
      );
      tool(brass, 1.41, -0.338, 0.29, 0.022, 0, -0.188);
      ring(brass, 1.649, -0.34, 0.047, 0.012, -0.187);
      f.beam(walnut, [-0.193, 0.932, -0.49], [-0.193, 1.471, -0.536], 0.045, 0.045, true);
      f.orb(iron, -0.201, 1.508, -0.539, 0.124, 0.141, 0.127);
      break;
    }
    case "观星人": {
      for (const d of pair) tool(walnut, 1.218, -0.391 + d * 0.04, 0.059, 0.924, -0.383, -0.163);
      for (let k = 0; k < 3; k++) {
        const d = (k - 1) * 0.206;
        tool(
          k === 1 ? 0x48312b : bronze,
          1.301 + d,
          -0.361 - 0.44 * d,
          0.178 + 0.027 * k,
          0.254,
          -0.408,
          -0.25,
        );
        tool(brass, 1.371 + d, -0.39 - 0.44 * d, 0.188 + 0.029 * k, 0.029, -0.408, -0.25);
      }
      tool(0x4e879e, 1.627, -0.504, 0.201, 0.019, -0.408, -0.25);
      break;
    }
    case "掌灯人": {
      f.turn(
        bronze,
        -0.197,
        0,
        -0.362,
        [
          [0.951, 0.106],
          [1.013, 0.128],
          [1.303, 0.122],
          [1.366, 0.054],
          [1.408, 0.05],
        ],
        1,
        12,
      );
      for (const h of [1.03, 1.276]) tool(iron, h, -0.362, 0.268, 0.036, 0, -0.197);
      tool(brass, 1.419, -0.362, 0.111, 0.067, 0, -0.197);
      ring(brass, 1.485, -0.36, 0.078, 0.018, -0.197);
      for (const d of pair)
        tool(0xc6ae84, 1.482, -0.341 - 0.063 * d, 0.053, 0.452, -0.135 + d * 0.077, -0.026);
      break;
    }
    default:
      throw Error("Missing escort trade " + job);
  }
  return f.bake();
};
