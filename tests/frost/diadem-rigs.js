"use strict";
// Test the actual mesh, using the frames that can be held in the field guide.
// All overlap tests run on a CPU browser. No WebGL or art snapshots required.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const T = THREE,
    G = FrostTactics;
  const check = (ok, message) => {
    if (!ok) throw Error(message);
  };
  const totals = {
    models: [],
    links: 0,
    chainProbes: 0,
    chainPoses: 0,
    poses: 0,
    triangles: 0,
    probes: 0,
    releases: 0,
    controls: 0,
    contacts: 0,
  };
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    d = a.clone(),
    e = a.clone(),
    f = a.clone(),
    p = a.clone();
  const ray = new T.Ray(),
    target = new T.Box3();
  function edge(i, j, k, l, m) {
    ray.origin.copy(i);
    ray.direction.subVectors(j, i);
    return (
      ray.intersectTriangle(k, l, m, false, p) && p.distanceToSquared(i) < ray.direction.lengthSq() - 1e-8
    );
  }
  // Bind-space points are independent of the active LOD and the lighting
  // normals. Use the current joints after IK and after the fall have settled.
  function piece(joint, points, idx, region, forged = false) {
    const local = new T.Box3().setFromArray(points),
      box = new T.Box3(),
      coords = new Float32Array(points.length);
    return {
      joint,
      box,
      coords,
      idx,
      region,
      project() {
        box.copy(local).applyMatrix4(joint.matrixWorld);
      },
      map() {
        for (let i = 0; i < points.length; i += 3)
          p.fromArray(points, i).applyMatrix4(joint.matrixWorld).toArray(coords, i);
        if (forged) box.setFromArray(coords);
      },
    };
  }
  const face = new T.Box3();
  // The small part comes first. Map both pieces into the same space before
  // comparing triangle edges in both directions, including each back face.
  function intersects(q, r) {
    if (!q.box.intersectsBox(r.box)) return false;
    const u = q.coords,
      v = r.coords;
    for (let j = 0; j < r.idx.length; j += 3) {
      d.fromArray(v, 3 * r.idx[j]);
      e.fromArray(v, 3 * r.idx[j + 1]);
      f.fromArray(v, 3 * r.idx[j + 2]);
      face.makeEmpty().expandByPoint(d).expandByPoint(e).expandByPoint(f);
      if (!q.box.intersectsBox(face)) continue;
      for (let k = 0; k < q.idx.length; k += 3) {
        a.fromArray(u, 3 * q.idx[k]);
        b.fromArray(u, 3 * q.idx[k + 1]);
        c.fromArray(u, 3 * q.idx[k + 2]);
        target.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
        if (!target.intersectsBox(face)) continue;
        if (q.region === "chain") totals.chainProbes++;
        else totals.probes++;
        if (
          edge(a, b, d, e, f) ||
          edge(b, c, d, e, f) ||
          edge(c, a, d, e, f) ||
          edge(d, e, a, b, c) ||
          edge(e, f, a, b, c) ||
          edge(f, d, a, b, c)
        )
          return true;
      }
    }
    return false;
  }
  // Recover the actual wire rings in bind space *after* fitting the coat.
  // A neighbour should pass through the inside once without piercing the metal.
  function inspectBelt(actor, zone) {
    const { parts, geom } = actor.userData.hitSurface;
    const index = geom.index.array,
      shape = new T.TorusGeometry(1, 0.3, 3, 6);
    const pattern = shape.index.array,
      span = shape.attributes.position.array.length;
    const links = [],
      plates = [],
      jackets = [];
    for (const { joint, p: points, indexStart, indexCount, region, offset } of parts) {
      if (region !== "躯干" && region !== "裙甲" && region !== "袍摆") continue;
      const rest = [],
        end = indexStart + indexCount;
      for (let j = indexStart; j < end; ) {
        const base = index[j] - pattern[0];
        if (
          joint.userData.flaps &&
          j + pattern.length <= end &&
          pattern.every((n, i) => index[j + i] === base + n)
        ) {
          const start = base * 3 - offset;
          const mesh = points.subarray(start, start + span);
          // Three vertices span the wire section. The fourth row and seventh column repeat the seams.
          const midline = Array.from({ length: 6 }, (_, i) =>
            new T.Vector3()
              .fromArray(mesh, i * 3)
              .add(a.fromArray(mesh, (i + 7) * 3))
              .add(a.fromArray(mesh, (i + 14) * 3))
              .multiplyScalar(1 / 3),
          );
          links.push({ midline, ...piece(joint, mesh, pattern, "chain", true) });
          j += pattern.length;
        } else {
          rest.push(index[j] - offset / 3, index[j + 1] - offset / 3, index[j + 2] - offset / 3);
          j += 3;
        }
      }
      (region !== "躯干" ? plates : jackets).push(piece(joint, points, rest, region, true));
    }
    shape.dispose();
    check(
      links.length === 11 && plates.length >= 2,
      "belt geometry " + [zone, links.length, plates.length],
    );
    actor.updateMatrixWorld(true);
    for (const patch of jackets) patch.map();
    for (const [i, link] of links.entries()) {
      link.map();
      for (const point of link.midline) point.applyMatrix4(link.joint.matrixWorld);
      for (const patch of jackets)
        if (intersects(link, patch)) throw Error("chain in coat " + [zone, i, ...p.toArray()]);
      for (let j = 0; j < i; j++)
        if (intersects(link, links[j])) throw Error("chain in chain " + [zone, j, i, ...p.toArray()]);
      const loop = link.midline;
      const centre = loop.reduce((sum, v) => sum.add(v), new T.Vector3()).multiplyScalar(1 / loop.length);
      const pierces = (u, v) => loop.some((w, j) => edge(u, v, centre, w, loop[(j + 1) % loop.length]));
      if (i === 0 || i === links.length - 1) {
        // At least one edge of the stud must penetrate the hole. No
        // triangle on the jacket may intersect the actual wire.
        const pinned = jackets.some((patch) => {
          if (patch.joint !== link.joint) return false;
          const ids = patch.idx;
          for (let j = 0; j < ids.length; j += 3) {
            a.fromArray(patch.coords, ids[j] * 3);
            b.fromArray(patch.coords, ids[j + 1] * 3);
            c.fromArray(patch.coords, ids[j + 2] * 3);
            if (pierces(a, b) || pierces(b, c) || pierces(c, a)) return true;
          }
          return false;
        });
        check(pinned, "floating chain " + [zone, i]);
      }
      if (!i) continue;
      const prev = links[i - 1].midline;
      let entries = 0;
      for (let k = 0; k < prev.length; k++) if (pierces(prev[k], prev[(k + 1) % prev.length])) entries++;
      check(entries === 1, "open chain " + [zone, i, entries]);
    }
    totals.links += links.length;
    return (label) => {
      totals.chainPoses++;
      for (const link of links) link.map();
      for (const plate of plates) {
        plate.map();
        for (const [i, link] of links.entries())
          if (intersects(link, plate)) throw Error("chain in plate " + [zone, label, i, ...p.toArray()]);
      }
    };
  }
  function test(actor, head, z, forged = false) {
    const { parts, draw, geom } = actor.userData.hitSurface;
    const partsInMotion = [],
      rest = [];
    const { iris, lids } = head.userData.expression;
    for (const { joint, p, indexStart, indexCount, offset, region } of parts) {
      const movable = forged
        ? region === "前臂" || region === "盾牌"
        : joint.parent?.userData.diadem != null;
      if (forged) {
        if (!movable && !["胸甲", "躯干", "头部", "肩甲"].includes(region)) continue;
      } else if (movable) check(region === "头部", "missing contact region");
      // The rivets are deliberately joined to the shell. Protect the
      // lids, eyes, both hands, pauldrons, weapons and their accessories.
      else if (region === "头部" && !iris.includes(joint) && !lids.includes(joint)) continue;
      const indices = geom.index.array.subarray(indexStart, indexStart + indexCount);
      (movable ? partsInMotion : rest).push(
        piece(
          joint,
          p,
          Uint32Array.from(indices, (n) => n - offset / 3),
          region,
          forged,
        ),
      );
    }
    if (!forged)
      actor.traverse((o) => {
        if (!o.isMesh || o === draw || o.isInstancedMesh || o.material.transparent) return;
        const mesh = o.geometry;
        rest.push(
          piece(
            o,
            mesh.attributes.position.array,
            mesh.index?.array || Uint32Array.from({ length: mesh.attributes.position.count }, (_, n) => n),
            "mechanism",
          ),
        );
      });
    check(partsInMotion.length >= 8, forged ? "missing guard" : "detached crown");
    const limits = new T.Box3();
    return (label) => {
      actor.updateMatrixWorld(true);
      totals.poses++;
      limits.makeEmpty();
      for (const q of partsInMotion) {
        q.project();
        q.map();
        limits.union(q.box);
      }
      check(
        Number.isFinite(limits.min.y + limits.max.z) && limits.min.y > -0.01,
        "bad joint transform " + label,
      );
      for (const r of rest) {
        r.project();
        if (!limits.intersectsBox(r.box)) continue;
        r.map();
        for (const q of partsInMotion) {
          if (forged && q.region === "前臂" && r.region !== "胸甲") continue;
          if (intersects(q, r)) {
            throw Error(
              [
                z,
                label,
                forged ? q.region : q.joint.parent.userData.diadem,
                r.region,
                ...head
                  .worldToLocal(p)
                  .toArray()
                  .map((n) => +n.toFixed(3)),
              ].join("/"),
            );
          }
        }
      }
    };
  }
  // Keep the hammer above the player's head inside F2 at the default
  // zoom. The shield may cross the lens briefly, but can't hide the
  // knight through the full windup when standing at the valve.
  function inspectForge(actor, head) {
    const s = Frost.initial(0);
    s.wins = [3, 3, 3];
    const g = new Frost.World(
      s,
      () => {},
      () => 0.5,
    );
    check(g.enter(1, 2, -1, true), "forge locked");
    g.wave = 2;
    g.enemies = [];
    g.spawn();
    const owner = g.enemies[0],
      h = g.h;
    for (const override of [
      { rank: 1, kindling: null },
      { wave: 2 },
      { leg: {} },
      { prism: {} },
      { practice: true },
      { zone: 0 },
      { zone: 2 },
    ])
      check(!FrostChase.framing({ ...g, ...override }, owner), "forge leaked " + JSON.stringify(override));
    check(FrostChase.framing({ ...g, rank: 1, kindling: {} }, owner)?.height > 5, "missing story framing");
    Object.assign(h, { x: 0, z: 1, angle: Math.PI });
    const cam = new T.PerspectiveCamera(49.5, 1.6, 0.1, 100),
      projection = new T.Matrix4(),
      model = new T.Matrix4();
    const direction = new T.Vector3(),
      sight = new T.Raycaster();
    const verify = test(actor, head, 1, true);
    const stats = { views: 0, head: 0, front: 0, chest: 0, peak: 0, feet: 0 };
    function blocked(y) {
      direction.set(h.x, y, h.z).sub(cam.position);
      sight.far = direction.length();
      sight.set(cam.position, direction.normalize());
      return sight.intersectObject(actor.userData.hitSurface.draw, false).length > 0 ? 1 : 0;
    }
    function frame() {
      const state = FrostChase.state();
      FrostChase.track(g, state, 1 / 60);
      const q = FrostChase.pose(state, h);
      cam.position.set(q.x, q.y, q.z);
      cam.lookAt(q.tx, q.ty, q.tz);
      cam.updateMatrixWorld();
      projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      actor.traverseVisible((o) => {
        if (!o.isMesh || !o.castShadow || o.isSprite || o.isInstancedMesh) return;
        const m = model.multiplyMatrices(projection, o.matrixWorld).elements;
        const v = o.geometry.attributes.position.array;
        for (let i = 0; i < v.length; i += 3) {
          const x = v[i],
            y = v[i + 1],
            z = v[i + 2];
          const dy = x * m[1] + y * m[5] + z * m[9] + m[13];
          if (dy <= 0) continue;
          const top = dy / (x * m[3] + y * m[7] + z * m[11] + m[15]);
          if (top > stats.peak) stats.peak = top;
        }
      });
      stats.feet = Math.max(stats.feet, -direction.set(h.x, 0, h.z).project(cam).y);
    }
    for (let i = 0; i < 237; i++) {
      g.step(1 / 60);
      const phase = FrostRegalia.read(owner);
      if (!phase || !["tell", "move", "recover"].includes(phase.phase) || i % 9) continue;
      const start = phase.before;
      const { x, z } = h;
      for (const span of [1.453, 2.31, 4.63]) {
        let posed = false;
        for (const angle of [-1.571, -0.814, -0.213, 0, 0.402, 0.814, 1.128, 1.28, 1.42, 2.384, Math.PI]) {
          Object.assign(
            h,
            FrostRegalia.world(phase, Math.sin(angle) * span, Math.cos(angle) * span, owner),
          );
          if (span < 2.49 || !posed) {
            phase.before = { ...start, x: h.x, z: h.z };
            actor.userData.pose(owner, g.time, g);
            actor.updateMatrixWorld(true);
            if (span === 1.453 && [0, 0.402, 0.814].includes(angle)) verify("forge/" + i + "/" + angle);
            posed = true;
          }
          frame();
          stats.views++;
          const mask = blocked(1.73);
          stats.head += mask;
          if (span === 1.453 && angle === 0.814) stats.front += mask;
          stats.chest += blocked(1.17);
        }
      }
      Object.assign(h, { x, z });
      phase.before = start;
    }
    check(
      stats.views >= 495 && stats.peak > 0.68 && stats.peak < 0.97 && stats.feet < 0.9,
      JSON.stringify(stats),
    );
    check(
      stats.front <= 3 && stats.head < 0.08 * stats.views && stats.chest < 0.08 * stats.views,
      JSON.stringify(stats),
    );
    totals.forge = stats;
  }
  for (let zone = 0; zone < 3; zone++) {
    const state = G.state();
    G.open(state, "crown", zone);
    const [cast, stroke] = G.lesson(state).moves;
    const actor = Art.warrior(2, zone),
      joints = [];
    let head;
    actor.traverse((o) => {
      if (o.userData.expression) head = o;
      if (o.userData.diadem != null) joints.push(o);
    });
    check(head && joints.length === 4, "joint count");
    const f = actor.userData.hitSurface,
      triangles = f.geom.index.count / 3;
    totals.triangles += triangles;
    // Keep the full body under its original ceiling, including the mail collar.
    check(triangles < [29540, 33534, 30622][zone] + 390, "triangle budget " + [zone, triangles]);
    const count = (matches) =>
      f.parts.reduce((n, part) => n + (matches(part) ? part.indexCount / 3 : 0), 0);
    const crown = count((part) => joints.includes(part.joint.parent));
    const torso = count((part) => part.region === "躯干");
    const headCount = count((part) => part.region === "头部");
    check(crown > 0 && crown < 390, "crown triangle budget " + [zone, crown]);
    check(headCount <= [3252, 3648, 2578][zone], "head triangle budget " + [zone, headCount]);
    check(torso > 0 && torso <= [6610, 5720, 7770][zone], "mail and collar budget " + [zone, torso]);
    totals.models.push({ zone, triangles, crown, torso, head: headCount });
    const wing = (d) => joints.find((o) => o.userData.diadem === d);
    const locks = joints.filter((o) => !o.userData.diadem);
    check(wing(1) && wing(-1) && locks.length === 2, "mounts");
    const snapshot = () => joints.flatMap((o) => [...o.position.toArray(), ...o.quaternion.toArray()]);
    G.seek(cast, 0, 0);
    let t = 0.2;
    actor.userData.pose(cast.e, t, cast.g);
    const initial = snapshot(),
      scan = test(actor, head, zone),
      belt = inspectBelt(actor, zone),
      width = locks[1].position.x;
    function pose(c, label) {
      const u = c.e,
        gameplay = [u.x, u.z, u.hp, u.angle, u.dents, u.firstBreak, u.fasteners?.join("/")].join();
      actor.userData.pose(u, (t += 1 / 40), c.g);
      scan(label);
      belt(label);
      check(
        [u.x, u.z, u.hp, u.angle, u.dents, u.firstBreak, u.fasteners?.join("/")].join() === gameplay,
        "simulation changed",
      );
    }
    for (const seq of [cast, stroke]) {
      for (let j = 0; j <= 35; j++)
        for (const dents of [0, 3]) {
          G.seek(seq, (seq.duration * j) / 35, dents);
          pose(seq, seq.id + "/" + j + "/" + dents);
        }
    }
    for (let j = 0; j <= 24; j++)
      for (const dents of [0, 3]) {
        G.seek(cast, cast.tell + cast.span + (cast.rest * j) / 24, dents);
        Object.assign(cast.s, { phase: "recover", outcome: "break" });
        pose(cast, "counter/" + j + "/" + dents);
        // The same counter can land while a physical breach remains.
        const after = (j * cast.rest) / 24;
        Object.assign(cast.e, { staggered: Math.max(0, 0.439 - after), breach: 1.66 - after });
        pose(cast, "stagger/" + j + "/" + dents);
      }
    for (let j = 0; j <= 24; j++)
      for (const dents of [0, 3]) {
        G.seek(stroke, stroke.duration, dents);
        Object.assign(stroke.e, { walk: 0.367 * j, swing: 0.55 * (1 - j / 24) });
        pose(stroke, "running swing/" + j + "/" + dents);
      }
    // Apply a real physical blow from either flank, including late
    // windups and recovery. The field guide's pose mannequin normally
    // has staggered=0. A newly spawned campaign lord omits that field.
    for (const c of [cast, stroke]) {
      for (let j = 0; j <= 48; j++)
        for (const dents of [0, 1, 2])
          for (const direction of [1, -1]) {
            G.seek(c, (c.duration * j) / 48, dents);
            const { e: u, g } = c;
            u.fasteners = [0, 0, 0];
            u.firstBreak = direction;
            delete u.staggered;
            u.strain = dents === 0 ? 0 : FrostImpact.limit(u) - 1;
            u.stun = 0;
            u.hp = u.max;
            FrostPhysics.clear(u);
            g.h.combo = dents;
            const angle = u.angle + direction * (j % 2 ? 0.583 : 1.814);
            const from = { x: u.x + Math.sin(angle) * 1.681, z: u.z + Math.cos(angle) * 1.681 };
            const hit = FrostImpact.blow(g, u, from, "blade", dents ? 29 : 9, dents === 2, 0);
            const age = ((j * 7 + zone + dents * 3 + direction + 2) % 17) / 17;
            FrostImpact.decay(u, age * 0.213);
            check(hit.point && u.reaction, "missing contact");
            totals.contacts++;
            pose(c, "impact-" + c.id + "/" + j + "/" + dents + "/" + direction);
          }
    }
    G.seek(cast, cast.duration, 0);
    FrostPhysics.clear(cast.e);
    cast.e.fasteners = [0, 0, 0];
    for (const first of [-1, 1]) {
      G.seek(stroke, 0, 1);
      stroke.e.firstBreak = first;
      stroke.e.fasteners = [0, 0, 0];
      pose(stroke, "left/right");
      check(
        Math.abs(wing(first).rotation.z) > 0.16 && Math.abs(wing(-first).rotation.z) < 0.001,
        "wrong side",
      );
      check(width === locks[1].position.x, "opened early");
      for (let dents = 1; dents <= 3; dents++) {
        const side = [first, -first, 0][dents - 1];
        let previous = 0,
          peak = 0;
        for (let j = 0; j <= 15; j++) {
          G.seek(stroke, 0, dents);
          const span = 0.213;
          const u = stroke.e;
          u.fasteners = [0, 0, 0];
          u.fasteners[side + 1] = 100;
          u.firstBreak = first;
          u.reaction = {
            span,
            life: span * (1 - j / 15),
            hit: {
              x: u.x,
              z: u.z,
              source: "arrow",
              part: side,
              local: side,
              side: first,
              force: 1.26,
              forward: 0.32,
              point: { x: u.x, y: 2, z: u.z, push: first * 1.32, speed: 6, elastic: 0.18, vertical: 0.4 },
              wear: { part: side, wear: 32, broken: true },
            },
          };
          pose(stroke, "release/" + side + "/" + j);
          const pressure = side ? Math.abs(wing(side).rotation.z) : locks[1].position.x - width;
          if (j) check(Math.abs(pressure - previous) < 0.191, "hinge popped");
          peak = Math.max(peak, pressure);
          previous = pressure;
        }
        check(peak >= (side ? 0.16 : 0.026), "release did not travel");
        totals.releases++;
      }
    }
    G.seek(cast, 0, 0);
    cast.e.fasteners = [0, 0, 0];
    pose(cast, "reverse");
    check(JSON.stringify(initial) === JSON.stringify(snapshot()), "marks survived repair");
    f.repose();
    check(JSON.stringify(initial) === JSON.stringify(snapshot()), "photo review advanced hinge");
    for (let j = 0; j <= 30; j++)
      for (const dents of [0, 3]) {
        G.seek(stroke, stroke.duration, dents);
        Object.assign(stroke.e, { fall: j * 0.022, hp: 0 });
        pose(stroke, "fall/" + j + "/" + dents);
      }

    Art.release(actor);
    for (const [kind, variant] of [
      [0, {}],
      [0, { elite: zone + 1 }],
      [1, {}],
      [1, { night: true, reflection: zone === 1 }],
      [2, { vault: true }],
      [2, { night: true }],
    ]) {
      const other = Art.warrior(kind, zone, [], false, null, variant);
      other.traverse((o) => check(o.userData.diadem == null, "unrelated helmet changed"));
      if (kind || variant.elite) {
        const belt = inspectBelt(other, [zone, kind, JSON.stringify(variant)]);
        const unit = {
          kind,
          hp: 77,
          max: 77,
          x: 0,
          z: -2.74,
          angle: 0,
          walk: 0,
          stun: 0,
          flash: 0,
          swing: 0,
          hot: 0,
        };
        for (let i = 0; i <= 40; i++) {
          unit.walk = 0.49 * i;
          unit.swing = 0.55 * (1 - (i % 21) / 20);
          other.userData.pose(unit, 0.12 + i / 40, stroke.g);
          other.updateMatrixWorld(true);
          belt("control/" + i);
        }
      }
      Art.release(other);
      totals.controls++;
    }
  }
  const forge = Art.warrior(2, 1);
  let head;
  forge.traverse((o) => {
    if (o.userData.expression) head = o;
  });
  inspectForge(forge, head);
  Art.release(forge);
  // The small software-renderer buffers must never become the picking
  // surface. Shoot the same rays at several poses before and after each
  // switch and after temporarily restoring the full mesh for a photo.
  function checkDetail(zone) {
    const actor = Art.contours.actor(() => Art.warrior(2, zone));
    const { draw, geom } = actor.userData.hitSurface;
    const model = totals.models[zone];
    const state = G.state();
    G.open(state, "crown", zone);
    const [cast, stroke] = G.lesson(state).moves;
    const raycaster = new T.Raycaster();
    const down = new T.Vector3(0, 0, -1);
    const origin = new T.Vector3();
    function sample() {
      const out = [];
      for (const y of [0.96, 1.5, 1.87, 2.04]) {
        for (const x of [-0.13, 0, 0.13]) {
          origin.set(x, y, 5).applyMatrix4(draw.matrixWorld);
          raycaster.set(origin, down);
          const hit = raycaster.intersectObject(draw, false)[0];
          out.push(hit ? [hit.faceIndex, hit.distance] : null);
        }
      }
      return out;
    }
    let hits = 0;
    for (const move of [cast, stroke]) {
      for (const frame of [0, 0.4, 0.8]) {
        G.seek(move, frame * move.duration, frame ? 3 : 0);
        actor.userData.pose(move.e, frame * move.duration + 0.2, move.g);
        actor.updateMatrixWorld(true);
        Art.contours.choose(draw, "fine");
        check(draw.geometry === geom && geom.index.count === 3 * model.triangles, "changed full mesh");
        const reference = sample();
        hits += reference.filter(Boolean).length;
        for (const level of ["auto", "fast"]) {
          Art.contours.choose(draw, level);
          const reduced = draw.geometry;
          const triangles = reduced.index.count / 3;
          const budget = level === "auto" ? [24700, 27900, 25300] : [18900, 22200, 19000];
          check(
            triangles <= budget[zone] && triangles > model.triangles / 2,
            "display budget " + [zone, level, triangles],
          );
          check(reduced.attributes.position === geom.attributes.position, "separate contact vertices");
          check(
            JSON.stringify(sample()) === JSON.stringify(reference),
            "changed pick " + [zone, level, frame],
          );
          check(draw.geometry === reduced, "picking left full draw active");
          const restore = Art.contours.photo(actor);
          check(draw.geometry === geom, "photo still simplified");
          restore();
          check(draw.geometry === reduced, "photo lost detail selection");
          model[level] = triangles;
        }
      }
    }
    check(hits > 32, "not enough contacts in detail measurement " + [zone, hits]);
    model.hits = hits;
    Art.release(actor);
  }
  Art.configure(true);
  for (let zone = 0; zone < 3; zone++) checkDetail(zone);
  Art.configure(false);
  check(totals.chainProbes > 0 && totals.chainPoses > 3000, "missing chain tests");
  check(totals.probes > 0, "no geometric tests");
  return totals;
}
async function run() {
  await desktop(
    "diadem-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const page = await open();
      console.log("Hinges, jaw catches and belt chains", await page.evaluate(inspect));
      check();
    },
    { rig: true, timeout: 240000 },
  );
}
if (require.main === module)
  run().catch((error) => {
    console.error(error.stack);
    process.exitCode = 1;
  });
