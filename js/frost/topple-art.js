"use strict";
FrostFX.topple = (() => {
  const P = FrostTopple,
    T = Art.T;
  const { sin, cos, abs, min, max, PI, hypot } = Math;
  const colours = [
    [0x493123, 0x956039, 0xc88745, 0xa7bb5b, 0xeba957],
    [0x282128, 0x996041, 0x322b35, 0xdf7f38, 0xffba67],
    [0x5299b4, 0x82d0fc, 0x68b8ec, 0xcfe8f1, 0xdfffff],
  ];
  const temp = new T.Object3D(),
    tint = new T.Color();
  // Avoid altering the campaign RNG or sourcing a new angle each frame.
  function scatter(view, root, plan, knee, spot) {
    const z = plan.zone,
      n = (view.feedback === 2 ? 42 : view.feedback ? 28 : 11) / (knee ? 1.72 : 1);
    const bright = colours[z];
    const group = new T.Group();
    group.name = knee ? "Boot scrape" : "Armour impact";
    root.add(group);
    const shards = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.5, 0),
      new T.MeshPhongMaterial({
        color: 0xffffff,
        shininess: [14, 26, 77][z],
        specular: z === 2 ? 0xd4fafe : 0x9f815e,
        flatShading: true,
      }),
      Math.ceil(n),
    );
    shards.frustumCulled = false;
    shards.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(shards);
    const grit = [];
    const { game: g } = view,
      air = [],
      contact = { x: spot.x, y: 0.035, z: spot.z };
    let seeded = 2012 + z * 1000 + (knee ? 0 : 111);
    const random = () => (seeded = (Math.imul(1664525, seeded) + 1013904223) >>> 0) / 4294967296;
    const amplitude = (knee ? 0.71 : 1) * plan.force;
    const stain = new FrostFX.Strokes();
    for (let j = 0; j < n; j++) {
      const a = plan.push + PI * 2 * (random() - 0.5),
        w = 0.678 + 0.321 * cos(a - plan.push);
      const speed = (1.732 + 5.127 * random()) * w * amplitude;
      const lift = (0.593 + 2.897 * random()) * amplitude;
      const path = P.pebble(g, plan, contact, { x: sin(a) * speed, y: lift, z: cos(a) * speed });
      const i = j % 5,
        size = 0.039 + 0.118 * random();
      const dims = [
        [0.71, 0.29, 1.69],
        [0.786, 0.62, 1.26],
        [0.53, 0.45, 1.97],
      ][z].map((v) => v * size);
      grit.push({ path, a, v: 1 + random() * 21, size, dims, w });
      shards.setColorAt(j, tint.set(bright[i]).multiplyScalar(i === 4 ? 2.3 : 0.81 + random() * 0.42));
      if (j % 4 === 0) {
        const len = (0.598 + 0.899 * random()) * (knee ? 0.632 : 1);
        const cracks = [];
        for (let d = 0; d <= 6; d++) {
          const b = a + (random() - 0.5) * 0.219,
            x = contact.x + (sin(b) * len * d) / 6,
            q = contact.z + (cos(b) * len * d) / 6;
          if (!g.combatFloor(x, q)) break;
          cracks.push([x, 0.042, q, 0.087 * (1 - d / 6)]);
        }
        if (cracks.length > 1) stain.ribbon(cracks, bright[z === 2 ? 1 : 0], 0.981);
      }
    }
    const trail = stain.mesh(false);
    trail.frustumCulled = false;
    group.add(trail);
    for (let j = 0; j < (view.feedback ? 6 : 3); j++) {
      const a = plan.push + (j / 6 - 0.5) * 2 * PI;
      const o = Art.halo(z === 0 ? 0xac966e : z === 1 ? 0xf08d4f : 0xb9eafa, 1, 0.26);
      group.add(o);
      air.push({ o, x: cos(a), z: sin(a), drift: 0.452 + random() * 1.346 });
    }
    const p = { x: 0, y: 0, z: 0 };
    return (age) => {
      const u = age / (knee ? 0.681 : 0.679);
      group.visible = u >= 0 && u < 1;
      if (!group.visible) return;
      const alpha = min(1, (1 - u) * 3.22);
      trail.material.opacity = alpha * 0.743;
      for (let i = 0; i < grit.length; i++) {
        const b = grit[i],
          q = P.sample(b.path, age, p);
        const rot = min(age, (b.path.length - 1) / 96);
        temp.position.set(q.x, q.y + b.size * 0.336, q.z);
        temp.rotation.set(rot * b.v, b.a + rot * b.v * 0.36, b.v * 0.21 + rot * 13);
        temp.scale.set(b.dims[0] * alpha, b.dims[1] * alpha, b.dims[2] * alpha);
        temp.updateMatrix();
        shards.setMatrixAt(i, temp.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
      for (const { o, x, z, drift } of air) {
        const r = (0.2 + Math.sqrt(u) * drift) * amplitude;
        o.position.set(contact.x + x * r, 0.109 + 0.366 * u, contact.z + z * r);
        o.scale.set(1, 0.516 + 0.392 * u, 1).multiplyScalar((1.289 + 1.963 * u) * amplitude);
        o.material.opacity = (1 - u) ** 2 * (view.feedback ? 0.386 : 0.166);
      }
    };
  }
  function begin(view, plan, remnant) {
    const root = new T.Group(),
      g = view.game;
    const gaze =
      view.chase && !view.chase.free
        ? (view.chase.lord = {
            time: view.t,
            x: remnant.x,
            z: remnant.z,
          })
        : null;
    // This effect follows the timed rig in the same ordered queue. It reads
    // the solved, world-space contacts. It never reparents an armour part.
    const bursts = [];
    let stage = 0;
    root.name = "Weight of the fallen";
    view.timed(root, plan.duration, (u) => {
      if (gaze) {
        gaze.x = remnant.x;
        gaze.z = remnant.z;
      }
      const landing = remnant.landing;
      for (; stage < 2; stage++) {
        const knee = stage === 0;
        if (u * plan.duration < P.onset(plan, knee)) break;
        const point = knee ? landing.knee : landing.shoulder;
        const window = knee ? 0.407 : 0.552;
        if (u > window + 0.119) continue;
        if (u < window && point.y > (knee ? 0.091 : 0.121)) break;
        // Against the rim a shoulder often stays above the floor. Carry
        // the second pulse through the planted leg instead of throwing
        // chips into the air from a floating contact.
        const spot = (point.y > 0.17 && landing.knee.y < point.y ? landing.knee : point).clone();
        for (let i = 0; i < 12 && !g.combatFloor(spot.x, spot.z); i++) {
          spot.x += 0.46 * (remnant.x - spot.x);
          spot.z += 0.46 * (remnant.z - spot.z);
        }
        if (!g.combatFloor(spot.x, spot.z)) continue;
        const { x, z } = spot,
          d = hypot(x - g.h.x, z - g.h.z);
        bursts.push({ tick: scatter(view, root, plan, knee, spot), start: u });
        if (knee && u >= plan.body) continue;
        view.looseSound?.(
          P.fields[plan.zone].grit,
          x,
          z,
          (knee ? 0.558 : 1.29) * plan.force,
          knee ? 0.97 : 1.9,
        );
        if (!knee) {
          view.bodySound?.(plan, x, z);
          const amount = min(1, max(0, 1 - d / 14)) * plan.force * (view.feedback === 2 ? 0.102 : 0.061);
          if (
            view.feedback &&
            amount > 0 &&
            (!view.impulse || view.impulse.amount < amount || view.impulse.age > 0.144)
          ) {
            view.impulse = { age: 0, amount, angle: Math.atan2(g.h.x - x, g.h.z - z), duration: 0.197 };
          }
        }
      }
      for (const b of bursts) b.tick((u - b.start) * plan.duration);
    });
  }
  return { begin };
})();
