"use strict";
// Follow the first actual shield surface at the short end of a halberd,
// including a lowered shield that faces sideways and an adjacent guard.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE;
  const report = {
    attacks: 0,
    frames: 0,
    holds: 0,
    rims: 0,
    blocks: 0,
    clearance: 0,
    error: 0,
    slide: 0,
    leap: 0,
  };
  const guide = Art.armaments.pole;
  const points = [
    [0, guide.guide[0][0]],
    [0, guide.guide.at(-1)[0]],
    ...guide.edges.map(([x, y]) => [-x, y]),
  ];
  const start = new T.Vector3(),
    direction = new T.Vector3(),
    palm = new T.Vector3(),
    rear = new T.Vector3(),
    last = new T.Vector3(),
    origin = new T.Vector3(),
    lastOrigin = new T.Vector3(),
    q = new T.Quaternion(),
    prior = new T.Quaternion();
  const pick = new T.Matrix4();
  const check = (condition, text, ...detail) => {
    if (!condition) throw Error(text + " " + detail.join("/"));
  };
  for (const rate of [40, 60, 120]) {
    const fast = rate === 40;
    Art.configure(fast);
    Art.detail = fast ? "fast" : "fine";
    let view, impact;
    const g = new Frost.World(
      Frost.initial(0),
      (event, p) => {
        if (event === "backswing") FrostFX.surface.windup(view, p);
        if ((event !== "contact" && event !== "shieldHit") || p.point?.arm !== FrostTechniques.pole) return;
        if (p.block) FrostFX.surface.shield(view, p);
        else FrostFX.surface.resolve(view, p);
        const spot = foe.userData.hitSurface.spot;
        check(!impact && spot, "missing or duplicate pole contact");
        impact = { age: g.art.cut.age, spot, block: !!p.block };
      },
      () => 0.594,
    );
    g.s.wins.fill(1);
    FrostArsenal.refit(g, 0, 5, 3);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    const foe = Art.contours.actor(() => Art.warrior(0, 1, [], false, null, { elite: 0 }));
    const other = Art.contours.actor(() => Art.warrior(0, 1, [], false, null, { elite: 0 }));
    const { hilt, buckler } = hero.userData;
    const held = () => {
      palm.set(0, -Art.physique.body.forearm, 0).applyMatrix4(hilt.parent.matrixWorld);
      rear.set(0, -Art.physique.body.forearm, 0).applyMatrix4(buckler.parent.matrixWorld);
      hilt.getWorldPosition(origin);
      hilt.getWorldQuaternion(q);
    };
    const trial = (range, yaw, combo, guard) => {
      const label = [rate, range, yaw, combo, guard];
      check(FrostFencing.practice(g, 1, guard ? 7 : 0, !!g.practice), "practice", label);
      g.intro = 0;
      const target = g.enemies[0];
      Object.assign(target, { x: 0, z: range, angle: Math.PI + yaw, elite: 0, ward: 0 });
      Object.assign(g.h, { x: 0, z: 0, angle: 0, combo: combo ? combo - 1 : 2 });
      g.combo = combo ? 0.93 : 0;
      g.sight = target;
      if (guard) target.buckler.hp = 600;
      const neighbor = { ...target, x: -0.28, z: range + 0.31 };
      hero.userData.pose(g.h, 0, g);
      foe.userData.pose(target, 0, g);
      other.userData.pose(neighbor, 0, g);
      for (const a of [hero, foe, other]) a.updateMatrixWorld(true);
      foe.userData.hitSurface.spot = null;
      other.userData.hitSurface.spot = null;
      view = {
        game: g,
        hero,
        impactId: 0,
        quality: Art.detail,
        units: new Map([
          [neighbor, other],
          [target, foe],
        ]),
        fx: [],
        timed(o, life, tick) {
          this.fx.push({ o, life, tick });
        },
      };
      impact = null;
      g.use(0, target);
      const cut = g.art.cut;
      check(cut?.id === 5, "swing", label);
      held();
      last.copy(palm);
      lastOrigin.copy(origin);
      prior.copy(q);
      let found = false;
      for (let n = 0; n < rate; n++) {
        g.step(1 / rate);
        if (!g.art.cut) break;
        function pose() {
          hero.userData.pose(FrostFencing.pose(g), cut.age, g);
          hero.updateMatrixWorld(true);
          held();
        }
        foe.userData.pose(target, cut.age, g);
        foe.updateMatrixWorld(true);
        pose();
        report.frames++;
        if (rate === 120) {
          const delta = q.angleTo(prior),
            leap = palm.distanceTo(last),
            step = origin.distanceTo(lastOrigin);
          check(delta < 0.87 && leap < 0.4 && step < 0.45, "broken grip", label, n, delta, leap, step);
          report.leap = Math.max(report.leap, leap);
        }
        prior.copy(q);
        last.copy(palm);
        lastOrigin.copy(origin);
        hilt.worldToLocal(palm);
        hilt.worldToLocal(rear);
        const slide = Math.max(Math.hypot(palm.x, palm.z), Math.hypot(rear.x, rear.z));
        check(slide < 0.001 && palm.y - rear.y > 0.288 && palm.y - rear.y < 0.98, "sliding wrap", label, n);
        report.slide = Math.max(report.slide, slide);
        const clear = () => {
          pick.copy(foe.matrixWorld).invert();
          hilt.localToWorld(start.set(0, -1.047, 0));
          direction.set(0, 1, 0).applyQuaternion(q);
          return Art.glance.clearLine({ actor: foe, pick }, start, direction, 4.248);
        };
        check(clear(), "shaft through target", label, n, cut.age);
        report.clearance++;
        if (impact?.age !== cut.age) continue;
        const { spot, block } = impact;
        const belongs = foe.userData.guardPieces?.includes(spot.part);
        if (yaw === -0.648 || guard) {
          check(belongs, "missed shield", label, spot.part.region);
          if (guard) {
            check(block, "ignored guard", label);
            report.blocks++;
          } else {
            check(!block, "created a block", label);
            report.rims++;
          }
        }
        const point = hilt.worldToLocal(spot.world.clone());
        const error = Math.min(...points.map(([x, y]) => Math.hypot(point.x - x, point.y - y, point.z)));
        check(error < 0.004, "separated spark", label, error);
        report.error = Math.max(report.error, error);
        const home = hilt.matrixWorld.clone();
        pose();
        const drift = Math.max(...home.elements.map((v, i) => Math.abs(v - hilt.matrixWorld.elements[i])));
        check(drift < 0.0001 && clear(), "unstable hold", label, drift);
        check(!other.userData.hitSurface.spot, "neighbor received spark", label);
        report.holds++;
        found = true;
      }
      check(found, "no contact", label);
      report.attacks++;
      FrostFX.wear.clear(foe);
      for (const f of view.fx) Art.release(f.o);
    };
    for (const combo of [0, 1, 2]) trial(2.17, -0.648, combo, false);
    for (const range of [1.193, 2.493, 2.812]) trial(range, 0, 0, false);
    trial(1.51, Math.PI, 0, false);
    g.ai = () => {};
    for (const yaw of [-0.16, 0, 0.16]) trial(1.797, yaw, 0, true);
    for (const a of [hero, foe, other]) Art.release(a);
  }
  return report;
}
desktop(
  "ferrule",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const page = await open();
    console.log("Halberd and shield clearance", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
