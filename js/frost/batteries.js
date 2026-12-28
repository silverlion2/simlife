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
    // All heavy shafts use a forward origin at the foremost bevel.
    // Mount with the same rear shoulder against the cocked serving.
    function quarrel(f, load = 0) {
      const span = W.winch.length;
      const paint = alloy([0xe7993d, 0xad3520, 0x177369][load]);
      const lining = lit([0xffbd55, 0xff7027, 0x50cfc5][load]);
      const collar = (paint, z, r, d) => f.rod(paint, 0, 0, z, r, d, r, pi / 2);
      collar(wood, -(span + 0.37) / 2, 0.093, span - 0.37);
      for (const z of [-span + 0.053, -span + 0.594, -0.57, -0.46]) {
        collar(iron, z, 0.132, 0.089);
        collar(brass, z, 0.138, 0.027);
      }
      collar(paint, -span + 0.12, 0.101, 0.077);
      for (const d of sides) {
        const wing = [
          [d * 0.031, 0.018, -span + 0.57],
          [d * 0.176, 0.057, -span + 0.257],
          [d * 0.18, 0.059, -span + 0.048],
          [d * 0.024, 0.026, -span + 0.151],
        ];
        f.face(paint, wing);
        f.face(brass, wing.slice().reverse());
        f.beam(steel, wing[0], wing[1], 0.019);
        f.beam(gilt, wing[1], wing[2], 0.013);
        f.beam(gilt, [d * 0.032, 0.017, -span + 0.365], [d * 0.159, 0.052, -span + 0.171], 0.022);
      }
      if (load === 2) {
        const sleeve = alloy(0x315849);
        collar(iron, -1.587, 0.137, 0.143);
        for (const end of [-1.53, -1.644]) collar(brass, end, 0.158, 0.023);
        for (const sign of sides) {
          f.beam(sleeve, [sign * 0.046, 0, -1.582], [sign * 0.126, 0.029, -1.612], 0.036);
          f.hoop(gilt, 0.126 * sign, 0.029, -1.609, 0.042, 0.013, 0, 0);
          for (const z of [-0.94, -1.283]) {
            f.beam(sleeve, [sign * 0.046, 0, z], [sign * 0.123, 0.016, z], 0.023);
            f.hoop(brass, sign * 0.123, 0.016, z, 0.034, 0.009);
          }
        }
      }
      const cutZ = load === 1 ? -0.396 : -0.296;
      f.turn(
        iron,
        0,
        0,
        0,
        [
          [-0.552, 0.047],
          [-0.514, 0.076],
          [-0.409, 0.07],
          [-0.326, 0.102],
          [cutZ + 0.102, 0.072],
        ],
        1,
        10,
        pi / 2,
      );
      collar(paint, -0.417, 0.157, 0.077);
      collar(gilt, -0.48, 0.165, 0.025);
      collar(lining, -0.349, 0.178, 0.014);
      const edges = load === 1 ? 4 : 6;
      const at = (i, r, z) => [Math.sin((i * tau) / edges) * r, Math.cos((i * tau) / edges) * r, z];
      const spanR = load === 1 ? 0.117 : 0.154;
      for (let i = 0; i < edges; i++) {
        const a = at(i, spanR, cutZ),
          b = at(i + 1, spanR, cutZ);
        f.face(i % 2 ? steel : iron, [[0, 0, 0], b, a]);
        f.face(bronze, [a, b, [0, 0, cutZ - 0.065]]);
        f.beam(i % 2 ? steel : gilt, a, [0, 0, -0.016], 0.011);
      }
      if (load === 1) {
        for (let i = 0; i < edges; i++) {
          f.beam(steel, at(i, spanR * 0.8, -0.12), at(i, 0.069, -0.46), 0.022);
          f.beam(lining, at(i, 0.066, -0.489), at(i, 0.069, -0.62), 0.016);
        }
      } else
        for (const d of sides) {
          const tip = load === 2 ? 0.239 : 0.181;
          const fin = [
            [0, 0.03, -0.095],
            [d * tip, 0.021, -0.385],
            [d * (tip * 0.937), 0.012, load === 2 ? -0.542 : -0.419],
            [d * 0.048, 0.02, -0.31],
          ];
          f.face(paint, fin);
          f.face(steel, fin.slice().reverse());
          f.beam(gilt, fin[0], fin[1], 0.026);
          if (load === 2) {
            f.beam(steel, fin[1], fin[2], 0.038);
            f.hoop(gilt, d * 0.122, 0, -0.43, 0.043, 0.014, pi / 2);
            collar(brass, -0.679, 0.113, 0.042);
          }
        }
    }
    // Work in the contact joint's local frame. A shell can roll or turn
    // while tension is building. The brass throat and both eyes follow
    // its actual face rather than a fixed height on the creature.
    function fixture(actor, hit) {
      const group = new T.Group(),
        body = new T.Group(),
        bolt = new Form();
      quarrel(bolt, hit.load);
      group.add(body);
      const depth = hit.load === 2 ? 0.248 : hit.load ? 0.383 : 0.317;
      const stem = mount(body, bolt, 0, 0, depth);
      const pin = Art.carapace.pin(hit.spot);
      const joint = pin?.joint ?? actor?.userData.tack ?? actor;
      const at = pin?.at ?? new T.Vector3(hit.x, hit.y, hit.z);
      if (!pin && joint) joint.worldToLocal(at);
      const dir = hit.dir;
      const rest = new T.Quaternion().setFromEuler(
        new T.Euler(-Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), hit.angle, hit.spin || 0, "YXZ"),
      );
      const q = new T.Quaternion();
      if (joint) rest.premultiply(joint.getWorldQuaternion(q).invert());
      group.userData.fixedTo = actor;
      group.userData.stem = stem;
      group.userData.contact = { at, joint };
      group.userData.set = (age) => {
        group.position.copy(at);
        if (joint) {
          joint.localToWorld(group.position);
          joint.getWorldQuaternion(group.quaternion);
        }
        group.quaternion.multiply(rest);
        if (!joint) group.quaternion.copy(rest);
        const shake = Math.exp(-10.74 * age) * Math.sin(87.24 * age);
        body.rotation.x = 0.057 * shake;
        body.rotation.y = -0.026 * shake;
        stem.position.z = depth * Math.min(1, 0.29 + age * 52);
      };
      group.userData.set(0);
      return group;
    }
    // In the vertical section between a fairlead and a stake, lift a
    // slack rope over the silhouette of the moving legs and claws.
    // The upper envelope transmits each contact to adjacent spans.
    function support(actor, n) {
      const height = new Float64Array(n + 1),
        bank = new Float64Array(n + 1),
        knot = new Int32Array(n + 1);
      return (start, end, sag, set) => {
        const dx = end.x - start.x,
          dz = end.z - start.z,
          dy = end.y - start.y;
        const d = Math.hypot(dx, dz);
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          height[i] = start.y + dy * u - 4 * u * (1 - u) * sag;
          bank[i] = 0;
        }
        const arr = actor?.userData.hitSurface?.geom.attributes.position.array;
        if (!arr || d < 0.147 || set < 0.038) return height;
        actor.updateWorldMatrix(true, false);
        const m = actor.matrixWorld.elements;
        const ux = dx / d,
          uz = dz / d;
        const ox = m[12] - start.x,
          oz = m[14] - start.z;
        for (let j = 0; j < arr.length; j += 3) {
          const a = arr[j],
            b = arr[j + 1],
            c = arr[j + 2];
          const x = m[0] * a + m[4] * b + m[8] * c + ox;
          const z = m[2] * a + m[6] * b + m[10] * c + oz;
          const gap = Math.abs(x * uz - z * ux);
          if (gap > 0.115) continue;
          const t = ((x * ux + z * uz) * n) / d;
          if (t <= 0.418 || t >= n - 0.42) continue;
          const y = m[1] * a + m[5] * b + m[9] * c + m[13] + 0.068 - 0.19 * gap;
          const i = Math.floor(t);
          if (i > 0) bank[i] = Math.max(bank[i], y - height[i]);
          if (i + 1 < n) bank[i + 1] = Math.max(bank[i + 1], y - height[i + 1]);
        }
        let count = 0;
        for (let i = 0; i <= n; i++) {
          while (count >= 2) {
            const a = knot[count - 2],
              b = knot[count - 1];
            if ((bank[b] - bank[a]) * (i - b) > (bank[i] - bank[b]) * (b - a)) break;
            count--;
          }
          knot[count++] = i;
        }
        for (let i = 1; i < count; i++) {
          const a = knot[i - 1],
            b = knot[i];
          for (let j = a; j < b; j++)
            height[j] += set * (bank[a] + ((bank[b] - bank[a]) * (j - a)) / (b - a));
        }
        return height;
      };
    }
    function mooring(actor, line) {
      const root = new T.Group(),
        head = fixture(actor, line.impact);
      root.add(head);
      const shaft = head.userData.stem;
      const bronzeEye = alloy(0xd98e36),
        hemp = tile(0, 0xb88956);
      const rings = lit(0x5cd8c6),
        enamel = alloy(0x235964);
      const count = 15,
        feed = 4;
      const clear = support(actor, count - feed);
      const anchors = sides.map((sign, i) => {
        const post = new Form();
        post.rod(iron, 0, 0.127, 0, 0.12, 0.51, 0.12);
        post.rod(bronze, 0, 0.036, 0, 0.207, 0.054, 0.207);
        for (let k = 0; k < 3; k++) {
          const a = (tau * k) / 3;
          post.beam(steel, [Math.sin(a) * 0.19, 0.02, Math.cos(a) * 0.19], [0, 0.204, 0], 0.065);
        }
        post.rod(steel, 0, 0.194, 0, 0.148, 0.085, 0.148);
        post.rod(enamel, 0, 0.284, 0, 0.144, 0.059, 0.144);
        post.rod(bronzeEye, 0, 0.333, 0, 0.177, 0.044, 0.177);
        post.rod(rings, 0, 0.375, 0, 0.146, 0.039, 0.146);
        post.rock(brass, 0, 0.423, 0, 0.093, 0.116, 0.093);
        post.hoop(gilt, 0, 0.272, -0.09, 0.055, 0.021, 0, 0, 0);
        const stake = mount(root, post),
          point = line.posts[i];
        stake.rotation.y = Math.atan2(point.x - line.bx, point.z - line.bz);
        const links = [];
        for (let step = 0; step < count; step++) {
          const cord = new Form();
          cord.rod(hemp, 0, 0.5, 0, 0.047, 1.013, 0.047);
          for (let j = 0; j < 4; j++) {
            const a = (j * tau) / 4;
            cord.beam(
              j % 2 ? enamel : brass,
              [0.02 * Math.cos(a), 0, 0.02 * Math.sin(a)],
              [0.02 * Math.cos(a + 1.57), 1, 0.02 * Math.sin(a + 1.57)],
              0.011,
            );
          }
          if (step === 0 || step === count - 1 || step === 4) {
            cord.rod(iron, 0, 0.536, 0, 0.074, 0.58, 0.074);
            for (const y of [0.262, 0.746]) cord.rod(gilt, 0, y, 0, 0.083, 0.097, 0.083);
            cord.rod(rings, 0, 0.497, 0, 0.077, 0.057, 0.077);
          }
          links.push(mount(root, cord));
        }
        return {
          sign,
          point,
          stake,
          links,
          loop: new T.Vector3(),
          start: new T.Vector3(),
          finish: new T.Vector3(),
        };
      });
      const up = new T.Vector3(0, 1, 0),
        old = new T.Vector3(),
        now = new T.Vector3(),
        axis = new T.Vector3();
      root.userData.anchors = anchors;
      root.userData.head = head;
      root.userData.advance = (_view, sever = 0) => {
        const age = line.age,
          tension = Math.max(0, line.tension - sever * 2),
          set = Math.min(1, age / 0.086);
        head.userData.set(age + sever * 0.23);
        head.visible = sever === 0;
        const drop = 1 - (1 - set) ** 2;
        for (const a of anchors) {
          const { stake, links, loop, start, finish, point, sign } = a;
          shaft.localToWorld(start.set(0.122 * sign, 0, -0.43));
          shaft.localToWorld(loop.set(0.126 * sign, 0.029, -1.609));
          stake.position.set(
            loop.x + (point.x - loop.x) * drop,
            Math.max(0.229, loop.y - 0.29) * (1 - drop) + 0.381 * Math.sin(set * pi) - sever * 0.69,
            loop.z + (point.z - loop.z) * drop,
          );
          stake.scale.setScalar(Math.min(1, 0.037 + 5.6 * set));
          stake.localToWorld(finish.set(0, 0.272, -0.09));
          if (sever) {
            start.lerp(finish, sever * 0.94);
            start.x += sign * 0.43 * Math.sin(pi * sever);
            start.y += 0.347 * Math.sin(pi * sever);
            loop.lerp(start, Math.min(1, sever * 2.7));
          }
          const sag = (0.203 * (1 - tension) + 0.024) * set;
          const bounce = 0.089 * Math.sin(age * 47) * Math.exp(-age * 6) + 0.132 * (1 - set);
          const floor = clear(loop, finish, sag, set * (1 - sever));
          old.copy(start);
          for (let i = 0; i < count; i++) {
            const f = i - feed + 1;
            const fraction = Math.max(0, f / (count - feed));
            const dip = 4 * fraction * (1 - fraction);
            if (i < feed) now.lerpVectors(start, loop, (i + 1) / feed);
            else {
              now.lerpVectors(loop, finish, fraction);
              if (f < count - feed) now.y = Math.max(0.019, floor[f]);
            }
            now.x += sign * dip * bounce * line.dz;
            now.z -= sign * dip * bounce * line.dx;
            axis.subVectors(now, old);
            const rope = links[i];
            rope.position.copy(old);
            rope.scale.y = axis.length();
            rope.visible = rope.scale.y > 0.001;
            rope.quaternion.setFromUnitVectors(up, axis.normalize());
            old.copy(now);
          }
        }
      };
      root.userData.advance(null);
      return root;
    }
    function torsion(turret, side, tier) {
      const { hook, pivot } = W.winch;
      const f = new Form();
      const place = (x, y, z) => [side * (x - pivot.x), y, z - pivot.z];
      for (const layer of [-0.145, 0.026]) {
        for (const j of [-1, 0, 1]) {
          const path = [
            [0.381, 0.692, 0.096],
            [0.685, 0.677, 0.096],
            [0.935, 0.604, 0.086],
            [1.13, 0.49, 0.073],
            [1.296, 0.316, 0.069],
            [1.441, 0.007, 0.06],
            [1.497, -0.068, 0.064],
            [1.546, -0.146, 0.036],
          ].map(([x, z, r]) => [...place(x, layer, z + 0.72 * j * r), r * (j === 0 ? 1 : 0.426)]);
          f.sweep(j === 0 ? (layer < 0 ? bronze : wood) : j > 0 ? brass : trim[0], path, 7);
        }
      }
      for (const [x, z, r, a] of [
        [0.708, 0.665, 0.142, 0.17],
        [1.029, 0.541, 0.12, 0.51],
        [1.382, 0.14, 0.106, 1.18],
      ]) {
        f.box(iron, ...place(x, -0.052, z), 0.092, 0.37, 2 * r, 0, side * a);
        f.box(steel, ...place(x, 0.144, z), 0.104, 0.028, 2 * r, 0, side * a);
        f.rock(gilt, ...place(x, 0.173, z), 0.068, 0.033, 0.058);
      }
      f.rod(iron, ...place(hook.x, -0.057, hook.z), 0.139, 0.509, 0.139);
      for (const h of [-0.26, 0.087, 0.183]) f.rod(gilt, ...place(hook.x, h, hook.z), 0.187, 0.03, 0.187);
      if (tier > 1) f.rock(steel, ...place(hook.x, 0.224, hook.z), 0.137, 0.063, 0.137);
      const limb = mount(turret, f, side * pivot.x, 0, pivot.z);
      const eye = new T.Object3D();
      eye.position.fromArray(place(hook.x, W.winch.rail, hook.z));
      limb.add(eye);
      const cable = new Form();
      cable.rod(iron, 0, 0.5, 0, 0.039, 1, 0.039);
      for (const k of sides) {
        const path = [];
        for (let j = 0; j <= 72; j++) {
          const t = j / 72;
          path.push([k * 0.016 * Math.cos(9 * t * tau), t, k * 0.016 * Math.sin(9 * t * tau), 0.009]);
        }
        cable.sweep(k === 1 ? brass : steel, path, 4);
      }
      for (const y of [0.043, 0.95]) {
        cable.rod(trim[0], 0, y, 0, 0.056, 0.079, 0.056);
        for (const offset of [-0.032, 0, 0.032]) cable.rod(gilt, 0, y + offset, 0, 0.061, 0.009, 0.061);
      }
      return { limb, eye, side, string: mount(turret, cable) };
    }
    function ballista(turret, tier, load) {
      const Y = W.winch,
        C = Y.heads[load];
      const f = new Form();
      f.box(tar, 0, -0.15, -0.07, 0.369, 0.339, 1.994);
      f.box(steel, 0, 0.036, -0.07, 0.236, 0.055, 2.069);
      f.box(iron, 0, 0.074, 0.035, 0.091, 0.036, 1.951);
      f.rod(iron, 0, -0.056, -0.97, 0.327, 0.632, 0.327, 0, 0, pi / 2);
      const cranks = new Form();
      cranks.rod(wood, 0, 0, 0, 0.313, 0.56, 0.313, 0, 0, pi / 2);
      for (let j = -4; j <= 4; j++) cranks.hoop(brass, j * 0.046, 0, 0, 0.164, 0.021, 0, pi / 2, 0.066);
      const stop = new Form();
      const hilt = alloy(parseInt(C.color.slice(1), 16));
      for (const s of sides) {
        f.box(brass, s * 0.174, -0.126, -0.06, 0.065, 0.246, 1.824);
        f.box(gilt, s * 0.102, 0.051, -0.074, 0.033, 0.067, 2.074);
        f.box(hilt, s * 0.217, -0.163, -0.062, 0.047, 0.113, 1.726);
        for (let j = 0; j < 6; j++) f.rock(gilt, s * 0.241, -0.177, -0.8 + j * 0.294, 0.061, 0.072, 0.072);
        cranks.rod(bronze, s * 0.28, 0, 0, 0.401, 0.109, 0.401, 0, 0, pi / 2);
        cranks.hoop(gilt, s * 0.346, 0, 0, 0.177, 0.021, 0, pi / 2);
        for (let j = 0; j < 14; j++) {
          const a = (j * tau) / 14;
          cranks.box(
            j % 2 === 0 ? brass : iron,
            s * 0.256,
            0.215 * Math.cos(a),
            0.215 * Math.sin(a),
            0.084,
            0.056,
            0.046,
            a,
          );
        }
        cranks.box(iron, s * 0.382, 0, 0, 0.056, 0.551, 0.093);
        cranks.rod(wood, s * 0.481, s * 0.231, 0, 0.072, 0.23, 0.072, 0, 0, pi / 2);
        cranks.rod(brass, s * 0.389, 0, 0, 0.114, 0.136, 0.114, 0, 0, pi / 2);
        f.box(steel, s * 0.338, -0.127, 0.69, 0.39, 0.319, 0.224);
        f.rod(tier > 1 ? gilt : brass, s * 0.442, -0.034, 0.684, 0.272, 0.511, 0.272);
        for (const h of [-0.246, 0.188]) f.rod(iron, s * 0.442, h, 0.684, 0.317, 0.056, 0.317);
        f.rock(hilt, s * 0.442, 0.249, 0.679, 0.141, 0.078, 0.141);
        if (tier > 2) f.beam(steel, [s * 0.171, -0.221, -0.276], [s * 0.472, -0.263, 0.591], 0.065);
        stop.box(iron, s * 0.079, 0.052, -0.041, 0.054, 0.244, 0.056);
        stop.box(gilt, s * 0.079, 0.156, -0.029, 0.061, 0.048, 0.071);
        stop.rod(bronze, s * 0.123, 0, 0, 0.091, 0.08, 0.092, 0, 0, pi / 2);
      }
      mount(turret, f);
      const drum = mount(turret, cranks, 0, -0.057, -0.973);
      const latch = mount(turret, stop, 0, 0.029, Y.tail);
      const arms = sides.map((s) => torsion(turret, s, tier));
      const bolt = new Form();
      quarrel(bolt, load);
      const shaft = mount(turret, bolt, 0, Y.rail, Y.point);
      const up = new T.Vector3(0, 1, 0),
        v = new T.Vector3();
      turret.userData.windlass = { arms, drum, latch, shaft, load };
      return (t, k, reload, gate) => {
        const pitch = gate?.pitch ?? 0;
        const s = Y.mechanism(reload, 0.28 * (1 - k), C.speed / Math.cos(pitch));
        const kick = 0.178 * s.recoil;
        turret.position.set(0, Math.sin(pitch) * kick, -Math.cos(pitch) * kick);
        turret.rotation.x = pitch - 0.118 * s.recoil;
        for (const { limb, side, string } of arms) {
          limb.rotation.y = -side * s.angle;
          string.position.set(side * s.x, Y.rail, s.z);
          v.set(0, Y.rail, s.nock).sub(string.position);
          string.scale.y = v.length();
          string.quaternion.setFromUnitVectors(up, v.normalize());
        }
        drum.rotation.x = s.drum;
        latch.rotation.x = 1.35 * (1 - s.catch) - 0.18;
        const fall = 1 - s.feed;
        // A concealed spare rests below the floor until the latch
        // engages, then slides over the breech from the service tray.
        shaft.visible = s.shaft;
        shaft.position.set(0.424 * fall, Y.rail + 0.357 * fall, Y.point - 0.215 * fall);
        shaft.rotation.z = fall * 0.837;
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
    function battery(kind, tier = 1, load = 0) {
      const f = new Form();
      plinth(f, kind, tier);
      const root = f.bake(),
        swivel = new T.Group(),
        head = new T.Group();
      root.add(swivel);
      swivel.position.y = W.winch.axle;
      swivel.add(head);
      const cycle = [ballista, lens, cannon, bell][kind](head, tier, load);
      if (!kind) root.userData.carriage = head;
      // Sample the swivel before recoil, at the firing angle of this shot.
      const muzzle = new T.Object3D();
      muzzle.position.set(
        0,
        [W.winch.rail, 0.709, 0.106 + 1.32 * Math.sin(0.209), 0.296][kind],
        [W.winch.point, 0, 1.32 * Math.cos(0.209), 0][kind],
      );
      if (!kind) head.add(muzzle);
      else swivel.add(muzzle);
      root.userData.muzzle = (angle, point) => {
        swivel.rotation.y = angle;
        return muzzle.getWorldPosition(point);
      };
      root.userData.advance = (t, gate) => {
        const kick = (gate?.kick || 0) / 0.28;
        swivel.rotation.y = gate?.angle ?? 0;
        swivel.rotation.z = kind === 0 ? 0 : (gate?.flash || 0) * Math.sin(t * 44) * 0.27;
        cycle(t, kick, Math.max(0, 1 - (gate?.clock || 0) / W.engines[kind].period), gate);
      };
      root.userData.advance(0);
      return root;
    }
    // A screen-door cutaway keeps the gun and its launch point in place,
    // and doesn't require sorting transparent metal over the deck or actors.
    function cutaway(live, occupied = false) {
      const shaded = new Map(),
        fade = { value: 0 },
        glows = [];
      live.traverse((part) => {
        if (part.isSprite) {
          glows.push([part.material, part.material.opacity]);
          return;
        }
        if (!part.isMesh) return;
        // Manned gates already fade as one assembly when an actor
        // crosses behind them. Do not drill a second scenery cutaway
        // into a soldier or leave its timber supports floating in F3.
        if (occupied) part.userData.ownShutter = true;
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
          model = battery(kind, tier, gate.ammo);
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
        const crew = Art.parapet.install(live, g.siege.muster?.lanes[gate.id], W.setback);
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
          crew,
          shutter,
          fadeFence: cutaway(shutter, !!crew),
          fade: cutaway(live, !!crew),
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
          site.crew?.(g.time);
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
    return { battery, defenses, floodgate, quarrel, fixture, mooring };
  })(),
);
