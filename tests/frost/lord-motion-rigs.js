"use strict";
// Force only the starting situation and the instant of interruption.
// The mainland AI, attack clock, fitting, fall plan and F3 tape run on
// their normal paths. No renders or reference images are required.
const desktop = require("./pc-fixture");

async function drills() {
  await Art.ready();
  const T = THREE, R = FrostRewind;
  const point = () => new T.Vector3(), rotation = () => new T.Quaternion();
  const report = {
    cases: 0, poses: 0, repeats: 0, seeks: 0, hits: 0,
    gap: 0, replay: 0, floor: Infinity, chest: Infinity, speed: {}, spin: {},
  };

  function run(zone, hz, mode) {
    function check(ok, label, value = "") {
      if (!ok) throw Error([zone, hz, mode, report.poses, label, value].join(" / "));
    }
    const save = Frost.initial(11);
    save.wins.fill(2);
    let view, struck = false;
    const game = new Frost.World(save, (type, p) => {
      if (!view) return;
      if (type === "counter") {
        struck = true;
        Art.bindSteel.finish(view, p);
      }
      if (type === "contact" && p.defender) {
        FrostCadence.contact(view, p);
        FrostFX.surface.resolve(view, p);
      }
    }, Art.random(8));
    check(game.enter(zone, mode === "mechanism" ? 2 : 1), "entry");
    game.enemies.length = 0;
    game.wave = 2;
    game.spawn();
    game.intro = 0;
    const unit = game.enemies.find((e) => e.kind === 2);
    Object.assign(unit, { x: 0, z: 0, angle: 0, cool: 0 });
    Object.assign(game.h, { x: 0, z: mode === "cast" ? 5.2 : 2.28, angle: Math.PI });
    const hero = Art.warrior(-1, -1, save.equip);
    const actor = Art.warrior(2, zone, [], false, null, { elite: 0 });
    view = {
      game, hero, t: 1, scene: new T.Scene(), pc: { review: true }, units: new Map([[unit, actor]]),
      fx: [], items: new Map(), light: new T.PointLight(), gl: { shadowMap: {} }, hold: 0, feedback: 1,
    };
    view.scene.add(actor, hero);
    const rig = actor.userData, hilt = rig.hilt;
    const elbow = hilt.parent, shoulder = elbow.parent;
    const glove = elbow.children.find((o) => o !== hilt && o.position.distanceTo(hilt.position) < 0.001);
    check(glove, "missing glove");
    const blades = rig.hitSurface.parts.filter((p) => p.joint === hilt || p.region === "兵刃");
    // Follow a real vertex at the far end of the primary weapon. A
    // smooth grip can conceal a reversal of several metres at the tip.
    const edge = point();
    for (const { p, joint } of blades) if (joint === hilt)
      for (let i = 0; i < p.length; i += 3) if (p[i + 1] > edge.y) edge.fromArray(p, i);
    check(edge.y > 0.5, "missing weapon");
    const chest = new T.Matrix4(), probe = point();
    const tapePoses = new Map();
    let prior, measured = false, peak = 0;
    function sample() {
      actor.updateMatrixWorld(true);
      return {
        tip: edge.clone().applyMatrix4(hilt.matrixWorld),
        grip: hilt.getWorldPosition(point()),
        blade: hilt.getWorldQuaternion(rotation()),
        forearm: elbow.getWorldQuaternion(rotation()),
        arm: shoulder.getWorldQuaternion(rotation()),
      };
    }
    function compare(a, b) {
      return Math.max(a.tip.distanceTo(b.tip), a.grip.distanceTo(b.grip));
    }
    function pose(u, phase, dt) {
      view.t += dt;
      const world = u === unit ? game : undefined;
      if (world) {
        hero.userData.pose(FrostFencing.pose(game), view.t, game);
        if (unit.wind) Art.bindSteel.approach(view, unit, actor);
      }
      rig.pose(u, view.t, world);
      const now = sample();
      report.poses++;
      check(glove.position.distanceTo(hilt.position) < 1e-6 &&
        glove.quaternion.angleTo(hilt.quaternion) < 1e-5, "loose grip", phase);
      report.floor = Math.min(report.floor, Art.motion.support(blades));
      check(report.floor > 0.009, "steel below paving", report.floor);
      if (phase === "cast") {
        chest.copy(shoulder.parent.matrixWorld).invert().multiply(hilt.matrixWorld);
        for (const { p, joint } of blades) if (joint === hilt)
          for (let i = 0; i < p.length; i += 6) {
            probe.fromArray(p, i).applyMatrix4(chest);
            if (probe.y > 0.825) report.chest = Math.min(report.chest,
              Math.hypot(probe.x, probe.z, probe.y > 1.781 ? probe.y - 2.031 : 0));
          }
        check(report.chest > 0.36, "cast through armour", report.chest);
      }
      if (prior) {
        // Compare metres and radians per display second across refresh
        // rates. The committed attack is free to move at full speed.
        const speed = now.tip.distanceTo(prior.tip) * hz;
        const spin = now.blade.angleTo(prior.blade) * hz;
        report.speed[phase] = Math.max(report.speed[phase] || 0, speed);
        report.spin[phase] = Math.max(report.spin[phase] || 0, spin);
        if (phase === "strike" || phase === "cast") peak = Math.max(peak, speed);
        if (["cast", "cancel", "release", "landing"].includes(phase)) {
          const joint = Math.max(now.arm.angleTo(prior.arm), now.forearm.angleTo(prior.forearm)) * hz;
          check(joint < 36 && now.grip.distanceTo(prior.grip) * hz < 24, "arm jumped", [phase, joint]);
          check(speed < 54 && spin < 24, "weapon jumped", [phase, speed, spin]);
          if (phase === "cast") check(speed < 29 && spin < 9, "abrupt spell", [speed, spin]);
        }
      }
      prior = now;
      if (struck && !measured) {
        const lock = rig.bind;
        check(lock?.solution, "missing contact");
        const gap = hilt.localToWorld(lock.solution.edge.clone()).distanceTo(lock.hit);
        check(gap < 0.001, "edge missed the receiver", gap);
        report.gap = Math.max(report.gap, gap);
        report.hits++;
        measured = true;
      }
      if (hz === 40) {
        rig.pose(u, view.t, world);
        check(compare(now, sample()) < 1e-5, "motion on held frame", phase);
        report.repeats++;
        R.record(view);
        tapePoses.set(view.t, now);
      }
    }
    function step() {
      return FrostCadence.run(view, 1 / hz, (span) => {
        game.step(span);
        return span;
      });
    }
    pose(unit, "ready", 0);
    game.ai(unit, 0.001);
    if (mode === "cast") {
      check(unit.swing > 0 && game.danger.length && !unit.wind, "missing ground spell");
      pose(unit, mode, 0.001);
      for (let i = 0; i < hz * 0.57; i++) pose(unit, mode, step());
      check(peak > 8, "stationary spell", peak);
    } else {
      if (mode === "mechanism") {
        check(FrostRegalia.read(unit), "missing rank two mechanism");
        for (let i = 0; i < hz * 0.59; i++) pose(unit, mode, step());
      } else {
        const wind = unit.wind;
        check(wind?.lord, "missing preparation");
        for (let i = 0; i < hz * wind.max * 0.58; i++) pose(unit, "wind", step());
        if (mode === "cancel") {
          unit.stun = 0.24;
          for (let i = 0; i < hz * 0.248; i++) pose(unit, mode, step());
          check(!unit.wind && !struck, "interrupted swing landed");
        } else if (mode === "strike") {
          for (let i = 0; i < hz && !struck; i++) pose(unit, mode, step());
          check(measured && peak > 14, "lost strike", peak);
        }
      }
      // A death can occur during the load, at the exact fitted stop,
      // after a stagger, or with a deployed mechanism. Use the falling
      // copy as FrostView does, up to the intentional sinking into ash.
      unit.hp = 0;
      const plan = FrostTopple.plan(game, unit);
      check(plan, "missing fall");
      const body = { ...unit, wind: null, order: null, stun: 0, swing: 0, walk: 0, breach: 0,
        landing: { knee: point(), shoulder: point() } };
      R.falling(view, unit, actor);
      view.units.delete(unit);
      for (let i = 1; i < hz * plan.duration * 0.71; i++) {
        FrostTopple.at(plan, i / hz / plan.duration, body);
        pose(body, body.fall < 0.21 ? "release" : "landing", 1 / hz);
      }
    }
    if (hz === 40) {
      const state = () => JSON.stringify([game.time, game.s, game.h.hp, unit.hp, unit.swing, unit.x, unit.z, game.wave]);
      const before = state(), ui = R.open(view);
      check(ui, "no tape");
      view.frozen = {};
      const n = ui.tape.clips.length;
      for (const index of [n - 2, 1, Math.floor(n / 2), 0, n - 1, 2]) {
        const shot = R.seek(view, ui, index);
        const error = compare(sample(), tapePoses.get(shot.time));
        check(error < 1e-5, "rewind drift", error);
        report.replay = Math.max(report.replay, error);
        report.seeks++;
      }
      R.close(view, ui);
      view.frozen = null;
      check(compare(sample(), prior) < 1e-6 && before === state(), "review changed live scene");
      R.forget(view);
    }
    FrostFX.wear.clear(hero);
    Art.release(view.scene);
    report.cases++;
  }
  for (const hz of [24, 40, 120])
    for (const zone of [0, 1, 2])
      for (const mode of ["cast", "cancel", "strike", "mechanism", "load"]) run(zone, hz, mode);
  return report;
}

desktop("lord-motion-rigs", async ({ context, open, check }) => {
  await context.route("**/js/frost/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await open();
  console.log("Mainland weapon continuity", await page.evaluate(drills));
  check();
}, { rig: true, timeout: 240000 }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
