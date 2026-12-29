"use strict";
// Inspect production vertex buffers in metres. Canvas text and the
// embroidered pole have their own browser rig and colour checks.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const { cape, world, G, B } = require("./hunt-fixture");
const Art = require("./fauna-rig")([]),
  T = Art.T;
const W = require("../../js/frost/tidewall");
const ctx = vm.createContext({
  Art,
  FrostTidewall: W,
  FrostGale: G,
  FrostBattleflag: B,
  FrostFlagstaffArt: { banner: () => new T.Group() },
});
for (const name of ["effects", "tidewall-art", "gale-art", "battleflag-art"]) {
  const filename = path.resolve(__dirname, "../../js/frost", name + ".js");
  vm.runInContext(fs.readFileSync(filename, "utf8"), ctx, { filename });
}
const GA = vm.runInContext("FrostGaleArt", ctx);
const BA = vm.runInContext("FrostBattleflagArt", ctx);
function stage(g, feedback = 1) {
  return {
    game: g,
    feedback,
    units: new Map(),
    scene: new T.Scene(),
    fx: [],
    timed(o, life, tick) {
      this.scene.add(o);
      this.fx.push({ o, tick, life });
    },
  };
}
const d = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const v = new T.Vector3();
function check(parent) {
  let draws = 0;
  parent.updateMatrixWorld(true);
  parent.traverse((o) => {
    assert(o.matrixWorld.elements.every(Number.isFinite), o.name);
    if (!o.isMesh) return;
    for (const a of Object.values(o.geometry.attributes)) {
      assert(a.array.every(Number.isFinite), o.name);
    }
    assert(Number.isFinite(o.material.opacity));
    draws++;
  });
  assert(draws > 0);
  return draws;
}
function vertices(o, visit) {
  const pos = o.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) visit(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
}
test("all five warnings match their locked origin, radius, sweep, facing and end point at every effects level", () => {
  for (const feedback of [0, 1, 2]) {
    const { g, e, h, r } = cape({ rank: 2 }),
      view = stage(g, feedback);
    GA.mount(view);
    for (let i = 0; i < 5; i++) {
      const key = ["ram", "tail", "vortex", "breach", "bolt"][i];
      r.turn = i;
      e.cool = 0;
      e.angle = -2.8;
      Object.assign(e, { x: -2, z: -3 });
      Object.assign(h, { x: 1.3, z: 2.5 });
      G.ai(g, e, 0.01, h);
      const a = r.action;
      assert.equal(a.motion, key);
      GA.update(view);
      const root = view.galeFx.group;
      assert(root?.visible);
      assert.equal(view.scene.children.length, 1);
      assert(check(root) <= 5);
      const ram = key === "ram",
        lane = ram || key === "bolt";
      const origin = ram ? G.offset(a.start, a.bearing, 1.48) : a.origin;
      const end = ram ? G.offset(a.end, a.bearing, 1.48) : a.end;
      const width = G.range[key];
      assert(d(root.position, lane ? origin : end) < 1e-6);
      if (lane) {
        const reach = d(origin, end);
        const strip = root.getObjectByName("Wake");
        const tip = root.localToWorld(new T.Vector3(0, 0, reach));
        assert(d(tip, end) < 1e-5);
        let max = 0,
          minY = Infinity;
        vertices(strip, (p) => {
          const t = Math.min(
            1,
            Math.max(
              0,
              ((p.x - origin.x) * (end.x - origin.x) + (p.z - origin.z) * (end.z - origin.z)) /
                (reach * reach)
            )
          );
          const nearest = { x: origin.x + t * (end.x - origin.x), z: origin.z + t * (end.z - origin.z) };
          max = Math.max(max, d(p, nearest));
          minY = Math.min(p.y, minY);
        });
        assert(Math.abs(max - width) < 1e-5, key);
        assert(minY > 0.06);
      } else {
        let max = 0;
        vertices(root.getObjectByName("Storm rim"), (p) => {
          max = Math.max(max, d(p, end));
          assert(p.y > 0.06);
        });
        assert(Math.abs(max - width) < 1e-5, key);
      }
      G.ai(g, e, a.span, h);
      G.ai(g, e, a.span * 0.13, h);
      GA.update(view);
      check(root);
      if (ram) {
        const front = root.getObjectByName("Collision front").getWorldPosition(v);
        assert(d(front, G.offset(e, e.angle, 1.48)) < 1e-5);
      }
      if (key === "tail") assert.equal(root.getObjectByName("Weather vane").rotation.y, e.angle);
      a.fired = true;
      GA.update(view);
      assert(!root.visible);
      r.action = null;
      GA.update(view);
      assert(!root.parent);
      assert.equal(view.scene.children.length, 0);
    }
  }
});
test("landing preview, pole, ward and moving wire use world-space endpoints even in quiet mode", () => {
  for (const standard of [0, 1, 2])
    for (const feedback of [0, 2]) {
      const { g, s } = world();
      s.pennants.order = 1;
      assert(g.enterMoot(0, 1, standard));
      const view = stage(g, feedback);
      BA.mount(view);
      const f = g.moot.field,
        r = view.battleflag;
      const aim = (view.flagAim = B.press(g, "KeyZ", 0));
      assert(B.aim(g, aim, 185, { x: 4, z: 1 }));
      BA.update(view);
      assert(r.mark.visible && r.tether.visible && !r.pole.visible);
      assert.equal(d(r.mark.position, aim.point), 0);
      assert(B.cast(g, aim.point));
      B.tick(g, f.flag.flight / 2);
      BA.update(view);
      assert(!r.mark.visible && !r.tether.visible);
      assert(r.pole.position.y > 1.81);
      B.tick(g, 0.6);
      BA.update(view);
      assert(r.ward.visible);
      assert.equal(d(r.pole.position, aim.point), 0);
      assert.equal(d(r.area.position, aim.point), 0);
      for (const p of [{ x: -4, z: 2 }, { x: 1, z: 5 }, aim.point]) {
        Object.assign(g.h, p);
        BA.update(view);
        check(r.root);
        if (standard === 2) {
          for (const o of [r.wire, r.limits]) {
            assert(o.visible);
            assert(d(o.position, aim.point) < 1e-5);
            const end = o.localToWorld(new T.Vector3(0, 0, 1));
            assert(d(end, g.h) < 0.00101);
          }
        }
      }
      assert(B.cast(g));
      BA.update(view);
      assert(!r.pole.visible && !r.area.visible);
      if (standard === 2) assert(!r.wire.visible && !r.limits.visible);
      g.finish(false);
      BA.update(view);
      assert(!r.root.visible);
    }
});
test("bolt beams, armour splinters, spray and all companion effects stay finite through expiry", () => {
  const { g } = cape(),
    view = stage(g);
  BA.mount(view);
  GA.mount(view);
  for (const name of ["change", "break", "death", "hit"])
    for (const motion of ["bolt", "breach", "vortex"])
      GA.event(view, {
        name,
        motion,
        x: 0,
        z: 0,
        side: -1,
        origin: { x: 1.7, z: -3 },
        end: { x: -2, z: 9 },
      });
  const spells =
    "wing meteorFall ghost rain strike land arrows jump beat hammer echo guard crystal heal spring blast crown meteor falcon flame volcano blade glass net floe".split(
      " "
    );
  for (const name of spells) BA.event(view, { name, school: 1, x: 1, z: 1, r: 2.1 });
  for (const name of ["wire", "arc", "return", "jump", "sickle", "firepath"])
    for (const end of [
      { x: 3, z: 4 },
      { x: 0, z: 0 },
    ]) {
      BA.event(view, { name, school: 2, x: 0, z: 0, end, r: 0.45 });
    }
  assert(view.fx.length >= 47);
  for (const { o, life, tick } of view.fx) {
    assert(life > 0 && Number.isFinite(life));
    for (const t of [0, 0.08, 0.5, 0.99, 1]) {
      tick(t);
      check(o);
    }
    Art.release(o);
  }
  assert.equal(view.scene.children.length, 1);
});

test("the moving crest and both dry channels share orientation, metres, fade and replay time on each quality", () => {
  for (const quality of ["fast", "auto", "fine"])
    for (const feedback of [0, 1, 2]) {
      const { g, e, h, r } = cape({ rank: 3 });
      const view = { ...stage(g, feedback), quality };
      GA.mount(view);
      e.hp = e.max * 0.68;
      g.step(0.025);
      const first = r.tide;
      assert(B.cast(g));
      let root,
        cuts = 0,
        count = 0;
      while (r.tide && ++count < 300) {
        const w = r.tide;
        GA.update(view);
        const fx = view.galeFx.surf,
          u = fx.uniforms;
        if (!root) {
          root = fx.root;
          assert.equal(check(root), 2);
          assert.equal(fx.crest.visible, false);
          assert.equal(
            fx.crest.geometry.index.count,
            (quality === "fast" ? 108 * 11 * 2 + 80 : 192 * 19 * 2 + 220) * 3
          );
          assert.equal(fx.crest.material.uniforms, u);
          assert.equal(root.children[0].material.uniforms, u);
        }
        assert.equal(root, fx.root);
        assert.equal(root.visible, true);
        assert.equal(root.rotation.y, w.angle);
        assert.equal(fx.crest.visible, w.time >= 0);
        assert.equal(u.clockT.value, feedback ? w.time : 0);
        assert.equal(u.flow.value, Number(!!feedback));
        assert(u.fade.value >= 0 && u.fade.value <= 1);
        assert.deepEqual(
          [u.halfWidth.value, u.channel.value, u.channelRadius.value, u.notch.value, u.notchRadius.value],
          [W.half, w.gap, W.gate, w.cut ?? 40, W.cleft]
        );
        cuts += Number(w.cut !== null);
        const local = root.localToWorld(new T.Vector3(u.channel.value, 0.09, u.front.value));
        assert(d(local, W.at(w, W.front(w), w.gap)) < 1e-6);
        if (w !== first && w.time < 0) assert(u.notch.value === 40);
        g.step(0.025);
      }
      assert(h.hp > 0 && cuts > 20 && count < 300);
      GA.update(view);
      assert.equal(root.visible, false);
      assert.equal(r.waves, 2);
    }
});
