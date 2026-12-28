"use strict";
// No renderer required. Read the triangles that the actual knight and
// close-up spindle draw, including the physical cuff and its moving pins.
const inspect = require("./hallmark-rigs");

async function measure() {
  await Art.ready();
  const A = FrostArsenal, D = FrostFencing, T = THREE, S = FrostMainspring;
  const check = (ok, note) => { if (!ok) throw Error(note); };
  const groups = (actor) => {
    const rigs = [];
    actor.traverse((o) => { if (o.userData.springRig) rigs.push(o); });
    return rigs;
  };
  function fixture(parent, spring, pair = false, inField = false) {
    const parts = parent.userData.hitSurface.parts;
    const surface = parent.userData.hitSurface.geom.attributes.position;
    const rigs = groups(parent);
    check(rigs.length === (spring ? (pair ? 2 : 1) : 0), "wrong spring count");
    let triangles = 0;
    const rows = [];
    for (const rig of rigs) {
      check(rig.userData.springRig === spring, "wrong tuning");
      const pieces = new Set();
      rig.traverse((o) => pieces.add(o));
      const owned = parts.filter((part) => pieces.has(part.joint));
      for (const part of owned) {
        triangles += part.indexCount / 3;
        if (inField) check(part.garment === 6, "a moving spring lost its glove contact label");
      }
      check(owned.length > 3, "mechanism missing separate bearings");
      const p = new T.Vector3(), local = new T.Matrix4();
      rows.push(() => {
        local.copy(rig.matrixWorld).invert().multiply(parent.matrixWorld);
        const points = [];
        for (const part of owned) {
          for (let index = 0; index < part.p.length; index += 3) {
            p.fromBufferAttribute(surface, (part.offset + index) / 3).applyMatrix4(local);
            check(Math.abs(p.x) < 0.099 && Math.abs(p.y) < 0.148 && Math.abs(p.z) < 0.051, "loose spring");
            points.push(p.x, p.y, p.z);
          }
        }
        return points;
      });
    }
    return { triangles, read: () => rows.map((fn) => fn()) };
  }
  const difference = (a, b) => {
    check(a.length === b.length && a.length > 24, "spring topology changed");
    return a.reduce((peak, v, i) => Math.max(peak, Math.abs(v - b[i])), 0);
  };
  const unit = { x: 0, z: 0, angle: 0, swing: 0, walk: 0, stun: 0, flash: 0, dash: 0 };
  const pressure = (id, value) => ({ ...unit, action: { id, held: true, weight: value, guard: 0, recoil: 0, strike: 0 } });
  const g = new Frost.World(Frost.initial(1));
  const before = JSON.stringify(g.s);
  const variants = [], travel = [], critical = [];
  for (let skin = 0; skin < 3; skin++) {
    const kit = g.s.equip.slice();
    const base = A.styled(kit[6], skin, skin + 1, skin * 2);
    for (let id = 0; id < S.patterns.length; id++) {
      kit[6] = { ...base, imprint: { ...A.profile(base), spring: id, forged: true } };
      const stand = Art.warrior(-1, -1, kit, true, null, { part: 6 });
      const { read, triangles } = fixture(stand, id);
      if (id) {
        const sample = (u) => {
          stand.userData.pose(u);
          return read()[0];
        };
        const resting = sample(unit);
        const latch = stand.getObjectByName("Spring latch");
        check(latch, "missing signal jewel");
        const restZ = latch.position.z;
        for (const amount of [0, 0.35, 0.36, 0.499, 0.5, 0.795, 0.8, 0.899, 0.9, 1]) {
          sample(pressure(0, amount));
          check((latch.position.z > restZ) === S.engages(id, S.percent(amount)), "jewel and meter disagree");
        }
        const drawn = sample(pressure(0, 1));
        const change = difference(resting, drawn);
        check(change > 0.024 && change < 0.099, "unreadable movement");
        check(difference(resting, sample(unit)) < 0.00001, "stuck latch");
        check(latch.position.z === restZ, "jewel stuck in the engaged position");
        check(difference(drawn, sample(pressure(0, 1))) < 0.00001, "preview depends on frame history");
        check(triangles > 380 && triangles < 3000, "unexpected mesh budget " + triangles);
        if (!skin) {
          variants.push(triangles);
          travel.push(Math.round(1000 * change));
        }
      }
      Art.release(stand);
    }
  }
  check(new Set(variants).size === 3, "duplicate silhouettes");
  let previewFrames = 0;
  for (let w = 0; w < D.forms.length; w++) {
    const id = (w % 3) + 1;
    const kit = g.s.equip.slice();
    kit[0] = A.styled(kit[0], w, w);
    const gauntlet = A.styled(kit[6], (w + 1) % 3, 7 - w, w % 5);
    kit[6] = { ...gauntlet, imprint: { ...A.profile(gauntlet), forged: true, spring: id } };
    const study = Art.warrior(-1, -1, kit, true);
    const checkStudy = fixture(study, id, true);
    for (const dial of [0, 1, 2]) {
      const { sample, duration } = FrostMainspringUI.preview(w, dial, false);
      for (let step = 0; step <= 16; step++) {
        const u = step / 16;
        study.userData.pose(sample(u), u * duration);
        checkStudy.read();
        previewFrames++;
      }
    }
    Art.release(study);
    const live = new Frost.World(Frost.initial(9));
    live.s.equip = kit;
    check(D.practice(live, 0, 0), "missing practice");
    const actor = Art.warrior(-1, -1, kit);
    const mech = fixture(actor, id, true, true);
    check(mech.triangles === 2 * variants[id - 1], "field and spindle use different fittings");
    const pose = (time) => {
      actor.userData.pose(D.pose(live), time, live);
      return mech.read();
    };
    const rest = pose(0);
    check(D.wind(live), "cannot charge");
    const draw = [0.2, 0.65, 1][id - 1];
    live.art.elapsed = draw * D.forms[w].wind;
    const armed = pose(live.art.elapsed);
    for (let i = 0; i < 2; i++) {
      check(difference(armed[i], rest[i]) > 0.005, "motion missing on the knight");
    }
    check(D.release(live) && live.art.spring.engaged, "lost contact window");
    const released = pose(live.art.elapsed);
    for (let i = 0; i < 2; i++)
      check(difference(armed[i], released[i]) < 0.00002, "the carriage jumped at release");
    for (let step = 1; step <= 36; step++) {
      live.step(0.01);
      if (step % 6 === 0) pose(1 + step / 100);
    }
    const relaxed = pose(1.37);
    for (let i = 0; i < 2; i++) check(difference(rest[i], relaxed[i]) < 0.00002, "unsettled spring");
    critical.push(D.forms[w].name);
    Art.release(actor);
  }
  check(JSON.stringify(g.s) === before, "preview mutated the game");
  return { trianglesPerCuff: variants, travelMillimetres: travel, chargedWeapons: critical, previewFrames };
}
inspect(measure, "Verified moving gauntlet fittings").catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
