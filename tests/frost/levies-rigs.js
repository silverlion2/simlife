"use strict";
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"), S = require("../../js/frost/sally");
const C = require("../../js/frost/civic"), B = require("../../js/frost/borough");
const M = require("../../js/frost/gatewatch");
const desktop = require("./pc-fixture");

// Six successive paid city receipts. Build the actual starter wall
// and use the gate roster to arm a pair of each profession.
function assemble() {
  const g = new F.World(require("./gatewatch-pc").train().at(-1)), s = g.s;
  const quote = B.quote(s, S.ground.gatePlan(s));
  assert(C.develop(g, quote));
  for (let i = 0; i < 6; i++) M.equip(g, i, i % 3);
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  assert(!S.need(s));
  return s;
}
module.exports = { assemble };

async function inspect(s) {
  await Art.ready();
  const T = THREE, L = Art.levies, Sally = FrostSally;
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  const g = new Frost.World(s), save = JSON.stringify(g.s);
  const results = [];
  for (const fast of [false, true]) {
    Art.configure(fast);
    Art.detail = fast ? "fast" : "fine";
    const r = Sally.create(g);
    const d = { life:new T.Group(), pose:{ h:fast ? 52 : 23 }, sally:{ r, focus:-1 } };
    const u = r.guards.find(o => !o.id);
    const render = (dt) => {
      L.step(d,r,dt);
      d.life.updateMatrixWorld(true);
    };
    const root = () => d.life.getObjectByName("南堤闸卫");
    const row = (id) => root().children.find(o => o.userData.guard === id);
    const actor = (id) => row(id).children[0];
    const count = () => {
      let draws = 0, tris = 0;
      root().traverseVisible((o) => {
        if (o.isMesh) { draws++; tris += o.geometry.index.count / 3; }
      });
      return {draws,tris};
    };
    const sole = (id, i) => actor(id).children[0].children[2 + 3*i];
    render(0);
    const start = count();
    check(save === JSON.stringify(g.s), "presentation mutated the campaign");
    check(r.guards.length === 6 && start.draws <= 22 && start.tris < 155000, "unbatched guard");
    let radius = Infinity;
    for (const guard of r.guards) {
      const body = actor(guard.id);
      const { head, crown, chin } = body.userData.head;
      const point = (y) => body.worldToLocal(head.localToWorld(new T.Vector3(0,y,0)));
      const ratio = point(crown).y / point(crown).distanceTo(point(chin));
      radius = Math.min(radius, ratio);
      check(ratio > 7.2 && ratio < 7.55, "compressed figure");
      check(row(guard.id).position.y === guard.y, "lost floor height");
      check(body.userData.hitSurface.geom.attributes.position.array.every(Number.isFinite), "damaged rig");
    }
    const base = actor(0).userData.hitSurface.geom.attributes.position;
    const old = base.version;
    for (let i = 0; i < 110; i++) render(0);
    check(old === base.version, "paused mesh was rebuilt");
    check(Sally.start(g,r) && Sally.assign(r,0,25), "could not dispatch arbalester");
    let worst = 0, releases = 0, frames = 0, arrived = false, cpu = 0, walking = 0;
    let span = 0, worstFoot = 0, maxCalls = 0;
    const latches = { steps:0, grasp:0, toe:0, hand:0, arm:0 };
    const climb = new Set(), actions = new Set(), steps = new Set();
    const local = new T.Vector3(), world = new T.Vector3(), q = new T.Quaternion();
    const thigh = new T.Vector3(), pelvis = new T.Vector3();
    let seam = 0;
    const joint = (body) => {
      const [legs, coat] = body.children;
      for (const i of [3,4,7,8]) latches.arm = Math.max(latches.arm, body.children[i].scale.y);
      const point = (i) => thigh.set(i ? .093 : -.093, .934, 0).applyMatrix4(legs.children[i * 3].matrix);
      pelvis.copy(point(0)).add(point(1)).multiplyScalar(.5);
      const gap = pelvis.distanceTo(thigh.set(0,.934,0).applyMatrix4(coat.matrix));
      seam = Math.max(seam, gap);
      check(gap < .026, "separated hauberk and thigh plates by " + gap);
    };
    for (let j = 0; j < 1500 && r.phase === "live"; j++) {
      const dt = Sally.tick(g,r,1/60);
      if (!arrived && u.at === 25 && !u.path.length) {
        arrived = true;
        check(Sally.assign(r,0,23), "return to tower refused");
      }
      const bolts = r.events.filter(e => e.kind === "launch" && e.source === "bolt" && e.time === r.time);
      // Check every 60 Hz simulation frame, including consecutive
      // vertical travel samples in the same 24 Hz crowd animation tick.
      const begin = performance.now();
      render(dt);
      cpu += performance.now() - begin;
      frames++;
      for (const e of bolts) {
        const target = actor(e.who).userData.muzzle;
        const out = target.getWorldPosition(world);
        const delta = out.distanceTo(local.set(e.x, e.y + Art.parcels.worldY, e.z));
        worst = Math.max(delta, worst);
        releases++;
      }
      maxCalls = Math.max(maxCalls, count().draws);
      if (u.climb) {
        const site = r.by.get(u.post);
        climb.add(u.climb * site.k);
        const deck = root().children.find(o => o.userData.site === u.post);
        check(deck, "climbing without a ladder");
        local.set(u.x, u.y + Art.parcels.worldY, u.z);
        deck.worldToLocal(local);
        check(Math.abs(local.x)<1e-5 && Math.abs(local.z - (site.k === 16 ? 1.324 : .89)) < 1e-5,
          "ladder and climber disagree");
        // Inspect actual bind points against the ladder. Above the
        // final rung the hands swap from crossbars to the upright.
        const front = site.k === 16 ? .969 : .535;
        if (u.y < site.post.y - .576 && u.y > .388) {
          let toe = Infinity, palm = Infinity;
          for (let k = 0; k < 2; k++) {
            const side = k ? 1 : -1;
            const touch = (mesh, point, offset) => {
              point.applyMatrix4(mesh.matrixWorld);
              deck.worldToLocal(point);
              const j = Math.round((point.y - .1 - offset) / .288);
              return Math.hypot(point.y - .1 - offset - j*.288, point.z - front);
            };
            toe = Math.min(toe, touch(sole(0,k), local.set(side*.137,0,.188-side*.071), .0315));
            const glove = actor(0).children[5 + k * 4];
            palm = Math.min(palm, touch(glove, local.set(0,0,0),0));
          }
          latches.toe = Math.max(latches.toe, toe);
          latches.steps++;
          if (u.y < site.post.y - 1.84) {
            latches.grasp++;
            latches.hand = Math.max(latches.hand, palm);
          }
        }
        check(!row(u.id).children[1].visible, "climbing shadow left on air");
      }
      if (u.speed > .01 && u.y < .3) {
        walking++;
        const boot = sole(0, 0);
        span = Math.max(span, boot.quaternion.angleTo(q));
        steps.add(Math.round(boot.quaternion.x*80));
        for (let k=0; k<2; k++) {
          const part = sole(0,k);
          const d = k ? 1 : -1;
          for (const delta of [-.109,.188]) {
            local.set(.137*d, 0, -.071*d + delta).applyMatrix4(part.matrixWorld);
            worstFoot = Math.min(worstFoot, local.y - footY());
          }
        }
      }
      function footY() { return Art.parcels.worldY + u.y; }
      for (const h of r.guards) {
        joint(actor(h.id));
        if (h.action) actions.add(h.action.kind);
        if (j%76 === 0) {
          const attrs = actor(h.id).userData.hitSurface.geom.attributes;
          check(attrs.position.array.every(Number.isFinite) && attrs.normal.array.every(Number.isFinite), "invalid pose");
        }
      }
    }
    check(arrived && u.at === 23 && climb.size === 6, "return route did not use all three ladders");
    check(latches.steps > 190 && latches.toe < .006, "both boots missed the rungs");
    check(latches.grasp > 87 && latches.hand < .00001, "both hands left the ladder");
    check(walking > 120 && span > .41 && steps.size > 8 && worstFoot > -.035, "sliding or submerged foot");
    check(releases >= 2 && worst < .00001, "crossbow and first flight sample disagree by " + worst);
    check(maxCalls <= 26, "post allocation grew without bounds");
    // Force an isolated collapse/release boundary, independently of
    // which defences survived the live wave.
    const oldBody = actor(0), oldDraw = oldBody.userData.hitSurface.draw;
    const top = r.by.get(u.at);
    u.hp = 0; u.down = .74;
    render(0);
    check(root().children.some(o=>o.userData.site === u.at) && oldBody.children[1].rotation.x > .8,
      "fallen guard left without a ledge");
    top.hp = 0;
    render(0);
    check(row(0).position.y < .101, "fallen guard above a vanished post");
    check(!root().children.some(o => o.userData.site === u.at), "floating deck");
    check(oldBody.rotation.x < -1.4, "fallen guard still standing");
    let freed = 0;
    oldDraw.geometry.addEventListener("dispose", () => freed++);
    L.drop(d);
    L.drop(d);
    check(freed && !d.life.children.length, "abandoned actor buffers");
    Sally.dispose(r);
    // A planned sortie at the actual western beach forces the opening
    // patrol to meet a shield, with the carpenter one cell behind it.
    const beach = Sally.create(g);
    d.sally.r = beach;
    const cell = FrostBorough.index;
    check(Sally.assign(beach,2,cell(0,6)) && Sally.assign(beach,1,cell(1,6)), "beach deployment");
    check(Sally.start(g,beach), "beach start");
    const blows = new Map();
    let bruises = 0, orders = 0;
    for (let i = 0; i < 360; i++) {
      const dt = Sally.tick(g,beach,1/60);
      if (i === 128) {
        // The officer can still issue an instant shield order in the
        // frozen tactical view. It must not advance the simulation.
        beach.paused = true;
        const version = actor(2).userData.hitSurface.geom.attributes.position.version;
        const now = beach.time;
        check(Sally.special(beach, 2), "shield order unavailable");
        const hits = beach.foes.filter(e => e.hp && e.stun);
        check(hits.length === 1, "shield order had no live recipient");
        L.step(d,beach,0);
        const officer = actor(2);
        const board = officer.children[officer.children.length - 2];
        check(officer.userData.hitSurface.geom.attributes.position.version > version && board.position.z > .51, "shield did not answer the order");
        const shown = officer.userData.hitSurface.geom.attributes.position.version;
        L.step(d,beach,0);
        check(officer.userData.hitSurface.geom.attributes.position.version === shown && beach.time === now, "paused order replayed");
        beach.paused = false;
        orders++;
      }
      L.step(d,beach,dt);
      d.life.updateMatrixWorld(true);
      for (const b of beach.guards) {
        const body = actor(b.id);
        joint(body);
        if (b.hit > 0 && body.userData.lightPulse > 0) bruises++;
        if (!b.action || b.action.kind === "shoot") continue;
        const { kind,t,wind } = b.action;
        actions.add(kind);
        const index = kind === "strike" ? 1 : 2;
        const tool = body.children[body.children.length - 1 - index];
        if (!blows.has(kind)) blows.set(kind, { before:null, travel:0, swing:0 });
        const stroke = blows.get(kind);
        if (Math.abs(t / wind - .5) < .085) stroke.before = { p:tool.position.clone(), q:tool.quaternion.clone() };
        if (stroke.before && Math.abs(t / wind - 1) < .088) {
          stroke.swing = Math.max(stroke.swing, tool.quaternion.angleTo(stroke.before.q));
          stroke.travel = Math.max(stroke.travel, tool.position.distanceTo(stroke.before.p));
        }
        check(body.userData.hitSurface.geom.attributes.position.array.every(Number.isFinite), "invalid work pose");
      }
    }
    check(actions.size === 3 && bruises > 1 && orders === 1, "repair, shield reaction or bolt action not sampled");
    check(blows.get("strike").travel > .327 && blows.get("repair").swing > 1.31, "unreadable melee action");
    check(latches.arm <= 1.002, "over-extended wrist");
    L.drop(d);
    Sally.dispose(beach);
    results.push({ fast, start, maxCalls, frames, walking, worstFoot, span, bruises, orders, seam, latches,
      shield:blows.get("strike").travel, hammer:blows.get("repair").swing,
      climb:[...climb], releases, worst, actions:[...actions], radius, averageMs:cpu / frames });
  }
  return results;
}
if (require.main === module) desktop("levies-rigs", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ status:200, contentType:"text/javascript", body:"" }));
  const page = await open();
  console.log("Quay watch", await page.evaluate(inspect, assemble()));
  check();
}, { rig:true }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
