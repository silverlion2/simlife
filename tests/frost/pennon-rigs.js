"use strict";
// Cover all legal I1 junctions, both road widths, and each flag state.
// Every underlying city is built and paid for by a real campaign.
const assert = require("node:assert/strict");
const { town } = require("./winter-run");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
function plans() {
  return Array.from({ length: 8 }, (_, mask) => {
    const g = town(), s = g.s, ops = [];
    if (mask & 1) ops.push(B.place(B.gate - 1));
    if (mask & 2) ops.push(B.place(B.gate + 1));
    if (mask & 4) ops.push({ op: "rise", at: B.gate });
    const q = B.quote(s, ops);
    assert(!q.error && q.afford && (!q.changed || C.develop(g, q)));
    return s;
  });
}
async function inspect({ context, open, check }) {
  await context.route("**/js/frost/play.js", route => route.fulfill({ body: "", contentType: "text/javascript" }));
  const page = await open();
  const summary = await page.evaluate(async saves => {
    await Art.ready();
    const T = THREE, P = Art.pennon, S = FrostSally, B = FrostBorough;
    const ensure = (yes, why) => { if (!yes) throw Error(why); };
    const position = new T.Vector3(), loc = new T.Vector3();
    const d = { view: { software: true, feedback: 1 }, life: new T.Group() };
    const shared = new T.Group();
    d.life.add(shared);
    const stats = { junctions: 0, frames: 0, clear: 10, lateral: 10, height: 10, shoulder: 10, edge: 10, draws: 0 };
    const units = [0, 0.33, 0.998, 1.456, 2.182, 3.534, 8.094, 11.493];
    function place(m, r) {
      m.root.updateMatrixWorld(true);
      const { x, z } = r.core;
      loc.set(x, Art.parcels.worldY, z);
      let draws = 0;
      m.stand.traverseVisible(o => {
        if (!o.isMesh) return;
        draws++;
        const p = o.geometry.attributes.position;
        const n = o.geometry.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          const v = position.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).sub(loc);
          const a = Math.abs(v.x);
          const side = v.x > 0 ? 1 : -1;
          const road = B.curtain.road(r.cells[r.core.at + side]);
          const rise = road ? 0.03 : 0;
          ensure(Number.isFinite(n.getY(i)) && Number.isFinite(v.y), "invalid world point");
          ensure(v.y >= rise - 0.0001, "intersects paving " + v.toArray());
          stats.edge = Math.min(stats.edge, B.cell / 2 - Math.max(a, Math.abs(v.z)));
          if (v.y < 0.1 && !road) {
            const gutter = r.core.tile.l === 2 ? 1.5945 : 1.3625;
            stats.shoulder = Math.min(stats.shoulder, a - gutter);
          }
          if (a < 1.13) stats.height = Math.min(stats.height, v.y);
          if (v.y < 1.96) {
            stats.clear = Math.min(stats.clear, a);
            stats.lateral = Math.min(stats.lateral, -v.z);
          }
          ensure(v.z > -1.338, "intersects arch pier " + v.toArray());
        }
      });
      stats.draws = Math.max(stats.draws, draws + Number(m.fire.visible) + Number(m.halo.visible));
    }
    const alpha = fabric => {
      const el = fabric.material.map.image;
      const pixels = el.getContext("2d").getImageData(0, 0, el.width, el.height).data;
      let holes = 0;
      for (let j = 3; j < pixels.length; j += 4) if (pixels[j] < 68) holes++;
      return holes;
    };
    for (const save of saves) {
      const g = new Frost.World(save, () => {}, () => 0.391);
      const r = S.create(g, 1), hp = r.core.max;
      const old = JSON.stringify(g.s);
      let mast = 0, height = 0, last = null, disposed = 0;
      for (const [phase, value] of [["plan", hp], ["live", hp / 3 + 1], ["live", hp / 3],
        ["live", 1], ["lost", 0], ["won", 1]]) {
        r.phase = phase;
        r.core.hp = value;
        for (const t of units) {
          r.time = t;
          r.core.hit = Math.abs(Math.cos(t));
          P.step(d, r, 1 / 60);
          const m = d.pennon;
          ensure(m.root.parent === d.life && d.life.children.length === 2, "root ownership");
          place(m, r);
          stats.frames++;
          ensure(m.fire.visible === (phase !== "lost") && m.fire.visible === m.halo.visible,
            "incorrect flame");
        }
        const m = d.pennon;
        const flag = m.upper.children.find(o => o.material?.alphaTest > 0);
        ensure(flag, "missing banner");
        if (last !== flag.material.map) {
          last = flag.material.map;
          last.addEventListener("dispose", () => disposed++);
        }
        const damaged = phase !== "won" && value <= hp / 3;
        if (damaged) ensure(alpha(flag) > 1500, "no holes in distressed flag");
        else ensure(alpha(flag) === 0, "torn fresh flag");
        if (phase === "plan") { mast = m.upper.rotation.z; height = flag.position.y; }
        if (damaged) ensure(m.upper.rotation.z > mast && flag.position.y < height, "unmoved damaged mast");
        if (phase === "won")
          ensure(m.upper.rotation.z === 0 && m.upper.rotation.x === 0 && flag.position.y > height, "flag not raised");
        const before = flag.geometry.attributes.position.array.slice();
        P.step(d, r, 0);
        ensure(before.every((x, i) => x === flag.geometry.attributes.position.array[i]), "paused drift");
      }
      P.drop(d);
      P.drop(d);
      ensure(disposed === 3 && shared.parent === d.life && !d.pennon, "stale flag textures");
      ensure(old === JSON.stringify(g.s), "display wrote to real city");
      S.dispose(r);
      stats.junctions++;
    }
    for (const k in stats) stats[k] = +stats[k].toFixed(5);
    ensure(stats.edge > 0 && stats.shoulder > 0 && stats.clear > 1.13 &&
      stats.lateral > 0.51 && stats.height > 1.96 && stats.draws <= 13, JSON.stringify(stats));
    return stats;
  }, plans());
  console.log("I1 clearances and signal states", summary);
  check();
}
if (require.main === module)
  require("./pc-fixture")("pennon-rigs", inspect, { rig: true }).catch(e => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { inspect, plans };
