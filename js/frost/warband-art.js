"use strict";
// The standard, hand signal and troop insignia are attached to the
// skinned soldiers' actual joints. Ground marks only read the fixed
// bearings, distances and timings committed by the encounter model.
FrostFX.warband = (() => {
  const { T, Form, alloy, lit } = Art;
  const { Strokes } = FrostFX;
  const { min, max, sin, cos, abs, PI } = Math;
  const clamp = (u) => min(1, max(0, u));
  const smooth = (u) => clamp(u) ** 2 * (3 - 2 * clamp(u));
  const dress = new WeakMap();
  const palette = [
    { dye: "#17473a", hem: "#df994c", thread: "#ffe5a2", metal: 0xdaa05f, light: 0xc1ff69 },
    { dye: "#801d20", hem: "#e88b2b", thread: "#fff4b5", metal: 0xe08846, light: 0xff9a34 },
    { dye: "#1a3164", hem: "#6ac8dc", thread: "#e6ffff", metal: 0x9ecce6, light: 0x96f7ff },
  ];
  // Stitched devices: barbed antlers, a smith's tongs and two ice
  // lances. Horizontal and vertical threads take alternating light.
  function damask(zone) {
    const { dye, hem, thread } = palette[zone];
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 256;
    const a = c.getContext("2d");
    a.fillStyle = dye;
    a.fillRect(0, 0, c.width, c.height);
    function stitch(color, weight, ...p) {
      a.lineWidth = weight;
      a.strokeStyle = color;
      a.beginPath();
      for (const [x, y] of p) a.lineTo(x, y);
      a.stroke();
    }
    a.translate(96, 0);
    a.strokeStyle = hem;
    a.lineWidth = 9;
    a.strokeRect(-90, 4, 180, 247);
    a.lineWidth = 2;
    a.strokeStyle = thread;
    a.strokeRect(-82, 13, 164, 228);
    for (const side of [1, -1]) {
      a.save();
      a.scale(side, 1);
      for (let i = 0; i < 11; i++) {
        const y = 21 + i * 20;
        stitch(hem, 3, [66, y], [77, y + 7], [66, y + 14]);
        stitch(thread, 2, [71, y + 3], [71, y + 7]);
      }
      stitch(hem, 7, [0, 48], [19, 26], [56, 26], [56, 46]);
      stitch(hem, 6, [0, 189], [38, 217], [55, 202]);
      if (zone === 0) {
        stitch(thread, 12, [0, 165], [17, 120], [43, 95], [45, 55]);
        stitch(hem, 6, [14, 120], [12, 87], [21, 64]);
        stitch(thread, 7, [41, 101], [56, 85]);
        stitch(thread, 5, [35, 113], [56, 114]);
        stitch(hem, 8, [0, 177], [39, 139], [52, 141]);
      } else if (zone === 1) {
        stitch(thread, 14, [0, 91], [26, 91], [51, 73], [51, 109], [0, 109]);
        stitch(hem, 8, [0, 66], [13, 53], [18, 73]);
        stitch(thread, 11, [10, 107], [10, 163], [0, 172]);
        stitch(hem, 8, [21, 132], [47, 132], [24, 156]);
      } else {
        stitch(thread, 9, [37, 168], [-34, 83]);
        stitch(hem, 7, [24, 88], [49, 55], [48, 97], [24, 88]);
        stitch(thread, 5, [13, 78], [47, 105]);
        stitch(hem, 7, [0, 177], [0, 138]);
      }
      a.restore();
    }
    for (let i = 0; i < 256; i += 2) {
      a.fillStyle = i % 4 ? "#fef3d616" : "#06041528";
      a.fillRect(-96, i, 192, 1);
      a.fillStyle = "#08020915";
      a.fillRect(i - 96, 0, 1, 256);
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  function textile(zone) {
    const nx = 16,
      ny = 19;
    const geometry = new T.PlaneGeometry(1, 1, nx, ny);
    const mat = new T.MeshPhongMaterial({
      side: T.DoubleSide,
      map: damask(zone),
      shininess: 11,
      specular: 0x26201b,
    });
    const sheet = new T.Mesh(geometry, mat);
    sheet.name = "Embroidered signal cloth";
    sheet.castShadow = true;
    const a = geometry.attributes.position;
    a.setUsage(T.DynamicDrawUsage);
    geometry.boundingSphere = new T.Sphere(new T.Vector3(0, -0.54, -0.36), 1.53);
    function move(t, raised, velocity) {
      const pressure = 0.063 + 0.075 * raised + 0.27 * velocity;
      for (let i = 0; i <= nx; i++) {
        const x = 2 * (i / nx) - 1;
        const cut = zone === 0 ? 0.213 * (1 - abs(x)) : zone === 1 ? 0.145 * abs(x) : 0.061 * (i % 3);
        const length = 1.207 - cut;
        let y = 0,
          z = 0;
        for (let j = 0; j <= ny; j++) {
          const v = j / ny;
          // Preserve the hanging length as gusts bend each vertical
          // thread. The upper row stays tied to its eyelets.
          if (j > 0) {
            const curl = sin(5.97 * t - 8.1 * v + 1.542 * x);
            const fold = sin(8.83 * x + 0.64 * sin(4.18 * t - 5 * v));
            const angle = pressure + v * (0.21 + 0.19 * curl) + 0.103 * fold + 0.117 * curl;
            y -= (length * cos(angle)) / ny;
            z -= (length * sin(angle)) / ny;
          }
          a.setXYZ(i + j * (nx + 1), x * 0.484 + 0.081 * v * v * sin(t * 3.52 - v * 3), y, z);
        }
      }
      a.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    return { sheet, move };
  }
  // Both command marks are stamped from the same die. Keep the
  // locket fittings inside the span of the old shoulder tether.
  const blued = alloy(0x352c2a),
    inlay = alloy(0xb3895f),
    cutEdge = alloy(0xf2cc8d);
  const { pin } = Art.hostArmor;
  function hammer(f, sign, x, y, k, brass) {
    // Chamfer both striking faces. The rear die is visible through
    // the reverse of the standard when the wearer turns to run.
    const jaw = [
      [0.096, 0.04],
      [0.161, 0.009],
      [0.224, 0.012],
      [0.246, 0.036],
      [0.246, 0.147],
      [0.221, 0.174],
      [0.173, 0.163],
      [0.096, 0.107],
    ];
    const foot = sign === 1 ? jaw : jaw.reverse();
    const at = ([a, b], q, z) => [
      x + sign * (0.179 + (a - 0.179) * q) * k,
      y + (0.08 + (b - 0.08) * q) * k,
      z * k,
    ];
    f.sweep(
      blued,
      [
        [x, y + 0.073 * k, 0, 0.053 * k],
        [x + sign * 0.146 * k, y + 0.073 * k, 0, 0.048 * k],
      ],
      7,
    );
    f.sweep(
      brass,
      [
        [x + sign * 0.062 * k, y + 0.073 * k, 0, 0.059 * k],
        [x + sign * 0.086 * k, y + 0.073 * k, 0, 0.055 * k],
      ],
      7,
    );
    for (let i = 0; i < foot.length; i++) {
      const a = foot[i],
        b = foot[(i + 1) % foot.length];
      f.face(
        blued,
        [at(b, 1, 0.039), at(a, 1, 0.039), at(a, 1, -0.039), at(b, 1, -0.039)],
        undefined,
        [0.91, 0.64, 0.56, 0.82],
      );
      for (const d of [-1, 1]) {
        const low = d > 0 ? a : b,
          high = d > 0 ? b : a;
        f.face(
          i % 2 ? brass : inlay,
          [
            at(low, 1, d * 0.039),
            at(high, 1, d * 0.039),
            at(high, 0.805, d * 0.062),
            at(low, 0.805, d * 0.062),
          ],
          undefined,
          [0.67, 0.82, 1.16, 0.91],
        );
        f.face(
          alloy(i % 2 ? 0x7d492c : 0x885130),
          [
            at(low, 0.805, d * 0.062),
            at(high, 0.805, d * 0.062),
            [x + sign * 0.172 * k, y + 0.088 * k, d * 0.066 * k],
          ],
          undefined,
          [0.93, 0.66, 1.1],
        );
      }
    }
    pin(f, blued, x + sign * 0.177 * k, y + 0.083 * k, 0.065 * k, 0.078 * k, 0.082 * k, 0.022 * k);
    pin(f, cutEdge, x + sign * 0.177 * k, y + 0.083 * k, 0.074 * k, 0.042 * k, 0.049 * k, 0.017 * k);
  }
  function chain(f, b, iron, gold) {
    const strap = alloy(0x472d21),
      tint = palette[b.zone];
    // The dark strap passes behind two slotted brass pendants. The
    // light in between remains the aiming point of the live tether.
    for (const sign of [-1, 1]) {
      const x = sign * 0.34;
      f.sweep(
        strap,
        [
          [x, 0.116, -0.171, 0.032],
          [x * 0.886, 0.018, -0.091, 0.038],
          [x * 0.68, -0.029, -0.026, 0.034],
          [x * 0.39, -0.067, 0.011, 0.029],
          [0, -0.124, 0.056, 0.028],
        ],
        7,
      );
      f.sweep(
        inlay,
        [
          [x, 0.118, -0.145, 0.009],
          [x * 0.886, 0.018, -0.057, 0.008],
          [x * 0.68, -0.029, 0.005, 0.009],
          [x * 0.39, -0.067, 0.037, 0.008],
          [0, -0.124, 0.083, 0.007],
        ],
        6,
      );
      f.hoop(gold, x * 0.692, -0.022, 0.006, 0.042, 0.008, 0, sign * 0.512, 0, 9);
      pin(f, inlay, x * 0.697, -0.021, 0.008, 0.056, 0.072, 0.049);
      pin(f, blued, x * 0.697, -0.021, 0.034, 0.027, 0.039, 0.014);
    }
    pin(f, iron, 0, -0.094, 0.05, 0.281, 0.267, 0.09);
    f.hoop(gold, 0, -0.094, 0.088, 0.114, 0.015, 0, 0, 0, 10);
    pin(f, blued, 0, -0.094, 0.096, 0.196, 0.201, 0.033);
    for (let i = 0; i < 6; i++) {
      const u = (i * PI) / 3;
      pin(f, cutEdge, 0.108 * sin(u), -0.094 + 0.108 * cos(u), 0.105, 0.022, 0.022, 0.019);
    }
    pin(f, inlay, 0, -0.094, 0.111, 0.157, 0.177, 0.039);
    pin(f, lit(tint.light), 0, -0.094, 0.127, 0.118, 0.135, 0.058);
    for (const sign of [-1, 1]) {
      f.beam(iron, [0.073 * sign, -0.062, 0.124], [0.053 * sign, -0.074, 0.147], 0.015, 0.018);
      f.beam(iron, [0.073 * sign, -0.126, 0.124], [0.053 * sign, -0.114, 0.147], 0.015, 0.018);
    }
  }
  function finial(f, zone, x, y, k) {
    const tint = palette[zone],
      gold = alloy(tint.metal);
    const p = (dx, dy, r) => [x + dx * k, y + dy * k, 0, r * k];
    for (const sign of [-1, 1]) {
      const d = (u) => u * sign;
      if (!zone) {
        f.sweep(gold, [p(0, 0, 0.058), p(d(0.153), 0.068, 0.045), p(d(0.231), 0.26, 0.003)], 8);
        f.sweep(gold, [p(d(0.157), 0.066, 0.027), p(d(0.259), 0.115, 0.002)], 6);
      } else if (zone === 1) {
        hammer(f, sign, x, y, k, gold);
      } else {
        f.sweep(gold, [p(d(-0.093), -0.024, 0.018), p(d(0.125), 0.172, 0.025), p(d(0.237), 0.281, 0.001)], 7);
        f.tip(
          lit(tint.light),
          x + d(0.177) * k,
          y + 0.212 * k,
          0,
          0.082 * k,
          0.201 * k,
          0.08 * k,
          0,
          0,
          -sign * 0.845,
        );
      }
    }
    f.tip(gold, x, y + 0.142 * k, 0, 0.124 * k, 0.245 * k, 0.111 * k);
    pin(f, blued, x, y + 0.069 * k, 0.046 * k, 0.137 * k, 0.127 * k, 0.051 * k);
    pin(f, lit(tint.light), x, y + 0.069 * k, 0.068 * k, 0.077 * k, 0.098 * k, 0.033 * k);
  }
  // The post pivots inside a spherical ferrule. Two ties stay on the
  // shoulder blade even when the bearer leans and the cloth swings away.
  // Emit these vertices first, using the post's existing alloy material.
  function socket(f, iron, gold) {
    const hide = alloy(0x462d20);
    const ties = [
      [
        [-0.225, 0.312, 0.26],
        [-0.134, 0.253, 0.14],
        [-0.089, 0.108, 0.062],
        [-0.014, 0.025, 0.019],
      ],
      [
        [-0.172, -0.127, 0.31],
        [-0.115, -0.099, 0.139],
        [-0.062, -0.094, 0.047],
        [-0.018, -0.026, 0.016],
      ],
    ];
    for (const path of ties) {
      f.sweep(
        hide,
        path.map((p, i) => [...p, i === 2 ? 0.044 : 0.038]),
        7,
      );
      f.sweep(
        inlay,
        path.map(([x, y, z]) => [x + 0.025, y, z - 0.026, 0.009]),
        5,
      );
      const [x, y, z] = path[2];
      f.sweep(
        iron,
        [
          [x + 0.014, y, z - 0.01, 0.041],
          [x + 0.037, y, z - 0.016, 0.033],
        ],
        7,
      );
      f.sweep(
        gold,
        [
          [x + 0.037, y, z - 0.016, 0.029],
          [x + 0.045, y, z - 0.018, 0.022],
          [x + 0.049, y, z - 0.019, 0.002],
        ],
        6,
      );
    }
    return f.start(iron).p.length;
  }
  // Undo the post rotation only for its fixed socket. Recompute from
  // the original joint space so a freeze or repeated seek cannot drift.
  function fasten(post, metal, size) {
    const mesh = post.children.find((o) => o.material === metal);
    const attributes = mesh.geometry.attributes;
    const fixed = [attributes.position, attributes.normal].map((a) => {
      const copy = a.array.slice(0, size);
      const vertices = new T.BufferAttribute(a.array.subarray(0, size), 3);
      return { a, copy, vertices };
    });
    const turn = new T.Matrix4(),
      local = new T.Matrix3(),
      last = new T.Quaternion();
    return (q) => {
      if (last.equals(q)) return;
      last.copy(q);
      local.setFromMatrix4(turn.makeRotationFromQuaternion(q)).transpose();
      for (const { a, copy, vertices } of fixed) {
        a.array.set(copy);
        vertices.applyMatrix3(local);
        a.clearUpdateRanges();
        a.addUpdateRange(0, size);
        a.needsUpdate = true;
      }
    };
  }
  function rig(upper, b, herald) {
    const f = new Form();
    const gold = alloy(palette[b.zone].metal),
      iron = alloy(0x342c32);
    const pivot = new T.Group();
    const top = new T.Object3D();
    let fabric = null,
      fixed = 0;
    if (herald) {
      pivot.name = "Herald's back standard";
      // A leather socket, four rivets and a brass collar transfer the
      // pole to the backplate. The shaft and the cloth move as one rig.
      pivot.position.set(0.333, 1.394, -0.412);
      fixed = socket(f, iron, gold);
      f.orb(iron, 0, 0, 0, 0.212, 0.212, 0.212);
      for (const s of [-1, 1])
        f.sweep(
          gold,
          [
            [0, s * 0.016, 0, 0.108],
            [0, s * 0.031, 0, 0.105],
            [0, s * 0.037, 0, 0.099],
          ],
          10,
        );
      for (let i = 0; i < 8; i++) {
        const x = sin((i * PI) / 4),
          z = cos((i * PI) / 4);
        f.sweep(
          inlay,
          [
            [0.098 * x, 0, 0.098 * z, 0.014],
            [0.113 * x, 0, 0.113 * z, 0.011],
            [0.116 * x, 0, 0.116 * z, 0.002],
          ],
          5,
        );
      }
      const rail = 2.019;
      f.turn(
        iron,
        0,
        0,
        0,
        [
          [-0.17, 0.037],
          [0.09, 0.047],
          [rail + 0.178, 0.03],
        ],
        1,
        9,
      );
      for (const y of [-0.132, 0.114, 0.241, rail - 0.212, rail - 0.1, rail + 0.108])
        f.turn(
          gold,
          0,
          y,
          0,
          [
            [0, 0.059],
            [0.024, 0.068],
            [0.052, 0.057],
          ],
          1,
          9,
        );
      f.beam(gold, [-0.581, rail, 0], [0.581, rail, 0], 0.046, 0.046, true);
      for (const x of [-0.552, 0.552]) f.orb(gold, x, rail, 0, 0.092, 0.092, 0.092);
      for (const x of [-0.45, -0.251, 0, 0.251, 0.45])
        f.hoop(iron, x, rail - 0.041, 0, 0.063, 0.014, 0, PI / 2, 0, 9);
      finial(f, b.zone, 0, rail + 0.161, 1);
      fabric = textile(b.zone);
      fabric.sheet.position.set(0, rail - 0.059, -0.056);
      pivot.add(fabric.sheet);
      top.position.set(0, rail + 0.237, 0.031);
    } else {
      pivot.name = "Captain's matching gorget";
      pivot.position.set(0, 1.667, 0.331);
      chain(f, b, iron, gold);
      finial(f, b.zone, 0, -0.012, 0.652);
      top.position.set(0, -0.094, 0.163);
    }
    const post = f.bake();
    const anchor = fixed ? fasten(post, iron.material, fixed) : null;
    pivot.add(post, top);
    upper.add(pivot);
    const aura = Art.halo(palette[b.zone].light, herald ? 0.87 : 0.574, 0);
    aura.name = "Warband signal";
    top.add(aura);
    return { fabric, pivot, top, aura, anchor, clock: 0, droop: 0, rate: 0, flutter: 0, walk: 0 };
  }
  const base = new T.Quaternion(),
    gust = new T.Quaternion(),
    axis = new T.Vector3(1, 0, 0);
  function standard(r, e, actor, body, upper, b, t, dt, raised) {
    r.flutter += ((r.walk !== e.walk ? 1 : 0) - r.flutter) * (1 - Math.exp(-dt * 8.7));
    r.walk = e.walk;
    // The brass ferrule catches the pole as the bearer staggers.
    // Limit spring steps independently of the display frame rate.
    const target = b.phase === "broken" ? 1 : 0;
    const steps = Math.ceil(dt / 0.012);
    for (let i = 0; i < steps; i++) {
      const step = dt / steps;
      r.rate += (139.3 * (target - r.droop) - 13.72 * r.rate) * step;
      r.droop += r.rate * step;
    }
    const wind = 0.287 + 0.159 * sin(1.85 * t - b.zone);
    // A swivelling crossbar follows the breeze. Convert the wind to
    // shoulder space to keep the pole seated in its moving harness.
    const pitch = -0.188 + 0.107 * raised - 0.396 * r.droop;
    const roll = -0.231 - 0.056 * raised - 0.662 * r.droop;
    r.pivot.rotation.set(pitch, wind - e.angle - upper.rotation.y, roll, "ZXY");
    base.copy(actor.quaternion).multiply(body.quaternion).multiply(upper.quaternion);
    gust
      .setFromAxisAngle(axis, -0.236 + 0.019 * sin(t * 2.2))
      .multiply(base)
      .premultiply(base.invert());
    r.pivot.quaternion.premultiply(gust);
    r.anchor(r.pivot.quaternion);
    r.fabric.move(t, raised, r.flutter);
  }
  const point = new T.Vector3(),
    guide = new T.Vector3(),
    wrist = new T.Vector3();
  const desired = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const facing = new T.Quaternion(),
    orient = new T.Quaternion(),
    grip = new T.Quaternion();
  const shoulder = new T.Quaternion(),
    elbow = new T.Quaternion(),
    blade = new T.Quaternion();
  function pointBlade(actor, r, body, upper, head, arms, b, q, age) {
    const arm = arms[0],
      p = b.lanes[0];
    const settle = smooth((q - 0.286) / 0.634);
    const raised = smooth(q / 0.414) * (1 - smooth((age - 0.031) / 0.278));
    const kick = Math.exp(-age * 11.424) * sin(age * 31.091);
    const scale = actor.scale.x;
    const v = FrostMissiles.scale(b.leader) / scale;
    const z = p.orb.z0 * v;
    const y = p.orb.y * v;
    // A straight sword looses from the point. A keeper channels through
    // the star in its quill. At very short range the light runs down
    // the blade, keeping both arm links at their original length.
    const dx = 0.468;
    const dy = y - 1.451;
    const len = min(b.leader.kind === 2 ? 1.146 : 1.299, Math.hypot(dx, dy, max(0.08, z - 0.368)));
    const dz = Math.sqrt(max(0, len * len - dx * dx - dy * dy));
    const lift = 1 - settle;
    upper.rotation.y += (0.192 - upper.rotation.y + 0.152 * kick) * raised;
    upper.rotation.x += (0.071 - upper.rotation.x - 0.119 * kick) * raised;
    head.rotation.y -= 0.198 * raised;
    arms[1].upper.rotation.z += 0.315 * raised;
    shoulder.copy(arm.upper.quaternion);
    elbow.copy(arm.lower.quaternion);
    blade.copy(arm.weapon.quaternion);
    desired.set(dx - 0.34 * lift, dy + 0.712 * lift, dz - 0.036 * lift).normalize();
    facing.copy(body.quaternion).invert();
    orient.setFromUnitVectors(up, desired).premultiply(facing);
    point.set(-0.318 * lift, y + 0.704 * lift + 0.07 * kick, z - 0.187 * lift - 0.237 * kick);
    point.addScaledVector(desired, -len).sub(body.position).applyQuaternion(facing);
    Art.longarms.grasp(arm, upper, point, guide.set(-0.843, -0.912, -0.219), wrist, grip);
    arm.weapon.quaternion.copy(grip).multiply(orient);
    arm.upper.quaternion.slerp(shoulder, 1 - raised);
    arm.lower.quaternion.slerp(elbow, 1 - raised);
    arm.weapon.quaternion.slerp(blade, 1 - raised);
    if (!r.tip) {
      r.tip = Art.halo(palette[b.zone].light, 0.528 / scale, 0);
      r.tip.name = "Ice lance socket";
      arm.weapon.add(r.tip);
    }
    r.tip.position.y = len;
    r.tip.material.opacity = raised * (0.313 + 0.588 * settle) * (1 - smooth(age / 0.081));
    r.tip.visible = r.tip.material.opacity > 0.001;
  }
  function returningLance(e, b = FrostWarband.role(e)) {
    return (
      b?.zone === 2 &&
      e === b.leader &&
      e.swing > 0 &&
      e.swing <= 0.32 &&
      e.arcCast &&
      e.arcCast === b.lanes?.[0].orb &&
      !(e.stun > 0)
    );
  }
  // Keep joint rotations, never a reference to the unit. Every piece
  // returns on the same clock, including the off hand and chest.
  function stance() {
    return { joints: Array.from({ length: 8 }, () => new T.Quaternion()), height: 0 };
  }
  function carry(from, body, upper, head, arms, weight = -1) {
    const save = weight < 0;
    if (save) from.height = body.position.y;
    else body.position.y += weight * (from.height - body.position.y);
    const [a, b] = arms;
    const parts = [upper, head, a.upper, a.lower, a.weapon, b.upper, b.lower, b.weapon];
    for (let i = 0; i < parts.length; i++) {
      const q = parts[i].quaternion;
      if (save) from.joints[i].copy(q);
      else q.slerp(from.joints[i], weight);
    }
  }
  const before = stance();
  function extinguish(r) {
    if (!r) return;
    r.aura.visible = false;
    if (r.tip) r.tip.visible = false;
  }
  function pose(actor, e, body, upper, head, arms, t) {
    if (e.fall || e.hp <= 0) return extinguish(dress.get(actor));
    const b = FrostWarband.role(e);
    if (!b) return;
    const herald = b.herald === e;
    let r = dress.get(actor);
    if (!r) dress.set(actor, (r = rig(upper, b, herald)));
    const dt = clamp((t - r.clock) * 8) / 8;
    r.clock = t;
    if (r.tip) r.tip.visible = false;
    const cast = b.phase === "signal" || (b.phase === "volley" && e.charging);
    const q = cast ? (b.phase === "signal" ? clamp(b.age / b.span) : 1) : 0;
    const raised = smooth(q / 0.318);
    const run = !herald && b.phase === "run";
    r.aura.visible = cast || run;
    r.aura.material.opacity = raised * (0.55 + 0.17 * sin(t * 14.3)) + (run ? 0.71 : 0);
    if (r.fabric) standard(r, e, actor, body, upper, b, t, dt, raised);
    const fired = returningLance(e, b);
    if (cast || run || fired) {
      order(actor, e, body, upper, head, arms, b, r, herald, fired, run ? b.age : -1, q);
      // When the officer reaches the advertised swing, start the
      // attack from the raised arms. The ordinary bind owns the blade
      // well before either a hit or a shield can make contact.
      if (!herald && b.zone < 2 && e.kind === 0) {
        r.raised ??= stance();
        carry(r.raised, body, upper, head, arms);
        r.signalAt = t;
      }
      return;
    }
    if (r.raised) {
      const w = e.wind;
      const span = w && min(0.204, w.max - 0.19);
      if (span > 0 && w.t > w.max - span && t - r.signalAt < 0.32) {
        carry(r.raised, body, upper, head, arms, 1 - smooth((w.max - w.t) / span));
        return;
      }
      r.raised = null;
    }
    const tail = FrostWarband.withdrawing(e);
    if (!tail || e.hp <= 0 || e.swing > 0 || e.wind) return;
    // Blend the same physical gesture onto the current recoil. Working
    // in joint space keeps elbows attached, including the caster's
    // aiming hand. Never keep the cancelled light or socket live.
    carry(before, body, upper, head, arms);
    order(actor, e, body, upper, head, arms, b, r, herald, false, tail.runAge, tail.charge);
    carry(before, body, upper, head, arms, 1 - smooth(tail.left));
    extinguish(r);
  }
  function order(actor, e, body, upper, head, arms, b, r, herald, fired, runAge, q) {
    const raised = smooth(q / 0.318);
    const hand = arms[0],
      off = arms[1];
    if (herald) {
      if (b.zone === 2) {
        // Reuse the finite staff socket so the luminous knot leaves
        // the same moving stone that launches the real projectile.
        Art.bindSteel.project({ wind: { orb: b.lanes[1].orb, t: 1 - q, max: 1 } }, body, upper, head, arms);
        return;
      }
      const point = smooth((q - 0.329) / 0.46);
      upper.rotation.y += 0.217 * raised;
      upper.rotation.x -= 0.092 * raised;
      head.rotation.y -= 0.181 * raised;
      hand.upper.rotation.x -= 0.593 * raised;
      hand.lower.rotation.x -= 0.252 * raised;
      hand.weapon.rotation.x += 0.833 * raised;
      off.upper.rotation.x -= 1.091 * raised;
      off.upper.rotation.z += (0.975 - 0.493 * point) * raised;
      off.lower.rotation.x += 0.831 * point;
      return;
    }
    if (b.zone === 2) {
      pointBlade(actor, r, body, upper, head, arms, b, fired ? 1 : q, fired ? 0.32 - e.swing : 0);
      return;
    }
    const force = runAge >= 0 ? 1 : raised;
    const surge = smooth(runAge / 0.113);
    body.position.y -= force * (0.092 - 0.057 * surge);
    if (!b.zone) {
      upper.rotation.y -= 0.466 * force;
      upper.rotation.x += (0.09 + 0.159 * surge) * force;
      hand.upper.rotation.z -= 0.713 * force;
      hand.upper.rotation.x -= 0.386 * force;
      hand.lower.rotation.x += 0.489 * force;
      hand.weapon.rotation.x -= 0.745 * force;
      off.upper.rotation.x -= 0.326 * force;
      head.rotation.y += 0.312 * force;
    } else if (b.zone === 1) {
      const lift = smooth(q * 1.428);
      upper.rotation.x -= 0.134 * lift;
      upper.rotation.y += 0.276 * lift;
      head.rotation.y -= 0.224 * lift;
      hand.upper.rotation.x -= 1.437 * lift;
      hand.upper.rotation.z -= 0.358 * lift;
      hand.lower.rotation.x -= 0.242 * lift;
      if (e.kind === 0) {
        // A buckler draws the elbow in, while a vault sentry keeps a
        // wider grip. Counter-rotate the haft about the actual palm so
        // the iron rises clear of the visor in either stance.
        hand.weapon.rotation.x += 1.649 * lift;
        hand.weapon.rotation.z -= 0.219 * lift;
        grip.copy(hand.upper.quaternion).multiply(hand.lower.quaternion);
        desired.set(-0.088, 1, 0.142).normalize().applyQuaternion(grip.invert());
        point.copy(up).applyQuaternion(hand.weapon.quaternion);
        orient.setFromUnitVectors(point, desired);
        hand.weapon.quaternion.premultiply(facing.identity().slerp(orient, smooth(lift)));
      } else {
        hand.weapon.rotation.x += 0.421 * lift;
        hand.weapon.rotation.z -= 0.782 * lift;
      }
      off.upper.rotation.z += 0.497 * lift;
    }
  }
  const warning = [
    [-0.164, 0xff4812, 0],
    [-0.047, 0xfa491e, 0.52],
    [-0.013, 0xffedb6, 0.961],
    [0.015, 0xff6323, 0.972],
    [0.096, 0xfa3111, 0],
  ];
  function paint(s, site, angle) {
    const m = s.mesh(false);
    m.position.set(site.x, 0.102, site.z);
    m.rotation.y = angle;
    m.material.fog = false;
    return m;
  }
  // Every room eligible for an order is convex. Project only the
  // outlying vertices back to the actual rail, never across a doorway.
  function trim(g, mesh) {
    const attr = mesh.geometry.attributes.position;
    const origin = mesh.position;
    const heading = mesh.rotation.y;
    const s = sin(heading),
      c = cos(heading);
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        z = attr.getZ(i);
      if (g.combatFloor(origin.x + x * c + z * s, origin.z + z * c - x * s)) continue;
      const r = Math.hypot(x, z);
      if (r < 1e-7) continue;
      const hit = FrostTrajectory.ray(g, origin, heading + Math.atan2(x, z), r);
      const scale = max(0, hit - 0.001) / r;
      attr.setXYZ(i, x * scale, attr.getY(i), z * scale);
    }
  }
  function track(b) {
    const s = new Strokes(),
      w = b.edge;
    for (const side of [-1, 1]) {
      s.band(4, warning, (u, d) => [(b.width + d) * side, 0, u * b.length]);
      const count = Math.floor(b.length / 0.824);
      for (let i = 1; i <= count; i++) {
        const z = (i * b.length) / (count + 1);
        s.triangle(
          [side * 0.361, 0, z - 0.121],
          [side * 0.097, 0, z + 0.132],
          [side * 0.381, 0, z - 0.27],
          0xffad56,
          0.757,
        );
      }
    }
    const reach = w.move.arc + Math.asin(w.radius / 0.691);
    s.band(80, [[-w.range, 0xff340b, 0.052], ...warning], (u, d) => {
      const a = (u * 2 - 1) * reach;
      const r = max(0, FrostThreat.reach(w, a) + d);
      return [r * sin(a), 0, b.length + r * cos(a)];
    });
    return paint(s, b.from, b.angle);
  }
  function fan(arc) {
    const s = new Strokes();
    s.band(
      41,
      [
        [arc.inner, 0xe13410, 0.238],
        [arc.r, 0xff4402, 0.085],
      ],
      (u, r) => {
        const a = (2 * u - 1) * arc.half;
        return [r * sin(a), 0, r * cos(a)];
      },
    );
    const molten = [
      [-0.223, 0x750e10, 0],
      [-0.092, 0xa62002, 0.851],
      [-0.051, 0xff3107, 0.913],
      [-0.023, 0xffefa7, 1],
      [0.023, 0xfffbc9, 1],
      [0.042, 0x822014, 0.947],
      [0.093, 0x180915, 0],
    ];
    s.ring(arc.r, molten, -arc.half, 2 * arc.half);
    for (let j = -4; j <= 4; j++) {
      const a = j * arc.half * 0.21;
      const v = (d, k) => [sin(a + k) * (arc.r - d), 0, cos(a + k) * (arc.r - d)];
      s.triangle(v(0.078, 0), v(0.377, 0.02), v(0.377, -0.02), 0xffdf85, 0.971);
    }
    for (const side of [-1, 1]) {
      const a = side * arc.half;
      s.band(5, molten, (u, d) => {
        const r = arc.inner + u * (arc.r - arc.inner);
        return [r * sin(a) + side * d * cos(a), 0, r * cos(a) - side * d * sin(a)];
      });
    }
    for (let i = 1; i <= 3; i++)
      s.ring(
        arc.inner + i * (arc.r - arc.inner) * 0.242,
        [
          [-0.067, 0xff6021, 0],
          [0, 0xff9942, 0.601],
          [0.041, 0xff6122, 0],
        ],
        -arc.half,
        2 * arc.half,
      );
    return paint(s, arc, arc.angle);
  }
  function line(p) {
    const s = new Strokes();
    const r = FrostPhysics.knightRadius + 0.167;
    for (const side of [-1, 1]) s.band(1, warning, (u, d) => [side * (r + d), 0, u * p.length]);
    s.band(
      1,
      [
        [-r, 0x4ddfff, 0.052],
        [-0.07, 0x64deff, 0.28],
        [0, 0xf6ffff, 0.97],
        [0.07, 0x64deff, 0.28],
        [r, 0x4ddfff, 0.052],
      ],
      (u, d) => [d, 0, p.length * u],
    );
    for (let z = 0.14; z < p.length - 0.3; z += 1.17)
      s.triangle([-0.143, 0, z], [0, 0, z + 0.267], [0.143, 0, z], 0xe2ffff, 0.836);
    return paint(s, p.start, p.angle);
  }
  function tether(view, group, b) {
    const s = new Strokes(),
      count = 16;
    const tint = palette[b.zone].light;
    const bands = [
      [-0.076, tint, 0],
      [-0.018, tint, 0.516],
      [0, 0xfffadd, 0.946],
      [0.018, tint, 0.516],
      [0.076, tint, 0],
    ];
    // Disconnected index runs let the two halves snap back toward
    // their respective anchors without a second draw or a new buffer.
    for (let j = 0; j < 2; j++) s.band(count, bands, () => [0, 0, 0]);
    const cord = s.mesh();
    cord.name = "Signal link";
    cord.frustumCulled = false;
    const attr = cord.geometry.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    const stone = Art.halo(tint, 0.812, 0.91);
    group.add(cord, stone);
    const from = new T.Vector3(),
      to = new T.Vector3(),
      p = new T.Vector3();
    const side = new T.Vector3(),
      look = new T.Vector3();
    function anchor(e, target, height) {
      const device = dress.get(view.units.get(e));
      if (device) device.top.getWorldPosition(target);
      else target.set(e.x, height, e.z);
    }
    let brokenAt,
      split = 0.5;
    return (q, t) => {
      const live = b.phase === "signal";
      if (live) {
        split = 0.236 + q * 0.528;
      } else if (b.phase !== "broken" || view.feedback === 0 || !cord.visible) {
        cord.visible = stone.visible = false;
        return false;
      } else if (brokenAt == null) brokenAt = t;
      const snap = brokenAt == null ? 0 : clamp((t - brokenAt) / 0.283);
      cord.visible = stone.visible = snap < 1;
      if (!cord.visible) return false;
      if (live || b.herald.hp > 0) anchor(b.herald, from, 3.12);
      if (live || b.leader.hp > 0) anchor(b.leader, to, b.leader.kind === 2 ? 2.672 : 1.484);
      look.setFromMatrixColumn(view.camera.matrixWorld, 2);
      side.subVectors(to, from).cross(look).normalize();
      const lift = 0.232 + 0.074 * from.distanceTo(to);
      const bend = (u) => {
        p.lerpVectors(from, to, u);
        p.y += lift * sin(PI * u);
      };
      cord.material.opacity = (view.feedback === 0 ? 0.552 : 0.895) * (1 - snap * snap);
      let i = 0;
      for (const end of [0, 1]) {
        for (let j = 0; j <= count; j++) {
          const v = j / count;
          bend(end + (split - end) * v * (1 - smooth(snap)));
          if (snap > 0) {
            const flick = v * v * sin(PI * snap);
            p.addScaledVector(side, (end ? 1 : -1) * 0.462 * flick * sin(9.8 * snap - 3.8 * v));
            p.y += flick * 0.313;
          }
          for (const [d] of bands) attr.setXYZ(i++, p.x + d * side.x, p.y + d * side.y, p.z + d * side.z);
        }
      }
      attr.needsUpdate = true;
      bend(live ? q : split);
      stone.position.copy(p);
      stone.material.opacity = 0.91 * (1 - smooth(1.42 * snap));
      stone.scale.setScalar(live ? 0.657 + 0.345 * q * q : 1 + 1.39 * snap);
      return true;
    };
  }
  function tell(view, b) {
    const layer = new T.Group();
    layer.name = "Warband order";
    const arcs = b.zone === 0 ? [track(b)] : b.zone === 1 ? [fan(b.arc)] : b.lanes.map(line);
    for (const mark of arcs) trim(view.game, mark);
    layer.add(...arcs);
    const update = tether(view, layer, b);
    const until = b.span;
    const life = until + 2.15;
    const tick = (u = 0) => {
      const q = clamp(b.age / until);
      const warning = ["signal", "run", "hammer", "volley"].includes(b.phase);
      if (b.leader.hp <= 0) extinguish(dress.get(view.units.get(b.leader)));
      if (b.herald.hp <= 0) extinguish(dress.get(view.units.get(b.herald)));
      layer.visible = update(q, u * life) || warning;
      if (!layer.visible) return;
      for (const [i, arc] of arcs.entries()) {
        arc.visible = warning && (b.zone !== 2 || !b.lanes[i].loose);
        arc.material.opacity = b.phase === "signal" ? 0.613 + q * 0.366 : 0.797;
      }
    };
    tick();
    view.timed(layer, life, tick);
  }
  function pulse(view, b) {
    const s = new Strokes(),
      arc = b.arc;
    const band = [
      [-0.477, 0xaa2409, 0],
      [-0.267, 0xff5012, 0.758],
      [-0.046, 0xffdf75, 0.977],
      [0.027, 0xfff6ca, 0.993],
      [0.113, 0xff7718, 0.881],
      [0.361, 0xff430a, 0],
    ];
    const n = 68;
    const cap = Array.from({ length: n + 1 }, (_, i) =>
      FrostTrajectory.ray(view.game, arc, arc.angle + ((2 * i) / n - 1) * arc.half, arc.r),
    );
    s.band(n, band, () => [0, 0, 0]);
    const m = paint(s, arc, arc.angle);
    m.frustumCulled = false;
    const attr = m.geometry.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    const tick = () => {
      const reach = arc.inner + (arc.r - arc.inner) * arc.at;
      for (let i = 0, k = 0; i <= n; i++) {
        const angle = (2 * (i / n) - 1) * arc.half;
        for (const [d] of band) {
          const r = min(cap[i], max(arc.inner, reach + d));
          const h =
            d < 0 && r >= reach + d
              ? 0.182 * sin(PI * d * 2.088) ** 2 * (1 + 0.716 * sin(43 * angle + 10 * arc.at))
              : 0;
          attr.setXYZ(k++, r * sin(angle), h, r * cos(angle));
        }
      }
      attr.needsUpdate = true;
      m.visible = b.phase === "pulse";
    };
    tick();
    view.timed(m, b.span + 0.21, tick);
  }
  function splinters(view, p) {
    // The same impact at any display rate has the same spray, including
    // the first bounce and loss of lateral speed. Do not draw random
    // numbers from the expedition's loot or combat streams.
    const e = p.actor,
      insignia = dress.get(view.units.get(e));
    const origin = new T.Vector3(e.x, 1.42, e.z);
    if (e.striking?.landing) {
      const hit = e.striking.landing;
      origin.set(hit.x, hit.y, hit.z);
    } else if (insignia) insignia.top.getWorldPosition(origin);
    const tint = palette[p.zone];
    const count = view.feedback === 2 ? 16 : 11;
    const shards = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshPhongMaterial({
        shininess: 84,
        specular: 0xfff3df,
        emissive: new T.Color(tint.light).multiplyScalar(0.127),
      }),
      count,
    );
    shards.name = "Broken signal";
    shards.frustumCulled = false;
    shards.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const floor = 0.056;
    const pieces = Array.from({ length: count }, (_, i) => {
      const a = e.angle + 2.39996 * i;
      const lift = 1.544 * sin(4.91 * i),
        speed = 0.807 + (1.338 * (i % 4)) / 3;
      const fall = Math.sqrt(lift * lift + 19.62 * max(0, origin.y - floor));
      const stop = FrostTrajectory.ray(view.game, origin, a, 2.8);
      const at = (lift + fall) / 9.81;
      shards.setColorAt(i, new T.Color(i % 3 ? tint.metal : tint.light));
      return { at, lift, fall, stop, speed, a };
    });
    const chip = new T.Object3D();
    const life = 1.273;
    const tick = (u) => {
      const t = life * clamp(u);
      for (let i = 0; i < count; i++) {
        const { at, lift, fall, stop, speed, a } = pieces[i];
        const f = max(0, t - at);
        const d = min(stop, speed * (min(t, at) + (0.43 * (1 - Math.exp(-6 * f))) / 6));
        const y =
          t < at ? origin.y + lift * t - 4.905 * t * t : floor + max(0, 0.241 * fall * f - 4.905 * f * f);
        const k = 0.032 * (1 - smooth((u - 0.669) / 0.33));
        chip.position.set(origin.x + d * sin(a), y, origin.z + d * cos(a));
        chip.rotation.set(t * 19.3 + a, 0.733 * a + 9.1 * t, t * 12.7);
        chip.scale.set(k * 0.82, k * (2.36 - 0.36 * (i % 3)), k * 0.67);
        chip.updateMatrix();
        shards.setMatrixAt(i, chip.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    };
    tick(0);
    view.timed(shards, life, tick);
  }
  function event(view, p) {
    if (p.kind === "signal") tell(view, p.band);
    else if (p.kind === "pulse") pulse(view, p.band);
    else if (p.kind === "sever" || p.kind === "clash" || p.kind === "stop") {
      const e = p.actor;
      extinguish(dress.get(view.units.get(p.band.leader)));
      extinguish(dress.get(view.units.get(p.band.herald)));
      if (view.feedback !== 0) splinters(view, p);
      if (p.kind === "sever" && view.pc?.numbers !== 2 && e.hp > 0)
        view.text.push({ x: e.x, z: e.z, t: 0, side: 19, s: "断令", c: "#fff6bd", title: true });
    }
  }
  const anchor = new T.Vector3();
  function labels(view, label) {
    const b = FrostWarband.current(view.game);
    if (!b || b.phase !== "signal") return;
    const [x, hp] = view.project(b.herald, 2.921);
    let y = hp - 11;
    const banner = dress.get(view.units.get(b.herald));
    if (banner) {
      banner.top.getWorldPosition(anchor);
      const [u, v] = view.project(anchor, anchor.y);
      if (u >= 0 && v >= 27 && abs(x - u) < 52) y = min(y, v - 10);
    }
    if (!b.leader.kind && !b.leader.elite && !b.leader.buckler?.lift) {
      const [u, v] = view.project(b.leader, 2.921);
      if (abs(x - u) > 56 || abs(y - v) > 27) label(b.order.name.slice(-2), u, v - 7, "#ffbd89", 14);
    }
    if (x < 0 || y < 0 || x > view.w || y > view.h) return;
    label("旗手", x, y - 4, "#ffeaa6", 14);
    const c = view.ctx;
    c.fillStyle = "#24111b";
    c.fillRect(x - 24, y, 48, 5);
    c.fillStyle = "#ffe291";
    c.fillRect(x - 23, y + 1, 46 * clamp(b.age / b.span), 3);
  }
  function message(p, say) {
    if (p.kind === "signal") {
      say(p.band.order.name + "　·　用武器打断旗手，或" + p.band.order.cue, p.band.span * 1000 + 293);
    } else if (p.kind === "sever") say("断令　·　趁敌人失衡反击", 1140);
    else if (p.kind === "clash") say("冲阵受阻　·　反击", 1060);
    else if (p.kind === "stop") say(p.zone === 1 ? "震波已断　·　趁势反击" : "攻势中断", 916);
  }
  return { pose, event, labels, message, trim, returningLance };
})();
