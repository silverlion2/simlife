"use strict";
// Follow the boot mesh and knee mounts through a turn, not just the
// idealised footprint planner. No renderer, GPU, painted pixel or save.
const desktop = require("./pc-fixture");

async function inspect() {
  await Art.ready();
  const T = THREE;
  const g = new Frost.World(
    Frost.initial(0),
    () => {},
    () => 0.3812,
  );
  if (!g.enter(0, 1, -1, true)) throw Error("setup");
  let where = "";
  function expect(ok, key, value = "") {
    if (!ok) throw Error([where, key, value].join(" "));
  }
  const view = {
    game: g,
    scene: new T.Scene(),
    camera: new T.PerspectiveCamera(),
    feedback: true,
    t: 0,
    sounds: 0,
    footSound() {
      this.sounds++;
    },
  };
  const prints = FrostFX.treads.create(view);
  const stats = {
    actors: 0,
    prints: 0,
    lift: 0,
    reach: 0,
    frames: 0,
    repeats: 0,
    miss: 0,
    impacts: 0,
    stamps: 0,
    drift: 0,
    slip40: 0,
    plates: 0,
    panelSpace: 2,
    knees: 9,
    fallDrift: 0,
    hem: 9,
    overlap: 0,
  };
  const point = new T.Vector3(),
    other = point.clone();
  // The lining must stay off the floor, within its thread limits, and
  // outside the hero's moving thigh and shin collision capsules.
  function lining(mesh, hero) {
    const {
      inertia: { first, points: p, stop },
      obstacles: m,
    } = mesh.userData;
    for (let i = first; i < p.length; i += 3) {
      point.fromArray(p, i);
      const distance = point.distanceTo(other.fromArray(p, i - first));
      expect(distance < stop[i / 3] * 1.045, "torn thread", distance);
      stats.hem = Math.min(stats.hem, point.applyMatrix4(mesh.matrixWorld).y);
      if (!hero) continue;
      for (let j = 0; j < 32; j += 8) {
        const x = p[i] - m[j],
          y = p[i + 1] - m[j + 1],
          z = p[i + 2] - m[j + 2];
        const a = m[j + 3],
          b = m[j + 4],
          c = m[j + 5];
        const t = Math.max(0, Math.min(1, (x * a + y * b + z * c) * m[j + 7]));
        const d = (x - t * a) ** 2 + (y - t * b) ** 2 + (z - t * c) ** 2;
        stats.overlap = Math.max(stats.overlap, m[j + 6] - Math.sqrt(d));
        expect(d >= m[j + 6] ** 2 - 0.00001, "cape through leg", Math.sqrt(d) - m[j + 6]);
      }
    }
  }
  function test(id, low, legacy = false) {
    const hero = id >= 0,
      kind = hero ? -1 : -1 - id;
    Art.configure(low);
    Art.detail = low ? "fast" : "fine";
    const gear = g.s.equip;
    if (hero)
      for (const slot of [0, 3, 8]) {
        gear[slot] = FrostArsenal.styled(
          Frost.initial(0).equip[slot],
          slot ? id % 3 : id,
          slot === 3 ? 3 : id,
        );
      }
    const actor =
      hero && !legacy
        ? FrostView.prototype.forgeKnight.call({ game: g }, gear)
        : Art.contours.actor(() =>
            hero
              ? Art.warrior(-1, -1, gear, false, g.s.tide)
              : Art.warrior(kind, 1, [], false, null, { elite: 1 }),
          );
    const {
      footsteps: { state, soles },
      pose,
      hitSurface,
      hilt,
    } = actor.userData;
    const shadow = actor.children.find((o) => o.userData.floorContact);
    const program = { ...T.ShaderLib.basic, uniforms: {} };
    shadow.material.onBeforeCompile(program, {});
    const pads = program.uniforms.soleSpan.value,
      plane = program.uniforms.solePlane.value;
    expect(pads.length === 4 && plane.x === shadow.geometry.parameters.width, "sole map", id);
    const probe = new T.Vector3(),
      toAnkle = new T.Matrix4();
    let cape, torso;
    actor.traverse((o) => {
      if (o.userData.flaps) torso = o;
      if (o.userData.inertia) cape = o;
    });
    expect(cape, "missing cloth", id);
    // A knee can also strike its neighbour's panel during a crossover.
    // Probe all the drawn vertices in each thigh's moving coordinate
    // frame. Exclude the shared belt line and the floating knee poleyn.
    const panels = hitSurface.parts.filter(({ joint }) => {
      for (let o = joint; o; o = o.parent) if (torso.userData.flaps.includes(o)) return true;
      return false;
    });
    expect(panels.length >= 2, "missing tassets");
    const local = new T.Matrix4(),
      frame = new T.Matrix4();
    function clearance(k) {
      const { leg, l1 } = soles[k];
      local.copy(leg.thigh.matrixWorld).invert();
      let space = 1;
      for (const { joint, p } of panels) {
        frame.multiplyMatrices(local, joint.matrixWorld);
        for (let j = 0; j < p.length; j += 3) {
          other.fromArray(p, j).applyMatrix4(frame);
          if (other.y > -0.121 || other.y < -0.91 * l1) continue;
          space = Math.min(space, other.x * other.x + other.z * other.z);
        }
      }
      stats.panelSpace = Math.min(stats.panelSpace, Math.sqrt(space));
      expect(space > 0.078 ** 2, "tasset through thigh", Math.sqrt(space));
    }
    const scale = actor.scale.y,
      plan = FrostFootwork.create();
    const boots = soles.map(({ leg }) => ({
      leg,
      knee: point.clone(),
      last: point.clone(),
      low: false,
      parts: hitSurface.parts.filter(({ joint }) => {
        for (let j = joint; j; j = j.parent) if (j === leg.ankle) return true;
        return false;
      }),
    }));
    const samples = [
      [40, -2.89],
      [40, Math.PI],
      [20, -1.73],
      [60, 1.56],
      [90, -3.12],
    ];
    if (hero) samples.push([40, 2.14, true]);
    for (const [index, [hz, angle, dash]] of samples.entries()) {
      const u = {
        ...(hero ? g.h : g.enemies[Math.min(kind, 1)]),
        kind,
        x: 0,
        z: 0,
        angle: 0,
        walk: 0,
        swing: 0,
        hp: 100,
      };
      const dt = 1 / hz;
      for (let j = -3; j < Math.ceil(0.77 * hz); j++) {
        const time = j * dt,
          t = 1 + index * 2 + time;
        where = [id, legacy, hz, angle, j].join("/");
        const run = time >= 0 && time < 0.51;
        u.angle = time >= 0 ? angle : 0;
        u.swing = time > 0.308 && time < 0.608 ? 0.608 - time : 0;
        u.combo = id === 3 ? 1 : 2;
        u.dash = dash && time > 0.31 && time < 0.49 ? 0.49 - time : 0;
        if (run) {
          const distance = dt * (u.dash ? 18 : hero ? 6.16 : 2.36);
          u.walk += dt * (hero ? 12 : 7);
          u.x += Math.sin(angle) * distance;
          u.z += Math.cos(angle) * distance;
        }
        FrostFootwork.advance(plan, u, t, scale);
        pose(u, t, g);
        actor.updateMatrixWorld(true);
        expect(state.steps === plan.steps, "step count", state.steps);
        shadow.onBeforeRender();
        expect(plane.z > 0.999, "missing contact", plane.z);
        let sounds = 0;
        for (const [k, boot] of boots.entries()) {
          const { leg, parts, knee, last } = boot;
          leg.shin.getWorldPosition(knee);
          leg.ankle.getWorldPosition(point);
          const f = state.feet[k],
            y = Art.motion.support(parts) / scale;
          const error = Math.abs(y - f.clearance - 0.011);
          stats.drift = Math.max(stats.drift, error);
          expect(y > 0 && error < 0.001, "fitted sole", error);
          // Check the values delivered to the shader against the actual leg.
          toAnkle.copy(leg.ankle.matrixWorld).invert().multiply(shadow.matrixWorld);
          const heel = pads[2 * k],
            ball = pads[2 * k + 1];
          let rear;
          for (const pad of [heel, ball]) {
            probe.set(pad.x, pad.y, pad.z - shadow.position.y).applyMatrix4(toAnkle);
            expect(Math.abs(probe.x) < 0.00001 && probe.y < -0.061, "projection", probe.toArray());
            if (pad === heel) rear = probe.z;
            else expect(probe.z > rear + 0.09 && rear < 0.02, "short footprint", [rear, probe.z]);
            expect(pad.z > y - 0.001 && pad.w > 0.065 && pad.w < 0.19, "shape", [y, pad.toArray()]);
            if (pad.z < 0.06) {
              const reach = Math.max(Math.abs(pad.x) / plane.x, Math.abs(pad.y) / plane.y);
              expect(reach < 0.422, "clipped print", reach);
              stats.reach = Math.max(stats.reach, reach);
            }
            stats.lift = Math.max(stats.lift, pad.z);
            stats.prints++;
          }
          expect(f.strike === plan.feet[k].strike, "cadence");
          clearance(k);
          if (Math.abs(f.turn) > 0.86) {
            // A sideways thigh can point backwards while its Euler X
            // angle is almost a half-turn. Measure the live knee in the
            // belt frame, independently of the Euler decomposition.
            leg.thigh.getWorldPosition(other).sub(knee);
            const m = leg.thigh.parent.matrixWorld.elements;
            const axis = (i) => m[i] * other.x + m[i + 1] * other.y + m[i + 2] * other.z;
            const flex = Math.min(1.29, Math.max(0.061, Math.atan2(-axis(8), axis(4))));
            const bell = torso.userData.flaps[k];
            const err = bell.rotation.x + 0.057 + 0.67 * flex + 0.318 * Math.max(0, torso.rotation.x);
            const projected = Math.min(1.29, Math.max(0.061, leg.plateStride));
            expect(Math.abs(projected - flex) < 0.001, "tasset lost lift", projected - flex);
            expect(err < 0.001 && bell.rotation.x > -1.25, "skirt hinge turned through thigh", err);
            stats.plates++;
          }
          if (f.strike) {
            // Locate the actual low point in the fitted sabaton. A toe
            // landing can put the ankle well behind the stamped heel.
            const rim = soles[k].rim;
            let miss = Infinity,
              ground = 1;
            for (let a = 0; a < rim.length; a += 2) {
              const z = rim[a];
              other.set(0, rim[a + 1], z).applyMatrix4(leg.ankle.matrixWorld);
              if (other.y >= ground) continue;
              ground = other.y;
              const x = f.stampX + scale * z * Math.sin(f.heading);
              const back = f.stampZ + scale * z * Math.cos(f.heading);
              miss = Math.hypot(x - other.x, back - other.z) / scale;
            }
            if (miss > stats.miss) stats.miss = miss;
            expect(f.down && miss < 0.001, "print missed boot", miss);
            sounds++;
          }
          // Include both toe-off and heel-strike. An instantaneous
          // reversal used to swap feet by over 45 cm on the ground.
          if (j >= 0 && y < 0.023 && boot.low) {
            const slip = Math.hypot(point.x - last.x, point.z - last.z) / scale;
            if (hz === 40) stats.slip40 = Math.max(stats.slip40, slip);
            expect(slip < 0.12 + dt * 4.5, "pivot slide", slip);
          }
          boot.low = y < 0.023;
          last.copy(point);
        }
        const gap = boots[0].knee.distanceTo(boots[1].knee) / scale;
        stats.knees = Math.min(stats.knees, gap);
        expect(gap > 0.26, "knees crossed", gap);
        lining(cape, hero);
        if (hero) {
          view.t = t;
          const count = view.sounds;
          prints.contact(actor, true);
          prints.contact(actor, true);
          expect(view.sounds === count + sounds, "stale or doubled impact", view.sounds - count);
          stats.stamps += sounds;
        }
        stats.impacts += sounds;
        if (j === 0 || j === 2 || j === 5 || sounds) {
          const before = boots.map((q) => q.leg.ankle.matrixWorld.clone());
          const hinges = torso.userData.flaps.map((flap) => flap.matrixWorld.clone());
          const grip = hilt.matrixWorld.clone(),
            count = view.sounds;
          pose(u, t, g);
          actor.updateMatrixWorld(true);
          if (hero) prints.contact(actor, true);
          expect(state.freeze && count === view.sounds, "sound during hit stop");
          expect(grip.equals(hilt.matrixWorld), "grip slipped during hit stop");
          for (const [k, q] of boots.entries())
            expect(before[k].equals(q.leg.ankle.matrixWorld), "unsteady ankle", k);
          for (const [k, flap] of torso.userData.flaps.entries())
            expect(hinges[k].equals(flap.matrixWorld), "hinge crept during hit stop", k);
          stats.repeats++;
        }
        stats.frames++;
      }
    }
    // Death can interrupt the first step of the reversal. The torso
    // starts falling immediately but the local foot pose must carry over.
    const u = {
      ...(hero ? g.h : g.enemies[Math.min(kind, 1)]),
      kind,
      swing: 0,
      x: 0,
      z: 0,
      angle: 0,
      walk: 0,
      hp: 100,
    };
    pose(u, 17, g);
    Object.assign(u, { angle: -2.44, walk: 0.298, x: -0.091, z: -0.108 });
    pose(u, 17.025, g);
    const limb = ({ leg }) => leg.thigh.parent.worldToLocal(leg.ankle.getWorldPosition(point));
    const prev = soles.map((p) => limb(p).clone());
    const count = view.sounds;
    for (const fall of [0.000001, 0.216]) {
      pose({ ...u, hp: 0, walk: 0, fall }, 17.025 + fall, g);
      prints.contact(actor, hero);
      expect(state.freeze && view.sounds === count, "fall printed a footstep");
      for (const [k, p] of soles.entries()) {
        if (fall < 0.001) stats.fallDrift = Math.max(stats.fallDrift, prev[k].distanceTo(limb(p)));
        else expect(p.leg.thigh.position.equals(p.hip), "stale hip on collapse");
      }
    }
    expect(stats.fallDrift < 0.0001, "ankle jumped on collapse", stats.fallDrift);
    stats.actors++;
    Art.release(actor);
  }
  for (const id of [0, 3, 5, 6, -1, -2, -3]) test(id, id === 3 || id === 6 || id === -2);
  test(0, false, true);
  // A quiver fixes the rows above the belt. Dash to the side, then
  // reverse: the same thread can now be taut against both upper legs.
  function hipFold() {
    Art.configure(false);
    Art.detail = "fine";
    g.s.equip = Frost.initial(0).equip.map((item, i) =>
      FrostArsenal.styled(
        FrostHallmark.sample({ ...item, tier: 2, soul: i % 2, plus: i ? 0 : 3 }, (i + 3) % 5),
        i ? (i + 11) % 3 : 3,
        (i + 1) % 8,
      ),
    );
    const actor = FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip);
    const cloth = actor.userData.mantle.children.find((o) => o.userData.inertia);
    let walk = 0;
    for (let i = 0; i < 31; i++) {
      where = "bow dash " + i;
      const s = (i / 60) * 48;
      Object.assign(g.h, {
        x: Math.max(0, Math.min(14, s - 4)) * 0.084 - Math.max(0, s - 18) * 0.033,
        z: 0,
        angle: s < 5 ? 0.05 * s : s < 18 ? 1.52 : -1.41,
        walk: s < 5 ? 0 : (walk += (0.186 * 48) / 60),
        dash: s >= 6 && s < 12 ? 0.15 : 0,
      });
      g.time = 10.37 + i / 60;
      actor.userData.pose(FrostFencing.pose(g), g.time, g);
      actor.updateMatrixWorld(true);
      lining(cloth, true);
      stats.frames++;
    }
    Art.release(actor);
  }
  hipFold();
  // In a fitting, reusing this lighting must not introduce a gait.
  for (const kind of [-1, 0, 1, 2]) {
    const actor = Art.warrior(kind, kind < 0 ? -1 : 2, g.s.equip, true, g.s.tide);
    const shadow = actor.children.find((o) => o.userData.floorContact);
    const program = { ...T.ShaderLib.basic, uniforms: {} };
    shadow.material.onBeforeCompile(program, {});
    const fit = program.uniforms.soleSpan.value;
    const model = { ...g.h, kind, x: 0, z: 0, walk: 0, swing: 0, hp: 100 };
    let rest = null;
    for (const angle of [0.107, -1.8, 3]) {
      actor.userData.pose({ ...model, angle }, 10.41, g);
      actor.updateMatrixWorld(true);
      shadow.onBeforeRender();
      expect(!actor.userData.footsteps && fit.length === 4, "studio gait", kind);
      if (!rest) rest = fit.map((p) => p.clone());
      for (const [i, pad] of fit.entries()) {
        expect(pad.z < 0.092 && pad.z >= 0, "studio support", [kind, i, pad.z]);
        expect(rest[i].clone().sub(pad).length() < 0.00001, "dais shadow slid", [kind, i]);
      }
    }
    Art.release(actor);
  }
  expect(stats.lift > 0.263 && stats.prints > 7000, "no complete step");
  expect(
    stats.hem > 0.019 && stats.stamps > 40 && stats.plates > 100,
    "missing contacts or buried hem",
    JSON.stringify(stats),
  );
  Art.release(view.scene);
  return stats;
}
async function run() {
  await desktop(
    "footwork-rigs",
    async ({ context, open, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const page = await open();
      console.log("Lunges, turns, hem clearance and planted boots", await page.evaluate(inspect));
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
