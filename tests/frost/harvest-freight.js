"use strict";
// Documentary views on a paid lane. Progress the ordinary traffic clock
// until a porter crosses the open square, then look from a legal footway.
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const F = require("../../js/frost/model"),
  B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"),
  O = require("../../js/frost/ordinance");
const mill = B.index(6, 7),
  oven = B.index(9, 7);
function district() {
  const g = new F.World(F.initial(0)),
    { s } = g;
  const sites = [
    ...B.avenue(8, 0, 8, 8),
    ...B.avenue(7, 3, 7, 5),
    ...B.avenue(9, 3, 9, 5),
    B.place(mill, 4),
    B.place(oven, 5),
    B.place(B.index(7, 1), 1),
    B.place(B.index(9, 1), 1),
    B.place(B.index(7, 2), 2),
    B.place(B.index(9, 2), 3),
    B.place(B.index(6, 4), 1, 1),
    B.place(B.index(10, 4), 1, 3),
  ];
  const q = B.quote(s, sites);
  assert(q.afford && C.develop(g, q));
  assert(C.edictApply(g, C.edictQuote(g, O.policy(s)).ticket));
  assert(B.regulate(g, 1));
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}
async function inspect({ open, context, dir, check }) {
  await context.route("**/js/frost/play.js", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const p = await open();
  await p.evaluate(
    async ({ s, mill, oven }) => {
      localStorage.setItem("frost.quality", "fine");
      await Art.ready();
      const B = FrostBorough,
        C = FrostCivic,
        P = FrostPromenade;
      const g = new Frost.World(
        s,
        () => {},
        () => 0.379,
      );
      const v = new FrostView(g, document.getElementById("world"), document.getElementById("effects"));
      v.build = true;
      v.cameraStep(1);
      P.start(v);
      P.quay(v, oven);
      const w = v.stroll,
        q = w.quay;
      let t = v.t;
      window.freightShot = async (name, fine) => {
        const empty = name === "idle";
        const at = name === "grain" ? mill : oven;
        if (empty) {
          const plan = B.quote(g.s, [{ op: "priority", at: mill, priority: 0 }]);
          if (!C.develop(g, plan)) throw Error("mill closure rejected");
          for (let day = 0; day < 3; day++) C.advance(g.s, Frost.route(g.s), C.pace, true);
          P.draw(v, 0.001);
          if (q.life.children.some((c) => c.userData.line?.from === mill))
            throw Error("closed mill shipped grain");
        }
        const before = JSON.stringify(g.s.civic);
        const wagon = q.life.children.find((c) => c.userData.line?.from === at);
        if (!wagon) throw Error("missing trip " + name);
        const u = wagon.userData;
        const run = (dt) => {
          w.age += dt;
          t += dt;
          q.life.userData.advance(dt, t, w.camera, q.docks, w);
        };
        let found = false;
        for (let frame = 0; frame < 840; frame++) {
          run(0.128);
          if (u.transit.queued || u.haul.transfer || u.haul.returning || Math.cos(wagon.rotation.y) > -0.956)
            continue;
          if (wagon.position.z > 60.021 || wagon.position.z < 56.773) continue;
          if (
            q.life.children.some(
              (other) =>
                other !== wagon &&
                other.userData.line &&
                !other.userData.transit.queued &&
                other.position.distanceTo(wagon.position) < 1.421,
            )
          )
            continue;
          found = true;
          break;
        }
        if (!found) throw Error("no clear approach " + name);
        const side = name === "grain" ? -1 : 1;
        const assign = (fresh = false) => {
          const x = wagon.position.x + 0.485 * Math.sin(wagon.rotation.y);
          const z = wagon.position.z + 0.485 * Math.cos(wagon.rotation.y);
          const a = x + side * 1.477,
            b = z - 1.27;
          if (!FrostFootways.clear(w.grid, a, b)) throw Error("obstructed street camera");
          Object.assign(w, {
            x: a,
            z: b,
            yaw: Math.atan2(a - x, b - z),
            pitch: Math.atan2(0.674 - 1.355, Math.hypot(a - x, b - z)),
            fov: 43,
            drag: null,
            frontage: null,
            pace: 0,
            hidden: true,
            fresh,
          });
        };
        for (let i = 0; i < 11; i++) {
          assign();
          run(1 / 30);
        }
        assign();
        v.t = t;
        P.draw(v, 0.001);
        const rig = u.approach?.root;
        if (!wagon.visible || !rig?.visible) throw Error("street rig missing " + name);
        const batch = u.approach.carriage.deck.getObjectByName("南堤货物");
        if (!!batch?.visible === empty) throw Error("incorrect captured cargo " + name);
        if (before !== JSON.stringify(g.s.civic)) throw Error("observation changed ledger");
        const { amount, kind } = Art.harvest.output(q.work.by.get(at));
        const count = u.delivery.portion?.total ?? 0;
        const mask = u.delivery.cargo;
        // A close camera must keep every paid sack in frame and have a
        // clear line to the porter. Test the walking camera, not the map.
        const frame = Art.harvest.rack(kind, count).map((item) => {
          const point = new Art.T.Vector3(item.x, item.y + (kind ? 0 : 0.162), item.z);
          batch.localToWorld(point);
          point.project(w.camera);
          return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z) * 0.96);
        });
        const seen = FrostFootways.visible(w.grid, w, wagon.position);
        if (v.gl.getContext().getError()) throw Error("WebGL draw failed");
        const x = (photo) =>
          new Promise((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.readAsDataURL(photo);
          });
        const image = fine ? await x(await v.photograph()) : v.gl.domElement.toDataURL();
        return {
          image,
          at,
          kind,
          amount,
          count,
          mask,
          frame,
          seen,
          focus: w.interest?.dispatch?.from === at,
          load: u.haul.load,
          marker: q.work.by.get(at).need[0],
          batch: !!batch,
          z: wagon.position.z,
        };
      };
    },
    { s: district(), mill, oven },
  );
  for (const name of ["grain", "bread", "idle"]) {
    const { image, ...state } = await p.evaluate(
      ([n, f]) => window.freightShot(n, f),
      [name, process.argv.includes("--fine")],
    );
    check();
    const bytes = Buffer.from(image.split(",")[1], "base64");
    assert(bytes.length > 96000);
    fs.writeFileSync(path.join(dir, name + ".png"), bytes);
    console.log(name, JSON.stringify(state));
    assert.equal(state.at, name === "grain" ? mill : oven);
    assert.equal(state.kind, name === "grain" ? 0 : 1);
    assert.equal(state.amount, name === "idle" ? 0 : 3);
    assert.equal(state.amount, state.count);
    assert.equal(state.mask, state.amount ? 1 << state.kind : 0);
    assert.equal(state.batch, !!state.amount);
    if (!state.amount) assert.equal(state.marker, "缺小麦");
    assert.equal(state.load, state.amount ? 1 : 0);
    assert.equal(state.frame.length, state.amount);
    assert(state.frame.every((size) => size < 0.98));
    assert(state.seen);
    assert(state.focus);
  }
}
if (require.main === module)
  require("./pc-fixture")("harvest-freight", inspect, {
    source: true,
    width: 1536,
    height: 960,
    timeout: 96000,
  }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { district };
