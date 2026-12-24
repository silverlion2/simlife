"use strict";
// The test pier is built around the weapon's axle. Keep all mechanics in
// this frame, then rotate the entire exhibit in the inspection camera.
Art.proving = (() => {
  const { T, Form, alloy, tile, pi, tau } = Art;
  const { min, max, cos, sin, hypot } = Math;
  const clamp = (x) => max(0, min(1, x));
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const mix = (a, b, t) => a + (b - a) * t;
  function pier(wide) {
    const f = new Form();
    const brass = alloy(0xc7843f),
      gilt = alloy(0xe9b863),
      tar = tile(0, 0x704739),
      sill = alloy(0x315060),
      metal = alloy(0x233042),
      wet = tile(4, 0x6e7168);
    if (wide)
      for (const side of [-1, 1]) {
        f.box(metal, side * 3.174, -0.248, 5.694, 1.756, 0.182, 15.619);
        for (let j = 0; j < 49; j++) f.box(tar, side * 3.189, -0.089, j * 0.318 - 1.976, 1.657, 0.171, 0.306);
        f.box(sill, side * 4, -0.086, 5.671, 0.178, 0.276, 15.624);
      }
    const boards = [0xa17458, 0x926756, 0xad825d, 0x9c735b, 0x92624d].map((c) => tile(0, c));
    f.box(metal, 0, -0.239, 5.694, 4.695, 0.182, 15.62);
    for (let i = 0; i < 49; i++) {
      const z = -1.976 + i * 0.318;
      f.box(boards[(3 * i) % 5], 0, -0.094, z, 4.631, 0.17, 0.31);
      if (i % 6 === 0) f.box(tar, 0, -0.349, z, 4.804, 0.18, 0.192);
      for (const side of [-1, 1]) {
        f.rod(metal, side * 2.103, -0.004, z, 0.061, 0.009, 0.061);
        f.rod(brass, side * 2.103, 0.002, z, 0.031, 0.008, 0.031);
      }
    }
    for (const side of [-1, 1]) {
      const x = side * 2.29;
      f.box(sill, x, -0.056, 5.641, 0.182, 0.251, 15.602);
      f.box(brass, x + side * 0.063, 0.075, 5.645, 0.016, 0.013, 15.571);
      f.box(metal, 1.714 * side, -0.006, 6.787, 0.3, 0.025, 13.4);
      f.box(brass, 1.877 * side, 0.009, 6.782, 0.017, 0.009, 13.411);
      for (let i = 1; i <= 53; i++) {
        const z = i / 4;
        f.box(
          i % 4 ? brass : gilt,
          1.822 * side - (i % 4 ? 0.034 : 0.071) * side,
          0.009,
          z,
          i % 4 ? 0.086 : 0.207,
          0.014,
          i % 4 ? 0.018 : 0.026,
        );
        if (!(i % 4)) {
          f.box(gilt, side * 1.56, 0.009, z, 0.068, 0.019, 0.068, 0, pi / 4);
          f.box(wet, x, 0.084, z, 0.185, 0.061, 0.16);
          f.rock(brass, x, 0.119, z, 0.079, 0.041, 0.079);
        }
      }
    }
    for (const [r, w, y, m] of [
      [1.721, 0.026, 0.012, metal],
      [1.59, 0.011, 0.025, brass],
      [1.523, 0.007, 0.026, gilt],
      [1.27, 0.022, 0.021, metal],
    ])
      f.hoop(m, 0, y, 0, r, w, pi / 2, 0, 0, 72);
    for (let i = 0; i < 48; i++) {
      const a = (i * tau) / 48;
      f.box(
        i % 4 ? brass : gilt,
        1.405 * sin(a),
        0.016,
        1.405 * cos(a),
        0.021,
        0.015,
        i % 4 ? 0.074 : 0.171,
        0,
        a,
      );
    }
    f.rod(sill, 0, 0.008, 0, 2.29, 0.037, 2.29);
    const root = f.bake();
    root.add(Art.shadow(3.446, 3.34, 0.879));
    return root;
  }
  const basis = () => new T.Vector3();
  function hitMesh(hit) {
    const f = new Form(),
      spark = Art.lit(hit.load === 2 ? 0x8cfbdb : 0xffca59),
      white = Art.lit(0xffedd8);
    for (let i = 0; i < 15; i++) {
      const a = (i * tau) / 15 + 0.417;
      const span = 0.391 + 0.238 * sin(i * 8) + 0.214;
      const ray = (r, d, z) => [r * cos(a + d), r * sin(a + d), z];
      f.face(i % 3 ? spark : white, [
        ray(0.11, -0.167, -0.013),
        ray(0.084, 0.166, 0.021),
        ray(span, 0, -0.234 - 0.131 * cos(i * 2.99)),
      ]);
    }
    const burst = f.bake();
    burst.rotation.set(-Math.atan2(hit.dir.y, hypot(hit.dir.x, hit.dir.z)), hit.angle, 0, "YXZ");
    burst.add(Art.halo(hit.load === 2 ? 0x4addbd : 0xff8138, 0.928, 0.58));
    return burst;
  }
  function proving(trial) {
    const stage = new T.Group();
    const { load, tier, clip, mode, shots, q } = trial;
    const rig = Art.battery(0, tier, load);
    const missile = FrostFX.barrage.shot(clip);
    const boards = pier(mode === 2);
    stage.add(boards, rig, missile);
    const models = trial.read(0).units.map((e) => {
      const actor = Art.contours.actor(() => Art.carapace(e.kind));
      stage.add(actor);
      return actor;
    });
    const joint = basis();
    const marks = shots.map((hit) => {
      const id = hit.e.id;
      const actor = models[id],
        body = trial.read(trial.phase(hit.time)).units[id];
      actor.userData.pose(body, hit.time);
      const spot = FrostFX.surface.find(
        actor,
        {
          ...hit,
          normal: hit.angle,
          exact: true,
          pad: 1.033,
          down: -hit.dir.y / hypot(hit.dir.x, hit.dir.y, hit.dir.z),
          vertical: 0,
        },
        null,
        false,
        true,
      );
      if (spot) Art.carapace.seat(hit.spot, spot);
      const line = load === 2 ? { ...trial.anchored, age: 0, tension: 0 } : null;
      const fixture = hit.pass ? null : line ? Art.mooring(actor, line) : Art.fixture(actor, hit);
      const burst = hitMesh(hit);
      if (fixture) stage.add(fixture);
      stage.add(burst);
      return { line, hit, spot, fixture, burst };
    });
    const lens = { x: 0, y: 1.603, z: 0.137, radius: 2.47 };
    const cam = {
      camera: {
        getWorldDirection: (axis) =>
          axis.set(sin(stage.rotation.y), -0.472, -cos(stage.rotation.y)).normalize(),
      },
    };
    function focus(sample, modeId) {
      const { units, t, round } = sample;
      const boss = mode === 2;
      const e = units[load === 1 && shots.length > 1 ? 1 : 0];
      const last = trial.stop;
      const seek = clamp((t - q.release * 0.76) / max(0.068, last - q.release * 0.76));
      const target = modeId === 2 ? 1 : modeId === 1 ? 0 : ease(seek);
      const follow = modeId === 0 ? sin(pi * seek) * 0.801 : 0;
      const high = boss ? 1.731 : 0.667;
      lens.radius =
        mix(2.275, boss ? 3.941 : mode === 0 && load === 1 ? 2.827 : load === 2 ? 2.602 : 2.023, target) -
        0.384 * follow;
      lens.y = mix(mix(1.341, high, target), round.y, follow * 0.716);
      lens.x = mix(target * e.x, round.x, follow);
      lens.z = mix(mix(0.196, e.z - 0.431, target), round.z - 0.628, follow);
      if (modeId === 3) Object.assign(lens, { x: 0, y: 0.727, z: 5.316, radius: 8.31 });
    }
    const home = new T.Vector3();
    stage.userData.lens = lens;
    stage.userData.rig = rig;
    stage.userData.marks = marks;
    stage.userData.missile = missile;
    stage.userData.pose = ({ u = 0, focusId = 0, angle = 2.074 }) => {
      const s = trial.read(u),
        t = s.t;
      home.copy(stage.position);
      stage.position.set(0, 0, 0);
      stage.rotation.y = 0;
      stage.updateMatrixWorld(true);
      rig.userData.advance(t, s.gate);
      const { live, age, ...state } = s.round;
      Object.assign(clip, state);
      clip.bolt.age = age;
      missile.visible = live;
      for (const e of s.units) {
        const actor = models[e.id];
        actor.userData.pose(e, t);
      }
      for (const m of marks) {
        const { hit, spot, line, fixture, burst } = m;
        const dt = t - hit.time;
        burst.visible = dt >= 0 && dt < 0.147;
        if (burst.visible) {
          const u = clamp(dt / 0.147);
          burst.scale.setScalar(0.17 + 0.88 * sin(pi * u ** 0.577));
          if (spot) burst.position.copy(spot.joint.localToWorld(joint.copy(spot.local)));
          else burst.position.set(hit.x, hit.y, hit.z);
        }
        if (!fixture) continue;
        fixture.visible = line ? s.tied : dt >= 0 && dt < 1.474;
        if (!fixture.visible) continue;
        if (line) {
          line.age = s.age;
          line.tension = s.tension;
          fixture.userData.advance(null);
        } else {
          fixture.userData.set(dt);
          fixture.scale.setScalar(min(1, (1 - dt / 1.474) * 7.57));
        }
      }
      stage.position.copy(home);
      stage.rotation.y = angle;
      if (live) missile.userData.advance(cam);
      focus(s, focusId);
    };
    stage.userData.pose({});
    return stage;
  }
  return proving;
})();
