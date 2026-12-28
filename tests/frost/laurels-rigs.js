"use strict";
// Inspect actual buffers on a worker with graphics disabled. Timings
// below are animation CPU costs, never a substitute for a graphics test.
const desktop = require("./pc-fixture");
const { earn } = require("./laurels-pc");
async function inspect(s) {
  await Art.ready();
  const T = THREE, W = FrostWinter, A = Art.laurels, B = FrostBorough;
  const check = (ok, msg) => { if (!ok) throw Error(msg); };
  const flags = (o, hidden = false) => {
    const list = [];
    o[hidden ? "traverse" : "traverseVisible"]((p) => {
      if (p.userData.laurel) list.push(p);
    });
    return list;
  };
  const rows = [];
  check(!A.selected({ civic: {} }), "old harbor grew a banner");
  check(!A.selected({ civic: { winter: { flag: 2, full: [0], wins: [1] } } }), "unearned flame");
  for (const fast of [false, true]) {
    const g = new Frost.World(structuredClone(s));
    const scene = new T.Scene(), gate = Art.gate();
    const rotor = gate.userData.rotor;
    const v = {
      game: g, scene, gate, t: 0, feedback: 2, planSignature: "test",
      software: fast, quality: fast ? "fast" : "fine",
    };
    scene.add(gate, rotor);
    A.step(v);
    const key = Art.picket.scenery(v);
    check(flags(rotor).length === 0 && key === v.planSignature, "auto-hoisted without player choice");
    for (const n of [1, 2]) {
      check(W.hoist(g, n), "did not earn standard");
      A.step(v);
      const cloth = flags(rotor);
      check(Art.picket.scenery(v) !== key, "stale panoramic colours");
      check(cloth.length === 2 && cloth.every((m) => m.userData.laurel === n), "lost portal pair");
      const block = cloth[0].parent.parent;
      const map = cloth[0].material.map;
      let freed = 0;
      map.addEventListener("dispose", () => ++freed);
      check(cloth[1].material.map === map && !!map.image, "swatches not shared");
      check(!!cloth[0].material.bumpMap !== fast, "surface detail tier");
      const first = cloth.map((m) => m.geometry.attributes.position.array.slice());
      let travel = 0;
      const save = JSON.stringify(g.s);
      for (let step = 1; step <= 97; step++) {
        v.t += 1 / 19;
        A.step(v);
        for (const [j, pennant] of cloth.entries()) {
          const { position, normal, uv } = pennant.geometry.attributes;
          const side = Math.sign(pennant.parent.position.x);
          for (let i = 0; i < position.count; i++) {
            const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
            if (!(normal.getZ(i) > 0.29))
              throw Error("folded surface " + [n, fast, step, uv.getX(i), uv.getY(i), normal.getZ(i)]);
            check((x + pennant.parent.position.x) * side > 1.73 && z > -0.015, "cloth through the gate");
            check(y + pennant.parent.position.y > 0.864, "hem touched stairs");
            if (uv.getY(i) === 1) check(first[j][i * 3 + 2] === z, "detached from hanger");
            if (uv.getY(i) === 0) travel = Math.max(travel, Math.abs(first[j][i * 3 + 2] - z));
          }
        }
      }
      check(JSON.stringify(g.s) === save && travel > 0.13, "wind advanced model or frozen");
      v.feedback = 0;
      A.step(v);
      const attr = cloth[0].geometry.attributes.position, last = attr.version;
      v.t += 12;
      A.step(v);
      check(attr.version === last, "reduced motion moved");
      v.feedback = 2;
      check(W.hoist(g, 0), "did not stow");
      A.step(v);
      check(!block.parent && freed === 1 && !flags(rotor).length, "leaked retired geometry");
    }
    check(W.hoist(g, 2), "failed to rehoist");
    const q = v.south = { life: new T.Group(), net: B.network(g.s.civic.south.tiles), veil: new Set() };
    A.step(v);
    check(flags(q.life).length === 3, "unlit supplied gates");
    for (const n of [1, 0, 2]) {
      check(W.hoist(g, n), "could not change an active colour");
      A.step(v);
      const all = [...flags(rotor), ...flags(q.life)];
      check(all.length === (n ? 5 : 0) && all.every((m) => m.userData.laurel === n), "stale flag");
      // Keep even the longer tips above the diamond on the existing
      // arch for the full oscillation, including the strongest gust.
      const posts = flags(q.life);
      for (let j = 0; j < 76 && n; j++) {
        v.t += 1 / 17;
        A.step(v);
        for (const post of posts) {
          const attr = post.geometry.attributes.position;
          for (let i = 0; i < attr.count; i++)
            check(attr.getY(i) + post.parent.position.y > 4.219, "silk crossed the existing crest");
        }
      }
    }
    const by = new Map(q.net.fort.parts.map((p) => [p.at, { hp: 100, post: { dz: 1 } }]));
    q.sally = { r: { by, time: 4 } };
    A.step(v);
    const silk = flags(q.life);
    check(silk.length === 3 && silk.every((o) => o.parent.rotation.y === Math.PI),
      "banner and firing platform on the same merlon");
    const attribute = silk[0].geometry.attributes.position;
    const before = attribute.version;
    v.t += 1;
    A.step(v);
    check(before === attribute.version, "wind during tactical pause");
    by.get(B.index(4, 2)).hp = 0;
    q.sally.r.time++;
    A.step(v);
    check(flags(q.life).length === 2, "banner floating over a fallen wall");
    q.sally = null;
    q.veil.add(B.index(4, 2));
    A.step(v);
    check(flags(q.life).length === 2, "cutaway leaked a pennant");
    q.net = B.network([g.s.civic.south.tiles.find((t) => t.at === B.gate)]);
    q.veil.clear();
    A.step(v);
    check(flags(q.life).length === 2, "no bridge display after dismantling all gates");
    Art.release(q.life);
    v.south = null;
    Art.release(scene);
    v.scene = new T.Scene();
    check(g.enterWinter(1, 0), "no gate watch");
    A.step(v);
    const items = flags(v.scene);
    check(items.length === 3, "not all siege gates received a standard");
    const counts = { calls: 0, triangles: 0 };
    v.scene.traverse((o) => {
      if (!o.isMesh) return;
      counts.calls++;
      counts.triangles += o.geometry.index.count / 3;
    });
    check(counts.calls <= 6 && counts.triangles < (fast ? 4500 : 7000), "render budget " + JSON.stringify(counts));
    const p = items[0].parent.position;
    const danger = { x: p.x, z: p.z - 1.7 };
    g.danger.push(danger);
    A.step(v);
    check(!items[0].parent.visible, "warning behind banner");
    g.danger.pop();
    g.enemies.push({ ...danger, hp: 1 });
    A.step(v);
    check(!items[0].parent.visible, "enemy behind banner");
    g.enemies.pop();
    const h = { x: g.h.x, z: g.h.z };
    Object.assign(g.h, danger);
    v.chase = true;
    v.camera = { position: new T.Vector3(p.x, 5, p.z + 5) };
    A.step(v);
    check(!items[0].parent.visible, "player behind banner");
    Object.assign(g.h, h);
    v.chase = false;
    A.step(v);
    check(items[0].parent.visible, "gate not clear after warning");
    const start = performance.now();
    const total = 480;
    for (let i = 0; i < total; i++) {
      v.t += 1 / (fast ? 18 : 48);
      A.step(v);
    }
    const ms = (performance.now() - start) / total;
    check(flags(v.scene)[0] === items[0], "rebuilt per frame");
    g.siege.gates[0].hp = 0;
    A.step(v);
    check(!items[0].parent.visible && flags(v.scene).length === 2, "lost gate still marked");
    rows.push({ fast, ...counts, meanCpuMs: +ms.toFixed(3), total });
    Art.release(v.scene);
  }
  return rows;
}
desktop("laurels-rigs", async ({ context, open, check }) => {
  await context.route("**/play.js", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
  const page = await open();
  console.log("Winter standards", await page.evaluate(inspect, earn()));
  check();
}, { rig: true }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
