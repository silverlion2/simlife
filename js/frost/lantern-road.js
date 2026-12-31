"use strict";
// Traveller's mileposts. The survey, the paving and the rider all share
// FrostLanes' centreline. These fittings leave the way open to a loaded stag.
Art.lanternRoad = (() => {
  const { T, pi, tau, tile } = Art;
  const { Work } = Art.waystones;
  const R = FrostReach,
    L = FrostLanes;
  const { cos, sin, min, max, abs, atan2, round } = Math;
  const dyes = [0xbd5940, 0x75aa6c, 0xd0933e, 0x69b6c9].map((c) => new T.Color(c));
  const sides = [-1, 1],
    shoulder = 1.76;
  const pair = ["Trail pillars", "Banner pillars", "Lantern bow"];
  const single = ["Trail marker", "Way sign", "Lamp standard"];
  const straight = [[0, 1]],
    bows = [...straight, [0.182, 1], [-0.182, 1], [0, 1.201], [0.182, 1.201], [-0.182, 1.201]];
  const sq = (p, q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
  function clear(p, plans) {
    // Test the actual foot on each verge. A valid hand-plotted route can
    // still cross a bridge, squeeze between trees or meet another route.
    if (R.water(p.x, p.z) < 0.94 || R.contact(p.x, p.z, 1.05) || R.road(p.x, p.z) < 1.37) return false;
    if (R.bridges.some((b) => abs(b.x - p.x) < b.len / 2 + 1.03 && abs(b.z - p.z) < b.width / 2 + 0.97))
      return false;
    if (R.clearings.some((c) => sq(p, c) < 9.12 ** 2) || R.camps.some((c) => sq(p, c) < 6.12 ** 2))
      return false;
    return !plans.some((t) => t && L.near(t, p) < 1.59);
  }
  function survey(plans) {
    const all = [];
    const order = plans
      .map((_, slot) => slot)
      .filter((slot) => plans[slot])
      .sort((a, b) => plans[b].tier - plans[a].tier || a - b);
    function place(slot, node, at, side, wantPair, reach) {
      const route = plans[slot],
        grade = route.tier;
      const low = max(0, at - reach),
        high = min(route.length, at + reach);
      const skip = order.indexOf(slot);
      let fallback = null;
      for (const delta of [0, 0.69, -0.69, 1.45, -1.45, 2.37, -2.37, 2.91, -2.91, 3.66, -3.66, 4.69, -4.69]) {
        const d = at + delta;
        if (d < low || d > high) continue;
        const base = L.sample(route, d);
        if (all.some((m) => sq(base, m.base) < (node < 0 ? 5.42 : 3.43) ** 2)) continue;
        // The most developed path owns a shared verge, in either direction.
        let shared = false;
        for (let i = 0; i < skip; i++)
          if (L.near(plans[order[i]], base) < 2.21) {
            shared = true;
            break;
          }
        if (shared) continue;
        const a = L.sample(route, d - 0.63),
          b = L.sample(route, d + 0.63);
        // At forks a slightly raked or longer span can keep both shafts
        // clear of the old carriageway. Never push a post into the aisle.
        const forward = sq(a, b) > 0.01 ? atan2(b.x - a.x, b.z - a.z) : base.angle;
        for (const [lean, span] of wantPair ? bows : straight) {
          const yaw = forward + lean;
          const right = cos(yaw) * shoulder * span,
            back = sin(yaw) * shoulder * span;
          const feet = [];
          for (const sign of [side, -side]) {
            const p = { x: base.x + sign * right, z: base.z - sign * back, angle: yaw + (sign < 0 ? pi : 0) };
            if (!clear(p, plans) || all.some((m) => m.feet.some((t) => sq(t, p) < 2.78 ** 2))) continue;
            if (
              grade &&
              R.contact(p.x + cos(p.angle) * 0.886 * span, p.z - sin(p.angle) * 0.886 * span, 0.74)
            )
              continue;
            feet.push(p);
          }
          if (!feet.length || (feet.length < 2 && (lean || span !== 1))) continue;
          const two = wantPair && feet.length === 2;
          const anchor = two ? { ...base, angle: yaw } : feet[0];
          const matrix = new T.Matrix4().makeRotationY(anchor.angle).setPosition(anchor.x, 0, anchor.z);
          if (two) matrix.scale(new T.Vector3(span, 1, 1));
          else if (node >= 0 && !grade) matrix.scale(new T.Vector3(1, 1.34, 1));
          const kind = (two ? pair : single)[grade];
          const marker = {
            kind,
            base,
            feet: two ? feet : [anchor],
            slot,
            node,
            at: d,
            dye: route.dye,
            matrix,
            bounds: new T.Sphere(new T.Vector3(anchor.x, two ? 2.2 : 1.48, anchor.z), two ? 4.52 : 2.08),
          };
          if (!two && wantPair) {
            fallback ??= marker;
            continue;
          }
          all.push(marker);
          return;
        }
      }
      if (fallback) all.push(fallback);
    }
    // End posts and the player's survey marks come before interval signs.
    for (const slot of order) {
      const road = plans[slot],
        n = road.nodes.length;
      const stops = road.stops.map((i) => road.metres[i]);
      for (const i of [0, n - 1, ...stops.slice(1, -1).map((_, i) => i + 1)]) {
        const radius = min(
          4.8,
          0.44 *
            min(i ? stops[i] - stops[i - 1] : Infinity, i === n - 1 ? Infinity : stops[i + 1] - stops[i]),
        );
        place(slot, i, stops[i], i % 2 ? 1 : -1, !i || i === n - 1 || road.tier === 2, radius);
      }
    }
    for (const slot of order) {
      const road = plans[slot];
      const spacing = [13.3, 12.68, 9.42][road.tier];
      const steps = max(1, round(road.length / spacing));
      for (let j = 1; j < steps; j++) {
        const d = (j * road.length) / steps;
        const spot = L.sample(road, d);
        const span =
          road.tier === 2 &&
          j % 4 === 0 &&
          !all.some((m) => m.kind === pair[2] && sq(m.base, spot) < 13 ** 2);
        place(slot, -1, d, (j + slot) % 2 ? 1 : -1, span, 2.43);
      }
    }
    return all;
  }

  const fir = tile(0, 0xbf8254, 1.31),
    oak = tile(0, 0x986245, 1.26);
  const slate = tile(2, 0xa2a4ae, 1.23),
    lime = tile(2, 0xc3b49f, 1.29);
  const iron = { tint: 0x384151, finish: 1 },
    bronze = { tint: 0xa3663d, finish: 1 },
    gold = { tint: 0xe6ae60, finish: 1 };
  const verdigris = { tint: 0x3f7b77, finish: 1 },
    silk = { tint: 0xffffff, finish: 2 };
  const glass = { tint: 0xffdc80, finish: 3 },
    bead = { tint: 0xf1cc82, finish: 4 },
    banner = { tint: 0xffffff, finish: 6 };
  const ivory = { tint: 0xf1d697, finish: 5 },
    rope = { tint: 0x593d31, finish: 5 };

  // Joinery, iron, enamel, silk and glass share the same instanced surface.
  // Keep the true position of each hanging lamp for the halo pass.
  class Milepost extends Work {
    constructor(mat) {
      super();
      this.stock = mat;
      this.finish = [];
      this.lamps = [];
      this.flex = 0;
    }
    start(paint) {
      this.kind = paint.finish || 0;
      return super.start({ ...paint, material: this.stock });
    }
    vertex(b, v, n, u, w, shade = 1) {
      const fall = this.flex ? min(1, max(0, (this.flex - v.y) / this.drop)) : 0;
      this.finish.push(this.kind, fall, 0);
      super.vertex(b, v, n, u, w, shade * (0.53 + 0.47 * min(1, max(0, v.y * 1.61))));
    }
    shape() {
      const { geometry } = this.bake().children[0],
        p = geometry.attributes.position;
      // Bake the falloff onto wood, stone and copper once. The sun and the
      // bare glass change together, without one dynamic light per lantern.
      for (let i = 0; i < p.count; i++) {
        let gain = 0;
        for (const light of this.lamps) {
          if (light.ground) continue;
          const r2 = (p.getX(i) - light.x) ** 2 + (p.getY(i) - light.y) ** 2 + (p.getZ(i) - light.z) ** 2;
          gain += light.power / (0.28 + 3.4 * r2);
        }
        this.finish[i * 3 + 2] = min(1.7, gain);
      }
      geometry.setAttribute("craft", new T.Float32BufferAttribute(this.finish, 3));
      return geometry;
    }
  }

  function escutcheon(f, x, y, z, r) {
    for (const s of sides) {
      const p = [x, y, s * (z + r * 0.41)];
      const rim = [
        [x, y + r * 1.43, s * z],
        [x - r, y, s * z],
        [x, y - r * 1.43, s * z],
        [x + r, y, s * z],
      ];
      for (let j = 0; j < 4; j++) f.face(j % 2 ? gold : bronze, [rim[j], rim[(j + 1) % 4], p]);
      f.rock(bead, x, y, s * (z + r * 0.397), r * 0.68, r * 1.41, r * 0.62);
      f.rock(silk, x, y, s * (z + r * 0.648), r * 0.431, r * 0.854, r * 0.286);
    }
  }
  function pillar(f, x, h, stone, w = 0.197) {
    if (stone) {
      f.turn(
        slate,
        x,
        0,
        0,
        [
          [-0.186, 0.294],
          [0.106, 0.294],
          [0.15, 0.255],
          [0.37, 0.204],
          [0.442, 0.228],
          [0.47, 0],
        ],
        1,
        8,
      );
      f.turn(
        lime,
        x,
        0.15,
        0,
        [
          [0, 0.26],
          [0.046, 0.246],
          [0.26, 0.223],
        ],
        1,
        8,
      );
      f.rod(iron, x, 0.442, 0, 0.44, 0.077, 0.44);
      f.rod(gold, x, 0.472, 0, 0.449, 0.019, 0.449);
    }
    const low = stone ? 0.419 : -0.178;
    f.box(fir, x, (h + low) / 2, 0, w, h - low, w);
    for (const y of [stone ? 0.626 : 0.16, h - 0.247]) {
      f.box(iron, x, y, 0, w + 0.044, 0.134, w + 0.044);
      f.box(bronze, x, y + 0.056, 0, w + 0.051, 0.031, w + 0.051);
      for (const s of sides) f.rock(gold, x, y - 0.012, s * (w * 0.5 + 0.019), 0.063, 0.066, 0.057);
    }
    f.box(silk, x, h - 0.414, 0, w + 0.021, 0.19, w + 0.021);
    f.box(gold, x, h - 0.498, 0, w + 0.023, 0.024, w + 0.023);
    f.box(iron, x, h, 0, w * 1.51, 0.072, w * 1.51);
    f.turn(
      verdigris,
      x,
      h,
      0,
      [
        [0.036, w],
        [0.147, 0.082],
        [0.207, 0],
      ],
      1,
      4,
      0,
      pi / 4,
    );
    f.rock(gold, x, h + 0.195, 0, 0.104, 0.192, 0.104);
  }
  function pennon(f, x, top, d, w, h, rich, clearance) {
    // A folded swallowtail with woven selvage, saltire and gilt seams.
    f.beam(bronze, [x, top, 0], [x + (w + 0.178) * d, top, 0], 0.051);
    f.rock(gold, x + d * (w + 0.168), top, 0, 0.129, 0.113, 0.108);
    const p = (u, v) => {
      const notch = max(0, 1 - abs(u - 0.5) * 2) * max(0, v - 0.684);
      // Reserve room for the shaft's widest collar and an inward gust.
      // The far selvage and the gilt end of the arm stay where they were.
      const across = clearance + (.12 + w - clearance) * u;
      return [
        x + d * (across + w * .048 * v * v),
        top - (v - 0.641 * notch) * h,
        0.051 * sin(8.43 * u + v) + 0.065 * v * v,
      ];
    };
    f.flex = top;
    f.drop = h;
    const rows = [0, 0.069, 0.536, 0.684, 0.801, 0.866, 1];
    const folds = rich ? [0, 0.079, 0.184, 0.336, 0.5, 0.664, 0.816, 0.921, 1] : [0, 0.25, 0.5, 0.75, 1];
    for (let i = 1; i < folds.length; i++)
      for (let j = 1; j < rows.length; j++) {
        const a = folds[i - 1],
          b = folds[i],
          l = rows[j - 1],
          r = rows[j];
        const hem = j === 1 || j === 5 || (rich && (i === 1 || i === folds.length - 1));
        const pigment = hem ? ivory : rich ? banner : silk;
        f.face(
          pigment,
          [p(a, l), p(b, l), p(b, r), p(a, r)],
          [
            [a, l],
            [b, l],
            [b, r],
            [a, r],
          ],
          [0.84 + 0.16 * cos(i), 1, 1, 0.79 + 0.16 * cos(i)],
        );
      }
    f.flex = 0;
  }

  function trail(f, two) {
    for (const d of two ? sides : [1]) {
      const x = two ? shoulder * d : 0,
        h = two ? 1.744 : 1.083;
      pillar(f, x, h, false, two ? 0.168 : 0.125);
      const y = two ? 0.861 : 0.44;
      f.box(oak, x, y, 0, two ? 0.263 : 0.161, two ? 0.574 : 0.298, 0.185);
      escutcheon(f, x, y, 0.097, two ? 0.126 : 0.078);
      pennon(f, x, h - 0.207, d, two ? 0.37 : 0.224, two ? 0.771 : 0.441, false, two ? .161 : .12);
    }
  }
  function signboard(f, x, y, s) {
    // Planks point along the route, even at an oblique bend.
    f.box(oak, x, y, 0, 0.274, 0.187, 1.057);
    const ends = [
      [-0.517, 0.087],
      [0.528, 0.087],
      [0.736, 0],
      [0.528, -0.087],
      [-0.517, -0.087],
    ];
    for (const b of sides) {
      const point = (z, q, depth = 0.142) => [x + b * depth, y + q, z * s];
      const p = ends.map(([z, h]) => point(z, h));
      f.face(fir, [p[0], p[1], p[3], p[4]]);
      f.face(silk, [p[1], p[2], p[3]]);
      f.face(bead, [point(0.208, 0.038, 0.145), point(0.456, 0, 0.145), point(0.208, -0.038, 0.145)]);
      for (const z of [-0.412, -0.166, 0.098]) f.rock(iron, x + b * 0.146, y, z * s, 0.044, 0.043, 0.043);
    }
    for (const q of [-0.087, 0.087])
      f.face(bronze, [
        [x - 0.143, y + q, s * 0.526],
        [x + 0.143, y + q, s * 0.526],
        [x + 0.143, y, s * 0.736],
        [x - 0.143, y, s * 0.736],
      ]);
  }
  function stone(f, two) {
    if (!two) {
      pillar(f, 0, 2.309, true, 0.193);
      signboard(f, 0, 1.682, 1);
      signboard(f, 0, 1.39, -1);
      pennon(f, 0, 2.061, 1, 0.366, 0.841, false, .176);
      return;
    }
    for (const d of sides) {
      const x = d * shoulder;
      pillar(f, x, 3.036, true, 0.243);
      escutcheon(f, x, 1.511, 0.13, 0.152);
      f.beam(oak, [x, 2.116, -0.089], [x + d * 0.613, 2.739, -0.142], 0.084);
      f.box(oak, x + 0.391 * d, 2.798, 0, 1.146, 0.115, 0.134);
      for (const q of sides) f.box(bronze, x + 0.393 * d, 2.814, q * 0.064, 1.147, 0.037, 0.02);
      pennon(f, x, 2.759, d, 0.713, 1.487, true, .167);
      f.sweep(
        iron,
        [
          [x, 2.825, 0, 0.063],
          [x + 0.429 * d, 3.024, 0, 0.042],
          [x + 0.832 * d, 3.054, 0, 0.037],
          [x + 0.921 * d, 3.147, 0, 0.026],
          [x + 0.892 * d, 3.247, 0, 0.009],
        ],
        5,
      );
      f.rock(gold, x + 0.429 * d, 3.022, 0, 0.156, 0.161, 0.16);
    }
  }

  function lantern(f, x, y, size, small = false) {
    const shell = (paint, rings, n) =>
      f.turn(
        paint,
        x,
        y,
        0,
        rings.map(([h, r]) => [h * size, r * size]),
        1,
        n,
      );
    const n = small ? 5 : 6;
    shell(
      glass,
      [
        [-0.196, 0.102],
        [-0.107, 0.151],
        [0.126, 0.151],
        [0.2, 0.094],
      ],
      n,
    );
    shell(
      iron,
      [
        [-0.254, 0],
        [-0.21, 0.134],
        [-0.169, 0.14],
        [-0.16, 0.091],
      ],
      n,
    );
    shell(
      bronze,
      [
        [0.138, 0.117],
        [0.16, 0.206],
        [0.205, 0.181],
        [0.279, 0.053],
        [0.29, 0],
      ],
      n,
    );
    if (!small) {
      for (const y0 of [-0.153, 0.142])
        f.rod(gold, x, y + y0 * size, 0, 0.303 * size, 0.038 * size, 0.303 * size);
      f.rock(bead, x, y - 0.275 * size, 0, 0.088 * size, 0.149 * size, 0.088 * size);
    }
    for (let j = 0; j < n; j++) {
      const t = (tau * j) / n + 0.019;
      f.box(
        bronze,
        x + 0.148 * size * sin(t),
        y,
        0.148 * size * cos(t),
        0.019 * size,
        0.329 * size,
        0.023 * size,
        0,
        t,
      );
    }
    f.lamps.push({ x, y, z: 0, width: 1.882 * size, power: small ? 0.502 : 0.801 });
  }
  function light(f) {
    pillar(f, 0, 2.91, true, 0.196);
    f.box(oak, -0.314, 2.792, 0, 1.182, 0.134, 0.148);
    f.box(gold, -0.337, 2.84, 0, 1.185, 0.037, 0.161);
    f.beam(iron, [0, 2.115, 0], [-0.476, 2.746, 0], 0.073);
    f.hoop(bronze, -0.611, 2.642, 0, 0.11, 0.019);
    lantern(f, -0.615, 2.198, 1.184);
    f.lamps.push({ x: -0.676, y: 0.035, z: 0, width: 4.023, power: 0.328, ground: true });
    pennon(f, 0, 2.574, 1, 0.41, 1.106, true, .148);
    escutcheon(f, 0, 1.241, 0.102, 0.115);
  }
  function arch(f) {
    for (const d of sides) {
      const x = d * shoulder;
      pillar(f, x, 4.294, true, 0.255);
      escutcheon(f, x, 1.438, 0.141, 0.167);
      f.box(iron, x, 3.218, 0, 0.328, 0.273, 0.328);
      f.box(gold, x, 3.322, 0, 0.351, 0.041, 0.351);
      f.box(fir, x + d * 0.339, 3.611, 0, 1.167, 0.118, 0.182);
      pennon(f, x, 3.553, d, 0.698, 1.794, true, .194);
      for (const sign of sides) {
        f.beam(bronze, [x, 3.284, sign * 0.119], [x + d * 0.414, 3.562, sign * 0.119], 0.051);
        f.rock(gold, x, 3.202, sign * 0.164, 0.127, 0.158, 0.047);
        for (const edge of sides) f.box(bronze, x + 0.091 * edge, 2.341, sign * 0.127, 0.019, 1.308, 0.016);
      }
      f.sweep(
        bronze,
        [
          [x, 3.639, 0, 0.097],
          [x + d * 0.449, 3.764, 0, 0.081],
          [x + d * 0.778, 3.984, 0, 0.069],
          [x + d * 0.813, 4.201, 0, 0.037],
          [x + d * 0.721, 4.32, 0, 0.012],
        ],
        5,
      );
      f.sweep(
        fir,
        [
          [x, 3.326, 0, 0.09],
          [x - d * 0.146, 3.947, 0, 0.089],
          [x - d * 0.428, 4.296, 0, 0.078],
          [x - d * 0.913, 4.623, 0, 0.057],
        ],
        6,
      );
      f.beam(gold, [x, 4.037, 0], [x - d * 0.347, 4.642, 0], 0.057);
      f.rock(bead, x + d * 0.449, 3.769, 0, 0.14, 0.14, 0.14);
    }
    // A pair of varnished bows meet at the brass keystone. The flexible
    // cable bows the other way under the weight of five lamps.
    const rib = (u) => 4.352 + 0.635 * (1 - u * u);
    const cord = (u) => 4.178 + 0.281 * u * u;
    const arc = (fn, r, z = 0, add = 0) =>
      Array.from({ length: 13 }, (_, i) => {
        const u = (i - 6) / 6;
        return [u * shoulder, fn(u) + add, z, r];
      });
    f.sweep(oak, arc(rib, 0.143), 8);
    f.sweep(verdigris, arc(rib, 0.105, 0, 0.112), 6);
    for (const z of [-0.127, 0.127]) f.sweep(gold, arc(rib, 0.027, z), 4);
    f.sweep(rope, arc(cord, 0.023), 4);
    f.box(iron, 0, 4.972, 0, 0.304, 0.459, 0.336);
    escutcheon(f, 0, 4.995, 0.174, 0.249);
    f.hoop(gold, 0, 4.438, 0, 0.153, 0.023);
    f.rock(bead, 0, 4.413, 0, 0.109, 0.214, 0.103);
    f.beam(bronze, [0, 4.756, 0], [0, 4.514, 0], 0.038);
    f.beam(bronze, [0, 4.309, 0], [0, 4.177, 0], 0.039);
    for (const d of sides) {
      f.sweep(
        bronze,
        [
          [d * 0.105, 4.873, 0, 0.055],
          [d * 0.392, 4.636, 0, 0.047],
          [d * 0.79, 4.49, 0, 0.037],
          [d * 0.964, 4.572, 0, 0.033],
          [d * 0.989, 4.69, 0, 0.017],
        ],
        5,
      );
      for (const z of sides) f.rock(gold, d * 0.723, rib(0.723 / shoulder), z * 0.138, 0.087, 0.101, 0.043);
    }
    for (const j of [-2, -1, 0, 1, 2]) {
      const x = 0.568 * j,
        scale = j === 0 ? 1.076 : abs(j) === 1 ? 0.581 : 0.724;
      const y = 3.866 + 0.079 * abs(j);
      f.beam(iron, [x, cord(x / shoulder) + 0.019, 0], [x, y + 0.267 * scale, 0], 0.018);
      lantern(f, x, y, scale, j !== 0);
    }
    for (const d of sides)
      f.lamps.push({ x: d * 0.714, y: 0.036, z: 0, width: 4.679, power: 0.19, ground: true });
  }
  const stock = [
    (f) => trail(f, true),
    (f) => stone(f, true),
    arch,
    (f) => trail(f, false),
    (f) => stone(f, false),
    light,
  ];

  // All routes of a given silhouette fit in one instanced draw. Compaction
  // moves the survey id and the dye with the instance, including on a turn.
  const common = `
  attribute vec3 roadStake;
  attribute vec3 roadInk;
  uniform vec4 roadLeg;
  uniform vec3 roadSky;
  varying vec3 vPost;
  varying vec3 vMark;
  varying vec3 vInk;
  float convoy() {
    if(abs(roadStake.x-roadLeg.x)>.25)return 0.;
    float t=roadSky.x;
    float pulse=.82+.17*sin(t*3.46)*roadSky.z;
    if(abs(roadStake.y-roadLeg.y)<.25)return pulse;
    float span=roadLeg.w-roadLeg.z;
    if(abs(span)<.01)return 0.;
    float u=(roadStake.z-roadLeg.z)/span;
    if(u<0.||u>1.)return 0.;
    float turn=cos(t*3.86-u*abs(span)*.55);
    return .194+.316*smoothstep(-.36,.953,turn)*roadSky.z;
  }
 `;
  const carving = `
    #include <begin_vertex>
    float spread=craft.y*roadSky.z;
    if(spread>0.){
      float drift=roadSky.x*2.79+instanceMatrix[3].x*1.17+instanceMatrix[3].z*.47;
      float fold=.097*sin(drift+position.y*3.9)+.039*cos(5.27*position.x-drift*1.283);
      float flick=.034*sin(drift*.71+position.y*2.746);
      if(roadWind.z<0.){
        transformed.z+=spread*fold;
        transformed.x+=spread*flick;
      }else{
        // Each instance has its own road bearing and width. The first
        // cloth row stays fastened, with less travel into the upright.
        float side=sign(position.x);
        float along=dot(normalize(instanceMatrix[0].xz),roadWind.xy)*side;
        float crossbar=dot(instanceMatrix[2].xz,roadWind.xy);
        float drag=side*(.113*max(0.,along)+.018*min(0.,along));
        float billow=.214*crossbar;
        float wave=.159+.417*roadWind.z;
        transformed.x+=spread*(spread*drag+wave*flick);
        transformed.z+=spread*(spread*billow+wave*fold);
        transformed.y+=.62*spread*spread*(drag*drag+billow*billow);
      }
    }
    vInk=roadInk;
    vPost=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    vMark=vec3(craft.x,convoy(),craft.z);
 `;
  const halo = `
    #include <begin_vertex>
    vec2 sheet=position.xy*roadInk.x;
    vec3 across=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
    vec3 above=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
    transformed=roadInk.z>.5?vec3(sheet.x,0.,-sheet.y):
       across*sheet.x+above*sheet.y+cross(across,above)*.147;
    vPost=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    vMark=vec3(0.,convoy(),roadInk.y);
    vInk=roadInk;
 `;
  const screen = `
   uniform vec3 roadSky;
   uniform vec3 roadRider;
   uniform float roadFloor;
   uniform vec4 roadAxis;
   varying vec3 vPost;
   varying vec3 vMark;
   varying vec3 vInk;
   float postCoverage() {
     if(roadAxis.w<0.||(vPost.y-roadFloor)<.085)return 1.;
     vec3 p=vPost-roadRider;
     float along=dot(p,roadAxis.xyz);
     vec3 slip=p-roadAxis.xyz*max(0.,along);
     slip.y*=.638;
     float span=.89+.57*smoothstep(.3,3.5,along)+
       1.57*smoothstep(.144,.689,along*roadAxis.w);
     float keep=smoothstep(span-.183,span+.163,length(slip));
     if((vPost.y-roadFloor)<3.12)keep=min(keep,smoothstep(.57,.871,length(p.xz)));
     return mix(1.,keep,smoothstep(.087,.221,(vPost.y-roadFloor)));
   }
 `;
  const varnish = `
    if(vMark.x<.5){
      diffuseColor.rgb*=texture2D(map,vMapUv).rgb;
    }else if(vMark.x>5.5){
      // The wind rose follows every fold. A derivative-sized edge keeps
      // the stitching legible when the rider passes below the standard.
      vec2 loom=(vMapUv-vec2(.5,.342))*vec2(1.,2.27);
      vec2 h=abs(loom);
      vec2 r=abs(mat2(.7071,-.7071,.7071,.7071)*loom);
      float cord=clamp(.451*length(fwidth(loom)),.004,.103);
      float cardinal=min(h.x+.26*h.y,h.y+.26*h.x)-.082;
      float saltire=min(r.x+.247*r.y,r.y+.247*r.x)-.054;
      float emblem=min(min(cardinal,saltire),abs(length(loom)-.205)-.015);
      float gem=1.-smoothstep(.052-cord,.052+cord,length(loom));
      vec3 thread=mix(vec3(.974,.678,.272),vInk*.213,gem);
      diffuseColor.rgb=mix(diffuseColor.rgb*vInk,thread,1.-smoothstep(-cord,cord,emblem));
    }else if(vMark.x>1.5&&vMark.x<2.5){
      diffuseColor.rgb*=vInk;
    }
 `;
  const enamel = `
   float candle=roadSky.y;
   float flicker=1.+roadSky.z*(.046*sin(roadSky.x*9.+vPost.x)+.026*sin(roadSky.x*13.72+vPost.z));
   vec3 honey=vec3(1.,.488,.139);
   if(vMark.x>.5&&vMark.x<1.5) {
     vec3 ray=isOrthographic?vec3(0.,0.,-1.):-normalize(vViewPosition);
     float reflection=(vec4(reflect(ray,normal),0.)*viewMatrix).y;
     float sky=pow(max(0.,1.-abs(reflection-.278)*1.79),3.);
     outgoingLight+=diffuseColor.rgb*vec3(.4,.59,.754)*sky;
   }
   if(vMark.x>2.5&&vMark.x<3.5) {
     outgoingLight=mix(outgoingLight,honey,.43+.531*candle);
     outgoingLight+=vec3(1.,.783,.371)*flicker*(.131+.577*candle+.68*vMark.y);
   }else{
     outgoingLight+=honey*(diffuseColor.rgb+.023)*vMark.z*(.139+.618*candle)*flicker;
     if(vMark.x>3.5&&vMark.x<4.5)outgoingLight+=vec3(1.,.843,.352)*(.061+vMark.y);
     if((vMark.x>1.5&&vMark.x<2.5)||vMark.x>5.5)outgoingLight+=mix(vInk,honey,.216)*vMark.y*.74;
   }
   #include <opaque_fragment>
 `;
  const gleam = `
   diffuseColor.a*=postCoverage()*vMark.z*(.084+.789*roadSky.y+.641*vMark.y);
   #include <opaque_fragment>
 `;
  function material(u, light) {
    const m = light
      ? Art.spill.clone()
      : new T.MeshPhongMaterial({
          map: Art.maps[0],
          vertexColors: true,
          side: T.DoubleSide,
          shininess: 19,
          specular: 0x232125,
        });
    m.userData.sharedMap = true;
    if (light) {
      m.vertexColors = false;
      m.color.setHex(0xff9a43);
      m.forceSinglePass = true;
    }
    m.customProgramCacheKey = () => (light ? "lanes/halo" : "lanes/milepost");
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader =
        common +
        (light ? "" : "attribute vec3 craft; uniform vec3 roadWind;\n") +
        shader.vertexShader.replace("#include <begin_vertex>", light ? halo : carving);
      let source = screen + shader.fragmentShader;
      if (!light)
        source = source.replace("#include <map_fragment>", varnish).replace(
          "#include <clipping_planes_fragment>",
          `
         #include <clipping_planes_fragment>
         if(postCoverage()<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
       `,
        );
      shader.fragmentShader = source.replace("#include <opaque_fragment>", light ? gleam : enamel);
    };
    return m;
  }

  function batch(root, geometry, mat, name, rows) {
    const mesh = new T.InstancedMesh(geometry, mat, rows.length);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = !mat.transparent;
    const attribute = () =>
      new T.InstancedBufferAttribute(new Float32Array(3 * rows.length), 3).setUsage(T.DynamicDrawUsage);
    const ink = attribute(),
      stake = attribute();
    geometry.setAttribute("roadInk", ink);
    geometry.setAttribute("roadStake", stake);
    root.add(mesh);
    return (altitude) => {
      let i = 0;
      for (const r of rows) {
        const m = r.marker;
        if (!m.visible) continue;
        mesh.setMatrixAt(i, r.matrix);
        if (altitude) {
          const a = mesh.instanceMatrix.array, k = 16 * i;
          const x = a[k + 12], z = a[k + 14];
          a[k + 13] += altitude(x, z);
          if (name !== "Lamp halos") {
            // Preserve plumb uprights and seat both ends of a gateway on
            // the ground, including the short drop toward the river.
            const reach = m.feet.length === 2 && name !== "Post shadows"
              ? Math.hypot(m.feet[0].x - m.feet[1].x, m.feet[0].z - m.feet[1].z) * 0.5 : 0.58;
            for (const j of [k, k + 8]) {
              const s = reach / Math.max(1e-5, Math.hypot(a[j], a[j + 2]));
              const dx = a[j] * s, dz = a[j + 2] * s;
              a[j + 1] += (altitude(x + dx, z + dz) - altitude(x - dx, z - dz)) / (2 * s);
            }
          }
        }
        const c = r.color;
        ink.setXYZ(i, c.r, c.g, c.b);
        stake.setXYZ(i, m.slot + 1, m.node + 1, m.at);
        i++;
      }
      mesh.visible = i > 0;
      mesh.count = i;
      if (!i) return;
      for (const data of [mesh.instanceMatrix, ink, stake]) {
        data.clearUpdateRanges();
        data.addUpdateRange(0, i * data.itemSize);
        data.needsUpdate = true;
      }
    };
  }
  function furnish(a, plans) {
    const fittings = a.root;
    while (fittings.children.length) Art.release(fittings.children[0]);
    a.plans = plans;
    a.markers = survey(plans);
    a.gather = [];
    const glows = [];
    for (const [i, name] of [...pair, ...single].entries()) {
      const members = a.markers.filter((m) => m.kind === name);
      if (!members.length) continue;
      const m = material(a.uniforms, false);
      const f = new Milepost(m);
      stock[i](f);
      const rows = members.map((marker) => ({ marker, matrix: marker.matrix, color: dyes[marker.dye] }));
      a.gather.push(batch(fittings, f.shape(), m, name, rows));
      for (const marker of members)
        for (const light of f.lamps) {
          const pos = new T.Vector3(light.x, light.y, light.z).applyMatrix4(marker.matrix);
          const matrix = new T.Matrix4().makeTranslation(pos.x, pos.y, pos.z);
          const color = { r: light.width, g: light.power, b: light.ground ? 1 : 0 };
          glows.push({ marker, matrix, color });
        }
    }
    if (glows.length)
      a.gather.push(
        batch(fittings, new T.PlaneGeometry(1, 1), material(a.uniforms, true), "Lamp halos", glows),
      );
    if (a.markers.length) {
      const bases = [];
      for (const marker of a.markers)
        for (const p of marker.feet) {
          const width = plans[marker.slot].tier ? 1.294 : 0.817;
          const matrix = new T.Matrix4().makeScale(width, 1, width).setPosition(p.x, 0.023, p.z);
          bases.push({ marker, matrix, color: dyes[marker.dye] });
        }
      const shade = new T.MeshBasicMaterial({
        map: Art.contact,
        transparent: true,
        opacity: 0.59,
        depthWrite: false,
      });
      shade.userData.sharedMap = true;
      const plane = new T.PlaneGeometry(1, 1).rotateX(-pi / 2);
      a.gather.push(batch(fittings, plane, shade, "Post shadows", bases));
    }
    a.glint = plans.some(Boolean) ? beacon() : null;
    if (a.glint) fittings.add(a.glint);
  }
  // A small segmented brass rose lies flush with the road at the actual
  // next stop. This also identifies deliveries on a bridge or in a clearing
  // where setting up permanent furniture would obscure the route.
  function beacon() {
    const f = new Work();
    const material = new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      forceSinglePass: true,
    });
    const color = { tint: 0xffdb84, material };
    const p = (angle, d) => [d * sin(angle), 0, d * cos(angle)];
    for (let i = 0; i < 32; i++) {
      const a = (tau * i) / 32,
        b = a + tau / 32;
      if (i % 8 === 0) {
        f.face(color, [p(a, 0.478), p(a + 0.105, 0.738), p(a, i === 0 ? 0.937 : 0.838), p(a - 0.105, 0.738)]);
      } else if (i % 8 !== 7) f.face(color, [p(a, 0.694), p(b, 0.694), p(b, 0.733), p(a, 0.733)]);
    }
    const mesh = f.bake().children[0];
    mesh.name = "Courier stop";
    mesh.visible = mesh.castShadow = mesh.receiveShadow = false;
    return mesh;
  }
  function delivery(a, relay, t) {
    const leg = a.uniforms.roadLeg.value;
    const cue = a.glint;
    leg.set(0, 0, 0, 0);
    if (!cue) return;
    cue.visible = false;
    if (!relay) return;
    const { slot, back, passed } = relay;
    const road = a.plans[slot];
    if (!road || !Number.isInteger(passed) || passed < 0 || passed >= road.stops.length) return;
    const index = back ? road.stops.length - 1 - passed : passed;
    const goal = road.metres[road.stops[index]];
    const start = passed ? road.metres[road.stops[index + (back ? 1 : -1)]] : goal;
    leg.set(slot + 1, index + 1, start, goal);
    const end = road.nodes[index];
    const tangent = L.sample(road, goal + (back ? -0.044 : 0.044));
    cue.visible = true;
    cue.rotation.y = tangent.angle + (back ? pi : 0);
    cue.position.set(end.x, 0.04, end.z);
    cue.material.opacity = 0.54 + 0.105 * sin(t * 3.46);
    cue.scale.setScalar(0.944 + 0.039 * cos(t * 3.46));
  }
  const stores = new WeakMap();
  function build(view) {
    const root = new T.Group();
    root.name = "Surveyed roads";
    stores.set(root, {
      root,
      frustum: new T.Frustum(),
      projection: new T.Matrix4(),
      aim: new T.Vector3(),
      uniforms: {
        roadSky: { value: new T.Vector3() },
        roadWind: { value: new T.Vector3(0, 0, -1) },
        roadLeg: { value: new T.Vector4() },
        roadRider: { value: new T.Vector3() },
        roadFloor: { value: 0 },
        roadAxis: { value: new T.Vector4() },
      },
    });
    step(view, root, 0);
    return root;
  }
  function step(view, root, dt) {
    const a = stores.get(root);
    const { game, camera } = view;
    const plans = L.list(game.s);
    let dirty = a.plans !== plans;
    if (dirty) furnish(a, plans);
    root.visible = !!game.range && !!a.glint;
    if (!root.visible) return;
    const fx = view.feedback !== 0;
    const t = fx ? game.time || 0 : 0;
    const r = game.range,
      sun = r.sun || 0,
      phase = FrostOutlands.phase(sun);
    const night = phase === 1 ? 1 : phase === 3 ? 0 : T.MathUtils.smoothstep(sin(sun * tau), -0.7071, 0.7071);
    const u = a.uniforms;
    u.roadSky.value.set(t, night, fx ? 1 : 0);
    const air = FrostFlagstaffArt.breeze(view, 0, a.wind ??= {});
    if (air) u.roadWind.value.set(air.x, air.z, air.strength);
    else u.roadWind.value.set(0, 0, -1);
    delivery(a, r.relay, t);
    const focus = r.scout || game.h;
    camera.updateMatrixWorld();
    a.frustum.setFromProjectionMatrix(
      a.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const eye = u.roadRider.value,
      axis = u.roadAxis.value;
    eye.set(focus.x, 1.085 + 0.326 * (r.ride?.mix || 0), focus.z);
    if (r.scout || r.pitch) axis.set(0, 0, 0, -1);
    else if (camera.isPerspectiveCamera) {
      const dir = a.aim.copy(camera.position).sub(eye);
      const inverse = 1 / max(0.01, dir.length());
      axis.set(dir.x * inverse, dir.y * inverse, dir.z * inverse, inverse);
    } else {
      const dir = camera.getWorldDirection(a.aim);
      axis.set(-dir.x, -dir.y, -dir.z, 0);
    }
    const altitude = view.rangeGround?.userData.highlands?.altitude;
    u.roadFloor.value = altitude?.(focus.x, focus.z) || 0;
    eye.y += u.roadFloor.value;
    const camp = r.pitch ?? game.s.range?.tent;
    const radius = camera.isPerspectiveCamera
      ? (view.scene?.fog?.far || 68) + 11
      : max(32, camera.top * 2 + 5);
    for (const m of a.markers) {
      const d = sq(m.base, focus);
      if (altitude) {
        const { center } = m.bounds;
        center.y = (m.feet.length === 2 ? 2.2 : 1.48) + Art.hills.offset(view, center);
      }
      const visible =
        d < radius * radius &&
        (d < 9 ** 2 || a.frustum.intersectsSphere(m.bounds)) &&
        !(camp && (sq(camp, m.base) < 3.05 ** 2 || m.feet.some((p) => sq(p, camp) < 3.39 ** 2)));
      if (visible !== m.visible) {
        m.visible = visible;
        dirty = true;
      }
    }
    if (dirty) for (const collect of a.gather) collect(altitude);
  }
  return { build, step };
})();
