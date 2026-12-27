"use strict";
// Use the live triangle soup, animation clock and order controller. Nothing
// here reads screenshots or depends on shadow maps or WebGL being available.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  const T = THREE,
    M = FrostMissiles;
  const totals = {
    drops: 0,
    scrub: 0,
    guards: 0,
    faces: 0,
    ejections: 0,
    boards: 0,
    deflections: 0,
    misses: 0,
    ferrules: 0,
    checks: 0,
    returnArc: 0,
    walking: 0,
    casts: 0,
    sockets: 0,
    gloves: 0,
    closures: 0,
    vents: 0,
    ties: 0,
    clearance: 0,
    pressure: 0,
    join: 0,
    launch: 0,
    tilt: 0,
  };
  let where = "";
  function check(ok, name, value = "") {
    if (!ok) throw Error([where, name, value].join(" "));
  }
  function world(zone, rank = 1) {
    const g = new Frost.World(
      Frost.initial(1),
      () => {},
      () => 0.5,
    );
    g.s.wins = [3, 3, 3];
    check(g.enter(zone, rank, -1, true), "expedition");
    g.intro = 0;
    return g;
  }
  function heldBy(actor) {
    const right = actor.userData.hilt.parent.parent;
    const left = right.parent.children[right.parent.children.indexOf(right) + 1];
    const [held, fist] = left.children[0].children;
    return { held, fist };
  }
  function budget(group, meshes, vertices) {
    let n = 0,
      m = 0;
    group.traverseVisible((o) => {
      if (!o.isMesh) return;
      n++;
      m += o.geometry.attributes.position.count;
    });
    check(n <= meshes && m > 0 && m <= vertices, "draws / vertices", [n, m]);
  }
  // Transform the grip and the glove's actual triangles into the same
  // rest frame. Cast radial rays from inside the handle at each finger
  // and at the opposing heel pad. A free-floating shaft fails too.
  function glove(rig, held, fist) {
    const toGrip = held.matrixWorld.clone().invert();
    function geometry(joint) {
      const list = [];
      for (const p of rig.parts) {
        if (p.joint !== joint) continue;
        const m = toGrip.clone().multiply(joint.matrixWorld);
        const v = Array.from({ length: p.p.length / 3 }, (_, i) =>
          new T.Vector3().fromArray(p.p, i * 3).applyMatrix4(m),
        );
        const at = (k) => v[rig.geom.index.array[k] - p.offset / 3];
        for (let j = p.indexStart; j < p.indexStart + p.indexCount; j += 3)
          list.push([at(j), at(j + 1), at(j + 2)]);
      }
      check(list.length > 0, "empty palm");
      return list;
    }
    const palm = geometry(fist),
      handle = geometry(held),
      ray = new T.Ray(),
      hit = new T.Vector3();
    function radius(list) {
      let near = Infinity;
      for (const [a, b, c] of list) {
        if (ray.intersectTriangle(a, b, c, false, hit)) near = Math.min(near, hit.distanceTo(ray.origin));
      }
      return near;
    }
    for (const mid of [-0.046, -0.016, 0.014, 0.045]) {
      let front = Infinity,
        back = Infinity;
      for (let i = -4; i <= 4; i++) {
        const y = mid + i * 0.002;
        ray.origin.set(-0.003 + Math.min(0, y) * 0.101, y, 0.053 + Math.min(0, y) * 0.063);
        for (const n of [0, 1, 2, 3, 6]) {
          ray.direction.set(Math.cos((n * Math.PI) / 4), 0, Math.sin((n * Math.PI) / 4));
          const shaft = radius(handle);
          check(shaft > 0.021 && shaft < 0.0248, "shaft section", [mid, n, y, shaft]);
          const gap = radius(palm) - shaft;
          if (n === 6) back = Math.min(back, gap);
          else front = Math.min(front, gap);
          totals.pressure = Math.max(totals.pressure, -gap);
          check(gap > -0.001, "finger pierced grip", [mid, n, y, gap]);
        }
      }
      totals.clearance = Math.max(totals.clearance, front, back);
      check(front < 0.001 && back < 0.001, "unsupported shaft", [mid, front, back]);
    }
    totals.gloves++;
  }
  function chart(frame) {
    const boards = frame.children.filter((n) => n.isGroup && !n.name);
    check(boards.length === 2, "cover pair");
    const span = boards[1].rotation.y;
    check(
      span >= 0.2359 && span <= 0.5921 && Math.abs(boards[0].rotation.y + span) < 1e-7,
      "spine stops",
      span,
    );
    const map = frame.matrixWorld.clone().invert(),
      edge = new T.Vector3(),
      next = new T.Vector3();
    let prev;
    for (let i = 0; i < 3; i++) {
      const leaf = frame.getObjectByName("Turning vellum " + i);
      check(leaf && leaf.parent === (prev || frame), "unbound map", i);
      for (const end of [-0.145, 0.145]) {
        if (prev) {
          edge.set(0.069, end, 0).applyMatrix4(prev.matrixWorld);
          next.set(0, end, 0).applyMatrix4(leaf.matrixWorld);
          const gap = edge.distanceTo(next);
          totals.join = Math.max(totals.join, gap);
          check(gap < 1e-6, "page seam", gap);
        }
        edge.set(0.069, end, 0).applyMatrix4(leaf.matrixWorld).applyMatrix4(map);
        const room = -edge.z * Math.cos(span) - Math.abs(edge.x) * Math.sin(span);
        check(room > 0.032, "sheet through a cover", [i, room]);
      }
      prev = leaf;
    }
    return -span;
  }
  const labels = ["Thorn reliquary", "Gimballed fire pan", "Hinged frost codex"];
  function angle(frame, zone) {
    if (zone === 2) return chart(frame);
    return frame.children.find((o) => o.isGroup).rotation.x;
  }
  function casting(zone, elite) {
    const g = world(zone),
      u = g.enemies.find((e) => e.kind === 1);
    check(u, "missing caster");
    g.enemies = [u];
    Object.assign(u, { elite, x: 0.196, z: 0.098, angle: 1.174, squad: FrostFormation.create(0), swing: 0 });
    const dist = elite ? 4.66 : 1.341;
    Object.assign(g.h, { x: u.x + dist * Math.sin(u.angle), z: u.z + dist * Math.cos(u.angle) });
    u.squad.loft = !!elite;
    u.wind = M.channel(g, u);
    const orb = u.wind.orb,
      source = M.socket(u, orb),
      target = new T.Vector3(source.x, source.y, source.z);
    const actor = Art.contours.actor(() => Art.warrior(1, zone, [], false, null, { elite }));
    const { pose, hitSurface, hilt } = actor.userData;
    const { held, fist } = heldBy(actor);
    const frame = held.getObjectByName(labels[zone]);
    check(frame?.parent === held, "loose instrument");
    const shaft = hitSurface.parts.filter((p) => p.joint === hilt);
    const point = new T.Vector3(),
      heel = new T.Vector3();
    function sample() {
      pose(u, 0.8, g);
      actor.updateMatrixWorld(true);
      const gap = heel
        .setFromMatrixPosition(fist.matrixWorld)
        .distanceTo(point.setFromMatrixPosition(held.matrixWorld));
      check(gap < 1e-6 && held.quaternion.angleTo(fist.quaternion) < 1e-6, "slipped wrist", gap);
      if (!u.fall && !u.stun) check(Art.motion.support(shaft) >= 0.02, "staff hit floor");
      return angle(frame, zone);
    }
    let rest, open, prior;
    for (let i = 0; i <= 36; i++) {
      if (i <= 24) u.wind.t = u.wind.max * (1 - i / 24);
      else {
        u.wind = null;
        u.swing = 0.32 * (1 - (i - 24) / 12);
        u.arcCast = orb;
      }
      const q = sample();
      if (!i) {
        glove(hitSurface, held, fist);
        budget(actor, 3, 41000);
        rest = q;
      } else check((q - prior) * (i <= 24 ? 1 : -1) >= -1e-7, "hinge reversed", [i, q, prior]);
      if (i === 24 || i === 25) {
        const launch = point.set(0, M.gem, 0).applyMatrix4(hilt.matrixWorld).distanceTo(target);
        check(launch < (i === 24 ? 0.002 : 0.111), "spell left the wrong hand", launch);
        if (i === 24) {
          open = q;
          check(open - rest > [0.42, 0.96, 0.34][zone], "no visible channel", [open, rest]);
          totals.launch = Math.max(totals.launch, launch);
          totals.sockets++;
        }
      }
      prior = q;
      totals.casts++;
    }
    check(Math.abs(prior - rest) < 1e-6, "stuck after release");
    // The atlas and lone sentries have the simple ranged clock and
    // no lob. Freezing, cancelling and reopening must work there too.
    u.wind = { ranged: true, max: 1, t: 0 };
    u.arcCast = null;
    check(Math.abs(sample() - open) < 1e-6, "lone caster");
    for (const key of ["stun", "hp", "fall"]) {
      const was = u[key];
      u[key] = key === "hp" ? 0 : 0.18;
      check(Math.abs(sample() - rest) < 1e-6, "stuck open", key);
      u[key] = was;
      check(Math.abs(sample() - open) < 1e-6, "stuck shut", key);
      totals.closures++;
    }
    Art.release(actor);
  }
  // Project the actual posed surface along the face of a catch. A check
  // against attachment coordinates alone misses a cover sealed inside
  // the arm. After a breach its bent rivet should come into view too.
  function catchFace(actor, side, shed) {
    const { hitSurface: rig, plates } = actor.userData;
    const cover = plates.get(side).node,
      clasp = cover.parent,
      frame = shed ? clasp : cover;
    check(cover.visible !== shed, "wrong cover visibility", side);
    const m = frame.matrixWorld.clone().invert().multiply(rig.draw.matrixWorld);
    const layers = [[], [], []];
    for (const part of rig.parts) {
      if (part.region !== "上臂" && part.region !== "肩甲") continue;
      let mesh = part.joint;
      while (
        mesh &&
        mesh !== cover &&
        mesh !== clasp &&
        mesh !== clasp.parent &&
        mesh !== clasp.parent.parent
      )
        mesh = mesh.parent;
      if (!mesh || (shed && mesh === cover)) continue;
      const points = layers[mesh === cover ? 2 : mesh === clasp ? 1 : 0];
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i++)
        points.push(
          new T.Vector3()
            .fromBufferAttribute(rig.geom.attributes.position, rig.geom.index.array[i])
            .applyMatrix4(m),
        );
    }
    const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, 0, -1)),
      point = new T.Vector3();
    function front(points) {
      let z = -Infinity;
      for (let i = 0; i < points.length; i += 3)
        if (ray.intersectTriangle(points[i], points[i + 1], points[i + 2], false, point))
          z = Math.max(z, point.z);
      return z;
    }
    for (let j = -4; j <= 4; j++)
      for (let i = -4; i <= 4; i++) {
        if (i * i + j * j > 16) continue;
        const unit = shed ? 0.012 : 0.024;
        ray.origin.set(i * unit, j * unit, 1);
        const back = front(layers[0]);
        const z = front(layers[shed ? 1 : 2]);
        check(Number.isFinite(z) && z > back + 0.001, "catch behind drum", [side, shed, i, j, z, back]);
        totals.faces++;
      }
  }
  // Breach on either hand. Even if the skin is repainted before the
  // effect arrives, the released part must leave its last visible socket.
  function breach(actor, side) {
    const g = world(1);
    g.wave = 2;
    g.enemies.length = 0;
    g.spawn();
    const u = g.enemies[0];
    Object.assign(u, { x: 0, z: 0, angle: 0, shield: false, anchor: false });
    Object.assign(g.h, { x: side * 0.838, z: 1.28, combo: side < 0 ? 0 : 1, angle: Math.PI });
    const view = {
      game: g,
      units: new Map([[u, actor]]),
      quality: "fine",
      fx: [],
      timed(o, life, tick) {
        this.fx.push({ o, life, tick });
      },
    };
    const { pose, plates } = actor.userData;
    pose(u, g.time, g);
    actor.updateMatrixWorld(true);
    const frame = plates.get(side).node.matrixWorld.clone(),
      socket = new T.Vector3().setFromMatrixPosition(frame);
    u.strain = FrostImpact.limit(u) - 0.01;
    const hit = FrostImpact.blow(g, u, g.h, "blade", 11);
    check(hit.broken && hit.part === side, "wrong catch released", hit.part);
    if (side > 0) {
      pose(u, g.time, g);
      actor.updateMatrixWorld(true);
    }
    const record = Art.plates.burst(view, u, hit);
    check(record && view.fx.length === 1 && !Art.plates.burst(view, u, hit), "lost or double release", side);
    const piece = view.fx[0].o;
    piece.updateMatrixWorld(true);
    const matrix = piece.children[0].matrixWorld;
    check(
      frame.elements.every((v, i) => Math.abs(v - matrix.elements[i]) < 1e-6),
      "vent jumped",
      side,
    );
    const p = record.p;
    const material = hit.material === "bronze" ? "bronze" : hit.material === "scale" ? "scale" : "plate";
    const origin = Math.atan2(socket.x - u.x, socket.z - u.z);
    const direct = FrostLoadpath.separate(
      p,
      u,
      hit,
      FrostFX.contact.measured(hit.point) ?? hit.point,
      piece.children[0].scale.x,
      origin,
      FrostPhysics.surfaces[material][0],
    );
    const speed = (r) => Math.hypot(r.vx, r.vy, r.vz);
    check(Math.abs(speed(p) - speed(direct)) < 1e-7, "guide added energy");
    check(
      ["wx", "wy", "wz"].every((k) => Math.abs(p[k] - direct[k]) < 1e-7),
      "guide changed spin",
    );
    check(p.vx * Math.sin(origin) + p.vz * Math.cos(origin) > 0, "inward launch", side);
    const direction = new T.Vector3(p.vx, p.vy, p.vz).transformDirection(frame.invert());
    check(direction.z > 0 && direction.y * side > 0.42, "slot points into moving equipment", side);
    totals.ejections++;
    Art.release(piece);
  }
  function shutters() {
    const g = world(1, 2);
    g.wave = 2;
    g.enemies = [];
    g.spawn();
    const u = g.enemies[0];
    check(u?.kind === 2, "no lord");
    const actor = Art.contours.actor(() => Art.warrior(2, 1));
    const { held } = heldBy(actor);
    const vents = held.children.filter((node) => node.userData.shutter);
    check(vents.length === 5, "draught count");
    const { pose, hitSurface } = actor.userData;
    const points = hitSurface.parts.filter((p) => p.joint === held || vents.includes(p.joint));
    const shield = new T.Box3(),
      inverse = new T.Matrix4(),
      m = new T.Matrix4(),
      v = new T.Vector3();
    const windows = vents.map(() => new T.Box3());
    const cases = [-1, 1].map((d) => {
      const joint = actor.userData.plates.get(d).node.parent.parent;
      check(joint.name === "Furnace trunnion", "unlinked vent");
      return { joint, axis: new T.Vector3(), motion: 0 };
    });
    let previous,
      phase,
      open = false,
      close = false;
    for (let n = 0; n <= 150; n++) {
      if (n) g.step(0.025);
      const s = FrostRegalia.read(u);
      pose(u, g.time, g);
      actor.updateMatrixWorld(true);
      // The original lord draws three meshes alone, fourteen with
      // his two rams, and fifteen when the coil is lit.
      budget(actor, n ? 15 : 3, n ? 61500 : 56500);
      // The cup rides beside the collar as the hammer rolls past the
      // ear. The riveted front must never overturn with the upper arm.
      for (const c of cases) {
        m.copy(c.joint.parent.parent.matrixWorld).invert().multiply(c.joint.matrixWorld);
        v.set(0, 0, 1).transformDirection(m);
        check(v.z > 0.78, "reversed shoulder vent", [n, v.z]);
        if (!n) c.axis.copy(v);
        else c.motion = Math.max(c.motion, c.axis.angleTo(v));
      }
      const angles = vents.map((o) => o.rotation.x);
      for (let i = 0; i < angles.length; i++) {
        const a = angles[i];
        check(a >= 0.1079 && a <= 1.1211, "vent overtravel", a);
        check(a <= angles[2] + 1e-7 && Math.abs(a - angles[4 - i]) < 1e-7, "wrong firing order");
        if (phase && !u.stun && s?.phase === phase) {
          if (phase === "tell") check(a >= previous[i] - 1e-6, "bounced while opening");
          if (phase === "move") check(a <= previous[i] + 1e-6, "bounced while closing");
        }
      }
      for (const w of windows) w.makeEmpty();
      inverse.copy(held.matrixWorld).invert();
      for (const piece of points) {
        const slot = piece.joint.userData.shutter;
        m.multiplyMatrices(inverse, piece.joint.matrixWorld);
        for (let j = 0; j < piece.p.length; j += 3) {
          v.fromArray(piece.p, j).applyMatrix4(m);
          shield.expandByPoint(v);
          if (slot) windows[slot - 1].expandByPoint(v);
        }
      }
      for (const [i, w] of windows.entries()) {
        check(!w.isEmpty() && w.min.z > 0.1495, "shutter touched a firebrick", [n, i, w.min.z]);
        if (i) check(w.min.y > windows[i - 1].max.y, "shutter trapped neighbour", [n, i]);
      }
      phase = s?.phase;
      previous = angles;
      totals.vents++;
      if (!open && phase === "tell" && angles[0] > 1.12) {
        open = true;
        for (const key of ["stun", "hp", "fall"]) {
          const was = u[key];
          u[key] = key === "hp" ? 0 : 0.15;
          pose(u, g.time, g);
          check(
            vents.every((o) => o.rotation.x < 0.109),
            "hot after cancellation",
            key,
          );
          u[key] = was;
          pose(u, g.time, g);
          check(
            vents.every((o, i) => Math.abs(o.rotation.x - angles[i]) < 1e-7),
            "changed on rewind",
          );
        }
      }
      if (open && phase === "recover" && angles[2] < 0.109) close = true;
    }
    check(open && close, "no recoverable stroke");
    for (const c of cases) check(c.motion > 0.128, "rigid shoulder drum", c.motion);
    const limits = new T.Box3(
      new T.Vector3(-0.4271, -0.6301, -0.2541),
      new T.Vector3(0.4271, 0.7949, 0.2541),
    );
    check(limits.containsBox(shield), "shield outside fixed rim", JSON.stringify(shield));
    for (const wear of [0, 35, 72, 99, 100]) {
      const shed = wear === 100;
      pose({ ...u, fasteners: [wear, 0, wear], dents: shed ? 2 : 0, firstBreak: 1 }, g.time, g);
      actor.updateMatrixWorld(true);
      for (const side of [-1, 1]) catchFace(actor, side, shed);
    }
    for (const side of [-1, 1]) breach(actor, side);
    Art.release(actor);
  }
  function band(zone) {
    const s = Frost.initial(0);
    s.wins = [3, 3, 3];
    const g = new Frost.World(
      s,
      () => {},
      () => 0.5,
    );
    g.enter(zone);
    g.enemies = [];
    g.spawn();
    for (let i = 0; i < 400 && FrostWarband.current(g)?.phase !== "signal"; i++) g.step(1 / 60);
    const b = FrostWarband.current(g);
    check(b?.phase === "signal", "no fresh order");
    const [captain, herald] = [b.leader, b.herald].map((u) => {
      const actor = Art.warrior(u.kind, zone, [], false, null, { elite: u.elite });
      actor.userData.pose(u, g.time, g);
      return actor;
    });
    const mark = captain.getObjectByName("Captain's matching gorget"),
      flag = herald.getObjectByName("Herald's back standard");
    budget(mark, 2, 1200);
    budget(flag, 3, 2300);
    const post = flag.children.find((o) => o.isGroup).children.find((o) => o.isMesh && o.castShadow);
    const { position, normal } = post.geometry.attributes;
    const fixed = position.updateRanges[0].count / 3;
    check(fixed >= 120 && fixed <= 200, "unbounded tie upload", fixed);
    const local = new T.Vector3();
    function at(attr, i) {
      return local.fromBufferAttribute(attr, i).applyQuaternion(flag.quaternion);
    }
    const supports = [position, normal].map((attr) =>
      Array.from({ length: fixed }, (_, i) => at(attr, i).clone()),
    );
    const base = flag.quaternion.clone();
    const frame = herald.getObjectByName(labels[zone]);
    let rest,
      turn = 0;
    for (let n = 0; n < 13; n++) {
      g.time += 0.057;
      b.herald.angle = n * 0.517;
      // Hold render time fixed for the cancellation comparison. The
      // brass gimbal also has an idle swing on the ambient clock.
      if (n === 12) {
        b.age = 0;
        herald.userData.pose(b.herald, g.time, g);
        rest = angle(frame, zone);
      }
      b.age = (b.span * n) / 12;
      herald.userData.pose(b.herald, g.time, g);

      turn = Math.max(turn, base.angleTo(flag.quaternion));
      for (const [j, attr] of [position, normal].entries()) {
        check(attr.updateRanges.length === 1 && attr.updateRanges[0].count === 3 * fixed, "unbounded update");
        for (let i = 0; i < fixed; i++)
          totals.tilt = Math.max(totals.tilt, at(attr, i).distanceTo(supports[j][i]));
      }
      totals.ties++;
    }
    check(turn > 2.76 && totals.tilt < 1e-6, "strap slid under the pole", [turn, totals.tilt]);
    check(angle(frame, zone) > rest + 0.3, "spell did not mirror signal");
    FrostWarband.contact(g, b.herald, { source: "blade" });
    herald.userData.pose(b.herald, g.time, g);
    check(b.phase === "broken" && Math.abs(angle(frame, zone) - rest) < 1e-6, "active after interruption", [
      b.phase,
      angle(frame, zone),
      rest,
    ]);
    Art.release(captain);
    Art.release(herald);
  }
  // Test the posed triangles. A bounding sphere alone would reject the
  // natural overlap of the empty space between an antler and its fork.
  function clearance(rig, target, source, probe = "visor") {
    const board = probe === "board",
      legs = probe === "stride";
    const { geom } = rig,
      pos = geom.attributes.position,
      indices = geom.index.array;
    function facets(group, rim = false, exact = board) {
      const list = [];
      for (const part of rig.parts) {
        let p = part.joint;
        while (p && !group.includes(p)) p = exact ? null : p.parent;
        if (!p) continue;
        for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
          // The grip and its two leather collars intentionally overlap
          // the gauntlet. Keep the rim and both faces of the board.
          if (rim) {
            const handle = (k) => {
              const j = 3 * indices[i + k] - part.offset,
                p = part.p;
              return Math.abs(p[j]) < 0.074 && Math.abs(p[j + 1]) < 0.254 && p[j + 2] < -0.03;
            };
            if (handle(0) && handle(1) && handle(2)) continue;
          }
          list.push({ id: i, box: new T.Box3(), a: new T.Vector3(), b: new T.Vector3(), c: new T.Vector3() });
        }
      }
      check(list.length > 0, "no triangles");
      return list;
    }
    const blades = facets(source, false, probe !== "visor"),
      visor = facets([target], board);
    const bounds = new T.Box3(),
      ray = new T.Ray(),
      touch = new T.Vector3();
    function set(f) {
      f.a.fromBufferAttribute(pos, indices[f.id]);
      f.b.fromBufferAttribute(pos, indices[f.id + 1]);
      f.c.fromBufferAttribute(pos, indices[f.id + 2]);
      f.box.makeEmpty().expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c);
    }
    function crosses(f, q) {
      function edge(a, b) {
        ray.origin.copy(a);
        ray.direction.subVectors(b, a);
        return (
          ray.intersectTriangle(q.a, q.b, q.c, false, touch) &&
          touch.distanceToSquared(a) < ray.direction.lengthSq()
        );
      }
      return edge(f.a, f.b) || edge(f.b, f.c) || edge(f.c, f.a);
    }
    return () => {
      bounds.makeEmpty();
      for (const q of visor) {
        set(q);
        bounds.union(q.box);
      }
      for (const f of blades) {
        set(f);
        if (!bounds.intersectsBox(f.box)) continue;
        for (const q of visor)
          if (q.box.intersectsBox(f.box) && (crosses(f, q) || crosses(q, f)))
            throw Error(
              [
                where,
                probe === "return"
                  ? "ferrule through cuirass or leg"
                  : legs
                    ? "equipment caught the leg"
                    : board
                      ? "board caught arm or blade"
                      : "steel through visor",
                totals.guards,
                q.id,
                f.id,
              ].join(" "),
            );
      }
      if (probe === "return") totals.ferrules++;
      else if (legs) totals.walking++;
      else if (board) totals.boards++;
      else totals.guards++;
    };
  }
  // Freeze at a real practice frame, scrub backwards and return before a
  // lethal hit. The training room normally prevents death, so leave its
  // protection only after the recording closes, keeping the live actors.
  function handoff(view, actor, u, zone, elite) {
    const { hero, game: g } = view;
    const { hilt, guardPlate } = actor.userData;
    const scene = new T.Scene(),
      dt = 1 / 60;
    scene.add(hero, actor);
    Object.assign(view, {
      scene,
      items: new Map(),
      camera: new T.PerspectiveCamera(49.5, 1.6, 0.093, 183),
      light: new T.DirectionalLight(),
      gl: { shadowMap: {}, render() {} },
      ctx: { clearRect() {} },
      chase: { ...FrostChase.state(), trim: { update() {} } },
      focus: g.h,
      ring: new T.Group(),
      w: 1100,
      h: 686,
      cameraStep() {},
      timed(o, life, tick) {
        scene.add(o);
        this.fx.push({ o, life, tick, at: this.t });
      },
    });
    view.treads = FrostFX.treads.create(view);
    const clips = [];
    function draw() {
      hero.userData.pose(FrostFencing.pose(g), view.t, g);
      if (u.wind) Art.bindSteel.approach(view, u, actor);
      actor.userData.pose(u, view.t, g);
      scene.updateMatrixWorld(true);
      const count = clips.length;
      FrostRewind.record(view);
      if (view.rewind.clips.length > count) clips.push(hilt.matrixWorld.clone());
    }
    u.wind = FrostThreat.start(g, u);
    for (let n = 0; u.wind && n < 100; n++) {
      draw();
      view.t += dt;
      FrostThreat.advance(g, u, u.wind, dt);
    }
    check(!u.wind && u.swing > 0, "blade never released");
    const end = (elite ? [1, 7, 14] : [0, 6, 11])[zone];
    for (let i = 0; i < end; i++) {
      draw();
      g.step(dt);
      view.t += dt;
    }
    draw();
    check(!!actor.userData.bind, "lost live blade");
    const arms = [hilt, hilt.parent, hilt.parent.parent, guardPlate];
    const live = arms.map((o) => o.matrixWorld.clone());
    const clock = g.time;
    FrostStill.start(view);
    const tape = view.frozen.review;
    check(tape && clips.length > 4, "failed to open recording");
    for (const j of [clips.length - 2, 0, 3, clips.length - 1, 2]) {
      FrostRewind.seek(view, tape, j);
      const delta = clips[j].elements.map((v, i) => Math.abs(v - hilt.matrixWorld.elements[i]));
      check(Math.max(...delta) < 0.00001, "frozen grip drift", j);
      totals.scrub++;
    }
    FrostStill.stop(view);
    check(
      g.time === clock && arms.every((o, i) => o.matrixWorld.equals(live[i])),
      "seeking disturbed the grip",
    );
    const direction = hilt.getWorldQuaternion(new T.Quaternion());
    g.practice = null;
    g.wave = 3;
    u.hp = 57;
    u.max = 88;
    g.hit(u, 300, "blade", g.h, 1);
    g.step(dt);
    view.t += dt;
    check(u.hp <= 0 && !g.enemies.includes(u), "guard still standing");
    FrostView.prototype.poseUnits.call(view);
    const drop = view.fx.find((t) => t.o.userData.thrown);
    const fall = view.fx.find((t) => t.o === actor);
    check(fall && drop, "lost body or detached steel");
    const change = (o, m) =>
      o.getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3().setFromMatrixPosition(m));
    const steel = drop.o.children[0];
    check(
      direction.angleTo(steel.getWorldQuaternion(new T.Quaternion())) < 0.00001,
      "blade rotated at release",
    );
    fall.tick(0);
    actor.updateMatrixWorld(true);
    for (const [i, o] of arms.entries())
      check(change(o, live[i]) < 0.00001, "fatal grip snap", [i, change(o, live[i])]);
    check(!actor.userData.bind && !actor.userData.carry, "ghost hand constraint");
    fall.tick(0.053);
    actor.updateMatrixWorld(true);
    const early = arms.map((o) => o.matrixWorld.clone());
    fall.tick(0.053);
    actor.updateMatrixWorld(true);
    for (const [i, o] of arms.entries())
      check(change(o, early[i]) < 0.00001, "freeze drift during fall", [i, change(o, early[i])]);
    fall.tick(0.35);
    actor.updateMatrixWorld(true);
    check(change(hilt, live[0]) > 0.12, "rig did not collapse");
    totals.drops++;
    for (const f of view.fx) Art.release(f.o);
    Art.release(hero);
  }
  function shoulders(zone, elite, attack = "cut") {
    const block = attack === "block",
      recoil = attack === "recoil",
      miss = attack === "miss" || recoil || (attack === "release" && !elite);
    let view;
    const g = new Frost.World(
      Frost.initial(1),
      (name, p) => {
        if (!view) return;
        if (name === "counter") {
          Art.bindSteel.finish(view, p);
          if (attack === "miss" && !p.struck && !p.blocked) totals.misses++;
        }
        if (name === "deflect" && FrostFX.surface.parry(view, p)) totals.deflections++;
        if (name === "contact" && p.defender) FrostFX.surface.resolve(view, p);
      },
      () => 0.54,
    );
    g.s.wins = [3, 3, 3];
    FrostFencing.practice(g, zone, 7);
    g.intro = 0;
    const u = g.enemies[0],
      h = g.h;
    g.enemies = [u];
    Object.assign(h, { x: 0, z: 0, angle: 0 });
    Object.assign(u, {
      elite,
      x: 0,
      z: miss ? 2.48 : block ? 1.421 : 1.82,
      angle: Math.PI,
      cool: 8,
      stun: 0,
    });
    // Replace the practice dummy's always-raised shield. A fighting
    // guard lowers it before committing the weapon hand.
    u.buckler = elite ? FrostBulwark.create(zone) : null;
    if (u.buckler) u.buckler.wait = 3;
    if (block) {
      FrostFencing.guard(g, { x: 0, z: 1 }, "key");
      if (zone === 1) FrostBrace.adjust(g, true);
      for (let i = 0; i < 67; i++) FrostFencing.step(g, 1 / 120);
    }
    const hero = FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip);
    const actor = Art.contours.actor(() => Art.warrior(0, zone, [], false, null, { elite }));
    view = { game: g, hero, units: new Map([[u, actor]]), t: 1, quality: "fast", fx: [] };
    if (attack === "release") return handoff(view, actor, u, zone, elite);
    const rig = actor.userData;
    const caps = [];
    actor.traverse((o) => {
      if (o.name === ["Grove antler", "Wrought stop", "Rime quills"][zone]) caps.push(o);
    });
    check(caps.length === 2, "lost shoulder pair");
    for (const o of caps) {
      const side = Math.sign(o.parent.position.x);
      check(rig.plates.get(side).node.parent.parent === o.parent, "badge displaced");
      const width = [0.303, 0.26, 0.368][zone] * (elite ? 1.047 : 1);
      for (const part of rig.hitSurface.parts)
        if (part.joint === o)
          for (let i = 0; i < part.p.length; i += 3)
            check(Math.abs(part.p[i]) <= width, "overwide pauldron", part.p[i]);
    }
    const inspect = clearance(rig.hitSurface, Art.foeTailor.visor(actor), caps);
    const forearm = rig.guardPlate.parent;
    const plate = clearance(rig.hitSurface, rig.guardPlate, [forearm, forearm.parent, rig.hilt], "board");
    const legs = rig.footsteps.soles.flatMap(({ leg }) => [leg.thigh, leg.shin]);
    // During the outside turn the cutting edge may be far from the body
    // while the counterweight has already passed through the chest.
    const ferrule =
      miss && zone === 0
        ? clearance(rig.hitSurface, rig.hilt, [rig.hilt.parent.parent.parent, ...legs], "return")
        : null;
    const dt = 1 / (block || miss ? 60 : 40);
    // A real miss must not turn the head or point back through the guard.
    // Measure the complete weapon, never the three local Euler angles.
    const edge = new T.Quaternion();
    let previous = null,
      elapsed = 0;
    let swing = false,
      raised = 0;
    u.wind = FrostThreat.start(g, u);
    for (let n = 0; n < 48; n++) {
      hero.userData.pose(FrostFencing.pose(g), view.t, g);
      if (u.wind) Art.bindSteel.approach(view, u, actor);
      rig.pose(u, view.t, g);
      inspect();
      plate();
      if (miss && !u.wind) {
        if (previous && (rig.bind?.miss || recoil)) ferrule?.();
        rig.hilt.getWorldQuaternion(edge);
        if (previous) {
          const spin = edge.angleTo(previous);
          totals.returnArc = Math.max(totals.returnArc, spin);
          check(spin < 0.371, "weapon turned through its guard", spin);
        } else previous = new T.Quaternion();
        previous.copy(edge);
      }
      raised = Math.max(raised, ...caps.map((a) => Math.abs(a.rotation.z)));
      view.t += dt;
      if (u.wind) FrostThreat.advance(g, u, u.wind, dt);
      else if (u.swing > 0 || (recoil && elapsed < 25)) {
        // A stray hit reaches the guard midway through the withdrawal.
        // After the hand constraint clears, the knee still folds forward.
        if (recoil && elapsed++ === 14) {
          g.crossfire(u, h);
          check(u.stun > 0, "guard did not buckle");
          totals.checks++;
        }
        swing = true;
        g.step(dt);
      } else break;
    }
    check(swing && raised > 0.05, "joint never worked", raised);
    if (miss && !recoil) {
      // Follow the end of the missed stroke into a complete stride.
      // The ferrule used to pierce the thigh and the opposite knee
      // went through the shield as it came up behind the lower edge.
      const start = rig.footsteps.state.steps;
      const blade = clearance(rig.hitSurface, rig.hilt, legs, "stride");
      const shield = clearance(rig.hitSurface, rig.guardPlate, legs, "stride");
      h.z = -5;
      u.walk = 0;
      for (let i = 0; i < 36; i++) {
        if (i > 2 && i < 32) {
          u.walk += 0.25;
          u.z -= 2.15 / 40;
        }
        view.t += 1 / 40;
        rig.pose(u, view.t, g);
        check(!rig.bind && !rig.stand && !rig.carry, "stale blade constraint");
        if (i % 2 === 0) {
          blade();
          shield();
        }
      }
      check(rig.footsteps.state.steps > start, "miss never became a stride");
    }
    Art.release(actor);
    Art.release(hero);
  }
  for (const low of [false, true]) {
    Art.configure(low);
    where = low ? "low forge" : "forge";
    shutters();
    for (let zone = 0; zone < 3; zone++) {
      where = (low ? "low " : "normal ") + zone;
      casting(zone, low ? zone + 1 : 0);
      band(zone);
      shoulders(zone, low ? 1 : 0);
      shoulders(zone, low ? 1 : 0, "block");
      shoulders(zone, low ? 1 : 0, "miss");
      shoulders(zone, low ? 1 : 0, "release");
      if (!low && !zone) shoulders(zone, 0, "recoil");
    }
  }
  check(totals.drops === 6 && totals.scrub === 30, "missing fatal handoff");
  check(totals.walking === 216, "incomplete stride probes", totals.walking);
  check(totals.checks === 1, "missed recoil");
  check(totals.ferrules >= 49, "incomplete ferrule checks", totals.ferrules);
  check(totals.misses === 6, "outside weapon reach", totals.misses);
  check(totals.returnArc > 0.12, "inactive weapon");
  check(totals.deflections === 6, "deflected grip never tested", totals.deflections);
  return totals;
}
async function run() {
  await desktop(
    "host-armor-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const page = await open();
      console.log(
        "Hinged shields, caster grips, spell sockets and herald ties",
        await page.evaluate(inspect),
      );
      check();
    },
    { rig: true, timeout: 220000 },
  );
}
if (require.main === module)
  run().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
  });
