"use strict";
// Vault candles and the veiled keeper of their cold flame.
Art.lamplighter = (() => {
  const { T, Form, tau, pi, alloy, chased, lit, hide } = Art;
  const { mount, brooch, leaf } = Art.craft;
  const { sin, cos, abs } = Math;
  const D = Art.deepfolk;
  const { sides, cap, smooth, chain, cable, bronze, gold, pale, cyan, iron, belt, black } = D;
  const wool = 0x35243e,
    shroud = 0x513455,
    velvet = 0x753342,
    cream = 0xe1c8a7,
    pearl = alloy(0xf4dabb);
  const veil = 0x211c30,
    inlay = chased(0x5e3432),
    ivory = Art.horn(0xcab3a2),
    wine = hide(0x681d2a);
  function candle(f, x, y, z, s = 1, k = 0xffb65b) {
    const h = 0.134 * s;
    f.rod(cream, x, y + 0.5 * h, z, 0.062 * s, h, 0.065 * s);
    f.rod(gold, x, y, z, 0.084 * s, 0.033 * s, 0.081 * s);
    f.rod(black, x, y + h, z, 0.019 * s, 0.026 * s, 0.019 * s);
    cable(
      f,
      lit(k),
      [
        [x, y + h, z, 0.01 * s],
        [x, y + h + 0.034 * s, z, 0.029 * s],
        [x + 0.011 * s, y + h + 0.073 * s, z, 0.015 * s],
        [x - 0.014 * s, y + h + 0.116 * s, z, 0.001],
      ],
      0.017,
      6,
    );
    f.orb(lit(0xfff3ae), x, y + h + 0.031 * s, z + 0.01 * s, 0.036 * s, 0.071 * s, 0.036 * s);
  }
  // A hollow votive mask. Cross sections run from the bridge down to a
  // pinched chin. The upper lid overhangs the eye, so a raking light
  // leaves a real shadow even without a shadow map.
  function porcelain(f) {
    const crack = Art.horn(0x4b3231),
      dusk = Art.horn(0x987668);
    // prettier-ignore
    const rows = [
      [[0,.252,.162],[.021,.251,.16],[.054,.243,.152],[.093,.217,.123],[.122,.189,.094]],
      [[0,.188,.222],[.028,.187,.218],[.074,.178,.204],[.117,.163,.163],[.142,.147,.116]],
      [[0,.118,.249],[.032,.122,.252],[.081,.123,.239],[.13,.132,.197],[.154,.126,.13]],
      [[0,.079,.259],[.029,.077,.26],[.078,.095,.253],[.128,.104,.22],[.153,.087,.143]],
      [[0,.054,.257],[.027,.045,.243],[.073,.069,.227],[.127,.078,.202],[.156,.055,.145]],
      [[0,.027,.267],[.024,.03,.241],[.07,.025,.231],[.126,.063,.21],[.151,.018,.146]],
      [[0,-.002,.284],[.022,.011,.251],[.069,.006,.245],[.121,.03,.228],[.145,-.009,.148]],
      [[0,-.024,.294],[.025,-.019,.251],[.066,-.019,.246],[.114,.007,.227],[.136,-.047,.145]],
      [[0,-.041,.248],[.025,-.031,.241],[.057,-.036,.231],[.105,-.027,.205],[.125,-.081,.143]],
      [[0,-.059,.245],[.017,-.057,.243],[.045,-.064,.233],[.09,-.066,.194],[.107,-.108,.131]],
      [[0,-.071,.251],[.016,-.073,.248],[.043,-.072,.232],[.081,-.088,.189],[.089,-.13,.128]],
      [[0,-.077,.242],[.015,-.077,.241],[.039,-.075,.23],[.074,-.097,.184],[.078,-.142,.129]],
      [[0,-.088,.246],[.015,-.087,.244],[.037,-.085,.228],[.061,-.121,.184],[.063,-.154,.125]],
      [[0,-.112,.229],[.013,-.111,.227],[.031,-.111,.213],[.047,-.136,.176],[.049,-.163,.116]],
      [[0,-.146,.216],[.012,-.145,.212],[.025,-.144,.204],[.034,-.157,.164],[.036,-.173,.112]],
      [[0,-.18,.17],[.01,-.178,.169],[.019,-.176,.162],[.023,-.179,.144],[.026,-.177,.108]],
    ];
    for (const d of sides) {
      const v = rows.map((row) => row.map(([x, y, z]) => [d * x, y, z]));
      // Blend the skin across each panel, leaving a crease under the
      // brow, nose and lip. Mirrored neighbours close the centre seam.
      const tangent = new T.Vector3();
      const perpendicular = v.map((row, j) =>
        row.map((q, i) => {
          const a = i ? row[i - 1] : [-row[1][0], row[1][1], row[1][2]];
          const b = row[i + 1] || q,
            hi = v[j - 1]?.[i] || q,
            lo = v[j + 1]?.[i] || q;
          tangent.set(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
          return new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
            .cross(tangent)
            .normalize()
            .multiplyScalar(d);
        }),
      );
      const facet = new T.Vector3();
      for (let j = 1; j < v.length; j++) {
        for (let i = 0; i < 4; i++) {
          const socket = j === 5 && (i === 1 || i === 2);
          const shadow = j === 4 || (j === 8 && i === 0) || j === 15;
          const seam = j === 11 && i < 2;
          const paint = socket ? veil : seam ? crack : shadow || i === 3 ? dusk : ivory;
          const points = [v[j - 1][i], v[j][i], v[j][i + 1], v[j - 1][i + 1]];
          const a = i === 3 ? 0.71 : 0.94,
            b = i === 3 ? 0.37 : i === 2 ? 0.77 : 0.942;
          const value = [a, a * (shadow ? 0.63 : 0.98), b * (shadow ? 0.57 : 0.97), b];
          if (d < 0) {
            points.reverse();
            value.reverse();
          }
          f.face(paint, points, undefined, value);
          if (!seam && !socket) {
            const normals = f.parts.get(paint.material).n;
            const smooth = [
              perpendicular[j - 1][i],
              perpendicular[j][i],
              perpendicular[j][i + 1],
              perpendicular[j - 1][i + 1],
            ];
            if (d < 0) smooth.reverse();
            for (let k = 0; k < 4; k++) {
              const offset = normals.length - 12 + 3 * k;
              facet
                .fromArray(normals, offset)
                .lerp(smooth[k], shadow ? 0.28 : 0.91)
                .normalize()
                .toArray(normals, offset);
            }
          }
        }
      }
      // Inlaid brass around the aperture, cut away at the temple.
      f.sweep(
        bronze,
        [
          [d * 0.026, 0.046, 0.248, 0.003],
          [d * 0.066, 0.071, 0.234, 0.007],
          [d * 0.127, 0.082, 0.208, 0.005],
          [d * 0.153, 0.095, 0.149, 0.001],
        ],
        5,
      );
      f.sweep(
        d > 0 ? gold : crack,
        [
          [d * 0.061, 0.027, 0.235, 0.005],
          [d * 0.062, 0.005, 0.25, 0.006],
          [d * 0.066, -0.02, 0.25, 0.005],
          [d * 0.066, -0.047, 0.222, 0.004],
          [d * 0.057, -0.083, 0.216, 0.004],
          [d * 0.026, -0.142, 0.207, 0.001],
        ],
        5,
      );
      f.sweep(
        bronze,
        [
          [d * 0.141, 0.019, 0.166, 0.005],
          [d * 0.126, -0.052, 0.153, 0.006],
          [d * 0.078, -0.12, 0.161, 0.006],
          [d * 0.018, -0.174, 0.16, 0.002],
        ],
        5,
      );
      f.rock(iron, d * 0.136, 0.018, 0.187, 0.022, 0.023, 0.025);
    }
    // Only the broken left cheek is wired back together.
    for (const [x, y, z] of [
      [-0.063, 0.001, 0.251],
      [-0.066, -0.022, 0.248],
      [-0.066, -0.047, 0.222],
    ]) {
      f.beam(gold, [x - 0.01, y + 0.001, z - 0.009], [x + 0.009, y - 0.002, z + 0.003], 0.004, 0.006);
    }
  }
  function votives(head, gem) {
    const wicks = sides.map((d) => {
      const f = new Form();
      f.rock(lit(gem), 0, 0, 0, 0.061, 0.018, 0.018);
      f.rock(lit(0xfff4d4), -0.004, 0.003, 0.008, 0.013, 0.012, 0.009);
      const node = mount(head, f, d * 0.069, 0.047, 0.235);
      node.rotation.set(0, 0.238 * d, 0.29 * d);
      return node;
    });
    return (u, power) => {
      const eye = u.fall || u.hp <= 0 ? 0 : cap(0.56 + power * 0.44 - (u.stun || 0) * 2.63);
      for (const node of wicks) node.position.z = 0.215 + 0.026 * eye;
    };
  }
  function cowl(gem) {
    const f = new Form();
    f.orb(veil, 0, 0.017, 0, 0.394, 0.516, 0.386);
    f.turn(
      wool,
      0,
      0,
      -0.055,
      [
        [-0.316, 0.389],
        [-0.238, 0.277],
        [-0.013, 0.235],
        [0.148, 0.229],
        [0.292, 0.146],
        [0.369, 0.031],
        [0.379, 0],
      ],
      0.836,
      16,
    );
    porcelain(f);
    for (const d of sides) {
      // Sewn gusset follows the face opening in side view too.
      const a = [
        [d * 0.009, 0.316, 0.127],
        [d * 0.132, 0.239, 0.184],
        [d * 0.205, 0.127, 0.156],
        [d * 0.212, -0.078, 0.113],
        [d * 0.244, -0.191, 0.162],
        [d * 0.291, -0.287, 0.248],
      ];
      const b = [
        [d * 0.04, 0.332, 0.073],
        [d * 0.186, 0.229, 0.124],
        [d * 0.234, 0.136, 0.024],
        [d * 0.238, -0.069, 0.024],
        [d * 0.282, -0.16, 0.026],
        [d * 0.337, -0.302, 0.039],
      ];
      for (let j = 1; j < a.length; j++) f.face(j % 2 ? wool : shroud, [a[j - 1], a[j], b[j], b[j - 1]]);
      cable(f, gold, a, 0.014, 8);
      cable(f, cream, b, 0.009, 7);
      f.beam(bronze, [d * 0.134, 0.018, 0.18], [d * 0.202, -0.012, 0.164], 0.013, 0.018);
      f.hoop(gold, d * 0.199, -0.074, 0.164, 0.069, 0.009, 0, 0, 0, 16);
      f.rock(lit(gem), d * 0.199, -0.158, 0.164, 0.046, 0.091, 0.042);
      f.sweep(
        velvet,
        [
          [d * 0.136, 0.222, -0.108, 0.092],
          [d * 0.221, 0.058, -0.18, 0.114],
          [d * 0.202, -0.143, -0.264, 0.141],
          [d * 0.234, -0.467, -0.367, 0.165],
          [d * 0.323, -0.827, -0.436, 0.083],
          [d * 0.287, -1.114, -0.557, 0.011],
        ],
        7,
      );
    }
    // Crown plate sits just over the forehead.
    for (const d of sides) {
      f.sweep(
        bronze,
        [
          [0, 0.19, 0.229, 0.007],
          [d * 0.044, 0.218, 0.19, 0.008],
          [d * 0.094, 0.208, 0.131, 0.007],
          [d * 0.117, 0.181, 0.105, 0.002],
        ],
        5,
      );
      leaf(f, gold, bronze, [0, 0.157, 0.235], [d * 0.047, 0.087, 0.257], 0.009);
    }
    brooch(f, pale, gem, 0, 0.191, 0.219, 0.048);
    // An openwork reliquary arches around the silhouette.
    for (const [r, c] of [
      [0.371, bronze],
      [0.407, gold],
      [0.456, bronze],
    ])
      f.hoop(c, 0, 0.087, -0.218, r, 0.014, 0, 0, 0, 36);
    for (let j = -7; j <= 7; j++) {
      const a = j * 0.216;
      const q = (r) => [sin(a) * r, 0.087 + cos(a) * r, -0.215];
      const long = j % 2 === 0;
      leaf(
        f,
        long ? gold : bronze,
        pearl,
        q(0.379),
        q((long ? 0.686 : 0.524) - abs(j) * 0.012),
        long ? 0.059 : 0.04,
        null,
        0.372,
      );
      f.rock(lit(gem), ...q(0.441), 0.052, 0.058, 0.048);
    }
    for (let j = -2; j <= 2; j++)
      candle(f, 0.128 * j, 0.513 - 0.014 * j * j, -0.211, j % 2 ? 0.731 : 1.1, gem);
    f.glow(0, 0.667, -0.236, gem, 0.982, 0.374);
    return f;
  }
  function habit(gem) {
    const f = new Form();
    f.turn(
      velvet,
      0,
      0,
      0,
      [
        [0.881, 0.266],
        [1.064, 0.258],
        [1.176, 0.191],
        [1.28, 0.193],
        [1.512, 0.292],
        [1.626, 0.307],
        [1.687, 0.201],
        [1.755, 0.113],
      ],
      0.827,
      20,
    );
    f.rod(veil, 0, 1.729, 0, 0.216, 0.264, 0.209);
    for (const d of sides) {
      const q = [
        [d * 0.122, 0.989, 0.209],
        [d * 0.093, 1.239, 0.157],
        [d * 0.12, 1.394, 0.189],
        [d * 0.167, 1.595, 0.226],
        [d * 0.208, 1.715, 0.141],
      ];
      const w = [
        [d * 0.234, 0.967, 0.139],
        [d * 0.153, 1.237, 0.118],
        [d * 0.228, 1.426, 0.137],
        [d * 0.259, 1.592, 0.137],
        [d * 0.338, 1.711, 0.072],
      ];
      for (let j = 1; j < q.length; j++) f.face(j > 2 ? wool : shroud, [q[j - 1], q[j], w[j], w[j - 1]]);
      cable(f, pearl, q, 0.015);
      cable(f, gold, w, 0.011);
      f.orb(veil, d * 0.264, 1.66, 0.003, 0.361, 0.259, 0.432);
      // Stacked feathered stole.
      for (let j = 0; j < 6; j++) {
        const x = d * (0.187 + 0.047 * j);
        leaf(
          f,
          cream,
          j % 2 ? pale : bronze,
          [x, 1.763, 0.054],
          [x + d * 0.116, 1.441 + 0.039 * j, 0.189],
          0.053,
          null,
          0.521,
        );
      }
      chain(f, [d * 0.279, 1.683, 0.173], [0, 1.516, 0.272], 0.007, gold, 0.052, 0.052);
      chain(f, [d * 0.211, 1.154, 0.085], [0, 1.159, 0.201], 0.006, bronze, 0.046, 0.097);
      for (let j = 1; j <= 3; j++) {
        const a = 0.5 * j;
        f.rock(gold, 0.222 * d * sin(a), 1.211, 0.185 * cos(a), 0.026, 0.035, 0.026);
      }
    }
    for (let j = 0; j < 3; j++)
      f.turn(
        belt,
        0,
        1.127 + j * 0.046,
        0,
        [
          [-0.031, 0.236 - j * 0.011],
          [0.028, 0.232 - j * 0.011],
        ],
        0.861,
        18,
      );
    brooch(f, gold, gem, 0, 1.184, 0.23, 0.078);
    for (let j = 0; j < 4; j++)
      f.hoop(j % 2 ? pearl : gold, 0, 1.713 + j * 0.024, 0, 0.195 - j * 0.025, 0.014, pi / 2, 0, 0, 18);
    return f;
  }
  function boot(d) {
    const f = new Form(),
      b = new Form(),
      foot = new Form();
    f.turn(
      wool,
      0,
      0,
      0,
      [
        [-0.451, 0.082],
        [0, 0.123],
      ],
      1,
      11,
    );
    b.turn(
      veil,
      0,
      0,
      0,
      [
        [-0.448, 0.071],
        [-0.189, 0.101],
        [-0.047, 0.097],
        [0.023, 0.061],
      ],
      1,
      12,
    );
    for (const y of [-0.151, -0.372]) b.rod(bronze, 0, y, 0, 0.192, 0.039, 0.199);
    foot.turn(
      wine,
      0,
      0,
      0.055,
      [
        [-0.132, 0],
        [-0.13, 0.101],
        [-0.031, 0.097],
        [0.061, 0.067],
      ],
      1.838,
      12,
    );
    foot.turn(
      black,
      0,
      0,
      0.061,
      [
        [-0.14, 0.106],
        [-0.107, 0.107],
      ],
      1.904,
      12,
    );
    foot.orb(gold, 0, -0.056, 0.182, 0.176, 0.084, 0.17);
    return D.leg(d, f, b, foot, 0.119);
  }
  // One shared, seamless length of woven wool. The copper chain is
  // embroidered on the cloth so it follows every pleat of the hem.
  let brocade;
  function cloth() {
    if (brocade) return brocade;
    brocade = Art.texture(512, (ctx, n) => {
      const rng = Art.random(417602);
      const strip = (x, y, w, h, c) => {
        ctx.fillStyle = c;
        ctx.fillRect(x, y, w, h);
      };
      const edge = "#b78a52",
        light = "#ddc391",
        shade = "#5b382c";
      // The cut runs along the back. The wide panel faces the lantern.
      strip(0, 0, n, n, "#392f43");
      strip(0, 401, n, n - 401, "#4a2e41");
      for (const x of [0, n / 2, n]) {
        strip(x - 34, 0, 68, n, "#6f303c");
        strip(x - 31, 0, 62, n, "#592636");
        strip(x - 24, 0, 48, n, "#6a3036");
        for (const d of sides) {
          const k = x + d * 34;
          strip(k - 5, 0, 10, n, shade);
          strip(k - 4, 0, 8, n, edge);
          strip(k - 2, 0, 4, n, "#835a3c");
          strip(k + 2, 0, 1, n, light);
          for (let y = 3; y < n; y += 7) strip(k - 3 * d, y, 1, 4, light);
        }
      }
      for (const y of [398, 485]) {
        strip(0, y - 6, n, 14, shade);
        strip(0, y - 5, n, 11, edge);
        strip(0, y - 2, n, 5, "#795338");
        strip(0, y + 3, n, 1, light);
      }
      for (let j = 0; j <= 16; j++) {
        ctx.save();
        ctx.translate(32 * j, 441);
        for (const [r, h, c] of [
          [17, 39, shade],
          [15, 37, edge],
          [13, 34, "#593342"],
          [6, 21, shade],
          [5, 15, light],
        ]) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(0, -h);
          ctx.lineTo(r, 0);
          ctx.lineTo(0, h);
          ctx.lineTo(-r, 0);
          ctx.fill();
        }
        ctx.restore();
      }
      // A dark, salt-stained lower edge. Keep the weave in the colour
      // map so minification filters it naturally in the combat camera.
      const image = ctx.getImageData(0, 0, n, n);
      for (let i = 0, y = 0; y < n; y++)
        for (let x = 0; x < n; x++, i += 4) {
          const fibre = (((x + y) & 3) < 2 ? 0.101 : -0.083) + rng() * 0.208;
          const fade = 0.861 + fibre - 0.19 * smooth((y - 428) / 81) - 0.13 * smooth((78 - y) / 78);
          for (let k = 0; k < 3; k++) image.data[i + k] *= fade;
        }
      ctx.putImageData(image, 0, 0);
    });
    brocade.wrapS = T.RepeatWrapping;
    return brocade;
  }
  // The knee can pass in front of the belt and a step can turn during
  // casting. Fit the closed skirt to the *posed* boots in its own frame.
  // At each height, horizontal support in twenty directions gives the
  // shortest distance the cloth must pass over the legs. Adjacent rings
  // borrow this width, as a hem cannot follow a right angle at the toe.
  function gown() {
    const levels = [
      1.203, 1.144, 1.094, 1.041, 0.96, 0.831, 0.737, 0.628, 0.523, 0.386, 0.327, 0.291, 0.231, 0.147, 0.114,
    ];
    const w = 60,
      h = levels.length,
      sectors = 20,
      bins = 13;
    const g = new T.PlaneGeometry(1, 1, w, h - 1);
    const { position: vert, uv } = g.attributes;
    const tint = new T.Float32BufferAttribute(new Float32Array(vert.count * 3), 3);
    const rings = [],
      extent = new Float32Array(sectors * bins),
      border = new Float32Array(sectors + 1);
    const angles = Array.from({ length: w + 1 }, (_, k) => {
      const a = (k / w - 0.5) * tau;
      return { a, x: sin(a), z: cos(a), cell: Math.floor(k / 3), f: (k % 3) / 3 };
    });
    for (const [j, y] of levels.entries()) {
      const d = (1.203 - y) / 1.089;
      const knots = angles.map(({ a, x, z, cell, f }, k) => {
        const fold = cos(12 * a + 0.33 * d);
        const r =
          0.192 +
          0.096 * (1 - (1 - d) ** 6) +
          0.263 * d * d +
          (0.018 + 0.041 * d) * fold +
          0.033 * d * cos(4 * a);
        const base = r + (0.099 * d - 0.107 * d * d) * z;
        const i = j * (w + 1) + k;
        const shade = 0.82 + 0.177 * fold;
        tint.setXYZ(i, shade, shade, shade);
        uv.setY(i, 1 - d);
        vert.setXYZ(i, x * base, y, 0.94 * z * base);
        return { i, x, z, cell: cell % sectors, f, base, fold, rise: 0.024 * d * d * sin(a * 5) };
      });
      rings.push({ y, d, knots });
    }
    g.setAttribute("color", tint);
    g.computeVertexNormals();
    const material = new T.MeshPhongMaterial({
      map: cloth(),
      side: T.DoubleSide,
      // The robe is closed around the knees. Let only the far folds write
      // depth or the sun grazes the front panel and stamps black triangles.
      shadowSide: T.BackSide,
      vertexColors: true,
      specular: 0x21171e,
      shininess: 11,
    });
    material.userData.sharedMap = true;
    const m = new T.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    const inv = new T.Matrix4(),
      relative = new T.Matrix4(),
      v = new T.Vector3();
    let lining;
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.686, 0), 1.5);
    function cover(actor, legs) {
      m.updateWorldMatrix(true, false);
      inv.copy(m.matrixWorld).invert();
      if (!lining) {
        const joints = new Set(legs.flatMap((l) => [l.thigh, l.shin, l.ankle]));
        lining = actor.userData.hitSurface.parts.filter((o) => joints.has(o.joint));
      }
      extent.fill(0);
      for (const l of legs) l.ankle.updateWorldMatrix(true, false);
      for (const { joint, p } of lining) {
        relative.multiplyMatrices(inv, joint.matrixWorld);
        for (let i = 0; i < p.length; i += 3) {
          v.fromArray(p, i).applyMatrix4(relative);
          // Share support across a row boundary. Rounding the shoe to
          // its nearest height would snap the cloth as the foot lifts.
          const level = cap(v.y * 10, 0, 11.999);
          const bin = Math.floor(level);
          const row = bin * sectors;
          const slack = Math.max(0, 0.047 - v.y) * 2.74;
          const amount = 2 * (level - bin) - 1;
          const lower = slack + 0.131 * Math.max(0, amount);
          const higher = slack + 0.131 * Math.max(0, -amount);
          const z = v.z / 0.94;
          for (let k = 0; k < sectors; k++) {
            const dir = angles[k * 3];
            const reach = v.x * dir.x + z * dir.z;
            if (reach - lower > extent[row + k]) extent[row + k] = reach - lower;
            if (reach - higher > extent[row + sectors + k]) extent[row + sectors + k] = reach - higher;
          }
        }
      }
    }
    function width(y) {
      border.fill(0);
      for (let i = 0; i < bins; i++) {
        const drop = Math.max(0, abs(y - i * 0.1) - (y > 1.11 ? 0.057 : 0.15)) * 1.31;
        for (let k = 0; k < sectors; k++) {
          const reach = extent[i * sectors + k] - drop;
          if (reach > border[k]) border[k] = reach;
        }
      }
      border[sectors] = border[0];
    }
    function sew() {
      // Tangents across neighbouring pleats. The texture has a back
      // seam, but both copies of the seam borrow the same neighbours.
      const normal = g.attributes.normal;
      const p = vert.array,
        n = normal.array,
        stride = (w + 1) * 3;
      for (let j = 0, i = 0; j < h; j++) {
        for (let k = 0; k <= w; k++, i += 3) {
          const left = k ? i - 3 : i + 3 * (w - 1);
          const right = k === w ? i - 3 * (w - 1) : i + 3;
          const up = j ? i - stride : i;
          const down = j === h - 1 ? i : i + stride;
          const x = p[right] - p[left],
            y = p[right + 1] - p[left + 1],
            z = p[right + 2] - p[left + 2];
          const a = p[up] - p[down],
            b = p[up + 1] - p[down + 1],
            c = p[up + 2] - p[down + 2];
          const nx = y * c - z * b,
            ny = z * a - x * c,
            nz = x * b - y * a;
          const s = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
          n[i] = s * nx;
          n[i + 1] = s * ny;
          n[i + 2] = s * nz;
        }
      }
      vert.needsUpdate = normal.needsUpdate = true;
    }
    m.userData.flow = (u, { t, step, speed, use }, actor, legs) => {
      const effect = use.id === 1 ? use.prepare : 0;
      const support = 1 - smooth((u.fall || 0) / 0.19);
      if (support) cover(actor, legs);
      const floor = m.matrixWorld.elements;
      for (const { y, d, knots } of rings) {
        const sway = cos(step - 0.763 * d) * speed * d * 0.102;
        const high = y + d * d * (effect * 0.074 + speed * 0.032);
        if (support) width(high);
        for (const { i, x, z, cell, f, base, fold, rise } of knots) {
          const move = sway * x * z;
          const flutter = sin(t * 3.31 - 0.527 * y + x * 6.31) * (0.009 + 0.015 * speed) * d * d;
          const rest = base * (1 + d * (effect * 0.291 + speed * 0.062)) + move + flutter;
          const need = (1 - f) * border[cell] + f * border[cell + 1] + 0.033 + 0.008 * fold;
          // The first row is stitched under the leather waist cinch.
          const radius = d === 0 ? 0.121 : rest + support * Math.max(0, need - rest);
          const px = x * radius,
            pz = 0.94 * z * radius;
          let py = high + rise + abs(move) * 0.421;
          if (!u.fall && floor[5] > 0.25) {
            const bottom = (0.018 - floor[1] * px - floor[9] * pz - floor[13]) / floor[5];
            if (py < bottom) py = bottom;
          }
          vert.setXYZ(i, px, py, pz);
        }
      }
      sew();
    };
    m.userData.drape = (floor, relax, scale) => {
      inv.copy(m.matrixWorld).invert();
      for (let i = 0; i < vert.count; i++) {
        v.fromBufferAttribute(vert, i).applyMatrix4(m.matrixWorld);
        v.y = Math.max(floor + 0.014 * (1 + sin(v.x * 38)), v.y - relax * scale * 0.129);
        v.applyMatrix4(inv);
        vert.setXYZ(i, v.x, v.y, v.z);
      }
      sew();
    };
    return m;
  }
  function lantern(gem) {
    const f = new Form();
    const core = lit(gem);
    // The handle is at the origin, swung around a pivot in the fingers.
    f.hoop(bronze, 0, -0.082, 0, 0.096, 0.016, 0, 0, 0, 16);
    f.rod(black, 0, -0.199, 0, 0.081, 0.073, 0.076);
    for (let k = 0; k < 3; k++)
      f.hoop(gold, 0, -0.179 - k * 0.046, 0, 0.039, 0.011, 0, (k % 2) * 1.51, 0, 10);
    f.turn(
      inlay,
      0,
      0,
      0,
      [
        [-0.417, 0.19],
        [-0.377, 0.211],
        [-0.348, 0.131],
        [-0.307, 0.064],
        [-0.293, 0.026],
      ],
      1,
      8,
    );
    f.turn(
      cyan,
      0,
      0,
      0,
      [
        [-0.854, 0.016],
        [-0.781, 0.129],
        [-0.718, 0.18],
        [-0.678, 0.184],
      ],
      1,
      8,
    );
    for (const y of [-0.417, -0.371, -0.711, -0.669]) f.hoop(gold, 0, y, 0, 0.18, 0.014, pi / 2, 0, 0, 8);
    for (let k = 0; k < 8; k++) {
      const a = (k * pi) / 4;
      const x = 0.166 * sin(a),
        z = 0.166 * cos(a);
      f.rod(bronze, x, -0.551, z, 0.031, 0.345, 0.031);
      f.rock(pearl, x, -0.55, z, 0.047, 0.121, 0.049);
      f.rock(gold, x, -0.719, z, 0.069, 0.098, 0.069);
      if (k % 2 === 0) leaf(f, bronze, pale, [x, -0.403, z], [1.261 * x, -0.216, 1.261 * z], 0.038, pearl);
    }
    f.rock(core, 0, -0.55, 0, 0.239, 0.377, 0.226);
    f.rod(black, 0, -0.846, 0, 0.066, 0.058, 0.071);
    f.rock(core, 0, -0.877, 0, 0.071, 0.143, 0.068);
    f.glow(0, -0.549, 0, gem, 1.03, 0.861);
    return f;
  }
  function sleeve(d, gem) {
    const f = new Form(),
      fore = new Form(),
      palm = new Form();
    f.turn(
      velvet,
      0,
      0,
      0,
      [
        [-0.4, 0.081],
        [-0.316, 0.132],
        [-0.148, 0.16],
        [-0.031, 0.134],
        [0.052, 0.116],
      ],
      1,
      15,
    );
    f.rod(gold, 0, -0.171, 0, 0.314, 0.018, 0.321);
    f.rod(veil, 0, -0.284, 0, 0.291, 0.069, 0.311);
    fore.orb(wool, 0, -0.015, 0, 0.204, 0.204, 0.207);
    fore.turn(
      shroud,
      0,
      0,
      0,
      [
        [-0.292, 0.177],
        [-0.257, 0.183],
        [-0.141, 0.099],
        [-0.031, 0.115],
        [0.021, 0.084],
      ],
      1,
      16,
    );
    fore.rod(inlay, 0, -0.279, 0, 0.366, 0.082, 0.33);
    fore.rod(wine, 0, -0.313, 0, 0.156, 0.147, 0.146);
    for (let j = 0; j < 2; j++) fore.hoop(gold, 0, -0.237 - 0.067 * j, 0, 0.18, 0.013, pi / 2, 0, 0, 16);
    for (let j = 0; j < 7; j++)
      f.sweep(
        j % 2 ? inlay : veil,
        [
          [d * 0.061, -0.003, 0.102 - j * 0.038, 0.048],
          [d * 0.181, -0.132, 0.149 - j * 0.051, 0.046],
          [d * 0.199, -0.274, 0.093 - j * 0.031, 0.009],
        ],
        6,
      );
    D.grip(palm, d, pearl, true, d > 0);
    if (d > 0) {
      // A pinched scroll seal in the open hand.
      palm.hoop(gold, 0, -0.17, 0.052, 0.132, 0.012, 0, 0, 0, 16);
      palm.rock(lit(gem), 0, -0.164, 0.052, 0.094, 0.21, 0.089);
    }
    return D.arm(d, f, fore, palm, 0.314, 1.648);
  }
  function keeper(studio = false, elite = 0) {
    const gem = elite ? D.dyes[elite] : 0x99f8ff;
    const parts = {
      torso: habit(gem),
      hat: cowl(gem),
      arms: sides.map((d) => sleeve(d, gem)),
      legs: sides.map(boot),
      cape: gown(),
      top: 1.973,
      front: 0.234,
      shoulder: 0.721,
      spine: 1.437,
      chest: 0.685,
      gem,
    };
    const r = D.core(parts, studio, elite, 0.972, 4);
    const { actor, upper, head, arms, body } = r;
    upper.add(parts.cape);
    const eyes = votives(head, gem);
    const [carrier, free] = arms;
    const lamp = mount(carrier.weapon, lantern(gem), 0.033, -0.056, 0.093);
    actor.userData.hilt = lamp;
    const glow = lamp.children.find((o) => o.isSprite);
    const origin = new T.Group();
    origin.position.y = -0.548;
    lamp.add(origin);
    actor.userData.emitter = origin;
    function pose(u, m) {
      const { use, rock } = m;
      const gather = use.id === 1 ? use.prepare : 0;
      const spill = use.release ? sin(pi * cap(use.recover * 1.62)) : 0;
      const hand = gather * smooth((use.age - 0.611) / 0.389);
      const recoil = spill * 0.34;
      eyes(u, gather);
      // Draw the lantern across the chest, show the side an instant
      // before release and leave both hands separated as the fire flies.
      upper.rotation.x -= 0.014 + 0.083 * gather - 0.187 * hand + recoil * 0.566;
      upper.rotation.y += 0.111 - 0.46 * gather + 0.641 * hand - 0.172 * spill;
      head.rotation.y += -0.19 + 0.415 * gather - 0.561 * hand;
      head.rotation.x += 0.149 - 0.17 * gather + 0.149 * hand;
      body.position.y += 0.034 - 0.05 * hand + 0.042 * spill;
      body.position.z -= 0.126 * spill;
      carrier.upper.rotation.x = -0.57 - 0.059 * rock - 0.813 * gather - 0.318 * hand;
      carrier.upper.rotation.z = -0.446 - 0.311 * gather + 0.578 * hand;
      carrier.upper.rotation.y = -0.167 + 0.366 * gather + 0.321 * hand;
      carrier.lower.rotation.x = -0.926 - 0.826 * gather + 1.304 * hand;
      carrier.weapon.rotation.set(0.736 + 0.682 * gather - 0.219 * hand, -0.071, 0.147);
      free.upper.rotation.x -= 0.267 + 0.371 * gather + 0.711 * hand;
      free.upper.rotation.z += 0.398 + 1.047 * gather - 0.873 * hand;
      free.lower.rotation.x += -0.537 * gather + 0.43 * hand;
      free.weapon.rotation.set(-0.701 + 0.356 * gather, -0.184, 0.219);
    }
    // Integrate a short damped pendulum from changes in suspension
    // velocity. Large discontinuities (studio scrubbing or a respawn)
    // reset the pendulum instead of turning a teleport into a huge kick.
    const rest = new T.Vector3(),
      velocity = new T.Vector3(),
      where = new T.Vector3();
    const change = new T.Vector3(),
      accel = new T.Vector3(),
      axis = new T.Quaternion();
    const rotate = new T.Euler();
    let x = 0,
      z = 0,
      dx = 0,
      dz = 0,
      ready = false;
    function swing(u, m) {
      const { dt, use } = m;
      lamp.getWorldPosition(where);
      change.subVectors(where, rest);
      if (!ready || change.lengthSq() > 1.862) {
        dx = dz = x = z = 0;
        velocity.setScalar(0);
        ready = true;
      } else if (dt > 0.0001) {
        change.multiplyScalar(1 / dt);
        accel
          .subVectors(change, velocity)
          .multiplyScalar(1 / dt)
          .clampLength(0, 41.6);
        velocity.copy(change);
        const pieces = Math.ceil(dt * 90),
          step = dt / pieces;
        for (let k = 0; k < pieces; k++) {
          dx += (1.79 * accel.z - 17.849 * sin(x) - 3.838 * dx) * step;
          dz += (-1.79 * accel.x - 17.849 * sin(z) - 3.838 * dz) * step;
          x = cap(x + step * dx, -0.771, 0.771);
          z = cap(z + step * dz, -0.766, 0.766);
        }
      }
      rest.copy(where);
      lamp.parent.getWorldQuaternion(axis);
      rotate.set(x - 0.049 + sin(m.t * 2.11) * 0.052, u.angle + 0.19, z + 0.093 * cos(m.t * 2.21), "ZXY");
      lamp.quaternion.setFromEuler(rotate).premultiply(axis.invert());
      glow.scale.setScalar(0.796 + 0.054 * sin(m.t * 6.11) + use.prepare * 0.36);
      glow.material.opacity = 0.489 + 0.158 * use.prepare;
    }
    return D.bind(r, pose, swing);
  }
  return keeper;
})();
