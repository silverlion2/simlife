"use strict";
// All measurements are local to a named joint. A fitting never floats in
// camera space. Both the dressing room and the live hero use the same kit.
Art.attire = (() => {
  const { T, Form, alloy, lit, pi, tau } = Art;
  const { brooch, leaf, mount, chain, crest } = Art.craft;
  const A = FrostArsenal;
  const ink = 0x131825,
    bright = alloy(0xd6e2ea),
    leather = 0x47251c,
    black = alloy(0x252435);
  const both = [-1, 1];
  // The same red house cloak in field wool, silver trim, wine velvet
  // and bright court gold. The lighthouse and each custom channel take
  // priority over the clothier's stock colours.
  const mantles = [
    [0x541f24, 0x967c57],
    [0x7f2941, 0xb7cddd],
    [0x731c48, 0xe3b96d],
    [0xb41628, 0xffce82],
  ];
  function parts(root, equip) {
    const ring = equip[2]?.imprint;
    const setting = FrostLivery.detail(equip[2]);
    const gemDye = setting ? FrostLivery.dye(setting, "gem") : ring?.dye;
    const signet = equip[2];
    const pearl = !(
      root.crest ||
      signet?.tier ||
      signet?.plus ||
      signet?.soul ||
      ring?.hallmark ||
      ring?.polish ||
      ring?.stones?.length ||
      gemDye
    );
    const palette = FrostLivery.palette;
    return A.slots.map((_, i) => {
      const g = equip[i] || A.blank(i);
      const m = g.imprint;
      const look = FrostLivery.detail(g);
      const dye = look?.dye ?? m?.dye ?? 0,
        skin = m?.skin || 0,
        polish = m?.polish || 0,
        tier = g.tier;
      // Keep colours upstream of the normal chased metal, lacquer and
      // wear shaders. The last socket still dictates the stone's light.
      const shade = palette[dye][1];
      const drape = look?.cloth || dye,
        rim = look?.edge || dye,
        jewel = look?.gem || dye;
      const socket = m?.stones.at(-1);
      // The harbour smith works raw steel and field brass. Cut stones,
      // soul work, an explicit finish or even one requested colour take
      // priority. In particular a hidden livery never alters a real item.
      const field = !(
        tier || g.plus || g.soul || m?.hallmark || socket !== undefined ||
        root.crest || polish || dye || drape || rim || jewel
      );
      const mantle = i === 8 && !root.crest ? mantles[tier] : null;
      const cloth = drape ? palette[drape][4] : mantle?.[0] ?? (field ? 0x512129 : root.cloth);
      const trim = root.crest || tier === 3 ? 0xffce82 : field ? 0x977c55 : 0xe0af5c;
      const border = rim ? palette[rim][2] : mantle?.[1] ?? trim;
      const gem =
        socket !== undefined
          ? Number.parseInt(A.stones[socket][4].slice(1), 16)
          : jewel
            ? palette[jewel][3]
            : root.crest
              ? root.gem
              : [0x9ab0a7, 0x6bdbff, 0xc395ff, 0xffbe54][tier];
      const source = dye
        ? Art.chased(shade)
        : root.crest
          ? root.steel
          : tier
            ? Art.chased([0, 0x42698e, 0x443962, 0x31374f][tier])
            : Art.chased(field ? 0x454745 : 0x56595d);
      const address = (i + 1) * 8 + polish;
      const tag = (paint) => ({ ...paint, polish: address });
      const steel = tag(source);
      return {
        ...root,
        soul: g.soul || 0,
        hallmark: m?.hallmark || 0,
        school: g.soul ? FrostHeritage.bySlot[i].school : 0,
        soulTint: g.soul ? FrostHeritage.colors[FrostHeritage.bySlot[i].school] : 0,
        skin,
        headType: i === 0 ? A.fletching.read(m) : 0,
        edging: i === 9 ? m?.edging : undefined,
        lining: i === 1 ? m?.lining : undefined,
        sole: i === 3 ? m?.sole : undefined,
        balance: i === 0 ? A.balance(skin, m?.weight) : null,
        dye: dye || drape,
        hem: look?.hem || 0,
        tailored: !!(look && (look.edge || look.cloth || look.gem || look.hem)),
        cloth,
        border,
        tier,
        grade: tier,
        polish,
        gem,
        steel,
        // Use the same slot stamp on rawhide, turned metal and the rings
        // they cover. A spark on a buckle must not name the neighbouring kit.
        hide: tag(Art.hide(drape ? cloth : [0x533327, 0x372a24, 0x432630, 0x281e1c][tier])),
        welt: tag(Art.hide(drape ? border : [0x967359, 0x79644f, 0x885e46, 0x725633][tier])),
        mail: tag(Art.links(field ? 0x4c5055 : source.tint)),
        field,
        pearl,
        inlay: field ? Art.lacquer(0x596659) : lit(gem),
        sigil: gemDye ? palette[gemDye][3] : root.sigil,
        edge: tag(alloy(border)),
        panel: tag(Art.lacquer(cloth)),
        runes: m?.stones || [],
        sabaton: i === 3 && dye ? steel : tag(root.sabaton),
        temper: g.plus,
        word: A.word(m),
      };
    });
  }
  // Raised bezels are struck into the plate, with their stems ending
  // behind it. The last two rings make the cut of the stone. Unset glass
  // reflects light from the room. A ring lights just its own small pins.
  function collet(f, p, x, y, z, w, h, stem, small = false, lean = 0) {
    const stone = small ? (p.pearl ? Art.lacquer(0x6098a1) : lit(p.sigil)) : p.inlay;
    const depth = w * 0.41;
    const face = z < 0 ? -1 : 1;
    const chamfer = small ? 0.748 : 0.541;
    const edge = p.edge;
    const points = (r, relief) => Array.from({ length: 8 }, (_, i) => {
      // The axial tips of the main setting are longer than its corners.
      const a = i * pi * 0.25, q = i % 2 ? r * chamfer * Math.SQRT2 : r;
      const u = w * q * Math.cos(a);
      return [x + u * face, y + h * q * Math.sin(a), z + (relief - u * lean) * face];
    });
    let rim = points(0.72, -stem);
    function band(material, r, relief, shade, light) {
      const next = points(r, relief);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        f.face(material, [rim[i], rim[j], next[j], next[i]], undefined, [shade, shade, light, light]);
      }
      rim = next;
    }
    band(black, 1, -depth, 0.48, 0.96);
    band(edge, 0.853, -0.703 * depth, 0.814, 1.346);
    if (!small) {
      band(p.steel, 0.694, -0.721 * depth, 0.47, 0.901);
      band(edge, 0.586, -0.512 * depth, 0.681, 1.323);
    }
    band(black, small ? 0.618 : 0.518, -0.621 * depth, 0.86, 0.59);
    band(stone, small ? 0.406 : 0.321, -0.088 * depth, 0.63, 1.057);
    const table = [x - w * 0.077 * face, y + h * 0.146, z];
    for (let i = 0; i < 8; i++)
      f.face(stone, [rim[i], rim[(i + 1) % 8], table], undefined, [0.864, 0.864, 1.337]);
    if (small) return;
    for (const d of both) {
      // A pair of burnished clamps crosses the lip at the narrow waist.
      const a = [x + d * w * 0.79, y, z - face * depth * 0.73];
      const b = [x + d * w * 0.366, y, z - face * depth * 0.044];
      leaf(f, edge, bright, a, b, w * 0.128);
    }
  }
  // A shallow, burred rivet with a faceted return. The undercut seats
  // inside the leather. Reuse its vertices on the hundreds of small pins.
  function stud(f, paint, x, y, z, r, yaw = 0) {
    const mesh = f.start(paint), base = mesh.p.length / 3;
    const normal = new T.Vector3(), point = normal.clone();
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let j = 0; j < 2; j++) {
      const h = r * (j ? 0.416 : -0.579), radius = r * (j ? 0.808 : 1);
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) * tau / 6, u = Math.cos(a), v = Math.sin(a);
        const n = j ? 1.055 : 0.21;
        point.set(x + c * u * radius + s * h, y + v * radius, z - s * u * radius + c * h);
        normal.set(c * u + s * n, v, -s * u + c * n).normalize();
        f.vertex(mesh, point, normal, 0, 0, j ? 1.064 + 0.269 * v : 0.388);
      }
    }
    point.set(x + 0.696 * r * s, y, z + 0.696 * r * c);
    f.vertex(mesh, point, normal.set(s, 0, c), 0, 0, 1.251);
    for (let i = 0; i < 6; i++) {
      const a = base + i, b = base + (i + 1) % 6;
      mesh.idx.push(a, b, b + 6, b + 6, a + 6, a, a + 6, b + 6, base + 12);
    }
  }
  // The ranger's ring shirt gathers into the belt and hangs below it.
  // Its folds live in the mesh, so the chain texture and contact marks
  // follow them from the workbench into the field.
  function hauberk(f, p) {
    const cuts = [
      [0.753, 0.349, 0.263, 0.085, 0.552],
      [0.781, 0.354, 0.259, 0.086, 1.133],
      [0.934, 0.329, 0.244, 0.053, 0.878],
      [1.036, 0.318, 0.238, 0.039, 0.552],
      [1.098, 0.288, 0.233, 0.019, 0.549],
      [1.181, 0.301, 0.241, 0.034, 0.738],
      [1.221, 0.309, 0.246, 0.037, 1.143],
      [1.249, 0.296, 0.24, 0.017, 0.677],
      [1.289, 0.304, 0.244, 0.026, 1.029],
      [1.342, 0.306, 0.248, 0.024, 0.882],
      [1.446, 0.307, 0.251, 0.022, 0.974],
      [1.613, 0.359, 0.269, 0.019, 1.082],
      [1.69, 0.353, 0.259, 0.021, 0.864],
      [1.764, 0.279, 0.206, 0.019, 0.663],
      [1.796, 0.151, 0.123, 0.014, 0.567],
    ];
    const rows = cuts.map(([y, width, depth, drape], j) => Array.from({ length: 32 }, (_, i) => {
      const a = tau * i / 32, h = Math.cos(a);
      const fold = Math.sin(a * 9 + y * 3.1) + 0.431 * Math.sin(13 * a - y * 2);
      const wave = 1 + drape * (fold + 0.221 * Math.cos(3 * a + y));
      const drop = j < 2 ? 0.018 * h * h + 0.004 * fold : 0.0047 * Math.sin(a * 5 + j);
      return new T.Vector3(Math.sin(a) * width * wave, y - drop, h * depth * wave);
    }));
    surface(f, p.mail, rows, cuts.map(c => c[4]));
    // Bind the cut edges in hide. A short row of real free links hangs
    // in the gaps between each tasset and the front skirts.
    for (const d of both) {
      const knots = [];
      for (let i = 1; i <= 9; i++) {
        const k = rows[0][(32 + d * i) % 32];
        knots.push([k.x, k.y + 0.006, k.z, 0.009]);
        if (i <= 2 || i > 7) continue;
        f.hoop(i % 2 ? p.steel : p.edge, k.x, k.y - 0.007, k.z, 0.0145, 0.0034,
          i % 2 ? 0.39 : -0.434, d * i * 0.201, 0, 7);
      }
      f.sweep(p.hide, knots, 5);
    }
  }
  // Hip defences wrap the flank. One wet-formed tasset on the ranger,
  // three overlapping lames on the lion harness and two on a field coat.
  function fauld(f, p, d) {
    const hide = p.skin === 2, count = hide ? 1 : p.skin === 1 ? 3 : 2;
    const at = (u, t, relief) => {
      const a = 1.41 * u;
      const flare = 0.111 + t * 0.085 + relief;
      return [
        d * (0.21 + Math.cos(a) * flare),
        1.104 - t * (0.282 + 0.043 * Math.cos(a)) + 0.015 * u,
        0.014 + Math.sin(a) * (0.197 + 0.047 * t + relief),
      ];
    };
    for (let j = 0; j < count; j++) {
      const a = j / count, b = (j + 1) / count;
      const levels = [[a, -0.016], [a + 0.113 / count, 0.003], [b - 0.068, 0.006], [b - 0.036, 0.013], [b, 0.006]];
      const tone = [0.275, 0.791, 1.111, 1.196, 0.462];
      let left = levels.map(([t, h]) => at(-1, t, h));
      for (let i = 1; i <= 10; i++) {
        const u = i * 0.2 - 1;
        const right = levels.map(([t, h]) => at(u, t, h));
        for (let k = 1; k < levels.length; k++) {
          const shade = k > 2 ? hide ? p.welt : p.edge : hide ? p.hide : p.steel;
          const points = [left[k - 1], left[k], right[k], right[k - 1]];
          const ao = [tone[k - 1], tone[k], tone[k], tone[k - 1]];
          if (d > 0) { points.reverse(); ao.reverse(); }
          f.face(shade, points, undefined, ao);
        }
        if (i === 2 || i === 5 || i === 8) {
          const pin = at(u, b - 0.124 / count, 0.009);
          stud(f, p.edge, ...pin, 0.011, d * (pi / 2 - 1.41 * u));
        }
        left = right;
      }
    }
  }
  function cuirass(f, p) {
    for (const d of both) fauld(f, p, d);
    if (p.skin === 2) {
      hauberk(f, p);
      return;
    }
    const heavy = p.skin === 1;
    const n = 24;
    f.turn(p.mail, 0, 0, 0, [
      [0.768, 0.35], [0.811, 0.355], [1.06, 0.294], [1.41, 0.243],
      [1.612, 0.255], [1.696, 0.205], [1.789, 0.108],
    ], 0.741, n);
    // The armholes turn inward beneath the pauldrons. Crease the front
    // slightly at the sternum and leave space under each arm for a strap.
    const shell = [
      [1.281, 0.268, 0.224, 0.002, 0.429],
      [1.433, 0.306, 0.242, 0.003, 0.716],
      [1.5, 0.309, 0.244, 0.003, 0.874],
      [1.578, 0.322, 0.261, 0.053, 1.093],
      [1.653, 0.341, 0.263, 0.109, 1.118],
      [1.705, 0.326, 0.242, 0.133, 0.752],
      [1.728, 0.319, 0.231, 0.143, 1.237],
      [1.728, 0.306, 0.218, 0.144, 0.349],
      [1.696, 0.257, 0.186, 0.141, 0.268],
    ];
    const circumference = (fn) => Array.from({ length: n }, (_, i) => fn(i * tau / n));
    const rows = shell.map(([height, width, depth, drop]) => circumference((a) => {
      const x = Math.sin(a), z = Math.cos(a);
      const tuck = Math.pow(x, 6) * drop;
      const ridge = (heavy ? 0.026 : 0.016) * Math.max(0, z) ** 44;
      const swell = 0.016 * x * x * z;
      return new T.Vector3(x * (width - tuck * 0.235), height - tuck, depth * z + ridge + swell);
    }));
    surface(f, p.steel, rows, shell.map(c => c[4]));
    for (const d of both) {
      const edge = [];
      for (let i = 1; i <= 11; i++) {
        const k = (n + d * i) % n, v = rows[6][k];
        edge.push([v.x, v.y, v.z, 0.0092]);
        if (i === 4 || i === 8) {
          const y = rows[3][k];
          stud(f, p.edge, y.x, y.y, y.z, 0.013, d * i * tau / n);
        }
      }
      f.sweep(p.edge, edge, 6);
      if (!heavy) {
        wings(f, p, d);
        f.sweep(p.edge, [
          [d * 0.289, 1.646, 0.131, 0.009],
          [d * 0.222, 1.569, 0.197, 0.012],
          [d * 0.126, 1.501, 0.234, 0.009],
          [0, 1.461, 0.261, 0.006],
        ], 5);
      }
      // The steel front hooks to the back along two leather catches.
      const ring = (i, k) => rows[i][n / 2 + d * k];
      const path = [ring(5, 0), ring(4, 1), ring(3, 2), ring(2, 3), ring(1, 4)];
      f.sweep(p.edge, path.map(v => [v.x, v.y, v.z - 0.001, 0.006]), 5);
      for (const j of [2, 4]) {
        const point = (k, h, rise) => {
          const v = ring(j, 6 + k);
          return [v.x - d * rise, v.y + h, v.z];
        };
        for (const k of [-1, 0]) {
          f.face(p.hide, [point(k, -0.018, 0.006), point(k, 0.018, 0.006),
            point(k + 1, 0.018, 0.006), point(k + 1, -0.018, 0.006)]);
          stud(f, p.edge, ...point(k === -1 ? -1 : 1, 0, 0.006), 0.01, -d * pi * 0.5);
        }
        f.beam(p.edge, point(0, -0.022, 0.006), point(0, 0.022, 0.006), 0.012);
      }
    }
    if (!heavy) {
      collet(f, p, 0, 1.572, 0.313, 0.083, 0.129, 0.137);
      if (!p.field) f.glow(0, 1.58, 0.332, p.gem, 0.214, 0.39);
    }
    // Each abdominal lame rolls over the one below. The returns, trim
    // and rivets use the same points, including the dip at the front.
    for (let j = 0; j < 3; j++) {
      const y = 1.173 + 0.091 * j;
      const w = 0.268 + 0.021 * j + (heavy ? 0.017 : 0);
      const h = 0.222 + 0.017 * j + (heavy ? 0.019 : 0);
      const at = (a, up, lip) => {
        const x = Math.sin(a), z = Math.cos(a);
        const rise = (0.029 + j * 0.004) * Math.abs(x) + 0.014 * (1 - z);
        return new T.Vector3(x * (w + lip), y + rise + up, z * (h + lip) + 0.011);
      };
      const folds = [[0, -0.023], [0, 0.005], [0.009, 0.011], [0.023, 0.009], [0.079, -0.004], [0.129, -0.014]];
      const band = folds.map(([up, lip]) => circumference(a => at(a, up, lip)));
      surface(f, j === 1 && heavy ? p.panel : p.steel, band, [0.388, 1.155, 1.283, 0.939, 0.926, 0.418]);
      const edge = band[2].map(v => [v.x, v.y, v.z, heavy ? 0.0076 : 0.0048]);
      f.sweep(p.edge, [...edge, edge[0]], 4);
      for (const d of both) {
        for (const i of [1, 4, 8]) {
          const a = i * d * tau / n;
          const pin = at(a, 0.041, 0.006);
          stud(f, p.edge, pin.x, pin.y, pin.z, i === 1 ? 0.008 : 0.011, a);
        }
      }
    }
  }
  // The feathered wings on a cuirass have a dark return and a raised
  // ridge. Each tip sinks into the steel at the bend of the ribs.
  function wings(f, p, side) {
    for (let i = 0; i < 3; i++) {
      const reach = 0.282 - 0.044 * i;
      const root = [side * 0.022, 1.591 - 0.038 * i, 0.274 - i * 0.006];
      const tip = [side * reach, 1.666 - 0.052 * i, 0.139 + 0.012 * i];
      const upper = [side * (0.136 - 0.013 * i), 1.626 - 0.041 * i, 0.241];
      const lower = [side * (0.115 - 0.011 * i), 1.564 - 0.039 * i, 0.252];
      const peak = [side * (0.114 - 0.012 * i), 1.592 - 0.039 * i, 0.271];
      const seat = [peak[0], peak[1], 0.195];
      const rim = side > 0 ? [root, lower, tip, upper] : [root, upper, tip, lower];
      for (let k = 0; k < 4; k++) {
        const a = rim[k], b = rim[(k + 1) % 4];
        f.face(p.edge, [a, b, peak], undefined, [0.849, 0.846, 1.27]);
        f.face(black, [b, a, seat]);
      }
    }
  }
  // Weld the last sector to the first. Interpolated normals carry the
  // highlight across the seam at the centre of the face and scarf.
  function surface(f, paint, row, tone) {
    const n = row[0].length;
    const mesh = f.start(paint);
    const first = mesh.p.length / 3;
    const du = new T.Vector3();
    const dv = new T.Vector3();
    for (let j = 0; j < row.length; j++) {
      const band = row[j];
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        du.subVectors(band[next], band[(i + n - 1) % n]);
        dv.subVectors(row[Math.min(row.length - 1, j + 1)][i], row[Math.max(0, j - 1)][i]);
        f.vertex(mesh, band[i], du.cross(dv).normalize(), 0, 0, tone[j]);
        if (!j) continue;
        const a = first + j * n + i;
        const b = first + j * n + next;
        mesh.idx.push(a - n, b - n, b, a - n, b, a);
      }
    }
  }
  // The scarf bunches at the two clasps. A tucked seam with a small
  // running stitch follows the cloth itself, including its central dip.
  // The open collar stays below the coif for all head rotations.
  function scarf(f, p, bare) {
    const n = 24;
    const rings = [
      [1.68, 0.271, 0.49, 0.012],
      [1.699, 0.319, 0.76, 0.021],
      [1.718, 0.354, 1.19, 0.022],
      [1.727, 0.357, 0.952, 0.024],
      [1.733, 0.347, 0.536, 0.022],
      [1.741, 0.365, 1.271, 0.02],
      [1.752, 0.366, 1.12, 0.017],
      [1.763, 0.342, 0.643, 0.011],
      [1.771, 0.335, 0.563, 0.009],
      [1.777, 0.338, 1.199, 0.006],
      [1.787, 0.304, 1.086, 0.005],
      [bare ? 1.798 : 1.83, 0.253, 0.866, 0.005],
      [bare ? 1.807 : 1.847, 0.184, 1.115, 0.002],
      [bare ? 1.801 : 1.86, 0.103, 0.601, 0.001],
    ];
    const row = rings.map(([y, radius, , drop], j) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i * tau) / n;
        const front = Math.max(0, Math.cos(a)) ** 4;
        const ripple = Math.sin(5 * a + 0.351 * j);
        const lift = (1 - Math.abs(Math.cos(a)) ** 2) * Math.sin(2 * a - 0.135 * j);
        const r = radius + 0.003 * ripple + 0.002 * lift;
        return new T.Vector3(
          Math.sin(a) * r,
          y - front * drop + 0.0051 * lift + 0.0021 * ripple,
          Math.cos(a) * 0.82 * r,
        );
      }),
    );
    surface(f, p.cloth, row, rings.map(q => q[2]));
    const lip = [], yarn = p.edge;
    for (let i = n - 4; i <= n + 4; i++) {
      const { x, y, z } = row[5][i % n];
      lip.push([x, y, z + 0.002, 0.0041]);
      if (i === n + 4) break;
      const to = row[5][(i + 1) % n];
      const line = (k, h) => [x + k * (to.x - x), y + k * (to.y - y) + h, z + k * (to.z - z) + 0.003];
      for (let j = 0; j < 3; j++) {
        const u = (j + 0.25) / 3;
        f.face(yarn, [line(u, 0.008), line(u + 0.041, 0.008), line(u + 0.167, 0.014), line(u + 0.138, 0.014)]);
      }
    }
    f.sweep(yarn, lip, 5);
    if (p.crest) waves(f, p, row[6]);
  }
  // Each Tideblade engraving earns a pair of overlapping enamel scales.
  // Follow the actual pleated collar, even with a dyed chest or a helmet
  // that has no room for the winged crest.
  function waves(f, p, ring) {
    const enamel = Art.lacquer(p.beacon ?? p.gem);
    const at = (u, v, lift) => {
      const i = Math.floor(u), start = ring[(i + ring.length) % ring.length];
      const stop = ring[(i + ring.length + 1) % ring.length];
      const t = u - i;
      const x = start.x + t * (stop.x - start.x);
      const y = start.y + t * (stop.y - start.y);
      const z = start.z + t * (stop.z - start.z);
      return [x * (1 + lift / 0.36), y + v + 0.009 * Math.abs(u), z * (1 + lift / 0.297)];
    };
    function scale(side, u, width, slope, radius, lift) {
      const profile = (k, depth) => [
        at(side * (u - width * k), -slope * k, depth),
        at(side * u, -radius * k, depth),
        at(side * (u + width * k), slope * k, depth),
        at(side * u, radius * k, depth),
      ];
      const base = profile(0.91, -0.011);
      const rim = profile(1, lift * 0.59);
      const stone = profile(0.682, lift * 0.84);
      const apex = at(side * u, 0, lift);
      const face = (paint, points, shade) =>
        f.face(paint, side < 0 ? points.reverse() : points, undefined, shade);
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        face(black, [base[j], base[k], rim[k], rim[j]]);
        face(p.edge, [rim[j], rim[k], stone[k], stone[j]]);
        const light = [0.756, 0.462, 1.331, 1.123][j];
        face(enamel, [stone[j], stone[k], apex], [light, light, light]);
      }
    }
    for (const side of both)
      for (let j = p.crest; j > 0; j--)
        scale(side, j * 0.552, 0.395, 0.019, 0.016, 0.026 - j * 0.004);
    scale(1, 0, 0.333, 0, 0.032, 0.028);
  }
  // A collar carries the boss's metal outside the soul setting. All facets
  // are authored in the scale and orientation of the host socket, including
  // the smaller settings on rings and the moving split shoulder plates.
  function hallmark(f, p, x, y, z, r, depth) {
    const id = p.hallmark;
    const jewel = FrostHallmark.marks[id - 1];
    const metal = { ...alloy(jewel.rim), polish: p.steel.polish };
    const light = lit(jewel.stone);
    const shadow = { ...alloy(0x192234), polish: p.steel.polish };
    const radius = r * (p.soul ? 1.27 : 0.96);
    const point = (u, v, h) => [x + u * radius, y + v * radius, z + h * r];
    const radial = (a, l, h) => point(l * Math.sin(a), l * Math.cos(a), h);
    const gem = (a, b, w) => leaf(f, metal, light, a, b, r * w);
    const sides = [0, 10, 8, 6, 10, 12][id];
    if (p.soul) {
      // Four lugs tie the boss ring to the existing collet, leaving the
      // face of the soul jewel and its rank pins unobstructed.
      for (let j = 0; j < 4; j++) {
        const a = ((j + 0.5) * pi) / 2;
        f.beam(metal, radial(a, 0.731, 0.159), radial(a, 1.027, 0.209), r * 0.197, r * 0.134);
      }
    } else {
      // The tapered shank reaches the metal beneath even on concave forms.
      f.turn(
        shadow,
        x,
        y,
        z,
        [
          [-depth, r * 0.46],
          [-r * 0.21, r * 0.91],
          [r * 0.23, r * 1.02],
          [r * 0.32, r * 0.78],
          [r * 0.32, 0],
        ],
        1,
        sides,
        pi / 2,
      );
      f.hoop(light, x, y, z + r * 0.344, r * 0.704, r * 0.044, 0, 0, 0, sides);
      if (id === 5) {
        f.rock(black, x, y, z + r * 0.409, r * 1.4, r * 1.4, r * 0.28);
        f.beam(metal, point(0, 0, 0.59), point(-0.32, 0.52, 0.6), r * 0.095);
        f.beam(metal, point(0, 0, 0.59), point(0.51, 0.15, 0.6), r * 0.077);
        f.rock(light, x, y, z + 0.667 * r, r * 0.29, r * 0.29, r * 0.29);
      } else {
        // A cut jewel with differently lit shoulders, distinct from a rune hole.
        gem(point(0, -0.73, 0.43), point(0, 0.73, 0.43), 0.464);
        leaf(f, bright, light, point(0.067, -0.406, 0.594), point(-0.112, 0.408, 0.598), 0.137 * r);
      }
    }
    f.hoop(metal, x, y, z + r * 0.234, radius, r * 0.126, 0, 0, 0, sides);
    switch (id) {
      case 1:
        for (const s of both) {
          // The tines fork from a continuous, tapering antler.
          const start = point(s * 0.74, -0.55, 0.201);
          const base = point(s * 1.28, 0.131, 0.22);
          const elbow = point(s * 1.36, 0.757, 0.321);
          f.sweep(
            metal,
            [
              [...start, r * 0.151],
              [...base, r * 0.156],
              [...elbow, r * 0.104],
              [...point(s * 1.033, 1.621, 0.478), r * 0.012],
            ],
            6,
          );
          gem(base, point(s * 1.82, 0.679, 0.376), 0.133);
          gem(elbow, point(s * 1.654, 1.349, 0.449), 0.102);
          leaf(f, metal, bright, base, point(s * 0.896, 0.881, 0.43), 0.119 * r);
        }
        gem(point(0, -0.776, 0.26), point(0, -1.485, 0.346), 0.217);
        break;
      case 2:
        // Fire teeth sweep around the throat in the same direction.
        for (let j = 0; j < 8; j++) {
          const a = (j * tau) / 8;
          leaf(
            f,
            shadow,
            metal,
            radial(a, 0.91, 0.133),
            radial(a + 0.362, j % 2 ? 1.539 : 1.748, 0.291),
            0.298 * r,
          );
          gem(radial(a, 0.95, 0.362), radial(a + 0.321, j % 2 ? 1.444 : 1.619, 0.452), 0.122);
        }
        break;
      case 3:
        for (let j = 0; j < 6; j++) {
          const a = (j * pi) / 3;
          leaf(f, bright, p.steel, radial(a, 0.84, 0.193), radial(a, 1.849, 0.41), 0.285 * r);
          gem(radial(a, 1.071, 0.381), radial(a, 1.741, 0.524), 0.168);
          for (const s of both)
            leaf(f, metal, bright, radial(a, 1.211, 0.287), radial(a + s * 0.24, 1.534, 0.35), 0.094 * r);
        }
        break;
      case 4:
        for (const s of both) {
          const spines = [
            point(s * 1.566, 1.342, 0.471),
            point(s * 1.867, 0.69, 0.319),
            point(s * 1.782, 0.022, 0.167),
            point(s * 1.385, -0.663, 0.06),
          ];
          for (let j = 0; j < spines.length; j++) {
            const foot = point(s * 0.771, 0.453 - 0.339 * j, 0.23);
            if (j) {
              const face = [foot, spines[j - 1], spines[j]];
              f.face(p.panel, face);
              f.face(p.panel, face.reverse());
            }
            leaf(f, metal, light, foot, spines[j], 0.176 * r);
          }
        }
        gem(point(0, -0.856, 0.208), point(0, -1.446, 0.314), 0.255);
        break;
      case 5:
        for (let j = 0; j < 12; j++) {
          const a = (j * tau) / 12;
          const tall = j % 3 === 0;
          leaf(
            f,
            metal,
            tall ? light : bright,
            radial(a, 0.937, 0.212),
            radial(a, tall ? 1.664 : 1.316, 0.341),
            r * (tall ? 0.201 : 0.106),
          );
        }
        break;
    }
  }
  // Follow three neighbouring points of the solved cloth. This keeps the
  // clasp on the outside of the yoke during a dash, impact, bow draw or fall.
  function pinMark(mesh, p) {
    if (!p?.hallmark && (!p?.tailored || p.device)) return;
    const f = new Form(),
      { T } = Art;
    if (p.hallmark) hallmark(f, { ...p, soul: 0 }, 0, 0, 0, 0.087, 0.047);
    else {
      // The tailor uses an unmarked horizontal toggle. A real trophy
      // replaces it at this same clasp, never underneath another plate.
      const width = mesh.userData.harness ? 0.116 : 0.166;
      for (const d of both) {
        leaf(f, p.steel, p.edge, [0, 0, -0.014], [d * width, 0.022, -0.017], 0.042, p.panel, 0.54);
        f.sweep(
          p.edge,
          [
            [d * width, 0.022, -0.033, 0.007],
            [d * width * 0.72, 0.018, 0.006, 0.011],
            [d * 0.046, -0.013, 0.009, 0.008],
            [0, -0.053, -0.001, 0.004],
          ],
          5,
        );
      }
      f.rock(p.steel, 0, 0, -0.012, 0.112, 0.128, 0.048);
      f.rock(p.edge, 0, 0, 0.006, 0.083, 0.102, 0.041);
      f.rock(lit(p.gem), 0, 0, 0.021, 0.052, 0.074, 0.035);
    }
    const pin = mount(mesh, f);
    const { widthSegments: width } = mesh.geometry.parameters;
    const a = mesh.geometry.attributes.position;
    const stride = width + 1;
    const center = stride + Math.round(width * (mesh.userData.harness ? 0.723 : 0.5));
    const basis = new T.Matrix4(),
      right = new T.Vector3(),
      up = right.clone(),
      normal = right.clone(),
      tmp = right.clone();
    mesh.userData.pinMark = () => {
      right.fromBufferAttribute(a, center - 2).sub(tmp.fromBufferAttribute(a, center + 2));
      up.fromBufferAttribute(a, center - stride).sub(tmp.fromBufferAttribute(a, center + stride));
      if (mesh.userData.inertia && !mesh.userData.harness) {
        // The clasp has two hooks at the collar. Follow their span more
        // than a single fold travelling under the tip of the pin.
        right
          .add(tmp.fromBufferAttribute(a, center - stride - 2))
          .sub(tmp.fromBufferAttribute(a, center - stride + 2));
        up.addScaledVector(tmp.fromBufferAttribute(a, center - stride), 2).addScaledVector(
          tmp.fromBufferAttribute(a, center),
          -2,
        );
      }
      up.normalize();
      normal.crossVectors(right, up).normalize();
      right.crossVectors(up, normal).normalize();
      pin.position.fromBufferAttribute(a, center).addScaledVector(normal, 0.033);
      pin.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, normal));
    };
    mesh.userData.pinMark();
  }
  // A chased collet, element-cut stone and one through five raised rank
  // marks. Dimensions stay in the space of each fitting. The same faces
  // are baked into the wardrobe piece and into the knight's moving rig.
  function seal(f, p, x, y, z, r, depth = r * 1.389) {
    if (p.hallmark) hallmark(f, p, x, y, z, r, depth);
    if (!p.soul) return;
    const tone = p.soulTint,
      fire = lit(tone),
      luster = alloy(0xffe2a7);
    const school = p.school;
    const angle = school === 0 ? 0.163 : 0;
    const path = (a, h, d) => [x + Math.sin(a) * r * h, y + Math.cos(a) * r * h, z + r * d];
    const tube = (v, h, d, w) =>
      f.hoop(v, x, y, z + r * d, r * h, r * w, 0, 0, angle, school === 1 ? 10 : school === 2 ? 6 : 8);
    // Taper into solid metal even on an undercut helmet or curved shield.
    f.sweep(
      p.steel,
      [
        [x, y, z - depth, 0.56 * r],
        [x, y, z - 0.64 * r, 0.768 * r],
        [x, y, z - 0.144 * r, 0.972 * r],
      ],
      8,
    );
    f.sweep(
      p.edge,
      [
        [x, y, z - 0.664 * r, 0.771 * r],
        [x, y, z - 0.515 * r, 0.884 * r],
      ],
      8,
    );
    f.rock(black, x, y, z - 0.144 * r, r * 2.33, r * 2.19, r * 1.21);
    f.rock(p.panel, x, y, z + 0.17 * r, r * 2.21, r * 2.03, r * 0.481);
    tube(p.edge, 1, 0.219, 0.121);
    tube(fire, 0.77, 0.337, 0.044);
    // Long shards for frost, a fluted corona for flame, and alternating
    // rays for lightning. Physical seals carry a split pair of antlers.
    for (const d of both) {
      if (school === 0) {
        const a = path(d * 1.898, 0.681, 0.29),
          b = path(d * 1.376, 1.184, 0.47),
          c = path(d * 0.854, 1.725, 0.63);
        f.sweep(
          luster,
          [
            [...a, 0.117 * r],
            [...b, 0.151 * r],
            [...c, 0.033 * r],
          ],
          5,
        );
        leaf(f, p.edge, fire, b, path(d * 1.21, 1.737, 0.541), 0.13 * r);
      } else {
        for (let j = 0; j < (school === 3 ? 2 : 3); j++) {
          const a = (0.506 + 0.577 * j) * d;
          const radius = school === 1 ? 1.3 + 0.19 * (j % 2) : school === 2 ? 1.582 : j ? 1.116 : 1.64;
          leaf(
            f,
            p.edge,
            j % 2 ? luster : fire,
            path(a, 0.819, 0.161),
            path(a + (school === 3 ? 0.43 : 0), radius, 0.387),
            0.159 * r,
          );
        }
      }
    }
    const side = school === 3 ? 0.51 : 0;
    leaf(
      f,
      fire,
      luster,
      path(pi + side, 0.646, 0.594),
      path(side, school === 1 ? 0.878 : 0.716, 0.607),
      r * (school === 1 ? 0.384 : 0.546),
    );
    for (let i = 0; i < p.soul; i++) {
      const a = pi + (i - (p.soul - 1) * 0.5) * 0.433;
      leaf(f, luster, fire, path(a, 0.874, 0.42), path(a, 1.481, 0.551), r * 0.166);
    }
    if (p.soul >= 4) tube(luster, 0.646, 0.498, 0.052);
    if (p.soul === 5) leaf(f, fire, luster, path(0, 0.729, 0.473), path(0, 2.017, 0.534), r * 0.219);
  }
  // One cut per successful temper, grouped in threes. The four alloys
  // change the reflection of the stroke, never the finish of its host.
  // Map each corner through the original triangle diagonal. A gilded
  // bevel sits just proud of the flat, well inside its cutting edge.
  const alloys = A.alloys.map((tone) => alloy(tone));
  function strike(f, p, k, face, low = 0, high = 1, vertical = false, outward = 0, width = 1) {
    if (!(k < p.temper && k >= 0 && k < 12)) return;
    const [a, b, c, d] = face;
    const axis = new T.Vector3().fromArray(a);
    const up = new T.Vector3().fromArray(b).sub(axis);
    up.cross(new T.Vector3().fromArray(d).sub(axis)).normalize();
    if (outward * up.z < 0) up.negate();
    const point = (s, t, h) => {
      const along = low + s * (high - low);
      const x = vertical ? t * width : along,
        y = vertical ? along : t * width;
      const x1 = 1 - Math.max(x, y),
        x2 = Math.max(x - y, 0);
      const x3 = Math.min(x, y),
        x4 = Math.max(y - x, 0);
      return [0, 1, 2].map((j) => a[j] * x1 + b[j] * x2 + c[j] * x3 + d[j] * x4 + up.getComponent(j) * h);
    };
    const end = k % 3 === 2;
    const rim = [
      point(0.069, 0.078, 0.00046),
      point(end ? 0.883 : 0.621, 0.223, 0.00046),
      point(0.937, 0.918, 0.00046),
      point(0.372, end ? 0.902 : 0.723, 0.00046),
    ];
    if (vertical) rim.reverse();
    const metal = { ...alloys[Math.floor(k / 3)], polish: p.steel.polish };
    const crest = point(0.5, 0.51, 0.00189);
    for (let j = 0; j < 4; j++) {
      const tint = [0.764, 1.247, 0.971, 0.788][j];
      f.face(j === 3 && !end ? black : metal, [rim[j], rim[(j + 1) % 4], crest], undefined, [
        tint,
        tint,
        1.172,
      ]);
    }
  }
  function bindSeal(f, p, offhand) {
    if (!p.soul && !p.hallmark) return;
    if (offhand) return seal(f, p, 0, 0, p.honor ? 0.422 : p.skin ? 0.348 : 0.291, 0.119);
    const [y, z, r] = [
      [0.78, 0.079, 0.078],
      [1.282, 0.306, 0.114],
      [1.285, 0.458, 0.137],
      [0.3, 0.227, 0.076],
      [0.79, 0.111, 0.074],
      [2.384, 0.192, 0.092],
      [0.221, 0.098, 0.064],
    ][p.skin];
    seal(f, p, 0, y, z, r);
  }
  function socketMarks(f, p, x, y, z, vertical = true) {
    for (let i = 0; i < p.runes.length; i++) {
      const color = Number.parseInt(A.stones[p.runes[i]][4].slice(1), 16);
      const shift = i * 0.078;
      const px = x + (vertical ? 0 : shift),
        py = y + (vertical ? shift : 0);
      // Even the third socket follows the curvature of a bow. The shank
      // reaches into the steel under the gem without piercing the reverse.
      const bow = vertical && p.skin === 3;
      const seat = bow ? z - 0.053 * i
        : p.balance?.fitted && (p.skin === 1 || p.skin === 2) && Math.abs(py - p.balance.y) < 0.107 ? 0.13 : z;
      f.turn(p.edge, px, py, seat, [
        [-Math.min(0.117, seat), 0.014], [-0.019, 0.018], [-0.011, 0.032], [0, 0.032],
      ], 1, 6, pi / 2);
      f.rock(black, px, py, seat, 0.065, 0.078, 0.042);
      f.rock(lit(color), px, py, seat + 0.017, 0.042, 0.057, 0.03);
    }
  }
  // The rawhide core is sandwiched between the two steel rims. Every
  // strip shares the exact vertices of the board used by guard rays.
  function board(f, p, a, b) {
    const at = ([x, y], z) => [x, y, z];
    const core = Art.hide(0x50291e);
    const cap = FrostGuardFace.crown(1);
    for (const [lo, hi, paint] of [
      [-0.026, -0.014, p.steel],
      [-0.014, -0.008, p.edge],
      [-0.008, 0.026, core],
      [0.026, 0.033, p.edge],
      [0.033, cap, p.steel],
    ]) {
      f.face(paint, [at(a, lo), at(b, lo), at(b, hi), at(a, hi)], undefined, [0.691, 0.834, 1.03, 1.106]);
    }
  }
  // Find the radius of a point on the actual heater board. The distance
  // to an edge changes at the two lower corners, so a circular boss alone
  // leaves several of the studs and wing tips unsupported.
  function compass(f, p, outline) {
    const height = (x, y) => {
      let r = 0;
      for (let i = 0; i < outline.length; i++) {
        const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % outline.length];
        r = Math.max(r, (x * (by - ay) - y * (bx - ax)) / (ax * by - ay * bx));
      }
      return FrostGuardFace.crown(r);
    };
    const point = (x, y, h = 0) => [x, y, height(x, y) + h];
    function vane(rim, peak) {
      for (let k = 0; k < rim.length; k++) {
        const a = rim[k], b = rim[(k + 1) % rim.length];
        f.face(k % 2 ? p.steel : p.edge, [a, b, peak], undefined, [0.83, 0.959, 1.42]);
      }
    }
    for (const d of both) {
      vane([
        point(-0.038, d * 0.049, 0.013),
        point(0, d === 1 ? 0.371 : -0.421, -0.002),
        point(0.038, d * 0.049, 0.013),
      ], point(0, d * 0.145, 0.038));
      vane([
        point(d * 0.05, 0.035, 0.013),
        point(d * 0.263, 0.03, -0.002),
        point(d * 0.05, -0.035, 0.013),
      ], point(d * 0.133, 0.01, 0.048));
      for (let i = 0; i < 4; i++) {
        const x = 0.22 - i * 0.018, y = 0.232 - 0.054 * i;
        vane([
          point(d * 0.071, y - 0.096, 0.001),
          point(d * x, y, -0.002),
          point(d * (x - 0.037), y - 0.064, -0.002),
        ], point(d * (0.047 + x * 0.451), y - 0.061, 0.013));
        f.rock(p.edge, ...point(d * (0.289 - i * 0.021), -0.054 * i, 0.002), 0.022, 0.022, 0.024);
      }
    }
    f.turn(p.steel, 0, 0, 0.2, [
      [-0.067, 0.127], [-0.022, 0.142], [0.011, 0.124], [0.02, 0.109], [0.031, 0.081],
    ], 1, 16, pi / 2);
    f.hoop(p.edge, 0, 0, 0.222, 0.108, 0.016, 0, 0, 0, 18);
    collet(f, p, 0, 0, 0.275, 0.087, 0.093, 0.121, true);
    if (!p.pearl) f.glow(0, 0, 0.279, p.sigil, 0.272, 0.47);
  }
  // The same detents that determine inertia place the smith's fittings.
  // Keep them on the flats or the haft. They never extend blade reach.
  function ballast(f, p, limb = /** @type {number[][]|null} */ (null), sign = 1) {
    const b = p.balance;
    if (!b?.fitted) return;
    const y = b.y,
      rim = p.edge,
      coal = alloy(0x242431),
      inlay = lit(p.gem);
    const brass = { ...alloy(0xf7c377), polish: p.steel.polish };
    if (limb) {
      // Mount to the actual sloping limb on each side of the grip.
      // The two cheeks sit outside the bowstring's plane of travel.
      const i = limb.findIndex(([u]) => u >= y);
      const [l, a, ra] = limb[i - 1],
        [r, z, rb] = limb[i];
      const t = (y - l) / (r - l);
      const h = a + t * (z - a),
        rad = ra + t * (rb - ra);
      const theta = Math.atan2(z - a, r - l) * sign;
      (f.group.userData.ballast ??= []).push([0, y * sign, h]);
      for (const s of both) {
        const x = s * (rad + 0.012);
        f.rock(rim, x, y * sign, h, 0.071, 0.197, 0.127, theta);
        f.rock(coal, x + s * 0.011, y * sign, h, 0.064, 0.153, 0.111, theta);
        f.rock(brass, x + s * 0.019, y * sign, h, 0.059, 0.112, 0.086, theta);
        f.rock(inlay, x + s * 0.038, y * sign, h, 0.032, 0.071, 0.057, theta);
      }
      return;
    }
    if (p.skin === 0 || p.skin === 6) {
      const curved = p.skin === 6,
        x = curved ? [0.002, 0.014, 0.018, 0.012, -0.021][b.band] : 0;
      const tilt = curved && b.band === 4 ? 0.341 : 0;
      f.group.userData.ballast = [[x, y, 0]];
      for (const face of both) {
        // Split the inset alongside the fuller and leave the sockets exposed.
        const z = face * (curved ? 0.043 : 0.041);
        f.rock(coal, x, y, z * 0.66, 0.108, 0.212, 0.05, 0, 0, tilt);
        for (const side of both) {
          const edge = side * (curved ? 0.054 : 0.042);
          const fillet = (v, w, depth, width) => [
            x + v * edge - w * Math.sin(tilt),
            y + w,
            depth * face,
            width,
          ];
          f.sweep(
            brass,
            [
              fillet(0.17, -0.111, 0.038, 0.003),
              fillet(1.05, -0.037, 0.035, 0.014),
              fillet(1.05, 0.037, 0.035, 0.014),
              fillet(0.17, 0.111, 0.038, 0.003),
            ],
            6,
          );
          f.rock(rim, x + edge, y, z, 0.052, 0.077, 0.04, 0, 0, tilt);
          f.rock(inlay, x + edge, y, z + face * 0.014, 0.03, 0.052, 0.025, 0, 0, tilt);
        }
      }
      return;
    }
    f.group.userData.ballast = [[0, y, 0]];
    const rad = p.skin === 5 ? 0.074 : p.skin === 4 && b.band !== 4 ? 0.079 : 0.1;
    f.turn(
      coal,
      0,
      y,
      0,
      [
        [-0.085, 0.038],
        [-0.081, rad * 0.92],
        [-0.05, rad * 1.069],
        [0.05, rad * 1.069],
        [0.081, rad * 0.92],
        [0.085, 0.038],
      ],
      1,
      12,
    );
    for (const d of both) {
      f.turn(
        brass,
        0,
        y + d * 0.055,
        0,
        [
          [-0.021, rad * 0.811],
          [-0.01, rad * 1.189],
          [0.01, rad * 1.189],
          [0.021, rad * 0.811],
        ],
        1,
        12,
      );
      for (const a of [0, pi / 2]) {
        const x = Math.sin(a) * d,
          z = Math.cos(a) * d;
        f.rock(rim, x * rad * 1.063, y, z * rad * 1.063, 0.09, 0.126, 0.048, 0, a);
        f.rock(inlay, x * rad * 1.211, y, z * rad * 1.211, 0.054, 0.078, 0.032, 0, a);
      }
    }
  }
  // A transverse retaining pin is visible from the rear of the weapon.
  // The head of the pin is stamped with the harbour's split sun. Tier
  // marks sit below the stamp, clear of the stone on the opposite face.
  function peen(f, p, x, y, z, r) {
    const ring = (paint, a, b, height, cut) => f.turn(paint, x, y, z, [
      [height * r, a * r], [cut * r, b * r],
    ], 1, 12, -pi / 2);
    ring(black, 0.771, 1, -0.937, -0.238);
    ring(p.edge, 1, 0.868, -0.238, -0.069);
    ring(p.steel, 0.868, 0.791, -0.069, -0.115);
    const point = (u, v, h) => [x + r * u, y + r * v, z - r * h];
    const radial = (i, scale, relief) =>
      point(Math.cos(i * pi / 6) * scale, Math.sin(i * pi / 6) * scale, relief);
    const center = point(0, 0, 0.069);
    for (let i = 0; i < 12; i++) {
      const a = radial(i, 0.791, -0.115);
      const b = radial(i + 1, 0.791, -0.115);
      const t = i % 3 === 2 ? 0.804 : 0.861;
      f.face(p.steel, [b,a,center], undefined, [t, t, 1.113]);
    }
    for (const d of both) {
      const top = point(0, d * 0.689, -0.053);
      const waist = point(d * 0.43, 0, 0.016);
      const dip = point(0, -d * 0.689, -0.053);
      f.face(p.edge, [top,waist,center], undefined, [0.921, 1.05, 1.423]);
      f.face(p.inlay, [waist,dip,center], undefined, [0.45, 0.98, 0.86]);
      f.face(p.edge, [point(d * 0.704, 0, -0.059), point(d * 0.406, -d * 0.238, -0.005), waist]);
    }
    for (let i = 0; i < p.tier; i++) {
      const a = (i - (p.tier - 1) / 2) * 0.203;
      f.rock(p.edge, ...point(a, -0.774, -0.069), r * 0.121, r * 0.116, r * 0.109);
    }
  }
  function haft(f, p) {
    const { steel, edge, gem, panel } = p;
    f.turn(
      steel,
      0,
      0,
      0,
      [
        [-0.441, 0],
        [-0.375, 0.063],
        [-0.296, 0.04],
        [0.159, 0.053],
        [0.31, 0.068],
        [0.837, 0.055],
        [1.166, 0.081],
        [1.643, 0.059],
        [1.719, 0],
      ],
      1,
      10,
    );
    // The grip is a closed sleeve. The binding overlaps the leather at
    // the seam and seats under the two metal collars.
    const { collar, spiral } = Art.armaments;
    f.turn(
      Art.hide(0x291516),
      0,
      0,
      0,
      [
        [-0.281, 0.051],
        [-0.262, 0.059],
        [0.203, 0.061],
        [0.239, 0.06],
      ],
      1,
      12,
    );
    spiral(f, Art.hide(0x613123), 0.062, -0.235, 0.211, 9, 0.042);
    spiral(f, Art.hide(0x2e1714), 0.063, -0.217, 0.229, 9, 0.006);
    for (const y of [-0.276, 0.244]) {
      collar(f, edge, y, 0.072, 0.065);
      collar(f, panel, y, 0.073, 0.022);
    }
    for (const [y, r] of [
      [0.35, 0.069],
      [0.718, 0.064],
      [0.844, 0.077],
    ])
      collar(f, edge, y, r, 0.042);
    const length = 0.346;
    for (const dir of both) {
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6;
        const rail = (t, r) => [
          r * Math.sin(a + 0.361 * t * dir),
          0.363 + t * length,
          r * Math.cos(a + 0.361 * t * dir),
        ];
        f.beam(dir === 1 ? panel : edge, rail(0, 0.067), rail(1, 0.061), 0.008, 0.008);
      }
    }
    for (const s of both) {
      f.sweep(
        edge,
        [
          [0, 0.247, 0, 0.029],
          [s * 0.137, 0.331, -0.024, 0.036],
          [s * 0.213, 0.441, -0.044, 0.006],
        ],
        7,
      );
      f.sweep(
        edge,
        [
          [s * 0.022, 0.687, 0.034, 0.018],
          [s * 0.112, 0.928, 0.049, 0.022],
          [s * 0.215, 1.102, 0.044, 0.003],
        ],
        6,
      );
    }
    f.rock(edge, 0, -0.366, 0, 0.182, 0.251, 0.159);
    f.rock(p.inlay, 0, -0.366, 0.077, 0.077, 0.149, 0.04);
    peen(f, p, 0, -0.366, -0.088, 0.041);
    brooch(f, edge, gem, 0, 0.284, 0.081, 0.083);
    socketMarks(f, p, 0, 0.444, 0.081);
    if (p.word >= 0) f.glow(0, 0.514, 0.131, gem, 0.813, 0.48);
  }
  function axe(f, p) {
    const { steel, edge, gem, panel } = p;
    haft(f, p);
    // A concave double crescent with a distinct spine, hollow faces,
    // polished bevel, sharpening edge and hooks swept back to the haft.
    for (const s of both) {
      const { x: reach, y: height } = Art.armaments.faces[1].blank;
      const curve = (u, w, d) => {
        const t = u - 0.5;
        const x = reach - 0.128 * (1 - Math.sin(pi * u)) - 0.188 * t * t * t;
        return [s * x * w, height + t * (0.316 + 0.65 * w) + 0.066 * (Math.sin(pi * u) - 1), d];
      };
      const layers = [
        [0, 0.28, 0.065, 0.076, steel],
        [0.28, 0.52, 0.076, 0.054, edge],
        [0.52, 0.78, 0.054, 0.091, panel],
        [0.78, 0.837, 0.091, 0.067, edge],
        [0.837, 1, 0.067, 0, bright],
      ];
      for (const [r, k, d1, d2, material] of layers) {
        // Close the top and heel of the crescent. Previously the two
        // faces stopped at a raised bead, leaving an opening between them.
        for (const u of [0, 1]) {
          const cap = [curve(u, r, d1), curve(u, k, d2)];
          if (d2) cap.push(curve(u, k, -d2));
          cap.push(curve(u, r, -d1));
          f.face(material, s === (u ? 1 : -1) ? cap : cap.reverse());
        }
      }
      for (const side of both) {
        for (const [r, k, d1, d2, material] of layers) {
          for (let j = 0; j < 12; j++) {
            const a = j / 12,
              b = (j + 1) / 12;
            const panel = [
              curve(a, r, side * d1),
              curve(a, k, side * d2),
              curve(b, k, side * d2),
              curve(b, r, side * d1),
            ];
            const corners = s === side ? panel : panel.reverse();
            f.face(material, corners);
            // The outer half of this recess already carries five stones.
            if (r === 0.52 && p.temper) strike(f, p, j, corners, 0.066, 0.934, true, 0, 0.432);
          }
        }
        for (const u of [0, 1])
          f.sweep(
            edge,
            [
              [...curve(u, 0.05, side * 0.065), 0.026],
              [...curve(u, 0.54, side * 0.069), 0.024],
              [...curve(u, 1, 0), 0.004],
            ],
            5,
          );
        for (const u of [0.157, 0.36, 0.5, 0.64, 0.843]) {
          const v = curve(u, 0.689, side * 0.08);
          f.rock(p.inlay, ...v, 0.044, 0.079, 0.029, 0, 0, s * (u - 0.5) * 0.76);
        }
      }
    }
    f.turn(steel, 0, 1.279, 0, [
      [-0.204, 0.079], [-0.183, 0.098], [-0.132, 0.089], [0, 0.108],
      [0.148, 0.089], [0.181, 0.097], [0.204, 0.082],
    ], 1.069, 12);
    for (const d of both) Art.armaments.collar(f, edge, 1.279 + d * 0.172, 0.112, 0.042);
    crest(f, panel, edge, gem, 0, 1.282, 0.113, 0.287, 8);
    peen(f, p, 0, 1.282, -0.161, 0.117);
    leaf(f, edge, bright, [0, 1.39, 0], [0, 1.874, 0.022], 0.096, p.inlay);
    if (!p.field) f.glow(0, 1.284, 0.197, gem, 0.561, 0.48);
  }
  function hammer(f, p) {
    const { steel, edge, gem, panel } = p;
    haft(f, p);
    const { x: reach, y } = Art.armaments.faces[2].blank;
    // Octagonal faces with a shoulder, recessed collar and tooth inlays.
    f.turn(
      steel,
      0,
      y,
      0,
      [
        [-reach, 0.106],
        [-0.562, 0.139],
        [-0.557, 0.191],
        [-0.533, 0.269],
        [-0.488, 0.296],
        [-0.406, 0.296],
        [-0.364, 0.241],
        [-0.255, 0.213],
        [0, 0.351],
        [0.255, 0.213],
        [0.364, 0.241],
        [0.406, 0.296],
        [0.488, 0.296],
        [0.533, 0.269],
        [0.557, 0.191],
        [0.562, 0.139],
        [reach, 0.106],
      ],
      1,
      8,
      0,
      0,
      pi / 2,
    );
    for (const d of both) {
      // A hardened central poll and the surrounding eight facets end
      // exactly on the stop plane used for a hammer blow.
      const poll = (k, r, h = 0) => [d * (reach - h), y + r * Math.cos(k * pi / 4), r * Math.sin(k * pi / 4)];
      for (let k = 0; k < 8; k++) {
        const a = poll(k, 0.106), b = poll(k + 1, 0.106);
        const m = poll(k + 1, 0.071, 0.002), n = poll(k, 0.071, 0.002);
        const lip = [a, b, m, n];
        const cap = [n, m, [d * reach, y, 0]];
        f.face(bright, d > 0 ? lip : lip.reverse());
        f.face(steel, d > 0 ? cap : cap.reverse(), undefined, [0.61, 0.84, 1.174]);
      }
      for (const [x, rad, w, mat] of [
        [0.307, 0.254, 0.036, edge],
        [0.343, 0.238, 0.039, p.inlay],
        [0.397, 0.286, 0.046, edge],
        [0.519, 0.278, 0.029, bright],
      ]) {
        f.turn(
          mat,
          d * x,
          y,
          0,
          [
            [-w / 2, rad],
            [w / 2, rad],
          ],
          1,
          8,
          0,
          0,
          pi / 2,
        );
      }
      for (let j = 0; j < 8; j++) {
        const a = ((j + 0.5) * pi) / 4;
        const h = Math.sin(a),
          z = Math.cos(a);
        f.box(panel, d * 0.456, y + h * 0.273, z * 0.273, 0.062, 0.163, 0.013, -a);
        f.rock(edge, d * 0.456, y + h * 0.279, z * 0.279, 0.048, 0.043, 0.043);
        if (p.temper) {
          const mark = (u, t) => [d * 0.456 + u, y + h * 0.2795 + z * t, z * 0.2795 - h * t];
          const lanes = [[3,1],[5],[4],[2,0]][j % 4];
          for (const [i, rank] of lanes.entries()) {
            const v = i ? 0.028 : -0.076;
            strike(f, p, 2 * rank + (d < 0 ? 1 : 0), [
              mark(-0.027, v), mark(0.027, v), mark(0.027, v + 0.048), mark(-0.027, v + 0.048),
            ]);
          }
        }
        // The teeth are seated in the recess around the flat poll.
        // Their tips are below the surface that actually stops the swing.
        f.tip(
          bright,
          d * (reach - 0.028),
          y + h * 0.218,
          z * 0.218,
          0.072,
          0.047,
          0.069,
          0,
          0,
          (-d * pi) / 2,
        );
      }
      f.sweep(
        edge,
        [
          [d * 0.208, 1.124, 0.186, 0.018],
          [d * 0.304, 1.108, 0.241, 0.048],
          [d * 0.324, 1.05, 0.191, 0.009],
        ],
        5,
      );
      f.sweep(
        edge,
        [
          [d * 0.181, 1.399, 0.176, 0.026],
          [d * 0.253, 1.528, 0.144, 0.042],
          [d * 0.227, 1.722, 0.124, 0.006],
        ],
        6,
      );
      f.hoop(edge, 0, y, d * 0.289, 0.18, 0.039, 0, 0, 0, 12);
      f.hoop(p.inlay, 0, y, d * 0.302, 0.141, 0.021, 0, 0, 0, 12);
    }
    crest(f, steel, edge, gem, 0, y, 0.337, 0.196, 6);
    peen(f, p, 0, y, -0.377, 0.113);
    if (!p.field) f.glow(0, y, 0.45, gem, 0.839, 0.46);
    leaf(f, edge, steel, [0, 1.48, 0], [0, 1.839, 0], 0.079, p.inlay);
  }
  function edging(f, p) {
    const id = p.edging;
    const rim = FrostGuardFace.fitting(p.skin, id);
    if (!rim) return;
    const copper = alloy(0xb86838);
    const cord = Art.hide(0xad7641),
      hide = Art.hide(0x51251c);
    const rail = id === 2 ? copper : p.edge;
    const panel = id === 2 ? alloy(0x965035) : id === 1 ? bright : p.steel;
    const bands =
      id === 4
        ? [hide, cord, hide, hide, cord, hide, hide, hide]
        : [black, rail, panel, p.steel, rail, black, p.steel, rail];
    for (const { a, b, c, band } of rim.triangles) f.face(bands[band], [a, b, c]);
    // Each fluted plate follows its own bevel. Its ridge and the
    // dark rebate are embossed inside the rolled outer lip.
    const accent = id === 1 ? p.steel : id === 2 ? alloy(0xd08b57) : bright;
    for (const [a, b, c, d] of rim.panels) {
      const point = (s, t, h) => {
        const lerp = (l, r, k) => l + (r - l) * k;
        const at = (k) => lerp(lerp(a[k], b[k], s), lerp(c[k], d[k], s), t);
        return [at(0), at(1), at(2) + h];
      };
      const inner = point(0.5, 0.108, 0.003);
      const outer = point(0.5, 0.92, 0.003);
      const middle = point(0.5, id === 2 ? 0.62 : 0.36, 0.014);
      const left = point(0.162, 0.51, 0.004),
        right = point(0.838, 0.51, 0.004);
      f.face(black, [a, b, point(0.965, 0.099, 0.004), point(0.035, 0.099, 0.004)]);
      f.face(accent, [left, inner, middle]);
      f.face(panel, [inner, right, middle]);
      f.face(id === 3 ? p.edge : rail, [right, outer, middle]);
      f.face(p.steel, [outer, left, middle]);
      f.beam(black, a, c, 0.006);
      f.beam(accent, point(0.081, 0.12, 0.004), point(0.081, 0.93, 0.004), 0.004);
      f.rock(rail, ...point(0.5, 0.09, 0.004), 0.01, 0.01, 0.008);
    }
    for (const [x, y, z] of rim.studs) {
      f.rock(black, x, y, z, 0.023, 0.023, 0.012);
      f.rock(rail, x, y, z + 0.007, 0.016, 0.016, 0.013);
    }
    for (const [a, b] of rim.cords) f.beam(cord, a, b, 0.007);
  }
  function shield(f, p) {
    const { edge, gem, steel, skin, panel } = p;
    const tower = skin === 2;
    const sides = FrostGuardFace.outline(skin).length;
    const corner = (i, r, z) => FrostGuardFace.point(skin, i, r, z);
    const profile = [[1, -0.037], ...FrostGuardFace.rings];
    const material = [steel, edge, steel, edge, panel];
    for (let j = 0; j < sides; j++) {
      for (let l = 0; l < material.length; l++) {
        const [r, z] = profile[l],
          [s, q] = profile[l + 1],
          mat = material[l];
        f.face(mat, [corner(j, r, z), corner(j + 1, r, z), corner(j + 1, s, q), corner(j, s, q)]);
      }
      f.rock(edge, ...corner(j, 0.895, 0.132), 0.036, 0.037, 0.033);
      if (tower || j % 2 === 0) f.rock(lit(gem), ...corner(j, 0.893, 0.149), 0.017, 0.018, 0.012);
    }
    Art.craft.lining(
      f,
      p,
      Array.from({ length: sides }, (_, j) => corner(j, 1, -0.037)),
    );
    if (p.device) {
      socketMarks(f, p, -0.078, tower ? -0.321 : -0.344, 0.193, false);
      return;
    }
    f.hoop(edge, 0, 0, 0.208, 0.173, 0.022);
    if (tower) {
      for (const d of both) {
        leaf(f, bright, edge, [0, 0.046, 0.237], [0, d * 0.556, 0.186], 0.076, lit(gem));
        for (let j = 0; j < 3; j++) {
          const y = 0.048 - j * 0.103;
          leaf(f, edge, steel, [0, y, 0.201], [d * 0.294, y + 0.29, 0.186], 0.047, j === 0 ? lit(gem) : null);
        }
      }
      // The twelve buttresses support the ornament clear of the
      // running ribs. The narrow bevels catch light as the board turns.
      const { collar, rivet } = FrostGuardFace;
      const layers = [steel, edge, steel, steel, edge, steel];
      for (let i = 0; i < 12; i++) {
        for (let j = 1; j < collar.length; j++)
          f.face(layers[j - 1], [rivet(i, j - 1), rivet(i + 1, j - 1), rivet(i + 1, j), rivet(i, j)]);
        f.beam(edge, rivet(i, 3), rivet(i, 4), 0.0068);
      }
      brooch(f, edge, gem, 0, 0, 0.298, 0.104, 12);
    } else {
      crest(f, edge, steel, gem, 0, 0, 0.227, 0.364, 12);
      for (let i = 0; i < 12; i++) {
        const a = (i * pi) / 6;
        leaf(
          f,
          steel,
          edge,
          [Math.sin(a) * 0.418, Math.cos(a) * 0.418, 0.13],
          [Math.sin(a) * 0.533, Math.cos(a) * 0.533, 0.16],
          0.05,
        );
      }
    }
    socketMarks(f, p, -0.078, -0.321, 0.197, false);
    f.glow(0, 0, 0.337, gem, 0.491, 0.397);
  }

  // Each flight rises from the pivot and sweeps along the back of the
  // cap. Three raised ridges catch different angles in the orbit view.
  function pinions(f, p, d, open) {
    const { panel, steel, edge, gem } = p;
    const socket = open ? 0.223 : 0.186;
    const go = (w, h, z, r) => [d * (socket + w), h, z, r];
    f.rod(black, d * socket, 0.032, -0.039, 0.166, 0.039, 0.171, 0, 0, pi / 2);
    for (let k = 0; k < 5; k++) {
      const sy = 0.037 - 0.012 * k,
        height = 0.454 - 0.067 * k,
        tip = -0.342 - 0.041 * k;
      const fan = (u, s, r = 0) => {
        const bow = Math.sin(pi * u),
          fold = (0.005 + 0.038 * bow) * (1 - 0.24 * u);
        return [
          d * (socket + 0.006 + 0.029 * u + 0.042 * bow + 0.014 * k * u + r),
          sy + height * u + 0.037 * bow - s * fold * (0.341 + 0.163 * k),
          -0.026 + u * tip + 0.087 * bow - s * fold * (0.894 - 0.061 * k),
        ];
      };
      const contour = [
        [0, 0],
        [0.167, 0.8],
        [0.382, 1],
        [0.672, 0.744],
        [0.849, 0.617],
        [0.946, 0.329],
        [1, 0.005],
      ];
      const rib = [];
      for (let j = 0; j < contour.length; j++) {
        const [t, r] = contour[j];
        rib.push([...fan(t, 0, 0.012 * r), 0.0046 * r + 0.001]);
        if (!j) continue;
        const [v, a] = contour[j - 1];
        for (const s of both) {
          const front = [fan(v, 0, 0.012 * a), fan(t, 0, 0.012 * r), fan(t, s * r), fan(v, s * a)];
          const back = [fan(v, 0, -0.008 * a), fan(v, s * a), fan(t, s * r), fan(t, 0, -0.008 * r)];
          f.face(s > 0 ? steel : k % 2 ? panel : bright, s * d < 0 ? front : front.reverse());
          f.face(panel, s * d < 0 ? back : back.reverse());
        }
      }
      f.sweep(k % 2 ? p.edge : bright, rib, 5);
      f.sweep(
        black,
        [...contour.slice(1)].map(([t, r]) => [...fan(t, r), 0.0033 * r + 0.0008]),
        4,
      );
    }
    for (let i = 0; i < 2; i++)
      f.hoop(
        i ? edge : steel,
        d * (socket + 0.039 + 0.012 * i),
        0.018,
        -0.019,
        0.075 - 0.018 * i,
        0.009,
        0,
        pi / 2,
        0,
        18,
      );
    f.rock(panel, d * (socket + 0.044), 0.02, -0.019, 0.066, 0.112, 0.113);
    f.rock(lit(gem), d * (socket + 0.075), 0.022, -0.018, 0.015, 0.042, 0.061);
    for (let i = 0; i < 3; i++) {
      f.sweep(
        i === 0 ? edge : steel,
        [
          go(0.036, 0.044, -0.011, 0.006),
          go(0.054, 0.105 + 0.012 * i, -0.045 - 0.018 * i, 0.008),
          go(0.069, 0.174 - 0.017 * i, -0.077 - 0.034 * i, 0.002),
        ],
        5,
      );
    }
  }
  // A forged cap, broad at its socket, with separate raised intervals.
  // Carry each ferrule around the *tangent* of the original horn. An
  // upright washer would cut straight through the enamel on one side.
  function horns(f, p, d, open) {
    const socket = open ? 0.209 : 0.164;

    const at = (t) =>
      new T.Vector3(
        d * (socket + (open ? 0.094 : 0.121) * Math.sin(pi * t) + 0.043 * t),
        0.061 + 0.377 * t,
        -0.004 - 0.201 * t + 0.024 * Math.sin(2.6 * pi * t),
      );
    const up = new T.Vector3(0, 1, 0);
    const path = [],
      rib = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16,
        v = at(t),
        r = 0.001 + 0.064 * (1 - t) * (0.955 + 0.28 * Math.sin(pi * t));
      const normal = at(t + 0.021)
        .sub(at(t - 0.021))
        .normalize();
      const frame = new T.Quaternion().setFromUnitVectors(up, normal);
      const polar = (w, y, h) => new T.Vector3(w, y, h).applyQuaternion(frame).add(v);
      if (i >= 1 && i < 12 && i % 2) {
        const ring = [];
        for (let j = 0; j <= 12; j++) {
          const a = (tau * j) / 12;
          ring.push([
            ...polar(0.991 * r * Math.sin(a), 0, r * Math.cos(a)).toArray(),
            0.004 + (1 - t) * 0.003,
          ]);
        }
        f.sweep(i % 4 === 1 ? p.edge : p.panel, ring, 6);
      }
      path.push([...v.toArray(), r]);
      rib.push([...polar(d * 0.273 * r, 0, r * 0.974).toArray(), 0.0019 + 0.003 * (1 - t)]);
    }
    f.sweep(p.steel, path, 12);
    f.sweep(p.edge, rib, 5);
    f.sweep(
      lit(p.gem),
      rib.slice(3, -3).map(([x, y, z, r]) => [x, y, z + r, 0.59 * r]),
      5,
    );
  }
  function helmet(f, p, open = false) {
    seal(
      f,
      p,
      0,
      open ? 0.155 : p.honor ? 0.148 : 0.126,
      p.honor ? 0.337 : p.skin === 2 ? 0.258 : 0.213,
      open ? 0.057 : 0.068,
      0.151,
    );
    if (p.honor) return Art.insignia.crown(f, p);
    const { skin, edge, gem, steel, panel } = p;
    if (skin === 1) {
      for (const d of both) pinions(f, p, d, open);
      leaf(f, edge, bright, [0, 0.063, 0.257], [0, 0.321, 0.042], 0.049, lit(gem));
    } else if (skin === 2) {
      for (const d of both) {
        horns(f, p, d, open);
        if (open) continue;
        // Overlapping lames rise towards the ear pin. Keep the existing
        // bevelled breathing holes on the bevor instead of floating extra
        // grille bars in front of the chin.
        const rim = [
          [d * 0.186, 0.023, 0.092, 0.009],
          [d * 0.173, 0.056, 0.164, 0.014],
          [d * 0.127, 0.065, 0.211, 0.013],
          [d * 0.066, 0.047, 0.246, 0.013],
          [0, 0.052, 0.263, 0.011],
        ];
        f.sweep(edge, rim, 8);
        const outer = [
          [d * 0.172, 0.027, 0.118, 0.009],
          [d * 0.177, -0.042, 0.101, 0.013],
          [d * 0.156, -0.107, 0.088, 0.013],
          [d * 0.109, -0.192, 0.101, 0.008],
          [d * 0.081, -0.214, 0.13, 0.003],
        ];
        const inner = [
          [d * 0.163, 0.021, 0.126, 0.008],
          [d * 0.141, -0.052, 0.163, 0.011],
          [d * 0.12, -0.107, 0.163, 0.009],
          [d * 0.105, -0.158, 0.153, 0.007],
          [d * 0.081, -0.214, 0.13, 0.003],
        ];
        for (let j = 0; j < 4; j++) {
          const v = (q) => q.slice(0, 3);
          const frame = [v(outer[j]), v(outer[j + 1]), v(inner[j + 1]), v(inner[j])];
          f.face(j % 2 ? panel : steel, d > 0 ? frame.reverse() : frame);
        }
        f.sweep(steel, outer, 7);
        f.sweep(edge, inner, 7);
        for (let j = 1; j < 4; j++) f.rock(edge, ...outer[j].slice(0, 3), 0.027, 0.024, 0.025);
      }
      // A ridged comb follows the skull into the nape.
      const ridge = [
        [0, 0.127, 0.204, 0.014],
        [0, 0.17, 0.161, 0.018],
        [0, 0.213, 0.094, 0.023],
        [0, 0.247, 0.017, 0.023],
        [0, 0.242, -0.068, 0.02],
        [0, 0.205, -0.146, 0.012],
        [0, 0.14, -0.194, 0.004],
      ];
      f.sweep(steel, ridge, 10);
      f.sweep(
        edge,
        ridge.map(([x, y, z, r]) => [x, y + r * 0.91, z + 0.58 * r, 0.006]),
        6,
      );
      crest(f, steel, edge, gem, 0, open ? 0.144 : 0.113, 0.223, open ? 0.072 : 0.111, 6);
    }
    if (p.runes.length && !open) socketMarks(f, p, -0.081, 0.119, 0.227, false);
  }
  // A crimped ferrule gathers separate quills. The plume falls with a
  // gradual change in direction instead of hinging at the top of the cap.
  function plume(f, p) {
    if (p.honor) return;
    f.turn(p.edge, 0, 0, -0.024, [
      [0.194, 0.032], [0.211, 0.05], [0.219, 0.053],
      [0.226, 0.039], [0.249, 0.039], [0.261, 0.051],
      [0.267, 0.048], [0.268, 0.022],
    ], 1, 12);
    f.turn(black, 0, 0, -0.024, [[0.229, 0.04], [0.245, 0.04]], 1, 12);
    for (let i = -3; i <= 3; i++) {
      const t = i / 3;
      const h = 1 - t * t;
      const fall = 0.039 * Math.sin(i * 2.59);
      const feather = { ...Art.quill(p.cloth), scale: 0.816 + 0.593 * h + 0.317 * (i % 2 ? 1 : -1) };
      f.sweep(feather, [
        [t * 0.015, 0.246, -0.027, 0.016],
        [t * 0.038, 0.288, -0.047, 0.026],
        [t * 0.063, 0.331 + h * 0.012, -0.082, 0.026],
        [t * 0.079, 0.355 + h * 0.018, -0.135, 0.027],
        [t * 0.08, 0.359 + h * 0.01, -0.201 + t * 0.016, 0.029],
        [t * 0.079, 0.321 + t * 0.022, -0.295 + t * 0.021, 0.025],
        [t * 0.071, 0.234 + t * 0.044, -0.378 + t * 0.016, 0.021],
        [t * 0.045 + 0.006, 0.118 + t * 0.034, -0.438 + t * 0.018, 0.013],
        [t * 0.031 + 0.02, 0.037 + fall, -0.459 + t * 0.017, 0.007],
        [t * 0.019 + 0.023, -0.009 + fall, -0.467 + t * 0.016, 0.0004],
      ], 5);
    }
  }
  // One closed shell from the pointed chin to the socket of the crest.
  // Front and rear depths vary independently so the bevor flares in
  // front without poking through the plates over the nape.
  function sallet(f, p) {
    const n = 32;
    // The crown is drawn up over the comb. Its sides sit inside the
    // pivots instead of flaring out as a brim. The throat tapers towards
    // a blunt point above the aventail and falls lower at the back.
    const profile = [
      [-.217,.039,.106,.027,.387],
      [-.188,.102,.191,.107,.547],
      [-.171,.126,.217,.149,.817],
      [-.133,.145,.242,.196,.964],
      [-.112,.151,.251,.202,1.033],
      [-.069,.161,.268,.214,1.086],
      [-.047,.166,.269,.219,1.218],
      [-.033,.163,.219,.221,.593],
      [.013,.169,.216,.226,.671],
      [.031,.173,.245,.227,.846],
      [.057,.168,.229,.223,1.043],
      [.104,.159,.201,.211,.993],
      [.147,.137,.163,.182,.964],
      [.179,.108,.118,.157,.914],
      [.208,.074,.066,.119,.871],
      [.227,.043,.017,.077,.834],
      [.234,.011,-.019,.042,.696],
    ];
    const shell = profile.map(([y,r,fore,back]) =>
      Array.from({length:n},(_,i)=>{
        const a = i*tau/n;
        const front = Math.cos(a), side = Math.sin(a);
        // Pinch the visor towards the nasal rib. Above it a slight
        // pair of flutes meets the base of the plume.
        const crease = y < .031 ? .048 : .021;
        const pull = Math.max(0,front) * Math.abs(Math.sin(a*2.33))**1.7;
        const z = (fore-back+(fore+back)*front)*.5 - crease*pull*Math.max(.13,1-4.24*Math.abs(y));
        return new T.Vector3(r*side,y,z);
      }),
    );
    surface(f,p.steel,shell,profile.map(r=>r[4]));
    // The high point is a narrow beaten ridge with one burnished edge.
    // Carry it right over the helmet and into the crimped plume keeper.
    const arch = [
      [0,-.179,.207,.003], [0,-.133,.244,.009], [0,-.063,.272,.013],
      [0,-.039,.273,.017], [0,.003,.27,.014], [0,.039,.249,.018],
      [0,.105,.206,.019],[0,.149,.168,.019], [0,.183,.12,.017],
      [0,.211,.069,.013], [0,.237,-.027,.011], [0,.201,-.13,.006],
      [0,.148,-.184,.002],
    ];
    f.sweep(p.steel,arch,6);
    f.sweep(p.edge,arch.map(([x,y,z,r])=>[x,y+r*Math.max(0,(y-.101)*6.81),z+(z>=0?r:-r)*.89,r*.314]),5);
    collet(f,p,0,.075,.247,.023,.036,.068,true);
    // Sample the facets themselves. Each breathing slot has a chamfer
    // on one side and a shallow, dark rebate on the other.
    const slot = (y, x, relief) => {
      const j = profile.findIndex(r => r[0] >= y);
      const u = (y - profile[j-1][0]) / (profile[j][0] - profile[j-1][0]);
      const edge = i => shell[j-1][i].clone().lerp(shell[j][i], u);
      let left = edge(0);
      for (let i = 1; i <= n / 4; i++) {
        const right = edge(i);
        if (right.x >= x) return left.z + (x - left.x) * (right.z - left.z) / (right.x - left.x) + relief;
        left = right;
      }
      return left.z;
    };
    for (const s of both) {
      for (let k = 0; k < 3; k++) {
        const y0 = -0.155 + 0.006 * k;
        const y1 = -0.074 - 0.003 * k;
        const at = (y, u, h) => {
          const x = 0.038 + k * 0.031 + (y + 0.116) * 0.27 + u;
          return [s * x, y, slot(y, x, h)];
        };
        const band = (y) => [at(y,-0.007,0), at(y,-0.005,0.00171), at(y,0.005,0.00171), at(y,0.007,0)];
        let row = band(y0);
        for (const y of [-.133,-.112,y1]) {
          const next = band(y);
          for (let i = 0; i < 3; i++) {
            const cut = [row[i], row[i+1], next[i+1], next[i]];
            f.face([p.edge, 0x0b0d17, black][i], s > 0 ? cut : cut.reverse());
          }
          row = next;
        }
      }
      // Two very shallow flutes spread from the high point. Each
      // is staked against its own section of the curved skull.
      for (const [heel,r] of [[3,.0047],[7,.0038]]) {
        const ridge=[];
        for (let j=10;j<=15;j++) {
          const i=heel-(j>13?1:0);
          const v=shell[j][i];
          const a = i*tau/n;
          ridge.push([s*(v.x+.0009*Math.sin(a)),v.y,v.z+.001*Math.cos(a),r*(j===15?.324:1)]);
        }
        f.sweep(heel===3 ? p.steel : black,ridge,5);
      }
      const line=[];
      for(let i=1;i<=15;i++) {
        const v=shell[10][i].clone().lerp(shell[11][i],.301);
        const x=s*(v.x+.00197*Math.sin(i*tau/n)),z=v.z+.00194*Math.cos(i*tau/n);
        line.push([x,v.y,z,.0031]);
        if(i%3===1) f.rock(p.edge,x,v.y,z,.011,.012,.013);
      }
      f.sweep(black,line,4);
      // Two overlapping lames protect the nape behind the hinge.
      for (const j of [2, 5]) {
        const trim = [];
        for (let k = n / 4; k <= n / 2; k++) {
          const v = shell[j][k];
          trim.push([s * v.x, v.y, v.z, k === n / 4 ? 0.002 : 0.004]);
          if (j === 5 && k % 2 === 1) {
            const pin = v.clone().lerp(shell[j+1][k], 0.476);
            f.rock(p.edge, pin.x * s, pin.y, pin.z, 0.014, 0.014, 0.014);
          }
        }
        f.sweep(j === 2 ? p.edge : black, trim, 4);
      }
    }
  }
  // The eye slit is recessed under the rolled brow. Ambient light only
  // reaches its lower ledge. A tempered visor carries more rune light,
  // while a plain field helm catches a small cold glint behind the slit.
  function visor(f, p, side) {
    const point = (u, v, lift = 0) => [
      side * (.011 + .111*u),
      -.005 + u*.023 - (.031 + u*.003)*v,
      .26 - u*(.061 + .034*u) - Math.sin(u*pi)*(1-v)*.003 + lift,
    ];
    const inset = side > 0
      ? (paint, a, b, c, d, lo, hi) => f.face(paint, [a, b, c, d], undefined, [lo, lo, hi, hi])
      : (paint, a, b, c, d, lo, hi) => f.face(paint, [b, a, d, c], undefined, [lo, lo, hi, hi]);
    for (let i = 0; i < 6; i++) {
      const a = i / 6;
      const b = (i + 1) / 6;
      const panel = (paint, v1, v2, h1, h2, lo, hi) =>
        inset(paint, point(a, v1, h1), point(b, v1, h1), point(b, v2, h2), point(a, v2, h2), lo, hi);
      panel(0x151d2a, 0.97, 0, 0, 0, 0.86, 0.116);
      panel(black, 1.11, 0.908, 0.002, 0.001, 0.236, 0.659);
      panel(black, 0.152, 0.064, 0.001, 0.008, 0.127, 0.43);
    }
    const shard = { ...lit(p.gem), scale: p.field ? 0.779 : 1 };
    const span = p.field ? 0.222 : 0.372;
    const left = 0.438 - span;
    const right = 0.438 + span;
    const eye = (u, v) => point(u, v, 0.00155);
    const depth = p.field ? 0.105 : 0.154;
    inset(shard, eye(left, 0.592), eye(0.414, 0.605 + depth), eye(right, 0.642), eye(0.414, 0.615 - depth), 0.51, 1.32);
    // The brow turns down over the slit and ends at a riveted pivot.
    // No ornamental wing reaches above it on a plain field helmet.
    const sidePoint = (x,y,z,r) => [side*x,y,z,r];
    const rolled = [
      [.004,.013,.267,.014], [.064,.024,.230,.015],
      [.124,.034,.171,.014], [.166,.029,.102,.013],
      [.178,.018,.038,.011], [.173,.011,-.018,.008],
    ];
    f.sweep(p.steel,rolled.map(q=>sidePoint(...q)),7);
    f.sweep(p.edge,rolled.map(([x,y,z,r])=>sidePoint(x,y-r*.471,z+r*.907,r*.409)),5);
    for(const j of [1,2,3]) {
      const [x,y,z,r] = rolled[j];
      f.rock(p.edge,side*x,y+r*.343,z+r*.843,.011,.012,.012);
    }
    const laps = [
      [[.181,.019,.017],[.171,.023,.107],[.128,.027,.175],[.116,.018,.182]],
      [[.179,-.041,.014],[.168,-.053,.109],[.131,-.043,.171],[.113,-.037,.188]],
      [[.157,-.106,.011],[.151,-.097,.095],[.116,-.112,.167],[.093,-.124,.188]],
      [[.116,-.166,.024],[.121,-.157,.084],[.088,-.162,.166],[.062,-.173,.196]],
    ];
    for(let i=1;i<laps.length;i++) for(let j=0;j<3;j++) {
      const shell=[laps[i-1][j],laps[i][j],laps[i][j+1],laps[i-1][j+1]].map(([x,y,z])=>[side*x,y,z]);
      f.face(j===2 ? p.panel : p.steel, side<0 ? shell : shell.reverse(),undefined,[.734,1.064,.912,.939]);
    }
    const folded = laps.map((row,i)=>sidePoint(...row[2],[.008,.009,.009,.005][i]));
    f.sweep(p.edge,folded,6);
    f.sweep(black,laps[3].map(q=>sidePoint(...q,.006)),5);
    const pivot = (metal,x,r,w) => f.rod(metal,side*x,-.012,.021,r,w,r,0,0,pi/2);
    pivot(black,.178,.097,.026);
    pivot(p.edge,.191,.071,.013);
    pivot(p.steel,.198,.054,.011);
    pivot(p.edge,.206,.026,.009);
    for (const [x,y,z] of [[.119,-.113,.168],[.151,-.097,.095],[.127,.031,.164]])
      f.rock(p.edge,side*x,y,z,.019,.019,.019);
  }
  // Spring leaves, nested plates and straps are attached to the same
  // five load paths that receive a player's hit. Each has its own joint.
  // Never bake the preview compression into either the item or the save.
  function padding(root, p) {
    const id = p.lining;
    if (!id) return null;
    const { edge, panel, steel } = p;
    const copper = alloy(0xb76233),
      iron = alloy(0x424c5c);
    const dark = Art.hide(0x38201a),
      tan = Art.hide(0x95502d);
    const plates = Array.from({ length: 5 }, () => new Form());
    const [, , front, yoke, back] = plates;
    const laminate = id === 1,
      collar = id === 2,
      scales = id === 3,
      spring = id === 4;
    const trim = spring ? copper : edge;
    const rivet = (f, x, y, z, r = 0.012) => {
      f.orb(iron, x, y, z, r * 2.6, r * 2.6, r * 1.6);
      f.orb(trim, x, y, z + 0.006, r * 1.85, r * 1.85, r * 1.56);
    };
    // Rolled, leather-padded gorget. Its wide lower rim spreads a
    // vertical blow out to both shoulders without surrounding the head.
    const lift = collar ? 0.046 : 0;
    yoke.turn(
      collar ? steel : dark,
      0,
      1.695,
      0,
      [
        [0, 0.34],
        [0.042, 0.386],
        [0.098 + lift, 0.312],
        [0.122 + lift, 0.247],
      ],
      0.832,
      24,
    );
    for (const [h, r] of [
      [0.033, 0.389],
      [0.093 + lift, 0.322],
    ]) {
      yoke.turn(
        trim,
        0,
        1.695 + h,
        0,
        [
          [0, r],
          [0.013, r - 0.004],
        ],
        0.838,
        24,
      );
    }
    if (collar) {
      yoke.turn(
        iron,
        0,
        1.789,
        0,
        [
          [0, 0.365],
          [0.028, 0.354],
          [0.033, 0.35],
        ],
        0.834,
        24,
      );
      for (let j = -4; j <= 4; j++) {
        const a = j * 0.262;
        rivet(yoke, 0.362 * Math.sin(a), 1.802, 0.298 * Math.cos(a), 0.014);
      }
    }
    // Twin retaining belts and the hinge on the back of the corslet.
    for (const d of both) {
      const flank = plates[d === 1 ? 0 : 1];
      const n = laminate ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const y = 1.172 + i * (laminate ? 0.087 : 0.227);
        const x = d * (0.322 + (i / (n - 1)) * 0.01);
        const points = [
          [0.091 * d, y + 0.049, 0.291],
          [0.226 * d, y + 0.003, 0.23],
          [x * 0.961, y - 0.016, 0.135],
          [x * 1.017, y - 0.027, 0.064],
          [x * 1.023, y - 0.035, -0.056],
          [x * 0.873, y - 0.031, -0.157],
          [x * 0.633, y - 0.019, -0.208],
          [d * 0.032, y + 0.052, -0.263],
        ];
        // Sweep a flat strip, including edges and the leather return.
        // A square beam twists as it bends round the ribs. Here both
        // long edges retain the chosen spacing on the curved part.
        const inner = laminate && i % 2 === 1;
        const w = laminate ? 0.076 : 0.044;
        const welt = inner ? edge : iron;
        const outer = inner ? steel : laminate ? tan : dark;
        const row = (h, depth) =>
          points.map(([x, y, z]) => [x * (1 + depth), y + h * w * 0.5, z * (1 + depth)]);
        const high = row(1, 0.042),
          low = row(-1, 0.042),
          under = row(-1, -0.06),
          over = row(1, -0.06);
        const strip = (paint, a, b) => {
          for (let j = 0; j < a.length - 1; j++) {
            const corners = [a[j], a[j + 1], b[j + 1], b[j]];
            flank.face(paint, d === 1 ? corners : corners.reverse());
          }
        };
        strip(outer, low, high);
        strip(dark, over, under);
        strip(welt, high, over);
        strip(welt, under, low);
        for (const rail of [high, low])
          flank.sweep(
            welt,
            rail.map((pt) => [...pt, 0.006]),
            6,
          );
        if (laminate) {
          const [a, b] = points;
          for (let j = 1; j < 4; j++) {
            const u = j / 4;
            const x = a[0] * (1 - u) + b[0] * u,
              y = a[1] * (1 - u) + b[1] * u,
              z = a[2] * (1 - u) + b[2] * u;
            if (j === 3) rivet(flank, x * 1.057, y, z * 1.063);
            else flank.orb(iron, x * 1.051, y, z * 1.055, 0.012, 0.012, 0.008);
          }
        }
      }
      back.beam(iron, [0.134 * d, 1.639, -0.286], [0.033 * d, 1.217, -0.287], 0.044, 0.034);
      front.beam(edge, [d * 0.098, 1.196, 0.299], [d * 0.135, 1.412, 0.31], 0.022, 0.031);
      front.beam(dark, [d * 0.088, 1.15, 0.298], [d * 0.121, 1.429, 0.307], 0.044, 0.033);
      if (collar) {
        for (let k = 0; k < 3; k++) {
          const x = 0.126 + k * 0.078;
          leaf(
            yoke,
            edge,
            steel,
            [x * d, 1.771, 0.334 - x * 0.42],
            [d * (x + 0.073), 1.615 + k * 0.035, 0.327 - x * 0.435],
            0.041,
            iron,
          );
        }
      }
      if (spring) {
        for (let j = 0; j < 3; j++) {
          const z = 0.293 + 0.017 * j;
          front.sweep(
            j === 0 ? iron : copper,
            [
              [d * 0.262, 1.524, 0.228, 0.018],
              [d * 0.217, 1.426, z - 0.031, 0.015],
              [d * (0.198 - j * 0.026), 1.314, z, 0.014],
              [d * (0.129 - j * 0.019), 1.222, z, 0.012],
              [d * 0.042, 1.166, 0.299, 0.01],
            ],
            6,
          );
        }
        for (let j = 0; j < 3; j++) {
          const top = 1.467 - j * 0.094;
          flank.sweep(
            copper,
            [
              [d * 0.198, top, 0.243, 0.013],
              [d * 0.296, top - 0.048, 0.18, 0.015],
              [d * 0.354, top - 0.109, 0.07, 0.011],
            ],
            6,
          );
        }
        rivet(front, 0.25 * d, 1.511, 0.254, 0.023);
      }
    }
    for (let k = 0; k < 4; k++) {
      back.box(k % 2 ? copper : iron, 0, 1.218 + k * 0.103, -0.291, 0.095, 0.09, 0.045);
      back.rod(edge, 0, 1.254 + k * 0.103, -0.312, 0.022, 0.135, 0.022, 0, 0, pi / 2);
    }
    if (scales) {
      for (let j = 0; j < 4; j++) {
        const y = 1.304 - j * 0.067;
        for (let k = -2; k <= 2; k++) {
          const x = k * 0.068,
            dz = 0.358 - 0.011 * k * k - 0.007 * j;
          const a = [x, y + 0.088 + 0.006 * k * k, dz - 0.022],
            b = [x, y - 0.033 + 0.006 * k * k, dz + 0.026];
          leaf(front, steel, (j + k) % 2 ? iron : bright, a, b, 0.05, edge, 0.43);
          front.sweep(
            trim,
            [
              [x - 0.05, y + 0.035 + 0.006 * k * k, dz, 0.004],
              [...b, 0.006],
              [x + 0.05, y + 0.035 + 0.006 * k * k, dz, 0.004],
            ],
            4,
          );
        }
      }
    } else {
      for (let j = 0; j < 2; j++) {
        const y = 1.211 + j * 0.172;
        front.box(iron, 0, y, 0.308, 0.241, 0.054, 0.039);
        front.box(laminate ? tan : spring ? copper : panel, 0, y, 0.33, 0.197, 0.036, 0.009);
        for (const d of both) rivet(front, d * 0.089, y, 0.34);
      }
      brooch(front, trim, p.gem, 0, 1.294, 0.332, 0.06);
    }
    const joints = plates.map((form, i) => {
      const part = mount(root, form);
      part.userData.pad = i;
      return part;
    });
    return (pad) => {
      const flex = FrostLining.flex;
      const left = flex(pad, 0),
        right = flex(pad, 1),
        chest = flex(pad, 2),
        top = flex(pad, 3),
        spine = flex(pad, 4);
      joints[0].position.x = -0.027 * left;
      joints[1].position.x = 0.027 * right;
      joints[2].position.z = -(spring ? 0.043 : 0.031) * chest - (left + right) * 0.004;
      joints[3].position.y = -(collar ? 0.049 : 0.027) * top;
      joints[4].position.z = 0.024 * spine;
    };
  }
  // The lion is repoussé, backed by dark steel. Carry the silhouette
  // with broad ribs. The eyes, nose and undercuts only resolve up close.
  function lion(f, p) {
    const { steel, edge } = p;
    for (const d of both) {
      const point = (x, y, z) => [d * x, 1.541 + y, z];
      const cover = (paint, vertices, tone) => {
        if (d < 0) { vertices.reverse(); tone.reverse(); }
        f.face(paint, vertices, undefined, tone);
      };
      const crown = point(0, 0.113, 0.345), brow = point(0, 0.042, 0.381);
      const bridge = point(0, -0.022, 0.404), nose = point(0, -0.052, 0.427);
      const temple = point(0.098, 0.095, 0.332), ear = point(0.133, 0.132, 0.314);
      const cheek = point(0.123, 0.021, 0.342), cheekbone = point(0.087, -0.027, 0.373);
      const snout = point(0.051, -0.051, 0.403), whisker = point(0.071, -0.086, 0.39);
      const jaw = point(0.105, -0.103, 0.328), chin = point(0, -0.141, 0.345);
      const inner = point(0.031, 0.006, 0.398), outer = point(0.092, 0.044, 0.37);
      const arch = point(0.051, 0.054, 0.405), crownSide = point(0.057, 0.09, 0.352);
      // Raised flutes reinforce the outer face where it meets the collar.
      for (let i = 0; i < 5; i++) {
        const x = 0.325 - i * 0.012 - i * i * 0.0069;
        const h = 0.141 - i * 0.078;
        const start = point(0.067, 0.073 - i * 0.038, 0.311);
        const peak = point(x * 0.59, h * 0.787, 0.304 - Math.abs(i - 2) * 0.002);
        const tip = point(x, h, 0.168 + 0.027 * i);
        const upper = point(x * 0.64, h + 0.044, 0.199);
        const lower = point(x * 0.661, h - 0.048, 0.196);
        cover(i % 2 ? edge : steel, [start, peak, tip, upper], [0.328, 1.18, 0.827, 0.544]);
        cover(i % 2 ? steel : edge, [start, lower, tip, peak], [0.452, 0.391, 0.644, 1.159]);
        f.sweep(edge, [[...start, 0.005], [...peak, 0.008], [...tip, 0.005]], 5);
      }
      for (let j = 0; j < 5; j++) {
        const root = point(0.061, 0.073 - j * 0.036, 0.312);
        const tip = point(0.178 - 0.008 * j, 0.114 - j * 0.068, 0.256 + 0.015 * j);
        leaf(f, edge, steel, root, tip, 0.036);
      }
      cover(edge, [crown, brow, arch, crownSide], [0.894, 1.054, 1.173, 0.697]);
      cover(edge, [crownSide, arch, outer, temple], [1.063, 1.211, 1.311, 0.463]);
      cover(edge, [temple, outer, cheek, ear], [0.711, 1.173, 0.669, 1.127]);
      cover(edge, [brow, inner, outer, arch], [1.113, 0.512, 0.567, 1.328]);
      cover(black, [inner, cheekbone, cheek, outer], [0.811, 0.887, 0.276, 0.679]);
      cover(edge, [inner, snout, cheekbone], [0.719, 0.977, 1.141]);
      cover(edge, [cheek, cheekbone, jaw], [1.117, 1.337, 0.539]);
      cover(edge, [cheekbone, whisker, jaw], [0.752, 0.794, 0.572]);
      cover(edge, [brow, bridge, nose, inner], [1.107, 1.251, 0.966, 0.622]);
      cover(edge, [inner, nose, snout], [0.621, 1.113, 1.238]);
      const muzzle = point(0, -0.096, 0.403);
      cover(edge, [nose, muzzle, whisker, snout], [0.731, 0.729, 0.721, 1.363]);
      cover(steel, [muzzle, chin, jaw, whisker], [0.753, 1.14, 0.572, 0.317]);
      const eye = point(0.06, 0.016, 0.397);
      f.rock(edge, ...eye, 0.069, 0.027, 0.036, 0, 0, 0.482 * d);
      f.rock(p.inlay, ...point(0.059, 0.017, 0.408), 0.051, 0.016, 0.022, 0, 0, 0.482 * d);
      f.tip(bright, ...point(0.044, -0.109, 0.391), 0.022, 0.061, 0.021, 0, 0, pi);
      for (let i = 0; i < 3; i++) stud(f, steel, ...point(0.019 + i * 0.011, -0.083 + i * 0.004, 0.406), 0.0036);
    }
    f.rock(black, 0, 1.481, 0.416, 0.071, 0.052, 0.043);
    leaf(f, p.edge, p.steel, [0, 1.574, 0.379], [0, 1.682, 0.298], 0.027, p.edge);
  }
  // Two separate harness straps follow the cage of the ribs. Sections
  // are cut across the hide, with a rolled edge, thread and a keeper.
  function crossbelt(f, p, d) {
    const top = d > 0 ? 0.023 : 0;
    const path = [
      [0.313, 1.751, 0.166, 0.036],
      [0.269, 1.695, 0.193, 0.046],
      [0.207, 1.627, 0.237, 0.045],
      [0.148, 1.558, 0.254, 0.044],
      [0.074, 1.479, 0.259, 0.044],
      [0, 1.407, 0.266 + top, 0.045],
      [-0.071, 1.341, 0.256, 0.043],
      [-0.142, 1.271, 0.228, 0.043],
      [-0.221, 1.203, 0.184, 0.043],
      [-0.274, 1.157, 0.126, 0.042],
      [-0.302, 1.139, 0.066, 0.036],
    ];
    const points = path.map(([x, y, z]) => new T.Vector3(x * d, y, z));
    const bands = points.map((pt, i) => {
      const dir = points[Math.min(path.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]);
      const along = new T.Vector3(pt.x * 0.6, 0, pt.z).cross(dir).normalize();
      const normal = dir.cross(along).normalize();
      return (u, h) => pt.clone().addScaledVector(along, u * path[i][3]).addScaledVector(normal, h);
    });
    const section = [[-1, -0.023], [-1, 0.003], [-0.81, 0.008], [0, 0.011], [0.81, 0.008], [1, 0.003], [1, -0.023]];
    const tones = [0.246, 0.793, 1.126, 1.036, 1.109, 0.642, 0.258];
    for (let i = 1; i < bands.length; i++) {
      const at = (t, u, h) => bands[i - 1](u, h).lerp(bands[i](u, h), t).toArray();
      for (let j = 1; j < section.length; j++) {
        const [u, y] = section[j - 1], [v, z] = section[j];
        const tone = tones[j] * (i === 7 ? 0.708 : 1);
        const paint = j === 2 || j === 5 ? p.welt : p.hide;
        f.face(paint, [at(0, u, y), at(1, u, y), at(1, v, z), at(0, v, z)],
          [[u, 0], [u, 1], [v, 1], [v, 0]], [tones[j - 1], tones[j - 1], tone, tone]);
      }
      // Go over the shoulder and fasten on the reverse of the belt.
      // The back is hidden under the cloak in the field, so keep just
      // its broad band and the raised piping.
      const rear = (t, u, h) => {
        const [x, y, z] = at(t, u, h);
        return [-x, y, -z];
      };
      f.face(p.hide, [rear(0, -1, 0.006), rear(1, -1, 0.006), rear(1, 1, 0.006), rear(0, 1, 0.006)]);
      for (const s of both) {
        f.face(p.welt, [
          rear(0, s, 0.006), rear(1, s, 0.006), rear(1, s * 0.886, 0.008), rear(0, s * 0.886, 0.008)
        ]);
        const t = s * 0.615;
        for (let j = 0; j < 4; j++) {
          const a = 0.25 * j + 0.04;
          f.face(p.welt, [
            at(a, t, 0.011), at(a + 0.135, t - 0.041, 0.011),
            at(a + 0.143, t + 0.044, 0.011), at(a + 0.029, t + 0.081, 0.011),
          ]);
        }
      }
      if ((i === 2 && d < 0) || i === 8) {
        for (const k of [0.132, 0.901]) f.beam(p.edge, at(k, -1.061, 0.013), at(k, 1.061, 0.013), 0.014);
        for (const k of both) f.beam(p.edge, at(0.089, k, 0.013), at(0.954, k, 0.013), 0.013);
        f.beam(p.edge, at(0.103, 0, 0.021), at(0.604, 0, 0.009), 0.011);
      } else if (i === 3 || i === 7) {
        for (const k of [0.281, 0.724]) {
          const pin = at(k, 0, 0.012);
          stud(f, p.edge, ...pin, 0.01, Math.atan2(pin[0] * 0.6, pin[2]));
        }
      }
    }
  }
  function chest(root, p) {
    const { steel, skin, panel } = p;
    const f = new Form();
    if (skin === 1) lion(f, p);
    else if (skin === 2) {
      for (const d of both) {
        crossbelt(f, p, d);
        // The split side guards overlap the mail hem. Their free corners
        // follow the hip rather than fanning out like rigid wing tips.
        for (let j = 0; j < 3; j++) {
          const point = (x, y, z) => [d * (x + 0.017 * j), y - 0.086 * j, z + 0.006 * j];
          const top = point(0.188, 1.114, 0.22), rim = point(0.325, 1.069, 0.144);
          const tip = point(0.333, 0.909, 0.194), heel = point(0.176, 0.959, 0.246);
          const peak = point(0.271, 1.011, 0.239);
          f.face(panel, [top, heel, peak], undefined, [0.768, 0.422, 1.031]);
          f.face(p.hide, [top, peak, rim], undefined, [0.851, 1.077, 0.613]);
          f.face(p.hide, [peak, tip, rim], undefined, [1.117, 0.869, 0.611]);
          f.face(steel, [heel, tip, peak], undefined, [0.683, 0.916, 1.114]);
          f.sweep(p.edge, [[...heel, 0.005], [...tip, 0.006], [...rim, 0.006]], 5);
          stud(f, p.edge, ...peak, 0.012, d * 0.583);
        }
      }
      collet(f, p, 0, 1.416, 0.332, 0.083, 0.097, 0.109);
    }
    for (const d of both) seal(f, p, d * 0.212, 1.558, 0.296, 0.06, 0.147);
    socketMarks(f, p, -0.078, 1.244, 0.294, false);
    if (p.honor) Art.insignia.coat(f, p);
    mount(root, f);
    return padding(root, p);
  }
  function pauldron(f, p, d) {
    // Each rib is raised from the same dished blank. The centre is
    // offset towards the outer arm, as are the rolled rim and its pin.
    const x = d * 0.023;
    f.sweep(
      p.tailored && !p.skin ? p.panel : p.edge,
      [
        [x, -0.051, 0.263, 0.012],
        [x, 0.039, 0.233, 0.014],
        [x, 0.083, 0.216, 0.01],
        [x, 0.14, 0.126, 0.01],
        [x, 0.158, 0, 0.013],
        [x, 0.14, -0.126, 0.011],
        [x, 0.083, -0.216, 0.009],
        [x, -0.042, -0.26, 0.006],
      ],
      6,
    );
    for (const flank of both) {
      const point = (dx, y, z, width) => [x + flank * dx, y, z, width];
      f.sweep(p.edge, [
        point(0.124, -0.047, 0.215, 0.008),
        point(0.121, -0.016, 0.209, 0.007),
        point(0.102, 0.038, 0.198, 0.008),
        point(0.077, 0.083, 0.193, 0.008),
        point(0.049, 0.14, 0.11, 0.007),
        point(0.02, 0.154, 0.012, 0.006),
        point(0.049, 0.14, -0.11, 0.006),
        point(0.083, 0.083, -0.19, 0.005),
        point(0.131, -0.049, -0.204, 0.004),
      ], 5);
    }
    collet(f, p, x, 0.011, 0.279, 0.033, 0.039, 0.085, true);
  }
  // Repoussé wolf over the floating shoulder lamé. Narrow earpieces
  // sit behind the brow, the muzzle projects beyond the rolling joint.
  function wolfHead(f, p, d) {
    const { edge, steel, panel, gem } = p;
    const x = d * 0.058;
    const skin = [
      [-0.153, 0.093, 0.011, 0.097],
      [-0.039, 0.185, 0.031, 0.146],
      [0.085, 0.2, 0.036, 0.151],
      [0.153, 0.184, 0.024, 0.142],
      [0.202, 0.158, 0.012, 0.124],
      [0.241, 0.126, 0.011, 0.101],
      [0.26, 0.091, -0.003, 0.077],
      [0.306, 0.075, -0.016, 0.051],
      [0.344, 0.059, -0.035, 0.044],
      [0.362, 0.041, -0.026, 0.026],
    ];
    const arc = skin.map(([z, w, c, h]) =>
      Array.from({ length: 16 }, (_, i) => {
        const a = (i * pi) / 8;
        const dip = 1 - 0.167 * Math.sin(2 * a) ** 2;
        return [x + w * Math.sin(a) * dip, c + h * Math.cos(a) * dip, z];
      }),
    );
    for (let j = 1; j < skin.length; j++)
      for (let i = 0; i < 16; i++) {
        const k = (i + 1) % 16;
        const paint =
          j === 9 ? black : j === 5 && (i === 2 || i === 13) ? panel : i < 7 || i >= 9 ? steel : black;
        f.face(paint, [arc[j - 1][i], arc[j][i], arc[j][k], arc[j - 1][k]]);
      }
    const ridge = (mat, w, ...points) =>
      f.sweep(
        mat,
        points.map((q) => [...q, w]),
        6,
      );
    ridge(edge, 0.006, ...arc.slice(2, -1).map((a) => a[0]));
    f.rock(black, x, -0.03, 0.35, 0.117, 0.081, 0.059);
    for (const s of both) {
      const v = (u, y, z) => [x + s * u, y, z];
      const at = (u, y, z, w) => [...v(u, y, z), w];
      // Tapered ears join the side cheek, over a dark enamel bed.
      const crown = v(0.153, 0.292, -0.102);
      const points = [
        v(0.04, 0.137, 0.019),
        v(0.16, 0.087, 0.069),
        v(0.171, 0.032, -0.061),
        v(0.067, 0.119, -0.108),
      ];
      for (let i = 0; i < 4; i++) {
        const face = [points[i], points[(i + 1) % 4], crown];
        f.face(i === 0 ? panel : steel, s > 0 ? face : face.reverse());
      }
      ridge(edge, 0.0065, points[0], crown, points[1], points[0]);
      f.sweep(
        bright,
        [at(0.083, 0.124, 0.048, 0.009), at(0.123, 0.159, 0.003, 0.007), at(0.152, 0.261, -0.074, 0.001)],
        5,
      );
      // A single enamel strip in each eye, enclosed by nickel lashes.
      f.sweep(
        black,
        [at(0.038, 0.022, 0.274, 0.007), at(0.081, 0.039, 0.258, 0.026), at(0.139, 0.058, 0.211, 0.009)],
        7,
      );
      f.sweep(
        lit(gem),
        [at(0.049, 0.026, 0.282, 0.002), at(0.082, 0.04, 0.276, 0.008), at(0.114, 0.058, 0.247, 0.003)],
        6,
      );
      f.sweep(
        edge,
        [
          at(0.031, 0.038, 0.274, 0.012),
          at(0.067, 0.076, 0.252, 0.018),
          at(0.138, 0.098, 0.173, 0.012),
          at(0.176, 0.061, 0.062, 0.003),
        ],
        7,
      );
      f.sweep(
        panel,
        [at(0.05, -0.028, 0.303, 0.01), at(0.104, -0.015, 0.255, 0.023), at(0.174, 0.016, 0.139, 0.012)],
        6,
      );
      ridge(edge, 0.005, v(0.051, -0.062, 0.345), v(0.092, -0.048, 0.274), v(0.145, -0.051, 0.16));
      // Upper canine and the shorter pair below the mouth.
      f.sweep(
        bright,
        [at(0.044, -0.05, 0.317, 0.015), at(0.047, -0.084, 0.31, 0.013), at(0.051, -0.124, 0.306, 0.001)],
        6,
      );
      f.sweep(
        steel,
        [at(0.041, -0.122, 0.297, 0.014), at(0.041, -0.105, 0.317, 0.01), at(0.036, -0.081, 0.322, 0.001)],
        6,
      );
      f.orb(ink, ...v(0.028, -0.026, 0.373), 0.018, 0.02, 0.014);
      for (let i = 0; i < 3; i++) {
        const a = v(0.106, 0.012 - i * 0.032, 0.185 - i * 0.036);
        const b = v(0.203 - i * 0.004, -0.149 - i * 0.054, -0.048 - i * 0.041);
        leaf(f, i === 1 ? panel : steel, edge, a, b, 0.049, steel, 0.531);
      }
    }
    f.rock(black, x, -0.085, 0.267, 0.173, 0.066, 0.126);
    f.rock(panel, x, -0.125, 0.249, 0.156, 0.072, 0.158);
    ridge(edge, 0.005, [x, -0.151, 0.217], [x, -0.119, 0.32], [x, -0.113, 0.326]);
  }
  function shoulders(f, p, d) {
    seal(f, p, d * 0.171, 0.019, p.honor ? 0.308 : 0.267, 0.077, 0.173);
    if (p.honor) {
      const fan = new Form();
      Art.insignia.shoulder(fan, p, d);
      const wing = mount(f.group, fan);
      wing.scale.set(0.463, 0.776, 0.838);
      wing.position.x = 0.011 * d;
      return;
    }
    const { edge, steel, skin, panel, gem } = p;
    if (skin === 0) return;
    if (skin === 1) {
      wolfHead(f, p, d);
    } else {
      for (let j = 0; j < 6; j++) {
        const y = 0.35 - j * 0.075,
          dx = 0.211 + j * 0.013;
        leaf(
          f,
          j % 2 ? steel : bright,
          panel,
          [d * 0.031, 0.086 - j * 0.037, 0.097],
          [d * dx, y * 0.89, -0.252 - j * 0.033],
          0.063,
          j % 2 ? edge : lit(gem),
          0.46,
        );
        leaf(
          f,
          edge,
          panel,
          [0, 0.061 - j * 0.037, 0.174],
          [d * (dx - 0.037), y * 0.651, 0.073 - j * 0.052],
          0.041,
          null,
          0.646,
        );
      }
      crest(f, panel, edge, gem, d * 0.111, -0.029, 0.236, 0.141, 6);
    }
  }
  // The flanged cuff and its two tie bands close on the inside of the
  // wrist. Keep the hand and all load bearing points on their own bone.
  function bracer(f, p, d) {
    const chain = p.skin === 2;
    for (const [y, r] of [[-0.312, 0.108], [-0.128, 0.128]]) {
      const strap = y < -0.2;
      f.turn(strap || chain ? p.hide : p.steel, 0, y, 0, [
        [-0.016, r - 0.011], [-0.013, r + 0.004], [-0.007, r + 0.008],
        [0.026, r + 0.008], [0.033, r + 0.004], [0.034, r - 0.006],
      ], 1, 16);
      for (const lip of [-0.009, 0.023])
        f.turn(p.tailored && !strap ? p.panel : chain ? p.welt : p.edge, 0, y + lip, 0, [
          [0, r + 0.007], [0.003, r + 0.011], [0.007, r + 0.008],
        ], 1, 16);
      const point = (x, h, rise = 0) => [d * x, y + h, -(r + rise + 0.007 - 0.5 * x * x / r)];
      for (const k of both) {
        f.beam(p.edge, point(0.029 * k, -0.012), point(0.029 * k, 0.032), 0.009);
        f.beam(p.edge, point(-0.033, 0.01 + 0.019 * k), point(0.033, 0.01 + 0.019 * k), 0.009);
      }
      f.beam(p.edge, point(-0.03, 0.011), point(0.009, 0.011, 0.004), 0.007);
      for (let j = 0; j < 6; j++) {
        const a = (j + 0.5) * tau / 6;
        stud(f, p.edge, Math.sin(a) * (r + 0.008), y + 0.01, Math.cos(a) * (r + 0.008), 0.0065, a);
      }
    }
    if (chain) {
      // A pair of interlocked steel chains passes through the leather
      // keepers. The alternating links have perpendicular opening planes.
      for (const s of both) {
        for (let i = 0; i <= 6; i++) {
          const x = s * (0.046 + i * 0.0019), z = 0.11 + i * 0.0041;
          f.hoop(i % 2 ? p.steel : p.edge, x, -0.297 + i * 0.031, z, 0.022, 0.0054,
            -0.121, s * (i % 2 ? 1.164 : -0.406), 0, 7);
        }
      }
      leaf(f, p.steel, p.panel, [0, -0.315, 0.111], [0, -0.098, 0.14], 0.038, p.edge);
      f.rock(p.inlay, 0, -0.204, 0.154, 0.031, 0.044, 0.019);
    } else {
      // Raised spine and dark turned sides. Two small nicks interrupt the
      // bright chamfer where it meets the elbow.
      for (const s of both) {
        const ramp = (t, k, h) => [s * k * (0.071 + t * 0.019), -0.289 + t * 0.171,
          0.123 + t * 0.027 + h - k * 0.037 - Math.max(0, k - 0.67) * 0.063];
        f.face(p.steel, [ramp(0, 0, 0), ramp(1, 0, 0), ramp(1, 0.67, 0), ramp(0, 0.67, 0)],
          undefined, [0.968, 1.154, 0.789, 0.642]);
        f.face(p.steel, [ramp(0, 0.67, 0), ramp(1, 0.67, 0), ramp(1, 1, 0), ramp(0, 1, 0)],
          undefined, [0.669, 0.794, 0.426, 0.35]);
        f.sweep(p.edge, [[...ramp(0, 0.754, 0), 0.0045], [...ramp(1, 0.754, 0), 0.004]], 5);
        for (const t of [0.103, 0.863])
          stud(f, p.edge, ...ramp(t, 0.61, 0.003), 0.0081, 0.5 * s);
        f.face(bright, [ramp(0.74, 0.825, 0.004), ramp(0.763, 0.825, 0.004), ramp(0.61, 0.612, 0.004)]);
      }
      f.sweep(p.tailored ? p.panel : p.edge, [
        [0, -0.296, 0.115, 0.007], [0, -0.198, 0.137, 0.009], [0, -0.107, 0.146, 0.005],
      ], 5);
    }
  }
  function hands(f, p) {
    seal(f, p, 0, -0.188, p.skin === 1 ? 0.207 : 0.162, 0.061);
    const { edge, steel, skin, gem } = p;
    if (skin === 1) {
      for (let j = 0; j < 3; j++)
        leaf(
          f,
          steel,
          bright,
          [0, -0.346, 0.089],
          [0.089 - j * 0.089, -0.126 + j * 0.046, 0.269],
          0.047,
          edge,
          0.57,
        );
      leaf(f, steel, edge, [0, -0.287, 0.134], [0, 0.117, 0.218], 0.094, lit(gem));
      f.rock(p.inlay, 0, -0.247, 0.182, 0.046, 0.109, 0.032);
    }
  }
  function ring(f, p, display = false) {
    // A seal on the sword-side index finger. Keep it readable under the
    // crossguard by extending the setting across the dorsal knuckle.
    const { edge, steel, skin, gem, panel } = p;
    const x = -0.086,
      y = -0.376,
      z = 0.117;
    // In the glass case the back of the ring stays visible. A broad shank
    // carries a darker enameled channel and two milled edges.
    if (display && skin !== 1) {
      f.turn(
        steel,
        x,
        y,
        0.01,
        [
          [-0.028, 0.092],
          [-0.024, 0.104],
          [0.024, 0.104],
          [0.028, 0.092],
          [0.021, 0.088],
          [-0.021, 0.088],
          [-0.028, 0.092],
        ],
        1,
        48,
      );
      for (const s of both) {
        f.hoop(edge, x, y + 0.023 * s, 0.01, 0.101, 0.005, pi / 2, 0, 0, 48);
        f.sweep(
          edge,
          [
            [x + s * 0.095, y, 0.049, 0.008],
            [x + s * 0.071, y, 0.096, 0.014],
            [x + s * 0.044, y, 0.134, 0.014],
            [x, y, 0.141, 0.009],
          ],
          9,
        );
        leaf(f, edge, panel, [x + s * 0.084, y, 0.083], [x + s * 0.043, y + 0.034, 0.147], 0.016);
      }
      for (let i = 0; i < 18; i++) {
        const a = (i * tau) / 18,
          dx = Math.sin(a),
          dz = Math.cos(a);
        f.rock(i % 2 ? edge : lit(gem), x + dx * 0.105, y, 0.01 + dz * 0.105, 0.015, 0.021, 0.013, 0, a, 0);
      }
    }
    if (skin === 1) {
      for (let i = -1; i <= 1; i++) {
        const y0 = y + 0.043 * i;
        f.hoop(
          p.tailored && !i ? panel : edge,
          display ? x : -0.062,
          y0,
          0.03,
          0.099,
          0.009,
          pi / 2,
          0,
          0,
          display ? 42 : 10,
        );
        if (display) {
          f.hoop(p.tailored && !i ? panel : steel, x, y0, 0.03, 0.106, 0.006, pi / 2, 0, 0, 42);
          for (let j = 0; j < 20; j++) {
            const a = (j * pi) / 10;
            f.rock(
              j % 4 ? edge : lit(gem),
              x + 0.11 * Math.sin(a),
              y0,
              0.03 + 0.11 * Math.cos(a),
              0.01,
              0.012,
              0.009,
              0,
              a,
              0,
            );
          }
          brooch(f, i ? steel : edge, gem, x, y0, z + 0.026, i ? 0.023 : 0.029, 12);
          for (const s of both)
            f.sweep(
              edge,
              [
                [x + s * 0.061, y0, z + 0.003, 0.009],
                [x + s * 0.031, y0, z + 0.023, 0.006],
                [x, y0, z + 0.031, 0.007],
              ],
              6,
            );
        } else f.rock(lit(gem), x - 0.015 * i, y0, z + 0.012, 0.038, 0.041, 0.024);
      }
    } else if (skin === 2) {
      for (const d of both)
        leaf(f, edge, steel, [x, y, z], [x + d * 0.095, y + 0.109, z + 0.041], 0.034, lit(gem));
      leaf(f, edge, bright, [x, y + 0.056, z], [x, y - 0.091, z + 0.066], 0.044);
      if (display) {
        for (const d of both) {
          for (let j = 0; j < 4; j++) {
            leaf(
              f,
              j % 2 ? edge : steel,
              bright,
              [x + d * 0.018, y + 0.019 - j * 0.009, z + 0.034],
              [x + d * (0.093 - j * 0.009), y + 0.084 - j * 0.028, z + 0.039],
              0.014,
              j === 1 ? lit(gem) : null,
            );
          }
          f.rock(edge, x + d * 0.015, y + 0.029, z + 0.057, 0.027, 0.048, 0.031, 0, 0, d * 0.66);
          f.rock(lit(gem), x + d * 0.017, y + 0.026, z + 0.074, 0.013, 0.01, 0.007);
        }
        brooch(f, steel, gem, x, y - 0.009, z + 0.059, 0.024, 10);
      } else f.rock(lit(gem), x, y + 0.011, z + 0.068, 0.037, 0.051, 0.021);
    } else {
      if (!display) f.hoop(edge, -0.066, y, 0.023, 0.103, 0.013, pi / 2, 0, 0, 13);
      if (display) {
        for (const s of both) {
          f.hoop(s > 0 ? steel : edge, x, y, z + 0.026 + s * 0.004, 0.049, 0.006, 0, 0, pi * 0.125, 8);
          for (let i = 0; i < 4; i++)
            f.rock(edge, x + s * (0.027 - 0.003 * i), y - 0.032 + i * 0.021, z + 0.053, 0.009, 0.01, 0.007);
        }
      }
      brooch(f, edge, gem, x, y, z + 0.029, 0.048, 7);
    }
    seal(f, p, x, y, z + 0.077, 0.035);
    if (p.tier || p.dye) f.glow(x, y, z + 0.062, gem, 0.23, display ? 0.183 : 0.482);
  }

  // Folded belt pouch. The rear loop, welt and tongue are cut in the
  // pouch's local frame, keeping the fastener on the flap as it tapers.
  function pouch(f, p, d) {
    const pt = (x, y, z) => [
      d * (0.298 + 0.852 * x + 0.523 * z), 0.968 + y + 0.053 * x, 0.164 - 0.523 * x + 0.852 * z,
    ];
    const rim = [[-0.081, -0.078], [0.081, -0.078], [0.101, -0.047], [0.106, 0.041],
      [0.081, 0.079], [0, 0.088], [-0.081, 0.079], [-0.106, 0.041], [-0.101, -0.047]];
    const layers = [[-0.118, 0.687, 0.384], [-0.108, 0.903, 0.875], [-0.064, 1, 1.139],
      [0.049, 0.951, 0.642], [0.111, 0.854, 0.349]];
    const row = layers.map(([y, r]) => rim.map(([x, z]) => pt(x * r, y, z * r)));
    for (let i = 0; i < rim.length; i++) {
      const k = (i + 1) % rim.length;
      f.face(p.hide, [row[0][i], row[0][k], pt(0, -0.118, 0)]);
      for (let j = 1; j < row.length; j++) {
        const a = layers[j - 1][2], b = layers[j][2];
        f.face(p.hide, [row[j - 1][i], row[j][i], row[j][k], row[j - 1][k]],
          undefined, [a, b, b, a]);
      }
    }
    for (const side of both) {
      const x = 0.084 * side;
      f.sweep(p.welt, [
        [...pt(x * 0.638, -0.113, 0.057), 0.003],
        [...pt(x, -0.061, 0.078), 0.004], [...pt(x * 0.993, 0.048, 0.076), 0.004],
      ], 4);
      // Integral straps pass over the belt and return inside the flap.
      const strap = (y, z) => pt(side * 0.055, y, z);
      f.beam(p.hide, strap(0.031, -0.069), strap(0.158, -0.081), 0.035, 0.015);
      f.beam(p.welt, strap(0.148, -0.081), strap(0.111, 0.002), 0.034, 0.019);
    }
    const path = (u, i) => {
      const b = u * u;
      return pt(u * 0.101, [0.112, 0.121, 0.101, 0.057, -0.024 + 0.049 * b][i],
        [-0.064, 0.008, 0.086, 0.107, 0.108][i] - 0.022 * b);
    };
    const lip = [];
    for (let i = 0; i <= 8; i++) {
      const u = i * 0.25 - 1;
      lip.push([...path(u, 4), 0.005]);
      if (!i) continue;
      for (let j = 0; j < 4; j++)
        f.face(j === 3 ? p.hide : p.panel,
          [path(u - 0.25, j), path(u - 0.25, j + 1), path(u, j + 1), path(u, j)],
          undefined, [0.765, 0.94, 1.12, 0.884]);
      const sew = (u, rise) => {
        const v = path(u, 4);
        v[0] += d * 0.001;
        v[1] += rise;
        v[2] += 0.002;
        return v;
      };
      f.face(p.welt, [sew(u - 0.204, 0.011), sew(u - 0.191, 0.014),
        sew(u - 0.023, 0.014), sew(u - 0.013, 0.011)]);
    }
    f.sweep(p.welt, lip, 5);
    f.beam(p.hide, pt(0, 0.079, 0.103), pt(0, -0.074, 0.108), 0.046, 0.021);
    f.hoop(p.edge, ...pt(0, 0.005, 0.121), 0.026, 0.006, 0, d * 0.55, 0, 8);
    stud(f, p.edge, ...pt(0, 0.004, 0.119), 0.013, d * 0.55);
    stud(f, p.edge, ...pt(0, -0.051, 0.119), 0.006, d * 0.55);
  }

  // A ceramic liner and a tiny specular lip keep each flask legible
  // without turning an entire belt into four bright lights.
  function flask(f, p, d, k) {
    const x = d * (0.218 + 0.103 * k), z = 0.304 - 0.083 * k;
    const glass = { ...Art.lacquer(k ? 0x802414 : p.gem), polish: p.edge.polish };
    f.turn(glass, x, 0.982, z, [
      [-0.081, 0], [-0.081, 0.024], [-0.071, 0.039], [-0.038, 0.047], [0.021, 0.047],
      [0.049, 0.043], [0.068, 0.026], [0.097, 0.023],
    ], 1, 10);
    f.turn(p.edge, x, 1.066, z, [[-0.008, 0.026], [-0.005, 0.034], [0.012, 0.033], [0.017, 0.021]], 1, 10);
    f.turn(p.welt, x, 1.086, z, [[0, 0.021], [0.019, 0.024], [0.023, 0.019], [0.023, 0]], 1, 9);
    for (const y of [0.937, 1.014]) {
      f.turn(p.hide, x, y, z, [[-0.013, 0.046], [-0.011, 0.053], [0.009, 0.053], [0.012, 0.047]], 1, 10);
      stud(f, p.edge, x, y, z + 0.052, 0.008);
    }
    f.beam(p.hide, [x, 0.93, z - 0.048], [x, 1.129, z - 0.062], 0.047, 0.032);
    f.beam(p.hide, [x, 1.121, z - 0.048], [x, 1.119, z - 0.133], 0.047, 0.025);
    f.face(bright, [[x - 0.016, 0.987, z + 0.046], [x - 0.022, 1.002, z + 0.046],
      [x - 0.017, 1.002, z + 0.049]]);
  }
  function belt(root, p) {
    const { skin, edge, gem, steel, panel } = p,
      f = new Form();
    f.turn(
      p.hide,
      0,
      1.034,
      0,
      [
        [0, 0.294],
        [0, 0.321],
        [0.009, 0.325],
        [0.077, 0.322],
        [0.133, 0.322],
        [0.133, 0.304],
        [0, 0.294],
      ],
      0.82,
      20,
    );
    for (const y of [1.036, 1.157])
      f.turn(
        skin === 2 ? p.welt : edge,
        0,
        y,
        0,
        [[0, 0.322], [0.003, 0.328], [0.011, 0.328], [0.014, 0.322]],
        0.82,
        20,
      );
    for (let i = 0; i < 28; i++) {
      if (i === 0) continue;
      const a = (i * tau) / 28,
        dx = Math.sin(a),
        dz = Math.cos(a);
      for (const y of [1.061, 1.15]) stud(f, edge, dx * 0.321, y, dz * 0.267, 0.007, a);
      if (i % 4 === 2) {
        f.box(steel, dx * 0.324, 1.106, dz * 0.267, 0.039, 0.154, 0.025, 0, a);
        stud(f, edge, dx * 0.335, 1.105, dz * 0.281, 0.017, a);
      }
    }
    if (skin === 0) {
      for (const d of both)
        for (let j = 0; j < 3; j++) {
          leaf(
            f,
            edge,
            steel,
            [d * 0.027, 1.139 - 0.029 * j, 0.303],
            [d * (0.163 - 0.021 * j), 1.158 - 0.039 * j, 0.235 + 0.012 * j],
            0.017,
          );
        }
      f.hoop(edge, 0, 1.109, 0.278, 0.074, 0.012, 0, 0, 0, 10);
      brooch(f, edge, gem, 0, 1.109, 0.288, 0.048, 8);
    } else if (skin === 1) {
      for (const d of both) {
        for (let k = 0; k < 2; k++) flask(f, p, d, k);
        f.beam(edge, [d * 0.312, 1.094, 0.09], [d * 0.346, 1.098, 0.25], 0.024);
      }
      crest(f, panel, edge, gem, 0, 1.108, 0.287, 0.096, 4);
    } else {
      for (const d of both) {
        pouch(f, p, d);
        chain(f, edge, [0, 1.114, 0.297], [0.308 * d, 1.043, 0.249], 0.172, 0.023, 14);
      }
      brooch(f, edge, gem, 0, 1.098, 0.281, 0.078);
    }
    seal(f, p, 0, 1.099, 0.351, 0.065);
    mount(root, f);
  }
  // Each link is an elliptical section struck out of round wire. Alternate
  // their axes so the next wire passes through the eye, including at the
  // bend over the collar. The field rig uses a single cord in their place.
  function cable(f, paint, path, fine) {
    if (!fine) {
      f.sweep(paint, path.map(point => [...point, 0.0071]), 5);
      return;
    }
    const turns = 8, wire = 4, thickness = 0.00276;
    const mesh = f.start(paint);
    const start = new T.Vector3(), direction = start.clone(), across = start.clone(), plane = start.clone();
    const point = start.clone(), radial = start.clone(), normal = start.clone(), center = start.clone();
    let index = 0;
    for (let j = 1; j < path.length; j++) {
      start.fromArray(path[j - 1]);
      direction.fromArray(path[j]).sub(start);
      const length = direction.length();
      const n = Math.max(1, Math.round(length / 0.019)), stride = length / n;
      direction.normalize();
      const rx = stride * 0.5 + 0.0038, ry = 0.00784;
      for (let k = 0; k < n; k++) {
        center.copy(start).addScaledVector(direction, (k + 0.5) * stride);
        const phase = index++ % 2 ? 1.316 : -0.254;
        across.set(-direction.y, direction.x, 0).normalize().applyAxisAngle(direction, phase);
        plane.crossVectors(direction, across);
        const base = mesh.p.length / 3;
        for (let a = 0; a < turns; a++) {
          const u = Math.cos(a * tau / turns), v = Math.sin(a * tau / turns);
          radial.copy(direction).multiplyScalar(u / rx).addScaledVector(across, v / ry).normalize();
          point.copy(center).addScaledVector(direction, u * rx).addScaledVector(across, v * ry);
          for (let i = 0; i < wire; i++) {
            const angle = i * tau / wire;
            normal.copy(radial).multiplyScalar(Math.cos(angle)).addScaledVector(plane, Math.sin(angle));
            const tone = 1.14 - 0.377 * u * u;
            f.vertex(mesh, point.addScaledVector(normal, thickness), normal, 0, 0, tone);
            point.addScaledVector(normal, -thickness);
            const first = base + a * wire;
            const next = base + ((a + 1) % turns) * wire;
            const b = (i + 1) % wire;
            mesh.idx.push(first + i, next + i, next + b, first + i, next + b, first + b);
          }
        }
      }
    }
  }
  function pendant(root, p, display = false, studio = false) {
    const { skin, edge, gem, steel, panel } = p,
      f = new Form(),
      collar = display ? f : new Form();
    for (const d of both) {
      const path = display
        ? [[d * 0.207, 1.773, 0.234]]
        : [[d * 0.263, 1.812, 0.20], [d * 0.218, 1.756, 0.256]];
      path.push([d * 0.168, 1.672, 0.291], [d * 0.093, 1.529, 0.331]);
      if (display) path.push([0, 1.394, 0.368]);
      cable(collar, p.tailored ? steel : edge, path, studio || display);
    }
    const y = 1.346,
      z = 0.381;
    if (!display) {
      for (const d of both) collar.rock(edge, d * 0.093, 1.529, 0.331, 0.029, 0.026, 0.025);
      mount(root, collar);
      f.hoop(edge, 0, 1.394, 0.368, 0.015, 0.005, 0, 0, 0, 10);
    }
    if (display) {
      for (const d of both) {
        brooch(f, edge, gem, d * 0.093, 1.529, 0.338, 0.021);
        f.sweep(
          edge,
          [
            [d * 0.209, 1.776, 0.235, 0.007],
            [d * 0.166, 1.811, 0.191, 0.007],
            [d * 0.071, 1.838, 0.167, 0.007],
            [0, 1.839, 0.166, 0.006],
          ],
          7,
        );
        f.hoop(edge, d * 0.045, 1.839, 0.164, 0.018, 0.004, pi / 2);
        f.hoop(edge, d * 0.107, 1.832, 0.178, 0.014, 0.003, pi / 2);
      }
      f.hoop(edge, 0, 1.429, 0.367, 0.023, 0.006, 0, 0, 0, 18);
      f.rock(lit(gem), 0, 1.429, 0.366, 0.017, 0.024, 0.018);
    }
    if (p.tailored && skin) {
      for (const d of both)
        leaf(f, panel, edge, [0, y + 0.05, z - 0.004], [d * 0.045, y + 0.109, z - 0.018], 0.017, steel);
    }
    if (skin === 0) crest(f, panel, edge, gem, 0, y, z, 0.088, 6);
    if (skin === 1) {
      f.sweep(
        edge,
        [
          [-0.053, y + 0.081, z, 0.004],
          [-0.079, y + 0.014, z, 0.014],
          [-0.056, y - 0.047, z, 0.027],
          [0.006, y - 0.071, z, 0.024],
          [0.077, y - 0.027, z, 0.012],
          [0.079, y + 0.027, z, 0.003],
        ],
        7,
      );
      leaf(f, steel, lit(gem), [0, y - 0.049, z], [0, y + 0.074, z], 0.037);
    }
    if (skin === 2) {
      f.box(edge, 0, y, z, 0.051, 0.229, 0.036);
      f.box(edge, 0, y + 0.029, z, 0.152, 0.049, 0.038);
      brooch(f, steel, gem, 0, y + 0.039, z + 0.025, 0.041);
    }
    seal(f, p, 0, y, z + 0.094, 0.069);
    return mount(root, f);
  }
  // The chain slides through the eye of the jewel. Its two straight
  // lengths have a constant sum, so the eye lies on an ellipsoid with
  // foci at the two collar studs. Animate joints, not vertices, so a
  // replay seek recovers the same chain without integrating it again.
  function chainMotion(torso, body, p, studio = false) {
    const home = new T.Vector3(0, 1.394, 0.368),
      tip = home.clone(),
      yAxis = new T.Vector3(0, 1, 0),
      delta = new T.Vector3(),
      anchor = new T.Vector3(),
      last = new T.Vector3(),
      speed = new T.Vector3(),
      change = new T.Vector3(),
      across = new T.Vector3(),
      out = new T.Vector3();
    const radius2 = 0.135 ** 2 + 0.037 ** 2,
      length = Math.sqrt(radius2 + 0.093 ** 2);
    const links = both.map((d) => {
      const f = new Form();
      cable(f, p.tailored ? p.steel : p.edge, [[0, 0, 0], [0, length, 0]], studio);
      const link = mount(torso, f, d * 0.093, 1.529, 0.331);
      link.name = "Collar chain";
      return link;
    });
    body.name = "Pendant";
    let x = 0,
      z = 0,
      vx = 0,
      vz = 0,
      time = -Infinity;
    function fit() {
      const drop = Math.sqrt(radius2 * (1 - (x / length) ** 2) - (0.037 + z) ** 2);
      tip.set(x, 1.529 - drop, 0.368 + z);
      body.rotation.set(-z * 4.2, x * 1.5, x * 2.4);
      body.position.copy(tip).sub(delta.copy(home).applyQuaternion(body.quaternion));
      for (const link of links) {
        delta.subVectors(tip, link.position);
        link.scale.y = delta.length() / length;
        link.quaternion.setFromUnitVectors(yAxis, delta.normalize());
      }
    }
    fit();
    const limit = (v, max) => Math.min(max, Math.max(-max, v));
    return (unit, t) => {
      if (studio) {
        // A turntable rotation belongs to the viewer. Only the knight's
        // own motion tugs the eyelet. Seeking a trial has no history.
        x = 0.007 * Math.sin(t * 2.3);
        z = unit.swing > 0 ? 0.014 * Math.sin((pi * Math.min(unit.swing, 0.32)) / 0.32) : 0.002 * (1 + Math.sin(t * 2.3));
        fit();
        return;
      }
      const dt = t - time;
      if (!dt) return;
      time = t;
      torso.updateWorldMatrix(true, false);
      const frame = torso.matrixWorld;
      anchor.copy(home).applyMatrix4(frame);
      if (dt < 0 || dt > 0.24 || unit.fall || anchor.distanceToSquared(last) > 2.25) {
        x = z = vx = vz = 0;
        speed.set(0, 0, 0);
      } else {
        across.setFromMatrixColumn(frame, 0).normalize();
        out.setFromMatrixColumn(frame, 2).normalize();
        // Inertial impulse in the chest frame. Bound it during a dash
        // or hit stop and use the cuirass as a unilateral backstop.
        delta
          .subVectors(anchor, last)
          .multiplyScalar(1 / dt)
          .clampLength(0, 7);
        change.subVectors(speed, delta);
        speed.copy(delta);
        vx = limit(vx + 0.21 * change.dot(across), 0.61);
        vz = limit(vz + 0.25 * change.dot(out), 0.68);
        const n = Math.ceil(dt * 90),
          h = dt / n;
        for (let i = 0; i < n; i++) {
          vx -= h * (164 * x + 14 * vx + 7.2 * across.y);
          vz -= h * (173 * z + 15 * vz + 7.2 * out.y);
          x += h * vx;
          z += h * vz;
          if (Math.abs(x) > 0.037) {
            x = limit(x, 0.037);
            vx *= -0.14;
          }
          if (z < 0 || z > 0.047) {
            z = Math.max(0, Math.min(0.047, z));
            vz *= -0.105;
          }
        }
      }
      last.copy(anchor);
      fit();
    };
  }
  // The sole is bound to the shoe below the ankle hinge. Model its
  // contact faces too: the supporting hull is extracted from these same
  // triangles in the yard and the complete pair can turn over at the bench.
  function outsole(f, p) {
    const id = p.sole,
      rim = p.edge,
      iron = Art.chased(0x444c5c),
      brass = alloy(0xe1a94e),
      silver = alloy(0xc3d9e1),
      blue = alloy(0x5ba3c6),
      lined = Art.hide(0x483026);
    const sole = id === 2 ? lined : iron;
    // Bevel the edge of the welt. Keep the instep clear of the floor.
    f.turn(
      sole,
      0,
      0,
      0.067,
      [
        [-0.629, 0],
        [-0.629, 0.119],
        [-0.616, 0.136],
        [-0.583, 0.139],
        [-0.574, 0.13],
      ],
      1.786,
      18,
    );
    f.turn(
      rim,
      0,
      0,
      0.067,
      [
        [-0.608, 0.134],
        [-0.602, 0.141],
        [-0.595, 0.141],
        [-0.59, 0.132],
      ],
      1.8,
      18,
    );
    const lug = (x, y, z, r) => {
      f.rod(iron, x, y, z, r * 1.49, 0.009, r * 1.49);
      f.rod(brass, x, y - 0.005, z, r, 0.008, r);
    };
    const stud = (x, y, z, r) => {
      f.rod(brass, x, y, z, r, 0.02, r, 0, 0, pi * 0.5);
    };
    if (id === 1) {
      // Open crampon rails with a pair of toe points, tapered heel
      // teeth and riveted blue cheeks. Leave a gap under the arch.
      for (const side of both) {
        const x = side * 0.091;
        f.beam(blue, [x * 0.69, -0.628, -0.127], [x, -0.626, 0.057], 0.047, 0.022);
        f.beam(silver, [x, -0.627, 0.057], [x * 0.783, -0.624, 0.256], 0.041, 0.024);
        for (const z of [-0.107, -0.044, 0.096, 0.166, 0.239]) {
          const r = x * (z < -0.06 || z > 0.2 ? 0.79 : 0.96);
          f.tip(silver, r, -0.645, z, 0.041, 0.051, 0.047, pi, 0, -side * 0.132);
        }
        f.sweep(
          blue,
          [
            [side * 0.041, -0.631, 0.236, 0.018],
            [side * 0.083, -0.581, 0.285, 0.016],
            [side * 0.126, -0.512, 0.175, 0.017],
            [side * 0.109, -0.447, 0.021, 0.018],
          ],
          6,
        );
        f.tip(silver, 0.084 * side, -0.606, 0.315, 0.038, 0.123, 0.061, pi * 0.599);
        for (const z of [-0.086, 0.097]) {
          f.beam(iron, [side * 0.087, -0.622, z], [side * 0.141, -0.541, z + 0.02], 0.027, 0.044);
          stud(side * 0.144, -0.548, z + 0.017, 0.029);
        }
      }
      for (const z of [-0.084, 0.139]) f.box(blue, 0, -0.631, z, 0.184, 0.013, 0.032);
    } else if (id === 2) {
      const cord = Art.hide(0xdbaa6b),
        hemp = Art.hide(0x965b32);
      // Two bundles cross the vamp. Angled strands run into the brass
      // ferrules and continue across the underside as draining channels.
      for (const side of both) {
        for (let j = 0; j < 9; j++) {
          const z = j * 0.045 - 0.108;
          const x = side * (0.122 - 0.059 * Math.abs((j - 4) * 0.25) ** 2);
          const y = -0.632 + (j === 2 ? 0.008 : 0);
          f.beam(j % 2 ? cord : hemp, [x, y, z], [0, y, z + 0.031], 0.031, 0.022);
          f.beam(j % 2 ? hemp : cord, [x, y - 0.002, z - 0.012], [0, y - 0.002, z + 0.019], 0.014, 0.011);
        }
        for (let j = 0; j < 3; j++) {
          const h = (j - 1) * 0.013;
          f.sweep(
            j === 1 ? hemp : cord,
            [
              [side * 0.112, -0.61, 0.187 + h, 0.009],
              [side * 0.145, -0.524, 0.157 + h, 0.008],
              [side * 0.089, -0.46, 0.149 + h, 0.008],
              [0, -0.436 + (side > 0 ? 0.018 : 0), 0.148 + h, 0.009],
              [-side * 0.094, -0.426, 0.082 + h, 0.008],
              [-side * 0.128, -0.453, 0.026 + h, 0.009],
            ],
            6,
          );
        }
        stud(side * 0.13, -0.454, 0.032, 0.043);
      }
    } else if (id === 3) {
      // Broad iron toe and heel plates with a centre channel.
      for (const [z, w, len] of [
        [-0.088, 0.178, 0.09],
        [0.068, 0.248, 0.099],
        [0.181, 0.217, 0.095],
        [0.253, 0.132, 0.041],
      ]) {
        f.box(iron, 0, -0.629, z, w, 0.046, len);
        for (const side of both) {
          f.box(silver, side * w * 0.284, -0.651, z, w * 0.396, 0.011, len * 0.82);
          lug(side * w * 0.292, -0.658, z, 0.024);
        }
      }
      f.turn(
        iron,
        0,
        0,
        -0.066,
        [
          [-0.633, 0.112],
          [-0.608, 0.144],
          [-0.522, 0.14],
          [-0.487, 0.094],
        ],
        0.864,
        12,
      );
      for (const side of both) {
        f.box(iron, side * 0.126, -0.567, 0.062, 0.033, 0.086, 0.228);
        f.box(brass, side * 0.145, -0.579, 0.061, 0.007, 0.032, 0.224);
        for (const z of [-0.076, 0.012, 0.077, 0.152]) stud(side * 0.151, -0.552, z, 0.03);
      }
      f.sweep(
        brass,
        [
          [-0.081, -0.489, -0.113, 0.009],
          [0, -0.498, -0.17, 0.014],
          [0.081, -0.489, -0.113, 0.009],
        ],
        6,
      );
    } else {
      // Twin curved leaf springs span the free arch. The heel pin,
      // leather spacer and forward rivets are carried by the same foot.
      for (const side of both) {
        const x = side * 0.119;
        for (let j = 0; j < 2; j++) {
          const y = -0.598 + 0.029 * j;
          const arc = [
            [x * 0.728, y + 0.093, -0.22],
            [x * 1.18, y + 0.005, -0.137],
            [x * 1.19, y - 0.049, -0.067],
            [x * 1.216, y - 0.013, 0.042],
            [x * 1.157, y - 0.051, 0.171],
            [x * 0.79, y - 0.016, 0.254],
          ];
          for (let k = 1; k < arc.length; k++) f.beam(j ? brass : blue, arc[k - 1], arc[k], 0.019, 0.024);
        }
        f.rod(iron, side * 0.128, -0.515, -0.095, 0.089, 0.051, 0.089, 0, 0, pi * 0.5);
        stud(side * 0.155, -0.515, -0.095, 0.057);
        f.beam(silver, [side * 0.136, -0.515, -0.077], [side * 0.114, -0.485, -0.224], 0.028);
        f.beam(rim, [side * 0.146, -0.598, 0.153], [side * 0.119, -0.481, 0.081], 0.02, 0.024);
      }
      for (const z of [-0.074, 0.159]) {
        f.box(iron, 0, -0.643, z, 0.265, 0.033, 0.076);
        f.box(blue, 0, -0.658, z, 0.201, 0.013, 0.031);
        for (const side of both) lug(side * 0.103, -0.656, z, 0.018);
      }
    }
  }
  // Overlapping lames follow the boot's elliptical toe cap. Their lower
  // lips cast a narrow shadow over the next plate. Keep every hinge on
  // the shoe side of the ankle so the metal never stretches on a heel lift.
  function instep(shoe, p) {
    const wing = p.skin === 2;
    const point = (u, z, lift) => {
      const width = Math.sqrt(Math.max(0.00038, 0.134 ** 2 - ((z - 0.15) / 1.54) ** 2));
      const x = width * u;
      const front = z + (1 - Math.abs(u)) * (wing ? 0.027 : 0.014);
      const r = Math.hypot(x, (front - 0.15) / 1.48);
      const y = -0.458 - r * 0.096 - Math.max(0, r - 0.088) * 1.08;
      return [x, y + lift, front];
    };
    const edges = p.skin === 1 ? [0.115, 0.174] : [0.115, 0.181, 0.236, 0.292];
    for (let j = 1; j < edges.length; j++) {
      const back = edges[j - 1] - 0.005;
      const z = edges[j];
      const arch = (u) => [
        point(u, back, 0.002),
        point(u, z - 0.008, 0.012),
        point(u, z, 0.011),
        point(u, z, 0.002),
      ];
      let left = arch(-1);
      for (let i = 1; i <= 8; i++) {
        const right = arch(i / 4 - 1);
        const panel = j === 1 || (wing && j === 3) ? p.panel : p.steel;
        for (const [k, paint] of [panel, p.edge, black].entries()) {
          shoe.face(paint, [left[k], left[k + 1], right[k + 1], right[k]]);
        }
        left = right;
      }
      for (const d of both) {
        const [x, y, at] = point(d * 0.75, z - 0.021, 0.012);
        shoe.rock(p.edge, x, y, at, 0.017, 0.014, 0.017);
      }
    }
  }
  // A mail gusset crosses the actual knee pivot. The metal above it
  // follows the thigh; the rounded poleyn, overlap and calf plates
  // follow the shin. Their rear edges are relieved for a deep step.
  function poleyn(thigh, shin, p, d) {
    const n = 16, angle = i => tau*i/n;
    const row = (y,r,fore,back,fold) => Array.from({length:n},(_,i)=>{
      const a=angle(i), s=Math.sin(a), c=Math.cos(a);
      const peak = Math.max(0,c)**10;
      const swept = fold*Math.max(0,-c);
      return new T.Vector3(
        s*r + d*.0061*fold*12,
        y + swept - peak*.006,
        .5*(fore-back+(fore+back)*c)+peak*.0078,
      );
    });
    // Below the last thigh rivets small leather folds compress into
    // the hollow of the knee when the two bones turn towards each other.
    const gusset=[
      [-.139,.093,.105,.111,.003],[-.098,.104,.114,.123,.002],
      [-.063,.107,.118,.119,.009],[-.035,.113,.129,.105,-.011],
      [-.014,.117,.138,.118,-.003],[.003,.115,.137,.109,.011],
      [.034,.11,.124,.12,.008],[.077,.098,.113,.1,.004],
    ];
    surface(shin,Art.links(0x454554),gusset.map(q=>row(...q)),[.46,.74,.91,.62,.91,.54,.78,.51]);
    const hinge = [
      [-.437,.105,.119,.116,.004],[-.416,.112,.124,.122,.003],
      [-.389,.106,.115,.114,-.001],[-.337,.117,.132,.127,.008],
      [-.309,.126,.147,.134,.009],
    ];
    surface(thigh,p.steel,hinge.map(q=>row(...q)),[.655,1.108,.727,.92,.871]);
    // Short angled ribs leave the back of the greave rounded and carry
    // the front ridge into the central guard on each chosen skin.
    const calf=[
      [-.445,.094,.093,.111,.001],[-.354,.094,.101,.113,.002],
      [-.258,.115,.122,.139,.006],[-.193,.13,.134,.151,.011],
      [-.143,.127,.138,.129,-.004],[-.124,.119,.141,.114,-.011],
      [-.095,.117,.144,.11,-.029],[-.078,.106,.123,.106,-.057],
    ];
    const rows=calf.map(q=>row(...q));
    surface(shin,p.steel,rows,[.57,.72,.844,.981,.71,1.098,.956,.48]);
    const piping=(form,paint,points,w)=>{
      const path=points.map(v=>[v.x,v.y,v.z,w]);
      form.sweep(paint,[...path,path[0]],4);
    };
    piping(thigh,p.edge,row(...hinge[1]),.0054);
    piping(shin,p.edge,rows[5],.0054);
    piping(shin,black,rows[6],.0036);
    for (const side of both) {
      const seam = rows.slice(1,7).map((band,j)=>{
        const hit=band[side>0?4:12];
        return [hit.x,hit.y,hit.z,j===0?.002:.0049];
      });
      shin.sweep(p.panel,seam,4);
    }
    // The central rake is beaten out of a single convex knee cop.
    // The small wing toward the outside protects the lateral hinge.
    const cap=[
      [-.172,.048,.146,-.086],[-.151,.092,.158,-.061],[-.104,.118,.18,-.016],
      [-.063,.136,.204,.042],[-.034,.14,.214,.061],[.012,.129,.196,.052],
      [.039,.117,.164,.047],[.061,.082,.129,.031],[.065,.047,.119,-.023],
    ];
    const guards=cap.map(([y,r,fore,back])=>row(y,r,fore,back,0));
    surface(shin,p.steel,guards,[.512,.717,.938,1.081,1.134,.976,.926,.751,.431]);
    const ridge=guards.slice(1,-1).map((band,i)=>[0,band[0].y,band[0].z,i===0?.003:.009]);
    shin.sweep(p.edge,ridge,5);
    for (const side of both) {
      const rim=[];
      for(let i=1;i<8;i++) {
        const v=guards[i][i<3?2:i<7?3:1];
        rim.push([side*v.x,v.y,v.z,i===7?.003:.0052]);
      }
      shin.sweep(p.edge,rim,5);
      shin.rod(black,side*.132,-.038,.072,.076,.016,.076,0,0,pi/2);
      shin.rod(p.edge,side*.141,-.038,.072,.051,.012,.051,0,0,pi/2);
      shin.rock(p.steel,side*.149,-.038,.072,.017,.027,.028);
    }
    const peak = [d*.159,-.043,.026];
    const lobe = [[.124,.021,.086],[.144,.057,.005],[.142,.018,-.058],
      [.149,-.083,-.097],[.115,-.115,.032],[.108,-.086,.127]].map(([x,y,z])=>[d*x,y,z]);
    for(let i=0;i<lobe.length;i++) {
      const a=lobe[i],b=lobe[(i+1)%lobe.length];
      shin.face(p.steel,d>0?[a,b,peak]:[b,a,peak],undefined,[.721,.896,1.03]);
    }
    shin.sweep(p.edge,lobe.slice(0,5).map(v=>[...v,.0041]),4);
  }
  function stride(f, p, d, boot, toe = f) {
    if (boot) seal(f, p, 0, -0.341, 0.147, 0.062);
    else seal(f, p, 0, -0.039, p.skin === 2 ? 0.273 : 0.215, 0.068);
    if (!boot && p.honor) Art.insignia.greaves(f, p, d);
    const { edge, steel, skin, gem, panel } = p;
    if (boot) {
      f.turn(
        steel,
        0,
        -0.468,
        0.008,
        [
          [-0.068, 0.12],
          [0.043, 0.109],
          [0.121, 0.102],
          [0.188, 0.125],
          [0.222, 0.118],
          [0.221, 0.096],
          [0.142, 0.084],
        ],
        1.051,
        16,
      );
      f.turn(
        panel,
        0,
        -0.326,
        0.009,
        [
          [0, 0.112],
          [0.01, 0.118],
          [0.058, 0.131],
          [0.072, 0.128],
        ],
        1.051,
        16,
      );
      f.rod(ink, 0, -0.281, 0.009, 0.184, 0.007, 0.195);
      for (const j of [-1, 1]) {
        f.hoop(edge, 0, -0.296 + j * 0.032, 0.012, 0.124 + j * 0.006, 0.008, pi / 2, 0, 0, 16);
        toe.sweep(
          edge,
          [
            [j * 0.016, -0.491, 0.236, 0.007],
            [j * 0.113, -0.459, 0.085, 0.008],
            [j * 0.103, -0.415, -0.032, 0.008],
            [j * 0.078, -0.383, -0.044, 0.006],
          ],
          5,
        );
      }
      for (let i = 0; i < 3; i++) {
        f.hoop(leather, 0, -0.396 - i * 0.033, 0.018, 0.109, 0.011, pi / 2 + 0.11, 0, 0, 14);
        f.rock(edge, 0.09 * d, -0.389 - i * 0.033, 0.082, 0.024, 0.022, 0.024);
      }
      brooch(f, edge, gem, 0, -0.287, 0.151, 0.035);
      f = toe;
      instep(f, p);
      if (skin === 0) {
        leaf(f, steel, edge, [0, -0.469, 0.19], [0, -0.583, 0.396], 0.088);
      } else if (skin === 1) {
        for (let i = 0; i < 3; i++) {
          f.turn(
            steel,
            0,
            -0.557 + i * 0.023,
            0.192 + i * 0.039,
            [
              [0, 0.143 - i * 0.016],
              [0.039, 0.12 - i * 0.014],
              [0.061, 0],
            ],
            1.337,
            10,
            0.584,
          );
          f.rock(edge, 0.081 * d, -0.482 - i * 0.031, 0.203 + i * 0.042, 0.037, 0.033, 0.032);
        }
        f.rod(edge, 0, -0.589, 0.082, 0.294, 0.028, 0.487);
      } else {
        for (let j = 0; j < 4; j++)
          leaf(
            f,
            j % 2 ? steel : bright,
            edge,
            [d * 0.075, -0.538, 0.051],
            [d * (0.163 + 0.038 * j), -0.196 - j * 0.06, -0.231],
            0.041,
            j === 1 ? lit(gem) : null,
          );
        f.rock(lit(gem), d * 0.119, -0.471, 0.058, 0.048, 0.061, 0.047);
      }
    } else if (skin === 1) {
      for (let j = -1; j < 2; j++) {
        leaf(
          f,
          panel,
          edge,
          [j * 0.087, -0.18, 0.155],
          [j * 0.114, 0.139 - 0.06 * Math.abs(j), 0.171],
          0.066,
          lit(gem),
        );
        f.tip(bright, j * 0.071, -0.217, 0.173, 0.078, 0.233 - Math.abs(j) * 0.067, 0.051, 0, 0, pi);
      }
    } else if (skin === 2) {
      for (let i = 0; i < 4; i++) {
        leaf(
          f,
          panel,
          bright,
          [0, -0.146 - i * 0.069, 0.131],
          [d * (0.19 + i * 0.037), 0.115 - i * 0.097, 0.093],
          0.04,
          edge,
        );
      }
      brooch(f, edge, gem, 0, -0.036, 0.241, 0.069);
    } else
      leaf(
        f,
        p.tailored ? panel : steel,
        edge,
        [0, -0.396, 0.1],
        [0, 0.016, 0.218],
        0.053,
        p.tailored ? lit(gem) : edge,
        0.704,
      );
  }
  function dress(parts, torso, arms, legs, studio = false) {
    const compress = chest(torso, parts[1]);
    belt(torso, parts[7]);
    const bridge = new T.Group();
    bridge.userData.chainRig = true;
    torso.userData.necklace = bridge;
    bridge.name = 'Necklace';
    bridge.position.y = .536;
    bridge.scale.setScalar(.807);
    torso.add(bridge);
    const pendantObject = pendant(bridge, parts[10], false, studio);
    const swing = chainMotion(bridge, pendantObject, parts[10], studio);
    for (let j = 0; j < 2; j++) {
      const d = j ? 1 : -1;
      const a = arms[j];
      const shoulder = new Form(),
        forearm = new Form(),
        greaves = new Form(),
        boot = new Form();
      shoulders(shoulder, parts[5], d);
      hands(forearm, parts[6]);
      if (!j) {
        const seal = new Form();
        ring(seal, parts[2]);
        mount(a.fist, seal, 0, 0.428, 0);
      }
      stride(greaves, parts[11], d, false);
      const sabaton = new Form();
      stride(boot, parts[3], d, true, sabaton);
      mount(legs[j].shoe, sabaton);
      mount(a.upper, shoulder);
      mount(a.lower, forearm);
      mount(legs[j].shin, greaves);
      mount(legs[j].shin, boot);
    }
    return (unit, t) => {
      compress?.(unit.padding);
      swing(unit, t);
    };
  }
  return {
    parts,
    strike,
    peen,
    collet,
    wings,
    cuirass,
    scarf,
    visor,
    sallet,
    plume,
    helmet,
    axe,
    hammer,
    shield,
    compass,
    board,
    edging,
    dress,
    socketMarks,
    ballast,
    bindSeal,
    pinMark,
    ring,
    belt,
    pendant,
    chest,
    pauldron,
    shoulders,
    hands,
    bracer,
    poleyn,
    stride,
    outsole,
  };
})();
