"use strict";
// Bake the same articulated adults, skin tones and tailoring used in the
// streets into a small expedition sheet. The offline evaluator applies
// local animation first, then hangs a lamp from the moving wrist.
const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright");
const Bake = require("./render-frost-ballads");
const width = 204,
  height = 256,
  steps = 16,
  people = 8,
  rows = people + 2;
const foot = Bake.foot - (Bake.height - height);
const out = path.resolve(process.env.FROST_RESCUE_DEST || path.resolve(__dirname, "../assets/frost"));
const { PI, sin, cos, abs } = Math;
function porter(Art, k) {
  const road = k >> 1,
    role = k % 2;
  const { T, Form, alloy, lit } = Art;
  // Vary stature, tailoring and gear independently from the townsfolk.
  const faces = [2, 1, 3, 2, 4, 1, 5, 3];
  const palette = [
    [0xd8986c, 0x553522, 0xc89e6b, 0x294936, 0xc6954f, 0x142c22, 0x574521, 1.01, 1.06],
    [0xbb774d, 0x39271c, 0x8c705b, 0x795532, 0xcaba7e, 0x3a281b, 0x233714, 0.981, 0.946],
    [0xbf7e59, 0x532b22, 0xc1724a, 0x804027, 0xeeb04c, 0x372020, 0x493341, 1.029, 1.098],
    [0x895441, 0x2c1914, 0x684833, 0x4f3634, 0xd5a64b, 0x312534, 0x212931, 0.99, 1.041],
    [0xb97f66, 0x827767, 0xddc9b4, 0x4b427f, 0xc99d61, 0x252249, 0x273a51, 1.004, 0.98],
    [0xf0c292, 0x58432c, 0x986e49, 0x633156, 0xe5c88c, 0x381d3c, 0x442331, 1.034, 0.947],
    [0xc18158, 0x472a1e, 0xab7146, 0x12405b, 0xf9bb6d, 0x132738, 0x314737, 0.965, 0.94],
    [0xe8b579, 0x342418, 0x834831, 0x266160, 0xeec266, 0x123738, 0x412f43, 1.014, 1.132],
  ][k];
  palette[0] = Art.complexion(palette[0]);
  const root = Art.neighbor(faces[k], palette, true);
  root.rotation.y = 1.113;
  root.scale.multiplyScalar(75);
  const torso = root.userData.coat;
  const hips = torso.parent;
  const head = root.userData.expression.head;
  const arms = torso.children.filter((o) => Math.abs(o.position.y - 1.266) < 0.01);
  const legs = hips.children.filter((o) => Math.abs(o.position.y - 0.801) < 0.01);
  const carry = arms[0].children[0];
  const brass = alloy(0xd6a14b),
    iron = alloy(0x3a3f48),
    grain = 0x7c4a2f;
  const lamp = new Form();
  lamp.hoop(brass, 0, -0.051, 0, 0.076, 0.012, 0, PI / 2, 0, 12);
  lamp.rod(brass, 0, -0.123, 0, 0.162, 0.04, 0.159);
  lamp.rod(lit(0xffdf8c), 0, -0.206, 0, 0.13, 0.145, 0.13);
  lamp.rod(iron, 0, -0.289, 0, 0.158, 0.037, 0.157);
  lamp.rod(brass, 0, -0.273, 0, 0.166, 0.014, 0.167);
  for (let i = 0; i < 4; i++) {
    const a = i * PI * 0.5;
    lamp.rod(brass, 0.071 * sin(a), -0.205, 0.071 * cos(a), 0.015, 0.157, 0.015);
  }
  const lampBody = lamp.bake();
  lampBody.position.set(0, -0.322, 0.038);
  carry.add(lampBody);
  const pack = new Form();
  pack.box(0x462d22, 0, 1.091, -0.221, 0.439, 0.529, 0.282);
  pack.box(grain, 0, 1.231, -0.312, 0.462, 0.188, 0.192);
  pack.box(0x9c6734, 0, 1.303, -0.283, 0.462, 0.088, 0.298);
  for (const s of [-1, 1]) {
    pack.box(0xb68b54, s * 0.147, 1.096, -0.394, 0.044, 0.492, 0.047);
    pack.box(brass, s * 0.147, 1.133, -0.412, 0.073, 0.062, 0.036);
    pack.beam(0x7c4a2c, [s * 0.139, 1.305, -0.277], [s * 0.171, 1.37, 0.066], 0.035);
  }
  if (road === 0) {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.049,
        h = 1.441 + 0.045 * (i % 4);
      pack.beam(0x598055, [x, 1.324, -0.293], [x * 1.22, h, -0.411], 0.026);
      for (let j = 0; j < 3; j++) {
        const t = j * 0.63 + 0.52;
        pack.rock(
          [0x87b969, 0x46663a, 0xcfab4b][j],
          x * 1.19,
          h + 0.027 * j,
          -0.426 + 0.029 * j,
          0.05,
          0.153,
          0.057,
          -t,
          0.28,
          i * 0.271,
        );
      }
    }
  } else if (road === 1) {
    pack.beam(0xbd844c, [-0.279, 0.821, -0.41], [0.227, 1.414, -0.401], 0.057);
    pack.beam(iron, [-0.031, 1.616, -0.413], [0.431, 1.221, -0.399], 0.084, 0.073);
    pack.rod(brass, 0.167, 1.374, -0.407, 0.137, 0.092, 0.133);
    pack.beam(iron, [0.41, 1.249, -0.398], [0.425, 1.148, -0.388], 0.048, 0.066);
    pack.beam(iron, [-0.062, 1.592, -0.415], [0.051, 1.546, -0.415], 0.105);
  } else if (road === 2) {
    for (const s of [-1, 0, 1]) {
      pack.rod(0xefd6a0, s * 0.119, 1.438, -0.31, 0.108, 0.347 + 0.081 * s, 0.11, -0.163, 0.14);
      pack.rod(brass, s * 0.119, 1.497, -0.325, 0.119, 0.058, 0.119, -0.163, 0.14);
      pack.rod(0x451e17, s * 0.119, 1.614 + 0.04 * s, -0.335, 0.062, 0.018, 0.062, -0.163, 0.14);
    }
  } else {
    for (const d of [-1, 0, 1])
      pack.hoop(d ? 0x8d5b27 : 0xe2b457, -0.231 + d * 0.036, 1.122, -0.272, 0.212, 0.027, 0, PI / 2, 0, 20);
    pack.rod(0xc18e49, 0, 1.391, -0.294, 0.154, 0.612, 0.15, 0, 0, PI / 2);
    for (const s of [-1, 1]) pack.rod(iron, 0.176 * s, 1.391, -0.294, 0.163, 0.056, 0.16, 0, 0, PI / 2);
  }
  torso.add(pack.bake());
  const angle = new T.Quaternion(),
    point = new T.Vector3(),
    projection = new T.Matrix4().makeRotationX(0.064);
  const light = () => point.set(0, -0.206, 0).applyMatrix4(lampBody.matrixWorld).applyMatrix4(projection);
  function pose(index) {
    const running = index < 10,
      waiting = index === 10 || index === 11;
    const phase = running ? index * PI * 0.2 : 0;
    const wave = index === 12 ? 0.55 : index === 13 ? 0.97 : 0;
    const guard = index >= 14 ? (index === 14 ? 0.42 : 0.96) : 0;
    root.userData.stride(0.791 + index / 20, phase, 0, 0, wave, 0, 0);
    const lift = sin(phase);
    const stride = running ? 1 : 0;
    hips.position.y = 0.015 + (running ? 0.064 * abs(cos(phase)) - 0.027 : 0) - guard * 0.16;
    torso.rotation.x = 0.045 + stride * 0.071 + guard * 0.121;
    torso.rotation.y = 0.088 * lift;
    torso.position.z = -0.066 - stride * 0.022 - guard * 0.088;
    head.rotation.x = 0.02 - 0.037 * stride + 0.133 * guard - 0.126 * wave;
    head.rotation.y = -0.128 - (index === 11 ? 0.31 : 0) + 0.076 * lift;
    arms[0].rotation.x = -0.346 + lift * 0.194 - 0.133 * guard - 0.226 * wave;
    carry.rotation.x = -0.816 - 0.097 * cos(phase) - 0.391 * guard;
    if (!wave) {
      arms[1].rotation.x = -0.052 - lift * 0.647 - 0.291 * guard;
      arms[1].children[0].rotation.x = -0.284 - 0.591 * stride - guard * 1.294;
    }
    for (let j = 0; j < 2; j++) {
      const a = phase + j * PI;
      legs[j].rotation.x =
        stride * (-0.633 * sin(a) - 0.18 * Math.max(0, cos(a))) - guard * (j ? 0.288 : 0.74);
      legs[j].children[0].rotation.x =
        stride * (0.23 + 0.898 * Math.max(0, cos(a))) + guard * (j ? 1.12 : 0.92);
    }
    if (waiting) hips.position.y += index === 11 ? 0.012 : 0;
    root.userData.hitSurface.repose();
    carry.getWorldQuaternion(angle);
    lampBody.quaternion.copy(angle.invert());
    lampBody.rotateX(0.241 * lift - 0.07 * cos(phase));
  }
  return { root, pose, light, weave: 72, opaqueOnly: true };
}

// Two additional rows turn the four animated obstacles in depth. Each
// swaps a rear contact surface and a front silhouette under the same key
// light as the porters. The theatre rotates the resulting image in XY.
function freight(Art, row) {
  const { T, Form, alloy, lit } = Art;
  const side = [-1, 1],
    gold = alloy(0xd49443),
    iron = alloy(0x2d3140),
    silver = alloy(0xdac8a3),
    bronze = alloy(0x76402b),
    rim = alloy(0xffd178),
    red = alloy(0xab3627),
    slat = 0x744123;
  const tau = 2 * PI,
    dark = 0x392822;
  const root = new T.Group(),
    mounts = [];
  function stud(f, x, y, z, r = 1.61) {
    f.rod(iron, x, y, z, r * 2.4, 2, r * 2.4, PI / 2);
    f.rod(rim, x, y, z + 1.14, r * 1.88, 1.3, r * 1.88, PI / 2);
  }
  function ring(f, c, x, r, d, n = 20) {
    f.hoop(c, x, 0, 0, r, d, 0, PI / 2, 0, n);
  }
  function stem(f, c, x, r, w) {
    f.rod(c, x, 0, 0, r * 2, w, r * 2, 0, 0, PI / 2);
  }
  function disc(f, c, z, r, t) {
    f.rod(c, 0, 0, z, r * 2, t, r * 2, PI / 2);
  }
  function discHoop(f, c, z, r, d) {
    f.hoop(c, 0, 0, z, r, d, 0, 0, 0, 32);
  }
  for (let i = 0; i < 2; i++) {
    const f = new Form();
    if (!row && !i) {
      // Split fir trunk with stripped patches, hewn face, rope lashings,
      // fastening pins, cut branch and a spray of needles.
      stem(f, dark, 0, 20.7, 111);
      for (let k = 0; k < 16; k++) {
        const a = (k * tau) / 16;
        const sy = sin(a),
          cz = cos(a);
        const tint = [0x834523, 0x9c5a28, 0x583620, 0x774328, 0xa3692e][k % 5];
        f.box(tint, 0, sy * 20.82, cz * 20.82, 109, 8.16, 3.13, -a);
        for (let j = 0; j < 3; j++) {
          const d = 36 * j - 36,
            b = a - 0.041 + 0.073 * cos(k * 7 + j);
          f.beam(
            (k + j) % 2 ? 0x422718 : 0xcf873a,
            [d - 16, 22.7 * sin(b), 22.7 * cos(b)],
            [d + 14, 22.7 * sin(b + 0.071), 22.7 * cos(b + 0.071)],
            1.26,
          );
        }
      }
      for (const t of side) {
        stem(f, 0xd59a4c, t * 55.6, 19.5, 1.5);
        for (const [k, r] of [5, 13, 17.6].entries())
          ring(f, k === 0 ? 0xa45e2f : 0x935324, t * 56.37, r, 0.65);
        for (const a of [0.75, 2.47, 3.25, 5.46])
          f.beam(
            0x643417,
            [t * 56.66, 19 * sin(a), 19 * cos(a)],
            [t * 56.66, 11 * sin(a + 0.21), 11 * cos(a + 0.21)],
            1.332,
          );
        for (let n = 0; n < 4; n++)
          ring(f, [0x623919, 0xdaaf57, 0xc19743, 0x866037][n], t * 31 + n * 2.55, 23.26, 1.74);
        f.box(iron, t * 31 + 3.85, 0, 24, 13, 6.7, 4);
        for (const dx of side) stud(f, t * 31 + 3.84 + dx * 3.58, 0, 26);
      }
      f.beam(0x734323, [-24, 12, 5], [-43, 42, 5], 10, 11, true);
      f.beam(0xd7974f, [-42, 41.3, 5], [-44, 43.2, 5], 8, 9, true);
      f.beam(0x553924, [-33, 26, 5], [-59, 34, 8], 3.7);
      for (let j = 0; j < 10; j++) {
        const x = -36 - j * 2.1,
          y = 26 + 0.644 * j;
        f.rock(
          j % 2 ? 0x477340 : 0x243f31,
          x,
          y + 4 * (j % 2 ? 1 : -1),
          9,
          6.2,
          22 - j * 0.75,
          6,
          0.12,
          -0.27,
          j % 2 ? 0.88 : -0.63,
        );
      }
    } else if (!row) {
      // Ore cart on four flanged wheels. Follow each tapered panel with a
      // real pair of rails, corner braces, rivets and a glowing fee plate.
      f.box(iron, 0, -13, 0, 90, 8, 48);
      for (const t of side) {
        for (let j = 0; j < 4; j++) {
          const y = -9 + j * 8.6;
          f.box([0x6d3924, 0x8f5430, 0x714026, 0x945934][j], 0, y, t * 21.92, 88 + j * 3.9, 8.1, 3);
          f.box(j % 2 ? 0x75462c : 0x925635, t * (43.5 + 2 * j), y, 0, 3.12, 8.23, 45, 0, 0, -t * 0.214);
        }
        f.box(iron, t * 51.3, 23.3, 0, 5, 6, 50);
        f.box(iron, 0, 23.3, t * 24, 108, 6, 4);
        f.box(gold, 0, 25.1, t * 26.4, 107, 1.9, 1.4);
        f.box(bronze, 0, -11.6, t * 24, 94, 3, 3);
        for (const t2 of side) {
          f.box(iron, t2 * 44, 5.36, t * 23.8, 8.3, 38.1, 4.8, 0, 0, -0.177 * t2);
          f.box(gold, t2 * 18.7, 4, t * 23.3, 4.28, 33.8, 5.75);
          for (let j = 0; j < 3; j++) stud(f, t2 * (41.72 + j * 2.38), -7 + j * 12.5, t * 26.84, 1.76);
          for (const [c, z, d, h] of [
            [iron, 21, 25, 8],
            [bronze, 25.2, 19, 2],
            [iron, 26.2, 14, 2],
            [gold, 27.9, 7, 3.2],
          ])
            f.rod(c, t2 * 30, -22, t * z, d, h, d, PI / 2);
          f.hoop(silver, t2 * 30, -22, t * 25.32, 10.95, 1.16);
        }
      }
      f.box(bronze, 0, 5, 26, 20, 20, 2, 0, 0, 0.785);
      f.box(gold, 0, 5, 27.6, 16, 16, 1.5, 0, 0, 0.785);
      f.box(iron, 0, 5, 28.6, 12.8, 12.8, 1.5, 0, 0, 0.785);
      f.rock(lit(0xff8320), 0, 5, 29.5, 9.1, 14.6, 3.8);
      for (let n = 0; n < 21; n++)
        f.rock(
          [alloy(0x45332f), alloy(0x6e432a), 0xc75e20, iron, alloy(0xb96d30)][n % 5],
          ((n % 7) - 3) * 11.91,
          22 + 5.31 * sin(2 * n + 1),
          -11 + 12 * (n % 3),
          21,
          18,
          18,
          n * 0.44,
          n * 0.23,
          0.81,
        );
      for (let n = 0; n < 11; n++)
        f.rock(
          lit(0xff9831),
          31 * cos(n * 3),
          30 + 6.8 * sin(n * 1.4),
          13 * cos(n),
          9.3,
          5.31,
          7.63,
          n,
          0.21,
          n * 0.071,
        );
    } else if (!i) {
      // Broken moon dial with bronze calendar rings, blue inlays and a
      // raised compass needle. The cyan lens catches light on either side.
      const lapis = alloy(0x243560),
        cerulean = alloy(0x6685c4);
      disc(f, iron, -3, 39, 11);
      disc(f, lapis, 2, 35, 4);
      for (const [r, d, c] of [
        [42, 2.4, gold],
        [37, 1.3, rim],
        [31, 2, cerulean],
        [25, 1.26, silver],
        [21, 0.88, bronze],
      ])
        discHoop(f, c, 6, r, d);
      for (let n = 0; n < 24; n++) {
        const a = (tau * n) / 24,
          major = n % 3 === 0;
        f.box(
          major ? rim : silver,
          34 * sin(a),
          34 * cos(a),
          6,
          major ? 3 : 1.17,
          major ? 15 : 4,
          3,
          0,
          0,
          -a,
        );
        if (!major) continue;
        const long = n % 6 === 0;
        f.rock(long ? gold : silver, 39 * sin(a), 39 * cos(a), 3, 13, long ? 34 : 23, 12, 0.021, 0.39, -a);
        f.rock(
          long ? lit(0x94e8ff) : lapis,
          40 * sin(a),
          40 * cos(a),
          10,
          7.4,
          long ? 21 : 14,
          6,
          0.091,
          0.217,
          -a,
        );
        stud(f, 25 * sin(a), 25 * cos(a), 7);
      }
      for (let k = 0; k < 4; k++) {
        const a = PI * 0.5 * k;
        f.rock(
          k === 0 ? lit(0x7fdfff) : rim,
          13 * sin(a),
          13 * cos(a),
          11,
          12,
          k % 2 ? 21 : 34,
          8,
          0.03,
          0.42,
          -a,
        );
      }
      disc(f, bronze, 11.7, 13, 5.31);
      discHoop(f, rim, 14.7, 10.6, 1.8);
      f.rock(lit(0x5cbeff), 0, 0, 15.7, 18, 19, 12);
      f.rock(lit(0xfff9e2), -1.5, 1.5, 21.7, 7, 12, 3);
    } else {
      // A white-banded rescue cask, brass salvage loops and wet oak staves.
      stem(f, dark, 0, 27.21, 90);
      for (let k = 0; k < 16; k++) {
        const a = (tau * k) / 16;
        for (const s of side)
          f.box(
            [0x723b20, 0x945129, 0x874323, 0xb66537][k % 4],
            s * 21.3,
            sin(a) * 27.13,
            cos(a) * 27.13,
            44,
            10.62,
            3.7,
            -a,
          );
        f.box(0xe7d3aa, 0, sin(a) * 28.8, cos(a) * 28.8, 15, 10.26, 1.65, -a);
      }
      for (const s of side) {
        stem(f, 0x743619, 43 * s, 25, 6);
        stem(f, iron, 39 * s, 31.2, 8);
        ring(f, silver, 43 * s, 30, 1.81);
        ring(f, bronze, 47 * s, 24.6, 2.1);
        for (const n of [-1, 1]) ring(f, red, 14 * s + n * 2, 29.5, 2.61);
        for (let k = 0; k < 12; k++) {
          const a = (tau * k) / 12;
          f.rock(gold, 39 * s, sin(a) * 31.26, cos(a) * 31.26, 3.81, 3.81, 3.81);
        }
        f.hoop(gold, s * 49, 0, 0, 10, 2.58);
      }
      disc(f, red, 28, 16, 4.1);
      discHoop(f, rim, 30, 16.1, 1.67);
      for (const s of side) f.box(0xffdea1, 0, 0, 31, 5.2, 23.3, 2.44, 0, 0, 0.785 * s);
    }
    const actor = f.bake();
    actor.position.y = (foot - height / 2) / 1.36;
    actor.visible = i === 0;
    mounts.push(actor);
  }
  return {
    root,
    pose(index) {
      const selected = index >> 3,
        v = ((index % 8) - 3.5) / 3.5;
      const actor = mounts[selected];
      root.clear();
      root.add(actor);
      actor.visible = true;
      actor.rotation.set(
        0.112 + v * 0.203,
        selected ? -0.294 + v * 0.264 : -0.382 + v * 0.176,
        0.031 * v,
        "YXZ",
      );
    },
  };
}

function lampHalo(frame, point, scale) {
  const x0 = width / 2 + point.x * scale,
    y0 = foot - point.y * scale;
  for (let y = Math.max(0, Math.floor(y0) - 34); y <= Math.min(height - 1, y0 + 34); y++)
    for (let x = Math.max(0, Math.floor(x0) - 34); x <= Math.min(width - 1, x0 + 34); x++) {
      const d = Math.hypot(x + 0.5 - x0, y + 0.5 - y0);
      const shine = Math.max(0, 1 - d / 34) ** 2;
      if (!shine) continue;
      const p = (y * width + x) * 4,
        back = frame[p + 3] / 255,
        alpha = back + (1 - back) * shine * 0.571;
      for (let k = 0; k < 3; k++) {
        const c = frame[p + k] * back + [255, 165, 61][k] * shine * (0.592 - 0.143 * back);
        frame[p + k] = Math.min(255, Math.round(c / alpha));
      }
      frame[p + 3] = Math.round(255 * alpha);
    }
}
async function bake() {
  const Art = Bake.kit(["smith", "visage", "townsfolk"].map((n) => "js/frost/" + n + ".js"));
  const sheet = Buffer.alloc(steps * rows * width * height * 4);
  const ratio = 1.36;
  for (let k = 0; k < rows; k++) {
    const rig = k < people ? porter(Art, k) : freight(Art, k - people);
    for (let j = 0; j < steps; j++) {
      const model = Bake.geometry(Art, rig, j);
      const bounds = [model.left, model.right, model.top, model.bottom].map((x) => Math.round(x * ratio));
      if (
        bounds[0] < 2 - width / 2 ||
        bounds[1] > width / 2 - 2 ||
        bounds[2] > foot - 2 ||
        -bounds[3] > height - foot - 2
      )
        throw Error("Crop " + [k, j, bounds]);
      const rgba = Bake.raster(model, ratio);
      const clip = Buffer.alloc(width * height * 4);
      for (let y = 0; y < height; y++) {
        const start = 4 * ((Bake.height - height + y) * Bake.width + (Bake.width - width) / 2);
        clip.set(rgba.subarray(start, start + width * 4), y * width * 4);
      }
      if (rig.light) lampHalo(clip, rig.light(), ratio);
      for (let y = 0; y < height; y++)
        sheet.set(
          clip.subarray(y * width * 4, (y + 1) * width * 4),
          4 * width * (steps * (k * height + y) + j),
        );
    }
    Art.release(rig.root);
    console.log("escort", k);
  }
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: [
      "--disable-gpu",
      "--disable-webgl",
      "--disable-3d-apis",
      "--disable-software-rasterizer",
      "--disable-accelerated-2d-canvas",
    ],
  });
  try {
    const page = await browser.newPage();
    const image = await page.evaluate(
      ({ w, h, pixels }) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const bytes = atob(pixels),
          rgba = new Uint8ClampedArray(bytes.length);
        for (let k = 0; k < bytes.length; k++) rgba[k] = bytes.charCodeAt(k);
        c.getContext("2d").putImageData(new ImageData(rgba, w, h), 0, 0);
        return c.toDataURL("image/webp", 0.932).split(",")[1];
      },
      { w: width * steps, h: height * rows, pixels: sheet.toString("base64") },
    );
    const webp = Buffer.from(image, "base64");
    if (webp.toString("ascii", 8, 12) !== "WEBP") throw Error("WebP encoder missing");
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, "escorts.webp"), webp);
    console.log("escorts.webp", Math.ceil(webp.length / 1024), "KiB");
  } finally {
    await browser.close();
  }
}
if (require.main === module)
  bake().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
