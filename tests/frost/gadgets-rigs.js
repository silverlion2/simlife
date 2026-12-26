"use strict";
// Geometry and animation are exercised in a browser with both GPU paths
// disabled. The production armature, cloth and collision model are used.
const inspect = require("./hallmark-rigs");

async function verifyGadgets() {
  await Art.ready();
  const G = FrostGadgets,
    FX = FrostFX.gadgets,
    A = FrostArsenal,
    T = THREE;
  const check = (ok, label) => {
    if (!ok) throw Error(label);
  };
  function finite(root) {
    let count = 0;
    root.traverse((o) => {
      check(o.matrixWorld.elements.every(Number.isFinite), "bad joint");
      if (!o.geometry) return;
      const a = o.geometry.attributes;
      check(a.position.array.every(Number.isFinite), "non-finite vertex");
      if (a.normal) check(a.normal.array.every(Number.isFinite), "non-finite normal");
      count += (o.geometry.index?.count || a.position.count) / 3;
    });
    return count;
  }
  const sizes = new Set();
  let models = 0,
    poses = 0,
    deployed = 0,
    visuals = 0,
    aimed = 0,
    peak = 0,
    span = 0,
    worn = 0,
    slack = 0;
  for (let id = 0; id < 3; id++)
    for (let level = 1; level <= 3; level++)
      for (let style = 0; style <= Number(level >= 2); style++) {
        const p = G.recipe(id, level, style),
          model = FX.study(p);
        const { geom } = model.userData.hitSurface;
        const a = geom.attributes.position,
          est = a.array.slice(),
          finish = geom.attributes.finish;
        const type = new Set(finish.array);
        check(type.size >= 4, "missing finish diversity");
        const q = new T.Vector3();
        for (let k = 0; k <= 24; k++) {
          model.userData.pose({ progress: k / 24 });
          peak = Math.max(peak, finite(model));
          let r = 0;
          for (let i = 0; i < a.count; i++) {
            q.fromBufferAttribute(a, i);
            r = Math.max(r, q.length());
          }
          span = Math.max(span, r);
          check(r < 0.818 && r > 0.339, "bad bench framing " + id + " " + r);
          if (k === 11)
            check(
              est.some((v, i) => Math.abs(v - a.array[i]) > 0.011),
              "still components",
            );
        }
        if (level === 3) sizes.add(geom.index.count);
        Art.release(model);
        models++;
      }
  check(sizes.size === 6, "same detail across tuned mechanisms");
  const s = Frost.initial(0);
  for (let weapon = 0; weapon < 7; weapon++) {
    const kit = s.equip.slice();
    kit[0] = A.styled(kit[0], weapon, 1);
    const crest = FrostHallmark.sample({ ...kit[8], tier: 2 }, weapon % 5);
    kit[8] = A.styled(crest, weapon % 3, 2);
    const hero = Art.warrior(-1, -1, kit, false);
    const unarmed = hero.userData.hitSurface.geom.index.count;
    for (let id = 0; id < 3; id++) {
      const p = G.recipe(id, 3, weapon % 2);
      const actor = Art.warrior(-1, -1, kit, false, null, { gadget: p });
      const { bracket, socket, links } = actor.userData.gadget;
      actor.userData.gadget.animate({ angle: 0 }, 0, 0, {
        time: 0,
        gadget: { p, uses: 0, fired: -5, caught: -5 },
      });
      check(socket.scale.x > 0.99, "ready instrument hidden on entry");
      const cape = bracket.parent;
      check(cape.userData.pinMark, "lost old clasp");
      const origin = new T.Vector3(),
        last = new T.Vector3(),
        world = new T.Vector3();
      const count = actor.userData.hitSurface.geom.index.count;
      const extra = (count - unarmed) / 3;
      worn = Math.max(worn, extra);
      check(extra > 250 && extra < 15000, "cost of worn rig " + extra);
      for (let i = 0; i < 18; i++) {
        const t = 0.025 * i;
        const u = {
          x: 0,
          z: 0,
          angle: i * 0.039,
          walk: i * 0.314,
          cast: 0,
          combo: i % 3,
          swing: i > 7 && i < 15 ? (15 - i) * 0.034 : 0,
          dash: i > 3 && i < 8 ? 0.12 : 0,
          flash: 0,
          stun: 0,
        };
        hero.userData.pose({ ...u }, t);
        actor.userData.pose({ ...u }, t);
        const base = hero.userData.hilt.matrixWorld,
          actual = actor.userData.hilt.matrixWorld;
        check(
          base.elements.every((v, j) => Math.abs(v - actual.elements[j]) < 1e-5),
          "instrument displaced weapon",
        );
        check(Math.abs(bracket.quaternion.length() - 1) < 1e-6, "bad mounting pose");
        check(bracket.position.x < -0.3 && bracket.position.z < -0.4, "clasp interference");
        for (const { band, pin, lug } of links) {
          check(pin.distanceTo(band.position) < 1e-6, "detached belt");
          origin.copy(lug).applyQuaternion(bracket.quaternion).add(bracket.position);
          world.set(0, band.scale.y, 0).applyQuaternion(band.quaternion).add(pin);
          check(origin.distanceTo(world) < 1e-6, "detached waist fitting");
          slack = Math.max(slack, band.scale.y);
          check(band.scale.y < 0.717, "excessive sling stretch");
        }
        socket.getWorldPosition(world);
        if (i) check(last.distanceTo(world) < 2.3, "fitting jumped");
        last.copy(world);
        if (i % 5 === 0) finite(actor);
        poses++;
      }
      Art.release(actor);
    }
    Art.release(hero);
  }
  for (let id = 0; id < 3; id++)
    for (let style = 0; style < 2; style++) {
      const s = Frost.initial(0);
      s.road.wins[id] = 1;
      s.gadgets = G.initial(s);
      s.gadgets.level[id] = 3;
      s.gadgets.style[id] = style;
      s.gadgets.active = id;
      const g = new Frost.World(
        s,
        () => {},
        () => 0.61,
      );
      const events = [];
      const v = {
        game: g,
        hero: new T.Group(),
        scene: new T.Scene(),
        sparks: () => {},
        timed: (obj, life, step) => events.push({ obj, life, step }),
      };
      g.emit = (key, p) => {
        if (key === "gearwork") FX.event(v, p);
      };
      check(g.enter(0), "entry");
      g.intro = 25;
      g.enemies.length = 1;
      const e = g.enemies[0];
      Object.assign(e, { x: g.h.x, z: g.h.z - 2, hp: 800, max: 800 });
      if (id !== 1) {
        check(G.press(g, "Digit4"), "aim start");
        g.time += 0.2;
        const floor = g.combatFloor.bind(g);
        for (let i = 0; i < 24; i++) {
          if (i === 12) g.combatFloor = (x, z) => x * x + z * z <= 33;
          const angle = (i * Math.PI) / 12;
          const point = { x: g.h.x + 10 * Math.sin(angle), z: g.h.z + 10 * Math.cos(angle) };
          const guide = G.guide(g, point);
          check(guide, "guide not set");
          FX.draw(v);
          check(v.gearAim?.group.parent === v.scene && v.scene.children.length === 1, "duplicated reticle");
          const marker = v.gearAim.group.children[0];
          check(marker.position.x === guide.x && marker.position.z === guide.z, "reticle drifting");
          check(marker.children[1].visible === guide.blocked, "wall warning lost");
          finite(v.scene);
          aimed++;
        }
        g.combatFloor = floor;
        G.cancel(g);
        if (style) FX.dismiss(v);
        FX.draw(v);
        check(!v.gearAim && !v.scene.children.length, "leaked reticle");
      }
      check(G.use(g), "dispatch");
      let saw = false;
      for (let i = 0; i < 390; i++) {
        if (id === 1 && i === 21) g.hurt(28, e, "spell");
        g.step(1 / 60);
        FX.draw(v);
        if (v.gearwork) {
          saw = true;
          if (!(i % 5)) {
            v.scene.updateMatrixWorld(true);
            finite(v.scene);
            visuals++;
          }
        }
      }
      check(saw && !v.gearwork && !v.scene.children.length, "stale deployment");
      for (const { obj, step } of events) {
        step(0.52);
        finite(obj);
        Art.release(obj);
      }
      deployed++;
    }
  return { models, poses, deployed, visuals, aimed, peak, span, worn, slack };
}
if (require.main === module)
  inspect(verifyGadgets, "Verified instrument studies, armature, field and flights").catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
