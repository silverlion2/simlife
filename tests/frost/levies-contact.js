"use strict";
// Measure the moving strike tools against the posed high and low meshes,
// not against the targeting circle. No WebGL context or GPU readback.
const desktop = require("./pc-fixture");
const { assemble } = require("./levies-rigs");

async function inspect(s) {
  await Art.ready();
  const T = THREE, S = FrostSally, B = FrostBorough, g = new Frost.World(s);
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  const mat = new T.Matrix4(), lens = new T.Matrix4(), point = new T.Vector3();
  const body = (d,u) => d.life.getObjectByName("南堤闸卫").children.find(o=>o.userData.guard===u.id).children[0];
  const tool = (actor,u) => actor.children.at(u.role === 2 ? -2 : -3);
  function measure(d, u, e) {
    const actor = body(d,u), surface = actor.userData.hitSurface;
    const board = tool(actor,u), row = d.invaders.bodies.get(e.id);
    lens.makeRotationY(-u.yaw).multiply(mat.makeTranslation(-u.x,-u.y-Art.parcels.worldY,-u.z));
    mat.multiplyMatrices(lens, surface.draw.matrixWorld);
    const points = [], gear = surface.geom.attributes.position.array;
    for (const piece of surface.parts) {
      if (piece.joint !== board) continue;
      const raw = piece.p;
      for (let i = 0; i < raw.length; i += 3) {
        // Only the outer shield and the hammer face can make contact.
        if (u.role === 2 ? raw[i+2] < .084 : raw[i+1] < .236) continue;
        point.fromArray(gear,piece.offset+i).applyMatrix4(mat);
        points.push(point.clone());
      }
    }
    check(points.length, "missing tool geometry");
    mat.multiplyMatrices(lens, row.mesh.matrixWorld);
    const skin = row.mesh.geometry.attributes.position.array;
    const tip = Math.max(...points.map(a=>a.z));
    let gap = Infinity, overlap = 0;
    for (let i = 0; i < skin.length; i += 3) {
      point.fromArray(skin,i).applyMatrix4(mat);
      if (point.z > tip + gap) continue;
      for (const q of points) {
        const dx = q.x-point.x, dy = q.y-point.y, dz = q.z-point.z;
        const across = dx*dx + dy*dy;
        if (across + dz*dz < gap*gap) gap = Math.sqrt(across + dz*dz);
        if (across < .05**2) overlap = Math.max(overlap,dz);
      }
    }
    return { gap, overlap };
  }
  const pass = [];
  // Isolate the first landing to exercise the three different shell
  // rigs. The real fixed-step simulation chooses attack, wind and damage.
  const landings = [[2,0,0],[1,0,0],[1,0,1],[1,1,0],[2,2,0],[1,2,0],[2,2,1],[1,2,1]];
  for (const fast of [false,true]) {
    Art.configure(fast);
    Art.detail = fast ? "fast" : "fine";
    for (const [id,kind,cell] of landings) {
      const r = S.create(g), u = r.guards.find(t=>t.id === id);
      S.assign(r,id,B.index(cell,6));
      r.waiting[0].kind = kind;
      r.waiting.splice(1);
      const d = { life:new T.Group(), pose:{h:fast?48:7}, sally:{r,focus:fast?-1:id}, view:{software:fast} };
      S.start(g,r);
      const label = [fast,id,kind,cell].join("/");
      let seen = false, lastZ = 0, maxZ = 0, lastHand, maxHand = 0;
      for (let i = 0; i < 165 && r.phase === "live"; i++) {
        const dt = S.tick(g,r,1/60), a = u.action;
        if (a?.kind !== "strike") continue;
        Art.invaders.step(d,r,dt);
        Art.levies.step(d,r,dt);
        d.life.updateMatrixWorld(true);
        const actor = body(d,u), hand = tool(actor,u).getWorldPosition(new T.Vector3());
        maxZ = Math.max(maxZ,Math.abs(lastZ - actor.position.z));
        if (lastHand) maxHand = Math.max(maxHand,hand.distanceTo(lastHand));
        lastHand = hand;
        lastZ = actor.position.z;
        if (a.t < a.wind) continue;
        check(a.fired && a.t < a.wind + 1/60 && a.target.kind === kind, "wrong strike " + label);
        const { gap, overlap } = measure(d,u,a.target);
        check(gap < .021 && overlap < .16, "detached or buried tool " + [label,gap,overlap]);
        check(maxZ < .343 && maxHand < .403, "jumping strike " + [label,maxZ,maxHand]);
        Art.levies.step(d,r,0);
        check(lastZ === actor.position.z && hand.distanceTo(tool(actor,u).getWorldPosition(point)) < 1e-7, "pause drift " + label);
        pass.push({label,gap,overlap,maxZ,maxHand});
        seen = true;
        break;
      }
      check(seen, "missed landing " + label);
      Art.levies.drop(d);
      Art.invaders.drop(d);
      S.dispose(r);
    }
  }
  const worst = (key) => Math.max(...pass.map(v=>v[key]));
  return { checks:pass.length, maxGap:worst("gap"), overlap:worst("overlap"), step:worst("maxZ"), hands:worst("maxHand") };
}

desktop("levies-contact", async ({ open, context, check }) => {
  await context.route("**/play.js", r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p = await open();
  console.log("Officer contacts", await p.evaluate(inspect,assemble()));
  check();
}, {rig:true}).catch(e=>{
  console.error(e);
  process.exitCode = 1;
});
