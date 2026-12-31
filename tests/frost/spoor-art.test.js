"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const { world } = require("./hunt-fixture");
const S = require("../../js/frost/spoor"),
  R = require("../../js/frost/reach");
const Art = require("./fauna-rig")(["paws", "hydraulics", "creatures"]);
const filename = path.resolve(__dirname, "../../js/frost/spoor-art.js");
vm.runInNewContext(
  fs.readFileSync(filename, "utf8"),
  {
    Art,
    FrostReach: R,
    FrostSpoor: S,
    FrostWild: require("../../js/frost/wild"),
  },
  { filename }
);
const { T, spoor: A } = Art;
function inspect(root) {
  root.updateMatrixWorld(true);
  let faces = 0,
    calls = 0;
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    calls++;
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    for (const a of Object.values(o.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
    faces += o.geometry.index.count / 3;
  });
  assert.ok(calls <= 17 && faces < 12000);
  return { faces, calls };
}
test("seals stay dormant until unlocked, then move real crown sockets and release visual warnings", (t) => {
  for (const l of S.lairs) {
    const { s, g } = world();
    g.roam();
    Object.assign(g.h, R.point(l.x, l.z + 3.9));
    const view = {
      game: g,
      units: new Map(),
      scene: new T.Scene(),
      feedback: 1,
      camera: new T.OrthographicCamera(),
    };
    const root = A.build(view);
    const row = root.userData.spoor[l.id];
    view.scene.add(root);
    assert.deepEqual(inspect(root), { faces: 0, calls: 0 });
    for (const p of R.sites)
      if (p.kind === "cairn" && p.zone === l.id) s.range.seen[p.id] = s.range.done[p.id] = 1;
    A.step(view, root, 0);
    assert.ok(row.seal.visible && inspect(root).faces > 250);
    const hunt = S.begin(g, l.id),
      e = hunt.foe;
    const actor = Art.creature(e.creature),
      rig = actor.userData;
    view.units.set(e, actor);
    view.scene.add(actor);
    const socket = l.id === 0 ? rig.fangs.head : l.id === 1 ? rig.tack : rig.pinion[1];
    const frame = () => {
      const before = e.hunt,
        pose = A.pose(e, g);
      assert.equal(e.hunt, before);
      assert.notEqual(pose.hunt, e.hunt);
      rig.pose(pose, g.time, g);
      A.step(view, root, 0.025);
      view.scene.updateMatrixWorld(true);
      assert.ok(row.regalia.matrixWorld.equals(socket.matrixWorld));
      assert.ok(row.ring.visible && !row.seal.visible);
    };
    while (!hunt.cast) g.step(0.025);
    const c = hunt.cast;
    frame();
    const stages = row.volley.userData.stages;
    assert.equal(stages.length, 2);
    let disposed = 0;
    for (const v of stages) {
      v.stripe.material.addEventListener("dispose", () => disposed++);
      v.stripe.geometry.addEventListener("dispose", () => disposed++);
      const { position } = v.stripe.geometry.attributes;
      const zones = c.zones.filter((p) => p.time === v.time);
      for (let i = 0; i < position.count; i++) {
        const p = { x: position.getX(i), z: position.getZ(i) };
        // Coarse world floats can differ by a small fraction of a millimetre.
        assert.ok(
          zones.some((z) =>
            S.covers({ ...z, inner: z.inner - 0.0001, outer: z.outer + 0.0001, span: z.span + 0.0001 }, p)
          )
        );
      }
    }
    for (const v of stages) {
      while (c.age < v.time + 0.034) g.step(0.025);
      frame();
      assert.ok(v.strike.visible && v.stripe.visible);
      // Inspect the actual vertices, including emissive strips and chips.
      // Replaying an impact twice or entering inspection cannot advance it.
      const motion = [];
      v.strike.traverse((o) => {
        if (o.isMesh) motion.push(o.geometry.attributes.position);
      });
      assert.ok(motion.length >= 2);
      const mark = (age, low = false) => {
        v.strike.userData.burst(age, low);
        let hi = -Infinity;
        for (const p of motion) {
          assert.ok(p.array.every(Number.isFinite));
          for (let k = 0; k < p.count; k++) hi = Math.max(hi, p.getY(k));
        }
        return hi;
      };
      const emerged = motion.map((p) => p.array.slice());
      const versions = motion.map((p) => p.version);
      mark(c.age - v.time);
      assert.deepEqual(
        motion.map((p) => p.version),
        versions
      );
      assert.ok(mark(0) < -0.06);
      const crest = mark(0.134);
      assert.ok(crest > 0.41 && crest < 1.55);
      const reduced = mark(0.134, true);
      assert.ok(reduced > 0.12 && reduced < 0.62 * crest);
      assert.ok(mark(0.22) < crest);
      assert.ok(mark(0.355) < 0);
      frame();
      assert.deepEqual(
        motion.map((p) => p.array),
        emerged
      );
      t.diagnostic(JSON.stringify({ id: l.id, ...inspect(root) }));
    }
    while (hunt.cast) g.step(0.025);
    A.step(view, root, 0);
    assert.equal(disposed, 4);
    assert.equal(A.pose(e, g), e);
    g.hit(e, 1e7);
    A.step(view, root, 0);
    // The original guardian is gone. Its reusable storm seal remains.
    assert(row.seal.visible && !row.regalia.visible && !row.ring.visible);
    assert.equal(row.volley,null);
    assert.deepEqual(inspect(root),inspect(row.seal));
    assert.ok(inspect(root).calls <= 4);
    assert.equal(g.range.spoor,null);
    Art.release(view.scene);
  }
});

test("only unlocked clearings can be seen by a distant scout and no hunt starts", () => {
  const { g, s } = world();
  g.roam();
  const l = S.lairs.find((q) => R.gap(g.h, q) > 82);
  const view = { game: g, camera: new T.PerspectiveCamera(), feedback: 1 };
  g.range.scout = Object.freeze({ x: l.x, y: 17, z: l.z });
  const root = A.build(view);
  const row = root.userData.spoor[l.id];
  assert.ok(!row.group.visible);
  for (const p of R.sites) {
    if (p.kind === "cairn" && p.zone === l.id) s.range.seen[p.id] = s.range.done[p.id] = 1;
  }
  A.step(view, root, 0.04);
  assert.ok(row.group.visible && row.seal.visible && !row.ring.visible);
  assert.equal(g.range.spoor, null);
  assert.equal(s.range.stars[l.id], 0);
  g.range.scout = null;
  A.step(view, root, 0);
  assert.ok(!row.group.visible);
  Art.release(root);
});

test("a return keeps the second attack visible and follows the foe with a single bounded draw",()=>{
  let poses=0;
  for(const l of S.lairs){
    const {s,g}=world();
    assert(g.roam());
    Object.assign(g.h,{x:l.x,z:l.z+3.88});
    for(const p of R.sites) if(p.kind==="cairn"&&p.zone===l.id)s.range.seen[p.id]=s.range.done[p.id]=1;
    const view={game:g,units:new Map(),scene:new T.Scene(),feedback:1,camera:new T.OrthographicCamera()};
    const root=A.build(view), row=root.userData.spoor[l.id];
    const run=S.begin(g,l.id);
    while(!run.cast)g.step(.025);
    const e=run.foe,q=run.cast,z=q.zones[0];
    const at=(u,t)=>Object.assign(g.h,S.location(z,u,t));
    at([1.6,.75,1.16][l.id],[.791,1.34,.52][l.id]);
    while(q.age<q.first+.42)g.step(.025);
    assert(S.signing(q));
    A.step(view,root,.025);
    const [before,after]=row.volley.userData.stages;
    assert(before.stripe.visible&&after.stripe.visible);
    assert.equal(before.stripe.material.uniforms.gilt.value,1);
    assert.equal(after.stripe.material.uniforms.gilt.value,0);
    if(!l.id){
      const cut=before.stripe.material.uniforms.crossCut.value;
      assert.equal(cut.z,z.span);
      for(let i=0;i<=48;i++){
        const p=S.location(z,.5,i/48);
        const d=Math.abs((p.x-z.x)*cut.x+(p.z-z.z)*cut.y);
        assert.equal(d>cut.z,S.safeInk(q,p));
      }
    }
    at(l.id===1?.75:.5,[.791,.69,.52][l.id]);
    g.step(.025);
    assert(e.turned&&e.opening>0);
    let previous;
    for(let i=0;i<=72;i++){
      if(i===34)g.hit(e,10,"arrow");
      if(i===21||i===48)view.feedback=0;
      if(i===25||i===52)view.feedback=1;
      A.step(view,root,.00625);
      const m=row.fibre,geo=m.geometry;
      assert(m.visible&&m.isMesh&&geo.drawRange.count>0&&geo.drawRange.count<=geo.index.count);
      if(previous)assert.equal(previous,m);
      previous=m;
      assert.equal(geo.attributes.position.count,geo.attributes.color.count);
      const positions=geo.attributes.position.array;
      const colors=geo.attributes.color.array;
      assert(positions.every(Number.isFinite)&&colors.every(Number.isFinite));
      assert(colors.some(n=>n>0));
      const copy=positions.slice();
      A.step(view,root,0);
      assert.deepEqual(copy,positions);
      poses++;
      g.step(.00625);
    }
    assert.equal(run.traced,1);
    for(let i=0;i<20;i++)g.step(.025);
    A.step(view,root,.025);
    assert(!row.fibre.visible);
    let free=0;
    for(const item of [row.fibre.geometry,row.fibre.material])item.addEventListener("dispose",()=>free++);
    Art.release(root);
    assert.equal(free,2);
  }
  assert.equal(poses,219);
});
