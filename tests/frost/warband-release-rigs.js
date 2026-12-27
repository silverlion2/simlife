"use strict";
// The order is over the instant the banner is struck. The person holding
// it still has to lower both arms. Check live rigs as well as seeking and
// photographing the return between two successive impacts.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE,
    W = FrostWarband,
    R = FrostRewind,
    report = {
      signals: 0,
      poses: 0,
      clips: 0,
      holds: 0,
      kills: 0,
      letGo: 0,
      broken: 0,
      leading: 0,
      split: 0,
      airborne: 0,
      shoulder: 0,
      palm: 0,
      drift: 0,
      moving: 0,
    };
  const q = new T.Quaternion(),
    v = new T.Vector3();
  function trial(zone, stride, low, rate = 0, cut = false) {
    const check = (ok, why, d = 0) => {
      if (!ok) throw Error([zone, stride, low, why, d].join("/"));
    };
    Art.configure(low);
    Art.detail = low ? "fast" : "fine";
    const save = Frost.initial(0);
    save.wins = [3, 3, 3];
    const film = rate > 0 || stride === 2,
      fatal = stride === 3;
    const units = new Map(),
      scene = new T.Scene(),
      fx = [];
    const camera = new T.PerspectiveCamera(49.5, 1.6, 0.1, 200);
    camera.position.set(0, 4, 13);
    camera.lookAt(0, 1, 3);
    camera.updateMatrixWorld();
    const view = {
      scene,
      units,
      fx,
      camera,
      w: 1100,
      h: 686,
      feedback: 1,
      text: [],
      gl: { render() {}, shadowMap: {} },
      ctx: { clearRect() {} },
      cameraStep() {},
      items: new Map(),
      light: new T.DirectionalLight(),
      ring: new T.Group(),
      chase: { ...FrostChase.state(), trim: { update() {} } },
      quality: Art.detail,
      timed(o, life, tick) {
        fx.push({ o, life, tick, start: g.time });
      },
    };
    const g = new Frost.World(
      save,
      (type, p) => {
        if (type === "warband") FrostFX.warband.event(view, p);
        if (type === "contact") FrostFX.surface.resolve(view, p);
        if (type === "counter") Art.bindSteel.finish(view, p);
        if (type === "bind") FrostFX.surface.crossing(view, p);
        if (type === "shieldHit") FrostFX.surface.shield(view, p);
        if (type === "deflect") FrostFX.surface.parry(view, p);
      },
      () => 0.5,
    );
    view.game = g;
    view.focus = g.h;
    check(g.enter(zone), "clearing locked");
    g.enemies = [];
    g.spawn();
    if (zone === 1) {
      g.enemies.length = 2;
      Object.assign(g.h, { x: 0, z: 9.13 });
      Object.assign(g.enemies[0], { x: 0, z: 6.15 });
      Object.assign(g.enemies[1], { x: 4.43, z: 5.1 });
    }
    const dt = 1 / (rate || 120);
    for (let i = 0; i < 900 && W.current(g)?.phase !== "signal"; i++) g.step(dt);
    const b = W.current(g);
    check(b?.phase === "signal", "no order");
    const { leader, herald } = b;
    report.signals++;
    const joints = [];
    for (const e of [leader, herald]) {
      const model = Art.contours.actor(() => Art.warrior(e.kind, zone, [], false, null, { elite: e.elite }));
      units.set(e, model);
      scene.add(model);
      const h = model.userData.hilt,
        main = h.parent.parent;
      const other = main.parent.children.find(
        (x) =>
          x.position.x > 0.19 &&
          Math.abs(x.position.y - main.position.y) < 0.046 &&
          x.children.some((y) => y.position.y < -0.37 && y.position.y > -0.51),
      );
      const wrist = other.children.find((x) => x.position.y < -0.37 && x.position.y > -0.51);
      joints.push([main, h], [other, wrist.children.find((x) => Math.abs(x.position.y + 0.428) < 0.0001)]);
    }
    if (film) {
      view.hero = FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip);
      scene.add(view.hero);
      view.hero.userData.pose(FrostFencing.pose(g), g.time, g);
    }
    function pose() {
      for (const [u, m] of units) if (u.hp > 0) m.userData.pose(u, g.time, g);
      scene.updateMatrixWorld(true);
      for (const f of fx) f.tick((g.time - f.start) / f.life);
      report.poses++;
      return joints.map(([shoulder, wrist]) => [
        shoulder.getWorldQuaternion(q).clone(),
        wrist.getWorldPosition(v).clone(),
      ]);
    }
    function upright() {
      if (zone !== 1) return;
      // The raised axe used to cross the captain's face during the tell.
      const hilt = units.get(leader).userData.hilt,
        chest = hilt.parent.parent.parent;
      const local = chest
        .getWorldQuaternion(q)
        .invert()
        .multiply(hilt.getWorldQuaternion(new T.Quaternion()));
      const axis = v.set(0, 1, 0).applyQuaternion(local);
      check(axis.y > 0.86, "axe folded across visor", axis.toArray());
    }
    function lights(on) {
      for (const m of units.values()) {
        check(m.getObjectByName("Warband signal")?.visible === on, "halo");
        const point = m.getObjectByName("Ice lance socket");
        if (point) check(point.visible === on, "lance");
      }
    }
    function jump(a, c) {
      for (let i = 0; i < a.length; i++) {
        const turn = a[i][0].angleTo(c[i][0]),
          palm = a[i][1].distanceTo(c[i][1]);
        report.shoulder = Math.max(report.shoulder, turn);
        report.palm = Math.max(report.palm, palm);
        check(turn < 1e-5 && palm < 1e-5, "instant jump", [i, turn, palm]);
      }
    }

    if (rate) {
      // Here the physical tick really varies, not just the illustration.
      // Continue into the rush and the ground strike, even on a miss.
      while (b.age < 0.77 * b.span) g.step(dt);
      const model = units.get(leader),
        rig = model.userData;
      const hilt = rig.hilt,
        chest = hilt.parent.parent.parent;
      const [left, right] = rig.footsteps.soles;
      const waist = new T.Vector3(),
        hip = new T.Vector3(),
        anchor = new T.Vector3();
      let prev,
        phase,
        fired = false,
        passed = false,
        released = false;
      for (let n = 0; n < (zone === 0 ? 1.89 : 1.08) * rate; n++) {
        view.t = g.time;
        view.hero.userData.pose(FrostFencing.pose(g), view.t, g);
        view.hero.updateMatrixWorld(true);
        if (leader.wind && rig.canBind) Art.bindSteel.approach(view, leader, model);
        const current = pose()[0];
        chest.localToWorld(waist.set(0, left.hip.y, 0));
        const centre = left.leg.thigh
          .getWorldPosition(hip)
          .lerp(right.leg.thigh.getWorldPosition(anchor), 0.5);
        const gap = centre.distanceTo(waist);
        report.split = Math.max(report.split, gap);
        check(gap < 0.231, "unseated belt", [rate, n, gap]);
        if (prev) {
          const shoulder = prev[0].angleTo(current[0]);
          const wrist = prev[1].distanceTo(current[1]);
          if (phase === "signal" && b.phase !== phase) {
            check(b.phase === (zone === 0 ? "run" : "hammer"), "unexpected phase", b.phase);
            check(wrist < 0.089 && shoulder < 0.143, "handover", [rate, n, wrist, shoulder]);
            released = true;
            report.letGo++;
          }
          if (b.phase === "hammer" || phase === "hammer" || b.phase === "run") {
            // Compare speed, not a fixed displacement at all frame rates.
            const turn = shoulder / dt,
              travel = wrist / dt;
            check(turn < 31 && travel < 16.5, "shoulder snap", [rate, n, turn, travel]);
            report.airborne = Math.max(report.airborne, turn);
            report.leading = Math.max(report.leading, travel);
          }
          if (fired && phase !== "broken") {
            check(
              b.phase === "broken" && !leader.wind && !leader.charging,
              "attack survived interruption",
              b.phase,
            );
            check(wrist < 0.14 && shoulder < 0.122, "order dropped", [rate, n, wrist, shoulder]);
            lights(false);
            report.broken++;
          }
        }
        if (b.phase === (zone === 0 ? "spent" : "pulse")) passed = true;
        prev = current;
        phase = b.phase;
        if (
          cut &&
          !fired &&
          (zone === 0 ? phase === "run" && b.age > 0.215 : phase === "hammer" && leader.wind.t <= 0.21)
        ) {
          // Break a running officer directly. Break the *herald* during a
          // strike to interrupt the officer without touching his arm.
          const target = zone === 0 ? leader : herald;
          for (let j = 0; j < 6 && !(target.breach > 0) && target.hp > 0; j++) g.hit(target, 2, "art");
          check(target.hp > 0 && target.breach > 0, "test strike didn't break guard", target.hp);
          fired = true;
        }
        g.step(dt);
      }
      check(released && (cut ? fired && !passed : passed), "missing finish", [rate, cut, b.phase]);
      Art.release(view.hero);
      for (const model of units.values()) Art.release(model);
      return;
    }
    while (b.age < 0.67 * b.span) g.step(dt);
    pose();
    for (let i = 0; i < 4; i++) g.step(dt);
    const before = pose();
    lights(true);
    upright();
    g.hit(herald, 2, "arrow");
    check(b.phase === "broken" && !W.occupied(leader) && !W.occupied(herald), "live order");
    const charge = W.withdrawing(herald);
    check(charge?.left === 1 && charge.charge > 0.6, "missing recovery");
    lights(false);
    const after = pose();
    jump(before, after);
    const timeline = [],
      clips = [],
      hilt = units.get(leader).userData.hilt;
    const playback = film && {
      ...view,
      fx: [],
      game: Object.assign(Object.create(g), { practice: { mode: 2 } }),
    };
    for (let frame = 0; frame <= 36; frame++) {
      if (frame) g.step(dt);
      if (frame === 12) {
        const held = pose();
        g.hit(herald, 2, "blade");
        jump(held, pose());
        check(W.withdrawing(herald) === charge, "second hit restarted order");
      }
      if (fatal && frame === 15) {
        g.hit(herald, herald.hp * 3, "arrow");
        check(herald.hp <= 0, "lethal");
        report.kills++;
      }
      if (frame % stride !== 0) continue;
      const current = pose();
      lights(false);
      // The physical actors take the same 120 Hz steps in each run.
      // The interruption clock must run independently of redraw density.
      const expected = Math.max(0, 0.191 - (g.time - charge.at));
      check(Math.abs(W.recovery(leader) - expected) < 1e-9, "captain recovery drift");
      if (herald.hp > 0) check(Math.abs(W.recovery(herald) - expected) < 1e-9, "staff recovery drift");
      if (frame % 4 === 0)
        timeline.push({ current, held: W.recovery(herald), x: herald.x, z: herald.z, walk: herald.walk });
      if (film) {
        playback.t = g.time;
        R.record(playback);
        clips[playback.rewind.clips.length - 1] = hilt.matrixWorld.clone();
        if (frame === 8) {
          const left = charge.left,
            at = g.time;
          FrostStill.start(view);
          FrostStill.act(view, "subject");
          FrostStill.draw(view);
          FrostStill.stop(view);
          jump(current, pose());
          check(left === charge.left && at === g.time, "pause moved clock");
          report.holds++;
        }
      }
    }
    check(!W.withdrawing(herald) && !W.withdrawing(leader), "stale recovery");
    if (film) {
      const live = hilt.matrixWorld.clone(),
        tape = R.open(playback);
      check(tape && clips.length === tape.tape.clips.length, "missing tape");
      playback.frozen = {};
      for (const i of [1, clips.length - 2, 0, Math.floor(clips.length / 2), 2]) {
        R.seek(playback, tape, i);
        const delta = Math.max(
          ...clips[i].elements.map((n, j) => Math.abs(n - hilt.matrixWorld.elements[j])),
        );
        check(delta < 1e-5, "seek changed sword", delta);
        report.clips++;
      }
      R.close(playback, tape);
      check(live.equals(hilt.matrixWorld), "rewind changed live arm");
      Art.release(view.hero);
    }
    for (const m of units.values()) Art.release(m);
    return timeline;
  }
  for (let zone = 0; zone < 3; zone++) {
    const first = trial(zone, 1, false);
    for (const stride of [2, 4]) {
      const seq = trial(zone, stride, false);
      for (let i = 0; i < first.length; i++)
        for (let j = 0; j < 4; j++) {
          const d = first[i].current[j],
            e = seq[i].current[j];
          if (first[i].held !== seq[i].held || first[i].walk !== seq[i].walk) throw Error("clock drift");
          const drift = Math.max(d[0].angleTo(e[0]), d[1].distanceTo(e[1]));
          // A released herald can already slide or take a side step. Its live
          // gait integrates the distance since the last draw. Compare
          // the arms exactly while planted, including the stunned officer.
          if (j >= 2 && (first[i].x !== first[0].x || first[i].z !== first[0].z)) {
            report.moving = Math.max(report.moving, drift);
            continue;
          }
          report.drift = Math.max(report.drift, drift);
          if (drift > 1e-5) throw Error("density " + [zone, stride, i, j, drift]);
        }
    }
    trial(zone, 3, true);
    if (zone < 2) {
      for (const rate of [30, 60, 120]) trial(zone, 1, rate === 30, rate);
      trial(zone, 1, false, 120, true);
    }
  }
  return report;
}
desktop(
  "warband-release",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Warband release and interruption", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
