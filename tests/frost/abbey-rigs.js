"use strict";
const desktop = require("./pc-fixture");
const { journey } = require("./abbey-run");
async function inspect({ stages, quick }) {
  await Art.ready();
  Art.configure(true);
  Art.detail = "fine";
  const { T } = Art, F = FrostFlail, A = FrostAbbey;
  const V = () => new T.Vector3();
  const { abs, min, max } = Math;
  const m = { frames: 0, gear: 0, top: 0, ground: Infinity, cloth: Infinity, head: 0, hand: 0,
    toe: 0, arm: 0, leg: 0, planted: 0, flights: 0, links: 0, poses: new Set(), lowPart: "" };
  const check = (b, s) => { if (!b) throw Error(s + " " + JSON.stringify(m)); };
  for (const k of quick ? [0] : [0, 1, 2]) {
    const g = new Frost.World(stages[k], () => {}, () => 0.42);
    check(g.enterAbbey(k + 1), "enter");
    const r = g.abbey, e = r.owner;
    const actor = Art.contours.actor(() => Art.penitent.create(k)), rig = actor.userData, kit = rig.penitent;
    const skin = rig.hitSurface, fabric = actor.getObjectByName("暗绯引潮袍");
    const pos = skin.geom.attributes.position;
    const b = Art.penitent.bones;
    check(rig.plates.size === 3, "iron clasps");
    check(fabric.userData.fly && kit.cable.isInstancedMesh, "recordable rig");
    m.gear = max(m.gear, skin.geom.index.count / 3);
    const mark = V();
    function sample(fall = 0) {
      const subject = fall ? { ...e, fall } : { ...e };
      const state = JSON.stringify([r, g.h]);
      rig.pose(subject, g.time + fall, fall ? null : g);
      check(JSON.stringify([r, g.h]) === state, "pose changed encounter");
      const ball = kit.head.getWorldPosition(mark);
      const a = r.action;
      if (!fall && a && a.t >= a.wind) {
        const leg = a.rebound || a.legs.find((s) => s.t <= a.t && s.end >= a.t);
        if (leg) {
          const target = F.pos(leg, a.t);
          m.head = max(m.head, ball.distanceTo(target));
          m.flights++;
        }
      }
      if (a) m.poses.add(a.kind);
      for (const leg of kit.legs) {
        m.toe = max(m.toe, leg.foot.position.distanceTo(leg.sole.target));
        m.leg = max(m.leg, abs(leg.upper.position.distanceTo(leg.lower.position) - b.thigh),
          abs(leg.foot.position.distanceTo(leg.lower.position) - b.shin));
        if (!fall && !r.skip && leg.sole.target.y < 0.171) m.planted++;
      }
      for (const a of kit.arms) {
        m.hand = max(m.hand, a.upper.position.distanceTo(a.socket));
        m.arm = max(m.arm, abs(a.upper.position.distanceTo(a.lower.position) - b.upper),
          abs(a.grip.position.distanceTo(a.lower.position) - b.lower));
      }
      m.links = max(m.links, kit.cable.count);
      if (m.frames % 5 === 0) {
        for (const geo of [skin.geom, fabric.geometry, kit.cable.geometry])
          for (const buf of Object.values(geo.attributes))
            check(buf.array.every(Number.isFinite), "nonfinite vertex");
        check(kit.cable.instanceMatrix.array.every(Number.isFinite), "nonfinite link");
      }
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < m.ground) {
          m.ground = y;
          m.lowPart = skin.parts.find((p) => p.offset <= i * 3 && p.offset + p.p.length > i * 3)?.joint.name;
        }
        m.top = max(m.top, y);
      }
      for (let i = 1; i < fabric.geometry.attributes.position.array.length; i += 3)
        m.cloth = min(m.cloth, fabric.geometry.attributes.position.array[i]);
      m.frames++;
    }
    // Include a long cast down an open lane. Starting every trial
    // behind the southern drum only ever pays out a short chain.
    if (k === 1 || quick) Object.assign(g.h, { x: 5.58, z: 7.11 });
    sample();
    for (let i = 0; i < (quick ? 135 : 365); i++) {
      const c = A.cue(g);
      if (i > 106 && c && !c.clear && c.eta < 0.12) FrostFencing.guard(g);
      if (i > (k === 1 || quick ? 82 : 48)) {
        g.h.x = e.x + (i < 159 ? 1.1 : 2.487);
        g.h.z = e.z + (i < 159 ? 1.184 : 2.981);
      }
      g.h.hp = g.attributes.hp;
      for (let t = 0; t < 2; t++) g.step(0.025);
      if (g.result) break;
      sample();
    }
    for (let i = 1; i <= 20; i++) sample(i / 20);
    Art.release(actor);
  }
  check(m.toe < 0.001 && m.hand < 0.001 && m.leg < 0.001 && m.arm < 0.001, "disconnected limb");
  check(m.ground > -0.0005 && m.cloth > 0.029, "mesh below stones");
  check(m.head < 1e-5 && m.flights > 5 && m.links > 31, "trajectory or links");
  if (!quick) check(m.poses.size === 3 && m.planted > 150, "attack and foot coverage");
  return { ...m, poses: [...m.poses] };
}
desktop("abbey-rigs", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const page = await open();
  const quick = process.argv.includes("--quick");
  console.log(await page.evaluate(inspect, { stages: journey(), quick }));
  if (!quick) console.log(await page.evaluate(require("./abbey-sounds")));
  check();
}, { rig: true, timeout: 240000 }).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
