"use strict";
// Runs in the same offline page as warband-rigs. Use actual keeper
// poses, moving controls and weapon contacts on both sides of a counter.
module.exports = async function keepers() {
  const T = THREE,
    R = FrostRegalia;
  const assert = (ok, reason) => {
    if (!ok) throw Error(reason);
  };
  const totals = {
    duels: 0,
    returns: 0,
    jaws: 0,
    frames: 0,
    counters: 0,
    sounds: 0,
    maxError: 0,
    maxSwing: 0,
    nearGround: 9,
  };
  const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 80);
  const { rise, run } = Art.vespers.court;
  camera.position.set(0, rise, run);
  camera.lookAt(0, 0.77, 0);
  camera.updateMatrixWorld();
  const a = new T.Vector3(),
    b = new T.Vector3();
  const floor = (g, o) => {
    const v = o.geometry.attributes.position;
    for (let i = 0; i < v.count; i++) {
      a.fromBufferAttribute(v, i).applyMatrix4(o.matrixWorld);
      assert(g.combatFloor(a.x, a.z), o.name + " exceeds floor at " + a.toArray());
    }
  };
  for (const [rank, zone] of [2, 4].flatMap((r) => [0, 1, 2].map((z) => [r, z])))
    for (const counter of [true, false]) {
      const profile = Frost.initial(0);
      profile.wins = rank === 4 ? [3, 3, 3] : [2, 2, 2];
      const fx = [],
        notes = [],
        units = new Map();
      const view = {
        camera,
        units,
        feedback: counter ? 2 : 1,
        timed(o, life, tick) {
          fx.push({ o, life, tick, start: g.time });
        },
      };
      const g = new Frost.World(
        profile,
        (key, p) => {
          if (key === "regalia") {
            FrostFX.regalia.event(view, p);
            FrostFX.regalia.message(p, (msg) => notes.push(msg));
          }
        },
        () => 0.5,
      );
      view.game = g;
      assert(g.enter(zone, rank), "locked duel");
      g.wave = 2;
      g.enemies = [];
      g.spawn();
      const e = g.enemies[0];
      Object.assign(g.h, { x: 0, z: 1, angle: Math.PI });
      const actor = Art.warrior(2, zone);
      units.set(e, actor);
      const prop = (name) => actor.getObjectByName(name);
      const mark = (name) => fx[0]?.o.getObjectByName(name);
      const previous = new T.Quaternion(),
        current = new T.Quaternion();
      const hilt = actor.userData.hilt;
      let last = -1;
      const pose = () => {
        actor.userData.pose(e, g.time, g);
        actor.updateMatrixWorld(true);
        const valid = (o) =>
          assert(o.matrixWorld.elements.every(Number.isFinite), "invalid transform: " + o.name);
        actor.traverse(valid);
        const dt = g.time - last;
        hilt.getWorldQuaternion(current);
        // Include the exact transition into recovery. Resetting the
        // lift or interpolating the wrists separately produces a flip.
        if (!counter && dt > 0.01 && dt < 0.019 && R.read(e)?.phase !== "spent") {
          const turn = previous.angleTo(current);
          totals.maxSwing = Math.max(totals.maxSwing, turn);
          assert(turn < 0.43, "weapon snapped on " + zone + " at " + g.time);
        }
        if (zone === 1) {
          const clearance = Art.motion.support(hilt.parent.userData.sole);
          totals.nearGround = Math.min(clearance, totals.nearGround);
          assert(clearance >= 0.009, "mallet passed through floor");
        }
        last = g.time;
        previous.copy(current);
        for (const f of fx) {
          f.tick(Math.min(1, (g.time - f.start) / f.life));
          f.o.updateMatrixWorld(true);
          f.o.traverse((o) => {
            valid(o);
            if (o.isInstancedMesh) assert(o.instanceMatrix.array.every(Number.isFinite), "broken instances");
          });
        }
        totals.frames++;
      };
      const step = () => g.step(1 / 60);
      const until = (done, max = 360) => {
        for (let i = 0; i < max && !done(); i++) {
          step();
          const s = R.read(e);
          const change =
            s &&
            (s.phase === "recover" ||
              (s.phase === "move" && s.at > 0.92) ||
              (s.phase === "tell" && (s.age < 0.34 || s.age > s.move.tell - 0.219)));
          if (!(i % 6) || (!counter && change)) pose();
        }
        assert(done(), "unresolved mechanism " + zone);
        pose();
      };
      until(() => R.active(R.read(e)));
      if (rank === 4) {
        // Isolate the second pass: let the keeper finish his first
        // cast and an intervening spell, then use ordinary controls.
        const first = R.read(e);
        g.h.inv = 60;
        until(() => first.phase === "spent");
        assert(first.outcome === "close" && first.armed && !fx[0].o.visible, "opening state");
        e.hp = Math.floor(0.56 * e.max);
        until(() => R.active(R.read(e)), 960);
        const second = R.read(e);
        assert(
          second.again && !second.armed && first !== second && !fx[0].o.visible && fx[1]?.o.visible,
          "overlapped casts",
        );
        if (!zone)
          assert(
            R.local(first, R.wheel(first, 0.75)).x > 1 && R.local(second, R.wheel(second, 0.75)).x < -1,
            "wrong return lane",
          );
        if (zone === 2)
          assert((first.gap - first.angle) * (second.gap - second.angle) < 0, "missing opposite pane");
        Art.release(fx.shift().o);
        notes.shift();
        g.h.inv = 0;
        totals.returns++;
      }
      const s = R.read(e);
      const feature = prop(["Briar socket", "Release valve", "Mirror vane"][zone]);
      const hinge = prop(["Yew spring", "Piston housing", "Mirror vane"][zone]);
      assert(feature && hinge && notes[0].includes(s.move.name), "missing field device");
      const base = hinge.matrixWorld.clone();
      if (counter) {
        const p =
          zone === 0
            ? s.again
              ? R.wheel(s, 0.75)
              : { x: 2.36, z: 1 }
            : zone === 1
              ? R.world(s, 2.13, 0)
              : R.world(s, Math.sin(s.gap - s.angle) * 4, Math.cos(s.gap - s.angle) * 4);
        const dx = p.x - g.h.x,
          dz = p.z - g.h.z,
          d = Math.hypot(dx, dz);
        g.direction(dx / d, dz / d);
        until(
          () => (p.x - g.h.x) * dx + (p.z - g.h.z) * dz <= 0 || Math.hypot(p.x - g.h.x, p.z - g.h.z) < 0.075,
        );
        g.direction(0, 0);
      }
      until(() => s.age >= 0.83);
      const signs = [
        ["First orbit", "Return orbit"],
        ["Press bed", "Valve reach"],
        ["Mirror floor", "Broken pane", "Inward rim"],
      ][zone];
      const state = () => {
        const frames = [];
        for (const name of signs) {
          const o = mark(name);
          assert(o.visible, "missing cue " + name);
          floor(g, o);
          frames.push(...o.matrixWorld.elements, ...o.geometry.attributes.position.array);
        }
        return frames;
      };
      if (zone === 1) {
        const aim = mark("Valve reach"),
          bed = mark("Press bed");
        assert(
          Math.abs(aim.rotation.y - s.angle) < 1e-6 && Math.abs(bed.rotation.y - R.axis(s)) < 1e-6,
          "wrong valve direction",
        );
      }
      if (zone === 2) assert(Math.abs(mark("Broken pane").rotation.y - s.gap) < 1e-6, "detached gap");
      const panes = prop("Silvered panes");
      if (zone === 2) {
        assert(panes.isInstancedMesh && panes.count === 6, "missing mirror facets");
        assert(panes.material.uniforms.caustic.value > -0.5, "missing moving light");
      }
      const before = state();
      view.feedback = 0;
      for (const f of fx) f.tick(0.75);
      pose();
      if (zone === 2) assert(panes.material.uniforms.caustic.value === -1, "reduced feedback kept the sweep");
      const stateCopy = state();
      assert(
        before.every((v, i) => v === stateCopy[i]),
        "settings changed telegraph",
      );
      view.feedback = counter ? 2 : 1;
      assert(!hinge.matrixWorld.equals(base), "rigid keeper");
      if (zone === 1) {
        assert(prop("Vent light").visible && R.valveOpen(s), "valve socket disagrees with history");
        if (counter) g.use(0);
      }
      if (zone !== 1 || !counter) {
        until(() => s.age + 1 / 60 >= s.move.tell);
        if (zone === 2) {
          a.set(0, 1, 0).transformDirection(hilt.matrixWorld);
          assert(Math.cos(Math.atan2(a.x, a.z) - s.gap) > 0.999, "sword points outside the gap");
        }
        if (!zone) {
          const p = R.wheel(s, 0);
          const dist = feature.getWorldPosition(a).distanceTo(b.set(p.x, p.y, p.z));
          totals.maxError = Math.max(totals.maxError, dist);
          assert(feature.visible && dist < 0.084, "blade escaped pommel by " + dist);
        }
        until(() => s.at > 0.26);
        if (!zone) {
          const p = R.wheel(s),
            free = mark("Free wheel");
          assert(
            !feature.visible && free.visible && mark("Briar streak").visible === !s.spent,
            "duplicated or missing blade",
          );
          assert(free.getWorldPosition(a).distanceTo(b.set(p.x, p.y, p.z)) < 1e-5, "drifting orbit");
          if (counter) {
            until(() => s.at >= 0.5 && Math.hypot(R.wheel(s).x - g.h.x, R.wheel(s).z - g.h.z) < 2.4);
            assert(FrostFencing.guard(g, R.wheel(s)), "missed shield");
          }
        } else if (zone === 1) {
          const guide = mark("Pressure slide");
          assert(Math.abs(guide.rotation.y - R.axis(s)) < 1e-6, "detached press");
          const jaws = guide.children;
          for (const o of jaws) {
            const p = o.getWorldPosition(a);
            const local = R.local(s, p, s.center);
            const at = s.again ? { x: -local.z, z: local.x } : local;
            const strike = R.press(s, p, p, s.at, s.at);
            assert(
              strike && Math.cos(strike.angle - guide.rotation.y + (Math.sign(at.x) * Math.PI) / 2) > 0.99999,
              "wrong pressure direction",
            );
            assert(
              Math.abs(at.z) < 1e-6 && Math.abs(at.x - o.position.x) < 1e-6,
              "rotated jaw disagrees with its hit area",
            );
            totals.jaws++;
          }
          assert(
            jaws.length === 2 && jaws.every((o) => Math.abs(Math.abs(o.position.x) - R.jaw(s.at)) < 1e-6),
            "drifting jaw",
          );
        } else {
          const ring = mark("Inward rim"),
            buf = ring.geometry.attributes.position;
          floor(g, ring);
          let exact = 0;
          for (let i = 0; i < buf.count; i++) {
            a.fromBufferAttribute(buf, i);
            const d = Math.atan2(a.x, a.z) - s.gap;
            assert(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) >= s.arc - 1e-5, "front covered open pane");
            if (Math.abs(Math.hypot(a.x, a.z) - R.radius(s, s.at)) < 0.001) exact++;
          }
          assert(exact > 32, "front detached from simulation");
        }
      }
      until(() => s.phase === "recover");
      assert(s.outcome === (counter ? "break" : "close"), "counter resolved incorrectly");
      assert(!mark(signs[0]).visible, "ghost hit warning");
      if (counter) {
        assert(fx[1]?.o.name === "Broken mechanism" && notes.length === 2, "missing break response");
        assert(zone === 2 || !feature.visible, "detached device still visible");
        totals.counters++;
      }
      until(() => s.phase === "spent");
      assert(!fx[0].o.visible, "late hazard");
      if (zone === 2)
        assert(Math.abs(panes.material.uniforms.split.value) === (counter ? 1 : 0), "wrong mirror fracture");
      const resting = hinge.quaternion.clone();
      g.hit(e, 2, "blade", R.world(s, -1.98, 0));
      step();
      step();
      pose();
      assert(resting.angleTo(hinge.quaternion) > 0.004, "unresponsive mount " + zone);
      for (const f of fx) Art.release(f.o);
      Art.release(actor);
      totals.duels++;
    }
  assert(totals.returns === 6 && totals.jaws === 4, "incomplete follow-up coverage");
  assert(totals.nearGround < 0.062, "hammer never grounded");
  // Killing a lord while the arm is still raised must carry the pose
  // into the actual falling actor, including the attached metalwork.
  for (let zone = 0; zone < 3; zone++) {
    const profile = Frost.initial(0);
    profile.wins = [2, 2, 2];
    const g = new Frost.World(
      profile,
      () => {},
      () => 0.5,
    );
    g.enter(zone, 2);
    g.wave = 2;
    g.enemies = [];
    g.spawn();
    const e = g.enemies[0],
      actor = Art.warrior(2, zone);
    Object.assign(g.h, { x: 0, z: 1 });
    for (let i = 0; i < 200; i++) {
      g.step(1 / 60);
      const s = R.read(e);
      if (s && s.age > s.move.tell * 0.62) break;
    }
    actor.userData.pose(e, g.time, g);
    const hilt = actor.userData.hilt,
      previous = hilt.getWorldQuaternion(new T.Quaternion());
    g.hit(e, e.max * 5, "blade", R.world(R.read(e), zone === 1 ? 2 : -2, 1));
    const remnant = { ...e, wind: null, stun: 0, swing: 0, walk: 0, breach: 0 };
    const fall = FrostPhysics.fall(g, e);
    const hardware = [];
    actor.getObjectByName("Mechanism harness").traverse((o) => {
      if (o.isMesh && !o.isInstancedMesh)
        hardware.push({ joint: o, p: o.geometry.attributes.position.array });
    });
    for (const t of [1 / 62, 0.137, 0.34, 0.55, 0.696]) {
      FrostPhysics.tumble(fall, t, remnant);
      actor.userData.pose(remnant, g.time + 1.269 * t);
      actor.updateMatrixWorld(true);
      if (t < 0.02)
        assert(previous.angleTo(hilt.getWorldQuaternion(new T.Quaternion())) < 0.165, "jump on death");
      assert(Art.motion.support(hilt.parent.userData.sole) > -0.011, "weapon below paving");
      assert(Art.motion.support(hardware) > -0.011, "frame below paving");
      assert(!actor.getObjectByName("Vent light")?.visible, "valve stayed lit after death");
      totals.frames++;
    }
    Art.release(actor);
  }
  // Compare the warning to the live actor's hand and the ten actual
  // bearings. A frozen or removed caster must never leave a false tell.
  for (let zone = 0; zone < 3; zone++) {
    const s = Frost.initial(0);
    s.wins = [1, 1, 1];
    const g = new Frost.World(s);
    g.enter(zone);
    g.wave = 2;
    g.enemies = [];
    g.spawn();
    g.intro = 0;
    const e = g.enemies[0],
      actor = Art.warrior(2, zone);
    Object.assign(e, { spellDue: true, cool: 0.4, hp: Math.floor(e.max * 0.33), turn: 1 });
    const view = { game: g, camera, units: new Map([[e, actor]]), feedback: 1 };
    const ac = new OfflineAudioContext(2, 22050, 44100);
    const ring = () => FrostFX.regalia.warning(view, ac, ac.destination);
    const mesh = () => actor.getObjectByName("Ten shard bearings");
    const glove = () => actor.getObjectByName("Shard grip");
    for (let i = 0; i < 24; i++) {
      e.angle = (i * Math.PI) / 12;
      e.cool = (24 - i) / 60;
      const n = actor.userData.hitSurface.parts.length;
      ring();
      actor.userData.pose(e, i / 60, g);
      actor.updateMatrixWorld(true);
      assert(mesh()?.visible && glove()?.visible, "missing hand or shard geometry");
      assert(glove().parent === actor.userData.hilt, "glow detached from grip");
      assert(n === actor.userData.hitSurface.parts.length, "warning became body armour");
      const skull = Art.foeTailor.visor(actor).getWorldPosition(a);
      assert(skull.distanceTo(glove().getWorldPosition(b)) > 0.65, "shards cover the visor");
      for (let j = 0; j < 10; j++) {
        const angle = e.angle + 0.31 * (e.turn + 1) + (j * Math.PI) / 5;
        b.fromBufferAttribute(mesh().geometry.attributes.position, 6 * j).applyMatrix4(mesh().matrixWorld);
        const error = Math.abs((b.x - e.x) * Math.cos(angle) - (b.z - e.z) * Math.sin(angle));
        assert(error < 1e-5 && b.y > 0 && b.y < 1.01, "scatter direction or height");
      }
      totals.frames++;
    }
    view.feedback = 0;
    ring();
    assert(mesh().visible && !glove().visible, "reduced feedback removed a read");
    e.stun = 0.1;
    ring();
    assert(!mesh().visible && !glove().visible, "warning survived stun");
    e.stun = 0;
    ring();
    g.enemies = [];
    ring();
    assert(!mesh().visible && !glove().visible, "warning survived scene change");
    const sound = await ac.startRendering();
    const peak = sound.getChannelData(0).reduce((x, y) => Math.max(x, Math.abs(y)), 0);
    assert(peak > 0.002 && peak < 0.18, "silent or repeating draw-in");
    totals.sounds++;
    Art.release(actor);
  }
  const tones = new Set();
  for (let zone = 0; zone < 3; zone++) {
    for (const kind of ["tell", "release", "close", "break", ...(zone ? [] : ["turn"])]) {
      const ac = new OfflineAudioContext(2, 48000, 48000),
        bus = ac.createGain();
      bus.connect(ac.destination);
      FrostRegaliaAudio.play(
        ac,
        bus,
        { kind, zone, x: 3, z: 2, state: { span: 0.881 } },
        { x: 0, z: 0 },
        camera,
      );
      const buffer = await ac.startRendering();
      const peak = (c) => buffer.getChannelData(c).reduce((m, x) => Math.max(Math.abs(x), m), 0);
      assert(peak(0) > 0.004 && peak(1) > peak(0) && peak(1) < 0.83, "unbalanced event " + kind + " " + zone);
      if (kind === "tell") tones.add(peak(1).toFixed(4));
      totals.sounds++;
    }
  }
  assert(tones.size === 3, "shared warning onset");
  return totals;
};
