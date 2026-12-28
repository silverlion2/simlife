"use strict";
// Follow the first lamp in three real journeys. The knight chops over a moving shield,
// then reaches past it. The forge officer on the next route raises an axe
// against his own visor. Inspect the actual triangles, not collision proxies.
const desktop = require("./pc-fixture");
const { route } = require("./lightkeeper");
function town(z, blade = z) {
  const { g, rows } = route({ blade, seed: 3, last: z });
  if (g.result !== "victory" || rows.length !== z + 1) throw Error("incomplete campaign");
  g.home();
  return JSON.parse(JSON.stringify(g.s));
}
async function inspect(saves) {
  await Art.ready();
  Art.configure(false);
  Art.detail = "fine";
  const T = THREE,
    S = FrostFX.surface;
  const report = { sweeps: 0, axes: 0, contacts: 0, holds: 0, plane: 0, paths: [] };
  const check = (ok, name, v) => {
    if (!ok) throw Error(name + " " + JSON.stringify(v));
  };
  const vec = () => new T.Vector3();
  function armProbe(model, player) {
    const { hitSurface, hilt, pierHead, mantle } = model.userData;
    // Studio figures have no combat hit regions. Use their real render
    // joints to check the same five parts without modifying the mesh.
    const display = pierHead && new Map([
      [hilt, -1], [hilt.parent, 6], [hilt.parent.parent, 5], [mantle, 1], [pierHead, 4],
    ]);
    const ix = hitSurface.geom.index.array;
    function main(j) {
      for (; j && j !== model; j = j.parent) if (j === hilt.parent.parent) return true;
      return false;
    }
    function visible(j) {
      for (; j && j !== model; j = j.parent) if (!j.visible || j.scale.x < 0.001) return false;
      return true;
    }
    const tools = [],
      plates = [];
    for (const p of hitSurface.parts) {
      const { joint, region } = p;
      const garment = display ? display.get(joint) : p.garment;
      const tool = player ? main(joint) && [-1, 5, 6].includes(garment) : region === "兵刃";
      const guard = player ? garment === 1 || garment === 4 : /头部|躯干|胸甲|腰部|肩甲|盾牌/.test(region);
      if (!tool && !guard) continue;
      const verts = Array.from({ length: p.p.length / 3 }, (_, i) => vec().fromArray(p.p, 3 * i));
      const read = (k) => verts[ix[k] - p.offset / 3],
        faces = [];
      for (let k = p.indexStart; k < p.indexStart + p.indexCount; k += 3) {
        const a = read(k),
          b = read(k + 1),
          c = read(k + 2);
        faces.push({ a, b, c, k, box: new T.Box3().setFromPoints([a, b, c]) });
      }
      (tool ? tools : plates).push({
        joint,
        faces,
        label: player ? garment : region,
        box: new T.Box3().setFromPoints(verts),
      });
    }
    check(tools.length && plates.length, "unarmed model", [tools.length, plates.length]);
    const inv = new T.Matrix4(),
      relative = new T.Matrix4(),
      ray = new T.Ray(),
      spot = vec(),
      tri = new T.Triangle(),
      bounds = new T.Box3();
    function cuts(s, t) {
      function edge(a, b) {
        ray.origin.copy(a);
        ray.direction.subVectors(b, a);
        if (!ray.intersectTriangle(t.a, t.b, t.c, false, spot)) return false;
        const d = spot.distanceToSquared(a);
        return d > 1e-10 && d < ray.direction.lengthSq() - 1e-10;
      }
      return edge(s.a, s.b) || edge(s.b, s.c) || edge(s.c, s.a);
    }
    return (n) => {
      for (const p of plates) {
        if (!visible(p.joint)) continue;
        inv.copy(p.joint.matrixWorld).invert();
        for (const w of tools) {
          // The shoulder cap seats directly on the cuirass. Inspect it
          // against the helmet, and the forearm and steel against both.
          if (player && w.label === 5 && p.label === 1) continue;
          if (!visible(w.joint) || p.joint === w.joint) continue;
          relative.multiplyMatrices(inv, w.joint.matrixWorld);
          if (!bounds.copy(w.box).applyMatrix4(relative).intersectsBox(p.box)) continue;
          for (const f of w.faces) {
            tri.a.copy(f.a).applyMatrix4(relative);
            tri.b.copy(f.b).applyMatrix4(relative);
            tri.c.copy(f.c).applyMatrix4(relative);
            if (
              !bounds
                .makeEmpty()
                .expandByPoint(tri.a)
                .expandByPoint(tri.b)
                .expandByPoint(tri.c)
                .intersectsBox(p.box)
            )
              continue;
            const at = p.faces.find((t) => bounds.intersectsBox(t.box) && (cuts(tri, t) || cuts(t, tri)));
            check(!at, "entered own armour", [n, player, w.label, p.label, f.k, at?.k]);
          }
        }
      }
    };
  }
  // Inspect the pier rehearsal independently of the clock used in the
  // field. Slow seeking must not leave the grip in a previous pose.
  report.pier = [];
  for (const id of [0, 1, 2]) {
    const g = new Frost.World(Frost.initial(0), () => {}, () => 0.5);
    if (id) FrostArsenal.refit(g, 0, id, 4);
    const outfit = { worn: g.s.equip, gear: g.s.equip, stat: g.attributes };
    const actor = Art.muster.dress(g, outfit);
    const rig = actor.userData, probe = armProbe(actor, true);
    const { period, duration, sample } = Art.muster.strokes(g, outfit, 0.273);
    check(sample(0).cut.id === id, "wrong pier weapon", id);
    function pose(time) {
      const body = sample(time / duration);
      body.pierRelax = 0;
      rig.pose(body, 1 + time);
      actor.updateMatrixWorld(true);
      return rig.hilt.getWorldPosition(vec());
    }
    let frames = 0;
    for (let tick = -32; tick / 120 <= duration; tick++) {
      pose(tick / 120);
      probe(["pier", id, tick]);
      frames++;
    }
    let peak = 0, travel = Infinity;
    for (const combo of [1, 2]) {
      const end = period * combo;
      const life = sample((end - period / 2) / duration).cut.life;
      const startFrame = Math.ceil((end - period + life) * 60);
      const first = pose(startFrame / 60);
      let previous = first, path = 0;
      for (let tick = startFrame + 1; tick <= Math.ceil(end * 60) + 2; tick++) {
        const grip = pose(tick / 60);
        const step = previous.distanceTo(grip);
        peak = Math.max(peak, step);
        if (tick / 60 < end) path += step;
        previous = grip;
      }
      travel = Math.min(travel, path);
      check(first.distanceTo(pose(startFrame / 60)) < 1e-6, "pier seek drift", [id, combo]);
    }
    check(peak < 0.23 && travel > 0.32, "jerky or frozen windup", [id, peak, travel]);
    report.pier.push({ id, frames, peak, travel });
    Art.release(actor);
  }
  // Keep inputs at 40 Hz, then replay the first fight with three
  // physical substeps. The guard is still moving when each edge arrives.
  for (const [sample, steps] of [
    [0, 1],
    [1, 1],
    [0, 3],
    [2, 1],
    [3, 1],
  ]) {
    const axe = sample === 1,
      full = !axe && steps === 1,
      z = sample < 2 ? sample : sample - 1;
    const save = saves[sample],
      rate = steps * 40,
      seen = [];
    const path = { zone: z, rate, arm: 0, grip: 0, edge: 0 };
    let seed = 3;
    const g = new Frost.World(
      Frost.load(JSON.stringify(save), save.time),
      () => {},
      () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    );
    check(g.explore(z, 1), "first lamp", z);
    const v = Object.assign(Object.create(FrostView.prototype), {
      game: g,
      t: g.time,
      scene: new T.Scene(),
      units: new Map(),
      items: new Map(),
      quality: "fine",
      fx: [],
      text: [],
      feedback: 1,
      elapsed: 0,
    });
    const h = g.h,
      t = g.trail;
    let mark = null;
    g.emit = (type, p) => {
      if (!v.hero) return;
      if (type === "backswing" && !p.crossing) S.windup(v, p);
      if (type === "bind") S.crossing(v, p);
      if (type === "shieldHit") S.shield(v, p);
      if (type === "deflect") S.parry(v, p);
      if (type === "counter") Art.bindSteel.finish(v, p);
      if (type === "contact") {
        S.resolve(v, p);
        if (!axe && !p.defender && p.source === "blade" && g.art.cut?.bite?.point === p.point) {
          for (const [e, m] of v.units)
            if (e.x === p.x && e.z === p.z) {
              const s = m.userData.hitSurface?.spot;
              if (s) mark = s.world.clone();
            }
        }
      }
    };
    function enemies() {
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.kind === 2 || (!v.units.has(e) && Frost.distance(h, e) > 8)) continue;
        let model = v.units.get(e);
        if (!model) {
          model = Art.contours.actor(() =>
            e.creature
              ? Art.creature(e.creature)
              : Art.warrior(e.kind, z, [], false, null, { elite: e.elite, vault: true }),
          );
          v.units.set(e, model);
          v.scene.add(model);
        }
        if (e.wind && model.userData.canBind) Art.bindSteel.approach(v, e, model);
        model.userData.pose(e, v.t, g);
        model.updateMatrixWorld(true);
      }
    }
    let probe, prev, upper, blade, lastCut;
    for (let tick = 0; tick <= (full ? 285 : axe ? 224 : 243) * steps && !g.result; tick++) {
      const n = tick / steps;
      if (tick % steps === 0) {
        if (t.active < 0 && !g.target) {
          const lamps = t.rooms
            .filter((r) => r.kind === "light")
            .sort(
              (a, b) => Number(a.cleared) - Number(b.cleared) || Frost.distance(h, a) - Frost.distance(h, b),
            );
          const target = t.lamps >= 2 ? t.rooms[1] : lamps[0];
          if (!target.cleared || Frost.distance(h, target) > 0.5) g.click(target);
        }
        if (!(n % 7)) {
          if (h.hp < g.attributes.hp * 0.52 && h.pots) g.use(5);
          if (g.enemies.length) {
            if (g.nearest(h, 4.25)) g.use(1);
            g.use(3);
            g.use(2);
          }
        }
        if (g.enemies.length) g.use(0);
      }
      g.step(1 / rate);
      g.advance(g.s.time + 25 / steps);
      if (n < (axe ? 141 : 69)) continue;
      if (!v.hero) v.hero = FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip);
      v.t = g.time;
      const knight = FrostFencing.pose(g);
      const first =
        (knight.cut?.id <= 2 || FrostTechniques.uses(knight.cut?.id)) &&
        !knight.cut.crossing &&
        !knight.cut.wide;
      if (first) enemies();
      v.hero.userData.pose(knight, v.t, g);
      v.hero.updateMatrixWorld(true);
      if (!first) enemies();
      for (const [e, m] of v.units)
        if (e.hp <= 0 || !g.enemies.includes(e)) {
          Art.release(m);
          m.removeFromParent();
          v.units.delete(e);
        }
      // The first lamp puts both weapons in reach. Observe the full
      // overhead cut, return slash and sweeping follow-through. In the
      // forge the same window includes the officer losing his signal.
      if (n >= (full ? 69 : axe ? 178 : 198)) {
        const actor = axe ? v.units.get(FrostWarband.current(g)?.leader) : v.hero;
        check(actor, "missing officer", [n, z, FrostWarband.current(g)?.phase]);
        probe ??= armProbe(actor, !axe);
        probe(n);
        if (axe) report.axes++;
        else {
          report.sweeps++;
          const hilt = actor.userData.hilt;
          // Measure every paired sample of a stroke, including the hold.
          // In the high return slash also include entry and exit from rest.
          const pos = hilt.getWorldPosition(vec());
          const a = hilt.parent.parent.getWorldQuaternion(new T.Quaternion());
          const b = hilt.getWorldQuaternion(new T.Quaternion());
          if (prev && ((!z && n >= 198 && n <= 243) || (knight.cut && knight.cut === lastCut))) {
            path.grip = Math.max(path.grip, prev.distanceTo(pos));
            path.arm = Math.max(path.arm, upper.angleTo(a));
            path.edge = Math.max(path.edge, blade.angleTo(b));
          }
          upper = a;
          blade = b;
          prev = pos;
          lastCut = knight.cut;
          if (mark) {
            hilt.worldToLocal(mark);
            // The same edge section as the stationary contact probes.
            // A smoother approach may never move the impact off the blade.
            check(
              Math.abs(mark.z) < 0.008 && Math.abs(mark.x) < 0.293 && mark.y > 0.42 && mark.y < 1.953,
              "sword missed",
              [n, mark.toArray()],
            );
            seen.push(g.art.cut.combo);
            report.contacts++;
            report.plane = Math.max(report.plane, Math.abs(mark.z));
            const held = hilt.matrixWorld.clone();
            actor.userData.pose(knight, v.t, g);
            actor.updateMatrixWorld(true);
            const moved = Math.max(
              ...held.elements.map((x, i) => Math.abs(x - hilt.matrixWorld.elements[i])),
            );
            check(moved < 1e-5, "blade drifted on hold", [n, moved]);
            report.holds++;
          }
        }
      }
      mark = null;
    }
    if (!axe) {
      check(seen.join() === (full ? "0,1,2,0,1,2,0,1,2,0" : "2,0,1"), "lost sweep", [rate, seen]);
      check(
        path.grip < Math.min(0.68, 31 / rate) &&
          path.arm < Math.min(Math.PI / 2, 71 / rate) &&
          path.edge < Math.min(z ? (2 * Math.PI) / 3 : Math.PI / 2, 77 / rate),
        "blade snapped",
        path,
      );
      report.paths.push(path);
    }
    Art.release(v.hero);
    for (const m of v.units.values()) Art.release(m);
  }
  check(report.sweeps === 787 && report.axes === 47, "short observation", report);
  // Repeat a grazing contact with the same guard facing both ways.
  // Only the direct blow may move to the face visible from the sword.
  const state = Frost.initial(0);
  state.wins = [2, 2, 2];
  const g = new Frost.World(
    state,
    () => {},
    () => 0.43,
  );
  check(FrostFencing.practice(g, 0, 2), "practice");
  const u = g.enemies[0];
  g.enemies = [u];
  g.intro = 0;
  g.time = 0.5;
  Object.assign(u, { x: 0, z: 0, angle: 0, buckler: null, cool: 1.7 });
  const pawn = Art.contours.actor(() => Art.warrior(0, 0));
  for (const sign of [1, -1]) {
    const angle = sign > 0 ? Math.PI : 0;
    Object.assign(g.h, { x: 0, z: sign * 1.83, angle });
    pawn.userData.pose(u, g.time, g);
    pawn.updateMatrixWorld(true);
    for (const x of [0, 0.18]) {
      const q = Object.freeze({
        x,
        y: 1.419,
        z: 0,
        normal: angle + 1.277,
        vertical: 0,
        mass: 1.03,
        arm: 0,
      });
      const p = { source: "blade", point: q, x: 0, z: 0, part: null };
      const c = { id: 0, angle, bite: { point: q } };
      const to = Art.glance.approachFace;
      const buried = { x, y: q.y, z: -0.186 * sign };
      const revised = to(g, p, q, c, buried);
      const spot = S.find(pawn, revised, null, false, true);
      check(
        revised !== q &&
          Math.cos(revised.normal - angle) > 0.86 &&
          spot?.surface.z * sign > 0 &&
          (x !== 0 || spot.world.z * sign > 0),
        "wrong side of cuirass",
        [sign, revised, spot?.world.toArray()],
      );
      check(to(g, p, q, c, spot.world) === q, "already exposed", [sign, x]);
      check(
        to(g, { ...p, part: 1, gap: true }, q, c, buried) !== q,
        "missing plate blocked direct blow",
        sign,
      );
      for (const patch of [
        { part: 1 },
        { part: 0 },
        { source: "riposte" },
        { source: "spark" },
        { source: "arrow" },
        { entry: true },
        { block: true },
        { defender: true },
        { point: { ...q } },
      ])
        check(to(g, { ...p, ...patch }, q, c, buried) === q, "retargeted hit", patch);
      for (const patch of [
        { id: 3 },
        { special: true },
        { wide: true },
        { crossing: true },
        { angle: undefined },
      ])
        check(to(g, p, q, { ...c, ...patch }, buried) === q, "retargeted cut", patch);
      const shaft = { ...q, arm: 3 };
      check(to(g, p, shaft, c, buried) === shaft, "retargeted projectile", sign);
    }
  }
  Art.release(pawn);
  return report;
}
desktop(
  "sword-room",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log(
      "Sword, gauntlet and vault captain",
      await page.evaluate(inspect, [town(0), town(1), town(1, 0), town(2, 0)]),
    );
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
