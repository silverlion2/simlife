"use strict";
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const T = THREE,
    K = FrostKnell;
  const g = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.34,
  );
  const report = [];
  const q = new T.Vector3(),
    pt = new T.Vector3(),
    fist = new T.Vector3(),
    m = new T.Matrix4();
  for (let z = 0; z < 3; z++) {
    g.zone = z;
    const n = { waves: [] };
    g.trail = { night: n };
    const actor = Art.contours.actor(() => Art.warrior(0, z, [], false, null, { knell: true, vault: true }));
    const rig = actor.userData;
    const { bell, tongue, arms, head, panels, legs } = rig.knell;
    const { parts, geom } = rig.hitSurface;
    // Measure the visible gap between helmet and shoulders on the
    // assembled mesh. Sampling in chest space includes the inset mail
    // even when a second collar is parented to a different node.
    actor.updateWorldMatrix(true, true);
    const chest = new T.Matrix4().copy(head.parent.matrixWorld).invert();
    const collar = { reach: 0, depth: 0, coverage: 0 };
    for (const { joint, region, p } of parts) {
      if (region !== "躯干") continue;
      m.multiplyMatrices(chest, joint.matrixWorld);
      for (let i = 0; i < p.length; i += 3) {
        q.fromArray(p, i).applyMatrix4(m);
        if (!Number.isFinite(q.lengthSq())) throw Error("invalid mantle vertex");
        if (q.y < 1.967 || q.y > 2.01) continue;
        collar.reach = Math.max(collar.reach, Math.abs(q.x));
        collar.depth = Math.max(collar.depth, Math.abs(q.z));
        collar.coverage |= 1 << (Math.floor((Math.atan2(q.x, q.z) / (2 * Math.PI) + 1) * 16) % 16);
      }
    }
    // Sample the *back* as well as the raised ridge. A hole behind the
    // hinge is invisible in the frontal view, until the knee bends.
    function armour(leg, index) {
      const sole = rig.footsteps.soles.find((it) => it.leg === leg);
      const ray = new T.Ray(),
        a = q.clone(),
        b = q.clone(),
        c = q.clone(),
        hit = q.clone();
      function probe(joint, origin, v) {
        ray.origin.set(...origin);
        ray.direction.set(...v).normalize();
        let depth = 0;
        for (const part of parts) {
          if (part.joint !== joint) continue;
          const point = (o, i) => o.fromArray(part.p, geom.index.array[i] * 3 - part.offset);
          for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
            point(a, i);
            point(b, i + 1);
            point(c, i + 2);
            if (ray.intersectTriangle(c, b, a, true, hit))
              depth = Math.max(depth, hit.distanceTo(ray.origin));
          }
        }
        return depth;
      }
      let least = 1;
      for (const y of [-0.035, 0, 0.041, 0.063]) {
        for (let i = 0; i < 32; i++) {
          const angle = ((i + 0.021) * Math.PI) / 16;
          least = Math.min(least, probe(leg.shin, [0, y, 0], [Math.sin(angle), 0, Math.cos(angle)]));
        }
      }
      const point = probe(leg.shin, [0, -0.035, 0], [0, 0, 1]);
      if (least < 0.05 || point < 0.16 || point > 0.19)
        throw Error("open knee or crushed poleyn " + [z, index, least, point]);
      // Moss has a long point, the forge has a broad toe and the
      // river plate falls between them. Both shoes follow the same last.
      const d = index ? 1 : -1;
      const outer = probe(leg.shoe, [0, -0.558, 0.34], [d, 0, 0]);
      if (Math.abs(outer - [0.05, 0.096, 0.073][z]) > 0.008)
        throw Error("wrong toe profile " + [z, index, outer]);
      const pads = sole.pads;
      if (
        !pads ||
        pads[0].local.z > -0.06 ||
        pads[1].local.z < 0.207 ||
        pads.some((p) => Math.abs(p.local.y + 0.108) > 0.007)
      )
        throw Error("heel or forefoot drifted away from the metal sole");
      const raw = parts.filter((p) => p.joint === leg.shoe),
        fit = { rim: sole.rim, target: q.clone() };
      const matrix = new T.Matrix4().copy(leg.ankle.matrixWorld).invert().multiply(leg.shoe.matrixWorld);
      for (let i = -8; i <= 12; i++) {
        const pitch = i * 0.042;
        Art.footing.fit({ x: 0, z: 0, turn: 0, pitch, clearance: 0 }, fit);
        let low = Infinity;
        for (const { p } of raw)
          for (let j = 0; j < p.length; j += 3) {
            hit.fromArray(p, j).applyMatrix4(matrix);
            low = Math.min(low, hit.y * Math.cos(pitch) - hit.z * Math.sin(pitch));
          }
        if (Math.abs(low + fit.contact) > 1e-5)
          throw Error("toe roll or heel strike missed ground " + [z, index, pitch]);
      }
      return { least, outer };
    }
    const e = {
      x: 0,
      z: 0,
      hp: 100,
      max: 100,
      kind: 0,
      angle: 0,
      stun: 0,
      knell: true,
      bellArmor: true,
      walk: 0,
      swing: 0,
    };
    const bellSet = parts.filter((p) => p.joint === bell || p.joint === tongue);
    const legSet = parts.filter((p) => /大腿|小腿|裙甲|足部/.test(p.region));
    const row = {
      boots: legs.map(armour),
      collar,
      z,
      v: geom.attributes.position.count,
      t: geom.index.count / 3,
      samples: 0,
      low: 9,
      gap: 0,
      sole: 3,
      angle: 0,
      raise: 0,
      rest: 9,
      head: 0,
      clash: [],
      arm: 0,
    };
    const fit = (t) => {
      g.time = t;
      rig.pose(e, t, g);
      actor.updateMatrixWorld(true);
      row.samples++;
      bell.getWorldPosition(pt);
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) throw Error("hand lost at " + t);
      if (e.fall) return;
      row.gap = Math.max(row.gap, pt.distanceTo(arms[1].fist.getWorldPosition(fist)));
      if (n.waves.length) row.raise = Math.max(row.raise, pt.y);
      else row.rest = Math.min(row.rest, pt.y);
      row.head = Math.max(row.head, head.getWorldPosition(q).y);
      row.arm = Math.max(row.arm, pt.x);
      row.angle = Math.max(row.angle, Math.acos(Math.min(1, tongue.quaternion.w)) * 2);
      for (const { joint, p } of bellSet) {
        const w = joint.matrixWorld.elements;
        for (let i = 0; i < p.length; i += 3)
          row.low = Math.min(row.low, w[1] * p[i] + w[5] * p[i + 1] + w[9] * p[i + 2] + w[13]);
      }
      const rel = m.copy(bell.matrixWorld).invert();
      let count = 0;
      for (const { joint, p } of legSet) {
        for (let i = 0; i < p.length; i += 3) {
          q.fromArray(p, i).applyMatrix4(joint.matrixWorld).applyMatrix4(rel);
          if (q.y < -0.5 || q.y > -0.176) continue;
          if (Math.hypot(q.x, q.z) < 0.094 - 0.12 * (q.y + 0.184) + Math.max(0, -0.413 - q.y) * 0.52) count++;
        }
      }
      if (count) row.clash.push([+t.toFixed(3), count]);
    };
    fit(0);
    // Project the upper edge of the cloak through the shoulder padding.
    // Nothing on the back of the chest may emerge behind this edge.
    const cloak = head.parent.children.find((o) => o.userData.fly);
    const firstRow = Array.from({ length: cloak.geometry.parameters.widthSegments + 1 }, (_, i) =>
      new T.Vector3().fromBufferAttribute(cloak.geometry.attributes.position, i),
    );
    const frame = new T.Matrix4().copy(cloak.matrixWorld).invert();
    let depth = Infinity,
      seam = 0;
    for (const { joint, region, p } of parts) {
      if (region !== "躯干") continue;
      m.multiplyMatrices(frame, joint.matrixWorld);
      for (let i = 0; i < p.length; i += 3) {
        q.fromArray(p, i).applyMatrix4(m);
        const dy = firstRow[0].y - q.y;
        if (q.z > -0.03 || dy < -0.006 || dy > 0.201) continue;
        const right = firstRow.findIndex((v) => v.x >= q.x);
        if (right < 1) continue;
        const a = firstRow[right - 1],
          b = firstRow[right];
        const plane = T.MathUtils.lerp(a.z, b.z, (q.x - a.x) / (b.x - a.x));
        depth = Math.min(depth, (q.z - plane) * cloak.scale.z);
        seam++;
      }
    }
    if (seam < 100 || depth < 0.003) throw Error("cloth through cloak " + [z, seam, depth]);
    row.seam = { count: seam, depth };
    for (let i = 1; i <= 24; i++) {
      e.walk = i * 0.287;
      fit(0.025 * i);
    }
    e.walk = 0;
    n.waves = [{ age: 0, wind: K.regions[z].wind, index: 0 }];
    if (z === 1) n.waves.push({ ...n.waves[0], index: 1, wind: n.waves[0].wind + 1.426 });
    for (let i = 0; i < (z === 1 ? 63 : 49); i++) {
      for (const w of n.waves) w.age = i * 0.052;
      e.calling = n.waves[0].age < n.waves[0].wind;
      fit(0.625 + i * 0.052);
    }
    n.waves = [];
    e.bellArmor = false;
    for (let i = 1; i <= 12; i++) {
      e.stun = 1.57 - i * 0.043;
      e.breach = 1.86 - i * 0.043;
      fit(4 + i * 0.043);
    }
    e.stun = 0;
    for (let i = 0; i < 20; i++) {
      e.swing = 0.32 * (1 - i / 20);
      fit(4.62 + i * 0.016);
    }
    const collisions = [];
    let fly;
    g.combatFloor = (x, z) => Math.abs(x) < 5 && Math.abs(z) < 5;
    const view = {
      game: g,
      quality: "fine",
      timed: (object, life, fn) => {
        fly = { object, life, fn };
      },
      looseSound: (...args) => collisions.push(args),
    };
    const loose = Art.knell.drop(view, e, actor);
    if (!loose || bell.scale.x > 0.001 || Art.knell.drop(view, e, actor)) throw Error("bell release");
    const cargo = fly.object.children[0];
    const pos = cargo.geometry.attributes.position;
    row.fall = 0;
    for (let i = 1; i < 127; i++) {
      const u = i / 40;
      fly.fn(u / fly.life);
      cargo.updateMatrixWorld(true);
      let low = Infinity;
      for (let k = 0; k < pos.count; k++)
        low = Math.min(low, q.fromBufferAttribute(pos, k).applyMatrix4(cargo.matrixWorld).y);
      row.fall = Math.min(row.fall, low);
      row.sole = low;
    }
    row.clinks = collisions.length;
    row.bounce = loose.p.bounces;
    row.sleep = loose.p.rest;
    Art.release(fly.object);
    e.swing = 0;
    for (let i = 1; i <= 18; i++) {
      e.fall = i * 0.037;
      fit(5 + i * 0.037);
    }
    const ensure = (ok, what) => {
      if (!ok) throw Error(what + " at " + JSON.stringify(row));
    };
    ensure(row.v >= 22000 && row.v <= 50500 && row.t > 18300, "missing detail or over budget");
    ensure(
      collar.coverage === 0xffff &&
        collar.reach > 0.074 &&
        collar.reach < 0.101 &&
        collar.depth > 0.08 &&
        collar.depth < 0.114,
      "broken neck mail or overlapping collars",
    );
    ensure(
      head.position.y > 2.1 &&
        head.scale.x < 0.634 &&
        legs[0].thigh.position.y > 1.17 &&
        actor.scale.x === actor.scale.y,
      "shortened figure",
    );
    ensure(row.gap <= 0.002 && row.raise - row.rest > 0.733, "floating hand or missing windup");
    ensure(row.low > 0.013 && row.clash.length === 0, "intersecting leg");
    ensure(row.angle > 0.28 && row.angle <= 0.356, "clapper contact");
    ensure(
      row.fall > -0.006 && Math.abs(row.sole - 0.025) < 0.009 && row.sleep && row.clinks && row.bounce > 0,
      "missed stone contact",
    );
    ensure(
      panels.every((p) => Math.abs(p.rotation.y) > 1.239) && rig.plates.size === 3,
      "detachable and hinged plate mismatch",
    );
    // Look at the uniforms actually sent to each visible floor plate.
    // No stale arrow from the first peal when the second is due, and
    // no trace in a different chamber or after leaving the fight.
    const room = { id: 0, x: -16, z: 16 };
    const t = { region: z, active: 0, rooms: [room], night: n };
    const wake = Art.bellWake(t);
    const plates = wake.children.filter((o) => o.material?.uniforms?.localBell);
    const wave = {
      ...K.regions[z],
      x: -15.62,
      z: 15.96,
      angle: 0.613,
      age: 0.45,
      index: 0,
      zone: z,
      turn: -1,
      spent: false,
      life: 3.38,
      contact: -1,
    };
    n.state = "duel";
    n.room = 0;
    n.owner = e;
    n.unbound = true;
    n.waves = [wave];
    if (z === 1)
      n.waves.push({ ...wave, wind: wave.wind + 1.426, life: 4.7, index: 1, angle: wave.angle + Math.PI });
    ensure(plates.length === n.waves.length, "missing wave");
    const hero = { x: -14.79, z: 17 };
    const guide = () => {
      wake.userData.advance(0, hero);
      const marked = plates.filter((o) => o.visible && o.material.uniforms.guide.value);
      const w = K.incoming(n);
      if (!w) {
        ensure(!marked.length, "spent gold lane");
        return;
      }
      const mark = marked[0],
        u = mark?.material.uniforms;
      ensure(marked.length === 1 && mark === plates[w.index] && u.fade.value > 0.03, "stale second cue");
      const d = K.aperture(w);
      ensure(
        u.bearing.value.distanceTo(new T.Vector2(Math.sin(d), Math.cos(d))) < 1e-6,
        "gold lane direction",
      );
      ensure(u.localBell.value.x + room.x === w.x && u.localBell.value.y + room.z === w.z, "off-centre gold");
      ensure(u.wave.value === K.radius(w) && u.rim.value === K.rim, "off-beat wave");
      const phase = FrostKnellUI.phase({ trail: t, zone: z, h: hero });
      ensure(phase.startsWith(w.index ? "第二响" : K.regions[z].call), "next peal hidden by stagger");
    };
    guide();
    e.stun = 1;
    for (const w of n.waves) {
      for (const current of n.waves) current.age = w.wind + 0.092;
      guide();
      w.spent = true;
      w.contact = w.age;
      guide();
    }
    for (const w of n.waves) w.age += 0.307;
    guide();
    ensure(
      plates.every((o) => !o.visible),
      "wake left on floor",
    );
    n.state = "quiet";
    n.waves = [];
    wake.userData.advance(0, hero);
    ensure(
      wake.children.every((o) => !o.visible),
      "lingering warning",
    );
    Art.release(wake);
    report.push(row);
    Art.release(actor);
  }
  return JSON.stringify(report);
}
run(inspect, "Bronze cast").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
