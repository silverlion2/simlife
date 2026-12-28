"use strict";
// Only the borough ledger creates wheat and bread. A stall, a handcart
// and a worker are three views of that shift, never three inventories.
Art.harvest = (() => {
  const { T, Form, pi, tile, alloy, lit } = Art;
  const P = Art.parcels,
    B = FrostBorough;
  function output(l) {
    const kind = l?.t?.k === 4 ? 0 : l?.t?.k === 5 ? 1 : -1;
    const batch =
      kind >= 0 && l.open && l.team > 0 && !B.danger(l.t) && l.production?.find((p) => p.kind === kind);
    return { kind, amount: batch?.amount || 0 };
  }

  const { sin, cos, min, max, floor, sqrt } = Math;
  const both = [-1, 1];
  const oak = tile(0, 0x7b4024),
    pine = tile(0, 0xd9a96a),
    board = tile(0, 0xac6d36);
  const iron = alloy(0x4b4841),
    brass = alloy(0xcb8a40);
  const V = () => new T.Vector3();
  const phase = (x) => (1 - cos(x)) * 0.5;
  function mount(parent, f, name) {
    const part = f.bake();
    part.name = name;
    parent.add(part);
    return part;
  }

  // Baskets are the loaves from this shift on their way to the public
  // store, one identical three-loaf pannier per whole batch. They do not
  // claim that any food survived the subsequent round of deliveries.
  function bakery(f, n, fine) {
    for (let j = 0; j < 3; j++) {
      const x = 1.32 + 0.664 * j;
      if (j * 3 < n) Art.storehouse.goods(f, 1, x, 0.881, 1.283, 0.956, fine);
      else {
        for (let k = -1; k <= 1; k++) f.box(pine, x, 0.901, 1.259 + 0.161 * k, 0.628, 0.04, 0.153);
        for (const d of both) f.box(oak, x + 0.283 * d, 0.934, 1.259, 0.033, 0.033, 0.499);
      }
    }
    if (!n) {
      // A crossed pair of cooling peels and the closed hatch are visible
      // from above and at eye level, including when there is no wheat.
      for (let i = 0; i < 7; i++)
        f.box(i % 2 ? oak : board, 1.142 + i * 0.277, 1.297, 1.095, 0.269, 0.777, 0.067);
      for (const h of [0.994, 1.604]) f.box(iron, 1.969, h, 1.141, 1.94, 0.048, 0.033);
      for (const d of both) {
        const z = 1.211 + 0.041 * d;
        f.beam(pine, [1.967 - 0.607 * d, 0.953, z], [1.967 + 0.385 * d, 1.523, z], 0.055);
        f.box(pine, 1.967 + 0.463 * d, 1.56, z, 0.307, 0.174, 0.044, 0, 0, 0.523 * d);
        f.rod(brass, 1.967 - 0.527 * d, 1.004, z + 0.03, 0.046, 0.035, 0.046, pi / 2);
      }
      return;
    }
    // Kneading board and its grounded trestle. Leave the passage in
    // front of the shop door clear all the way to the oven.
    for (const z of [1.056, 1.484]) {
      f.box(oak, 0.414, 0.455, z, 0.096, 0.802, 0.093);
      f.beam(board, [0.409, 0.421, z], [0.818, 0.84, z], 0.065);
      f.box(board, 0.66, 0.795, z, 0.623, 0.062, 0.075);
    }
    f.box(pine, 0.64, 0.852, 1.272, 0.681, 0.084, 0.62);
    f.box(board, 0.646, 0.882, 0.956, 0.674, 0.095, 0.018);
    f.orb(0xffdd98, 0.579, 0.916, 1.267, 0.386, 0.083, 0.308);
    if (fine) {
      const dust = Art.random(772);
      for (let i = 0; i < 48; i++)
        f.rock(
          0xffebb0,
          0.37 + dust() * 0.518,
          0.896,
          1.013 + dust() * 0.498,
          0.007 + 0.015 * dust(),
          0.007 + 0.006 * dust(),
          0.005 + 0.013 * dust(),
        );
    }
  }
  function field(f, n, fine) {
    // Bundles are tied at the open gate. Any fraction that failed
    // to fit under the public cap stays out of this display.
    const count = min(n, 12);
    for (let j = 0; j < count; j++) {
      const x = -3.164 + (j % 4) * 0.426,
        z = 0.169 + floor(j / 4) * 0.429;
      const h = 0.58 + 0.061 * cos(4 * j);
      f.turn(
        j % 2 ? 0xbf8144 : 0xd8a968,
        x,
        0.068,
        z,
        [
          [0, 0.17],
          [0.17, 0.185],
          [h * 0.79, 0.156],
          [h, 0.069],
          [h + 0.054, 0.124],
          [h + 0.056, 0],
        ],
        0.956,
        fine ? 10 : 6,
      );
      f.rod(oak, x, h + 0.055, z, 0.18, 0.043, 0.169);
      if (!fine) continue;
      for (let k = 0; k < 11; k++) {
        const a = (k * pi * 2) / 11,
          u = sin(a),
          v = cos(a);
        f.beam(
          0xf5cf71,
          [x + u * 0.079, h + 0.059, z + v * 0.079],
          [x + u * 0.137, h + 0.177 + 0.035 * sin(k * 7), z + v * 0.137],
          0.026,
          0.014,
        );
      }
      for (const d of both)
        f.sweep(
          0x9b6735,
          [
            [x + d * 0.077, 0.08, z + 0.144, 0.008],
            [x + d * 0.083, 0.222, z + 0.159, 0.007],
            [x + d * 0.068, h * 0.79 + 0.048, z + 0.143, 0.007],
            [x + d * 0.025, h + 0.066, z + 0.064, 0.006],
          ],
          5,
        );
      f.rod(board, x, h * 0.49 + 0.062, z, 0.378, 0.047, 0.36);
      f.box(0xf0d594, x, h * 0.49 + 0.05, z + 0.183, 0.087, 0.103, 0.015, 0, 0, -0.274);
    }
    if (n) {
      const extra = Art.random(1223);
      for (let j = 0; j < (fine ? 49 : 16); j++) {
        const x = -2.372 + 0.296 * extra(),
          z = 1.377 + 1.711 * extra();
        const h = 0.718 + 0.179 * extra();
        f.sweep(
          j % 4 ? 0xddac48 : 0xadbc4b,
          [
            [x, 0.092, z, 0.012],
            [x - 0.047, h * 0.67, z - 0.019, 0.009],
            [x + 0.021, h - 0.121, z, 0.011],
            [x + 0.034, h - 0.073, z + 0.017, 0.022],
            [x + 0.053, h, z + 0.036, 0.003],
          ],
          4,
        );
      }
      return;
    }
    // The empty binding rack rests by the mill, without cut sacks.
    for (const x of [-3.185, -2.539]) {
      for (const d of both) f.beam(oak, [x, 0.068, 0.489 + d * 0.239], [x, 0.776, 0.489 - d * 0.064], 0.064);
    }
    f.box(board, -2.86, 0.649, 0.49, 1.084, 0.074, 0.089);
    for (const d of both) f.box(pine, -2.86, 0.219, 0.49 + d * 0.201, 1.021, 0.039, 0.083);
  }
  function baker(root) {
    const tool = new Form(),
      flakes = new Form();
    tool.rod(board, 0, 0, 0, 0.113, 0.356, 0.113, pi / 2);
    for (const d of both) {
      tool.rod(pine, 0, 0, d * 0.225, 0.044, 0.113, 0.044, pi / 2);
      tool.rod(brass, 0, 0, d * 0.19, 0.061, 0.018, 0.061, pi / 2);
      tool.rod(oak, 0, 0, d * 0.165, 0.114, 0.017, 0.114, pi / 2);
      tool.rod(board, 0, 0, d * 0.28, 0.053, 0.022, 0.053, pi / 2);
    }
    const pin = mount(root, tool, "擀面杖");
    const glow = Art.halo(0xff681e, 1.878, 0.431);
    glow.position.set(-1.991, 0.859, 0.953);
    root.add(glow);
    for (let i = 0; i < 11; i++) {
      const d = sin(i * 3.782);
      flakes.rock(
        lit(i % 3 ? 0xff9a28 : 0xffe27a),
        d * 0.409,
        0.088 + 0.032 * d + 0.038 * i,
        0,
        0.017,
        0.029,
        0.016,
      );
    }
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.114,
        h = 0.442 + 0.121 * sin(j * 5.277);
      flakes.sweep(
        lit(j % 2 ? 0xffb541 : 0xff6b0b),
        [
          [x, 0.041, 0, 0.04],
          [x + 0.021, 0.197, -0.03, 0.056],
          [x - 0.018, h * 0.77, -0.057, 0.023],
          [x + 0.033, h, -0.068, 0.001],
        ],
        6,
      );
    }
    const ash = mount(root, flakes, "窑火");
    return (clock, a, b) => {
      const t = clock * 3.239;
      const knead = phase(t),
        ease = phase(t * 0.143);
      const turn = phase(t * 0.241);
      const shift = 0.427 + 0.197 * knead;
      pin.position.set(shift, 0.987 + 0.022 * sin(pi * knead), 1.284 + 0.009 * sin(t * 0.753));
      pin.rotation.z = (0.539 - shift) / 0.056;
      a.copy(pin.position);
      b.copy(pin.position);
      a.z += 0.228;
      b.z -= 0.228;
      const pulse = phase(clock * 6.826) + phase(clock * 13.877) * 0.28;
      glow.material.opacity = 0.287 + 0.174 * pulse;
      ash.position.set(-1.991, 0.433 + 0.021 * pulse, 0.788);
      ash.scale.set(0.931 + 0.05 * pulse, 0.861 + 0.48 * pulse, 0.92);
      return [0.253 + 0.145 * knead, 0.045 - 0.124 * turn, 0.387 - 0.65 * ease, -0.622 * ease];
    };
  }
  function reaper(root) {
    const sickle = new Form(),
      steel = alloy(0xd4ddd9),
      straw = new Form();
    sickle.rod(oak, 0, -0.086, 0, 0.041, 0.391, 0.041);
    for (const y of [-0.266, -0.17, 0.082]) sickle.rod(brass, 0, y, 0, 0.047, 0.026, 0.047);
    const edge = (i, r) => [0.164 - r * cos(i), -0.274 - r * sin(i), 0.029 + 0.059 * sin(i)];
    for (let j = 0; j < 19; j++) {
      const a = j * 0.193,
        b = a + 0.193,
        width = 0.039 * (1 - j / 19) + 0.009;
      const face = [edge(a, 0.172), edge(a, 0.172 - width), edge(b, 0.172 - width + 0.002), edge(b, 0.172)];
      sickle.face(steel, face);
      sickle.face(steel, face.reverse());
      sickle.beam(iron, edge(a, 0.172), edge(b, 0.172), 0.009);
    }
    for (let j = 0; j < 12; j++) {
      const x = 0.129 * sin(j * 1.77),
        z = 0.094 * cos(j * 1.77);
      const h = 0.311 + 0.084 * sin(j * 2.223);
      straw.sweep(
        j % 3 ? 0xeebb57 : 0xe19236,
        [
          [-x * 0.461, -0.239, -z * 0.473, 0.006],
          [x * 0.14, -0.024, z * 0.145, 0.007],
          [x, h - 0.097, z, 0.009],
          [x * 1.018, h - 0.061, z, 0.017],
          [x * 1.25, h, z, 0.002],
        ],
        5,
      );
    }
    const knife = mount(root, sickle, "收割镰"),
      ears = mount(root, straw, "麦束");
    return (clock, a, b) => {
      const phaseA = clock * 2.317;
      const reach = phase(phaseA);
      const cross = sin(phaseA) * (0.5 + reach * 0.5);
      a.set(-2.586 + 0.193 * reach + 0.117 * cross, 1.194 - 0.144 * reach, 2.651 + 0.188 * cross);
      b.set(-2.494 + 0.164 * reach, 1.334 - 0.251 * reach, 2.25 + 0.069 * cross);
      knife.position.copy(a);
      knife.rotation.set(0.25 * cross, 1.412 - 0.618 * cross, 0.147 - 0.265 * reach);
      ears.position.copy(b);
      ears.rotation.set(-0.184 + 0.193 * reach, 0.281 * cross, 0.295 - 0.672 * reach);
      return [0.102 + 0.288 * reach, -0.381 * cross, 0.271 - 0.164 * reach, 0.316 * cross];
    };
  }

  // Tuck the lower coat back towards its standing silhouette as the
  // torso hinges at the waist. Keep the articulated source unmodified
  // outside this character, and avoid integrating cloth drift over time.
  function apron(actor) {
    const body = actor.userData.coat;
    const panels = [];
    for (const { joint, p, n } of actor.userData.hitSurface.parts) {
      if (joint !== body) continue;
      const ids = [];
      for (let i = 1; i < p.length; i += 3) if (p[i] < 0.982) ids.push(i - 1);
      if (ids.length) panels.push({ p, n, ids, cloth: p.slice(), normal: n.slice() });
    }
    const inv = new T.Matrix4(),
      rot = new T.Quaternion(),
      base = V(),
      end = V();
    return (time) => {
      inv.copy(body.matrix).invert();
      rot.copy(body.quaternion).invert();
      const sway = 0.014 * sin(time * 3.239 - 0.457);
      for (const { p, n, ids, cloth, normal } of panels) {
        for (const i of ids) {
          base.fromArray(cloth, i);
          const w = min(1, (0.982 - base.y) * 2.427);
          const weight = w * (2 - w);
          end.copy(base).applyMatrix4(inv);
          end.z += sway;
          base.lerp(end, weight).toArray(p, i);
          base.fromArray(normal, i);
          end.copy(base).applyQuaternion(rot);
          base.lerp(end, weight).normalize().toArray(n, i);
        }
      }
    };
  }

  // Both hands follow their tool in parcel space. Re-solve shoulders
  // after applying the weight shift around the hips. The rooted boots
  // never slide or cross the gate of the workshop.
  function artisan(kind, near) {
    const bakery = kind === 1,
      root = new T.Group();
    root.name = bakery ? "揉面台" : "收割台";
    const style = bakery
      ? [Art.complexion(0xdba072), 0x6b3e27, 0xd5b47e, 0x933d25, 0xcf924f, 0x4a271d, 0x57311f, 0.949, 0.968]
      : [Art.complexion(0xb47b4a), 0x462c21, 0xb99253, 0x38654f, 0xe7bb5e, 0x452723, 0x374c39, 0.964, 0.963];
    const actor = Art.neighbor(bakery ? 1 : 4, style, near, false);
    actor.name = bakery ? "面包师" : "收麦人";
    actor.position.set(bakery ? 0.028 : -2.834, 0.057, bakery ? 1.419 : 2.449);
    actor.rotation.y = bakery ? 1.759 : 1.599;
    if (near) actor.add(Art.shadow(0.996, 0.729, 0.762));
    root.add(actor);
    if (!bakery) {
      const hat = new Form();
      hat.turn(
        0xc2914b,
        0,
        0.109,
        -0.004,
        [
          [0, 0.324],
          [0.021, 0.333],
          [0.059, 0.16],
          [0.159, 0.124],
          [0.199, 0],
        ],
        1,
        22,
      );
      hat.rod(0x945b29, 0, 0.169, -0.004, 0.328, 0.042, 0.328);
      for (let j = 0; j < 4; j++)
        hat.hoop(0xebb565, 0, 0.146 + j * 0.007, -0.004, 0.288 - j * 0.029, 0.004, pi / 2, 0, 0, 22);
      mount(actor.userData.expression.head, hat, "草笠");
    }
    const hands = [V(), V()],
      pose = bakery ? baker(root) : reaper(root);
    const drape = apron(actor);
    const transform = new T.Matrix4(),
      goal = V(),
      reach = V(),
      pole = V(),
      elbow = V();
    const base = V(),
      axis = V(),
      palm = V().set(0, -0.328, 0.012),
      hinge = V().set(0, Art.neighbor.hip, 0);
    const inverse = new T.Quaternion(),
      q = new T.Quaternion();
    actor.userData.serve = (arms, body, head, t) => {
      const [bend, turn, look, glance] = pose(t, hands[0], hands[1]);
      body.rotation.set(bend, turn, 0.023 * sin(3.671 * t), "YXZ");
      body.position.copy(hinge).applyQuaternion(body.quaternion).multiplyScalar(-1).add(hinge);
      head.rotation.set(look, glance, -body.rotation.z * 0.58, "YXZ");
      actor.updateMatrix();
      body.parent.updateMatrix();
      body.updateMatrix();
      drape(t);
      transform.copy(actor.matrix).multiply(body.parent.matrix).multiply(body.matrix).invert();
      for (let i = 0; i < 2; i++) {
        const { arm, hand } = arms[i];
        goal.copy(hands[i]).applyMatrix4(transform);
        const a = hand.position.length(),
          b = palm.length();
        reach.subVectors(goal, arm.position);
        const length = max(0.0001, reach.length());
        reach.multiplyScalar(1 / length);
        const run = min(a, max(-a, (length * length + a * a - b * b) / (2 * length)));
        pole
          .set(both[i] * 0.69, -0.73, -0.744)
          .projectOnPlane(reach)
          .normalize();
        elbow
          .copy(reach)
          .multiplyScalar(run)
          .addScaledVector(pole, sqrt(max(0, a * a - run * run)));
        arm.quaternion.setFromUnitVectors(base.copy(hand.position).normalize(), axis.copy(elbow).normalize());
        axis.subVectors(goal, arm.position).sub(elbow).normalize();
        q.setFromUnitVectors(base.copy(palm).normalize(), axis);
        hand.quaternion.copy(q).premultiply(inverse.copy(arm.quaternion).invert());
      }
    };
    return { root, near, pose: (clock) => actor.userData.stride(clock, 0, 0) };
  }
  // Far stalls share the same mesh. Keep one working rig per trade in
  // view. The close rig stays resident during the visit and the moving
  // handcarts keep their own priority and road budget.
  function create(root) {
    let batch = null,
      stamp = "",
      focus = -1,
      low = false;
    const records = [],
      workers = [null, null],
      point = V();
    function update(work, at, veil, cheap) {
      focus = at;
      low = cheap;
      const rows = [];
      for (const l of work.stages) {
        if ((l.t.k !== 4 && l.t.k !== 5) || veil?.has(l.at)) continue;
        const { kind, amount } = output(l);
        rows.push({ t: l.t, at: l.at, kind, amount, ...P.center(l.t) });
      }
      const key = rows.map((q) => [q.at, q.t.r, q.kind, q.amount].join(".")).join("/");
      if (key === stamp) return;
      stamp = key;
      records.length = 0;
      for (const person of workers) if (person) person.root.visible = false;
      if (batch) Art.release(batch);
      batch = null;
      if (!rows.length) return;
      const all = new Form(),
        fine = !cheap || rows.length <= 8;
      for (const q of rows) {
        const lot = new Form();
        if (q.kind) bakery(lot, q.amount, fine);
        else field(lot, q.amount, fine);
        P.counter(all, q.t, lot, q.kind && q.amount);
        if (q.amount) records.push(q);
      }
      batch = mount(root, all, "南堤今夜出货");
      batch.position.y = -0.012;
      batch.userData.sites = rows;
    }
    function advance(time, cam, visitor) {
      if (!records.length) return;
      for (let k = 0; k < 2; k++) {
        let who = workers[k],
          selected = null,
          best = Infinity,
          d = 0;
        for (const q of records) {
          if (q.kind !== k) continue;
          const close = visitor && visitor.frontage === q.at;
          if (!close && cam?.isCamera) {
            point.set(q.x, P.worldY + 1, q.z).project(cam);
            if (Math.abs(point.x) > 1.51 || Math.abs(point.y) > 1.48 || point.z > 1) continue;
          }
          const gap = visitor ? Math.hypot(q.x - visitor.x, q.z - visitor.z) : 0;
          if (gap > (low ? 23 : 37)) continue;
          const score = close ? -100 : focus === q.at ? -69 : visitor ? gap : point.lengthSq();
          if (score < best) {
            selected = q;
            best = score;
            d = gap;
          }
        }
        if (!selected) {
          if (who) who.root.visible = false;
          continue;
        }
        const near = !!visitor && d < (who?.near ? 13.4 : 9.7);
        if (!who || who.near !== near) {
          if (who) Art.release(who.root);
          who = workers[k] = artisan(k, near);
          root.add(who.root);
        }
        const obj = who.root;
        obj.visible = true;
        obj.position.set(selected.x, 0, selected.z);
        obj.rotation.y = selected.t.r * pi * 0.5;
        obj.userData.site = selected.at;
        const tick = floor(time * (near ? (low ? 22 : 51) : low ? 7 : 14));
        if (who.tick !== tick) {
          who.tick = tick;
          who.pose(time);
        }
      }
    }
    return { update, advance };
  }
  // The same small sack travels through the year. A large harvest
  // uses a second removable shelf, not sacks scaled to fit the deck.
  // Coordinate origins match the lathing of the handcart in traffic.js.
  function rack(kind, amount) {
    const packed = [];
    for (let i = 0; i < amount; i++) {
      if (kind === 1) {
        // Three long loaves, two rows of six shorter ones, or a third
        // row resting in the saddle between the first two.
        const long = amount === 3,
          high = i >= 6,
          ry = long ? 0.106 : 0.08;
        packed.push({
          x: ((i % 3) - 1) * 0.169,
          y: 0.467 + ry + (high ? 0.1368 : 0),
          z: 0.059 + (long || high ? 0 : i < 3 ? -0.155 : 0.155),
          rx: 0.079,
          ry,
          rz: long ? 0.271 : 0.149,
        });
      } else {
        const tier = floor(i / 6),
          n = min(6, amount - tier * 6);
        const row = floor((i % 6) / 2),
          rows = Math.ceil(n / 2);
        const x = n % 2 && row === rows - 1 ? 0 : i % 2 ? 0.14 : -0.14;
        packed.push({
          x,
          y: tier ? 0.764 : 0.438,
          z: 0.056 + (row - (rows - 1) * 0.5) * 0.244,
          rx: 0.124,
          rz: 0.109,
          high: tier > 0,
          open: i === amount - 1,
        });
      }
    }
    return packed;
  }
  function grainSack(f, q, fine, index) {
    const { x, y, z, open } = q;
    const cloth = Art.pelt([0xc89b5f, 0xb18a58, 0xcfac75][index % 3]);
    const weave = Art.pelt(0xdebf82);
    const cuts = fine ? 14 : 8;
    f.turn(
      cloth,
      x,
      y,
      z,
      [
        [0, 0.096],
        [0.054, 0.124],
        [0.163, 0.119],
        [0.208, open ? 0.107 : 0.085],
        [0.235, open ? 0.102 : 0.036],
        [0.252, open ? 0.108 : 0.052],
      ],
      0.879,
      cuts,
    );
    if (fine) {
      for (const d of both) {
        f.sweep(
          0x825435,
          [
            [x + d * 0.071, y + 0.015, z + 0.067, 0.004],
            [x + d * 0.091, y + 0.056, z + 0.074, 0.004],
            [x + d * 0.087, y + 0.166, z + 0.073, 0.003],
            [x + d * (open ? 0.079 : 0.063), y + 0.21, z + (open ? 0.064 : 0.049), 0.004],
          ],
          4,
        );
      }
      f.rod(0x915328, x, y + 0.117, z, 0.246, 0.032, 0.217);
      f.box(0xf2c57b, x, y + 0.128, z + 0.108, 0.042, 0.063, 0.009, 0, 0, 0.137);
      f.rod(0x974119, x, y + 0.138, z + 0.116, 0.023, 0.007, 0.021, pi / 2);
    }
    if (!open) {
      f.turn(
        weave,
        x,
        y + 0.243,
        z,
        [
          [0, 0.046],
          [0.022, 0.074],
          [0.033, 0.062],
          [0.017, 0.021],
          [0.016, 0],
        ],
        0.782,
        cuts,
      );
      f.rod(oak, x, y + 0.229, z, 0.112, 0.017, 0.101);
      if (fine) {
        f.hoop(0xc5954f, x, y + 0.236, z, 0.051, 0.007, pi / 2, 0, 0, 12);
        f.sweep(
          0x764627,
          [
            [x, y + 0.232, z + 0.044, 0.006],
            [x - 0.016, y + 0.201, z + 0.087, 0.006],
            [x + 0.012, y + 0.177, z + 0.119, 0.006],
            [x + 0.032, y + 0.121, z + 0.114, 0.005],
          ],
          5,
        );
      }
      return;
    }
    f.turn(
      weave,
      x,
      y + 0.239,
      z,
      [
        [0, 0.107],
        [0.025, 0.108],
        [0.029, 0.088],
        [0.012, 0.084],
      ],
      0.89,
      cuts,
    );
    f.turn(
      0xc88932,
      x,
      y + 0.254,
      z,
      [
        [0, 0.087],
        [0.022, 0.068],
        [0.033, 0],
      ],
      0.873,
      cuts,
    );
    const seed = Art.random(2381);
    if (fine)
      for (let j = 0; j < 24; j++) {
        const a = j * 2.388,
          r = 0.012 + seed() * 0.063;
        f.rock(
          j % 3 ? 0xe3b24a : 0xffd36e,
          x + r * sin(a),
          y + 0.289 - r * 0.233,
          z + r * 0.87 * cos(a),
          0.014,
          0.009,
          0.021,
          0.108,
          a,
        );
      }
    for (let j = -1; j <= 1; j++) {
      const stem = (r, side = 0) => [
        x + j * (0.019 + 0.057 * r) + side,
        y + 0.265 + r * (j ? 0.133 : 0.156),
        z - j * 0.021,
      ];
      f.beam(0xf3c66d, stem(0), stem(1.048), 0.005);
      for (let k = 0; k < (fine ? 7 : 4); k++) {
        const d = k % 2 ? 1 : -1;
        f.beam(
          k % 3 ? 0xd79c35 : 0xffdc73,
          stem(0.429 + 0.076 * k),
          stem(0.57 + 0.076 * k, d * 0.016),
          0.009,
          0.015,
        );
      }
    }
  }
  // Knife marks cut into the crown. The upper three loaves rest across
  // the lower rows. Flour and toasted lips follow the same curved surface
  // instead of clipping through a loaf when the axle pitches.
  function loaf(f, q, fine, index) {
    const { x, y, z, rx, ry, rz } = q;
    const slices = fine ? 16 : 10,
      steps = fine ? 27 : 11;
    const flour = Art.random(7514 + index),
      p = V(),
      n = V();
    const b = f.start(0xbe682e),
      start = b.p.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = (2 * i) / steps - 1,
        r = sqrt(max(0, 1 - t * t));
      for (let j = 0; j < slices; j++) {
        const theta = (2 * pi * j) / slices,
          side = sin(theta),
          h = cos(theta);
        const u = t + 0.139 * side * r;
        const cut = Math.min(Math.abs(u - 0.49), Math.abs(u), Math.abs(u + 0.49));
        const crown = max(0, (h - 0.448) * 1.8);
        const score = crown * max(0, 1 - cut / 0.097);
        const lip = score > 0 && score < 0.323;
        p.set(x + side * r * rx, y + h * r * ry - 0.015 * score, z + t * rz);
        n.set((side * r) / rx, (h * r) / ry, t / rz).normalize();
        const heat = h * r + flour() * 0.123 + (index % 3) * 0.041;
        const color =
          score >= 0.324
            ? 0xffda8b
            : lip
              ? 0x8a3412
              : heat > 0.985
                ? 0xeab064
                : heat > 0.688
                  ? 0xd88736
                  : heat > 0.357
                    ? 0xba5a20
                    : 0x8d3913;
        f.start(color);
        f.vertex(b, p, n, j / slices, i / steps, 0.895 + 0.215 * flour());
        if (i) {
          const l = start + i * slices + j,
            m = start + i * slices + ((j + 1) % slices);
          if (i > 1) b.idx.push(l - slices, l, m - slices);
          if (i < steps) b.idx.push(m - slices, l, m);
        }
      }
    }
  }
  function load(f, kind, amount, fine) {
    const packed = rack(kind, amount);
    if (kind === 1) {
      for (const d of both) {
        const x = 0.282 * d;
        f.sweep(
          Art.hide(0xb98244),
          [
            [x, 0.538, -0.177, 0.012],
            [x, 0.716, -0.126, 0.012],
            [x, 0.756, -0.056, 0.015],
            [x, 0.756, 0.177, 0.015],
            [x, 0.708, 0.247, 0.012],
            [x, 0.54, 0.298, 0.012],
          ],
          fine ? 9 : 6,
        );
        f.rod(oak, x, 0.756, 0.059, 0.037, 0.171, 0.037, pi / 2);
      }
      packed.forEach((q, i) => loaf(f, q, fine, i));
    } else {
      if (amount > 6) {
        for (let i = 0; i < 5; i++)
          f.box(i % 2 ? board : pine, 0, 0.746, 0.056 + (i - 2) * 0.147, 0.612, 0.036, 0.144);
        for (const d of both) {
          f.box(iron, 0.295 * d, 0.774, 0.056, 0.024, 0.053, 0.742);
          for (const s of both) {
            f.box(oak, 0.292 * d, 0.59, 0.056 + 0.319 * s, 0.046, 0.283, 0.051);
            f.rod(brass, 0.316 * d, 0.696, 0.056 + 0.319 * s, 0.025, 0.009, 0.025, 0, 0, pi / 2);
          }
        }
      }
      packed.forEach((q, i) => grainSack(f, q, fine, i));
    }
  }
  return { output, create, rack, load };
})();
