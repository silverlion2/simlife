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
    [0x8e1f2d, 0xb58e54],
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
      const cloth = drape ? palette[drape][4] : mantle?.[0] ?? (field ? 0x8e1f2d : root.cloth);
      const trim = root.crest || tier === 3 ? 0xffce82 : field ? 0xb58e54 : 0xe0af5c;
      const border = rim ? palette[rim][2] : mantle?.[1] ?? trim;
      const gem =
        socket !== undefined
          ? Number.parseInt(A.stones[socket][4].slice(1), 16)
          : jewel
            ? palette[jewel][3]
            : root.crest
              ? root.gem
              : [0x9cecff, 0x6bdbff, 0xc395ff, 0xffbe54][tier];
      const source = dye
        ? Art.chased(shade)
        : root.crest
          ? root.steel
          : tier
            ? Art.chased([0, 0x42698e, 0x443962, 0x31374f][tier])
            : Art.chased(field ? 0x637487 : 0x677d91);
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
        field,
        pearl,
        inlay: field ? Art.lacquer(0x5699ac) : lit(gem),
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
      const { x: reach, y: height } = Art.armaments.faces[1];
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
    const { x: reach, y } = Art.armaments.faces[2];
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
      for (const s of both) {
        f.rock(panel, s * 0.208, 0.054, -0.062, 0.147, 0.254, 0.251);
        for (let j = 0; j < 5; j++) {
          const x = 0.376 + j * 0.046,
            y = 0.538 - 0.079 * j;
          leaf(
            f,
            j % 2 ? edge : bright,
            panel,
            [s * 0.19, 0.021, 0.056 - j * 0.033],
            [s * x, y, -0.273 - j * 0.036],
            0.073,
            j % 2 ? edge : lit(gem),
            0.438,
          );
          leaf(
            f,
            steel,
            edge,
            [s * 0.218, -0.033, 0.076 - j * 0.028],
            [s * (x - 0.059), y * 0.61, -0.191 - j * 0.041],
            0.046,
          );
        }
        f.hoop(edge, s * 0.257, 0.027, -0.041, 0.081, 0.016, 0, pi / 2, 0, 12);
        f.rock(lit(gem), s * 0.271, 0.03, -0.036, 0.057, 0.105, 0.094);
      }
      leaf(f, edge, bright, [0, 0.063, 0.257], [0, 0.361, 0.061], 0.067, lit(gem));
    } else if (skin === 2) {
      for (const d of both) {
        f.sweep(
          steel,
          [
            [d * 0.166, 0.074, 0.012, 0.071],
            [d * 0.31, 0.169, -0.055, 0.094],
            [d * 0.411, 0.281, -0.026, 0.077],
            [d * 0.416, 0.383, 0.069, 0.047],
            [d * 0.335, 0.451, 0.161, 0.008],
          ],
          9,
        );
        for (let j = 0; j < 4; j++) {
          const x = d * (0.202 + 0.04 * j),
            y = 0.103 + 0.037 * j;
          f.turn(
            j % 2 ? panel : edge,
            x,
            y,
            -0.041,
            [
              [0, 0.107 - j * 0.006],
              [0.026, 0.108 - j * 0.006],
            ],
            1.014,
            10,
            0,
            0,
            -d * 0.841,
          );
        }
        f.sweep(
          lit(gem),
          [
            [d * 0.262, 0.153, 0.021, 0.009],
            [d * 0.391, 0.281, 0.053, 0.013],
            [d * 0.405, 0.378, 0.109, 0.006],
            [d * 0.337, 0.445, 0.164, 0.002],
          ],
          5,
        );
        if (open) continue;
        leaf(f, edge, panel, [d * 0.212, 0.019, 0.083], [d * 0.084, -0.247, 0.201], 0.077, steel, 0.451);
        f.sweep(
          edge,
          [
            [d * 0.201, 0.035, 0.148, 0.021],
            [d * 0.092, 0.007, 0.244, 0.027],
            [0, 0.016, 0.277, 0.018],
          ],
          6,
        );
        for (let j = 0; j < 3; j++)
          f.box(
            ink,
            d * (0.063 + 0.026 * j),
            -0.121,
            0.273 - j * 0.017,
            0.012,
            0.078,
            0.022,
            0,
            d * 0.487,
            0.077 * d,
          );
      }
      f.turn(
        steel,
        0,
        0.171,
        0,
        [
          [0, 0.166],
          [0.067, 0.154],
          [0.111, 0],
        ],
        1.143,
        13,
      );
      crest(f, steel, edge, gem, 0, open ? 0.144 : 0.113, 0.223, open ? 0.072 : 0.111, 6);
    }
    if (p.runes.length && !open) socketMarks(f, p, -0.081, 0.119, 0.227, false);
  }
  // A crimped ferrule gathers separate quills. The plume falls with a
  // gradual change in direction instead of hinging at the top of the cap.
  function plume(f, p) {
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
    const profile = [
      [-0.214, 0.054, 0.093, 0.053, 0.42],
      [-0.167, 0.141, 0.208, 0.154, 0.686],
      [-0.157, 0.151, 0.223, 0.173, 0.834],
      [-0.13, 0.162, 0.238, 0.189, 0.901],
      [-0.11, 0.169, 0.247, 0.2, 0.995],
      [-0.066, 0.185, 0.269, 0.221, 1.106],
      [-0.043, 0.184, 0.264, 0.228, 1.207],
      [-0.035, 0.185, 0.235, 0.229, 0.73],
      [0.012, 0.198, 0.231, 0.237, 0.795],
      [0.044, 0.194, 0.228, 0.229, 0.76],
      [0.083, 0.19, 0.224, 0.224, 1.037],
      [0.14, 0.163, 0.192, 0.192, 0.972],
      [0.19, 0.114, 0.135, 0.135, 0.886],
      [0.213, 0.061, 0.069, 0.069, 0.795],
      [0.224, 0.014, 0.014, 0.014, 0.618],
    ];
    const shell = profile.map(([y, r, fore, back]) =>
      Array.from({ length: n }, (_, i) => {
        const a = i * tau / n;
        const z = (fore - back + (fore + back) * Math.cos(a)) * 0.5;
        return new T.Vector3(r * Math.sin(a), y, z);
      }),
    );
    surface(f, p.steel, shell, profile.map(r => r[4]));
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
        for (const y of [-0.13, -0.11, y1]) {
          const next = band(y);
          for (let i = 0; i < 3; i++) {
            const cut = [row[i], row[i+1], next[i+1], next[i]];
            f.face([p.edge, 0x0b0d17, black][i], s > 0 ? cut : cut.reverse());
          }
          row = next;
        }
      }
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
      side * (0.014 + 0.119 * u),
      -0.007 + u * 0.019 - (0.037 + u * 0.011) * v,
      0.269 - u * (0.046 + 0.015 * u) - Math.sin(u * pi) * (1 - v) * 0.004 + lift,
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
    // Both weights of the cheek guard are riveted into the hinge.
    const bolt = [side * 0.202, -0.012, 0.018];
    const ridge = [side * 0.19, -0.026, 0.133];
    const tip = [side * 0.112, -0.13, 0.209];
    const vane = [side * 0.203, 0.09, 0.097];
    const peak = [side * 0.225, 0.17, 0.007];
    const heel = [side * 0.143, -0.13, 0.078];
    const bridge = [side * 0.131, -0.076, 0.17];
    for (const [a, b, c] of [[bolt, ridge, vane], [bolt, vane, peak], [bolt, heel, ridge], [ridge, heel, tip], [tip, bridge, ridge]])
      f.face(p.steel, side === 1 ? [a, c, b] : [a, b, c], undefined, [0.637, 0.939, 0.817]);
    f.beam(p.edge, bolt, peak, 0.008, 0.008);
    f.beam(p.edge, [side * 0.116, -0.126, 0.204], [side * 0.136, -0.112, 0.114], 0.012);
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
  function chest(root, p) {
    const { edge, steel, skin, cloth, panel, gem } = p;
    const f = new Form();
    if (skin === 1) {
      for (let j = 0; j < 3; j++) {
        const y = 1.184 + 0.063 * j;
        f.turn(
          j % 2 ? panel : steel,
          0,
          y,
          0,
          [
            [0, 0.313],
            [0.036, 0.296],
            [0.062, 0.302],
          ],
          0.861,
          19,
        );
        f.turn(
          edge,
          0,
          y,
          0,
          [
            [0, 0.317],
            [0.018, 0.308],
          ],
          0.868,
          19,
        );
      }
      // Chased pectoral with a raised lion mask in two metals.
      for (const d of both) {
        for (let i = 0; i < 4; i++)
          leaf(
            f,
            edge,
            steel,
            [d * 0.056, 1.636 - i * 0.058, 0.323],
            [d * (0.352 - 0.044 * i), 1.729 - i * 0.154, 0.216],
            0.078,
            i % 2 ? edge : null,
          );
        f.rock(edge, d * 0.087, 1.567, 0.352, 0.131, 0.168, 0.097);
        f.rock(lit(gem), d * 0.062, 1.556, 0.402, 0.063, 0.027, 0.021, 0, 0, d * 0.447);
        f.tip(bright, d * 0.044, 1.391, 0.383, 0.036, 0.099, 0.031, 0, 0, pi);
        leaf(f, edge, panel, [d * 0.078, 1.613, 0.352], [d * 0.144, 1.741, 0.328], 0.039);
      }
      f.rock(edge, 0, 1.494, 0.371, 0.157, 0.211, 0.133);
      f.rock(black, 0, 1.487, 0.421, 0.089, 0.064, 0.043);
      f.rock(steel, 0, 1.413, 0.354, 0.14, 0.119, 0.111);
    } else if (skin === 2) {
      f.turn(
        Art.links(0x706461),
        0,
        1.11,
        0,
        [
          [0, 0.312],
          [0.193, 0.278],
          [0.472, 0.341],
        ],
        0.842,
        20,
      );
      for (const d of both) {
        const band = [
          [d * 0.316, 1.752, 0.168, 0.043],
          [d * 0.212, 1.641, 0.251, 0.049],
          [0, 1.413, 0.306, 0.045],
          [-d * 0.213, 1.203, 0.201, 0.044],
          [-d * 0.294, 1.149, 0.088, 0.039],
        ];
        f.sweep(leather, band, 7);
        for (const side of both)
          f.sweep(
            edge,
            band.map(([x, y, z]) => [x + 0.024 * side, y, z + 0.039, 0.007]),
            5,
          );
        for (let j = 0; j < 5; j++)
          f.rock(edge, d * (0.186 - 0.03 * j), 1.288 + 0.028 * j, 0.253 + 0.022 * j, 0.022, 0.022, 0.013);
        for (let j = 0; j < 4; j++)
          leaf(
            f,
            panel,
            steel,
            [d * 0.202, 1.117 - j * 0.084, 0.221],
            [d * (0.427 - 0.017 * j), 0.909 - j * 0.103, 0.236],
            0.083,
            edge,
          );
      }
      brooch(f, edge, gem, 0, 1.419, 0.348, 0.091);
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
  function shoulders(f, p, d) {
    seal(f, p, d * 0.171, 0.019, p.honor ? 0.308 : 0.267, 0.077, 0.173);
    if (p.honor) return Art.insignia.shoulder(f, p, d);
    const { edge, steel, skin, cloth, panel, gem } = p;
    if (skin === 0) return;
    if (skin === 1) {
      const x = d * 0.113;
      f.rock(steel, x, 0.027, 0, 0.48, 0.446, 0.557);
      for (const side of both) {
        const dx = x + side * 0.123;
        f.sweep(
          panel,
          [
            [dx, 0.039, 0.161, 0.062],
            [dx, 0.166, 0.084, 0.069],
            [x + side * 0.178, 0.341, -0.109, 0.002],
          ],
          6,
        );
        leaf(f, edge, steel, [dx, 0.049, 0.19], [x + side * 0.191, 0.31, -0.081], 0.041);
        f.sweep(
          edge,
          [
            [x, 0.08, 0.28, 0.027],
            [dx, 0.133, 0.229, 0.043],
            [x + side * 0.213, 0.167, 0.099, 0.003],
          ],
          6,
        );
        f.rock(lit(gem), x + side * 0.077, 0.046, 0.27, 0.067, 0.041, 0.047, 0, 0, side * 0.31);
        for (let j = 0; j < 3; j++) {
          const base = [dx, 0.077 - j * 0.074, 0.119 - j * 0.041];
          leaf(
            f,
            j === 1 ? panel : steel,
            edge,
            base,
            [dx + side * (0.164 - 0.021 * j), -0.24 - j * 0.052, -0.133],
            0.081,
            edge,
          );
        }
        f.tip(bright, x + side * 0.067, -0.093, 0.32, 0.047, 0.148, 0.046, 0, 0, pi + side * 0.12);
      }
      f.rock(edge, x, -0.011, 0.261, 0.172, 0.153, 0.23);
      f.rock(black, x, 0.007, 0.361, 0.111, 0.063, 0.055);
      f.rock(panel, x, -0.089, 0.286, 0.14, 0.116, 0.12);
    } else {
      for (let j = 0; j < 6; j++) {
        const y = 0.432 - j * 0.091,
          dx = 0.404 + j * 0.035;
        leaf(
          f,
          j % 2 ? steel : bright,
          panel,
          [d * 0.031, 0.086 - j * 0.037, 0.097],
          [d * dx, y, -0.241 - j * 0.044],
          0.076,
          j % 2 ? edge : lit(gem),
          0.46,
        );
        leaf(
          f,
          edge,
          panel,
          [0, 0.061 - j * 0.037, 0.174],
          [d * (dx - 0.127), y * 0.732, 0.091 - j * 0.053],
          0.051,
          null,
          0.646,
        );
      }
      crest(f, panel, edge, gem, d * 0.111, -0.029, 0.236, 0.141, 6);
    }
  }
  function hands(f, p) {
    seal(f, p, 0, -0.188, p.skin === 1 ? 0.207 : 0.162, 0.061);
    const { edge, steel, skin, gem, panel } = p;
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
      f.rock(lit(gem), 0, -0.247, 0.182, 0.046, 0.109, 0.032);
    } else if (skin === 2) {
      for (let j = 0; j < 5; j++) {
        const y = -0.333 + j * 0.057;
        f.hoop(j % 2 ? edge : steel, 0, y, 0, 0.133 + j * 0.005, 0.021, pi / 2, 0, 0.193, 10);
        f.rock(j % 2 ? panel : lit(gem), 0, y, 0.144 + j * 0.003, 0.074, 0.052, 0.048);
      }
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

  function belt(root, p) {
    const { skin, edge, gem, steel, cloth, panel } = p,
      f = new Form();
    f.turn(
      panel,
      0,
      1.034,
      0,
      [
        [0, 0.321],
        [0.078, 0.322],
        [0.133, 0.319],
      ],
      0.82,
      20,
    );
    for (const y of [1.036, 1.169])
      f.turn(
        edge,
        0,
        y,
        0,
        [
          [0, 0.321],
          [0.012, 0.322],
        ],
        0.82,
        20,
      );
    for (let i = 0; i < 28; i++) {
      if (i === 0) continue;
      const a = (i * tau) / 28,
        dx = Math.sin(a),
        dz = Math.cos(a);
      for (const y of [1.061, 1.15]) f.rock(edge, dx * 0.321, y, dz * 0.267, 0.012, 0.012, 0.014);
      if (i % 4 === 2) {
        f.box(steel, dx * 0.324, 1.106, dz * 0.267, 0.039, 0.154, 0.025, 0, a);
        f.rock(edge, dx * 0.335, 1.105, dz * 0.281, 0.033, 0.045, 0.021, 0, a);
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
        for (let k = 0; k < 2; k++) {
          const x = d * (0.221 + 0.099 * k),
            z = 0.309 - 0.089 * k;
          const liquid = lit([gem, 0xff573d][k]);
          f.rock(liquid, x, 0.982, z, 0.1, 0.17, 0.096);
          f.rod(edge, x, 1.078, z, 0.064, 0.067, 0.059);
          f.rod(leather, x, 1.112, z, 0.044, 0.024, 0.039);
          for (const y of [0.936, 1.01]) f.hoop(steel, x, y, z, 0.048, 0.009, pi / 2, 0, 0, 9);
        }
        f.beam(edge, [d * 0.312, 1.094, 0.09], [d * 0.346, 1.098, 0.25], 0.024);
      }
      crest(f, panel, edge, gem, 0, 1.108, 0.287, 0.096, 4);
    } else {
      for (const d of both) {
        f.box(leather, d * 0.299, 0.969, 0.164, 0.193, 0.236, 0.142, 0, d * 0.551, 0.05 * d);
        f.box(panel, d * 0.314, 1.041, 0.224, 0.208, 0.123, 0.087, 0, d * 0.551, 0.05 * d);
        f.box(edge, d * 0.362, 1.01, 0.257, 0.063, 0.039, 0.018, 0, d * 0.551);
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
        : [[d * 0.292, 1.753, 0.201], [d * 0.224, 1.711, 0.251]];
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
    const pendantObject = pendant(torso, parts[10], false, studio);
    const swing = chainMotion(torso, pendantObject, parts[10], studio);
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
    stride,
    outsole,
  };
})();
