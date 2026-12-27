"use strict";
const run = require("./hallmark-rigs");

// Probe the same triangle lists used in a close portrait, regular combat
// and software rendering. Markings alone cannot make a recessed visor pass.
async function inspect() {
  await Art.ready();
  const T = THREE;
  const report = [];
  const limit = [
    [1444, 1600],
    [2276, 1896],
    [1688, 1897],
  ];
  const ensure = (test, msg, where) => {
    if (!test) throw Error(msg + " " + JSON.stringify(where));
  };
  const ray = new T.Ray(),
    point = new T.Vector3();
  ray.direction.set(0, 0, -1);

  function inspectMask(actor, zone, detail) {
    const {
      knell,
      hitSurface: { parts, draw, geom },
    } = actor.userData;
    Art.contours.choose(draw, detail);
    const bounds = new T.Box3(),
      pos = [],
      faces = [];
    const summary = { zone, detail, vertices: 0, triangles: 0 };
    for (const part of parts) {
      if (part.joint !== knell.head) continue;
      ensure(part.region === "头部", "wrong hit region", summary);
      for (let j = 0; j < part.p.length; j += 3) {
        const p = new T.Vector3().fromArray(part.p, j);
        pos[(part.offset + j) / 3] = p;
        bounds.expandByPoint(p);
        summary.vertices++;
      }
    }
    const ids = draw.geometry.index.array;
    const n = new T.Vector3();
    for (let i = 0; i < ids.length; i += 3) {
      const a = pos[ids[i]];
      if (!a) continue;
      const b = pos[ids[i + 1]],
        c = pos[ids[i + 2]];
      ensure(b && c && T.Triangle.getNormal(a, b, c, n).lengthSq() > 0.99, "collapsed visor facet", summary);
      faces.push({
        a,
        b,
        c,
        lit: geom.attributes.finish.array[ids[i]] === 2,
        left: Math.min(a.x, b.x, c.x),
        right: Math.max(a.x, b.x, c.x),
        top: Math.max(a.y, b.y, c.y),
        bottom: Math.min(a.y, b.y, c.y),
      });
    }
    summary.triangles = faces.length;
    const [faceBudget, vertexBudget] = limit[zone];
    const size = bounds.getSize(new T.Vector3());
    ensure(
      faces.length <= faceBudget && summary.vertices <= vertexBudget,
      "former helmet budget exceeded",
      summary,
    );
    ensure(
      size.x < 0.45 && size.y > 0.45 && size.y < 0.61 && size.z < 0.555 && knell.head.scale.x < 0.62,
      "oversize crest or cropped mask",
      summary,
    );
    // Use front-facing metal triangles only. A painted eye on the rear
    // or a bright point behind a chin bar is not a visible opening.
    function cast(x, y) {
      ray.origin.set(x, y, 0.4);
      let z = -Infinity,
        lit = false;
      for (const f of faces) {
        if (f.left > x || f.right < x || f.top < y || f.bottom > y) continue;
        if (ray.intersectTriangle(f.a, f.b, f.c, true, point) && point.z > z) {
          z = point.z;
          lit = f.lit;
        }
      }
      return { z, lit };
    }
    function eye(x) {
      const heights = [];
      for (let i = 1; i <= 99; i++) if (cast(x, 0.001 * i).lit) heights.push(i);
      ensure(heights.length >= 2 && heights.length < 26, "eye hidden or overexposed", summary);
      return (heights[0] + heights.at(-1)) * 0.5;
    }
    for (const d of [-1, 1]) {
      const slope = eye(d * 0.089) - eye(d * 0.046);
      ensure(
        zone === 0 ? slope > 11 : zone === 1 ? Math.abs(slope) < 5 : slope < -5,
        "missing leaf, furnace or lancet eye silhouette",
        summary,
      );
      let z = cast(d * 0.023, -0.086).z,
        vents = 0,
        fire = 0;
      for (let i = 24; i < 98; i++) {
        const h = cast(d * i * 0.001, -0.086);
        ensure(h.z > 0.12, "jaw opened through the skull", summary);
        if (z - h.z > 0.008) vents++;
        if (h.lit) fire++;
        z = h.z;
      }
      ensure(
        vents === (zone === 1 ? 3 : 2) && (zone === 1 ? fire >= 6 : !fire),
        "missing recessed vents or stray fire",
        summary,
      );
    }
    return { bounds, summary, faces };
  }

  const edgeRay = new T.Ray(),
    cut = new T.Vector3();
  function cuts(a, b, other) {
    edgeRay.origin.copy(a);
    const length = edgeRay.direction.copy(b).sub(a).length();
    if (length < 1e-7) return false;
    edgeRay.direction.normalize();
    return edgeRay.intersectTriangle(other.a, other.b, other.c, false, cut) && a.distanceTo(cut) <= length;
  }
  function crosses(face, other) {
    return cuts(face.a, face.b, other) || cuts(face.b, face.c, other) || cuts(face.c, face.a, other);
  }
  const game = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.34,
  );
  const inv = new T.Matrix4(),
    relative = new T.Matrix4(),
    triangle = new T.Triangle(),
    envelope = new T.Box3(),
    direction = new T.Vector3();
  for (let zone = 0; zone < 3; zone++) {
    Art.configure(true);
    const actor = Art.contours.actor(() =>
      Art.warrior(0, zone, [], false, null, { knell: true, vault: true }),
    );
    const rig = actor.userData,
      { head } = rig.knell;
    const { geom, draw, parts } = rig.hitSurface;
    const row = { zone, poses: 0, hits: 0, releases: 0, lods: [] };
    const { bounds, summary, faces } = inspectMask(actor, zone, "fine");
    row.lods.push(summary.triangles);
    for (const detail of ["normal", "fast"])
      row.lods.push(inspectMask(actor, zone, detail).summary.triangles);
    ensure(
      row.lods[2] < row.lods[0] && rig.plates.size === 3,
      "missing software mesh or release hardware",
      row,
    );
    const hazards = parts
      .filter((p) => /上臂|前臂|铜铃|兵刃|肩甲|胸甲/.test(p.region))
      .map((part) => ({
        part,
        box: new T.Box3().setFromArray(part.p),
      }));
    ensure(
      ["铜铃", "兵刃", "肩甲", "胸甲"].every((name) => hazards.some(({ part }) => part.region === name)),
      "missing attachment",
      row,
    );
    const night = { waves: [] };
    game.trail = { night };
    game.zone = zone;
    const u = {
      x: 0.48,
      z: -1.32,
      hp: 100,
      max: 100,
      kind: 0,
      knell: true,
      bellArmor: true,
      angle: 0.613,
      walk: 0,
      stun: 0,
      swing: 0,
    };
    actor.position.set(u.x, 0, u.z);
    actor.rotation.y = u.angle;
    let t = 0;
    function pose() {
      game.time = t += 0.03125;
      rig.pose(u, t, game);
      actor.updateMatrixWorld(true);
      row.poses++;
      inv.copy(head.matrixWorld).invert();
      // A tilted axe can share an AABB with the crest. Check each real
      // triangle in head space before reporting lost clearance.
      for (const { part, box } of hazards) {
        relative.multiplyMatrices(inv, part.joint.matrixWorld);
        if (!envelope.copy(box).applyMatrix4(relative).intersectsBox(bounds)) continue;
        const at = (v, k) =>
          v.fromArray(part.p, geom.index.array[k] * 3 - part.offset).applyMatrix4(relative);
        for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
          at(triangle.a, i);
          at(triangle.b, i + 1);
          at(triangle.c, i + 2);
          if (!bounds.intersectsTriangle(triangle)) continue;
          const contact = faces.find((f) => !f.lit && (crosses(triangle, f) || crosses(f, triangle)));
          ensure(!contact, "crossed crest clearance " + part.region, { ...row, cut: cut.toArray() });
        }
      }
      if (row.poses % 5 !== 1) return;
      point.set(0.024, -0.071, 0.12).applyMatrix4(head.matrixWorld);
      direction.set(0, 0, -1).transformDirection(head.matrixWorld);
      const hit = FrostFX.surface.find(
        actor,
        {
          x: point.x,
          y: point.y,
          z: point.z,
          normal: Math.atan2(direction.x, direction.z),
          down: -direction.y,
          vertical: 0,
          pad: 0.32,
        },
        null,
        false,
        true,
      );
      ensure(
        hit?.joint === head &&
          hit.local.z > 0.145 &&
          Math.abs(hit.local.x - 0.024) < 0.001 &&
          Math.abs(hit.local.y + 0.071) < 0.001,
        "strike missed the face",
        row,
      );
      row.hits++;
    }
    pose();
    for (let j = 1; j <= 12; j++) {
      u.walk = j * 0.524;
      pose();
    }
    u.walk = 0;
    const wind = FrostKnell.regions[zone].wind;
    night.waves = [{ age: 0, wind, index: 0 }];
    if (zone === 1) night.waves.push({ age: 0, wind: wind + 1.426, index: 1 });
    for (let j = 0; j <= Math.ceil((night.waves.at(-1).wind + 0.65) / 0.067); j++) {
      for (const w of night.waves) w.age = j * 0.067;
      u.calling = night.waves[0].age < wind;
      pose();
    }
    night.waves = [];
    // Strike both shoulders and the chest. Each release must still find
    // the saved pre-break attachment at the same frame.
    u.firstBreak = -1;
    u.dents = 0;
    u.fasteners = [0, 0, 0];
    for (const part of [-1, 1, 0]) {
      const hit = {
        x: u.x,
        z: u.z,
        source: "arrow",
        part,
        local: part,
        side: -1,
        force: 1.26,
        forward: 0.32,
        point: { x: u.x, y: 2, z: u.z, push: -1.32, speed: 6, elastic: 0.18, vertical: 0.4 },
        wear: { part, wear: 32, broken: true },
      };
      u.dents++;
      u.fasteners[part + 1] = 100;
      u.reaction = { span: 0.216, life: 0.216, hit };
      for (let j = 0; j <= 6; j++) {
        u.reaction.life = 0.216 * (1 - j / 6);
        pose();
        const plate = rig.plates.get(part);
        ensure(!plate.node.visible && plate.release?.hit === hit, "lost the detached plate", row);
      }
      row.releases++;
    }
    u.reaction = null;
    u.bellArmor = false;
    for (let j = 0; j < 8; j++) {
      u.breach = 1.86 - j * 0.066;
      u.stun = 1.59 - j * 0.066;
      pose();
    }
    u.breach = u.stun = 0;
    for (let j = 0; j <= 15; j++) {
      u.swing = 0.32 * (1 - j / 15);
      pose();
    }
    const combat = draw.geometry;
    const restore = Art.contours.photo(actor);
    rig.hitSurface.repose();
    ensure(draw.geometry === geom, "photo did not restore the full-resolution visor", row);
    restore();
    ensure(draw.geometry === combat, "leaked photo mesh", row);
    u.hp = 0;
    for (let j = 1; j <= 16; j++) {
      u.fall = j * 0.041;
      pose();
    }
    report.push(row);
    Art.release(actor);
  }
  Art.configure(false);
  return JSON.stringify(report);
}
run(inspect, "Bell warden visors").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
