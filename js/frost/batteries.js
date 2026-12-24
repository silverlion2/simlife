"use strict";
// The same swivels and working parts are used at the war table and in combat.
// Local +z is the muzzle. The simulation keeps its own fixed firing origin.
Object.assign(
  Art,
  (() => {
    const { Form, T, tau, pi, lit, tile, alloy } = Art;
    const { mount, leaf } = Art.craft;
    const W = FrostBastion;
    const brass = alloy(0xbc7136),
      gilt = alloy(0xf5ca70),
      bronze = alloy(0x7e543c),
      steel = alloy(0xa9bdd2),
      iron = alloy(0x292637),
      blue = alloy(0x23445e),
      wood = tile(0, 0xcc8559),
      tar = tile(0, 0x775045),
      wall = tile(2, 0x9d9aaa),
      base = tile(4, 0xcbd0c5),
      plate = tile(5, 0x758394),
      sides = [-1, 1],
      trim = [0x912417, 0x174396, 0x91371b, 0x157461].map(alloy),
      colors = [0xffc664, 0x65deff, 0xff7428, 0x7bffb5];
    function plinth(f, id, tier) {
      f.rod(plate, 0, 0.124, 0, 2.16, 0.248, 2.16);
      f.rod(bronze, 0, 0.258, 0, 2.061, 0.081, 2.061);
      f.turn(
        wall,
        0,
        0,
        0,
        [
          [0.23, 0.895],
          [0.58, 0.862],
          [0.79, 0.773],
          [1.132, 0.773],
        ],
        1,
        12,
      );
      f.rod(iron, 0, 1.169, 0, 1.823, 0.155, 1.823);
      f.rod(trim[id], 0, 1.289, 0, 1.639, 0.128, 1.639);
      f.rod(brass, 0, 1.371, 0, 1.574, 0.079, 1.574);
      f.rod(iron, 0, 1.457, 0, 1.341, 0.121, 1.341);
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12,
          x = Math.sin(a),
          z = Math.cos(a);
        const place = (c, y, r, w, h, d, pitch = 0) =>
          f.box(
            c,
            x * r,
            y,
            z * r,
            w,
            h,
            d,
            new T.Quaternion().setFromEuler(new T.Euler(pitch, a, 0, "YXZ")),
          );
        if (i % 2) {
          place(base, 0.689, 0.858, 0.319, 0.882, 0.277, -0.13);
          place(tier > 1 ? brass : iron, 1.063, 0.864, 0.348, 0.185, 0.276);
          place(iron, 0.451, 0.902, 0.318, 0.096, 0.343);
          place(gilt, 0.783, 0.965, 0.129, 0.096, 0.122);
        } else {
          place(iron, 0.776, 0.831, 0.319, 0.571, 0.113);
          place(trim[id], 0.795, 0.891, 0.256, 0.492, 0.039);
          place(brass, 0.808, 0.915, 0.088, 0.406, 0.034);
          place(lit(colors[id]), 0.755, 0.952, 0.111, 0.161, 0.043);
          if (tier >= 3) place(gilt, 1.342, 0.853, 0.229, 0.245, 0.131);
        }
      }
      for (const d of sides)
        for (let i = 0; i < tier; i++) {
          const x = (i - (tier - 1) * 0.5) * 0.204;
          f.box(brass, x, 1.259, 0.898 * d, 0.159, 0.159, 0.093, 0, 0, pi / 4);
          f.box(lit(colors[id]), x, 1.265, 0.951 * d, 0.087, 0.087, 0.042, 0, 0, pi / 4);
        }
      if (tier > 1) f.hoop(gilt, 0, 0.304, 0, 0.931, 0.042, pi / 2);
      if (tier === 4) f.hoop(lit(colors[id]), 0, 1.38, 0, 0.804, 0.027, pi / 2);
    }
    function ballista(turret, tier) {
      const f = new Form();
      f.box(tar, 0, -0.15, -0.07, 0.369, 0.339, 1.994);
      f.box(steel, 0, 0.036, -0.07, 0.236, 0.055, 2.069);
      f.box(iron, 0, 0.074, 0.035, 0.091, 0.036, 1.951);
      f.rod(iron, 0, -0.056, -0.97, 0.327, 0.632, 0.327, 0, 0, pi / 2);
      for (const s of sides) {
        f.box(brass, s * 0.174, -0.126, -0.06, 0.065, 0.246, 1.824);
        f.box(gilt, s * 0.102, 0.051, -0.074, 0.033, 0.067, 2.074);
        f.box(trim[0], s * 0.217, -0.163, -0.062, 0.047, 0.113, 1.726);
        for (let i = 0; i < 6; i++) f.rock(gilt, s * 0.241, -0.177, -0.8 + i * 0.294, 0.061, 0.072, 0.072);
        f.rod(brass, s * 0.279, -0.042, -0.97, 0.398, 0.086, 0.398, 0, 0, pi / 2);
        f.hoop(gilt, s * 0.316, -0.042, -0.97, 0.177, 0.021, 0, pi / 2);
        f.box(iron, s * 0.349, -0.042, -0.97, 0.048, 0.491, 0.093);
        f.rod(wood, s * 0.464, 0.201, -0.97, 0.076, 0.21, 0.076, 0, 0, pi / 2);
        // Laminated prod, paired forged limb tips and a taut string.
        for (const y of [-0.156, 0.024]) {
          f.sweep(
            y < 0 ? brass : wood,
            [
              [0, y, 0.64, 0.15],
              [s * 0.476, y, 0.689, 0.134],
              [s * 0.904, y, 0.618, 0.108],
              [s * 1.296, y, 0.316, 0.084],
              [s * 1.433, y, -0.081, 0.063],
              [s * 1.528, y, -0.115, 0.036],
            ],
            7,
          );
          f.sweep(
            gilt,
            [
              [s * 0.775, y, 0.671, 0.041],
              [s * 0.93, y, 0.582, 0.091],
              [s * 1.143, y, 0.491, 0.047],
              [s * 1.389, y, 0.346, 0.011],
            ],
            5,
          );
          f.rod(iron, s * 1.472, -0.029, -0.073, 0.124, 0.346, 0.124);
        }
        f.beam(gilt, [s * 1.497, 0.093, -0.068], [0, 0.116, -0.869], 0.034);
        f.rod(tier > 1 ? gilt : brass, s * 0.442, -0.034, 0.684, 0.269, 0.492, 0.269);
        f.rock(lit(colors[0]), s * 0.442, 0.23, 0.679, 0.141, 0.11, 0.141);
        if (tier > 2) f.beam(steel, [s * 0.171, -0.222, -0.276], [s * 1.217, -0.162, 0.346], 0.056);
      }
      mount(turret, f);
      const b = new Form();
      b.rod(wood, 0, 0.127, 0.128, 0.108, 2.103, 0.108, pi / 2);
      b.tip(steel, 0, 0.137, 1.282, 0.253, 0.491, 0.281, pi / 2);
      b.rod(brass, 0, 0.137, 1.025, 0.163, 0.106, 0.163, pi / 2);
      for (const s of sides)
        b.face(trim[0], [
          [0, 0.135, -0.412],
          [s * 0.15, 0.212, -0.714],
          [s * 0.159, 0.216, -0.989],
          [0, 0.131, -0.839],
        ]);
      const shaft = mount(turret, b);
      return (t, k, reload) => {
        shaft.visible = reload > 0.32;
        shaft.position.z = -(1 - reload) * 0.16;
        turret.position.z = -0.146 * k;
        turret.rotation.x = -0.117 * k;
      };
    }
    function lens(turret, tier) {
      const f = new Form(),
        core = new Form(),
        rotor = new Form(),
        aqua = lit(colors[1]);
      f.turn(
        blue,
        0,
        0,
        0,
        [
          [-0.44, 0.548],
          [-0.37, 0.612],
          [-0.129, 0.333],
          [0.013, 0.452],
          [0.079, 0.366],
          [0.092, 0.107],
        ],
        1,
        8,
      );
      for (const [y, r] of [
        [-0.315, 0.531],
        [-0.124, 0.327],
        [0.065, 0.397],
      ])
        f.hoop(gilt, 0, y, 0, r, 0.039, pi / 2);
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6,
          x = Math.sin(a),
          z = Math.cos(a);
        f.sweep(
          j % 2 ? steel : brass,
          [
            [x * 0.292, -0.37, z * 0.292, 0.124],
            [x * 0.584, -0.178, z * 0.584, 0.158],
            [x * 0.735, 0.28, z * 0.735, 0.091],
            [x * 0.592, 0.626, z * 0.592, 0.012],
          ],
          6,
        );
        f.rock(aqua, x * 0.629, 0.49, z * 0.629, 0.103, 0.25, 0.103);
        if (tier > 1)
          f.sweep(
            trim[1],
            [
              [x * 0.469, -0.236, z * 0.469, 0.104],
              [x * 0.824, -0.117, z * 0.824, 0.098],
              [x * 0.992, 0.341, z * 0.992, 0.009],
            ],
            6,
          );
        rotor.rock(aqua, x * 0.583, 0, z * 0.583, 0.119, 0.261, 0.119);
        rotor.rock(brass, x * 0.583, -0.014, z * 0.583, 0.198, 0.086, 0.196);
      }
      rotor.hoop(gilt, 0, 0, 0, 0.593, 0.029, pi / 2);
      if (tier > 2) rotor.hoop(aqua, 0, -0.069, 0, 0.614, 0.015, pi / 2);
      for (let i = 0; i < 6; i++) {
        const p = (k, y, r) => [Math.sin((k * tau) / 6) * r, y, Math.cos((k * tau) / 6) * r];
        const a = p(i, 0.032, 0.349),
          b = p(i + 1, 0.032, 0.349);
        core.face(i % 2 ? lit(0xb7faff) : lit(0x36c4ff), [a, b, [0, -0.497, 0]]);
        core.face(i % 2 ? aqua : lit(0xe2fdff), [b, a, [0, 0.739, 0]]);
        core.beam(blue, a, b, 0.043);
        core.beam(steel, a, [0, 0.197, 0], 0.031);
      }
      core.hoop(brass, 0, 0.043, 0, 0.332, 0.023, pi / 2);
      core.glow(0, 0.018, 0, 0x3ec5ff, 2.283, 0.66);
      mount(turret, f);
      const gem = mount(turret, core),
        wheel = mount(turret, rotor);
      return (t, k, reload) => {
        gem.rotation.y = t * 1.029;
        gem.position.y = 0.709 + 0.074 * Math.sin(t * 2) - 0.293 * k;
        gem.scale.setScalar(0.713 + 0.287 * reload);
        wheel.rotation.set(0.49, 1.31 * t, 0.44);
        wheel.position.y = gem.position.y - 0.081;
      };
    }
    function cannon(turret, tier) {
      const f = new Form(),
        gun = new Form();
      f.box(tar, 0, -0.222, -0.154, 1.061, 0.223, 1.422);
      for (const s of sides) {
        f.box(wood, 0.444 * s, -0.133, -0.134, 0.211, 0.46, 1.426);
        f.box(trim[2], 0.549 * s, -0.108, -0.134, 0.041, 0.141, 1.391);
        f.rod(brass, s * 0.52, 0.014, 0, 0.269, 0.481, 0.269, 0, 0, pi / 2);
        for (const z of [-0.549, 0.371]) {
          f.rod(iron, 0.682 * s, -0.124, z, 0.665, 0.226, 0.665, 0, 0, pi / 2);
          f.hoop(brass, s * 0.797, -0.124, z, 0.289, 0.043, 0, pi / 2);
          for (let j = 0; j < 3; j++) f.box(wood, 0.803 * s, -0.124, z, 0.076, 0.477, 0.068, (j * pi) / 3);
          f.rod(gilt, s * 0.859, -0.124, z, 0.151, 0.122, 0.151, 0, 0, pi / 2);
        }
        if (tier >= 3) f.tip(iron, s * 0.591, 0.379, -0.517, 0.161, 0.47, 0.161, -0.46);
      }
      gun.turn(
        tier > 2 ? brass : bronze,
        0,
        0,
        0,
        [
          [-1.022, 0.061],
          [-0.983, 0.18],
          [-0.872, 0.206],
          [-0.81, 0.132],
          [-0.708, 0.324],
          [-0.43, 0.418],
          [0.018, 0.39],
          [0.388, 0.318],
          [0.868, 0.298],
          [1.129, 0.318],
          [1.24, 0.39],
          [1.313, 0.378],
          [1.314, 0.262],
        ],
        1,
        16,
        pi / 2,
      );
      for (const [z, r] of [
        [-0.707, 0.339],
        [-0.438, 0.433],
        [0.061, 0.409],
        [0.516, 0.334],
        [1.086, 0.329],
        [1.276, 0.383],
      ])
        gun.hoop(z < 0 ? brass : gilt, 0, 0, z, r, 0.048);
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12,
          x = Math.sin(a),
          y = Math.cos(a);
        gun.rock(gilt, x * 0.426, y * 0.426, -0.209, 0.083, 0.091, 0.121);
        gun.beam(i % 2 ? iron : brass, [x * 0.307, y * 0.307, 0.549], [x * 0.308, y * 0.308, 1.121], 0.039);
      }
      gun.turn(
        iron,
        0,
        0,
        0,
        [
          [1.32, 0.257],
          [1.137, 0.237],
          [1.039, 0.011],
        ],
        1,
        16,
        pi / 2,
      );
      gun.hoop(lit(colors[2]), 0, 0, 1.148, 0.177, 0.045);
      gun.hoop(iron, 0, 0, -0.633, 0.391, 0.031);
      gun.rod(iron, 0, 0.445, -0.568, 0.099, 0.177, 0.099);
      gun.rock(lit(colors[2]), 0, 0.561, -0.568, 0.131, 0.227, 0.131);
      gun.glow(0, 0.539, -0.56, 0xff651e, 0.766, 0.55);
      gun.rod(brass, 0, 0.394, 0.245, 0.241, 0.083, 0.241);
      gun.rock(lit(colors[2]), 0, 0.451, 0.245, 0.147, 0.126, 0.144);
      mount(turret, f);
      const tube = mount(turret, gun, 0, 0.106);
      return (t, k) => {
        tube.position.z = -0.35 * k;
        tube.rotation.x = -0.209 - 0.177 * k;
        turret.position.z = -0.094 * k;
      };
    }
    function bell(turret, tier) {
      const f = new Form(),
        b = new Form();
      for (const s of sides) {
        f.box(wood, s * 0.587, 0.121, 0, 0.203, 1.317, 0.267);
        f.box(trim[3], s * 0.587, 0.128, 0, 0.238, 0.672, 0.291);
        for (const y of [-0.231, 0.49, 0.72]) f.box(gilt, s * 0.587, y, 0, 0.267, 0.104, 0.329);
        for (const d of sides) {
          f.beam(tar, [s * 0.587, -0.409, d * 0.39], [s * 0.587, 0.218, 0], 0.118);
          f.rock(brass, s * 0.587, -0.368, d * 0.337, 0.196, 0.229, 0.294);
        }
        leaf(f, brass, gilt, [s * 0.644, 0.218, 0.044], [s * 0.942, 0.602, 0.059], 0.111);
      }
      f.box(tar, 0, 0.79, 0, 1.647, 0.236, 0.381);
      f.box(gilt, 0, 0.751, 0, 1.773, 0.066, 0.46);
      for (let j = 0; j < 3; j++) {
        const a = 1 - j * 0.261;
        f.rod(trim[3], 0, 0.943 + 0.147 * j, 0, 1.994 * a, 0.193, 1.477 * a);
        f.hoop(tier >= 2 ? gilt : brass, 0, 0.89 + 0.147 * j, 0, 0.994 * a, 0.041, pi / 2);
      }
      f.tip(brass, 0, 1.379, 0, 0.641, 0.388, 0.584);
      f.rock(lit(colors[3]), 0, 1.563, 0, 0.319, 0.483, 0.312);
      f.glow(0, 1.589, 0, 0x47ffb3, 1.833, 0.779);
      for (const d of sides) {
        f.box(gilt, 0, 1.008, 0.781 * d, 0.07, 0.593, 0.081);
        f.box(gilt, 0, 1.112, 0.792 * d, 0.341, 0.076, 0.093);
      }
      b.turn(
        brass,
        0,
        0,
        0,
        [
          [-0.848, 0.449],
          [-0.777, 0.469],
          [-0.704, 0.378],
          [-0.391, 0.298],
          [-0.236, 0.274],
          [-0.126, 0.197],
          [-0.093, 0.087],
          [0, 0.071],
        ],
        1,
        12,
      );
      for (const [y, r] of [
        [-0.822, 0.446],
        [-0.699, 0.377],
        [-0.261, 0.268],
      ])
        b.hoop(gilt, 0, y, 0, r, 0.033, pi / 2);
      b.rod(iron, 0, -0.84, 0, 0.721, 0.068, 0.721);
      b.orb(lit(colors[3]), 0, -0.902, 0, 0.289, 0.382, 0.289);
      for (const s of sides) {
        b.box(trim[3], 0, -0.451, s * 0.307, 0.244, 0.244, 0.069, 0, 0, 0.785);
        b.rock(lit(colors[3]), 0, -0.449, s * 0.344, 0.104, 0.199, 0.098);
      }
      mount(turret, f);
      const bell = mount(turret, b, 0, 0.68);
      return (t, k) => {
        bell.rotation.z = Math.sin(t * 2.113) * 0.14 + Math.sin(k * 7.51) * k * 0.927;
      };
    }
    function battery(kind, tier = 1) {
      const f = new Form();
      plinth(f, kind, tier);
      const root = f.bake(),
        swivel = new T.Group(),
        head = new T.Group();
      root.add(swivel);
      swivel.position.y = 1.879;
      swivel.add(head);
      const cycle = [ballista, lens, cannon, bell][kind](head, tier);
      // Sample the swivel before recoil, at the firing angle of this shot.
      const muzzle = new T.Object3D();
      muzzle.position.set(
        0,
        [0.137, 0.709, 0.106 + 1.32 * Math.sin(0.209), 0.296][kind],
        [1.448, 0, 1.32 * Math.cos(0.209), 0][kind],
      );
      swivel.add(muzzle);
      root.userData.muzzle = (angle, point) => {
        swivel.rotation.y = angle;
        return muzzle.getWorldPosition(point);
      };
      root.userData.advance = (t, gate) => {
        const kick = (gate?.kick || 0) / 0.28;
        swivel.rotation.y = gate?.angle ?? 0;
        swivel.rotation.z = (gate?.flash || 0) * Math.sin(t * 44) * 0.27;
        cycle(t, kick, Math.max(0, 1 - (gate?.clock || 0) / W.engines[kind].period));
      };
      root.userData.advance(0);
      return root;
    }
    // A screen-door cutaway keeps the gun and its launch point in place,
    // and doesn't require sorting transparent metal over the deck or actors.
    function cutaway(live) {
      const shaded = new Map(),
        fade = { value: 0 },
        glows = [];
      live.traverse((part) => {
        if (part.isSprite) {
          glows.push([part.material, part.material.opacity]);
          return;
        }
        if (!part.isMesh) return;
        const source = part.material;
        let m = shaded.get(source);
        if (!m) {
          m = source.clone();
          m.onBeforeCompile = (shader, renderer) => {
            source.onBeforeCompile(shader, renderer);
            shader.uniforms.wallFade = fade;
            shader.fragmentShader =
              "uniform float wallFade;\n" +
              shader.fragmentShader.replace(
                "#include <clipping_planes_fragment>",
                `#include <clipping_planes_fragment>
              if(wallFade>0.) {
                // Same threshold for all faces at a pixel, including backfaces.
                float n=fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
                if(n<wallFade) discard;
              }`,
              );
          };
          m.customProgramCacheKey = () => source.customProgramCacheKey() + "/gate-cut";
          shaded.set(source, m);
        }
        part.material = m;
      });
      return (amount) => {
        fade.value = amount;
        for (const [m, strength] of glows) m.opacity = strength * (1 - amount);
      };
    }
    function obscures(p, gate, eye) {
      const dx = gate.x - p.x,
        dz = gate.z + W.setback - p.z;
      if (!eye) return Math.abs(dx) < 1.592 && dz > -0.41 && dz < 3.38;
      const ux = eye.x - p.x,
        uz = eye.z - p.z,
        u = Math.min(1, Math.max(0, (dx * ux + dz * uz) / (ux * ux + uz * uz + 0.001)));
      const x = dx - u * ux,
        z = dz - u * uz;
      return x * x + z * z < 2.756 && (eye.y - 0.56) * u < 2.394;
    }
    // The bands, plank fronts and top caps are also the collision
    // primitives. Inlay and countersunk pins carry no extra reach.
    function floodgate(gate) {
      const B = FrostBreakwater;
      const group = new T.Group();
      group.name = W.names[gate.id] + "·海橡拦潮栅";
      const slats = B.planks.map(({ x, i, h, bars, faces }) => {
        const f = new Form(),
          side = Math.sign(i - 4),
          pier = Math.abs(i - 4) === 4;
        const paint = pier
          ? tar
          : tile(0, [0x915b3b, 0xb57949, 0xa6653b, 0x845336, 0xaa6b3c][Math.abs(i - 4)]);
        const hue = trim[gate.kind];
        for (const [lo, hi, depth, w, z, skin] of faces) {
          f.box(skin === "wood" ? paint : iron, 0, (lo + hi) / 2, z, w * 2, hi - lo, depth);
        }
        // A vertical check and a knot follow the grain of each stave.
        for (const d of sides) {
          const lift = 0.451 + 0.068 * Math.cos(28.1 * i + d);
          const outer = d * 0.116;
          f.box(tar, outer, h / 2, -0.082, 0.021, h - 0.081, 0.012);
          f.beam(tar, [d * 0.081, lift, -0.081], [d * 0.063, lift + 0.157, -0.082], 0.006, 0.005);
          f.beam(tar, [d * 0.063, lift + 0.157, -0.082], [d * 0.07, lift + 0.222, -0.081], 0.005, 0.004);
          for (const y of bars) {
            for (const s of sides) f.box(bronze, 0, y + s * 0.052, -0.118, 0.302, 0.014, 0.012);
            f.rod(brass, d * 0.096, y, -0.122, 0.042, 0.027, 0.042, pi / 2);
          }
          f.box(bronze, d * 0.126, h - 0.037, -0.122, 0.024, 0.1, 0.009);
          f.rod(bronze, d * 0.096, 0.083, -0.092, 0.032, 0.017, 0.032, pi / 2);
        }
        f.box(hue, 0, h - 0.038, -0.121, 0.201, 0.078, 0.008);
        f.box(gilt, 0, h - 0.029, -0.127, 0.045, 0.045, 0.01, 0, 0, pi / 4);
        f.box(brass, 0, h + 0.018, 0, 0.304, 0.016, 0.212);
        const y = (bars[0] + bars[1]) * 0.5;
        if (pier) {
          f.box(iron, side * 0.057, y, -0.087, 0.086, 0.903, 0.036);
          for (let n = 0; n < 5; n++)
            f.rod(brass, side * 0.057, y + 0.171 * (n - 2), -0.116, 0.052, 0.031, 0.052, pi / 2);
        } else if (!side) {
          // Raised lozenge showing the colour of this battery.
          f.box(bronze, 0, y, -0.086, 0.193, 0.193, 0.019, 0, 0, pi / 4);
          f.box(hue, 0, y, -0.099, 0.153, 0.153, 0.011, 0, 0, pi / 4);
          f.rod(gilt, 0, y, -0.113, 0.129, 0.027, 0.129, pi / 2);
          f.rod(blue, 0, y, -0.131, 0.097, 0.019, 0.097, pi / 2);
          f.box(gilt, 0, y, -0.144, 0.046, 0.046, 0.01, 0, 0, pi / 4);
        } else {
          const high = y + 0.197 * (Math.abs(i - 4) % 2 ? 1 : -1);
          f.beam(bronze, [-0.134, high, -0.087], [0.134, 2 * y - high, -0.087], 0.043, 0.025);
          f.beam(brass, [-0.13, high, -0.1], [0.13, 2 * y - high, -0.1], 0.019, 0.005);
        }
        const slat = f.bake();
        slat.name = "闸板 " + (i + 1);
        slat.position.x = x;
        group.add(slat);
        return slat;
      });
      group.userData.slats = slats;
      group.userData.advance = (time) => {
        const broken = !gate.hp;
        for (const [i, slat] of slats.entries()) {
          const { depth, lean, twist } = B.plankPose(gate, i, time);
          const t = broken
            ? Math.max(0, Math.min(1, (time - (gate.fell ?? time - 1) - 0.017 * Math.abs(i - 4)) / 0.44))
            : 0;
          const k = t * t * (2 - t);
          slat.position.set(
            B.planks[i].x + k * (i - 4) * 0.1,
            -k * 0.148,
            depth + k * (0.19 + 0.176 * Math.sin(i * 19)),
          );
          slat.rotation.set(
            lean + k * (1.41 + 0.15 * Math.cos(i * 25)),
            twist + k * 0.18 * Math.sin(i * 17),
            0.37 * k * Math.sin(i * 29),
          );
        }
      };
      return group;
    }
    function defenses(g) {
      const group = new T.Group(),
        sites = [];
      for (const gate of g.siege.gates) {
        const { kind, tier, x, z } = gate;
        const f = new Form(),
          r = new Form(),
          model = battery(kind, tier);
        for (const d of sides) {
          const px = 1.222 * d;
          f.box(wall, px, 0.373, 0, 0.549, 0.762, 1.033);
          f.box(plate, px, 0.764, 0, 0.636, 0.193, 1.143);
          f.box(brass, px, 0.837, 0, 0.655, 0.089, 1.149);
          f.rod(iron, px, 0.978, 0, 0.309, 0.323, 0.309);
          f.rod(lit(colors[kind]), px, 1.145, 0, 0.278, 0.227, 0.278);
          f.tip(brass, px, 1.338, 0, 0.41, 0.272, 0.41);
          f.box(iron, d * 0.969, 0.49, -0.491, 0.159, 0.442, 0.433);
          for (let i = 0; i < 7; i++) {
            const q = i * 4.21;
            r.rock(
              i % 2 ? wall : iron,
              d * 0.176 * i,
              0.148 + 0.168 * Math.cos(q),
              Math.sin(q) * 0.625,
              0.708,
              0.438,
              0.692,
              q,
              q,
              q,
            );
          }
        }
        const live = f.bake(),
          ruin = r.bake();
        live.add(model);
        const site = new T.Group(),
          shade = Art.shadow(4.741, 3.993, 0.927);
        shade.position.y = 0.074;
        site.position.set(x, 0, z + W.setback);
        const shutter = floodgate(gate);
        shutter.position.z = -W.setback;
        site.add(live, ruin, shade, shutter);
        group.add(site);
        sites.push({
          gate,
          live,
          ruin,
          model,
          shutter,
          fadeFence: cutaway(shutter),
          fade: cutaway(live),
          amount: 0,
          updated: null,
        });
      }
      group.userData.plank = (gate, i) => sites[gate.id]?.shutter.userData.slats[i];
      group.userData.muzzle = (gate, point) => sites[gate.id].model.userData.muzzle(gate.angle, point);
      group.userData.advance = (t, h, eye = null) => {
        for (const site of sites) {
          const { gate, live, ruin, model } = site;
          ruin.visible = gate.hp <= 0;
          live.visible = !ruin.visible;
          site.shutter.userData.advance(g.time);
          if (!live.visible) {
            site.fadeFence(0);
            continue;
          }
          model.userData.advance(t, gate);
          const near = obscures(h, gate, eye) || g.enemies.some((p) => p.hp > 0 && obscures(p, gate, eye));
          const target = near ? 0.817 : 0,
            dt = t - (site.updated ?? t - 0.09);
          site.amount += (target - site.amount) * Math.min(1, 17 * Math.max(0, dt));
          site.fade(site.amount);
          site.fadeFence(site.amount * (eye?.z < gate.z ? 0.034 : 0.274));
          site.updated = t;
        }
      };
      group.userData.advance(0, g.h);
      return group;
    }
    return { battery, defenses, floodgate };
  })(),
);
