"use strict";
// Run in the offline rig browser. A real breach cancels the active
// controller, including a late blade alignment or a caster's high orb.
module.exports = function contactRig() {
  const T = THREE,
    F = FrostFencing,
    I = FrostImpact,
    Tape = FrostRewind;
  function check(ok, msg) {
    if (!ok) throw Error(msg);
  }
  const report = {
    breaks: 0,
    sparse: 0,
    sparseTurn: 0,
    sparseGap: 0,
    strays: 0,
    frames: 0,
    replay: 0,
    headings: 0,
    hips: 0,
    instant: 0,
    turn: 0,
    floor: 9,
    hand: 0,
    plates: 0,
    trajectories: 0,
    heroes: 0,
  };
  const v = new T.Vector3();
  const scene = new T.Scene(),
    light = new T.DirectionalLight();
  const hero = Art.contours.actor(() => Art.warrior(-1, -1, Frost.initial(0).equip));
  scene.add(hero);
  function checkGrip(actor) {
    const hilt = actor.userData.hilt;
    const fist = hilt.parent.children.find((n) => n !== hilt && Math.abs(n.position.y + 0.428) < 1e-5);
    check(fist && fist.position.distanceTo(hilt.position) < 0.00001, "grip detached");
    return hilt;
  }
  function controller(actor, u, g) {
    actor.userData.pose(u, g.time, g);
    actor.updateMatrixWorld(true);
    const hilt = checkGrip(actor);
    const hip = hilt.parent.parent.parent.parent;
    return {
      position: hilt.getWorldPosition(new T.Vector3()),
      orientation: hilt.getWorldQuaternion(new T.Quaternion()),
      hips: Math.hypot(hip.position.x, hip.position.z),
    };
  }
  for (let zone = 0; zone < 3; zone++)
    for (let kind = 0; kind < 2; kind++) {
      const enemy = Art.contours.actor(() => Art.warrior(kind, zone));
      const hilt = enemy.userData.hilt;
      scene.add(enemy);
      for (const progress of [0.17, 0.53, 0.61, 0.79, 0.93]) {
        const save = Frost.initial(0);
        save.wins = [2, 2, 2];
        const g = new Frost.World(
          save,
          () => {},
          () => 0.43,
        );
        check(F.practice(g, zone, 2), "training encounter");
        const e = g.enemies[kind];
        g.enemies = [e];
        g.intro = 0;
        Object.assign(e, { x: 0, z: 0, angle: 0, buckler: null });
        Object.assign(g.h, { x: 0.17, z: 1.623, angle: Math.PI });
        const clips = [],
          fx = [];
        const view = {
          hero,
          scene,
          game: g,
          quality: "fine",
          units: new Map([[e, enemy]]),
          light,
          gl: { shadowMap: {} },
          items: new Map(),
          fx,
          timed(o, life, tick) {
            scene.add(o);
            fx.push({ o, life, tick, at: g.time });
          },
        };
        const rewind = progress === 0.93;
        // A slow renderer can miss the contact frame altogether. First
        // draw this second copy again after three simulation steps.
        const oblique = progress === 0.53;
        if (oblique) g.h.x = 0.203;
        const sparse = rewind || oblique ? Art.contours.actor(() => Art.warrior(kind, zone)) : null;
        function record() {
          if (!rewind) return;
          view.t = g.time;
          for (const f of fx) f.tick((g.time - f.at) / f.life);
          Tape.record(view);
          clips[view.rewind.clips.length - 1] = hilt.matrixWorld.clone();
        }
        function pose() {
          Art.bindSteel.approach(view, e, enemy);
          const at = controller(enemy, e, g);
          if (sparse && e.wind) {
            Art.bindSteel.approach(view, e, sparse);
            controller(sparse, e, g);
          }
          report.frames++;
          const low = Art.motion.support(hilt.parent.userData.sole);
          report.floor = Math.min(report.floor, low);
          check(low >= 0.009, "weapon below ground " + [zone, kind, progress, g.time, low]);
          report.hips = Math.max(report.hips, at.hips);
          return at;
        }
        g.time = 0.5;
        hero.userData.pose(g.h, g.time, g);
        hero.updateMatrixWorld(true);
        I.prepare(g, e);
        pose();
        record();
        e.wind.t *= 1 - progress;
        g.time += e.wind.max * progress;
        const before = pose();
        record();
        // Move off the enemy's initial attack line before interrupting.
        if (oblique) Object.assign(g.h, { x: -0.51, z: 1.65, angle: Math.PI - 0.3 });
        const stray = progress === 0.61;
        if (stray) {
          g.crossfire(e, { x: -1.37, z: -1.3 });
          check(!e.wind && e.stun > 0 && !e.reaction.hit.broken, "stray failed to stop the cast");
          report.strays++;
        } else {
          e.strain = I.limit(e) - 0.001;
          g.hit(e, 7, "blade", g.h, 1);
          check(!e.wind && e.stun > 0 && e.reaction.hit.broken, "wind still active");
          report.breaks++;
        }
        const hit = e.reaction.hit;
        if (rewind) Tape.mark(view, hit);
        // The normal ordering launches the shell before the opponent
        // refreshes. Replaying this event after the refresh must be inert.
        const early = oblique ? Art.plates.burst(view, e, hit) : null;
        if (oblique) check(early?.p.radius > 0.1, "no shell on impact");
        let after = pose();
        if (early) {
          check(!Art.plates.burst(view, e, hit) && fx.length === 1, "launched the same shell twice");
          report.plates++;
          const effect = fx.pop();
          // Compare the same plate at 24 and 240 updates per second,
          // including its first collision and subsequent rolling contact.
          const slower = {
            ...view,
            units: new Map([[e, sparse]]),
            fx: [],
            timed(o, life, tick) {
              this.fx.push({ o, life, tick });
            },
          };
          const copy = Art.plates.burst(slower, e, hit);
          const other = slower.fx[0];
          for (let frame = 1; frame <= 24; frame++) {
            for (let tick = 1; tick <= 10; tick++)
              effect.tick(((frame - 1) * 10 + tick) / (240 * effect.life));
            other.tick(frame / (24 * other.life));
            for (const key of ["x", "y", "z", "qx", "qy", "qz", "qw"])
              check(Math.abs(early.p[key] - copy.p[key]) < 1e-7, "frame-dependent armor trajectory " + key);
            report.trajectories++;
          }
          effect.tick(1);
          other.tick(1);
          check(early.p.rest && copy.p.rest, "panel never stopped rocking");
          scene.remove(effect.o);
          Art.release(effect.o);
          Art.release(other.o);
        }
        const jump = before.orientation.angleTo(after.orientation);
        const gap = before.position.distanceTo(after.position);
        report.instant = Math.max(report.instant, jump);
        report.hand = Math.max(report.hand, gap);
        check(jump < 0.00001 && gap < 0.00001, "snapped at impact " + [zone, kind, progress, jump, gap]);
        // A companion strike can already have refreshed the mesh. Exercise
        // late detachment in that order and verify that it only fires once.
        if (rewind) {
          const record = Art.plates.burst(view, e, hit);
          check(record?.p.radius > 0.1 && !Art.plates.burst(view, e, hit), "lost or doubled panel");
          report.plates++;
        }
        record();
        for (let j = 0; j < (stray ? 24 : 26); j++) {
          g.step(1 / 60);
          const next = pose();
          if (sparse && j % 3 === 2) {
            const late = controller(sparse, e, g);
            report.sparse++;
            const angle = late.orientation.angleTo(next.orientation);
            const gap = late.position.distanceTo(next.position);
            report.sparseTurn = Math.max(report.sparseTurn, angle);
            report.sparseGap = Math.max(report.sparseGap, gap);
            check(angle < 0.068 && gap < 0.083, "frame-dependent grip " + [zone, kind, j, angle, gap]);
          }
          const step = after.orientation.angleTo(next.orientation);
          check(step < (stray ? 0.529 : 0.418), "wrist snap " + [zone, kind, progress, j, step]);
          report.turn = Math.max(report.turn, step);
          after = next;
          if (j === 4) {
            const again = pose();
            check(
              again.orientation.angleTo(next.orientation) < 0.00001 &&
                again.position.distanceTo(next.position) < 0.00001,
              "repeated pose changed",
            );
          }
          record();
        }
        if (sparse) Art.release(sparse);
        if (!rewind) continue;
        const tape = Tape.open(view);
        check(tape && tape.tape.clips.length === clips.length, "incomplete take");
        const live = hilt.matrixWorld.clone();
        view.frozen = {};
        for (const j of [3, 0, 7, 4, 15, 2, 1]) {
          Tape.seek(view, tape, j);
          const delta = clips[j].elements.map((v, i) => Math.abs(v - hilt.matrixWorld.elements[i]));
          check(Math.max(...delta) < 0.00001, "replay drift");
          report.replay++;
        }
        Tape.close(view, tape);
        check(hilt.matrixWorld.equals(live), "seeking changed live weapon");
        // A matrix alone cannot distinguish Euler branches. The next
        // step writes only the roots' yaw, so seek the same frame twice
        // while the hero holds guard and then actually write that yaw.
        view.frozen = null;
        const yaw = [Math.PI, -2.31, 1.73][zone] * (kind ? 1 : -1);
        Object.assign(g.h, { stun: 0, dash: 0 });
        const point = { x: g.h.x + Math.sin(yaw), z: g.h.z + Math.cos(yaw) };
        check(F.guard(g, point, "key"), "practice guard failed");
        e.angle = -yaw;
        hero.userData.pose(F.pose(g), g.time, g);
        hero.updateMatrixWorld(true);
        pose();
        const heading = [hero, enemy].map((m) => m.rotation.clone());
        const held = [hero, enemy].map((m) => m.userData.hilt.matrixWorld.clone());
        const restore = Tape.open(view);
        const end = restore.tape.clips.length - 1;
        view.frozen = {};
        for (const j of [0, 5, end, 3, 5]) Tape.seek(view, restore, j, j === end);
        Tape.close(view, restore);
        for (const [i, m] of [hero, enemy].entries()) {
          check(m.rotation.equals(heading[i]), "turn on leaving review " + [zone, kind, i]);
          m.rotation.y = heading[i].y;
          m.updateMatrixWorld(true);
          check(m.userData.hilt.matrixWorld.equals(held[i]), "held weapon moved after review");
          report.headings++;
        }
        check(g.art.guard > 0, "review consumed active guard");
        for (const f of fx) {
          scene.remove(f.o);
          Art.release(f.o);
        }
      }
      scene.remove(enemy);
      Art.release(enemy);
    }
  check(report.hips > 0.06 && report.hips < 0.257, "no braced hip response");
  scene.remove(hero);
  Art.release(hero);
  // Carry the player's weight on the same floor with each weapon. A
  // fitted board and two-hand grips retain their own contact solver.
  for (let id = 0; id < 7; id++) {
    const save = Frost.initial(0);
    save.equip[0] = FrostArsenal.styled(save.equip[0], id, 2, 1);
    const g = new Frost.World(
      save,
      () => {},
      () => 0.72,
    );
    F.practice(g, 0, 2);
    g.intro = 0;
    const player = Art.contours.actor(() => Art.warrior(-1, -1, save.equip));
    const e = g.enemies[0];
    g.enemies = [e];
    Object.assign(g.h, { x: 0, z: 0, angle: 0 });
    Object.assign(e, { x: 0.628, z: 1.329, cool: 2 });
    const base = controller(player, F.pose(g), g);
    g.hurt(12, e, "claw", e);
    const stop = controller(player, F.pose(g), g);
    check(base.position.distanceTo(stop.position) < 1e-5, "wound moved the hand at contact " + id);
    let peak = 0;
    for (let j = 0; j < 10; j++) {
      g.step(1 / 60);
      const sample = controller(player, F.pose(g), g);
      peak = Math.max(peak, sample.hips);
      const feet = player.userData.footsteps.soles;
      for (const foot of feet) {
        const p = foot.leg.ankle.getWorldPosition(v);
        check(Number.isFinite(p.x + p.y + p.z) && p.y > 0, "invalid ankle");
      }
    }
    check(peak > 0.019 && peak < 0.233, "invalid centre transfer " + id + " " + peak);
    report.heroes++;
    Art.release(player);
  }
  // Resolve an actual fitted arrow. Let an intervening pose hide the
  // struck shoulder before the detachment event is consumed.
  {
    let view, hit;
    const g = new Frost.World(
      Frost.initial(0),
      (name, data) => {
        if (name !== "contact" || hit) return;
        hit = data;
        FrostFX.surface.resolve(view, data);
      },
      () => 0.87,
    );
    g.s.wins[0] = 1;
    check(FrostArsenal.refit(g, 0, 3, 2) && FrostArsenal.temper(g, 0, "head", 1), "fitted arrow");
    check(F.practice(g, 1, 0), "arrow stage");
    const e = g.enemies[0];
    g.intro = 0;
    Object.assign(e, {
      x: -0.37,
      z: 0,
      tutor: 1,
      angle: 0,
      hp: 800,
      max: 800,
      stun: 2,
      fasteners: [99, 99, 99],
    });
    Object.assign(g.h, { x: 0, z: 3.25, angle: Math.PI });
    const guard = Art.warrior(0, 1),
      archer = Art.warrior(-1, -1, g.s.equip, false, g.s.tide);
    scene.add(guard, archer);
    archer.userData.pose(g.h, 0.032);
    guard.userData.pose(e, 0.032);
    scene.updateMatrixWorld(true);
    view = {
      scene,
      game: g,
      hero: archer,
      impactId: 0,
      quality: "fine",
      units: new Map([[e, guard]]),
      fx: [],
      timed(o, life, tick) {
        this.fx.push({ o, life, tick });
        scene.add(o);
      },
    };
    g.use(0, { x: 0, z: -8 });
    for (let k = 0; k < 100 && !hit; k++) g.step(1 / 120);
    const pin = view.fx[0]?.o,
      node = guard.userData.plates.get(hit?.part)?.node;
    check(hit?.tip?.result === "pin" && node && pin?.userData.plateJoint === node, "shot missed the plate");
    const shaft = pin.children[0].children[0];
    const tail = () => {
      shaft.updateWorldMatrix(true, true);
      return new T.Vector3(0, 0.9, 0).applyMatrix4(shaft.matrixWorld);
    };
    const before = tail();
    guard.userData.pose(e, 0.51);
    guard.updateMatrixWorld(true);
    check(!node.visible, "bracket still present");
    const loose = Art.plates.burst(view, e, hit);
    check(
      loose && view.fx.length === 1 && view.fx[0].o.userData.splinter && !pin.userData.fixedTo,
      "plate lost the embedded arrow",
    );
    report.tailJump = tail().distanceTo(before);
    check(report.tailJump < 1e-5, "arrow tail snapped on release");
    for (const o of [guard, archer, view.fx[0].o]) {
      scene.remove(o);
      Art.release(o);
    }
  }
  return report;
};
